'use client';

import { useSyncExternalStore } from 'react';

export function useStore(store) {
	// `getServerSnapshot` wajib stabil dan sama dengan HTML saat hydration.
	// Store yang membaca localStorage menyediakan nilai bawaan lewat metode ini;
	// setelah hydration React memakai `get` seperti biasa.
	return useSyncExternalStore(store.subscribe, store.get, store.getServerSnapshot || store.get);
}
