// Cache memori dan antrean permintaanthumbnail dashboard. Murni dan
// deterministik agar dapat diuji tanpa browser atau jaringan.

const MAX_PARALLEL = 2;
const cache = new Map();
const pending = new Map();
const queue = [];
let active = 0;

function drain() {
	while (active < MAX_PARALLEL && queue.length > 0) {
		const job = queue.shift();
		active += 1;
		job.loader()
			.then((svg) => {
				cache.set(job.id, svg);
				job.resolve(svg);
			})
			.catch(() => {
				cache.set(job.id, '');
				job.resolve('');
			})
			.finally(() => {
				active -= 1;
				drain();
			});
	}
}

export function cachedThumbnail(id) {
	return cache.has(id) ? cache.get(id) : null;
}

export function requestThumbnail(id, loader) {
	if (cache.has(id)) return Promise.resolve(cache.get(id));
	if (pending.has(id)) return pending.get(id);
	const promise = new Promise((resolve) => {
		queue.push({ id, loader, resolve });
		drain();
	});
	pending.set(id, promise);
	promise.finally(() => pending.delete(id));
	return promise;
}

export function clearThumbnailCache() {
	cache.clear();
	pending.clear();
	queue.length = 0;
	active = 0;
}

export function thumbnailQueueState() {
	return { cached: cache.size, pending: pending.size, queued: queue.length, active };
}

export { MAX_PARALLEL };
