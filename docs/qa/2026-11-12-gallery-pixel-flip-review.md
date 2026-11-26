# Gallery pixel flip reveal — decision audit

**Reverted November 12 at Aaron's request after he reported lag and limited visual
benefit.** The historical audit follows. Current behavior is documented in the
[fade restoration review](2026-11-12-gallery-pixel-fade-restored-review.md).

Implemented the approved replacement for the Gallery comparison dissolve in the
existing `codex/gallery` worktree. Loopio and FreshBooks share the same effect.
This supersedes the pixel-dissolve implementation described in the November 11
audit; that document remains historical evidence.

## Decisions

| Decision | Reason and alternative | Confidence |
| --- | --- | --- |
| Native CSS 3D tiles with one existing-style animation clock | Each temporary tile has an opaque average-color front and a small canvas back. CSS handles perspective, backface visibility, and the 180° rotation; JavaScript supplies the existing smoothstep progress. This avoids custom projected texture geometry or a new rendering dependency. Only active tiles exist, and their creation is batched. | High |
| Random X/Y selection once per activation | A single uniform random sample selects each axis with equal probability. Direction follows the initiating slider movement. Active tiles retain their axis, direction, start time, and front color on subsequent input; newly activated tiles may choose another axis. The 225–325ms durations and up-to-90ms stagger remain unchanged. | High |
| Retarget the back without restarting the flip | A tile's back tracks the current exact comparison split, including fractional positions inside a square. Only backs whose local split changed are repainted; animation frames update transforms without reading layout or resampling screenshots. Continued input cannot indefinitely restart the tile's clock. | High |
| Cached colors and shared image painting | Existing per-image cell averages are retained. A cell initially intersecting the divider uses their coverage-weighted mix, matching the prior effect; this is an approximation of averaging the exact clipped subregions. Back faces and viewer snapshots share one painter that preserves full-width scaling, top alignment, white padding, and the precise divider position. | High for framing; medium for the partial-cell color approximation |
| Full logo-sized geometry at partial frame edges | Edge tiles remain squares, clipped by the outer comparison surface. The average cache receives the measured grid dimensions so raster rounding cannot shift row indices. Clipping stays off the rotating container that preserves the front/back 3D relationship. | High |
| Settle DOM tiles before snapshots | CSS 3D surfaces cannot be copied directly into the viewer's canvas. A private registration lets snapshot capture synchronously remove the effect before painting. Normal closing still runs the existing abortable midpoint preparation first. Rendering a separate approximation of the current 3D pose would duplicate the browser's geometry and violate the agreed handoff. | High |
| Immediate fallback and explicit cleanup | Reduced motion, hidden tabs, resize, disabled viewer interaction, unmount, or initialization failure remove tiles and cancel the animation frame. Sampling failure retains the ordinary sharp comparison. Removed back canvases release their backing storage; caches are invalidated on resize. | High |
| Preserve the 2× backing-store cap | Tile backs retain the existing effect's pixel-density limit. Displays above 2× may show slightly softer image detail during a flip; the underlying original images remain untouched. Large jumps can briefly create many tiles, so device performance remains a manual-review item. | Medium |

The CSS features used here are established browser capabilities. References:
[preserve-3d and flattening constraints](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/transform-style),
[backface visibility](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/backface-visibility),
and [perspective](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/perspective).

## Verification

- 67 tests passed across `comparisonFlip`, `galleryComparisons`,
  `mosaicViewerMotion`, `mosaicProjectBlurb`, and `mosaicBlurbMotion`.
- Coverage includes X/Y selection, duration and stagger bounds, stable active
  cells on reversal, both rotation directions, average-color caching, fractional
  dividers, partial edges, measured/raster grid rounding, source proportions,
  temporary-node cleanup, reduced motion, hidden tabs, initialization failures,
  and midpoint/snapshot ordering. Existing interrupted return tests still pass.
- TypeScript and the production build passed.
- React Doctor changed-scope scan: **100/100**, no findings.
- `git diff --check` passed.
- Loading/error geometry, native range semantics, shelf previews, Notes, project
  metadata, and `/work` defaults are unchanged. No new public props or settings.
- Existing Gallery and development-routing edits were preserved. Production
  build changes to `next-env.d.ts` were restored to the existing development paths.
- No browser automation, screenshots, persistent servers, publishing, or QA
  baseline changes were performed. Existing pnpm/Vite warnings are unrelated.

## Remaining review

Browser behavior and runtime performance have not been visually verified. Review
both projects in all shelf presets: slow dragging, quick reversals, keyboard
endpoint jumps, partial cells, the sharp back-face alignment, and closing during
a flip. Check reduced motion, viewport changes, and large reveals for layer cost
or frame drops. Model and drawing tests do not prove browser compositing quality.

## Pride gate

- Am I proud of this implementation? **Yes**: one shared effect owner, native 3D
  presentation, no React frame updates, and explicit cancellation and fallback.
- Would I confidently stand behind it in production? **Yes for the tested
  behavior and architecture; browser visual fit and device performance still
  require review before production acceptance.**
- Verdict: **ready with noted risks**. Implementation remains uncommitted.
