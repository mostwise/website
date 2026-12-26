# wisest.cc v8

One page, Vite + TypeScript + three.js. A flock of low-poly doves flies behind a
centered column, the whole scene is graded green, and a loading screen counts real
bytes before the doves are released.

```sh
bun install
bun run dev       # http://localhost:5173
bun run build     # type check + production build into dist/
bun run preview   # serve dist/
bun run cw        # biome format + lint
```

## Editing

- **Content**: `src/content.ts` (projects, posts, stack, contact). Still filler from
  v6, v7 and the blog branch.
- **Colors and type**: tokens at the top of `src/styles.css`. The WebGL grade palette
  is in `src/scene/grade.ts` and is tuned to match `--bg` and `--ink`.

## How it fits together

| File | What it does |
| --- | --- |
| `src/main.ts` | Boot: loader stages, render loop, pointer/click input, intro |
| `src/loader.ts` | Streams fonts for byte-accurate progress; drives the counter |
| `src/scroll.ts` | Lenis smooth scroll, scroll reveals, active nav link |
| `src/render.ts` | Builds the page from `content.ts` |
| `src/scene/stage.ts` | Renderer, camera, lights, post chain (bloom, tone map, grade) |
| `src/scene/dove.ts` | Procedural dove mesh; wings flap at two joints in the vertex shader |
| `src/scene/flock.ts` | Boids plus flap/glide, banking, cursor avoidance, keeping the text column clear |
| `src/scene/sky.ts` | Full-screen sky shader (light, rays, mist) |
| `src/scene/feathers.ts` | Falling feathers |
| `src/scene/motes.ts` | Drifting dust |

Loader progress is 70% font bytes and 30% GPU warm-up (shader compile plus a first
frame). The number eases toward the real value and never gets ahead of it.

Without WebGL the page falls back to a still background. With
`prefers-reduced-motion` the smooth scroll, reveals and camera moves are off, and the
flock flies at half speed.
