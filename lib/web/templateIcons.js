// Ikon kecil untuk kategori template. Dipakai landing dan dashboard agar
// kartu yang sama tidak memiliki dua pemetaan ikon yang berbeda.

import { Database, GitBranch, Network, PanelsTopLeft, Users } from 'lucide-react';

export const TEMPLATE_ICONS = Object.freeze({
	alur: GitBranch,
	data: Database,
	jaringan: Network,
	organisasi: Users,
	desain: PanelsTopLeft
});

export default TEMPLATE_ICONS;
