// F7 frame scheduler: coalesce high-frequency pointer/wheel updates to one
// task per animation frame. Injectable frame functions keep this pure and
// testable in Node; SSR falls back to a timer instead of touching window.

export function createFrameScheduler({ request, cancel } = {}) {
	const hasNativeFrame = typeof globalThis.requestAnimationFrame === 'function'
		&& typeof globalThis.cancelAnimationFrame === 'function';
	const raf = typeof request === 'function'
		? request
		: hasNativeFrame
			? (task) => globalThis.requestAnimationFrame(task)
			: (task) => setTimeout(() => task(Date.now()), 16);
	const caf = typeof cancel === 'function'
		? cancel
		: hasNativeFrame
			? (handle) => globalThis.cancelAnimationFrame(handle)
			: (handle) => clearTimeout(handle);
	const pending = new Map();
	let frame = null;

	function drain() {
		frame = null;
		const tasks = [...pending.values()];
		pending.clear();
		for (const task of tasks) task();
	}

	return {
		schedule(key, task) {
			// Re-insert so the frame drains keys in last-update order.
			pending.delete(key);
			pending.set(key, task);
			if (frame === null) frame = raf(drain);
		},
		flush() {
			if (frame !== null) {
				caf(frame);
				frame = null;
			}
			drain();
		},
		cancel() {
			if (frame !== null) caf(frame);
			frame = null;
			pending.clear();
		},
		get pendingCount() {
			return pending.size;
		}
	};
}
