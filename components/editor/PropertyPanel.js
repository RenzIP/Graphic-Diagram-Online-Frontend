'use client';

import { useEffect, useRef, useState } from 'react';
import { useStore } from '../../hooks/useStore.js';
import { DEFAULT_UI_PREFERENCES, getUIPreference, writeUIPreferences } from '../../lib/editor/uiPreferences.js';
import { buildDefaultStyle, buildPresetUpdates, normalizeDefaultStyle } from '../../lib/editor/stylePresets.js';
import {
	alignSelected,
	distributeSelected,
	flipSelected,
	groupSelected,
	hideSelected,
	lockSelected,
	moveSelected,
	stepSelected,
	ungroupSelected
} from '../../lib/editor/editorActions.js';
import { documentStore } from '../../lib/stores/document.js';
import { selectionStore } from '../../lib/stores/selection.js';
import { preferencesStore, DEFAULT_PREFERENCES } from '../../lib/stores/preferences.js';
import { normalizeEdgeMarker, normalizeEdgeType } from '../../lib/utils/constants.js';
import { getAlignedAxes, getEdgeBundleIndex, getEdgeGeometry, getEffectiveEdgeCornerRadius, getWaypointInsertion } from '../../lib/utils/geometry.js';
import {
	MIXED,
	addRecentColor,
	applyNodeStyleClipboard,
	buildNodeStyleClipboard,
	getNodeGroupId,
	getNodeVisual,
	normalizeRecentColors,
	normalizeRotation,
	resolveNodeStyle,
	resolveTextDecoration,
	sharedValue,
	supportsNodeCornerRadius
} from '../../lib/utils/nodeStyle.js';
import { groupMemberIds } from '../../lib/utils/nodeArrange.js';
import { resolveEffectiveNodeColors } from '../../lib/utils/effectiveColors.js';
import CanvasSection from './inspector/CanvasSection.js';
import EdgeSection from './inspector/EdgeSection.js';
import NodeArrangeSection from './inspector/NodeArrangeSection.js';
import NodeStyleSection from './inspector/NodeStyleSection.js';
import NodeTextSection from './inspector/NodeTextSection.js';
import ObjectSection from './inspector/ObjectSection.js';
import { EDGE_HANDLES, NODE_TABS, readJSON, RECENT_COLORS_KEY, STYLE_CLIPBOARD_KEY, writeJSON } from './inspector/sharedControls.js';

const TAB_LABELS = { style: 'Gaya', text: 'Teks', arrange: 'Susun', object: 'Properti' };

