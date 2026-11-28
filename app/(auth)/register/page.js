'use client';

import { useState, Suspense } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { User, Mail, Lock, Eye, EyeOff, Loader2, Check, X, Shield } from 'lucide-react';
import zxcvbn from 'zxcvbn';
import Button from '../../../components/ui/Button.js';
import Card from '../../../components/ui/Card.js';
import { authApi } from '../../../lib/api/auth.js';
import { WEB_COPY } from '../../../lib/web/copy.js';

const copy = WEB_COPY.auth.daftar;

function RegisterPageContent() {
	const router = useRouter();
	const [loading, setLoading] = useState(false);
	const [showPassword, setShowPassword] = useState(false);

	const [formData, setFormData] = useState({
		name: '',
		username: '',
		email: '',
		password: '',
		confirmPassword: '',
		agreement: false
	});

	const handleChange = (e) => {
		const { name, value, type, checked } = e.target;
		setFormData((prev) => ({
			...prev,
			[name]: type === 'checkbox' ? checked : value
		}));
	};

	const passwordStrength = formData.password ? zxcvbn(formData.password).score : -1;

	const isPasswordMatch = formData.password && formData.confirmPassword && formData.password === formData.confirmPassword;
	const isPasswordMismatch = formData.password && formData.confirmPassword && formData.password !== formData.confirmPassword;

	const handleRegister = async (e) => {
		e.preventDefault();

		if (!formData.name || !formData.username || !formData.email || !formData.password || !formData.confirmPassword) {
			toast.error(copy.validasi);
			return;
		}
		if (!isPasswordMatch) {
			toast.error(copy.benda);
			return;
		}
		if (!formData.agreement) {
			toast.error(copy.perjanjian);
			return;
		}

		setLoading(true);
		try {
			await authApi.register({
				name: formData.name,
				username: formData.username,
				email: formData.email,
				password: formData.password
			});

			toast.success(copy.berhasil);
			setTimeout(() => {
				router.push('/login');
			}, 2000);
		} catch (error) {
			console.error('Registration error:', error);
			const msg = error.message || copy.gagal;
			toast.error(msg);
		} finally {
			setLoading(false);
		}
	};

	function signInWithGoogle() {
		setLoading(true);
		window.location.href = authApi.getGoogleLoginUrl();
	}

	function signInWithGitHub() {
		setLoading(true);
		window.location.href = authApi.getGitHubLoginUrl();
	}

	const containerVariants = {
		hidden: { opacity: 0 },
		visible: {
			opacity: 1,
			transition: { staggerChildren: 0.1, delayChildren: 0.1 }
		}
	};
	const itemVariants = {
		hidden: { opacity: 0, y: 20 },
		visible: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 300, damping: 24 } }
	};

	return (
		<motion.div variants={containerVariants} initial="hidden" animate="visible" className="auth-ui">
			<Card className="auth-card-surface relative p-8 md:p-10">
				<motion.div variants={itemVariants} className="mb-6 text-center">
					<h2 className="auth-heading mb-2">{copy.judul}</h2>
					<p className="auth-subtitle">{copy.deskripsi}</p>
				</motion.div>

				<form onSubmit={handleRegister} className="space-y-4" noValidate>
					<motion.div variants={itemVariants} className="space-y-3">
						<div className="auth-input-wrap relative">
							<label htmlFor="register-name" className="sr-only">{copy.nama}</label>
							<div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
								<User aria-hidden="true" />
							</div>
							<input
								id="register-name"
								data-testid="register-name"
								type="text"
								name="name"
								value={formData.name}
								onChange={handleChange}
								className="auth-input"
								placeholder={copy.nama}
								disabled={loading}
							/>
						</div>

						<div className="auth-input-wrap relative">
							<label htmlFor="register-username" className="sr-only">{copy.pengguna}</label>
							<div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
								<Shield aria-hidden="true" />
							</div>
							<input
								id="register-username"
								data-testid="register-username"
								type="text"
								name="username"
								value={formData.username}
								onChange={handleChange}
								className="auth-input"
								placeholder={copy.pengguna}
								disabled={loading}
							/>
						</div>

						<div className="auth-input-wrap relative">
							<label htmlFor="register-email" className="sr-only">{copy.email}</label>
							<div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
								<Mail aria-hidden="true" />
							</div>
							<input
								id="register-email"
								data-testid="register-email"
								type="email"
								name="email"
								value={formData.email}
								onChange={handleChange}
								className="auth-input"
								placeholder={copy.email}
								disabled={loading}
							/>
						</div>

						<div className="auth-input-wrap relative">
							<label htmlFor="register-password" className="sr-only">{copy.kataSandi}</label>
							<div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
								<Lock aria-hidden="true" />
							</div>
							<input
								id="register-password"
								data-testid="register-password"
								type={showPassword ? 'text' : 'password'}
								name="password"
								value={formData.password}
								onChange={handleChange}
								className="auth-input"
								placeholder={copy.kataSandi}
								disabled={loading}
							/>
							<button
								type="button"
								data-testid="register-show-password"
								aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
								aria-pressed={showPassword}
								onClick={() => setShowPassword((value) => !value)}
								className="auth-toggle absolute inset-y-0 right-0 flex items-center pr-3"
							>
								{showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
							</button>
						</div>

						{formData.password ? (
							<div className="px-1" data-testid="register-strength" aria-live="polite">
								<div className="mt-2 flex h-1 gap-1">
									{[0, 1, 2, 3].map((level) => (
										<div
											key={level}
											className={`auth-strength flex-1 ${passwordStrength >= level ? `auth-strength-${passwordStrength}` : ''}`}
										/>
									))}
								</div>
								<div className="auth-subtitle mt-1 text-right">{copy.kekuatan[Math.max(passwordStrength, 0)]}</div>
							</div>
						) : null}

						<div className="auth-input-wrap relative">
							<label htmlFor="register-confirm" className="sr-only">{copy.ulangi}</label>
							<div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
								<Lock aria-hidden="true" />
							</div>
							<input
								id="register-confirm"
								data-testid="register-confirm"
								type={showPassword ? 'text' : 'password'}
								name="confirmPassword"
								value={formData.confirmPassword}
								onChange={handleChange}
								className="auth-input"
								placeholder={copy.ulangi}
								disabled={loading}
								aria-invalid={Boolean(isPasswordMismatch)}
							/>
							<div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
								{isPasswordMatch ? <Check className="auth-status-ok" aria-label="Kata sandi sama" /> : null}
								{isPasswordMismatch ? <X className="auth-status-bad" aria-label="Kata sandi berbeda" /> : null}
							</div>
						</div>
					</motion.div>

					<motion.div variants={itemVariants} className="flex items-center pt-2">
						<input
							id="agreement"
							data-testid="register-agreement"
							name="agreement"
							type="checkbox"
							checked={formData.agreement}
							onChange={handleChange}
							className="auth-checkbox"
						/>
						<label htmlFor="agreement" className="auth-checkbox-label ml-2">{copy.syarat}</label>
					</motion.div>

					<motion.div variants={itemVariants}>
						<Button
							type="submit"
							data-testid="register-submit"
							className="auth-primary"
							disabled={loading}
						>
							{loading ? (
								<><Loader2 className="auth-callback" aria-hidden="true" /> {copy.membuat}</>
							) : (
								copy.judul
							)}
						</Button>
					</motion.div>
				</form>

				<motion.div variants={itemVariants} className="mt-6">
					<div className="relative">
						<div className="absolute inset-0 flex items-center">
							<div className="auth-divider w-full" />
						</div>
						<div className="relative flex justify-center">
							<span className="auth-divider-label px-2">{copy.atau}</span>
						</div>
					</div>

					<div className="mt-6 grid grid-cols-2 gap-3">
						<Button
							variant="outline"
							data-testid="register-google"
							className="auth-oauth"
							onClick={signInWithGoogle}
							disabled={loading}
						>
							<svg className="mr-2" viewBox="0 0 24 24" aria-hidden="true">
								<path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
								<path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
								<path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
								<path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
							</svg>
							Google
						</Button>
						<Button
							variant="outline"
							data-testid="register-github"
							className="auth-oauth"
							onClick={signInWithGitHub}
							disabled={loading}
						>
							<svg className="mr-2" viewBox="0 0 24 24" aria-hidden="true">
								<path d="M12 2C6.477 2 2 6.477 2 12c0 4.42 2.865 8.166 6.839 9.49.5.092.682-.217.682-.482 0-.237-.008-.866-.013-1.7-2.782.603-3.369-1.34-3.369-1.34-.454-1.156-1.11-1.462-1.11-1.462-.908-.62.069-.608.069-.608 1.003.07 1.531 1.03 1.531 1.03.892 1.529 2.341 1.087 2.91.831.092-.646.35-1.086.636-1.336-2.22-.253-4.555-1.11-4.555-4.943 0-1.091.39-1.984 1.029-2.683-.103-.253-.446-1.27.098-2.647 0 0 .84-.269 2.75 1.025A9.578 9.578 0 0112 6.836c.85.004 1.705.114 2.504.336 1.909-1.294 2.747-1.025 2.747-1.025.546 1.379.203 2.394.1 2.647.64.699 1.028 1.592 1.028 2.683 0 3.842-2.339 4.687-4.566 4.935.359.309.678.919.678 1.852 0 1.336-.012 2.415-.012 2.743 0 .267.18.578.688.48C19.138 20.161 22 16.418 22 12c0-5.523-4.477-10-10-10z" />
							</svg>
							GitHub
						</Button>
					</div>
				</motion.div>
			</Card>

			<motion.div variants={itemVariants} className="auth-meta mt-8 text-center">
				{copy.sudahPunya} <a data-testid="register-login" href="/login" className="font-semibold">{WEB_COPY.auth.masuk.tombol}</a>
			</motion.div>
		</motion.div>
	);
}

export default function RegisterPage() {
	return (
		<Suspense fallback={<div className="flex min-h-40 items-center justify-center"><Loader2 className="auth-callback" aria-hidden="true" /></div>}>
			<RegisterPageContent />
		</Suspense>
	);
}
