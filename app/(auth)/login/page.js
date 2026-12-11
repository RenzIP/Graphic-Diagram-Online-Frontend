'use client';

import { useSearchParams, useRouter } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { Mail, Lock, Eye, EyeOff, Loader2 } from 'lucide-react';
import Button from '../../../components/ui/Button.js';
import Card from '../../../components/ui/Card.js';
import Modal from '../../../components/ui/Modal.js';
import { authApi } from '../../../lib/api/auth.js';
import { authStore, setAuthToken } from '../../../lib/stores/auth.js';
import { WEB_COPY } from '../../../lib/web/copy.js';
import HuskyCharacter from '../../../components/auth/HuskyCharacter.jsx';

const copy = WEB_COPY.auth.masuk;

function LoginPageContent() {
	const searchParams = useSearchParams();
	const router = useRouter();

	const [loading, setLoading] = useState(false);
	const [identifier, setIdentifier] = useState('');
	const [password, setPassword] = useState('');
	const [showPassword, setShowPassword] = useState(false);
	const [rememberMe, setRememberMe] = useState(false);

	// Husky disimpan agar state lama tetap terbaca; tampilannya sengaja disembunyikan.
	const [focusedField, setFocusedField] = useState(null);
	const [loginStatus, setLoginStatus] = useState('idle');
	const [showNotFoundModal, setShowNotFoundModal] = useState(false);

	const oauthError = searchParams.get('error');

	// Tampilkan galat OAuth sekali setelah mount, bukan saat render,
	// supaya tidak memicu efek samping di dalam render (StrictMode aman).
	useEffect(() => {
		if (oauthError) {
			toast.error(copy.oauthGagal, { id: 'oauth-error' });
		}
	}, [oauthError]);

	const handleLogin = async (e) => {
		e.preventDefault();
		if (!identifier || !password) {
			toast.error(copy.validasi);
			setLoginStatus('error');
			setTimeout(() => setLoginStatus('idle'), 2000);
			return;
		}

		setLoading(true);
		try {
			const res = await authApi.login({ identifier, password });
			setLoginStatus('success');
			toast.success(copy.berhasil);

			await setAuthToken(res.token, rememberMe);

			setTimeout(() => {
				const redirectTo = searchParams.get('redirect') || '/dashboard';
				router.push(redirectTo);
			}, 1500);
		} catch (error) {
			console.error('Login error:', error);
			setLoginStatus('error');
			setTimeout(() => setLoginStatus('idle'), 2000);

			const msg = error.message || copy.gagal;
			if (msg === 'account_not_found') {
				setShowNotFoundModal(true);
			} else {
				toast.error(msg === 'invalid username/email or password' ? copy.salah : msg);
			}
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
			transition: { staggerChildren: 0.1, delayChildren: 0.2 }
		}
	};
	const itemVariants = {
		hidden: { opacity: 0, y: 20 },
		visible: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 300, damping: 24 } }
	};

	return (
		<>
			<motion.div
				variants={containerVariants}
				initial="hidden"
				animate="visible"
				className={`auth-ui ${loginStatus === 'error' ? 'animate-[shake_0.5s_ease-in-out]' : ''}`}
			>
				<Card className="auth-card-surface relative p-8 md:p-10">
					<motion.div variants={itemVariants} className="hidden">
						<HuskyCharacter
							isFocusedUsername={focusedField === 'identifier'}
							isFocusedPassword={focusedField === 'password'}
							isPasswordVisible={showPassword}
							loginStatus={loginStatus}
						/>
					</motion.div>

					<motion.div variants={itemVariants} className="mb-6 text-center">
						<h2 className="auth-heading mb-2">{copy.judul}</h2>
						<p className="auth-subtitle">{copy.deskripsi}</p>
					</motion.div>

					<form onSubmit={handleLogin} className="space-y-4" noValidate>
						<motion.div variants={itemVariants} className="space-y-4">
							<div className="auth-input-wrap relative">
								<label htmlFor="login-identifier" className="sr-only">{copy.identitas}</label>
								<div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
									<Mail aria-hidden="true" />
								</div>
								<input
									id="login-identifier"
									data-testid="login-identifier"
									type="text"
									value={identifier}
									onChange={(e) => setIdentifier(e.target.value)}
									onFocus={() => setFocusedField('identifier')}
									onBlur={() => setFocusedField(null)}
									className="auth-input"
									placeholder={copy.identitas}
									disabled={loading}
								/>
							</div>

							<div className="auth-input-wrap relative">
								<label htmlFor="login-password" className="sr-only">{copy.kataSandi}</label>
								<div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
									<Lock aria-hidden="true" />
								</div>
								<input
									id="login-password"
									data-testid="login-password"
									type={showPassword ? 'text' : 'password'}
									value={password}
									onChange={(e) => setPassword(e.target.value)}
									onFocus={() => setFocusedField('password')}
									onBlur={() => setFocusedField(null)}
									className="auth-input"
									placeholder={copy.kataSandi}
									disabled={loading}
								/>
								<button
									type="button"
									data-testid="login-show-password"
									aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
									aria-pressed={showPassword}
									onClick={() => setShowPassword((value) => !value)}
									className="auth-toggle absolute inset-y-0 right-0 flex items-center pr-3"
								>
									{showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
								</button>
							</div>
						</motion.div>

						<motion.div variants={itemVariants} className="auth-meta flex items-center justify-between">
							<div className="flex items-center">
								<input
									id="remember-me"
									data-testid="login-remember"
									name="remember-me"
									type="checkbox"
									checked={rememberMe}
									onChange={(e) => setRememberMe(e.target.checked)}
									className="auth-checkbox"
								/>
								<label htmlFor="remember-me" className="auth-checkbox-label ml-2">{copy.ingat}</label>
							</div>
							<a data-testid="login-forgot" href="/forgot-password" className="font-medium">{copy.lupa}</a>
						</motion.div>

						<motion.div variants={itemVariants}>
							<Button
								type="submit"
								data-testid="login-submit"
								className="auth-primary"
								disabled={loading}
							>
								{loading && loginStatus !== 'success' ? (
									<><Loader2 className="auth-callback" aria-hidden="true" /> {copy.memasukkan}</>
								) : (
									copy.tombol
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
								data-testid="login-google"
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
								data-testid="login-github"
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
					{copy.belumPunya} <a data-testid="login-register" href="/register" className="font-semibold">{WEB_COPY.auth.daftar.judul}</a>
				</motion.div>
			</motion.div>

			<Modal
				open={showNotFoundModal}
				onClose={() => setShowNotFoundModal(false)}
				title={copy.tidakDitemukanJudul}
				data-testid="login-notfound"
			>
				<div className="space-y-4">
					<p className="auth-subtitle">{copy.tidakDitemukanPesan}</p>
					<div className="flex flex-col gap-3">
						<Button
							data-testid="login-notfound-register"
							className="auth-primary"
							onClick={() => router.push('/register')}
						>
							{WEB_COPY.auth.daftar.judul}
						</Button>
						<Button
							variant="outline"
							data-testid="login-notfound-cancel"
							className="auth-oauth"
							onClick={() => setShowNotFoundModal(false)}
						>
							{copy.batal}
						</Button>
					</div>
				</div>
			</Modal>
		</>
	);
}

export default function LoginPage() {
	return (
		<Suspense fallback={<div className="flex min-h-40 items-center justify-center"><Loader2 className="auth-callback" aria-hidden="true" /></div>}>
			<LoginPageContent />
		</Suspense>
	);
}
