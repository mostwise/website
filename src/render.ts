import {
	about,
	contact,
	type Project,
	posts,
	profiles,
	projects,
	site,
	stack,
} from "./content";
import { doveMark } from "./mark";

const ENTITIES: Record<string, string> = {
	"&": "&amp;",
	"<": "&lt;",
	">": "&gt;",
	'"': "&quot;",
	"'": "&#39;",
};
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ENTITIES[c] ?? c);

const pad = (n: number) => String(n).padStart(2, "0");

const dateFmt = new Intl.DateTimeFormat("en-US", {
	month: "short",
	day: "numeric",
	year: "numeric",
	timeZone: "UTC",
});

const arrow = `<svg class="arrow" viewBox="0 0 10 10" aria-hidden="true" focusable="false"><path d="M2.5 7.5 7.5 2.5M3.5 2.5h4v4" /></svg>`;

function label(index: number, text: string): string {
	return `<p class="label" data-reveal><span class="label__index">${pad(index)}</span>${esc(text)}</p>`;
}

function slug(name: string): string {
	return name
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "");
}

function project(p: Project, i: number): string {
	const id = `project-${slug(p.name)}`;
	const links = p.links
		.map(
			(l) =>
				`<a class="link" href="${esc(l.href)}" rel="noopener">${esc(l.label)} ${arrow}</a>`,
		)
		.join("");
	return `
<li class="project" data-reveal style="--d:${i}">
	<h3 class="project__head">
		<button class="project__toggle" type="button" aria-expanded="false" aria-controls="${id}">
			<span class="project__index">${pad(i + 1)}</span>
			<span class="project__main">
				<span class="project__name">${esc(p.name)}</span>
				<span class="project__summary">${esc(p.summary)}</span>
			</span>
			<span class="project__year">${esc(p.year)}</span>
			<span class="project__icon" aria-hidden="true"></span>
		</button>
	</h3>
	<div class="project__panel" id="${id}" inert>
		<div class="project__clip">
			<div class="project__body">
				<p class="project__blurb">${esc(p.blurb)}</p>
				${p.body ? `<div class="prose">${p.body}</div>` : ""}
				<dl class="project__meta">
					<div><dt>status</dt><dd>${esc(p.status)}</dd></div>
					<div><dt>stack</dt><dd>${p.stack.map(esc).join(" · ")}</dd></div>
				</dl>
				<p class="project__links">${links}</p>
			</div>
		</div>
	</div>
</li>`;
}

