import Button from '../components/ui/Button.js';
import BrandLogo from '../components/ui/BrandLogo.js';
import Card from '../components/ui/Card.js';

const features = [
	{
		title: 'Visual speed, text precision',
		description: 'Move between canvas and DSL without friction. Teams can draft ideas fast, then refine them with structure.',
		accent: 'linear-gradient(135deg, rgba(99,102,241,0.75), rgba(56,189,248,0.75))'
	},
	{
		title: 'Collaboration built into the canvas',
		description: 'Presence, autosave, version history, and editor feedback stay visible without turning the UI into noise.',
		accent: 'linear-gradient(135deg, rgba(124,58,237,0.75), rgba(99,102,241,0.75))'
	},
	{
		title: 'Production-grade outputs',
		description: 'Export diagrams in the formats teams already expect while keeping the workspace calm, sharp, and consistent.',
		accent: 'linear-gradient(135deg, rgba(56,189,248,0.75), rgba(34,197,94,0.72))'
	}
];

const stats = [
	['Hybrid workflow', 'Visual + DSL editing'],
	['Cloud-ready', 'Realtime teamwork'],
	['Export suite', 'PNG, SVG, JSON, DSL']
];

export default function HomePage() {
	return (
		<div className="min-h-screen overflow-hidden bg-[var(--canvas)] text-[var(--text)]">
			<div className="hero-orb left-[-8rem] top-[4rem] h-72 w-72 bg-indigo-500/30"></div>
			<div className="hero-orb right-[-6rem] top-[16rem] h-80 w-80 bg-sky-500/24"></div>
			<div className="hero-orb bottom-[-10rem] left-[22%] h-80 w-80 bg-violet-500/20"></div>

			<nav className="fixed top-0 z-50 w-full border-b border-[var(--border)] bg-[var(--surface)]">
				<div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
					<a href="/">
						<BrandLogo
							markClassName="h-4 w-4"
							iconClassName="h-3 w-3"
							nameClassName="text-lg font-normal"
							subtitleClassName="hidden"
						/>
					</a>

					<div className="flex items-center gap-2">
						<Button variant="ghost" size="sm" href="/login">Masuk</Button>
						<Button variant="primary" size="sm" href="/register">Buat akun</Button>
					</div>
				</div>
			</nav>

			<section className="relative px-4 pt-32 pb-16 sm:px-6 lg:px-8">
				<div className="hero-grid absolute inset-x-0 top-0 h-[720px]"></div>
				<div className="mx-auto max-w-6xl">
					<div className="max-w-3xl">
						<div className="section-kicker mb-6">
							<span className="hidden h-2 w-2 rounded-full bg-emerald-400"></span>
							Kanvas untuk sistem yang kompleks
						</div>
						<h1 className="font-serif text-[clamp(44px,6vw,72px)] leading-[1.08] tracking-[-0.03em] text-[var(--text)]">
							Gambar sistem yang kompleks, <em className="italic text-[var(--accent)]">dengan jernih.</em>
						</h1>
						<p className="mt-6 max-w-[340px] text-[15px] leading-7 text-[var(--text-muted)]">
							Kanvas, DSL, dan kolaborasi realtime dalam satu ruang kerja yang tenang.
						</p>
						<div className="mt-10 flex flex-col gap-3 sm:flex-row">
							<Button variant="accent" size="lg" href="/register">Mulai sekarang</Button>
							<Button variant="secondary" size="lg" href="/dashboard">Lihat demo</Button>
						</div>
						<div className="mt-12 flex flex-wrap border-y border-[var(--border)]">
							{stats.map(([label, value], index) => (
								<div key={label} className={`px-5 py-4 ${index === 0 ? 'pl-0' : ''}`}>
									<div className="text-[11px] text-[var(--text-faint)]">{label}</div>
									<div className="mt-1 text-sm text-[var(--text)]">{value}</div>
								</div>
							))}
						</div>
					</div>

					<div className="glass-panel mt-16 overflow-hidden rounded-[12px] border border-[var(--border)] bg-[var(--surface)]">
						<div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
							<span className="text-[11px] tracking-[0.02em] text-[var(--text-faint)]">Checkout Flow</span>
							<span className="inline-flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
								<span className="h-1.5 w-1.5 rounded-full bg-[var(--success)]"></span>
								Live
							</span>
						</div>
						<div className="grid md:grid-cols-[180px_1fr]">
							<aside className="hidden border-r border-[var(--border)] p-4 md:block">
								<div className="mb-4 text-[11px] tracking-[0.02em] text-[var(--text-faint)]">Shapes</div>
								<div className="space-y-1">
									{['Flowchart', 'ERD', 'Network', 'UML'].map((item) => (
										<div key={item} className="flex items-center gap-3 rounded-[6px] px-2 py-2 text-xs text-[var(--text-muted)] hover:bg-[var(--surface-hover)]">
											<span className="h-3 w-3 rounded-[2px] border border-[var(--border-strong)]"></span>
											{item}
										</div>
									))}
								</div>
							</aside>
							<div className="relative bg-[var(--canvas)]">
								<svg className="h-[320px] w-full" viewBox="0 0 780 420">
									<defs>
										<linearGradient id="nodeFill" x1="0%" x2="100%" y1="0%" y2="100%">
											<stop offset="0%" stopColor="var(--surface-elevated)" />
											<stop offset="100%" stopColor="var(--surface-elevated)" />
										</linearGradient>
										<linearGradient id="line" x1="0%" x2="100%" y1="0%" y2="0%">
											<stop offset="0%" stopColor="var(--text-faint)" />
											<stop offset="100%" stopColor="var(--accent)" />
										</linearGradient>
										<pattern id="dots" width="24" height="24" patternUnits="userSpaceOnUse">
											<circle cx="1" cy="1" r="1" fill="var(--text-faint)" opacity="0.18" />
										</pattern>
									</defs>
									<rect width="100%" height="100%" fill="url(#dots)" />
									<path d="M204 131H316" stroke="url(#line)" strokeWidth="1.5" fill="none" />
									<path d="M464 131H578" stroke="url(#line)" strokeWidth="1.5" fill="none" />
									<path d="M390 190V274H190V178" stroke="var(--text-faint)" strokeWidth="1" strokeDasharray="4 4" fill="none" />
									<g transform="translate(56 96)">
										<rect width="148" height="70" rx="8" fill="url(#nodeFill)" stroke="var(--border-strong)" />
										<text x="74" y="36" fill="var(--text)" fontSize="13" textAnchor="middle">Cart review</text>
										<text x="74" y="54" fill="var(--text-faint)" fontSize="10" textAnchor="middle">Customer validates order</text>
									</g>
									<g transform="translate(316 72)">
										<rect width="148" height="118" rx="8" fill="url(#nodeFill)" stroke="var(--accent)" />
										<text x="74" y="36" fill="var(--text)" fontSize="13" textAnchor="middle">Payment check</text>
										<text x="74" y="58" fill="var(--text-faint)" fontSize="10" textAnchor="middle">Card authorized?</text>
										<rect x="22" y="78" width="104" height="22" rx="6" fill="var(--surface)" stroke="var(--accent)" />
										<text x="74" y="93" fill="var(--accent)" fontSize="10" textAnchor="middle">Decision node</text>
										<rect x="-3" y="-3" width="6" height="6" rx="1" fill="var(--surface)" stroke="var(--accent)" />
										<rect x="145" y="115" width="6" height="6" rx="1" fill="var(--surface)" stroke="var(--accent)" />
									</g>
									<g transform="translate(578 96)">
										<rect width="148" height="70" rx="8" fill="url(#nodeFill)" stroke="var(--border-strong)" />
										<text x="74" y="36" fill="var(--text)" fontSize="13" textAnchor="middle">Order complete</text>
										<text x="74" y="54" fill="var(--text-faint)" fontSize="10" textAnchor="middle">Receipt and fulfillment</text>
									</g>
									<g transform="translate(116 274)">
										<rect width="148" height="62" rx="8" fill="url(#nodeFill)" stroke="var(--border-strong)" />
										<text x="74" y="36" fill="var(--text)" fontSize="12" textAnchor="middle">Retry checkout</text>
									</g>
									<g transform="translate(430 210)">
										<path d="M0,0 L11,11 L4.8,11 L0,20 Z" fill="var(--accent)" />
										<rect x="12" y="12" width="46" height="20" rx="6" fill="var(--accent)" />
										<text x="35" y="26" fill="var(--accent-ink)" fontSize="10" textAnchor="middle">Anda</text>
									</g>
								</svg>
							</div>
						</div>
					</div>
				</div>
			</section>

			<section className="border-t border-[var(--border)] px-4 sm:px-6 lg:px-8">
				<div className="mx-auto grid max-w-6xl gap-12 py-24 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
					<div>
						<p className="section-kicker mb-4">Satu bahasa visual</p>
						<h2 className="max-w-md font-serif text-3xl tracking-[-0.03em] text-[var(--text)] sm:text-4xl">{features[0].title}</h2>
						<p className="mt-5 max-w-md text-[15px] leading-7 text-[var(--text-muted)]">{features[0].description}</p>
					</div>
					<div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6">
						<pre className="overflow-x-auto font-mono text-xs leading-6 text-[var(--text-muted)]">{`node "Cart review"
node "Payment check" -> "Order complete"
edge "Cart review" -> "Payment check" : label "submit"
style "Payment check" : fill var(--surface), stroke var(--accent)`}</pre>
					</div>
				</div>
			</section>

			<section className="border-t border-[var(--border)] px-4 sm:px-6 lg:px-8">
				<div className="mx-auto grid max-w-6xl gap-12 py-24 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
					<Card className="order-2 rounded-[12px] border border-[var(--border)] p-6 lg:order-1">
						<div className="space-y-0 divide-y divide-[var(--border)]">
							{['Kehadiran tim di kanvas', 'Perubahan tersimpan otomatis', 'Riwayat versi yang rapi'].map((item) => (
								<div key={item} className="flex items-center justify-between py-4 text-sm text-[var(--text-muted)]">
									<span>{item}</span>
									<span className="h-1.5 w-1.5 rounded-full border border-[var(--border-strong)]"></span>
								</div>
							))}
						</div>
					</Card>
					<div className="order-1 lg:order-2">
						<p className="section-kicker mb-4">Bersama, tanpa bising</p>
						<h2 className="max-w-md font-serif text-3xl tracking-[-0.03em] text-[var(--text)] sm:text-4xl">{features[1].title}</h2>
						<p className="mt-5 max-w-md text-[15px] leading-7 text-[var(--text-muted)]">{features[1].description}</p>
					</div>
				</div>
			</section>

			<section className="border-t border-[var(--border)] px-4 sm:px-6 lg:px-8">
				<div className="mx-auto flex max-w-6xl flex-col gap-8 py-24 md:flex-row md:items-end md:justify-between">
					<h2 className="max-w-xl font-serif text-3xl tracking-[-0.03em] text-[var(--text)] sm:text-4xl">
						Satu ruang untuk ide, struktur, dan keputusan.
					</h2>
					<Button variant="primary" size="lg" href="/register">Buat workspace</Button>
				</div>
			</section>

			<footer className="border-t border-[var(--border)] px-4 py-10 sm:px-6 lg:px-8">
				<div className="mx-auto flex max-w-6xl flex-col gap-8 text-sm text-[var(--text-muted)] md:flex-row md:items-start md:justify-between">
					<div>
						<div className="font-serif text-base text-[var(--text)]">GraDiOl</div>
						<div className="mt-1 text-[11px] text-[var(--text-faint)]">Graphic Diagram Online</div>
					</div>
					<div className="flex flex-wrap gap-6 text-xs">
						<a href="/login" className="hover:text-[var(--text)]">Masuk</a>
						<a href="/register" className="hover:text-[var(--text)]">Daftar</a>
						<a href="/dashboard" className="hover:text-[var(--text)]">Dashboard</a>
					</div>
					<div className="text-[11px] text-[var(--text-faint)]">© 2026 GraDiOl</div>
				</div>
			</footer>
		</div>
	);
}
