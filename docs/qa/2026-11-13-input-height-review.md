# Shared control size — decision audit

The Notes toggle, previous/next controls, viewer close/minimize/play buttons,
development gear, comparison badges, and comparison handle now use the shared
`--input-height`. It is 45px; the logo is also 45px, with five whole 9px strokes.
Slider thumb geometry, endpoint clamping, and the clipped pointer target use the
same height so the handle remains reachable at both ends.

- **45px instead of 44px — high confidence.** The gear's previous 2.75rem size was
  44px at the default root font size. A 45px surface gives the requested odd whole
  height and odd whole logo stroke; 43px would require fractional logo cells.
- **Canonical geometry rather than route-specific copies — high confidence.**
  The shared portfolio geometry supplies `input-height`, with logo/control aliases
  and stroke width derived from it. Equivalent controls share their existing
  components. Logo-based spacing, comparison pixels, and established larger CTA
  proportions scale with this geometry, including shared Work consumers.
  Existing distinct dense authoring fields and natural-aspect thumbnails retain
  their intended variants; thumbnail minimum targets follow the new control size.
- **CSS-only sizing and hit targets — high confidence.** No new measurement,
  interaction logic, or dependency was needed. Comparison badges now follow the
  control token independently of optional effect-pixel overrides.

Verification: 80 relevant comparison, Notes/motion, slides, and viewer-rendering
tests passed. TypeScript, the production build, and `git diff --check` passed.
React Doctor reports **100/100**, no issues. The build's generated `next-env.d.ts`
rewrite was restored; unrelated worktree edits were preserved.

Browser verification remains outstanding: compare all marked surface sizes,
slider endpoints, both comparison badges, logo rendering, and narrow-screen
spacing. Shared logo-dependent spacing is intentionally larger and needs visual
acceptance. No browser, persistent server, publishing, or release-baseline changes.

**Pride gate:** I am proud of the shared sizing implementation and would stand
behind its structure in production; rendered proportions still need review.
**Verdict: ready with noted risks.**
