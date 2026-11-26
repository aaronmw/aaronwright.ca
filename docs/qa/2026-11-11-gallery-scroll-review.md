# Gallery scrolling review — November 11, 2026

The carousel now keeps native snapping suspended until its smooth settle reaches
the requested card. Previously it restored snapping before reading the destination
and starting the animation. That ordering could explain the reported instant jump:
changing snap properties can trigger browser re-snapping, with animation physics
left to the browser ([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/scroll-snap-type)).
This diagnosis is based on the code and platform behavior; it has not been reproduced
in a browser during this task.

Vertical wheel movement now uses the same native smooth-scroll path, accumulating
wheel deltas independently of the animation's current position. Its final snap uses
the requested destination. Buttons, keyboard navigation, and visible geometry
recentering use smooth scrolling too. Recentering preserves an in-flight card target.
Mouse dragging remains immediate, native touch/horizontal scrolling retains browser
ownership, and reduced motion uses instant movement. Hidden alignment behind the
viewer stays immediate so its transition can measure a stable return destination.

## Verification

- 25 tests passed across gallery carousel, route/drag behavior, and opening preparation.
- Added coverage for snapping remaining disabled during an unfinished settle, wheel
  accumulation during animation, visible recentering, and reduced/hidden movement.
- Existing capture cancellation, click suppression, native input, and cleanup checks pass.
- TypeScript and `git diff --check` passed. React Doctor: 100/100, no issues.
- No browser verification, production rebuild, persistent-process management, or release
  actions were performed. Existing worktree edits and development routing were preserved.

## Decision audit

| Decision | Rationale and alternative | Confidence |
| --- | --- | --- |
| Retain native smooth scrolling and snapping | Avoids adding a custom animation clock. CSS smooth behavior is the default; the controller explicitly keeps direct dragging and reduced motion immediate. | High |
| Restore snapping on arrival at the requested position | The existing scroll observer can detect arrival within one CSS pixel. A fixed timer could restore snapping before a slower animation completes. | High |
| Accumulate wheel destinations separately from painted scroll position | Prevents repeated inputs losing distance while an earlier movement is unfinished. Native touch/horizontal input clears the programmatic target and retains browser control. | High |
| Preserve immediate hidden viewer alignment | A moving source behind the viewer would make the opening/return geometry unstable. All visible navigation uses the smooth path. | High |

**Am I proud of this implementation?** Yes: it fixes the sequencing conflict at the
shared scroll owner and covers the deferred-animation case that the earlier synchronous
scroll mock did not represent.

**Would I confidently stand behind it in production?** The state and cleanup checks
pass; actual smooth-scroll timing and interruption behavior still need browser review.
Native duration/easing varies by browser. No custom duration or physics is introduced.

**Verdict: ready with noted risks.** Review drag releases between differently sized
cards, repeated wheel bursts, interrupting a settle with a new drag/touch gesture,
buttons and keyboard navigation, resize/preset adjustments, and reduced motion.
Choose **“Looks good to me, keep going”** or **“Verify via automation.”**
