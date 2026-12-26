// Low-poly dove silhouette, facing right. Same outline as public/favicon.svg and the loader in index.html.
export const DOVE_PATH =
	"M61 25 54 20 49 19.5 45 23 38 29 26 33 13 35 3 33 5 40 17 40 32 42 45 37 52 30 56 27Z" +
	"M44 28 40 18 33 9 26 2 21 8 25 12 18 15 24 19 19 23 30 31Z";

export function doveMark(className = ""): string {
	return `<svg class="${className}" viewBox="1 0 62 44" aria-hidden="true" focusable="false"><path d="${DOVE_PATH}" /></svg>`;
}
