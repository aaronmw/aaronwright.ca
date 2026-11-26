# Gallery comparison pixel dissolve — decision audit

Scope: shared interactive comparison renderer for Loopio and FreshBooks. Each
newly revealed region crossfades between the original screenshots in blocks.
Following Aaron's clarification, active blocks now start as solid average colors,
blend between their Before/After averages, and fade into full-resolution detail.
Aaron's latest direction supersedes the initial stroke-sized blocks: both block
dimensions now follow `--mosaic-logo-size` (currently 30px). Static shelf previews,
the divider, badges, input semantics, Notes, and `/work` media remain unchanged.

## Decisions

| Decision | Reason and alternative | Confidence |
| --- | --- | --- |
| One temporary canvas over the existing CSS image layers | Per-block reveal history and interrupted reversals require state. A DOM element per block would add hundreds of independently painted surfaces. Canvas reuses the already decoded image elements, adds no dependency or image requests, and leaves the native range and CSS comparison usable independently. | High |
| Average-color blocks over a full-resolution image crossfade | Active squares start fully pixelated, using the mean RGB values of their corresponding image regions. Their flat colors blend with the existing Before/After mask while their opacity fades to reveal detail. Whole cells are treated, including a cell straddling the divider; untouched cells stay sharp. This makes the square shape visible even across thin screenshot features. | High |
| Compute exact displayed-pixel averages once per image and layout | A temporary canvas renders each full image with the same top alignment and white padding. Each cell averages all its CSS-resolution pixels instead of relying on a downsampling filter or a single sampled point. Only compact color arrays survive; dragging performs no further image readback. This adds a one-time cost on the first interaction after opening or resizing, which still needs device performance review. Unreadable pixels fall back to the existing crossfade. | High |
| Preserve partial-cell mask coverage and interrupted detail | One horizontal mask sample per CSS pixel keeps the divider continuous. Starting a newly crossed cell pixelates it; further movement or reversal in an active cell preserves its current detail and color blend, avoiding repeated flashes. | High |
| Stable spatial timing variation, 180–260ms fades with up to 90ms stagger | Produces a short irregular trail, with consistent timing within each block. Reversals start from the current blend. Exact block boundaries do not restart adjacent fades. Randomizing every frame would flicker. The specific timing remains a visual judgment to review. | Medium |
| Resolve immediately for reduced motion, hidden tabs, resizing, or disabled viewer interaction | Prevents stale frames, background work, and interference with the existing midpoint-before-close preparation. Active canvases are included in comparison snapshots if capture occurs during a dissolve. Shelf snapshots remain unchanged. | High |
| Canvas density capped at 2× | Bounds transient backing-store memory and redraw cost; screens above 2× may show slightly softer detail during the brief effect. Exact source detail returns when the canvas hides. Runtime performance has not been measured. | Medium |

The mask uses established canvas compositing and disables smoothing only while
applying the mask. Source images retain normal interpolation. Platform references:
[canvas compositing](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/globalCompositeOperation)
and [image smoothing](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/imageSmoothingEnabled).

## Verification

- 61 unit tests passed across `comparisonDissolve`, `galleryComparisons`,
  `mosaicViewerMotion`, `mosaicProjectBlurb`, and `mosaicBlurbMotion`.
- Focused coverage includes fractional divider positions, logo-sized timing,
  direction reversal, exact boundaries, endpoints, full-image proportions,
  active transition snapshots, reduced motion, visibility changes, token changes,
  and cleanup during viewer handoffs/unmount. Added checks cover arithmetic color
  averages, partial edge cells, opaque square fills, the detail fade, preserved
  detail on reversal, lazy sampling/cache invalidation, and unreadable images.
- TypeScript passed; the final production build also passed its TypeScript check.
- React Doctor changed-scope scan: 100/100, no findings.
- Existing Gallery and local development-routing edits were preserved. The
  production build's generated `next-env.d.ts` imports were restored to the
  existing development paths afterward.
- No browser, screenshot, Playwright, server, release, or QA-baseline operations
  were run. Existing pnpm override/Vite config warnings are outside this change.

## Remaining review

Visual acceptance and runtime performance remain unverified. Review both image
pairs while dragging slowly, sweeping to endpoints, and reversing quickly. Check
keyboard changes, responsive sizes, reduced motion, and closing during a fade.
Confirm the full-logo squares and timing feel right without obscuring comparison
detail, and check the first drag after opening/resizing for sampling cost. Existing
loading/error geometry remains shared; the effect mounts only
after both images are ready.

## Pride gate

- Am I proud of this implementation? **Yes**: one shared effect owner, preserved
  native input, bounded animation work, and coverage of interruption behavior.
- Would I confidently stand behind it in production? **Yes for the structure and
  tested behavior; visual fit and device performance still need review.**
- Verdict: **ready with noted risks**. Changes remain uncommitted for review.
