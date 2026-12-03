'use client';

import { useEffect, useRef, useState } from 'react';
import { REVEAL_THRESHOLD, revealAllowed } from '../lib/web/scrollReveal.js';

// Pola yang sama dengan CountUp C7: preferensi gerak dikurangi mematikan
// animasi dan langsung menampilkan keadaan akhir.
function prefersReducedMotion() {
	if (typeof window === 'undefined') return true;
	if (document.documentElement.getAttribute('data-reduced-motion') === 'true') return true;
	return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}

/**
 * Mengembalikan [ref, terlihat]. `terlihat` bernilai true sekali setelah elemen
 * masuk viewport (IntersectionObserver), lalu observer dilepas sehingga tidak
 * berulang saat pengguna menggulir naik-turun. Bila IntersectionObserver tidak
 * tersedia atau gerak dikurangi, `terlihat` langsung true tanpa animasi.
 */
export default function useInViewOnce({ threshold = REVEAL_THRESHOLD, rootMargin = '0px' } = {}) {
	const ref = useRef(null);
	const [visible, setVisible] = useState(false);

	useEffect(() => {
		const node = ref.current;
		if (!node) return undefined;
		const allowed = revealAllowed({
			systemPrefersReduced: prefersReducedMotion(),
			appSetting: document.documentElement.getAttribute('data-reduced-motion') === 'true'
		});
		if (!allowed || typeof IntersectionObserver === 'undefined') {
			setVisible(true);
			return undefined;
		}
		const observer = new IntersectionObserver((entries) => {
			if (!entries.some((entry) => entry.isIntersecting)) return;
			observer.disconnect();
			setVisible(true);
		}, { threshold, rootMargin });
		observer.observe(node);
		return () => observer.disconnect();
	}, [threshold, rootMargin]);

	return [ref, visible];
}
