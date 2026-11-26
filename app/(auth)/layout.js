import BrandLogo from '../../components/ui/BrandLogo.js';
import AnimatedBackground from '../../components/auth/AnimatedBackground.jsx';
import ClientToaster from '../../components/auth/ClientToaster.jsx';

export default function AuthLayout({ children }) {
	return (
		<div className="auth-page relative flex min-h-screen items-center justify-center overflow-hidden bg-[var(--canvas)] px-4 py-12 sm:px-6 lg:px-8">
			<AnimatedBackground />
			<ClientToaster />

			<div className="auth-card relative z-10 w-full max-w-[400px]">
				<div className="mb-8 flex justify-center">
					<a href="/">
						<BrandLogo subtitle="Visual Diagram Studio" />
					</a>
				</div>
				{children}
			</div>
		</div>
	);
}
