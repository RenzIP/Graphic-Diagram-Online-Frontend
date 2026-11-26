'use client';

import { useEffect, useMemo, useState } from 'react';
import { NODE_SHAPES } from '../../lib/utils/constants.js';
import { documentStore } from '../../lib/stores/document.js';
import { getShapePath } from '../../lib/utils/shapes.js';
import { createNodeFromShape } from '../../lib/utils/nodes.js';

const CATEGORY_NAMES = {
	general: 'Dasar',
	flowchart: 'Flowchart',
	arrows: 'Konektor',
	uml: 'UML / Class / Sequence',
	erd: 'Entity Relation',
	bpmn: 'BPMN 2.0',
	network: 'Cloud / Jaringan'
};

export default function EditorSidebar({ diagramType = 'flowchart' }) {
	const [searchQuery, setSearchQuery] = useState('');
	const [expanded, setExpanded] = useState({ tools: false, general: true, [diagramType]: true });
	const categories = useMemo(() => {
		const order = ['general', 'flowchart', 'arrows', 'uml', 'erd', 'bpmn', 'network'];
		const keys = Object.keys(NODE_SHAPES).filter((k) => k !== 'all' && k !== 'blank');
		const filtered = searchQuery ? keys.filter((k) => NODE_SHAPES[k].some((s) => s.label.toLowerCase().includes(searchQuery.toLowerCase()))) : keys;
		return filtered.sort((a, b) => (order.indexOf(a) === -1 ? 99 : order.indexOf(a)) - (order.indexOf(b) === -1 ? 99 : order.indexOf(b)));
	}, [searchQuery]);

	useEffect(() => {
		if (searchQuery) setExpanded((current) => Object.fromEntries([...Object.keys(current), ...categories].map((key) => [key, true])));
	}, [categories, searchQuery]);

	function addNode(type, label) {
		const node = createNodeFromShape(type, label, { x: 200 + Math.random() * 50, y: 150 + Math.random() * 50 });
		documentStore.addNode(node);
	}

	return (
		<aside className="editor-shape-sidebar z-10 flex h-full w-64 flex-col border-r select-none">
			<div className="editor-shape-head">
				<h3 className="editor-section-label">SHAPES</h3>
				<div className="relative">
					<svg className="editor-search-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
						<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="m21 21-4.35-4.35m1.6-5.15a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z" />
					</svg>
					<input type="text" placeholder="Cari bentuk" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="editor-shape-search" />
				</div>
			</div>

			<div className="custom-scrollbar flex-1 overflow-y-auto">
				<div className="editor-category">
					<button className="editor-category-button" onClick={() => setExpanded((s) => ({ ...s, tools: !s.tools }))}>
						<span>Dasar</span>
						<svg className={`editor-chevron ${expanded.tools !== false ? 'is-open' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
							<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="m6 9 6 6 6-6" />
						</svg>
					</button>
					{expanded.tools !== false ? (
						<div className="editor-shape-grid">
							<button className="editor-shape-button" onClick={() => addNode('text', 'Text')} title="Teks">
								<span className="editor-shape-glyph">T</span>
								<span className="editor-shape-label">Teks</span>
							</button>
							<button className="editor-shape-button" onClick={() => alert('Drag from any node handle to create a connection!')} title="Koneksi">
								<span className="editor-shape-glyph">→</span>
								<span className="editor-shape-label">Koneksi</span>
							</button>
						</div>
					) : null}
				</div>

				{categories.map((catKey) => (
					<div key={catKey} className="editor-category">
						<button className="editor-category-button" onClick={() => setExpanded((s) => ({ ...s, [catKey]: !s[catKey] }))}>
							<span>{CATEGORY_NAMES[catKey] || catKey}</span>
							<svg className={`editor-chevron ${expanded[catKey] ? 'is-open' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
								<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="m6 9 6 6 6-6" />
							</svg>
						</button>
						{expanded[catKey] ? (
							<div className="editor-shape-grid">
								{(NODE_SHAPES[catKey] || []).filter((s) => !searchQuery || s.label.toLowerCase().includes(searchQuery.toLowerCase())).map((shape) => (
									<button key={`${catKey}-${shape.type}-${shape.label}`} className="editor-shape-button" onClick={() => addNode(shape.type, shape.label)} title={shape.label} draggable onDragStart={(e) => e.dataTransfer?.setData('application/gradiol-node', JSON.stringify({ type: shape.type, label: shape.label }))}>
										<div className="editor-shape-icon">
											{shape.type === 'text' ? <span className="editor-shape-glyph">T</span> : <svg viewBox="0 0 40 40" className="h-7 w-7 fill-none stroke-current" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round"><path d={getShapePath(shape.type, 40, 40)} vectorEffect="non-scaling-stroke" /></svg>}
										</div>
										<span className="editor-shape-label">{shape.label}</span>
									</button>
								))}
							</div>
						) : null}
					</div>
				))}
			</div>
		</aside>
	);
}
