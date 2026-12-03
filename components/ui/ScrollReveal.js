'use client';

import useInViewOnce from '../../hooks/useInViewOnce.js';

/**
 * Pembungkus scroll-reveal landing. Elemen baru dianimasikan sekali setelah
 * minimal 20% bagiannya terlihat. `variant="stagger"` menganimasikan anak-anak
 * grid secara bertingkat lewat CSS (maksimal enam item), tanpa mengubah struktur
 * DOM agar selektor `> article` / `> a` di e2e dan tata letak grid tetap sama.
 */
export default function ScrollReveal({
	as: Tag = 'div',
	variant = 'block',
	threshold,
	className = '',
	children,
	...props
}) {
	const [ref, visible] = useInViewOnce({ threshold });
	const classes = [
		'scroll-reveal',
		variant === 'stagger' ? 'scroll-reveal-stagger' : '',
		visible ? 'is-revealed' : '',
		className
	].filter(Boolean).join(' ');
	return (
		<Tag ref={ref} className={classes} {...props}>
			{children}
		</Tag>
	);
}
