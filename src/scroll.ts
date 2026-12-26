import Lenis from "lenis";

export function createScroll(reducedMotion: boolean): Lenis {
	const lenis = new Lenis({
		autoRaf: false,
		lerp: reducedMotion ? 1 : 0.09,
		smoothWheel: !reducedMotion,
		anchors: { offset: -72, duration: 1.4, immediate: reducedMotion },
	});
	return lenis;
}

/** Adds .is-in to [data-reveal] elements the first time they scroll into view. */
export function observeReveals(root: ParentNode): void {
	const els = root.querySelectorAll<HTMLElement>("[data-reveal]");
	const io = new IntersectionObserver(
		(entries) => {
			for (const entry of entries) {
				if (!entry.isIntersecting) continue;
				entry.target.classList.add("is-in");
				io.unobserve(entry.target);
			}
		},
		{ rootMargin: "0px 0px -12% 0px", threshold: 0.1 },
	);
	for (const el of els) io.observe(el);
}

/** Marks the nav link for whichever section holds the middle of the viewport. */
export function observeSections(root: ParentNode): void {
	const links = new Map<string, HTMLAnchorElement>();
	for (const a of root.querySelectorAll<HTMLAnchorElement>(
		".nav__links a[href^='#']",
	)) {
		links.set(a.hash.slice(1), a);
	}
	const io = new IntersectionObserver(
		(entries) => {
			for (const entry of entries) {
				const link = links.get(entry.target.id);
				if (!link) continue;
				if (entry.isIntersecting) link.setAttribute("aria-current", "true");
				else link.removeAttribute("aria-current");
			}
		},
		{ rootMargin: "-50% 0px -50% 0px" },
	);
	for (const id of links.keys()) {
		const section = document.getElementById(id);
		if (section) io.observe(section);
	}
}
