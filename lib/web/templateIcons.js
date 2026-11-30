// Ikon kecil untuk kategori template. Dipakai landing dan dashboard agar
// kartu yang sama tidak memiliki dua pemetaan ikon yang berbeda.

import {
  Brain,
  Database,
  GitBranch,
  GitFork,
  MessagesSquare,
  Network,
  PanelsTopLeft,
  Users,
  UsersRound,
  Waypoints,
  Workflow
} from 'lucide-react';

export const TEMPLATE_ICONS = Object.freeze({
	alur: GitBranch,
	data: Database,
	jaringan: Network,
	organisasi: Users,
	desain: PanelsTopLeft
});

// Ikon judul bersifat unik per template. Dashboard tetap memakai TEMPLATE_ICONS
// berdasarkan kategori, jadi penambahan ini tidak mengubah kartu dashboard.
export const TEMPLATE_TITLE_ICONS = Object.freeze({
	flowchart: Workflow,
	usecase: Users,
	erd: Database,
	network: Network,
	sequence: MessagesSquare,
	mindmap: Waypoints,
	orgchart: UsersRound,
	bpmn: GitFork,
	wireframe: PanelsTopLeft,
	lainnya: Brain
});

export default TEMPLATE_ICONS;
