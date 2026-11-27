// Simple editable table data stored only in node.data.table. Legacy nodes never
// receive this field; a plain wireframe-table shape renders a 2x2 fallback.

const MIN_ROWS = 1;
const MAX_ROWS = 12;
const MIN_COLUMNS = 1;
const MAX_COLUMNS = 8;

const clamp = (value, min, max, fallback) => {
	const number = Number(value);
	if (!Number.isFinite(number)) return fallback;
	return Math.max(min, Math.min(max, Math.round(number)));
};

export function normalizeTableData(node) {
	const raw = node?.data?.table ?? {};
	const rows = clamp(raw.rows, MIN_ROWS, MAX_ROWS, 2);
	const columns = clamp(raw.columns, MIN_COLUMNS, MAX_COLUMNS, 2);
	const source = Array.isArray(raw.cells) ? raw.cells : [];
	const cells = Array.from({ length: rows }, (_, row) => Array.from({ length: columns }, (_, column) => {
		const value = source[row]?.[column];
		return typeof value === 'string' ? value : '';
	}));
	return { rows, columns, cells };
}

export function resizeTableData(node, rows, columns) {
	const current = normalizeTableData(node);
	const nextRows = clamp(rows, MIN_ROWS, MAX_ROWS, current.rows);
	const nextColumns = clamp(columns, MIN_COLUMNS, MAX_COLUMNS, current.columns);
	return {
		rows: nextRows,
		columns: nextColumns,
		cells: Array.from({ length: nextRows }, (_, row) => Array.from({ length: nextColumns }, (_, column) => (
			row < current.rows && column < current.columns ? current.cells[row][column] : ''
		)))
	};
}

export function setTableCell(node, row, column, value) {
	const table = normalizeTableData(node);
	if (!Number.isInteger(row) || !Number.isInteger(column)) return table;
	if (row < 0 || row >= table.rows || column < 0 || column >= table.columns) return table;
	table.cells[row][column] = String(value ?? '');
	return table;
}
