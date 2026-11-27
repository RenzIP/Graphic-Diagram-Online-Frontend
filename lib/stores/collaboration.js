import { createStore } from './base.js';

const state = createStore({
	users: [],        // { id, name, color }
	cursors: {},      // { [userId]: { x, y } }
	locks: {},        // { [nodeId]: userId }
	connected: false,
	// idle | connecting | connected | reconnecting | error
	status: 'idle',
	roomId: null,
	// B5: identity from the server's room_state. userId is the real JWT sub;
	// clientId is the connection id used by legacy lock messages.
	identity: { userId: null, clientId: null, name: null }
});

// Helper for deterministic color generation from a string (user ID)
const COLORS = [
	'#ef4444', '#f97316', '#f59e0b', '#84cc16', '#22c55e', 
	'#06b6d4', '#3b82f6', '#6366f1', '#a855f7', '#ec4899'
];
function getColorForId(id) {
	if (!id) return COLORS[0];
	let hash = 0;
	for (let i = 0; i < id.length; i++) {
		hash = id.charCodeAt(i) + ((hash << 5) - hash);
	}
	return COLORS[Math.abs(hash) % COLORS.length];
}

export const collaborationStore = {
	...state,
	joinRoom(roomId) {
		state.update((s) => ({ ...s, connected: true, status: 'connected', roomId, users: [], cursors: {}, locks: {} }));
	},
	leaveRoom() {
		state.update((s) => ({ ...s, connected: false, roomId: null, users: [], cursors: {}, locks: {}, identity: { userId: null, clientId: null, name: null } }));
	},
	// B5: additive; older listeners ignore this field. Keeps real identity
	// separate from the connection id so a lock held by this tab is recognizable.
	setIdentity(identity) {
		const next = identity || {};
		state.update((s) => ({
			...s,
			identity: {
				userId: next.user_id ?? next.userId ?? s.identity.userId,
				clientId: next.client_id ?? next.clientId ?? next.id ?? s.identity.clientId,
				name: next.name ?? s.identity.name
			}
		}));
	},
	setStatus(status) {
		state.update((s) => ({ ...s, status }));
	},
	setUsers(users) {
		const mappedUsers = users.map(u => ({ ...u, color: getColorForId(u.id) }));
		state.update((s) => ({ ...s, users: mappedUsers }));
	},
	setLocks(locks) {
		state.update((s) => ({ ...s, locks: { ...locks } }));
	},
	addUser(user) {
		state.update((s) => {
			if (s.users.find(u => u.id === user.id)) return s;
			return { ...s, users: [...s.users, { ...user, color: getColorForId(user.id) }] };
		});
	},
	removeUser(userId) {
		state.update((s) => {
			const users = s.users.filter(u => u.id !== userId);
			const cursors = { ...s.cursors };
			delete cursors[userId];
			const locks = { ...s.locks };
			for (const nodeId in locks) {
				if (locks[nodeId] === userId) delete locks[nodeId];
			}
			return { ...s, users, cursors, locks };
		});
	},
	lockNode(nodeId, userId) {
		state.update((s) => ({ ...s, locks: { ...s.locks, [nodeId]: userId } }));
	},
	unlockNode(nodeId) {
		state.update((s) => {
			const locks = { ...s.locks };
			delete locks[nodeId];
			return { ...s, locks };
		});
	},
	updateCursor(userId, pos) {
		state.update((s) => ({ ...s, cursors: { ...s.cursors, [userId]: pos } }));
	}
};
