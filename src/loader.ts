// Loading screen. Progress is a weighted sum of real work (font bytes streamed, GPU warm-up);
// the number on screen eases toward it but never runs ahead.

type Part = { weight: number; value: number };

export interface Loader {
	add(key: string, weight: number): void;
	set(key: string, value: number): void;
	log(key: string, text: string): void;
	/** Resolves once the counter itself has reached 100. */
	finished(): Promise<void>;
	dismiss(): Promise<void>;
}

const MIN_RATE = 0.35; // fraction/s; keeps the last stretch from crawling
const MAX_RATE = 0.9; // fraction/s; a cached load still counts up instead of flashing

export function createLoader(root: HTMLElement): Loader {
	const count = root.querySelector<HTMLElement>("[data-count]");
	const bar = root.querySelector<HTMLElement>("[data-bar]");
	const fill = root.querySelector<SVGRectElement>("[data-fill]");
	const parts = new Map<string, Part>();

	let shown = 0;
	let lastShownPct = -1;
	let last = performance.now();
	let resolveFinished: () => void = () => {};
	const finished = new Promise<void>((r) => {
		resolveFinished = r;
	});

	const target = () => {
		let sum = 0;
		let total = 0;
		for (const p of parts.values()) {
			sum += p.weight * p.value;
			total += p.weight;
		}
		return total ? sum / total : 0;
	};

	const frame = (now: number) => {
		const dt = Math.min((now - last) / 1000, 0.1);
		last = now;

		const goal = target();
		const gap = goal - shown;
		if (gap > 0) {
			const eased = gap * (1 - Math.exp(-dt * 4));
			const step = Math.min(Math.max(eased, MIN_RATE * dt), MAX_RATE * dt);
			shown = Math.min(goal, shown + step);
		}

		const pct = Math.floor(shown * 100 + 1e-6);
		if (pct !== lastShownPct) {
			lastShownPct = pct;
			if (count) count.textContent = String(pct);
			root.setAttribute("aria-valuenow", String(pct));
		}
		if (bar) bar.style.transform = `scaleX(${shown})`;
		if (fill) {
			// The dove mark fills from the bottom up. viewBox height is 44.
			fill.setAttribute("y", String(44 - 44 * shown));
		}

		if (shown >= 1) {
			resolveFinished();
			return;
		}
		requestAnimationFrame(frame);
	};
	requestAnimationFrame(frame);

	return {
		add(key, weight) {
			parts.set(key, { weight, value: 0 });
		},
		set(key, value) {
			const p = parts.get(key);
			if (p) p.value = Math.max(p.value, Math.min(1, value));
		},
		log(key, text) {
			const el = root.querySelector<HTMLElement>(`[data-log="${key}"]`);
			if (el) el.textContent = text;
		},
		finished: () => finished,
		dismiss() {
			root.classList.add("is-done");
			return new Promise((resolve) => {
				const done = () => {
					root.remove();
					resolve();
				};
				// The fade is on the root itself; fall back in case transitionend never fires.
				const fallback = window.setTimeout(done, 1800);
				root.addEventListener("transitionend", (e) => {
					if (e.target === root && e.propertyName === "opacity") {
						window.clearTimeout(fallback);
						done();
					}
				});
			});
		},
	};
}

export interface FontAsset {
	family: string;
	url: string;
	descriptors: FontFaceDescriptors;
}

/**
 * Streams each font so progress moves with bytes, not files. Fonts that fail
 * are skipped; the page falls back to system faces rather than hanging.
 */
export async function loadFonts(
	fonts: FontAsset[],
	onProgress: (loaded: number, total: number, done: number) => void,
): Promise<void> {
	const loaded = new Array<number>(fonts.length).fill(0);
	const totals = new Array<number>(fonts.length).fill(0);
	let done = 0;

	const report = () => {
		let l = 0;
		let t = 0;
		for (let i = 0; i < fonts.length; i++) {
			l += loaded[i] ?? 0;
			// Until a response arrives, count the file as unknown rather than zero-sized.
			t += totals[i] || Number.POSITIVE_INFINITY;
		}
		onProgress(l, Number.isFinite(t) ? t : 0, done);
	};

	await Promise.all(
		fonts.map(async (font, i) => {
			try {
				const res = await fetch(font.url);
				if (!res.ok) throw new Error(`${res.status} ${font.url}`);
				// Content-Length is the encoded size; for woff2 that's the byte count we read.
				const header = Number(res.headers.get("content-length")) || 0;
				totals[i] = header;

				let buffer: ArrayBuffer;
				if (res.body && header > 0) {
					const reader = res.body.getReader();
					const chunks: Uint8Array[] = [];
					let received = 0;
					for (;;) {
						const { done: end, value } = await reader.read();
						if (end) break;
						chunks.push(value);
						received += value.byteLength;
						loaded[i] = Math.min(received, header);
						report();
					}
					const bytes = new Uint8Array(received);
					let offset = 0;
					for (const c of chunks) {
						bytes.set(c, offset);
						offset += c.byteLength;
					}
					buffer = bytes.buffer;
				} else {
					buffer = await res.arrayBuffer();
				}
				totals[i] = buffer.byteLength;
				loaded[i] = buffer.byteLength;

				const face = new FontFace(font.family, buffer, font.descriptors);
				await face.load();
				document.fonts.add(face);
			} catch (err) {
				console.warn("font failed to load", err);
				totals[i] = totals[i] || 1;
				loaded[i] = totals[i] ?? 1;
			} finally {
				done++;
				report();
			}
		}),
	);
}

export function formatKB(bytes: number): string {
	return `${(bytes / 1024).toFixed(1)} KB`;
}
