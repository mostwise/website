# Design log (v8)

## Direction

Owner's brief (2026-12-09): three.js/WebGL, doves flying in the background, the whole
site tinted green, a real percent-loaded loading screen, everything centered and not
too wide, smooth scrolling, filler content from the older branches. No taste interview
yet ("I just want to see what you can create"); the choices below are assumptions.

Known dislikes, from v7's commit history: decorative gradients ("slop gradient"),
filler/AI-sounding copy, vibe comments in code.

## Concept

**Idea:** releasing doves at dusk. The site opens the way doves are let go at a
ceremony: the counter hits 100, the cover lifts, and the flock bursts up out of the
bottom of the frame into a deep green sky.

Directions considered:

1. **Dusk editorial** (picked): Newsreader serif display with optical sizing, deep
   emerald scene, pale celadon text, JetBrains Mono for metadata. Both fonts already
   belong to the owner's blog, so it reads as the same person.
2. Phosphor terminal: mono everywhere, CRT green. Rejected as a cliché that fights
   the soft, organic flock.
3. Sage paper: light background, ink doves. Rejected because white doves on light
   paper lose contrast and the green tint turns muddy.

**Signature moment:** the release. One effect; the rest stays quiet.

**Delight details:** the loader reports real bytes and shader compile time; clicking
empty sky startles nearby doves and can shake a feather loose; a footer switch pauses
the flock.

## Taste profile

- Serif display at regular weight, italic for the one emphasized word. No bold headings.
- One green neutral ramp; one mint accent used sparingly (labels, hovers, focus).
- Square corners everywhere, 1px hairlines, no shadows, no glows on UI chrome.
- Centered column, 41rem max. Hero text centered, everything after it left-aligned
  inside the column.
- Motion: slow ease-out reveals (900-1100ms), 160ms hovers, Lenis smooth scroll.
  All of it is off under `prefers-reduced-motion`.
- Owner's own wording only. Copy comes from v6/v7/blog, never invented.

## Tokens

CSS custom properties at the top of `src/styles.css`. The WebGL grade palette lives in
`src/scene/grade.ts` (shadows / mids / highlights) and is tuned to match `--bg` and `--ink`.

## Feedback

- 2026-12-09, first build: owner loved it ("fucking beautiful"). Direction, release
  intro, and green grade are confirmed; keep building in this voice.

## Decisions

- Vite + vanilla TypeScript, no framework: one page and a canvas don't need one.
- Doves are procedural low-poly geometry with flat shading, flapped in the vertex
  shader (two joints per wing). No external model, so nothing to license.
- Green tint is a display-space grade pass (luminance mapped onto a green palette),
  so everything in the scene is tinted, not just the background.
- Loader progress: 70% font bytes (streamed, byte-accurate), 30% GPU warm-up
  (shader compile plus first frame). The shown number eases toward the real value
  and never runs ahead of it.