export function renderSite(root: HTMLElement): void {
	const year = new Date().getFullYear();

	root.innerHTML = `
<a class="skip" href="#main">Skip to content</a>

<header class="nav" data-nav>
	<div class="nav__inner">
		<a class="nav__brand" href="#top" aria-label="${esc(site.name)}, back to top">
			${doveMark("nav__mark")}<span>${esc(site.name.toLowerCase())}</span>
		</a>
		<nav class="nav__links" aria-label="Sections">
			<a href="#work">work</a>
			<a href="#writing">writing</a>
			<a href="#stack">stack</a>
			<a href="#contact">contact</a>
		</nav>
	</div>
</header>

<main id="main">
	<section class="hero" id="top" aria-labelledby="hero-title">
		<div class="hero__inner">
			<p class="hero__kicker" data-intro style="--d:0">${esc(site.domain)}</p>
			<h1 class="hero__title" id="hero-title">
				<span class="line"><span data-intro style="--d:1">Hey, I'm <em>${esc(site.name)}</em>.</span></span>
				<span class="line"><span data-intro style="--d:2">I build small,</span></span>
				<span class="line"><span data-intro style="--d:3">sharp software.</span></span>
			</h1>
			<p class="hero__lede" data-intro style="--d:5">
				${esc(site.tagline)} This is my portfolio for things that I do, and a place
				where you can see what I'm doing.
			</p>
			<div class="hero__actions" data-intro style="--d:6">
				<a class="btn btn--solid" href="#work">View projects</a>
				<a class="btn" href="${esc(site.blog)}" rel="noopener">Read the blog ${arrow}</a>
			</div>
		</div>
		<div class="hero__hint" data-intro style="--d:9" aria-hidden="true">
			<span>scroll</span><i></i>
		</div>
	</section>

	<section class="section" id="about" aria-labelledby="about-title">
		${label(1, "about")}
		<h2 class="section__title" id="about-title" data-reveal>${esc(about.heading)}</h2>
		<div class="about" data-reveal>
			${about.body.map((p) => `<p>${esc(p)}</p>`).join("")}
		</div>
	</section>

	<section class="section" id="work" aria-labelledby="work-title">
		${label(2, "work")}
		<h2 class="section__title" id="work-title" data-reveal>Things I've built</h2>
		<p class="section__sub" data-reveal>
			These are some of the tools that I've made. Please leave a star if you like one.
		</p>
		<ol class="projects">
			${projects.map(project).join("")}
		</ol>
	</section>

	<section class="section" id="writing" aria-labelledby="writing-title">
		${label(3, "writing")}
		<h2 class="section__title" id="writing-title" data-reveal>From the blog</h2>
		<p class="section__sub" data-reveal>
			A simple blog about my thoughts and some cool things that I do from time to time.
		</p>
		<ul class="posts">
			${posts
				.map(
					(p, i) => `
			<li data-reveal style="--d:${i}">
				<a class="post" href="${esc(p.href)}" rel="noopener">
					<time class="post__date" datetime="${p.date}">${dateFmt.format(new Date(p.date))}</time>
					<span class="post__title">${esc(p.title)} ${arrow}</span>
					<span class="post__desc">${esc(p.description)}</span>
					<span class="post__tags">${p.tags.map((t) => `#${esc(t)}`).join(" ")}</span>
				</a>
			</li>`,
				)
				.join("")}
		</ul>
		<p class="section__more" data-reveal>
			<a class="link" href="${esc(site.blog)}/posts/" rel="noopener">All posts on ${esc(site.blog.replace("https://", ""))} ${arrow}</a>
		</p>
	</section>

	<section class="section" id="stack" aria-labelledby="stack-title">
		${label(4, "stack")}
		<h2 class="section__title" id="stack-title" data-reveal>What I reach for</h2>
		<div class="stack">
			${stack
				.map(
					(g, i) => `
			<div class="stack__group" data-reveal style="--d:${i}">
				<h3 class="stack__name">${esc(g.group)}</h3>
				<ul>${g.items.map((it) => `<li>${esc(it)}</li>`).join("")}</ul>
			</div>`,
				)
				.join("")}
		</div>
	</section>

	<section class="section" id="contact" aria-labelledby="contact-title">
		${label(5, "contact")}
		<h2 class="section__title" id="contact-title" data-reveal>Say hello</h2>
		<p class="section__sub" data-reveal>
			Open to interesting problems, and happy to talk about anything on this page.
			Roughly in order of how quickly you'll hear back:
		</p>
		<ul class="contact">
			${contact
				.map(
					(c, i) => `
			<li data-reveal style="--d:${i}">
				<a class="contact__row" href="${esc(c.href)}" rel="noopener">
					<span class="contact__platform">${esc(c.platform)}</span>
					<span class="contact__handle">${esc(c.handle)} ${arrow}</span>
					<span class="contact__note">${esc(c.note)}</span>
				</a>
			</li>`,
				)
				.join("")}
		</ul>
		<p class="elsewhere" data-reveal>
			<span class="elsewhere__label">or just watch</span>
			${profiles.map((p) => `<a class="link" href="${esc(p.href)}" rel="me noopener">${esc(p.platform)}</a>`).join("")}
		</p>
	</section>
</main>

<footer class="footer">
	<div class="footer__inner">
		<a class="footer__mark" href="#top" aria-label="Back to top">${doveMark()}</a>
		<p>© ${year} ${esc(site.name)} · v8, built with three.js ·
			<a class="link" href="${esc(site.source)}" rel="noopener">source</a></p>
		<p class="footer__controls">
			<button class="link" type="button" data-flight aria-pressed="false">pause the doves</button>
		</p>
	</div>
</footer>`;

	for (const button of root.querySelectorAll<HTMLButtonElement>(
		".project__toggle",
	)) {
		button.addEventListener("click", () => {
			const open = button.getAttribute("aria-expanded") !== "true";
			button.setAttribute("aria-expanded", String(open));
			button.closest(".project")?.classList.toggle("is-open", open);
			const panel = document.getElementById(
				button.getAttribute("aria-controls") ?? "",
			);
			panel?.toggleAttribute("inert", !open);
		});
	}
}
