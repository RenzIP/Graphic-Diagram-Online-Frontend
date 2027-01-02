import { authApi } from '../api/auth.js';
import { clearAccessToken, refreshAccessToken, setAccessToken } from '../api/client.js';
import { createStore } from './base';

const authState = createStore({
	user: null,
	isAuthenticated: false,
	isLoading: true,
	error: null
});

export const authStore = authState;

export function currentUserStore() {
	return {
		subscribe(listener) {
			return authState.subscribe((s) => listener(s.user));
		},
		get() {
			return authState.get().user;
		}
	};
}

// Deduplication: prevent multiple concurrent calls to /api/auth/me
let loadPromise = null;

export function initAuth() {
	// Restore session from the HttpOnly refresh cookie into memory. Only try
	// when the non-secret session hint exists, avoiding a noisy 401 for guests.
	const hasHint = typeof document !== 'undefined' && /(?:^|;\s*)session_hint=1(?:;|$)/.test(document.cookie);
	if (!hasHint) {
		authState.update((s) => ({ ...s, isLoading: false }));
		return;
	}
	refreshAccessToken().then((token) => {
		if (token) loadUserProfile();
		else authState.update((s) => ({ ...s, isLoading: false }));
	});
}

async function loadUserProfile() {
	// If already loading, return the existing promise (deduplication)
	if (loadPromise) return loadPromise;

	loadPromise = (async () => {
		try {
			const user = await authApi.me();
			authState.set({ user, isAuthenticated: true, isLoading: false, error: null });
		} catch {
			clearAccessToken();
			authState.set({ user: null, isAuthenticated: false, isLoading: false, error: null });
		} finally {
			loadPromise = null;
		}
	})();

	return loadPromise;
}

export async function setAuthToken(token) {
	setAccessToken(token);
	await loadUserProfile();
}

export async function updateProfile(data) {
	const updatedUser = await authApi.updateProfile(data);
	authState.update((s) => ({ ...s, user: updatedUser }));
	return updatedUser;
}

export async function logout() {
	try {
		await authApi.logout();
	} catch {
		// Local cleanup must still happen even if the server is unreachable.
	}
	clearAccessToken();
	authState.set({ user: null, isAuthenticated: false, isLoading: false, error: null });
}
