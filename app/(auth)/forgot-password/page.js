'use client';

import { motion } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import Button from '../../../components/ui/Button.js';
import Card from '../../../components/ui/Card.js';
import { WEB_COPY } from '../../../lib/web/copy.js';

const copy = WEB_COPY.auth.lupa;

export default function ForgotPasswordPage() {
	const itemVariants = {
		hidden: { opacity: 0, y: 20 },
		visible: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 300, damping: 24 } }
	};

	return (
		<motion.div initial="hidden" animate="visible" className="auth-ui">
			<Card className="auth-card-surface relative p-8 md:p-10">
				<motion.div variants={itemVariants} className="mb-6 text-center">
					<h2 className="auth-heading mb-2">{copy.judul}</h2>
					<p className="auth-subtitle">{copy.deskripsi}</p>
				</motion.div>

				<motion.div variants={itemVariants} className="space-y-3 text-sm" data-testid="forgot-info">
					{copy.detail.map((paragraph) => (
						<p key={paragraph} className="auth-subtitle">{paragraph}</p>
					))}
				</motion.div>

				<motion.div variants={itemVariants} className="mt-6 grid gap-3">
					<Button href="/settings" data-testid="forgot-settings" className="auth-primary">
						{copy.pengaturan}
					</Button>
					<Button href="/login" variant="outline" data-testid="forgot-back" className="auth-oauth">
						<ArrowLeft aria-hidden="true" />
						{copy.kembali}
					</Button>
				</motion.div>
			</Card>
		</motion.div>
	);
}
