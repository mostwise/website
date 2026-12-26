import "./styles.css";
import monoUrl from "@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2?url";
import serifItalicUrl from "@fontsource-variable/newsreader/files/newsreader-latin-opsz-italic.woff2?url";
import serifUrl from "@fontsource-variable/newsreader/files/newsreader-latin-opsz-normal.woff2?url";
import { createLoader, type FontAsset, formatKB, loadFonts } from "./loader";
import { renderSite } from "./render";
import { Stage, webglAvailable } from "./scene/stage";
import { createScroll, observeReveals, observeSections } from "./scroll";

const FONTS: FontAsset[] = [
	{
		family: "Newsreader",
		url: serifUrl,
		descriptors: { weight: "200 800", style: "normal", display: "swap" },
	},
	{
		family: "Newsreader",
		url: serifItalicUrl,
		descriptors: { weight: "200 800", style: "italic", display: "swap" },
	},
	{
		family: "JetBrains Mono",
		url: monoUrl,
		descriptors: { weight: "100 800", style: "normal", display: "swap" },
	},
];

const root = document.documentElement;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const lowPower =
	matchMedia("(pointer: coarse)").matches ||
	(navigator.hardwareConcurrency ?? 8) <= 4;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function mount<T extends HTMLElement>(id: string): T {
	const el = document.getElementById(id);
	if (!el) throw new Error(`#${id} missing from index.html`);
	return el as T;
}

async function boot(): Promise<void> {
	if ("scrollRestoration" in history) history.scrollRestoration = "manual";
	window.scrollTo(0, 0);
	root.classList.add("js");

	const app = mount("app");
	const canvas = mount<HTMLCanvasElement>("sky");
	renderSite(app);

	const loader = createLoader(mount("loader"));
	loader.add("fonts", 0.7);
	loader.add("gpu", 0.3);

	const lenis = createScroll(reducedMotion);
	lenis.stop();

	let stage: Stage | null = null;
	if (webglAvailable()) {
		try {
			stage = new Stage(canvas, { lowPower, reducedMotion });
		} catch (err) {
			console.warn("WebGL scene failed to start", err);
		}
	}
	if (!stage) root.classList.add("no-webgl");

	const fonts = loadFonts(FONTS, (loaded, total, done) => {
		loader.set("fonts", total ? loaded / total : 0);
		loader.log(
			"fonts",
			done === FONTS.length
				? `${formatKB(loaded)} · ${FONTS.length} files`
				: `${formatKB(loaded)} / ${total ? formatKB(total) : "…"}`,
		);
	});

	const gpu = (async () => {
		if (!stage) {
			loader.set("gpu", 1);
			loader.log("gpu", "webgl unavailable");
			return;
		}
		loader.log("gpu", "compiling");
		const started = performance.now();
		try {
			await stage.warm((f) => loader.set("gpu", f));
			loader.log(
				"gpu",
				`ready · ${Math.round(performance.now() - started)} ms`,
			);
		} catch (err) {
			console.warn("shader warm-up failed", err);
			loader.set("gpu", 1);
			loader.log("gpu", "skipped");
		}
	})();

	await Promise.all([fonts, gpu]);
	await loader.finished();
	await wait(260);

	start(lenis, stage);
	await loader.dismiss();
}

function start(
	lenis: ReturnType<typeof createScroll>,
	stage: Stage | null,
): void {
	const nav = document.querySelector<HTMLElement>("[data-nav]");
	const hero = document.querySelector<HTMLElement>(".hero__inner");
	const flight = document.querySelector<HTMLButtonElement>("[data-flight]");
	let paused = false;
	let lastHeroY = -1;

	stage?.release();
	root.classList.add("is-ready");
	lenis.start();
	observeReveals(document);
	observeSections(document);

	let last = performance.now();
	const loop = (now: number) => {
		const dt = Math.min((now - last) / 1000, 1 / 20);
		last = now;
		lenis.raf(now);

		const y = lenis.scroll;
		nav?.classList.toggle("is-scrolled", y > 24);

		// The hero drifts up slower than the page and fades as it goes.
		if (hero && !reducedMotion && y !== lastHeroY) {
			lastHeroY = y;
			const vh = window.innerHeight;
			if (y < vh * 1.2) {
				hero.style.transform = `translate3d(0, ${(y * 0.32).toFixed(1)}px, 0)`;
				hero.style.opacity = String(Math.max(0, 1 - y / (vh * 0.7)));
			}
		}

		if (stage && !paused) {
			stage.setScroll(lenis.progress || 0, lenis.velocity);
			stage.render(dt);
		}
		requestAnimationFrame(loop);
	};
	requestAnimationFrame(loop);

	if (!stage) {
		flight?.parentElement?.setAttribute("hidden", "");
		return;
	}

	const column = document.querySelector<HTMLElement>(".section");
	const measureColumn = () => {
		if (column) stage.setColumn(column.getBoundingClientRect().width);
	};
	measureColumn();

	let resizeQueued = false;
	window.addEventListener("resize", () => {
		if (resizeQueued) return;
		resizeQueued = true;
		requestAnimationFrame(() => {
			resizeQueued = false;
			stage.resize();
			measureColumn();
			if (paused) stage.still();
		});
	});

	window.addEventListener("pointermove", (e) => {
		if (e.pointerType === "touch") return;
		stage.setPointer(e.clientX, e.clientY);
	});
	root.addEventListener("pointerleave", () => stage.clearPointer());
	window.addEventListener("blur", () => stage.clearPointer());

	// Clicking open sky startles the flock. Links, buttons, and text selection are left alone.
	window.addEventListener("click", (e) => {
		if (paused) return;
		const target = e.target as Element | null;
		if (target?.closest("a, button, input, textarea, select, label")) return;
		if (window.getSelection()?.toString()) return;
		stage.scatter(e.clientX, e.clientY);
	});

	flight?.addEventListener("click", () => {
		paused = !paused;
		flight.setAttribute("aria-pressed", String(paused));
		flight.textContent = paused ? "let them fly" : "pause the doves";
		if (!paused) last = performance.now();
	});
}

boot().catch((err) => {
	console.error(err);
	document.getElementById("loader")?.remove();
	// Show everything without the reveal animations rather than leave it hidden.
	root.classList.remove("js");
	root.classList.add("is-ready");
});
