// C8: logika murni untuk animasi scroll-reveal landing. Tidak mengakses DOM;
// hook browser memakai konstanta dan fungsi ini agar ambang, jarak, dan jeda
// konsisten dengan pola micro-polish C7.

import { shouldAnimateNumbers } from './microPolish.js';

export const REVEAL_THRESHOLD = 0.2;
export const REVEAL_TRANSLATE_PX = 12;
export const REVEAL_STAGGER_MS = 50;
export const REVEAL_MAX_STAGGER = 6;

/**
 * Jeda animasi untuk item ke-`index` (0-based) di dalam grid. Hanya enam item
 * pertama yang diberi jeda bertingkat; sisanya memakai jeda item keenam agar
 * tampil bersamaan, bukan menunggu satu per satu di grid besar.
 */
export function staggerDelay(index) {
	const position = Number.isInteger(index) && index > 0 ? index : 0;
	const capped = Math.min(position, REVEAL_MAX_STAGGER - 1);
	return capped * REVEAL_STAGGER_MS;
}

/**
 * Animasi hanya boleh berjalan bila sistem tidak meminta gerak dikurangi dan
 * pengaturan aplikasi "Kurangi animasi" tidak aktif. Memakai fungsi yang sama
 * dengan count-up dashboard supaya perilakunya seragam.
 */
export function revealAllowed({ systemPrefersReduced = false, appSetting = false } = {}) {
	return shouldAnimateNumbers({ systemPrefersReduced, appSetting });
}
