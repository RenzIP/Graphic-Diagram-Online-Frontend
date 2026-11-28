import './globals.css';
import './landing.css';
import './dashboard.css';
import './settings.css';
import { Inter, Instrument_Serif, Geist_Mono } from 'next/font/google';
import AuthInit from '../components/layout/AuthInit.js';
import ThemeProvider from '../components/layout/ThemeProvider.js';
import Toast from '../components/ui/Toast.js';

const inter = Inter({
	subsets: ['latin'],
	display: 'swap',
	variable: '--font-inter'
});

const instrument = Instrument_Serif({
	weight: '400',
	style: ['normal', 'italic'],
	subsets: ['latin'],
	display: 'swap',
	variable: '--font-instrument'
});

const geistMono = Geist_Mono({
	subsets: ['latin'],
	display: 'swap',
	variable: '--font-geist-mono'
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
const siteDescription = 'Kanvas visual, DSL teks, dan kolaborasi langsung dalam satu ruang kerja.';

export const metadata = {
	metadataBase: new URL(siteUrl),
	title: 'GraDiOl — Diagram teknis untuk tim',
	description: siteDescription,
	openGraph: {
		type: 'website',
		locale: 'id_ID',
		siteName: 'GraDiOl',
		title: 'GraDiOl — Diagram teknis untuk tim',
		description: siteDescription
	},
	icons: {
		icon: '/favicon.svg'
	}
};

// P10: apply the saved theme before hydration so a light preference never
// flashes dark. The inline script mirrors ThemeProvider's system resolution.
const themeScript = `(function(){try{var p=JSON.parse(localStorage.getItem('user_settings')||'{}');var t=p.theme==='system'?(window.matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'):p.theme;if(t==='light'){document.documentElement.setAttribute('data-theme','light')}else{document.documentElement.removeAttribute('data-theme')}}catch(e){}})();`;

export default function RootLayout({ children }) {
	return (
		<html lang="id" suppressHydrationWarning className={`${inter.variable} ${instrument.variable} ${geistMono.variable}`}>
			<head>
				<script dangerouslySetInnerHTML={{ __html: themeScript }} />
			</head>
			<body>
				<ThemeProvider>
					<AuthInit />
					{children}
					<Toast />
				</ThemeProvider>
			</body>
		</html>
	);
}
