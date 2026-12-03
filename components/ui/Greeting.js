'use client';

import { useEffect, useState } from 'react';
import { GREETING_NEUTRAL, greetingFor } from '../../lib/web/microPolish.js';

/**
 * C7d: sapaan menurut jam lokal browser. Server tidak tahu zona waktu pengunjung,
 * jadi render pertama memakai sapaan netral "Halo" (teks yang tetap benar tanpa
 * JavaScript) dan diganti sapaan berjam setelah hidrasi. Teks disajikan utuh
 * (tidak diiris per karakter) agar teksAsli selalu utuh; reveal hanya mengubah
 * opasitas dan translasi. Bila nama tidak tersedia, sapaan berhenti di bagian
 * waktu saja (tidak ada koma tersisa atau nama karangan).
 */
export default function Greeting({ user, as: Tag = 'span', className, testId = 'greeting' }) {
	const [text, setText] = useState(GREETING_NEUTRAL);
	const [revealed, setRevealed] = useState(false);

	useEffect(() => {
		setText(greetingFor(new Date(), user));
		setRevealed(true);
	}, [user]);

	const isNeutral = text === GREETING_NEUTRAL;
	const parts = text.split(', ');
	const awalan = parts[0];
	const nama = parts.length > 1 ? parts.slice(1).join(', ') : '';

	return (
		<Tag
			className={[
				className,
				'greeting-sapaan',
				revealed ? 'greeting-siap' : ''
			].filter(Boolean).join(' ')}
			data-testid={testId}
			data-greeting-state={isNeutral ? 'netral' : 'siap'}
			data-greeting-part={isNeutral ? 'netral' : awalan}
		>
			{isNeutral ? (
				text
			) : (
				<>
					<span className="greeting-awalan">{awalan}</span>
					{nama ? <span className="greeting-pisah">, </span> : null}
					{nama ? <span className="greeting-nama">{nama}</span> : null}
				</>
			)}
		</Tag>
	);
}
