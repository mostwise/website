// Filler pulled from earlier versions: v7 (config.ts, projects.ts), v6, and the blog branch.

export const site = {
	name: "Dylan",
	handle: "wise",
	domain: "wisest.cc",
	url: "https://wisest.cc",
	tagline: "Backend-leaning generalist who likes small, sharp tools.",
	description: "My personal projects, writing, and some of the things I use.",
	email: "wise@wisest.cc",
	blog: "https://blog.wisest.cc",
	github: "https://github.com/mostwise",
	source: "https://github.com/mostwise/website",
} as const;

export const about = {
	heading: "I take pride in my projects.",
	body: [
		"I program mainly for fun and entertainment, but I don't develop for nothing. I usually make some awesome, QOL projects that I'm proud of, and when I develop, it's mostly to solve a problem of mine.",
		"I also keep a silly little blog where I write my thoughts down for (hopefully) somebody to read.",
	],
};

export type ProjectStatus = "active" | "maintained" | "archived" | "experiment";

export interface Project {
	name: string;
	summary: string;
	blurb: string;
	year: string;
	status: ProjectStatus;
	stack: string[];
	links: { label: string; href: string }[];
	/** Trusted HTML, written by hand. */
	body?: string;
}

export const projects: Project[] = [
	{
		name: "Winstro",
		summary: "A simple CLI project. Make Windows more reproducible.",
		blurb:
			"A simple, lightweight, easy-to-install CLI tool for Windows that makes it easier to install and configure software in a reproducible way.",
		year: "2025",
		status: "maintained",
		stack: ["TypeScript", "Bun"],
		links: [
			{ label: "source", href: "https://github.com/WickedSoftworks/winstro" },
		],
		body: `
<p>Windows sucks. Linux is awesome. Winstro makes Windows more reproducible and easier
to configure. It lets you install and configure software the way you'd distribute your
dots on Linux, so one setup carries across every reinstall.</p>
<ul>
<li>I'd reset Windows too often to keep spending hours getting all my required tools back.</li>
<li>This was going to be an Electron project, but Electron is a bit heavy for this use case.</li>
<li>It taught me a lot about CLI development and TypeScript as a whole.</li>
</ul>`,
	},
	{
		name: "Evermind",
		summary:
			"The beautiful, sleek, online student planner. Never miss another deadline.",
		blurb:
			"Built to help you stay organized, ditch the paper, and never miss another deadline. Designed with students in mind: simple, intuitive, and easy to use.",
		year: "2025",
		status: "maintained",
		stack: ["Next.js", "Supabase", "Tailwind v4"],
		links: [
			{ label: "source", href: "https://github.com/WickedSoftworks/evermind" },
			{ label: "live", href: "https://evermind.shxrk.dev" },
		],
		body: `
<p>Keeping on task and managing all my schoolwork was difficult as a
student. I'd never seen so much work to keep track of, and being a procrastinator,
I needed a way to keep myself on track. I use it myself.</p>`,
	},
	{
		name: "wisest.cc v7",
		summary:
			"The previous version of this site. SvelteKit, designed Nord style, with some live telemetry.",
		blurb:
			"A personal site that doubled as a status page for myself. Everything square, everything server-rendered, and a handful of widgets pulling live data from the services I already use.",
		year: "2026",
		status: "archived",
		stack: ["SvelteKit", "Svelte 5", "TypeScript", "Tailwind v4"],
		links: [
			{ label: "source", href: "https://github.com/mostwise/website/tree/v7" },
		],
		body: `
<p>Nord's polar-night palette, dark only, and every corner square. Discord presence via
Lanyard, a GitHub contribution heatmap, WakaTime hours, Last.fm scrobbles, and local
weather. Everything except Discord was fetched server-side on a cache, so the browser
never saw an API key and the page still rendered if a provider was down.</p>`,
	},
	{
		name: "Clawk",
		summary: "A simple, minimal clock application for telling the time.",
		blurb:
			"A simple clock used for checking the time wherever in the world you'd like. Supports almost every timezone.",
		year: "2026",
		status: "maintained",
		stack: ["Next.js", "Tailwind", "Vercel"],
		links: [{ label: "live", href: "https://clawk.wisest.cc" }],
	},
];

export interface Post {
	title: string;
	description: string;
	date: string;
	tags: string[];
	href: string;
}

export const posts: Post[] = [
	{
		title: "My thoughts and opinions on AI",
		description:
			"What I think about the current state of AI and what needs to be changed.",
		date: "2026-06-06",
		tags: ["ai", "opinion", "rant"],
		href: `${site.blog}/posts/my-opinions-on-ai/`,
	},
	{
		title: "How I dualbooted Fedora and Windows 11 on my PC",
		description:
			"My first post, and how I was able to dualboot after many struggles on my PC.",
		date: "2026-06-03",
		tags: ["dualboot", "windows", "linux"],
		href: `${site.blog}/posts/how-i-configured-a-dualboot/`,
	},
];

export const stack = [
	{
		group: "languages",
		items: ["TypeScript", "Go", "Rust (learning)", "C#", "Bash", "JavaScript"],
	},
	{
		group: "frameworks",
		items: [
			"SvelteKit",
			"Next.js",
			"React",
			"Tailwind",
			"Astro",
			"TanStack Start",
		],
	},
	{
		group: "infra",
		items: [
			"Linux",
			"Docker",
			"Proxmox",
			"Supabase",
			"Kubernetes",
			"Cloudflare",
		],
	},
	{
		group: "tooling",
		items: ["Neovim", "Git", "Biome", "Vite", "Playwright", "Bun"],
	},
];

export const contact = [
	{
		platform: "discord",
		handle: "@imsoftaspowder",
		href: "https://discord.com/users/1204149467251613756",
		note: "My main mode of communication, and the fastest way to get a reply.",
	},
	{
		platform: "signal",
		handle: "@wisest.33",
		href: "https://signal.org",
		note: "If you'd rather not use Discord. Better for anything private.",
	},
	{
		platform: "email",
		handle: site.email,
		href: `mailto:${site.email}`,
		note: "Slowest of the three, but the right choice for anything important.",
	},
];

export const profiles = [
	{ platform: "github", href: "https://github.com/mostwise" },
];
