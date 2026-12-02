'use client';

import { useEffect, useState } from 'react';
import { GREETING_NEUTRAL, greetingFor } from '../../lib/web/microPolish.js';

/**
 * C7d: sapaan menurut jam lokal browser. Server tidak tahu zona waktu pengunjung,
 * jadi render pertama memakai sapaan netral "Halo" (teks yang tetap benar tanpa
 * JavaScript) dan diganti sapaan berjam setelah hidrasi. Tidak ada nama karangan:
 * bila nama tidak tersedia, sapaan berhenti di bagian waktu saja.
 */
export default function Greeting({ user, as: Tag = 'span', className, testId = 'greeting' }) {
	const [text, setText] = useState(GREETING_NEUTRAL);

	useEffect(() => {
		setText(greetingFor(new Date(), user));
	}, [user]);

	return (
		<Tag className={className} data-testid={testId} data-greeting-state={text === GREETING_NEUTRAL ? 'netral' : 'siap'}>
			{text}
		</Tag>
	);
}
