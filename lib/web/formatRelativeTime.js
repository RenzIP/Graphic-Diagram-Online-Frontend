// Waktu relatif bahasa Indonesia. Fungsi murni: `now` bisa disuntik agar tes
// deterministik. Angka memakai format tetap agar CSS `tabular-nums` rapi.

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;
const MONTH = 30 * DAY;
const YEAR = 365 * DAY;

function toTimestamp(value) {
	if (value instanceof Date) return value.getTime();
	if (typeof value === 'number') return Number.isFinite(value) ? value : null;
	if (typeof value !== 'string' || !value.trim()) return null;
	const parsed = Date.parse(value);
	return Number.isFinite(parsed) ? parsed : null;
}

/** Contoh: "baru saja", "12 menit lalu", "3 hari lalu". */
export function formatRelativeTime(value, now = Date.now()) {
	const then = toTimestamp(value);
	const current = toTimestamp(now);
	if (then === null || current === null) return '—';
	const delta = current - then;
	if (delta < 0 || delta < MINUTE) return 'baru saja';
	if (delta < HOUR) return `${Math.floor(delta / MINUTE)} menit lalu`;
	if (delta < DAY) return `${Math.floor(delta / HOUR)} jam lalu`;
	if (delta < WEEK) return `${Math.floor(delta / DAY)} hari lalu`;
	if (delta < MONTH) return `${Math.floor(delta / WEEK)} minggu lalu`;
	if (delta < YEAR) return `${Math.floor(delta / MONTH)} bulan lalu`;
	return `${Math.floor(delta / YEAR)} tahun lalu`;
}

export { MINUTE, HOUR, DAY, WEEK, MONTH, YEAR };
