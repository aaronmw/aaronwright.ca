# Gallery implementation review — November 7, 2026

Implemented on `codex/gallery` in the managed `gallery` worktree, based on
`main` at `a6b69c3`. The original checkout retains its existing
`next-env.d.ts` and `public/resume.pdf` edits.

## Delivered behavior

- `/gallery` and `/gallery/[workSlug]` coexist with `/work`. Gallery metadata
  is noindex, uses the corresponding work canonical, and is excluded from the sitemap.
- Straight, angled, and Cover Flow presets share one carousel and card implementation.
  All use equal base heights, original aspect ratios, thickness, tilt, shared labels,
  visited badges, hover emphasis, and the existing project viewer.
- Mouse dragging, native touch/horizontal scrolling, vertical wheel translation,
  snapping, buttons, and keyboard navigation use the same finite track.
- Stills mode plays the center, with hover and keyboard-focus overrides.
  Segments mode plays visible cards. Untouched inactive videos have no source;
  posters establish readiness independently of video decoding.
- The development panel has per-preset live sliders, media selection, reset,
  and local persistence. Production uses Straight shelf + Stills.
- Opening straightens a card before the existing viewer transition. The source stays
  flat until the viewer exits; the shelf then restores its preset pose.

## Verification

- TypeScript: `pnpm exec tsc --noEmit` passed.
- Production: `pnpm build` passed, including both gallery routes.
- Eight focused unit files passed: **104 tests** across gallery route isolation,
  playback priority, drag/cancel/capture lifecycle, wheel handling, pending-open
  cancellation, source deferral, existing video loops/tempo, routing, and viewer motion.
- React Doctor: **100/100**, no issues across 23 changed source files.
- Production chunk inspection found no gallery preference-storage key or development
  control labels.
- No browser, screenshots, preview service, publishing, or release QA run was performed.
  These checks establish code/build correctness, not visual acceptance.

## Decision audit

| Decision | Rationale and alternative | Confidence |
| --- | --- | --- |
| CSS 3D surfaces and native scroll snapping, with one imperative interaction controller | Preserves ordinary DOM media, focus, and native touch momentum. A canvas renderer or carousel dependency would add machinery without serving the approved interaction. Controller tests cover resource cleanup and drag-click separation. | High |
| Reuse the existing viewer after a short flattening phase | Keeps one viewer, route history model, Notes experience, and source-image handoff. A fully perspective-aware viewer morph would require changing the existing transition model. The flatten/expand/return sequence still needs visual review. | Medium |
| Gate first video attachment, then retain paused controllers | Untouched stills do not request videos, and switching presets or reactivating a card preserves playback state. Destroying inactive videos would reduce retained resources but restart segments. Browsers may retain or continue buffering previously activated resources. | High |
| Reuse authored posters | Avoids client-side video seeking just to obtain a still and preserves the authored image choice. Existing poster sizes are unchanged; this is not an asset-optimization or measured-performance claim. | High |
| Separate development preferences from fixed production defaults | Gives each preset durable local tuning without allowing saved development values to alter production rendering. The panel uses the existing native popover and field/button primitives. | High |
| Responsive height constrained by the widest media | Keeps every project fully reachable at a common base height. Portrait cards become narrow on phones; the accepted alternative was to let wide cards extend beyond the viewport. | High |

The solution covers the shared gallery patterns rather than one project. Existing work
behavior is protected by defaulted optional APIs and the focused existing tests.
Extreme development slider combinations and real-device 3D compositing remain visual
review items; no browser-specific claims are made.

**Am I proud of this implementation?** Yes: shared presentation and media stay canonical,
the experiment is isolated, and interaction/resource ownership is testable.

**Would I confidently stand behind it in production?** Not yet. Browser/device visual
acceptance and fresh release QA are still needed before publishing. This task requests
an isolated experiment for review, not a release.

**Verdict: ready with noted risks** for local review. Changes remain uncommitted.

## Manual review still required

1. At `/gallery`, compare all three presets and media modes. Adjust sliders, reset a
   preset, switch away and back, then refresh to check persistence and current-project
   continuity. Production must show fixed defaults without the panel.
2. Drag past the threshold and release outside a card; confirm snapping without opening.
   Try touch swipes, horizontal trackpad scroll, vertical mouse wheel, buttons,
   arrows, Home/End, Tab, and pinch zoom.
3. Hover and focus different cards. Confirm enlargement/dimming, full-media framing,
   labels, tilt, and focus-over-hover-over-center playback priority. Inspect narrow
   and short windows and portrait/landscape phones.
4. Open an angled off-center card, close it, and use Back/Forward and direct project
   links. Confirm one visual owner, a flat return before re-angling, restored focus,
   unchanged Notes/About behavior, and no change to `/work`.
5. Try rapid input, Escape during flattening, slow/failed media, hidden tabs, and reduced
   motion. Posters should remain usable; reduced motion retains labels while disabling
   automatic playback, tilt, and animated travel.

Use the agreed review choices: **Looks good to me, keep going** or
**Verify via automation**. No preview server has been started.
