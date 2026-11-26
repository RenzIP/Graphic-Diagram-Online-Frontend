import './globals.css';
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

export const metadata = {
	title: 'GraDiOl',
	description: 'Graphic Diagram Online',
	icons: {
		icon: '/favicon.svg'
	}
};

export default function RootLayout({ children }) {
	return (
		<html lang="en" className={`${inter.variable} ${instrument.variable} ${geistMono.variable}`}>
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
