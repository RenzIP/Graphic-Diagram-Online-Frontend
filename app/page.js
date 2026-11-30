'use client';

import { useEffect, useState } from 'react';
import {
	ArrowRight,
	Check,
	ChevronDown,
	Code2,
	Database,
	Download,
	GitBranch,
	History,
	LayoutTemplate,
	Menu,
	MousePointer2,
	Network,
	PanelsTopLeft,
	Plus,
	Search,
	Shapes,
	Users,
	X
} from 'lucide-react';
import Button from '../components/ui/Button.js';
import BrandLogo from '../components/ui/BrandLogo.js';
import { FeatureCard, SectionHeader, TemplateCard } from '../components/ui/WebPrimitives.js';
import { WEB_COPY } from '../lib/web/copy.js';
import {
	HERO_SELECTION,
	LANDING_DSL,
	LANDING_THUMBNAIL,
	LANDING_TEMPLATE_FILTERS,
	LANDING_TEMPLATES,
	SHAPE_COUNT
} from '../lib/web/landingData.js';

const copy = WEB_COPY.landing;

const featureIcons = [Shapes, GitBranch, Users, History, Download, LayoutTemplate];
const navItems = [
	{ id: 'fitur', label: copy.nav.fitur },
	{ id: 'cara', label: copy.nav.caraKerja },
	{ id: 'template', label: copy.nav.template },
	{ id: 'faq', label: copy.nav.faq }
];

const templateIcons = {
	alur: GitBranch,
	data: Database,
	jaringan: Network,
	organisasi: Users,
	desain: PanelsTopLeft
};

function MockupPanel() {
	return (
		<div className="hero-mockup" data-testid="hero-mockup" aria-label={copy.preview.judul}>
			<div className="mockup-topbar">
				<span className="mockup-window-dots" aria-hidden="true"><i /><i /><i /></span>
				<span className="mockup-title">{copy.preview.judul}</span>
				<span className="status-pill mockup-status">{copy.preview.status}</span>
			</div>
			<div className="mockup-main">
				<aside className="mockup-shapes" aria-label={copy.preview.panelBentuk}>
					<p className="mockup-panel-label">{copy.preview.panelBentuk}</p>
					<div className="mockup-search"><Search size={13} strokeWidth={1.5} aria-hidden="true" /><span>{copy.preview.node[0]}</span></div>
					<div className="mockup-categories">
						{copy.preview.kategori.map((item) => <span key={item}>{item}</span>)}
					</div>
					<div className="mockup-shape-grid" aria-hidden="true">
						{featureIcons.slice(0, 6).map((Icon, index) => (
							<span key={index} className="mockup-shape-item"><Icon size={15} strokeWidth={1.5} /></span>
						))}
					</div>
					<div className="mockup-add"><Plus size={13} strokeWidth={1.5} aria-hidden="true" /> {copy.preview.panelBentuk}</div>
				</aside>
				<div className="mockup-canvas">
					<div className="mockup-diagram" dangerouslySetInnerHTML={{ __html: LANDING_THUMBNAIL }} />
					<div className="mockup-selection" style={HERO_SELECTION} aria-hidden="true">
						<i /><i /><i /><i />
					</div>
					<span className="mockup-cursor cursor-anggota"><MousePointer2 size={12} strokeWidth={1.5} aria-hidden="true" /> Anggota</span>
					<span className="mockup-cursor cursor-anda"><MousePointer2 size={12} strokeWidth={1.5} aria-hidden="true" /> {copy.preview.kursor}</span>
				</div>
			</div>
			<div className="mockup-dock" role="tablist" aria-label={copy.dsl.judul}>
				<button type="button" role="tab" aria-selected="true"><Code2 size={13} strokeWidth={1.5} aria-hidden="true" /> {copy.preview.dsl}</button>
				<button type="button" role="tab" aria-selected="false"><Shapes size={13} strokeWidth={1.5} aria-hidden="true" /> {copy.preview.kanvas}</button>
				<span className="mockup-dock-meta">3 node · 2 sambungan</span>
			</div>
		</div>
	);
}

function DslPanel() {
	const [tab, setTab] = useState('kanvas');
	return (
		<div className="dsl-panel" data-testid="dsl-panel">
			<div className="dsl-tabs" role="tablist" aria-label={copy.dsl.judul}>
				<button
					type="button"
					role="tab"
					aria-selected={tab === 'kanvas'}
					data-testid="dsl-tab-kanvas"
					className={tab === 'kanvas' ? 'is-active' : ''}
					onClick={() => setTab('kanvas')}
				>
					{copy.dsl.tabKanvas}
				</button>
				<button
					type="button"
					role="tab"
					aria-selected={tab === 'dsl'}
					data-testid="dsl-tab-dsl"
					className={tab === 'dsl' ? 'is-active' : ''}
					onClick={() => setTab('dsl')}
				>
					{copy.dsl.tabDsl}
				</button>
			</div>
			{tab === 'kanvas' ? (
				<div className="dsl-canvas" role="tabpanel" data-testid="dsl-canvas" dangerouslySetInnerHTML={{ __html: LANDING_THUMBNAIL }} />
			) : (
				<div className="dsl-source" role="tabpanel" data-testid="dsl-source">
					<pre><code>{LANDING_DSL}</code></pre>
					<p className="dsl-arsip">{copy.dsl.arsip}</p>
				</div>
			)}
		</div>
	);
}

