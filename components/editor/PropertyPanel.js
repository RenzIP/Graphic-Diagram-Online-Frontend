'use client';

import { useState } from 'react';
import { useStore } from '../../hooks/useStore.js';
import { documentStore } from '../../lib/stores/document.js';
import { selectionStore } from '../../lib/stores/selection.js';

function SectionTitle({ children }) {
	return <label className="editor-section-title">{children}</label>;
}

function MiniLabel({ children }) {
	return <span className="editor-mini-label">{children}</span>;
}

function ToggleButton({ active, onClick, children }) {
	return (
		<button className={`editor-emphasis-button ${active ? 'is-active' : ''}`} onClick={onClick}>
			{children}
		</button>
	);
}

export default function PropertyPanel() {
	const [activeTab, setActiveTab] = useState('style');
	const document = useStore(documentStore);
	const selection = useStore(selectionStore);
	const selectedNodeId = selection.nodes[0];
	const selectedEdgeId = selection.edges[0];
	const selectedNode = selectedNodeId ? document.nodes.find((n) => n.id === selectedNodeId) : null;
	const selectedEdge = selectedEdgeId ? document.edges.find((e) => e.id === selectedEdgeId) : null;

	const updateNode = (prop, value) => selectedNodeId && documentStore.updateNode(selectedNodeId, { [prop]: value });
	const updateNodeStyle = (prop, value) => selectedNodeId && documentStore.updateNode(selectedNodeId, { style: { ...(selectedNode?.style || {}), [prop]: value } });
	const updateEdge = (prop, value) => selectedEdgeId && documentStore.updateEdge(selectedEdgeId, { [prop]: value });
	const updateEdgeStyle = (prop, value) => selectedEdgeId && documentStore.updateEdge(selectedEdgeId, { style: { ...(selectedEdge?.style || {}), [prop]: value } });

	return (
		<div className="editor-property-panel flex h-full w-80 flex-col border-l">
			<div className="editor-inspector-head">
				<p className="editor-inspector-kicker">INSPECTOR</p>
				<h2 className="editor-inspector-title">Properti</h2>
			</div>
			{selectedNode ? (
				<>
					<div className="editor-inspector-tabs">
						{['style', 'text', 'arrange'].map((tab) => (
							<button key={tab} className={`editor-inspector-tab ${activeTab === tab ? 'is-active' : ''}`} onClick={() => setActiveTab(tab)}>
								{tab}
							</button>
						))}
					</div>
					<div className="editor-inspector-body">
						{activeTab === 'style' ? (
							<div className="editor-property-stack">
								<div className="editor-property-group">
									<SectionTitle>Isi</SectionTitle>
									<div className="editor-color-field">
										<input type="color" value={selectedNode.style?.fill || '#ffffff'} onChange={(e) => updateNodeStyle('fill', e.target.value)} className="editor-color-swatch" />
										<div className="editor-color-copy">
											<div className="editor-control-value">{selectedNode.style?.fill || '#ffffff'}</div>
											<MiniLabel>Warna isi node</MiniLabel>
										</div>
									</div>
									<label className="editor-check-row is-switch"><span>Gradien</span><input type="checkbox" checked={!!selectedNode.style?.gradient} onChange={(e) => updateNodeStyle('gradient', e.target.checked)} className="editor-checkbox is-switch" /></label>
									{selectedNode.style?.gradient ? (
										<div className="editor-property-group is-inset">
											<div>
												<MiniLabel>Arah</MiniLabel>
												<select value={selectedNode.style?.gradientOrientation || 'vertical'} onChange={(e) => updateNodeStyle('gradientOrientation', e.target.value)} className="editor-control mt-2">
													<option value="vertical">Atas ke bawah</option>
													<option value="horizontal">Kiri ke kanan</option>
													<option value="diagonal">Diagonal</option>
												</select>
											</div>
											<div className="editor-field-grid">
												<div>
													<MiniLabel>Mulai</MiniLabel>
													<input type="color" value={selectedNode.style?.gradientStartColor || selectedNode.style?.stroke || '#000000'} onChange={(e) => updateNodeStyle('gradientStartColor', e.target.value)} className="editor-color-swatch is-wide mt-2" />
												</div>
												<div>
													<MiniLabel>Akhir</MiniLabel>
													<input type="color" value={selectedNode.style?.gradientEndColor || selectedNode.style?.fill || '#ffffff'} onChange={(e) => updateNodeStyle('gradientEndColor', e.target.value)} className="editor-color-swatch is-wide mt-2" />
												</div>
											</div>
										</div>
									) : null}
								</div>

								<hr className="editor-divider" />

								<div className="editor-property-group">
									<SectionTitle>Batas</SectionTitle>
									<div className="editor-color-field">
										<input type="color" value={selectedNode.style?.stroke || '#000000'} onChange={(e) => updateNodeStyle('stroke', e.target.value)} className="editor-color-swatch" />
										<div className="editor-color-copy">
											<div className="editor-control-value">{selectedNode.style?.stroke || '#000000'}</div>
											<MiniLabel>Warna batas</MiniLabel>
										</div>
									</div>
									<div className="editor-field-grid">
										<div>
											<MiniLabel>Ketebalan</MiniLabel>
											<input type="number" min="0" max="20" value={selectedNode.style?.strokeWidth ?? 2} onChange={(e) => updateNodeStyle('strokeWidth', +e.target.value)} className="editor-control mt-2" />
										</div>
										<div>
											<MiniLabel>Jenis</MiniLabel>
											<select value={selectedNode.style?.strokeDasharray || 'none'} onChange={(e) => updateNodeStyle('strokeDasharray', e.target.value)} className="editor-control mt-2">
												<option value="none">Solid</option>
												<option value="5,5">Dashed</option>
												<option value="2,2">Dotted</option>
											</select>
										</div>
									</div>
								</div>

								<hr className="editor-divider" />

								<div className="editor-property-group">
									<SectionTitle>Bayangan</SectionTitle>
									<label className="editor-check-row is-switch"><span>Bayangan</span><input type="checkbox" checked={!!selectedNode.style?.shadow} onChange={(e) => updateNodeStyle('shadow', e.target.checked)} className="editor-checkbox is-switch" /></label>
									{selectedNode.style?.shadow ? (
										<div className="editor-property-group is-inset">
											<div className="editor-field-grid">
												<div>
													<MiniLabel>Warna</MiniLabel>
													<input type="color" value={selectedNode.style?.shadowColor || '#000000'} onChange={(e) => updateNodeStyle('shadowColor', e.target.value)} className="editor-color-swatch is-wide mt-2" />
												</div>
												<div>
													<MiniLabel>Blur</MiniLabel>
													<input type="number" min="0" max="30" step="1" value={selectedNode.style?.shadowBlur ?? 5} onChange={(e) => updateNodeStyle('shadowBlur', +e.target.value)} className="editor-control mt-2" />
												</div>
											</div>
											<div>
												<div className="editor-slider-row"><MiniLabel>Opasitas</MiniLabel><span className="editor-slider-value">{Math.round((selectedNode.style?.shadowOpacity ?? 0.4) * 100)}%</span></div>
												<input type="range" min="0" max="1" step="0.05" value={selectedNode.style?.shadowOpacity ?? 0.4} onChange={(e) => updateNodeStyle('shadowOpacity', +e.target.value)} className="editor-range mt-2" />
											</div>
											<div className="editor-field-grid">
												<div>
													<MiniLabel>Offset X</MiniLabel>
													<input type="number" min="-20" max="20" step="1" value={selectedNode.style?.shadowOffsetX ?? 0} onChange={(e) => updateNodeStyle('shadowOffsetX', +e.target.value)} className="editor-control mt-2" />
												</div>
												<div>
													<MiniLabel>Offset Y</MiniLabel>
													<input type="number" min="-20" max="20" step="1" value={selectedNode.style?.shadowOffsetY ?? 3} onChange={(e) => updateNodeStyle('shadowOffsetY', +e.target.value)} className="editor-control mt-2" />
												</div>
											</div>
										</div>
									) : null}
								</div>

								<hr className="editor-divider" />

								<div className="editor-property-group">
									<div className="editor-slider-row"><SectionTitle>Opasitas</SectionTitle><span className="editor-slider-value">{Math.round((selectedNode.style?.opacity ?? 1) * 100)}%</span></div>
									<input type="range" min="0" max="1" step="0.1" value={selectedNode.style?.opacity ?? 1} onChange={(e) => updateNodeStyle('opacity', +e.target.value)} className="editor-range mt-3" />
								</div>
							</div>
						) : activeTab === 'text' ? (
							<div className="editor-property-stack">
								<div className="editor-property-group">
									<SectionTitle>Label</SectionTitle>
									<textarea value={selectedNode.label || ''} onChange={(e) => updateNode('label', e.target.value)} className="editor-control editor-textarea mt-3" rows="3"></textarea>
								</div>
								<div className="editor-property-group">
									<SectionTitle>Jenis font</SectionTitle>
									<select value={selectedNode.style?.fontFamily || 'sans-serif'} onChange={(e) => updateNodeStyle('fontFamily', e.target.value)} className="editor-control mt-3">
										<option value="sans-serif">Sans Serif</option>
										<option value="serif">Serif</option>
										<option value="monospace">Monospace</option>
									</select>
								</div>
								<div className="editor-field-grid">
									<div>
										<SectionTitle>Ukuran font</SectionTitle>
										<input type="number" value={selectedNode.style?.fontSize || 14} onChange={(e) => updateNodeStyle('fontSize', +e.target.value)} className="editor-control mt-3" />
									</div>
									<div>
										<SectionTitle>Warna</SectionTitle>
										<input type="color" value={selectedNode.style?.color || (selectedNode.color === 'white' ? '#000000' : '#ffffff')} onChange={(e) => updateNodeStyle('color', e.target.value)} className="editor-color-swatch is-tall mt-3" />
									</div>
								</div>
								<div className="editor-property-group">
									<SectionTitle>Penekanan</SectionTitle>
									<div className="editor-emphasis-group mt-3">
										<ToggleButton active={selectedNode.style?.fontWeight === 'bold'} onClick={() => updateNodeStyle('fontWeight', selectedNode.style?.fontWeight === 'bold' ? 'normal' : 'bold')}><strong>B</strong></ToggleButton>
										<ToggleButton active={selectedNode.style?.fontStyle === 'italic'} onClick={() => updateNodeStyle('fontStyle', selectedNode.style?.fontStyle === 'italic' ? 'normal' : 'italic')}><em>I</em></ToggleButton>
										<ToggleButton active={selectedNode.style?.textDecoration === 'underline'} onClick={() => updateNodeStyle('textDecoration', selectedNode.style?.textDecoration === 'underline' ? 'none' : 'underline')}><span className="underline">U</span></ToggleButton>
									</div>
								</div>
							</div>
						) : (
							<div className="editor-property-stack">
								<div className="editor-field-grid">
									<div>
										<SectionTitle>Posisi X</SectionTitle>
										<input type="number" value={Math.round(selectedNode.position.x)} onChange={(e) => documentStore.updateNode(selectedNodeId, { position: { x: +e.target.value, y: selectedNode.position.y } })} className="editor-control mt-3" />
									</div>
									<div>
										<SectionTitle>Posisi Y</SectionTitle>
										<input type="number" value={Math.round(selectedNode.position.y)} onChange={(e) => documentStore.updateNode(selectedNodeId, { position: { x: selectedNode.position.x, y: +e.target.value } })} className="editor-control mt-3" />
									</div>
									<div>
										<SectionTitle>Lebar</SectionTitle>
										<input type="number" value={selectedNode.width || 120} onChange={(e) => updateNode('width', +e.target.value)} className="editor-control mt-3" />
									</div>
									<div>
										<SectionTitle>Tinggi</SectionTitle>
										<input type="number" value={selectedNode.height || 60} onChange={(e) => updateNode('height', +e.target.value)} className="editor-control mt-3" />
									</div>
								</div>
								<div className="editor-action-grid">
									<button className="editor-secondary-action" onClick={() => documentStore.moveNodeOrder(selectedNodeId, 'front')}>Bawa ke depan</button>
									<button className="editor-secondary-action" onClick={() => documentStore.moveNodeOrder(selectedNodeId, 'back')}>Kirim ke belakang</button>
								</div>
								<label className="editor-check-row is-boxed is-switch"><span>Kunci posisi</span><input type="checkbox" checked={!!selectedNode.locked} onChange={(e) => updateNode('locked', e.target.checked)} className="editor-checkbox is-switch" /></label>
							</div>
						)}
					</div>
				</>
			) : selectedEdge ? (
				<div className="editor-inspector-body">
					<div className="editor-property-stack">
						<div className="editor-property-group">
							<SectionTitle>Tipe edge</SectionTitle>
							<select value={selectedEdge.type || 'default'} onChange={(e) => updateEdge('type', e.target.value)} className="editor-control mt-3">
								<option value="default">Bezier (Smooth)</option>
								<option value="step">Step (Orthogonal)</option>
								<option value="straight">Straight</option>
							</select>
						</div>
						<div className="editor-property-group">
							<SectionTitle>Warna garis</SectionTitle>
							<div className="editor-color-field mt-3">
								<input type="color" value={selectedEdge.style?.stroke || '#64748b'} onChange={(e) => updateEdgeStyle('stroke', e.target.value)} className="editor-color-swatch" />
								<div className="editor-color-copy">
									<div className="editor-control-value">{selectedEdge.style?.stroke || '#64748b'}</div>
									<MiniLabel>Warna garis edge</MiniLabel>
								</div>
							</div>
						</div>
						<div className="editor-field-grid">
							<div>
								<SectionTitle>Ketebalan garis</SectionTitle>
								<input type="number" min="1" max="10" value={selectedEdge.style?.strokeWidth ?? 2} onChange={(e) => updateEdgeStyle('strokeWidth', +e.target.value)} className="editor-control mt-3" />
							</div>
							<div>
								<SectionTitle>Gaya garis</SectionTitle>
								<select value={selectedEdge.style?.strokeDasharray || 'none'} onChange={(e) => updateEdgeStyle('strokeDasharray', e.target.value)} className="editor-control mt-3">
									<option value="none">Solid</option>
									<option value="5,5">Dashed</option>
									<option value="2,2">Dotted</option>
									<option value="10,5,2,5">Dash-dot</option>
								</select>
							</div>
						</div>
						<label className="editor-check-row is-boxed is-switch"><span>Garis bergerak</span><input type="checkbox" checked={!!selectedEdge.animated} onChange={(e) => updateEdge('animated', e.target.checked)} className="editor-checkbox is-switch" /></label>
					</div>
				</div>
			) : (
				<div className="editor-inspector-empty">
					<svg className="editor-empty-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
						<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M4 6.75A1.75 1.75 0 0 1 5.75 5h3.5A1.75 1.75 0 0 1 11 6.75v3.5A1.75 1.75 0 0 1 9.25 12h-3.5A1.75 1.75 0 0 1 4 10.25zM13 15.75A1.75 1.75 0 0 1 14.75 14h3.5A1.75 1.75 0 0 1 20 15.75v2.5A1.75 1.75 0 0 1 18.25 20h-3.5A1.75 1.75 0 0 1 13 18.25z" />
					</svg>
					<p className="editor-inspector-empty-copy">Pilih node atau edge untuk melihat propertinya.</p>
				</div>
			)}
		</div>
	);
}