export default function PropertyPanel({ onKeyDown }) {
	const [activeTab, setActiveTab] = useState('style');
	const [recentColors, setRecentColors] = useState([]);
	const [canPick, setCanPick] = useState(false);
	const [sections, setSections] = useState(() => ({ ...DEFAULT_UI_PREFERENCES.inspectorSections }));
	const [presetPage, setPresetPage] = useState(0);
	const [defaultStyle, setDefaultStyle] = useState(() => normalizeDefaultStyle(DEFAULT_UI_PREFERENCES.defaultNodeStyle));
	useEffect(() => {
		setSections({ isi: true, garis: true, efek: true, properties: false, ...getUIPreference('inspectorSections', {}) });
		setDefaultStyle(normalizeDefaultStyle(getUIPreference('defaultNodeStyle', null)));
	}, []);
	const [focusRequest, setFocusRequest] = useState(null);
	const [editNote, setEditNote] = useState('');
	const focusNonce = useRef(0);
	const doc = useStore(documentStore);
	const selection = useStore(selectionStore);
	const preferences = useStore(preferencesStore);
	const nodes = doc.nodes.filter((node) => selection.nodes.includes(node.id));
	const edges = doc.edges.filter((edge) => selection.edges.includes(edge.id));
	const singleNode = nodes.length === 1 ? nodes[0] : null;
	const singleEdge = edges.length === 1 ? edges[0] : null;
	const allSupportRadius = nodes.length > 0 && nodes.every(supportsNodeCornerRadius);

	useEffect(() => {
		setRecentColors(normalizeRecentColors(readJSON(RECENT_COLORS_KEY, [])));
		if (typeof document !== 'undefined') {
			setCanPick(typeof document.createElement('input').showPicker === 'function');
		}
	}, []);

	useEffect(() => {
		function onEditLink() {
			if (nodes.length === 0) return;
			setActiveTab('object');
			focusNonce.current += 1;
			setFocusRequest({ field: 'link', nonce: focusNonce.current });
		}
		window.addEventListener('gradiol:edit-link', onEditLink);
		return () => window.removeEventListener('gradiol:edit-link', onEditLink);
	}, [nodes.length]);

	useEffect(() => {
		function onEditField(event) {
			if (nodes.length === 0) return;
			requestEdit(event.detail?.field);
		}
		window.addEventListener('gradiol:edit-field', onEditField);
		return () => window.removeEventListener('gradiol:edit-field', onEditField);
	}, [nodes.length]);

	function rememberColor(value) {
		const next = addRecentColor(recentColors, value);
		setRecentColors(next);
		writeJSON(RECENT_COLORS_KEY, next);
	}

	function toggleSection(key) {
		setSections((current) => {
			const next = { ...current, [key]: !current[key] };
			writeUIPreferences({ inspectorSections: next });
			return next;
		});
	}

	function applyPreset(preset) {
		if (nodes.length === 0) return;
		// One store batch = one undo entry, through the same node update path.
		documentStore.updateNodes(buildPresetUpdates(nodes, preset));
	}

	function setAsDefault() {
		if (nodes.length === 0) return;
		const next = buildDefaultStyle(nodes[0]);
		writeUIPreferences({ defaultNodeStyle: next });
		setDefaultStyle(next);
		setEditNote(Object.keys(next).length ? 'Gaya default disimpan untuk node baru.' : 'Node ini belum punya gaya isi/garis/teks.');
	}

	function requestEdit(field) {
		if (field === 'properties' || field === 'link' || field === 'tooltip') setActiveTab('object');
		if (field === 'properties') {
			setSections((current) => {
				const next = { ...current, properties: true };
				writeUIPreferences({ inspectorSections: next });
				return next;
			});
		}
		focusNonce.current += 1;
		setFocusRequest({ field, nonce: focusNonce.current });
	}

	const sharedTop = (key) => sharedValue(nodes.map((node) => node[key]));
	const sharedStyle = (key) => sharedValue(nodes.map((node) => node.style?.[key]));
	const sharedResolved = (key) => sharedValue(nodes.map((node) => resolveNodeStyle(node)[key]));
	// B: Inspector swatches must show what the renderer paints, not a white
	// placeholder for empty stored values. Theme defaults are injected on the
	// canvas surface, so resolve against that element before falling back to
	// the document root. Resolution is display-only.
	const canvasRoot = typeof document !== 'undefined' ? document.querySelector('.editor-canvas-surface') : null;
	const colorRoot = typeof document !== 'undefined' ? getComputedStyle(canvasRoot || document.documentElement) : null;
	const theme = preferences?.diagramTheme;
	const effectiveFill = sharedValue(nodes.map((node) => resolveEffectiveNodeColors(node, theme, colorRoot).fill));
	const effectiveStroke = sharedValue(nodes.map((node) => resolveEffectiveNodeColors(node, theme, colorRoot).stroke));
	const sharedData = (key) => sharedValue(nodes.map((node) => node.data?.[key]));
	const sharedVisual = (key) => sharedValue(nodes.map((node) => getNodeVisual(node)[key]));
	const sharedGroup = sharedValue(nodes.map((node) => getNodeGroupId(node)));
	const sharedDecoration = sharedValue(nodes.map((node) => resolveTextDecoration(resolveNodeStyle(node))?.includes('line-through') ?? false));
	const sharedEdge = (key) => sharedValue(edges.map((edge) => edge[key]));
	const sharedEdgeMarker = (key, fallback) => sharedValue(edges.map((edge) => normalizeEdgeMarker(edge[key] || fallback)));
	const sharedEdgeStyle = (key) => sharedValue(edges.map((edge) => edge.style?.[key]));
	// Radius must show what the renderer actually uses: orthogonal styles fall
	// back to 0 even though no explicit cornerRadius is stored.
	const effectiveEdgeRadius = sharedValue(edges.map((edge) => getEffectiveEdgeCornerRadius(edge, normalizeEdgeType(edge.type))));
	const edgeHandleOptions = (() => {
		const custom = nodes.flatMap((node) => (node.data?.customHandles ?? []).map((point) => ({
			value: `custom:${point.id}`,
			label: `${point.label || 'Titik'} (${node.label || node.id})`
		})));
		const byValue = new Map([...EDGE_HANDLES, ...custom].map((option) => [option.value, option]));
		return [...byValue.values()];
	})();

	function applyNodePatch({ style, visual, data, top }) {
		const cleanStyle = style ? Object.fromEntries(Object.entries(style).filter(([, value]) => value !== undefined)) : null;
		const updates = nodes.map((node) => {
			const patch = { ...(top ?? {}) };
			// Editing one axis of a multi-selection must not overwrite the
			// other axis on every node with the first node's value.
			if (top?.position) patch.position = { ...(node.position ?? { x: 0, y: 0 }), ...top.position };
			if (cleanStyle) patch.style = { ...(node.style ?? {}), ...cleanStyle };
			if (visual) {
				const nextVisual = { ...getNodeVisual(node), ...visual };
				patch.data = { ...(node.data ?? {}), ...(data ?? {}), ...(Object.keys(nextVisual).length ? { visual: nextVisual } : {}) };
			} else if (data) {
				patch.data = { ...(node.data ?? {}), ...data };
			}
			return { id: node.id, data: patch };
		});
		documentStore.updateNodes(updates);
	}

	function applyEdgePatch({ style, top }) {
		const cleanStyle = style ? Object.fromEntries(Object.entries(style).filter(([, value]) => value !== undefined)) : null;
		documentStore.updateEdges(edges.map((edge) => {
			const patch = { ...(top ?? {}) };
			if (cleanStyle) patch.style = { ...(edge.style ?? {}), ...cleanStyle };
			return { id: edge.id, data: patch };
		}));
	}

	const pickNodeColor = (key) => (value) => {
		applyNodePatch({ style: { [key]: value } });
		rememberColor(value);
	};

	function copyStyle() {
		if (nodes.length === 0) return;
		writeJSON(STYLE_CLIPBOARD_KEY, nodes.map((node) => buildNodeStyleClipboard(node)));
	}

	function pasteStyle() {
		if (nodes.length === 0) return;
		const payload = readJSON(STYLE_CLIPBOARD_KEY, null);
		const entry = Array.isArray(payload) ? payload[0] : payload;
		if (!entry) return;
		documentStore.updateNodes(nodes.map((node) => {
			const applied = applyNodeStyleClipboard(node, entry);
			return { id: node.id, data: { style: applied.style, data: applied.data } };
		}));
	}

	function handleAlign(type) {
		alignSelected(type);
	}

	function handleDistribute(type) {
		distributeSelected(type);
	}

	function handleStepOrder(direction) {
		stepSelected(direction);
	}

	function handleMoveOrder(direction) {
		moveSelected(direction);
	}

	function handleFlip(axis) {
		flipSelected(axis);
	}

	function handleHide(value) {
		hideSelected(value);
	}

	function handleLock(value) {
		lockSelected(value);
	}

	function handleGroup() {
		groupSelected();
	}

	function handleUngroup() {
		ungroupSelected();
	}

	function handleSelectGroup() {
		if (!sharedGroup || sharedGroup === MIXED) return;
		selectionStore.selectNodes(groupMemberIds(documentStore.get().nodes, sharedGroup));
	}

	function updateCustomProps(next) {
		if (!singleNode) return;
		// updateNodes expects a patch of top-level node fields; customProps is
		// document metadata under node.data, so go through the same patch path
		// used by every other object field (one undo entry, one broadcast).
		applyNodePatch({ data: { customProps: next } });
	}

	function updateWaypoint(index, axis, value) {
		if (!singleEdge) return;
		const waypoints = (singleEdge.waypoints ?? []).map((point, i) => (i === index ? { ...point, [axis]: value } : point));
		documentStore.updateEdges([{ id: singleEdge.id, data: { waypoints } }]);
	}

	function addWaypoint() {
		if (!singleEdge) return;
		const source = doc.nodes.find((node) => node.id === singleEdge.source);
		const target = doc.nodes.find((node) => node.id === singleEdge.target);
		if (!source || !target) return;
		const bundle = getEdgeBundleIndex(doc.edges, singleEdge);
		const axes = getAlignedAxes(doc.nodes, doc.edges);
		const geometry = getEdgeGeometry(source, target, singleEdge, bundle, doc.nodes, { axes });
		const midpoint = {
			x: (geometry.source.x + geometry.target.x) / 2,
			y: (geometry.source.y + geometry.target.y) / 2
		};
		const insertion = getWaypointInsertion(geometry, midpoint, singleEdge.waypoints ?? [], bundle);
		const waypoints = [...(singleEdge.waypoints ?? [])];
		waypoints.splice(insertion.index, 0, insertion.point);
		documentStore.updateEdges([{ id: singleEdge.id, data: { waypoints } }]);
	}

	function removeWaypoint(index) {
		if (!singleEdge) return;
		documentStore.updateEdges([{ id: singleEdge.id, data: { waypoints: (singleEdge.waypoints ?? []).filter((_, i) => i !== index) } }]);
	}

	const preferenceValue = (key) => preferences[key] ?? DEFAULT_PREFERENCES[key];
	const themeDefaults = preferenceValue('diagramTheme');

	if (nodes.length > 0) {
		return (
			<div className="editor-property-panel flex h-full w-80 flex-col border-l" aria-label="Panel Format" data-testid="editor-format-panel" onKeyDown={onKeyDown}>
				<div className="editor-inspector-head">
					<p className="editor-inspector-kicker">INSPECTOR</p>
					<h2 className="editor-inspector-title">Properti</h2>
					<p className="editor-mini-label">{nodes.length > 1 ? `${nodes.length} node dipilih` : 'Node'}</p>
				</div>
				<div className="editor-inspector-tabs" role="tablist" aria-label="Kategori properti node">
					{NODE_TABS.map((tab) => (
						<button key={tab} role="tab" aria-selected={activeTab === tab} data-testid={`editor-node-tab-${tab}`} className={`editor-inspector-tab ${activeTab === tab ? 'is-active' : ''}`} onClick={() => setActiveTab(tab)}>
							{TAB_LABELS[tab] ?? tab}
						</button>
					))}
				</div>
				<div className="editor-inspector-body">
					{editNote && activeTab === 'style' ? <p className="editor-inline-note" role="status">{editNote}</p> : null}
					{activeTab === 'style' ? (
						<NodeStyleSection
							allSupportRadius={allSupportRadius}
							canPick={canPick}
							recentColors={recentColors}
							effectiveFill={effectiveFill}
							effectiveStroke={effectiveStroke}
							sharedStyle={sharedStyle}
							sharedResolved={sharedResolved}
							sharedData={sharedData}
							sections={sections}
							onToggleSection={toggleSection}
							presetPage={presetPage}
							onPresetPage={setPresetPage}
							onApplyPreset={applyPreset}
							defaultStyleActive={Object.keys(defaultStyle).length > 0}
							onSetDefault={setAsDefault}
							onEdit={requestEdit}
							pickNodeColor={pickNodeColor}
							applyNodePatch={applyNodePatch}
							copyStyle={copyStyle}
							pasteStyle={pasteStyle}
						/>
					) : activeTab === 'text' ? (
						<NodeTextSection
							canPick={canPick}
							sharedStyle={sharedStyle}
							sharedResolved={sharedResolved}
							sharedTop={sharedTop}
							sharedDecoration={sharedDecoration}
							pickNodeColor={pickNodeColor}
							applyNodePatch={applyNodePatch}
						/>
					) : activeTab === 'arrange' ? (
						<NodeArrangeSection
							nodes={nodes}
							sharedTop={sharedTop}
							sharedVisual={sharedVisual}
							applyNodePatch={applyNodePatch}
							handleAlign={handleAlign}
							handleDistribute={handleDistribute}
							handleStepOrder={handleStepOrder}
							handleMoveOrder={handleMoveOrder}
							handleFlip={handleFlip}
							handleHide={handleHide}
							handleLock={handleLock}
						/>
					) : (
						<ObjectSection
							nodes={nodes}
							singleNode={singleNode}
							allNodes={doc.nodes}
							sharedTop={sharedTop}
							sharedData={sharedData}
							sharedGroup={sharedGroup}
							applyNodePatch={applyNodePatch}
							updateCustomProps={updateCustomProps}
							handleGroup={handleGroup}
							handleUngroup={handleUngroup}
							handleSelectGroup={handleSelectGroup}
							focusRequest={focusRequest}
							sections={sections}
							onToggleSection={toggleSection}
						/>
					)}
				</div>
			</div>
		);
	}

	if (edges.length > 0) {
		return (
			<div className="editor-property-panel flex h-full w-80 flex-col border-l" aria-label="Panel Format" data-testid="editor-format-panel" onKeyDown={onKeyDown}>
				<div className="editor-inspector-head">
					<p className="editor-inspector-kicker">INSPECTOR</p>
					<h2 className="editor-inspector-title">Properti</h2>
					<p className="editor-mini-label">{edges.length > 1 ? `${edges.length} edge dipilih` : 'Edge'}</p>
				</div>
				<div className="editor-inspector-body">
					<EdgeSection
						canPick={canPick}
						recentColors={recentColors}
						selectionEdges={selection.edges}
						singleEdge={singleEdge}
						sharedEdge={sharedEdge}
						sharedEdgeMarker={sharedEdgeMarker}
						sharedEdgeStyle={sharedEdgeStyle}
						effectiveRadius={effectiveEdgeRadius}
						edgeHandleOptions={edgeHandleOptions}
						applyEdgePatch={applyEdgePatch}
						rememberColor={rememberColor}
						updateWaypoint={updateWaypoint}
						addWaypoint={addWaypoint}
						removeWaypoint={removeWaypoint}
					/>
				</div>
			</div>
		);
	}

	return (
		<div className="editor-property-panel flex h-full w-80 flex-col border-l" aria-label="Panel Format" data-testid="editor-format-panel" onKeyDown={onKeyDown}>
			<div className="editor-inspector-head">
				<p className="editor-inspector-kicker">INSPECTOR</p>
				<h2 className="editor-inspector-title">Kanvas</h2>
			</div>
			<div className="editor-inspector-body">
				<CanvasSection
					doc={doc}
					canPick={canPick}
					preferenceValue={preferenceValue}
					themeDefaults={themeDefaults}
				/>
			</div>
		</div>
	);
}
