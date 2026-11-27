// B3 helpers kept pure so the revision and conflict contract can be tested
// without a browser or a live API.

export function formatIfMatch(version) {
	if (version === null || version === undefined || version === '') return undefined;
	return `"${String(version)}"`;
}

function asNumber(value) {
	if (typeof value === 'number' && Number.isFinite(value)) return value;
	if (typeof value === 'string' && value.trim() !== '') {
		const parsed = Number(value);
		if (Number.isFinite(parsed)) return parsed;
	}
	return null;
}

export function isConflictError(error) {
	return Boolean(
		error?.status === 409
		|| error?.response?.status === 409
		|| error?.data?.code === 'CONFLICT'
		|| error?.data?.data?.code === 'CONFLICT'
	);
}

export function conflictDetails(error) {
	const payload = error?.data ?? error?.response?.data ?? {};
	const details = payload.details ?? payload.data?.details ?? {};
	return {
		expected: asNumber(details.expected_version),
		current: asNumber(details.current_version),
		message: payload.message || error?.message || ''
	};
}

export function conflictBackupKey(id) {
	return `diagram-${id}-conflict-backup`;
}

// Keep the user's unsaved canvas before a deliberate reload. This is a local
// browser fallback, never a fake "saved to server" status.
export function backupConflictDraft(id, state, info = {}) {
	if (typeof window === 'undefined' || !id) return null;
	const key = conflictBackupKey(id);
	try {
		window.localStorage.setItem(key, JSON.stringify({
			savedAt: new Date().toISOString(),
			expectedVersion: info.expected ?? null,
			currentVersion: info.current ?? null,
			state
		}));
		return key;
	} catch {
		return null;
	}
}
