import { MAX_HISTORY_SIZE } from '../utils/constants.js';
import { createStore } from './base.js';

const state = createStore({
	past: [],
	future: [],
	canUndo: false,
	canRedo: false
});

function pushSnapshot(currentState) {
	state.update((h) => {
		const past = [...h.past, currentState];
		if (past.length > MAX_HISTORY_SIZE) past.shift();
		return { past, future: [], canUndo: true, canRedo: false };
	});
}

// A gesture (drag, resize, typing) can emit many updates. beginBatch/endBatch
// keep one snapshot for the whole gesture without changing push/undo/redo.
let batchDepth = 0;
let batchState = null;

export const historyStore = {
	...state,
	push(currentState) {
		if (batchDepth > 0) {
			if (batchState === null) batchState = currentState;
			return;
		}
		pushSnapshot(currentState);
	},
	beginBatch(currentState) {
		if (batchDepth === 0) batchState = currentState;
		batchDepth += 1;
	},
	endBatch() {
		if (batchDepth === 0) return;
		batchDepth -= 1;
		if (batchDepth > 0) return;
		const snapshot = batchState;
		batchState = null;
		if (snapshot) pushSnapshot(snapshot);
	},
	cancelBatch() {
		if (batchDepth === 0) return;
		batchDepth -= 1;
		if (batchDepth === 0) batchState = null;
	},
	isBatching() {
		return batchDepth > 0;
	},
	undo(currentState) {
		const h = state.get();
		if (h.past.length === 0) return null;
		const past = [...h.past];
		const previousState = past.pop();
		state.set({
			past,
			future: [currentState, ...h.future],
			canUndo: past.length > 0,
			canRedo: true
		});
		return previousState;
	},
	redo(currentState) {
		const h = state.get();
		if (h.future.length === 0) return null;
		const future = [...h.future];
		const nextState = future.shift();
		state.set({
			past: [...h.past, currentState],
			future,
			canUndo: true,
			canRedo: future.length > 0
		});
		return nextState;
	},
	clear() {
		state.set({ past: [], future: [], canUndo: false, canRedo: false });
	}
};