function FaqList() {
	const [open, setOpen] = useState(0);
	return (
		<div className="faq-list" data-testid="faq-list">
			{copy.faq.item.map((item, index) => {
				const expanded = open === index;
				return (
					<div className="faq-item" key={item.t}>
						<h3>
							<button
								type="button"
								className="faq-trigger"
								aria-expanded={expanded}
								aria-controls={`faq-jawaban-${index}`}
								data-testid={`faq-trigger-${index}`}
								onClick={() => setOpen(expanded ? -1 : index)}
							>
								<span>{item.t}</span>
								<ChevronDown size={18} strokeWidth={1.5} aria-hidden="true" className={expanded ? 'is-open' : ''} />
							</button>
						</h3>
						{expanded ? <p id={`faq-jawaban-${index}`} className="faq-answer">{item.j}</p> : null}
					</div>
				);
			})}
		</div>
	);
}

export default function LandingPage() {
	const [menuOpen, setMenuOpen] = useState(false);
	const [scrolled, setScrolled] = useState(false);
	const [templateFilter, setTemplateFilter] = useState('semua');
	const visibleTemplates = templateFilter === 'semua'
		? LANDING_TEMPLATES
		: LANDING_TEMPLATES.filter((item) => item.category === templateFilter);

	useEffect(() => {
		const onScroll = () => setScrolled(window.scrollY > 8);
		onScroll();
		window.addEventListener('scroll', onScroll, { passive: true });
		return () => window.removeEventListener('scroll', onScroll);
	}, []);

	return (
		<div className="landing-page">
			<header className={`landing-nav${scrolled ? ' is-scrolled' : ''}`}>
				<div className="landing-container landing-nav-inner">
					<BrandLogo compact />
					<nav className="landing-nav-links" aria-label="Navigasi utama">
						{navItems.map((item) => <a key={item.id} href={`#${item.id}`}>{item.label}</a>)}
					</nav>
					<div className="landing-nav-actions">
						<Button href="/login" variant="ghost" size="sm">{copy.nav.masuk}</Button>
						<Button href="/register" variant="accent" size="sm">{copy.nav.daftar}</Button>
					</div>
					<button
						type="button"
						className="landing-menu-button"
						aria-label={menuOpen ? copy.nav.tutupMenu : copy.nav.bukaMenu}
						aria-expanded={menuOpen}
						data-testid="landing-menu-button"
						onClick={() => setMenuOpen((value) => !value)}
					>
						{menuOpen ? <X size={20} strokeWidth={1.5} /> : <Menu size={20} strokeWidth={1.5} />}
					</button>
				</div>
				{menuOpen ? (
					<nav className="landing-mobile-menu" aria-label="Navigasi seluler" data-testid="landing-mobile-menu">
						{navItems.map((item) => (
							<a key={item.id} href={`#${item.id}`} onClick={() => setMenuOpen(false)}>{item.label}</a>
						))}
						<a href="/login" onClick={() => setMenuOpen(false)}>{copy.nav.masuk}</a>
						<a href="/register" onClick={() => setMenuOpen(false)}>{copy.nav.daftar}</a>
					</nav>
				) : null}
			</header>

			<main>
				<section className="landing-hero" aria-labelledby="landing-judul">
					<div className="landing-container landing-hero-grid">
						<div className="landing-hero-copy">
							<p className="section-kicker">{copy.hero.eyebrow}</p>
							<h1 id="landing-judul">{copy.hero.titleSatu} <em>{copy.hero.titleDua}</em></h1>
							<p className="landing-hero-subtitle">{copy.hero.subtitle}</p>
							<div className="landing-hero-actions">
								<Button href="/register" variant="accent" size="lg">{copy.hero.mulai} <ArrowRight size={16} strokeWidth={1.5} /></Button>
								<Button href="/editor/demo" variant="secondary" size="lg">{copy.hero.demo}</Button>
							</div>
							<ul className="landing-facts">
								{copy.hero.fakta.map((fact) => <li key={fact}>{fact}</li>)}
							</ul>
							<p className="landing-shape-count">{SHAPE_COUNT} bentuk terdaftar di pustaka bentuk.</p>
						</div>
						<MockupPanel />
					</div>
				</section>

				<section className="landing-section" id="dsl" aria-labelledby="dsl-judul">
					<div className="landing-container landing-split">
						<SectionHeader kicker={copy.dsl.kicker} title={copy.dsl.judul} description={copy.dsl.deskripsi} titleId="dsl-judul" />
						<ul className="landing-bullets">
							{copy.dsl.poin.map((point) => <li key={point}><Check size={15} strokeWidth={1.5} aria-hidden="true" /> {point}</li>)}
						</ul>
						<DslPanel />
					</div>
				</section>

				<section className="landing-section" id="fitur" aria-labelledby="fitur-judul">
					<div className="landing-container">
						<SectionHeader kicker={copy.fitur.kicker} title={copy.fitur.judul} titleId="fitur-judul" />
						<div className="landing-feature-grid" data-testid="landing-features">
							{copy.fitur.item.map((item, index) => {
								const Icon = featureIcons[index];
								const description = index === 0 ? `${SHAPE_COUNT} bentuk terdaftar. ${item.deskripsi}` : item.deskripsi;
								return (
									<FeatureCard key={item.judul} icon={<Icon size={22} strokeWidth={1.5} />} title={item.judul} description={description} featured={index === 0} />
								);
							})}
						</div>
					</div>
				</section>

				<section className="landing-section" id="template" aria-labelledby="template-judul">
					<div className="landing-container">
						<SectionHeader kicker={copy.template.kicker} title={copy.template.judul} description={copy.template.deskripsi} titleId="template-judul" />
						<div className="landing-template-filters" role="group" aria-label={copy.template.filterLabel} data-testid="landing-template-filters">
							{LANDING_TEMPLATE_FILTERS.map((filter) => (
								<button
									key={filter.id}
									type="button"
									className={`landing-template-chip${templateFilter === filter.id ? ' is-active' : ''}`}
									aria-pressed={templateFilter === filter.id}
									data-testid={`template-filter-${filter.id}`}
									onClick={() => setTemplateFilter(filter.id)}
								>
									{filter.label}
								</button>
							))}
						</div>
						<div className="landing-template-grid" data-testid="landing-templates">
							{visibleTemplates.map((item) => {
								const Icon = templateIcons[item.icon];
								return (
									<TemplateCard
										key={item.key}
										name={item.label}
										description={item.deskripsi}
										meta={item.meta}
										thumbnail={item.thumbnail}
										href={item.href}
										icon={<Icon size={14} strokeWidth={1.5} />}
										featured={item.featured}
										actionLabel={copy.template.gunakan}
										data-testid={`template-${item.key}`}
										namePrefix={`${copy.template.buka}: `}
									/>
								);
							})}
						</div>
					</div>
				</section>

				<section className="landing-section" id="cara" aria-labelledby="cara-judul">
					<div className="landing-container">
						<SectionHeader kicker={copy.cara.kicker} title={copy.cara.judul} titleId="cara-judul" />
						<ol className="landing-steps" data-testid="landing-steps">
							{copy.cara.langkah.map((item, index) => (
								<li key={item.judul}>
									<span className="step-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
									<span className="step-visual" aria-hidden="true">{index === 0 ? <LayoutTemplate size={22} strokeWidth={1.5} /> : index === 1 ? <Code2 size={22} strokeWidth={1.5} /> : <ShareIcon />}</span>
									<h3>{item.judul}</h3>
									<p>{item.deskripsi}</p>
								</li>
							))}
						</ol>
					</div>
				</section>

				<section className="landing-section" id="faq" aria-labelledby="faq-judul">
					<div className="landing-container landing-faq-grid">
						<SectionHeader kicker={copy.faq.kicker} title={copy.faq.judul} titleId="faq-judul" />
						<FaqList />
					</div>
				</section>

				<section className="landing-cta" aria-labelledby="cta-judul">
					<div className="landing-container landing-cta-inner">
						<h2 id="cta-judul">{copy.penutup.judul}</h2>
						<Button href="/dashboard" variant="accent" size="lg">{copy.penutup.tombol} <ArrowRight size={16} strokeWidth={1.5} /></Button>
					</div>
				</section>
			</main>

			<footer className="landing-footer">
				<div className="landing-container landing-footer-inner">
					<div className="landing-footer-brand">
						<BrandLogo compact />
						<p>{copy.footer.subtitle}</p>
					</div>
					<nav aria-label="Tautan footer">
						<a href="#fitur">{copy.footer.tentang}: {copy.nav.fitur}</a>
						<a href="#template">{copy.nav.template}</a>
						<a href="#faq">{copy.nav.faq}</a>
						<a href="/login">{copy.nav.masuk}</a>
						<a href="/register">{copy.nav.daftar}</a>
					</nav>
					<p className="landing-copyright">© {new Date().getFullYear()} {copy.footer.hakCipta}</p>
				</div>
			</footer>
		</div>
	);
}

function ShareIcon() {
	return <Download size={22} strokeWidth={1.5} />;
}
