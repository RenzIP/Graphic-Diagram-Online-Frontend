// C7: logika murni untuk micro-polish dashboard. Tidak mengakses DOM atau
// jaringan; pembungkus browser memanggil fungsi-fungsi ini.

export const COUNT_UP_DURATION = 720;
export const COUNT_UP_SESSION_KEY = 'gradiol_metric_counted';
export const CARD_TILT_DEGREES = 0.6;

/**
 * Putuskan apakah angka statistik boleh dianimasikan. Animasi dimatikan bila
 * sistem meminta gerak dikurangi atau pengguna menyalakan "Kurangi animasi".
 */
export function shouldAnimateNumbers({ systemPrefersReduced = false, appSetting = false } = {}) {
	return !systemPrefersReduced && !appSetting;
}

/** Nilai angka pada progres 0..durasi, memakai easing keluar kubik. */
export function countUpValue(target, elapsed, duration = COUNT_UP_DURATION) {
	const value = Number(target);
	if (!Number.isFinite(value) || value <= 0) return 0;
	const limit = Number.isFinite(duration) && duration > 0 ? duration : COUNT_UP_DURATION;
	if (!Number.isFinite(elapsed) || elapsed <= 0) return 0;
	if (elapsed >= limit) return Math.round(value);
	const progress = elapsed / limit;
	const eased = 1 - Math.pow(1 - progress, 3);
	return Math.min(Math.round(value), Math.round(value * eased));
}

/**
 * Penanda "sekali per sesi" memakai penyimpanan bergaya sessionStorage.
 * Menerima objek penyimpanan agar bisa diuji tanpa browser; pemanggil yang
 * tidak punya penyimpanan (mode privat ketat) tetap mendapat animasi.
 */
export function countedThisSession(storage) {
	try {
		return storage?.getItem?.(COUNT_UP_SESSION_KEY) === '1';
	} catch {
		return false;
	}
}

export function markCountedThisSession(storage) {
	try {
		storage?.setItem?.(COUNT_UP_SESSION_KEY, '1');
		return true;
	} catch {
		return false;
	}
}

/**
 * Deret angka harian untuk sparkline 7 hari terakhir dari created_at dokumen.
 * Mengembalikan `null` bila datanya tidak cukup untuk tren berarti: butuh
 * minimal dua hari berbeda berisi dokumen dan minimal dua dokumen, supaya
 * garis tidak menggambar tren dari satu titik.
 */
export function dailyCreatedSeries(documents, now = Date.now(), days = 7) {
	const span = Math.max(1, Math.floor(days));
	const buckets = new Array(span).fill(0);
	const stamps = [];
	for (const doc of Array.isArray(documents) ? documents : []) {
		const raw = doc?.created_at ?? doc?.updated_at;
		const stamp = Date.parse(raw ?? '');
		if (!Number.isFinite(stamp)) continue;
		stamps.push(stamp);
		const startOfToday = startOfDay(now);
		const index = span - 1 - Math.floor((startOfToday - startOfDay(stamp)) / 86_400_000);
		if (index >= 0 && index < span) buckets[index] += 1;
	}
	const activeDays = buckets.filter((count) => count > 0).length;
	return {
		buckets,
		total: buckets.reduce((sum, count) => sum + count, 0),
		activeDays,
		known: stamps.length,
		meaningful: activeDays >= 2 && stamps.length >= 2
	};
}

export function startOfDay(value) {
	const date = new Date(value);
	date.setHours(0, 0, 0, 0);
	return date.getTime();
}
