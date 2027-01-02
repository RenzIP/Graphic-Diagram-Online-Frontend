var __defProp = Object.defineProperty;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);
import { WS_BASE_URL } from "../utils/constants.js";
import { api } from "../api/client.js";
import { collaborationStore } from "../stores/collaboration.js";
import { documentStore } from "../stores/document.js";
import { getPreferences } from "../stores/preferences.js";

// B5: only durable mutations are replayed after a disconnect. Cursor frames
// are ephemeral and the handshake is sent explicitly on every open.
const REPLAYABLE_TYPES = new Set([
	"lock_node", "unlock_node", "update_node", "add_node", "delete_node",
	"add_edge", "update_edge", "delete_edge", "replace_document", "move_node_order"
]);
const MAX_PENDING_MESSAGES = 200;

/** Show a collaboration toast only when the user enabled notifications. */
function notify(message, type = "info") {
  if (typeof window === "undefined") return;
  if (!getPreferences().notifications) return;
  window.__gradiol_toast?.(message, type);
}

class WebSocketClient {
  constructor() {
    __publicField(this, "ws", null);
    __publicField(this, "reconnectTimer", null);
    __publicField(this, "handlers", /* @__PURE__ */ new Map());
    __publicField(this, "documentId", null);
    // True once we've connected at least once for this document, so a later
    // successful open is a *reconnect* and must resync the document state.
    __publicField(this, "hasConnected", false);
    // B5: local mutations made while the socket is down, replayed on open.
    __publicField(this, "pending", []);
  }
  /** Connect to a document room */
  connect(documentId) {
    this.documentId = documentId;
    this.hasConnected = false;
    collaborationStore.setStatus("connecting");
    this.doConnect();
  }
  async doConnect() {
    const documentId = this.documentId;
    if (!documentId) return;
    try {
      const ticketRes = await api.post("/ws-ticket", { document_id: documentId }, { skipAuthRedirect: true });
      if (this.documentId !== documentId) return;
      const ticket = ticketRes?.ticket;
      if (!ticket) {
        console.error("[WS] No WebSocket ticket received, cannot connect");
        collaborationStore.setStatus("error");
        return;
      }
      this.ws = new WebSocket(`${WS_BASE_URL}/${documentId}?ticket=${encodeURIComponent(ticket)}`);
      this.ws.onopen = () => {
        const isReconnect = this.hasConnected;
        this.hasConnected = true;
        console.info(`[WS] Connected to document ${this.documentId}${isReconnect ? " (reconnect)" : ""}`);
        collaborationStore.joinRoom(this.documentId);
        this.send({ type: "join_room", room_id: this.documentId });
        // B5: replay anything the user did while the socket was down before
        // reconciling with the API. Replayed edits may not be persisted yet,
        // so resync keeps the local canvas in that case.
        const replayed = this.flushPending();
        // On reconnect we may have missed edits while offline. The server does
        // not replay document state on join, so pull the latest from the API.
        if (isReconnect || replayed) this.resyncDocument({ preserveLocal: replayed > 0 });
      };
      this.ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          this.dispatch(msg);
        } catch (e) {
          console.error("[WS] Failed to parse message:", e);
        }
      };
      this.ws.onclose = (event) => {
        collaborationStore.leaveRoom();
        if (event.code === 1000) {
          this.pending = [];
          collaborationStore.setStatus("idle");
        } else {
          // Abnormal close. code 1006 with no prior open usually means the
          // server rejected the connection (auth/authorization failure).
          if (!this.hasConnected) {
            console.error(`[WS] Connection rejected for document ${this.documentId} (code ${event.code}). Likely not a workspace member or invalid token.`);
          } else {
            console.warn(`[WS] Connection lost (code ${event.code}), reconnecting...`);
          }
          collaborationStore.setStatus("reconnecting");
          this.scheduleReconnect();
        }
      };
      this.ws.onerror = (event) => {
        console.error("[WS] Connection error:", event);
        this.ws?.close();
      };
    } catch (error) {
      if (this.documentId !== documentId) return;
      if (error?.status === 401 || error?.status === 403) {
        console.error(`[WS] Ticket rejected for document ${documentId} (status ${error.status}).`);
        collaborationStore.setStatus("error");
        return;
      }
      collaborationStore.setStatus("reconnecting");
      this.scheduleReconnect();
    }
  }
  /** Reconcile document state after a reconnect (B5: not just a bare GET). */
  resyncDocument({ preserveLocal = false } = {}) {
    const docId = this.documentId;
    if (!docId) return;
    documentStore.resync(docId, { preserveLocal }).then((doc) => {
      if (doc) {
        console.info(`[WS] Resynced document ${docId} after reconnect${preserveLocal ? " (kept replayed local edits)" : ""}`);
        if (typeof window !== "undefined") {
          window.__gradiol_toast?.("Reconnected — document synced", "success");
          // The editor can re-arm autosave for edits kept during the outage.
          window.dispatchEvent(new CustomEvent("gradiol:ws-reconnected", { detail: { preserveLocal } }));
        }
      }
    }).catch((err) => console.error("[WS] Resync failed:", err));
  }
  /** Send a message to the server; durable edits wait in the queue offline. */
  send(msg) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
      return true;
    }
    if (msg?.type && REPLAYABLE_TYPES.has(msg.type)) {
      this.pending.push(msg);
      if (this.pending.length > MAX_PENDING_MESSAGES) {
        console.warn("[WS] Offline queue full; dropping oldest message");
        this.pending.shift();
      }
    }
    return false;
  }
  /** Replay queued messages in order. Returns how many were actually sent. */
  flushPending() {
    if (this.pending.length === 0) return 0;
    const queued = this.pending;
    this.pending = [];
    let sent = 0;
    for (const msg of queued) {
      if (this.ws?.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify(msg));
        sent += 1;
      } else {
        this.pending.push(msg);
      }
    }
    return sent;
  }
  /** Register a handler for a message type */
  on(type, handler) {
    if (!this.handlers.has(type)) {
      this.handlers.set(type, []);
    }
    this.handlers.get(type).push(handler);
  }
  /** Remove a handler */
  off(type, handler) {
    const handlers = this.handlers.get(type);
    if (handlers) {
      this.handlers.set(
        type,
        handlers.filter((h) => h !== handler)
      );
    }
  }
  /** Disconnect and clean up */
  disconnect() {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.ws?.close(1000);
    this.ws = null;
    this.documentId = null;
    this.hasConnected = false;
    this.pending = [];
    collaborationStore.leaveRoom();
    collaborationStore.setStatus("idle");
  }
	dispatch(msg) {
		const handlers = this.handlers.get(msg.type);
		if (handlers) {
			handlers.forEach((h) => h(msg));
		}
		switch (msg.type) {
			case 'room_state':
				collaborationStore.setUsers(msg.users || []);
				collaborationStore.setLocks(msg.locks || {});
				// B5: real identity is additive; legacy users/locks fields keep
				// their original meaning for older listeners.
				collaborationStore.setIdentity({ user_id: msg.user_id, client_id: msg.client_id, ...(msg.user || {}) });
				break;
			case 'user_joined':
				collaborationStore.addUser(msg.user);
				notify(`${msg.user?.name || 'Someone'} joined the document`, 'info');
				break;
			case 'user_left': {
				const leaving = collaborationStore.get().users.find((u) => u.id === msg.user_id);
				collaborationStore.removeUser(msg.user_id);
				notify(`${leaving?.name || 'A collaborator'} left the document`, 'info');
				break;
			}
			case 'node_locked':
				collaborationStore.lockNode(msg.node_id, msg.by);
				break;
			case 'node_unlocked':
				collaborationStore.unlockNode(msg.node_id);
				break;
			case 'cursor_update':
				collaborationStore.updateCursor(msg.user_id, { x: msg.x, y: msg.y });
				break;
			case 'node_added':
				documentStore.addNodeRemote(msg.node);
				break;
			case 'node_updated':
				documentStore.updateNodeRemote(msg.node_id, msg.changes);
				break;
			case 'node_deleted':
				documentStore.removeNodeRemote(msg.node_id);
				break;
			case 'edge_added':
				documentStore.addEdgeRemote(msg.edge);
				break;
			case 'edge_updated':
				documentStore.updateEdgeRemote(msg.edge_id, msg.changes);
				break;
			case 'edge_deleted':
				documentStore.removeEdgeRemote(msg.edge_id);
				break;
			case 'replace_document':
				documentStore.replaceRemote(msg.state);
				break;
			case 'move_node_order':
				documentStore.reorderNodesRemote(msg.node_ids);
				break;
		}
	}
  scheduleReconnect() {
    if (this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.doConnect();
    }, 3e3);
  }
}
const wsClient = new WebSocketClient();
export {
  wsClient
};
