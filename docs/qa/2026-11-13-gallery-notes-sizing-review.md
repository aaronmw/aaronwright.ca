# Gallery Notes spacing and resizing — decision audit

The crossfade wrappers prevented the shared Markdown first/last-child margin
reset from reaching the actual paragraphs. The last paragraph's line-height
margin therefore stacked with the panel's logo-sized content margin. The shared
Notes crossfade component now trims only those outer Markdown margins, retaining
spacing between paragraphs.

Outgoing copy is now positioned outside normal flow, so incoming copy determines
the target height immediately. Gallery's existing motion controller animates the
panel's measured height over 240ms with ease-in, without scaling text or replaying
its entrance. All Gallery Notes remain borderless following the preceding change.

- **Shared spacing correction — high confidence.** Fixes the wrapper that caused
  the extra margin, rather than halving the intended panel spacing for one project.
- **Measured height tween — high confidence.** Retains the existing controller and
  GSAP dependency. CSS `interpolate-size` cannot animate between two intrinsic
  sizes and is not Baseline, so it would not cover these automatic copy changes.
  [MDN reference](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/interpolate-size).
- **Retarget and exit ownership — high confidence.** A rapid copy change starts
  from the current rendered height. Collapse freezes that height for the existing
  SVG exit; reversing resumes toward the natural copy height. Reduced motion,
  viewport resizing, and unmount cancel the size tween. Height reads happen at
  retarget/completion boundaries; the observer ignores the tween's own intermediate
  panel sizes. A stable scrollbar gutter prevents temporary overflow from changing
  text wrapping in browsers with non-overlay scrollbars.

Verification: 46 Notes/motion/viewer rendering tests passed, including new resize,
retarget, reverse, cancellation, reduced-motion, and Work-default cases.
TypeScript and `git diff --check` passed. React Doctor: **100/100**, no issues.
Unrelated worktree edits were preserved. No server or browser was used.

Browser review remains outstanding for the corrected button gap, all four corner
anchors, long-copy scrolling, rapid comparison reversals, and closing while the
panel resizes. The non-browser fixtures verify controller logic, not live layout
or visual quality.

**Pride gate:** I am proud of the focused implementation and would stand behind
its logic in production; visual acceptance still needs the requested review.
**Verdict: ready with noted risks.**
