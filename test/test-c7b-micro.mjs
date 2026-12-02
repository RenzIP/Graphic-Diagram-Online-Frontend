import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
	COUNT_UP_DURATION,
	COUNT_UP_SESSION_KEY,
	countUpValue,
	countedThisSession,
	dailyCreatedSeries,
	markCountedThisSession,
	shouldAnimateNumbers
} from '../lib/web/microPolish.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const dashboardCss = read('../app/dashboard.css');
const dashboardPage = read('../app/(app)/dashboard/page.js');
const countUp = read('../components/ui/CountUp.js');

function fakeStorage(initial = {}) {
	const data = { ...initial };
	return {
		getItem: (key) => (Object.hasOwn(data, key) ? data[key] : null),
		setItem: (key, value) => { data[key] = String(value); },
		data
	};
}

test('c7b.count-up reaches the real value and never invents one', () => {
	assert.equal(countUpValue(12, 0), 0);
	assert.equal(countUpValue(12, -50), 0);
	assert.equal(countUpValue(12, COUNT_UP_DURATION), 12);
	assert.equal(countUpValue(12, COUNT_UP_DURATION * 3), 12);
	assert.equal(countUpValue(0, 100), 0);
	assert.equal(countUpValue(Number.NaN, 100), 0);
	assert.equal(countUpValue(-4, 100), 0);
	let previous = -1;
	for (let elapsed = 0; elapsed <= COUNT_UP_DURATION; elapsed += 40) {
		const value = countUpValue(30, elapsed);
		assert.ok(value >= previous, `naik monoton pada ${elapsed}ms`);
		assert.ok(value <= 30, `tidak melewati target pada ${elapsed}ms`);
		previous = value;
	}
	assert.ok(COUNT_UP_DURATION >= 400 && COUNT_UP_DURATION <= 900, 'durasi terasa halus, bukan lambat');
});

test('c7b.reduced motion is respected for numbers and cards', () => {
	assert.equal(shouldAnimateNumbers({}), true);
	assert.equal(shouldAnimateNumbers({ systemPrefersReduced: true }), false);
	assert.equal(shouldAnimateNumbers({ appSetting: true }), false);
	assert.match(countUp, /prefers-reduced-motion: reduce/);
	assert.match(countUp, /data-reduced-motion/);
	assert.match(countUp, /IntersectionObserver/);
	// Kartu miring 0,5–1° dengan transisi 150–200ms dan mati saat reduce.
	const tilt = dashboardCss.match(/transform: rotate\((-?0\.6)deg\);/);
	assert.ok(tilt, 'aturan rotate ada');
	assert.ok(Math.abs(Number(tilt[1])) >= 0.5 && Math.abs(Number(tilt[1])) <= 1, `rotasi=${tilt[1]}deg`);
	assert.match(dashboardCss, /transform 180ms var\(--ease-quiet\)/);
	assert.match(dashboardCss, /@media \(hover: hover\) and \(min-width: 768px\)/);
	assert.match(dashboardCss, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?transform: none;/);
	assert.match(dashboardCss, /html\[data-reduced-motion='true'\][\s\S]*?transform: none;/);
});

test('c7b.count-up runs once per session and tolerates absent storage', () => {
	const storage = fakeStorage();
	assert.equal(countedThisSession(storage), false);
	assert.equal(markCountedThisSession(storage), true);
	assert.equal(storage.data[COUNT_UP_SESSION_KEY], '1');
	assert.equal(countedThisSession(storage), true);
	const broken = {
		getItem() { throw new Error('blokir'); },
		setItem() { throw new Error('blokir'); }
	};
	assert.equal(countedThisSession(broken), false);
	assert.equal(markCountedThisSession(broken), false);
	assert.equal(countedThisSession(null), false);
	// Penanda sesi dibaca komponen dan disimpan setelah animasi dimulai.
	assert.match(countUp, /countedThisSession\(storage\)/);
	assert.match(countUp, /markCountedThisSession\(storage\)/);
	// Angka tidak pernah dirender sebagai teks statis lagi.
	assert.match(dashboardPage, /<CountUp value=\{metric\.value\} \/>/);
});

test('c7b.daily series is only called meaningful with real activity', () => {
	// Waktu dibangun dari tanggal lokal agar hasilnya sama di zona waktu mana pun.
	const now = new Date(2026, 11, 1, 12, 0, 0).getTime();
	const day = (offset, hour = 10) => new Date(2026, 11, 1 + offset, hour).toISOString();
	const empty = dailyCreatedSeries([], now);
	assert.equal(empty.meaningful, false);
	const single = dailyCreatedSeries([{ created_at: day(0) }], now);
	assert.equal(single.meaningful, false, 'satu titik bukan tren');
	const twoSameDay = dailyCreatedSeries([{ created_at: day(0, 9) }, { created_at: day(0, 10) }], now);
	assert.equal(twoSameDay.meaningful, false, 'dua dokumen di hari yang sama tetap satu titik');
	const spread = dailyCreatedSeries([
		{ created_at: day(-2, 9) },
		{ created_at: day(-2, 10) },
		{ created_at: day(0) }
	], now);
	assert.equal(spread.meaningful, true);
	assert.deepEqual(spread.buckets, [0, 0, 0, 0, 2, 0, 1]);
	const outside = dailyCreatedSeries([{ created_at: day(-30) }], now);
	assert.equal(outside.total, 0, 'dokumen lebih tua dari 7 hari tidak dihitung');
});
