'use client';

import { useEffect, useRef } from 'react';
import { MIXED } from '../../../lib/utils/nodeStyle.js';
import { displayShared, MiniLabel, SectionTitle, SharedText } from './sharedControls.js';
import CollapsibleSection from './CollapsibleSection.js';

export default function ObjectSection({ nodes, singleNode, sharedTop, sharedData, sharedGroup, applyNodePatch, updateCustomProps, handleGroup, handleUngroup, handleSelectGroup, focusRequest, sections = {}, onToggleSection }) {
	const linkRef = useRef(null);
	const tooltipRef = useRef(null);
	const propertiesRef = useRef(null);

	useEffect(() => {
		if (!focusRequest) return;
		const target = focusRequest.field === 'link' ? linkRef.current : focusRequest.field === 'tooltip' ? tooltipRef.current : focusRequest.field === 'properties' ? propertiesRef.current : null;
		if (!target) return;
		target.focus();
		target.scrollIntoView?.({ block: 'nearest' });
	}, [focusRequest]);

	return (
		<div className="editor-property-stack">
			<div className="editor-property-group">
				<SectionTitle>Identitas</SectionTitle>
				<div className="editor-field-grid">
					<div>
						<MiniLabel>ID</MiniLabel>
						<div className="editor-control-value tabular-nums mt-2" title={displayShared(sharedTop('id'))}>{displayShared(sharedTop('id'))}</div>
					</div>
					<div>
						<MiniLabel>Tipe</MiniLabel>
						<div className="editor-control-value mt-2" title={displayShared(sharedTop('type'))}>{displayShared(sharedTop('type'))}</div>
					</div>
				</div>
			</div>
			<div className="editor-property-group">
				<SectionTitle>Metadata</SectionTitle>
				<SharedText inputRef={linkRef} label="Tautan" value={sharedData('link')} mixed={sharedData('link') === MIXED} onChange={(value) => applyNodePatch({ data: { link: value } })} />
				<SharedText inputRef={tooltipRef} label="Tooltip" value={sharedData('tooltip')} mixed={sharedData('tooltip') === MIXED} onChange={(value) => applyNodePatch({ data: { tooltip: value } })} />
				<SharedText label="Catatan" value={sharedData('notes')} mixed={sharedData('notes') === MIXED} textarea onChange={(value) => applyNodePatch({ data: { notes: value } })} />
			</div>
			<div className="editor-property-group">
				<SectionTitle>Grup</SectionTitle>
				<div className="editor-control-value tabular-nums mt-2" title={displayShared(sharedGroup, 'Tanpa grup')}>{displayShared(sharedGroup, 'Tanpa grup')}</div>
				<div className="editor-action-grid mt-2">
					<button type="button" className="editor-secondary-action" disabled={nodes.length < 2 || (Boolean(sharedGroup) && sharedGroup !== MIXED)} onClick={handleGroup} aria-label="Grupkan node yang dipilih">Grupkan</button>
					<button type="button" className="editor-secondary-action" disabled={!sharedGroup || sharedGroup === MIXED} onClick={handleUngroup} aria-label="Lepaskan grup">Lepaskan grup</button>
					<button type="button" className="editor-secondary-action" disabled={!sharedGroup || sharedGroup === MIXED} onClick={handleSelectGroup} aria-label="Pilih semua anggota grup">Pilih anggota</button>
				</div>
			</div>
			<CollapsibleSection id="inspector-fold-properties" title="Properti kustom" open={sections.properties !== false} onToggle={() => onToggleSection?.('properties')}>
				{singleNode ? (
					<>
						{(Array.isArray(singleNode.data?.customProps) ? singleNode.data.customProps : []).map((item, index) => (
							<div key={index} className="editor-field-grid">
								<input ref={index === 0 ? propertiesRef : undefined} type="text" value={item?.key ?? ''} onChange={(event) => {
									const next = [...(singleNode.data?.customProps ?? [])];
									next[index] = { ...(next[index] ?? {}), key: event.target.value };
									updateCustomProps(next);
								}} className="editor-control" aria-label={`Kunci properti ${index + 1}`} placeholder="Kunci" />
								<input type="text" value={item?.value ?? ''} onChange={(event) => {
									const next = [...(singleNode.data?.customProps ?? [])];
									next[index] = { ...(next[index] ?? {}), value: event.target.value };
									updateCustomProps(next);
								}} className="editor-control" aria-label={`Nilai properti ${index + 1}`} placeholder="Nilai" />
								<button className="editor-secondary-action" onClick={() => updateCustomProps((singleNode.data?.customProps ?? []).filter((_, i) => i !== index))} aria-label={`Hapus properti ${index + 1}`}>Hapus</button>
							</div>
						))}
						<button className="editor-secondary-action" onClick={() => updateCustomProps([...(singleNode.data?.customProps ?? []), { key: '', value: '' }])} aria-label="Tambah properti kustom">Tambah properti</button>
					</>
				) : (
					<div className="editor-control-value">{displayShared(sharedData('customProps') === MIXED ? MIXED : (sharedData('customProps')?.length ?? undefined), 'Campuran')}</div>
				)}
			</CollapsibleSection>
		</div>
	);
}
