# One-pager experiment — implementation and decision audit

Implemented in the managed worktree
`/Users/aaronwright/.codex/worktrees/one-pager/aaronwright-dot-ca`, on
`codex/one-pager`. The worktree starts at Gallery's current HEAD and includes its
tracked and non-ignored untracked implementation changes. Dependencies were
installed independently with the frozen lockfile. Ignored caches, dependencies,
and secrets were not copied. The source Gallery checkout's status, staging, and
tracked diff were verified unchanged after implementation.

Routes: `/one-pager` and `/one-pager/[workSlug]`. The page has a centered inline
About introduction and nine projects in the requested three groups. Desktop rows
alternate continuously across group boundaries; narrow screens retain text-first
order. The page uses ordinary document scrolling. No viewport-height rows or
scroll snapping were added.

## Decisions

| Decision | Reason and alternative | Confidence |
| --- | --- | --- |
| Reuse Gallery cards, media adapter, viewer, comparison effects, project slides, and Notes | Optional caption, touch-axis, logo, route-preparation, and development-tool configuration preserve the existing defaults. A separate viewer/card implementation would create divergent behavior. The card-flattening preparation is now shared between the two page layouts. | High |
| Use CSS Grid and container units for row and card sizing | Each media column computes the same height from the 420px target, widest aspect ratio, and hover allowance. This couples loaded media and poster/loading geometry without a new measuring system. The desktop media/copy ratio is 2:1; text stays first in the DOM. | High |
| Keep the biography at 72ch and give the three action buttons their own row | This preserves readable paragraphs while leaving room for the established button/icon geometry. Buttons stack below 60rem; shrinking their treatment just to fit the biography would break consistency. | High |
| Observe visible cards and batch their viewport reads | IntersectionObserver narrows the candidates; scroll/resize checks share one animation frame. Unchanged selection and visibility sets produce no React update. Visibility changes still update eligibility for off-screen pausing and the optional Segments mode. Keyboard focus takes priority over hover, then viewport selection. | High |
| Position route-driven returns before creating the viewer session | Direct links and Forward openings center the exact source card before the viewer measures or locks document scrolling. Normal card opens do not scroll. Reversing an unfinished close preserves the current session and position. Focus restoration continues through the existing prevent-scroll helper. | Medium pending browser review |
| Reuse development editors with an independent namespace | Card settings, comparison drafts, and Notes positions use `portfolio.one-pager.*`. Preset and horizontal-gap controls are omitted. Gallery retains its existing storage keys and defaults; production imports no editors or saved overrides. | High |
| Keep existing authored Gallery content and Work canonicals | The adapter supplies comparison and supporting slides without mutating Work project objects. About is inline only. Both experiment routes are noindex and absent from the sitemap. | High |

No known example-only workaround was introduced. The main remaining risk is
browser behavior during document scrolling and viewer/history interruptions;
non-browser checks cannot establish the final visual result or native scroll
restoration behavior.

## Verification

- **203 tests passed across 15 suites:** One-pager grouping, semantic outline,
  text-first captions, deferred sources, fixed comparison previews, route
  isolation/canonicals, return-card positioning, viewport priority/batching and
  observer cleanup, and separate drafts; plus relevant Gallery, comparison,
  routing, video, Notes, and viewer-motion suites.
- `pnpm exec tsc --noEmit` passed.
- `pnpm exec next build` passed with both new routes present. The generated
  `next-env.d.ts` rewrite was restored to the inherited version.
- React Doctor, changed scope including untracked files: **100/100, no issues**.
  Its initial ref-ownership/compiler finding was corrected in the shared opening
  hook, along with smaller lookup and component-boundary findings.
- Built server/client JavaScript contains no development-editor labels, modules,
  or Gallery/One-pager override storage keys. The built sitemap contains neither
  experiment route.
- `git diff --check` passed. Original Gallery status/staging and tracked content
  still match the pre-fork snapshots.

## Browser review outstanding

1. Check logo/name/role/headline alignment, biography wrapping, and the three
   buttons at wide and narrow widths.
2. Check group order and alternating media/copy sides across group boundaries.
   Below 60rem, all captions should precede media.
3. Compare landscape and portrait cards: same base height, centered portraits,
   no hover clipping, visible captions unaffected by dimming. Check slow-loading
   posters against their final card geometry.
4. Scroll through the page in Stills mode. The visible card nearest the vertical
   center should own playback; focus and hover should temporarily take priority.
   Comparison cards should remain static 50/50 previews. Check Segments mode,
   hidden tabs, viewer pausing, and reduced motion.
5. Open projects from several scroll depths, use slides/comparisons/Notes, then
   close with Escape and the close control. The page should stay at its position
   and the current slide should crossfade back into the first-media card.
6. Load a late project route directly, then close. Its source card should be in
   view. Check Back/Forward, rapid close reversals, resize during preparation,
   and keyboard focus restoration without an extra scroll.
7. Verify One-pager edits persist independently of Gallery. Check live comparison
   copy, Notes corners, and their export controls.

No browser validation, server management, publishing, or release-baseline changes
were performed.

**Pride gate:** I am proud of the shared implementation and would stand behind its
structure and tested behavior in production. Visual fit, native touch scrolling,
and history/return interactions still require browser acceptance.

**Verdict: ready with noted risks.**

Handoff: **“Looks good to me, keep going”** or **“Verify via automation.”**

## Follow-up: shared content width and wider deck

The latest direction supersedes the original equal-height card sizing. About and
project rows now inherit one name-sized center column through CSS subgrid. The
card container exposes that computed width as `--one-pager-content-width`, which
supplies `--gallery-width`; card height follows the media aspect ratio. Loading
surfaces use the same slot geometry. The deck spans all three page columns so it
can wrap independently of the biography. Desktop captions still alternate sides;
narrow layouts retain text-first order.

Decision audit:

- **Shared CSS track instead of JavaScript measurement — high confidence.** The
  actual name supplies the intrinsic width across nested sections, adapting to
  font and viewport changes without separately measured values. CSS subgrid is
  within the project's Baseline support target. Only the name contributes to the
  center track's intrinsic width; copy and media cannot enlarge it.
- **Optional width sizing on the existing card — high confidence.** Gallery keeps
  its height-based default. One-pager opts into shared width and natural heights,
  including taller portrait cards. The now-inapplicable height control is hidden
  only in One-pager rather than leaving an ineffective control.
- **Deck spanning the page — high confidence.** This is the explicitly requested
  exception to the narrower content column. Its 5% foreground band and 36px
  vertical breathing room remain in place.

Verification: 34 focused One-pager, viewport, and Gallery tests passed;
TypeScript passed; React Doctor reports 100/100 with no issues. Browser review
remains outstanding for shared edges, portrait heights, deck wrapping, responsive
captions, loading geometry, and viewer return. No example-specific workaround or
new runtime measurement was introduced.

Pride gate: I am proud of the shared layout structure and would stand behind its
implementation in production after the outstanding rendered-layout review.
**Verdict: ready with noted risks.**
