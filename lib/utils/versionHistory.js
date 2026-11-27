// The API client already unwraps the HTTP body, but older clients and some
// endpoints return an envelope. Accept both shapes instead of guessing.

export function extractVersionList(payload) {
	if (Array.isArray(payload)) return payload;
	const inner = payload?.data;
	if (Array.isArray(inner)) return inner;
	if (Array.isArray(inner?.data)) return inner.data;
	return [];
}

export function extractRestoredDocument(payload) {
	if (payload?.content) return payload;
	const inner = payload?.data;
	if (inner?.content) return inner;
	return null;
}
