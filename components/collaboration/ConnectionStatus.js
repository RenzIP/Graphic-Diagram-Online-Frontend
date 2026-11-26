'use client';

import { useStore } from '../../hooks/useStore.js';
import { collaborationStore } from '../../lib/stores/collaboration.js';

// Visual states for the realtime collaboration socket. `idle` means the
// document isn't a collaborative (server-backed) one, so we render nothing.
const CONFIG = {
	connecting: { label: 'Menghubungkan', state: 'connecting' },
	connected: { label: 'Live', state: 'connected' },
	reconnecting: { label: 'Menghubungkan lagi', state: 'reconnecting' },
	error: { label: 'Luring', state: 'error' }
};

export default function ConnectionStatus() {
	const collab = useStore(collaborationStore);
	const config = CONFIG[collab.status];
	if (!config) return null;

	return (
		<div
			className="editor-connection hidden items-center gap-2 md:flex"
			title={`Kolaborasi realtime: ${config.label}`}
		>
			<span className={`editor-status-dot is-${config.state}`}></span>
			<span className="editor-status-label">{config.label}</span>
		</div>
	);
}
