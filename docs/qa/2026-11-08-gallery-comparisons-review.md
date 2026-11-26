# Gallery redesign comparisons — November 8, 2026

Implemented in the existing managed `gallery` worktree on `codex/gallery`.
Changes remain uncommitted. The existing gallery experiment, Bootstrapper
development-origin configuration, and development route-type imports are preserved.
The production build temporarily regenerates `next-env.d.ts`; its development
imports were restored after verification. No preview service or router was managed.

## Delivered

- A gallery-only adapter replaces Loopio and FreshBooks videos with their existing
  screenshot pairs. Original `/work` project objects, videos, segments, and copy
  remain unchanged. Other gallery projects retain their existing media.
- One comparison renderer provides static 50/50 shelf cards and native range-input
  interaction in the viewer. CSS owns viewport sizing, top alignment, clipping, and
  the white area below shorter screenshots. Loading/error surfaces use the same frame.
  Both decoded images are required before the divider becomes available; failed
  viewer images have a Retry action.
- Notes selects authored Midpoint, Mostly before, or Mostly after Markdown.
  It enters dominant states at 70% and retains them through 67%; the symmetric
  After thresholds are 30% and 33% Before. Empty fields use the general project blurb.
  Only Notes content crossfades; the existing panel and collapse controller stay mounted.
- Shared development editors are available from the shelf panel and the viewer.
  They retain drafts per project, update open Notes immediately, preview endpoints,
  and export `projects.<id>.comparisonBlurbs` JSON through Copy comparison blurbs.
  Clipboard failure exposes selectable export text. Authored fields live in
  `components/gallery/projects.ts`; initial fields reuse existing portfolio copy.
- Ordinary openings start at midpoint. Explicit development preview buttons may
  open at an endpoint. Closing first returns to midpoint over 180ms, then captures
  the composite for the existing single-owner viewer animation. Reduced motion
  skips interpolation. Abort signals cancel preparation on reversal/unmount.

## Verification

- `pnpm exec tsc --noEmit`: passed.
- `pnpm build`: passed, including gallery and work routes.
- Nine focused unit files: **120 tests passed**, including the new gallery comparison
  coverage plus gallery routing/drag/preparation, existing routing, viewer motion,
  Notes content/motion, and video playback.
- New tests cover gallery-only replacement, original object preservation, static
  previews, normalized frame geometry, both-image snapshot composition, thresholds
  and hysteresis, fallback/export, per-project drafts, and interrupted/reduced-motion
  midpoint preparation.
- React Doctor, changed scope: **100/100**, no issues. Readiness reporting was moved
  into image-load handlers and the comparison controls/status were separated after
  the first scan identified event-effect and complexity warnings.
- Built production JavaScript/JSON contains none of `Copy comparison blurbs`,
  `ComparisonCopyEditor`, `portfolio.gallery.comparison-blurbs.v1`, or the gallery
  development-preference key. Production reads authored fields only.
- `git diff --check`: passed. No browser, screenshot, Playwright, server startup,
  release QA run, baseline update, commit, push, or publication was performed.

## Decision audit

| Decision | Reason and alternative | Confidence |
| --- | --- | --- |
| Gallery-specific adapter and optional shared media/copy fields | Isolates the experiment while retaining one media/viewer implementation. Changing original projects would also replace `/work` videos. | High |
| Native range plus CSS clipping and aspect ratio | Supplies native pointer/touch/keyboard semantics without a second drag controller. Each image scales by width; white padding preserves its full height. A custom pointer slider would duplicate platform behavior. | High |
| Hysteresis remembers the current copy state | Suppresses flicker near 30/70 while permitting immediate endpoint jumps. A debounce would delay the visible response. | High |
| Content-only Notes crossfade | Preserves collapse state and shared Markdown/control presentation. Remounting Notes would replay its entrance and reset the user's panel state. | High |
| Abortable midpoint preparation before a composite canvas snapshot | Reuses the existing transition owner and keeps the fixed shelf preview coherent. Animating two independent image overlays would add another visual ownership path. Real-browser timing still needs review. | Medium |
| Development-only draft store and shared editor | Allows live authoring from either location without production local overrides. Explicit editor previews may start at 0/100; normal project openings remain 50/50. JSON export requires transferring the fields into the adapter before release. | High |

This is a reusable comparison path, not a project-slug condition inside the viewer.
Screenshot selection and source dimensions intentionally remain authored data for
these two projects. Local drafts are browser-local, not a repository-writing CMS.
Existing full-size image assets are reused; no network/performance improvement is claimed.

**Am I proud of this implementation?** Yes. Shared rendering, copy authoring, and
transition ownership remain explicit, with focused coverage for the state boundaries.

**Would I confidently stand behind it in production?** The code and isolation checks
pass. Visual and device acceptance is still needed before release, especially native
range hit targets, Notes crossfades, and the composite transition in each shelf pose.

**Verdict: ready with noted risks.** Implementation is complete; browser validation
is outstanding under the agreed handoff, rather than represented as completed.

## Manual review still needed

1. Check both screenshot pairs in portrait and landscape: full-width top alignment,
   correct white padding, equal shelf height, and stable loading/error geometry.
2. Drag to both endpoints with mouse and touch; use arrows and Home/End with visible
   keyboard focus. The handle stays reachable and comparison input never changes slides.
3. Cross 30/70 in both directions, including the 33/67 release margins. Confirm the
   correct Notes copy, smooth crossfades, and retained collapsed/open state.
4. Edit each field from the shelf and viewer, including an empty field. Confirm live
   preview, independent project drafts after reload, and copied JSON. Confirm keyboard
   return focus after using an authoring preview.
5. Throttle/fail either image, then retry. The slider waits for both decoded images
   and the frame never changes size. Check reduced motion for immediate copy changes
   and midpoint return without animated travel.
6. Open/close in Straight shelf, Angled shelf, and Cover Flow. Close at an endpoint;
   interrupt midpoint preparation using browser history. Check direct links, Back/
   Forward, Escape, focus restoration, and repeated opening at midpoint.
7. Confirm both gallery media modes use comparisons for these projects and no video
   controls, while `/work` still presents its original videos and general Notes.

Choose **“Looks good to me, keep going”** or **“Verify via automation.”**
