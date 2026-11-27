// Pure catalogue helpers for the P3 registry sweep. The legacy renderer may
// still draw a rectangle for an unknown id so old documents never disappear;
// that fallback is never used as a substitute for a registered shape.
import { ALL_SHAPE_REGISTRIES } from './constants.js';
import { getShapePath } from './shapes.js';

const REGISTERED_TYPES = new Set();
for (const shapes of Object.values(ALL_SHAPE_REGISTRIES)) {
	for (const shape of shapes ?? []) {
		if (shape?.type) REGISTERED_TYPES.add(shape.type);
	}
}

export function isRegisteredShapeType(type) {
	return REGISTERED_TYPES.has(type);
}

export function getRegisteredShapePath(type, width, height, cornerRadius) {
	if (!isRegisteredShapeType(type)) return null;
	return getShapePath(type, width, height, cornerRadius);
}

export function registeredShapeTypes() {
	return [...REGISTERED_TYPES];
}
