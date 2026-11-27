import { DIAGRAM_TEMPLATES } from './templates.js';

// Static, frontend-only gallery. Labels are display-only; template ids stay
// exactly as they are in the URL/template registry so existing paths keep working.
const TEMPLATE_NAMES = {
	flowchart: 'Flowchart',
	erd: 'Diagram ER',
	usecase: 'Use case',
	sequence: 'Sequence',
	mindmap: 'Mind map',
	// P6 additions. Existing ids above are never renamed or removed.
	orgchart: 'Org chart',
	network: 'Jaringan',
	bpmn: 'BPMN',
	wireframe: 'Wireframe'
};

export const TEMPLATE_GALLERY = Object.keys(DIAGRAM_TEMPLATES).map((id) => ({
	id,
	name: TEMPLATE_NAMES[id] ?? id,
	nodeCount: DIAGRAM_TEMPLATES[id]?.nodes?.length ?? 0,
	edgeCount: DIAGRAM_TEMPLATES[id]?.edges?.length ?? 0
}));

/** Deep copy so applying a template never mutates the shared static registry. */
export function createTemplateState(id) {
	const template = DIAGRAM_TEMPLATES[id];
	if (!template) return null;
	return JSON.parse(JSON.stringify(template));
}
