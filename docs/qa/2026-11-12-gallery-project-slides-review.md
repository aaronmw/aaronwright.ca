# Gallery project slides — implementation and decision audit

Implemented in the existing `gallery` worktree on `codex/gallery`. Earlier
Gallery work and unrelated configuration changes remain in place. No commits,
publishing, server management, browser automation, or release-QA baseline changes.

## Result

- Gallery uses the existing finite lightbox carousel. Loopio and FreshBooks each
  have their comparison plus one design-system image; Toolbox has its video plus
  five utility screenshots. Work still receives its original single-item media.
- Bottom thumbnails use 5dvh image height, clamped to 24–56px, with 44px minimum
  targets. Comparisons are static 50/50 and videos use posters in this rail.
- Images outside the comparison divider support carousel dragging. Divider input
  retains native range keyboard semantics, continuous values, pointer capture,
  and cancellation cleanup. A drag's synthetic click cannot toggle video playback.
- Extra slides show their authored Markdown, with project fallback. Notes remain
  mounted across slide changes. Comparison edits persist within an open session.
- Closing captures the active slide, then crossfades to the first-media shelf
  snapshot while both move into the card. Uniform scales preserve each image's
  proportions. Gallery no longer moves to midpoint or slide one before shrinking.
- The portable comparison and fade live in `components/comparison`, with explicit
  image refs, controlled props, a surface ref/snapshot API, and usage documentation.

## Verification

- **156 tests passed across 12 suites:** Gallery project data, viewer rendering,
  comparisons/dissolve, input cancellation, shelf preparation/carousel, canonical
  routing, video playback, Notes, and viewer motion. New coverage includes source
  detachment, per-slide rendering, fixed comparison thumbnails, reduced-motion
  navigation, aspect-preserving return geometry, and two-face timeline reversal.
- `pnpm exec tsc --noEmit` passed.
- `pnpm exec next build` passed after the final implementation changes.
- React Doctor: **100/100, no issues**, using `--scope changed --include-untracked`.
  New diagnostics were resolved without adding suppressions or changing config.
- Production browser/server JavaScript contains neither the comparison-editor
  label nor the Gallery settings/comparison-draft storage keys.
- `git diff --check` passed. Build-generated changes to `next-env.d.ts` were
  restored to the worktree's existing development type paths.

## Decisions

| Decision | Reason, alternative, confidence |
| --- | --- |
| Extend the existing lightbox rather than add another carousel | Retains dialog focus, finite navigation, gestures, and the existing animation owner. A second carousel would duplicate those responsibilities. **High.** |
| Extract comparison UI/effect, keep Notes and lightbox behavior in adapters | Allows reuse without Mosaic selectors or viewer imports. Its canvas owner receives actual image and surface references. **High.** |
| Use a native range with CSS-limited hit testing and a small pointer handler | Keeps keyboard semantics while reserving the image for swipes. Bounds are read once per gesture; pointer movement is immediate. A full-frame range would consume all carousel dragging. **High; browser interaction review outstanding.** |
| Use a lightweight CSS thumbnail rail | Keeps thumbnail media independent of the lightbox's adjacent-slide preload count and supports natural image widths. No additional carousel/plugin dependency or presentation resize loop. **High.** |
| Detach inactive video sources | Avoids hidden playback and video loading from thumbnails/adjacent slides. Revisited videos restart rather than maintaining a separate per-slide playhead cache; comparison values remain session-owned. **High.** |
| Use two snapshots on the existing reversible clock | Implements Aaron's revised close behavior without first navigating away. Transforms and opacity animate; each snapshot retains its own proportions. **High for geometry/lifecycle; visual result and runtime performance unverified.** |
| Preserve an interrupted session during history reversal | Reversing an unfinished close restores its current slide and split, avoiding a visual discontinuity. After a completed close, opening or Forward creates a fresh session at slide zero. **High.** |
| Keep additions Gallery-only | An opt-in viewer flag and project adapter preserve Work defaults and canonical URLs. No slide entries are added to history. **High.** |

CSS sizing and divider hit testing use established primitives: MDN marks
[clip-path](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/clip-path)
and [clamp()](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/clamp)
as Baseline Widely available. JavaScript remains for gesture ownership, decoded
image sampling, and coordinated viewer transitions.

## Remaining review

Browser validation has not been performed. Check both redesign comparisons and
all Toolbox slides in Straight, Angled, and Cover Flow presets:

1. Thumbnail sizing and placement in portrait/landscape; Notes and video controls
   stay above the rail, and its overflow remains usable on touch screens.
2. Divider dragging through both endpoints, dragging the rest of the image,
   native arrow/Home/End behavior, thumbnail selection, and click suppression.
3. Notes copy, collapsed-state preservation, comparison value on return, and
   development editor changes without reopening.
4. Close from every slide, including during a swipe or pixel fade. Inspect
   differing aspect ratios, shelf alignment, and rapid Back/Forward reversals.
5. Slow/failed images, video posters, reduced motion, and fresh-open slide reset.

No known implementation blocker remains. This is not release-QA acceptance;
performance and visual behavior still need the authorized browser review.

**Pride gate:** I am proud of the implementation's ownership boundaries and
focused coverage. I stand behind the code, with production visual/performance
acceptance explicitly pending browser review. **Verdict: ready with noted risks.**

Handoff: **“Looks good to me, keep going”** or **“Verify via automation.”**
