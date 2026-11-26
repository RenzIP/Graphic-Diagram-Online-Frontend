'use client';

import { useStore } from '../../hooks/useStore.js';
import { collaborationStore } from '../../lib/stores/collaboration.js';

export default function PresenceBar() {
	const collab = useStore(collaborationStore);
	
	if (!collab.connected || collab.users.length === 0) return null;

	return (
		<div className="editor-presence hidden items-center gap-2 xl:flex">
			<span className="editor-presence-count">{collab.users.length} daring</span>
			<div className="editor-presence-avatars">
				{collab.users.slice(0, 5).map((user) => (
					<div
						key={user.id}
						className="editor-presence-avatar"
						style={{ backgroundColor: user.color }}
						title={user.name || user.id}
					>
						{(user.name || user.id).substring(0, 1).toUpperCase()}
					</div>
				))}
				{collab.users.length > 5 && (
					<div className="editor-presence-avatar is-more">
						+{collab.users.length - 5}
					</div>
				)}
			</div>
		</div>
	);
}
