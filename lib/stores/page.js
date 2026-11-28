// Local UI state only: switching tabs must not dirty the document or trigger
// an autosave. The durable page list lives in documentStore.pages.
import { createStore } from './base.js';
import { DEFAULT_PAGE_ID } from '../utils/pages.js';

const state = createStore(DEFAULT_PAGE_ID);

export const pageStore = {
	...state,
	setActive(id) {
		if (typeof id === 'string' && id) state.set(id);
		return state.get();
	},
	reset() {
		state.set(DEFAULT_PAGE_ID);
	}
};
