# Gallery segmented divider — review and decision audit

**Superseded:** Aaron requested a return to the rigid divider. The segmented
bar, row lag, and pointer-row anchoring have been removed. This document records
the earlier experiment, not the current implementation.

Implemented in the existing Gallery worktree. Unrelated Gallery and configuration
edits remain untouched. No server management, publishing, or browser validation.

## Behavior

- Logo-height divider rows trail the grabbed row by 12ms per row, capped at
  180ms. The pointer's starting row leads; keyboard input leads from the centre.
- One clock drives divider positions, image clipping, badges, and averaged pixel
  activation. Fills affect only crossed areas, with the existing color treatment
  and fade durations. The middle handle stays attached to its row.
- Offset rows have 44px pointer targets and share the native range's capture and
  cancellation handling. Dragging the comparison cannot begin a carousel swipe.
- Hidden tabs, reduced motion, resize, and disabled effects settle immediately.
  Closing captures the visible staggered boundary before settling the live view.
  Shelf previews, loading geometry, and Work behavior remain unchanged.

## Verification

- 68 tests passed across six comparison, project-slide, viewer-rendering, and
  viewer-motion suites. Coverage includes off-centre and badge-row anchoring,
  reversals, partial cells, synchronized activation, hit targets/cancellation,
  exact fractional settling, reduced motion, and staggered snapshot clipping.
- TypeScript passed; React Doctor scored 100/100 with no diagnostics, including
  untracked components. `git diff --check` passed.
- Production build was not repeated for this interaction change. Browser visual
  and performance validation remains outstanding.

## Decisions

| Decision | Reason and alternative | Confidence |
| --- | --- | --- |
| Share the existing animation clock | Independent CSS transitions cannot feed the canvas exact row positions without per-frame computed-style reads. CSS still owns clipping and transforms; no per-frame React rendering or layout reads. | High |
| Anchor at pointer-down; centre for keyboard | Keeps the point stable during diagonal movement. Following vertical pointer movement throughout would change the leading row mid-drag. | High |
| Clip fills to crossed portions of each logo square | Prevents changing pixels ahead of the divider. Each cell retains its cached average and fade; painting the entire cell immediately would violate the revised reveal behavior. | High |
| Snapshot displayed row geometry once | Preserves the current image clips and bar shape during close, including a partial bottom row. Using the requested range value would capture a different, straight split. | High |

**Pride gate:** I am proud of the shared ownership and focused coverage and stand
behind the implementation. Runtime visual fit and performance still need manual
review, particularly fast reversals and closing during a large reveal.
**Verdict: ready with noted risks.**

Review both comparisons: drag near the top, centre, and bottom; reverse direction;
jump to endpoints; close during a reveal; check reduced motion and keyboard input.
Handoff: **“Looks good to me, keep going”** or **“Verify via automation.”**
