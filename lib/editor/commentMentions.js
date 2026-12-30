// Pure helpers for @mentions in document comments. Kept dependency-free so
// they can be unit-tested from Node without a browser.

function escapeRegExp(value) {
	return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Members that can be mentioned: needs a non-empty username. */
export function mentionableMembers(members) {
	return (members || []).filter((m) => m && typeof m.username === 'string' && m.username.trim() !== '');
}

/** Display label for a member chip / suggestion row. */
export function memberLabel(member) {
	return member?.name || member?.full_name || member?.username || member?.email || 'Anggota';
}

/**
 * Find the user ids mentioned in `text` via `@username` tokens.
 * Matching is case-insensitive and requires a word boundary after the token
 * so `@andi` does not match inside `@andika`.
 */
export function findMentionedUserIds(text, members) {
	const body = String(text || '');
	const ids = [];
	const seen = new Set();
	for (const member of mentionableMembers(members)) {
		const username = member.username.trim();
		const pattern = new RegExp(`(^|[^\\w.-])@${escapeRegExp(username)}(?![\\w.-])`, 'i');
		if (pattern.test(body)) {
			const id = member.user_id || member.id;
			if (id && !seen.has(id)) {
				seen.add(id);
				ids.push(id);
			}
		}
	}
	return ids;
}

/**
 * Return the active mention query before the caret, or null when the caret is
 * not inside an `@token`. Example: "Halo @an" -> "an".
 */
export function getMentionQuery(text, caret = String(text || '').length) {
	const before = String(text || '').slice(0, caret);
	const match = before.match(/(?:^|\s)@([\w.-]*)$/);
	return match ? match[1] : null;
}

/**
 * Replace the active `@query` before the caret with `@username `.
 * Returns { text, caret } ready to store back into the composer.
 */
export function applyMention(text, member, caret = String(text || '').length) {
	const value = String(text || '');
	const username = member?.username?.trim();
	if (!username) return { text: value, caret };
	const before = value.slice(0, caret);
	const after = value.slice(caret);
	const match = before.match(/(^|\s)@([\w.-]*)$/);
	if (!match) {
		const insert = `${value && !/\s$/.test(value) ? ' ' : ''}@${username} `;
		const next = value + insert;
		return { text: next, caret: next.length };
	}
	const start = before.length - match[0].length;
	const prefix = before.slice(0, start) + (match[1] || '');
	const insertion = `@${username} `;
	const nextBefore = prefix + insertion;
	return { text: nextBefore + after, caret: nextBefore.length };
}

/**
 * Split a comment body into plain and mention segments for rendering.
 * Keeps the original text byte-for-byte.
 */
export function splitMentionSegments(body) {
	const value = String(body || '');
	const parts = value.split(/(@[\w.-]+)/g).filter((part) => part !== '');
	return parts.map((part) => ({ text: part, mention: /^@[\w.-]+$/.test(part) }));
}
