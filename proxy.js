import { NextResponse } from 'next/server';

// `/settings` juga terbuka untuk tamu: preferensi lokal tetap bisa diubah,
// sementara bagian profil/akun sendirian menampilkan ajakan masuk.
const PUBLIC_ROUTES = ['/', '/login', '/register', '/forgot-password', '/auth/callback', '/demo', '/dashboard', '/settings'];

export function proxy(request) {
	const { pathname } = request.nextUrl;
	const isPublic =
		PUBLIC_ROUTES.some((route) => pathname === route) ||
		pathname.startsWith('/_next') ||
		pathname.startsWith('/api') ||
		pathname.startsWith('/editor/demo') ||
		pathname.startsWith('/editor/local-') ||
		pathname === '/favicon.svg' ||
		pathname === '/robots.txt';

	if (isPublic) return NextResponse.next();

	// `session_hint` hanya penanda non-rahasia (tanpa token) yang diatur klien
	// setelah sesi terbentuk; token sesungguhnya ada di cookie HttpOnly backend.
	const hasSession = Boolean(request.cookies.get('session_hint')?.value);
	if (!hasSession) {
		const url = request.nextUrl.clone();
		url.pathname = '/login';
		url.searchParams.set('redirect', pathname);
		return NextResponse.redirect(url);
	}

	return NextResponse.next();
}

export const config = {
	matcher: ['/((?!.*\\.).*)']
};
