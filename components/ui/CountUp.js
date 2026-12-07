'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { COUNT_UP_DURATION, countUpValue, countedThisSession, markCountedThisSession, shouldAnimateNumbers } from '../../lib/web/microPolish.js';

// Pola isomorfik: useLayoutEffect hanya di klien agar render server tidak
// memunculkan peringatan "useLayoutEffect does nothing on the server".
const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

function prefersReducedMotion() {
	if (typeof window === 'undefined') return true;
	if (document.documentElement.getAttribute('data-reduced-motion') === 'true') return true;
	return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}

function readSession() {
	try {
		return typeof window === 'undefined' ? null : window.sessionStorage;
	} catch {
		return null;
	}
}

/**
 * Angka statistik yang menghitung naik dari 0 saat pertama kali terlihat.
 * Animasi hanya sekali per sesi (sessionStorage), tidak berulang ketika
 * halaman digulir naik-turun. Nilai non-angka dirender apa adanya.
 */
export default function CountUp({ value, duration = COUNT_UP_DURATION, ...props }) {
	const target = typeof value === 'number' && Number.isFinite(value) ? value : null;
	const nodeRef = useRef(null);
	// Nilai awal selalu 0 agar identik dengan HTML server (hidrasi). Keputusan
	// "animasi sudah lewat sesi ini" diambil di useLayoutEffect sebelum paint,
	// sehingga kunjungan ulang langsung menampilkan angka akhir tanpa kedip
	// dan tanpa ketidakcocokan teks saat hidrasi.
	const [display, setDisplay] = useState(() => (target === null ? value : 0));
	const [animating, setAnimating] = useState(false);

	// Lewati animasi bila penanda sesi sudah ada atau gerak dikurangi; jalan
	// sebelum paint sehingga angka akhir tidak pernah terlihat sebagai "0".
	useIsomorphicLayoutEffect(() => {
		if (target === null || target <= 0) return;
		const storage = readSession();
		const skip = !shouldAnimateNumbers({ appSetting: document.documentElement.getAttribute('data-reduced-motion') === 'true', systemPrefersReduced: prefersReducedMotion() })
			|| countedThisSession(storage);
		if (skip) {
			setDisplay(target);
			markCountedThisSession(storage);
		}
	}, [target]);

	useEffect(() => {
		if (target === null) return undefined;
		const storage = readSession();
		const skip = !shouldAnimateNumbers({ appSetting: document.documentElement.getAttribute('data-reduced-motion') === 'true', systemPrefersReduced: prefersReducedMotion() })
			|| countedThisSession(storage);
		if (skip || target <= 0) {
			setDisplay(target);
			if (target > 0) markCountedThisSession(storage);
			return undefined;
		}
		const node = nodeRef.current;
		if (!node) {
			setDisplay(target);
			return undefined;
		}
		setDisplay(0);
		setAnimating(true);
		let frame = 0;
		let started = 0;
		const run = (now) => {
			const elapsed = now - started;
			setDisplay(countUpValue(target, elapsed, duration));
			if (elapsed < duration) frame = requestAnimationFrame(run);
			else setAnimating(false);
		};
		const start = () => {
			if (started) return;
			markCountedThisSession(storage);
			started = performance.now();
			frame = requestAnimationFrame(run);
		};
		if (typeof IntersectionObserver === 'undefined') {
			start();
			return () => cancelAnimationFrame(frame);
		}
		const observer = new IntersectionObserver((entries) => {
			if (!entries.some((entry) => entry.isIntersecting)) return;
			observer.disconnect();
			start();
		}, { threshold: 0.35 });
		observer.observe(node);
		return () => {
			observer.disconnect();
			cancelAnimationFrame(frame);
		};
	}, [target, duration]);

	if (target === null) return <span {...props}>{value ?? '—'}</span>;
	return (
		<span ref={nodeRef} data-countup-target={target} data-countup-value={display} data-countup-animating={animating ? 'true' : 'false'} {...props}>
			<span aria-hidden="true">{display}</span>
			<span className="sr-only">{target}</span>
		</span>
	);
}
