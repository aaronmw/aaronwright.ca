# Release QA tasks

This is the visitor-task contract for aaronwright.ca. Humans and agents use the
same outcomes. Executable journeys live in `scripts/qa/tasks.mjs`; fixed conditions
and regression tolerances live in `qa/config.json`. Keep task IDs aligned.

## Run and ship

1. Install locked dependencies and browsers if needed:
   `pnpm install --frozen-lockfile` and `pnpm exec playwright install chromium webkit`.
2. With process authorization, run `pnpm qa:run` through Bootstrapper's supported
   project-service workflow. It builds production, starts its own temporary
   loopback child server on an **OS-assigned available port**, runs checks, writes
   results, and stops that server. It does not reuse or stop unrelated servers or
   manage the ordinary dev server. The selected URL is logged and recorded in the
   report. Keep the checkout unchanged and avoid heavy work during measurement.
3. Review `qa/results/<timestamp>.md` and its JSON, including failed runs. Commit
   these small records alongside the tested changes. Screenshots and traces/logs
   stay in ignored `test-results/qa/<timestamp>/`. Complete the quick triage below
   before repeating a full scan or handing off a performance-blocked release.
4. After the first complete run of a new contract, review the measurements and
   explicitly establish the baseline with `pnpm qa:baseline qa/results/<timestamp>.json`.
   The run remains blocked until this is done; baseline incompatibility alone is
   not a functional failure. Never accept failing/incomplete evidence or replace
   a baseline merely to make a regression pass. Record the reason for replacement.
5. `pnpm qa:check` must pass before publishing, including direct Netlify publish
   commands. It re-evaluates the **latest** report against the accepted baseline
   and current source fingerprint; an older success cannot hide a newer failure.
   Source, media, tests, TASKS.md and configuration changes require a fresh run.
   Ordinary docs and report additions do not. Commit evidence before pushing.

There is no automatic commit, push, deployment, paid service, or LLM dependency.
Both preview and production Netlify builds use the gate. A passing receipt covers
the local production build; hosting and CDN behavior still need post-deploy
observation. Build-time environment changes require a new run with those values.

QA retains the October 1 port-zero fix: `next start --hostname 127.0.0.1 --port 0`
lets the OS bind an available port atomically, then the runner reads its reported
address. See [Node's port-zero behavior](https://nodejs.org/api/net.html#serverlistenport-host-backlog-callback).

## Current release suite

The one-page portfolio replaces the grid, standalone About viewer and fixed
appearance. Version 5 measures the inline biography and fullscreen inspection.
Project details stay in the viewer, so the old show/hide Notes task no longer
describes a visitor action. The timing includes the hero portrait on entry and
the usable details panel when opening a project. The FreshBooks reveal happens
before image inspection starts, so its animation cannot skew the zoom timing.

Use all six tasks, four profiles and three repetitions (72 samples). Keep the
existing budgets. The October grid reports and baseline are historical. Review
a complete one-page run before accepting a matching baseline.

The production runner uses these suites in Chromium desktop, WebKit desktop,
and WebKit iPhone portrait and landscape.

| Suite | What to check |
| --- | --- |
| `onePager.spec.ts` | Introduction, biography, contact links, category navigation, keyboard and caption activation, fullscreen project tree, display mode |
| `mosaicTransition.spec.ts` | One visible owner of the selected media during open, reverse and close, including reduced motion |
| `mosaicRoutes.spec.ts` | Direct URLs, history, focus, redirects, 404s, canonical metadata and sitemap |
| `mosaicRelease.spec.ts` | Published content, video, details sheet, comparisons, scrolling documents and fullscreen images |

The development-only checks for saved overrides, the panel and inline editors
run against a development build separately. Keep those controls out of production.

### Readiness and transition checks

- Cold entry includes the first client viewport measurement. Before then a
  server-rendered card cannot respond. Confirm the nine sections become tabbable
  and the buttons enabled. Poll viewer readiness synchronously before decoding a
  reduced-motion poster. See the [slow-load investigation](docs/qa/2026-12-22-one-page-readiness.md).
- Require exactly one absolute canonical URL per page. Parse the URL to compare
  the site root, which Next can serialize without the trailing slash.
- The FreshBooks reveal animates a live comparison with two loaded images and
  a divider. Video still transfers a canvas frame. Count both crossfading
  children of the single return overlay as one owner and verify each painted
  frame. Include the card's outer transform when waiting for stable focus
  geometry, which the one-page design animates on the parent.

## Routes and visitor behavior

- The canonical homepage at `/` includes the introduction, biography and nine
  projects. `/work` also serves it for existing bookmarks and cached root redirects.
- Each project has a canonical `/work/<slug>` page. Old layout URLs resolve to
  the same portfolio. About links lead to `/#about`. Valid legacy slide URLs
  resolve to their project. Unknown project and slide URLs return 404.
- Redirects retain unrelated query values, including repeated keys. Viewer
  navigation uses native history. Back, Forward, refresh, close and direct
  entry preserve the project URL and restore the triggering card when applicable.
- Every project uses the same “Close this Project” button label so the action
  is clear alongside controls for closing an image or minimizing details.
- Scroll past the hero to reveal the compact identity. The full hero always
  shows the role. Hide the compact role in mobile portrait (up to 42rem).
  In short landscape (up to 30rem high), let the category links take its place
  when pinned. Keep the usual link padding and show the name only when at least
  10rem remains for it beside the mark, category links and controls.
  Show copy alongside artwork and land below the bar to save vertical space.
- Show category names without counts at every width. Use the links to reach
  Product Redesigns, Apps & Tools and Websites, in that order. Open a project
  from its caption, surrounding space or artwork. Arrow Up and Down navigate
  sections. Enter or Space opens the focused project.
- In landscape, read the details on the left. In portrait, details start in a
  preview 40% of the viewport high. Drag down to leave only the accent handle
  above the filmstrip and give the artwork more room. Tug up from the bar to
  restore the preview. A pull past the preview's top edge opens the full panel.
  Arrow Up and Down move the focused handle one stop at a time.
  From the collapsed bar, tap the handle once to read the preview and again
  to open the full panel. Tapping the title or copy and scrolling the text
  leave the panel at its current height.
  From full height the X, handle, short downward tug or Escape restores the
  preview. A longer pull below the preview collapses to the bar.
- Open the fullscreen project tree with the bars button to the right of display
  mode on the homepage, in the sticky header and in project viewers, including
  expanded portrait details. Each category is a plain heading above its own
  project tree so the branches stop between groups. On the homepage no project
  starts selected. Choosing a project adds a viewer entry to history. Compact
  slide headings show the title and slide count as plain text. The tree
  follows the homepage categories and project order. All projects start
  collapsed so every project is easy to find. The current project is highlighted
  and focused. Expanding it reveals the current slide or note. The menu and
  project details trees use titles alone to identify slides. Only comparison
  rows have extra labels (Before and After).
  Escape returns focus to the menu button and preserves
  image zoom. Choosing a reading stop reveals the details again.
  Use the logo-sized plus and minus targets to browse branches without leaving
  the menu. Category jumps remain in the homepage navigation. Choosing a project
  label loads its first slide behind the menu. Keep the menu visible until
  the new viewer is ready, then slide it up without flashing the old project.
  Respect reduced motion on entry and exit. Comparison
  titles open on Before. A phase or annotation opens that exact reading stop.
  Choose a slide, comparison side or annotation in another project.
  The viewer opens that destination and replaces its history entry. One Back
  returns to the original page when the visitor started on the homepage.
- Use the filmstrip, arrows or details to change slides. The active slide and
  its notes stay in sync. Larger landscape views keep the inline tree.
  Portrait and phone landscape show one active note to leave room for reading.
  In portrait the reading buttons work in the preview. Phones
  keep them below a clipped excerpt and show the summary and Visit link on
  expansion. In wider portrait, swipe the right column to read the note and
  reach the buttons below it. Check that the fades follow the scroll position
  and the left column stays put. Pull up from the handle or left column to
  expand the drawer.
- On projects with multiple slides, the filmstrip sits below the artwork in
  landscape. In portrait it stays at the bottom of the screen below the
  bar, preview or expanded details. Tapping any thumbnail, including the current
  one, reduces full details to the preview and leaves a collapsed bar in place.
  Arrows keep the drawer size and follow each
  reading stop, including comparison sides and annotations. Hide unavailable
  arrows at the ends without shifting the thumbnails. Both arrows are unfilled
  and use the same contrasting project colour as inline links so they remain
  legible on the strip. Reserve the lighter tint for the full-height selection.
  Keep the toolbar clear of the artwork in landscape. On short
  screens the thumbnails scale down. Very tall pages like Loopio’s design system
  show a top crop with a faded bottom edge in the filmstrip. The full slide
  stays intact. On narrow screens scroll the thumbnails
  between the fixed arrows. Pinch to zoom and check that the bar disappears
  and leaves the image unobstructed. Zoom out to see the same slide selected.
- Move through Before, After and annotations with Previous and Next in the compact
  view. Only a slide change advances the counter. At the last note, keep Previous
  when there is an earlier stop and replace Next with Next Project. On the
  last project, the button reads Back to First Project. Both actions follow
  homepage order and keep the current panel size. Single-note projects show
  only the project navigation button.
- Open a still image or a fully revealed comparison side. Check the whole image
  fits, zoom at a chosen point, then return to the same control and divider
  position. Loopio's second slide is a long document. Scroll it vertically,
  open it fullscreen and return at the same reading position. Revisiting the
  slide from another slide starts at the top.
- Background videos pause behind the viewer. Reduced motion shows static
  previews and opens videos paused. With normal motion, Radio App starts
  with Modern Radio, muted and framed to the phone, and fades to black at
  the end. Check the ISED expansion inside the link. The original old-timey
  demo is slide two.
- FreshBooks opens with the invoice list comparison. The authored order puts
  the design system image second, before the invoice, client and expense examples.
  On slide three, fully revealing After demonstrates the invoice's editing controls.
  Hovering the invoice sheet also reveals them, including in fullscreen. Touch
  devices repeat the demo every five seconds or show the editing state with
  reduced motion.
- System follows the OS. Explicit Light and Dark choices persist across reloads
  and apply to both the page and its viewer. Return focus to the trigger
  without leaving a tooltip over the content. The gear and editable Markdown are
  development features. Production shows the published copy.

## Conditions

| Profile              | Viewport   | Input | CPU slowdown | Network                                      |
| -------------------- | ---------- | ----- | ------------ | -------------------------------------------- |
| desktop              | 1440 × 900 | mouse | 1×           | unthrottled                                  |
| small-laptop-slow    | 1280 × 720 | mouse | 4×           | 1.6 Mbps down / 0.75 Mbps up, 150 ms latency |
| phone-portrait-slow  | 390 × 844  | touch | 4×           | same slow network                            |
| phone-landscape-slow | 844 × 390  | touch | 4×           | same slow network                            |

Performance journeys run serially in Chromium, three repetitions per profile,
each in a fresh context with disabled browser cache, blocked service workers,
normal motion, and dark system appearance. Phone tasks activate controls with
actual touch input, including the video seek bar. Emulation does not cover a
physical phone's GPU, thermal state, browser chrome, or ergonomics.

## Required tasks

Run these tasks in order in each fresh context. The cross-browser checks above
exercise other paths without changing the timed sample set.

| ID | Visitor action | Required outcome |
| --- | --- | --- |
| cold-entry | Open `/` with an empty cache. | Fonts and portrait are ready, the hero name is in view and all nine project sections have usable controls. |
| open-project | Open Informal Systems from its media. | `/work/informal-systems` has a ready muted video and a usable sidebar or expandable preview. |
| video-controls | Pause, seek to the midpoint and resume. | The muted video pauses, reaches the requested position and resumes. |
| close-viewer | Close Informal Systems. | The viewer exits and the homepage is interactive again at `/`. |
| read-biography | Scroll to Email me in the inline biography. | Biography text, compact header and contact link are in view. The link targets Aaron's email address. |
| inspect-image | Start on `/work/freshbooks` with Before fully revealed. Open it fullscreen, zoom and return. | The whole image fits before zooming. Focus returns to the same comparison and the project URL stays put. |

Readiness uses frame samples of the actual controls, media and Notes. Each
task observes page, viewer and panel geometry for 200 ms. Video playback and
segmented crop changes do not prevent settlement. Cold entry uses frame-based
readiness to avoid including assertion retry intervals in its timing.
Functional assertions after the sample still block the receipt if they fail.

JavaScript exceptions, console errors, and same-origin HTTP errors fail a measured
journey. Failures retain profile, repetition, task, error and screenshot. If the
prior task leaves the wrong route, recovery loads the next starting route outside
the measurement window and waits for its appropriate homepage or viewer readiness.
Recovery never makes a failed run eligible for release or baseline acceptance.

`pnpm qa:run --tasks-only` runs the measured Chromium journeys without the cross-browser suite. It
always records a **blocked diagnostic** report and cannot establish a baseline or
authorize release. Follow it with a complete run before shipping.

`pnpm qa:run --reference /path/to/reference-checkout` retains the paired mode:
build and verify both checkouts, then alternate reference/candidate order for
each complete six-task journey. Both receive every profile and repetition, one
context at a time, and both fingerprints/build IDs are rechecked. They must use
the same task/configuration code and Playwright version. A grid release cannot
serve as a reference for the one-page journeys. This mode records evidence;
it neither accepts a baseline nor bypasses `qa:check`.

## Measurements and comparison

- **Task duration:** browser clock from task start through asserted completion,
  including loading and motion settling. Includes automation overhead; this is a
  repeatable journey diagnostic, not INP or a Core Web Vitals score.
- **Longest main-thread task:** largest Long Tasks API duration during the task.
- **Longest animation frame:** largest Long Animation Frames API duration.
- **p95 animation-frame gap:** requestAnimationFrame interval diagnostic. Raw
  records include sampled frame count and gaps over 50 ms. This cannot measure
  GPU-rendered frame rate or prove that animation looks smooth.

Compare the median of three repetitions per task/profile. A regression must exceed
both 30% and an absolute noise allowance: 300 ms for duration, 50 ms for longest
task/frame, and 10 ms for p95 frame gap. These are relative change-detection
tolerances, **not acceptable-user-experience targets**. A slow baseline can pass
relative comparison. Review initial results and tighten budgets when justified.

Missing metrics/repetitions fail closed. Comparisons require the same OS, CPU,
core count, Node and Chromium versions, task implementation and profile settings.
Changes require an explicitly reviewed matching baseline. Throttling is relative
to the host; use a physical phone for device-specific behavior.

## Agent-assisted performance-failure triage

Complete this before diagnosing a regression, repeating a full scan, or handing
off a blocked release. Start with existing evidence and keep investigation
proportional to the miss; do not turn a borderline result into an open-ended task.

1. **Put the number in context.** Record metric, profile, baseline, allowed limit,
   median, absolute/percentage differences, individual repetitions and relevant
   frame counts. Compare matching protocols/environments only. Different-source
   history is context, not a noise distribution. Zero long-task/frame values mean
   no qualifying event was observed, not no work. A percentile with few frames
   may effectively be a maximum.
2. **Inspect changed code and measurement.** Identify plausible work, scheduling,
   layout reads, loading or completion-boundary changes affecting the interaction.
   Consider observer overhead. No obvious diff does not prove noise; a plausible
   mechanism does not prove causation. Record evidence for and against each.
3. **Do focused primary-source research.** Consult browser/specification or tool
   documentation about variability, thresholds, throttling and the suspected
   mechanism. Usually one or two sources suffice. Explain relevance; do not
   import Lighthouse scores or field INP limits as this suite's pass/fail rule.
   Research does not provide a universal normal-fluctuation percentage.
4. **Classify and bound the next step.** State likely ordinary variation,
   suspected application regression, suspected measurement/environment effect,
   or inconclusive, with confidence and remaining uncertainty. If needed, choose
   one diagnostic or a predeclared set of matched runs with identical conditions.
   Alternate order where practical, retain every run, and never rerun until green.

Save the assessment in `docs/qa/` with report links. State what the evidence suggests,
plausible changed-code causes, primary sources and release disposition. A confirmed
measurement bug needs a documented correction and validation before establishing
its new baseline. This research step never waives the release gate or budgets.

Useful references: [Lighthouse variability](https://github.com/GoogleChrome/lighthouse/blob/main/docs/variability.md),
[Long Tasks specification](https://www.w3.org/TR/longtasks-1/), and
[Chrome content-visibility guidance](https://web.dev/articles/content-visibility).
Use the source appropriate to the finding rather than treating these as a checklist.

## Exploratory checks

Supplement the fixed suite with short windows and the layout boundaries at
42rem, 60rem and orientation changes. Check the sticky header, centered phone
captions, category links, switching projects with details open, scrolling long
notes and artwork, rapid close/reopen, reload, reduced motion and video replay.
Record viewport, input, observed behavior and reproduction in `docs/qa/` with
evidence. Add the smallest deterministic check for a repeatable defect. Keep
failures and document intentional contract changes and their reasons.

## Historical evidence

The sections below describe past releases only. Use the current suite above
for the one-page site. Previous reports remain evidence of their own contracts.

See [the main grid release record](docs/qa/2026-10-29-main-grid-release.md),
[October 1 video triage](docs/qa/2026-10-01-video-release-triage.md),
[October 2 release triage](docs/qa/2026-10-02-release-triage.md),
[October 28 staged-grid release](docs/qa/2026-10-28-grid-release.md), and
[October 29 paired calibration](docs/qa/2026-10-29-paired-calibration.md).
The October 2 one-release exception is not reused. The October 29 startup observer
fix is retained conceptually: functional readiness sampled on animation frames
avoids retry-backoff idle frames diluting startup p95. Version 1/2 timing samples
remain historical; they do not calibrate the one-page interaction contract.

### Grid cutover — October 29, 2026

The approved release replaces the carousel portfolio with the ten-project grid
at `/work`; `/` continues to redirect there. The old theme selector and carousel
are retired. The grid retains its dark appearance, current media, biography,
Notes typography and motion, shared presentation components, and development-only
editors. There is no database connection in this portfolio.

This is an intentional **version 3 task-contract change**. The former menu,
horizontal/vertical carousel, enlarged-image and appearance journeys do not
represent the shipped interface. Their browser suites and published-portfolio
isolation comparison are retired. Historical receipts remain evidence of their
original contracts; they cannot serve as the grid's performance baseline.

Establish a fresh baseline only after the complete grid browser suite, unit
checks and all 72 performance samples pass and their measurements are reviewed.
The existing `qa/baseline.json` stays untouched until that explicit acceptance.
All four profiles, three repetitions, measured metrics and 30%/absolute relative
budgets below remain unchanged. A new interface is the reason for the new task
fingerprint; it is not an exception for a failed or incomplete run.

The production browser matrix runs `mosaic.spec.ts`, `mosaicTransition.spec.ts`,
`mosaicRoutes.spec.ts`, and `mosaicRelease.spec.ts` in Chromium desktop, WebKit
desktop, and WebKit iPhone portrait/landscape. These cover packing and focus,
single-owner image/video transitions, native history and direct links, redirects,
metadata, Notes choreography and reversals, playback, About, and absence of editor
controls. Pointer-hover assertions run only where the device supports hover;
keyboard and touch-capable interactions retain coverage on every profile.
Development adjustment/video-editor tests remain available via
`pnpm test:e2e` against a development build, outside the production gate.
The removed `/copy-editor`, `/case-study-intake`, and `/case-study-brochures`
routes return 404 in development and production.

### Fixed light appearance and authoring-page removal — October 30, 2026

The portfolio always uses light appearance without a selector or saved theme
preference. Surfaces are pure white across the grid, viewer, Notes, About, loading
indicators, and inline development tools. Media, authored video fades, and
white-on-red controls retain their colors. Native controls, browser theme color,
and the favicon remain light regardless of System appearance or live OS changes.
This supersedes the grid cutover's fixed-dark contract and the unshipped System
appearance proposal, following Aaron's explicit fixed-light release instruction.

Appearance cases in the existing release suite cover both OS modes, a conflicting
legacy dark preference, live changes with Notes open, paused playback continuity,
focus restoration, the fixed favicon, and About. Development cases cover the
inline tools and removed routes. The three standalone authoring pages and their
exclusive UI are removed; the Markdown export script and copy data remain.

Layout and loading geometry are unchanged and share the same surface tokens.
Performance profiles retain dark OS emulation for comparable conditions; the site
now renders light under those conditions. The existing performance baseline and
budgets remain unchanged. Gift Exchanges now uses its authored 1.16–8.89 second
excerpt with black fades; its export assertion verifies that range instead of
the former full-length contract. Fresh release QA is required before publishing; record
its outcome and any remaining visual acceptance in the release evidence.

### Grid cold-load investigation for the replacement

The initial grid measurements exposed a meaningful existing slow-network cost:
about 24 seconds for all ten animated cells to become usable with cache disabled,
1.6 Mbps bandwidth and 4× CPU throttling. A single bounded network diagnostic
recorded first usable cell at 15.1s and all cells at 23.7s; the HTML response began
at 8.7ms and finished at 229ms. Large existing posters and concurrent video frame
loads dominate transfer (Gift Exchanges poster alone delivered about 638 KB).
The media assets, grid entrance policy and video readiness controllers are
unchanged by the route replacement. This is a limitation of the current grid
experience, not evidence of a newly introduced routing regression. Desktop cold
entry was about 4.6s. Media optimization is deferred to preserve this release's
existing content/interaction baseline; do not conceal these cold-load values.

[Chrome's network reference](https://developer.chrome.com/docs/devtools/network/reference#throttling)
describes throttling and cache-disabled first-visit measurement, while the
[video loading reference](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/video#preload)
explains that preload is a hint and playback requires downloading media. The
source keeps normal-motion cells hidden until a decoded frame is ready, and uses
posters for reduced motion/autoplay fallback. The diagnostic and release results
are recorded in [the release evidence](docs/qa/2026-10-29-main-grid-release.md).
This investigation does not change profiles, budgets, readiness criteria or assets.

### Hosted redirect boundary

The first replacement draft exposed Netlify's automatic query propagation when a
server redirect has no destination query. It reattached obsolete viewer keys and
could loop on the canonical project URL. A scoped edge response adapter now cleans
only those keys after Next validates and resolves the redirect. It does not
resolve projects, alter 404s, add dummy parameters, or wrap ordinary grid requests.
The hosted draft must verify both parameter-only links and links with repeated
unrelated values; local Next alone cannot reproduce this CDN behavior. See
[Netlify's response modification API](https://docs.netlify.com/build/edge-functions/api/#modify-a-response).

### Non-looping video prerequisite correction

Aaron's concurrent expanded-video change intentionally stops playback at the end.
Run `2026-10-30T00-53-20-194Z` passed all 80 browser cases, then timed out twice
waiting for the video to still be playing after the Notes journey. The recorded
screenshots show the final frame, full scrubber and Play control. This is a stale
journey prerequisite, not a measured slowdown: the old loop kept the clip playing,
whereas `loop: false` allows the short clip to finish during Notes. The run was
stopped and retained as ineligible evidence.

[MDN's ended-event reference](https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/ended_event)
confirms that reaching the end stops playback and that looping suppresses this
event. Preparation now restarts only an ended video, before measurement; pause,
seek, resume, readiness assertions, profiles, repetitions and budgets stay intact.
Click feedback and silent stopping are checked independently on the hosted draft.
This helper change invalidates the protocol fingerprint. Review the next complete
receipt against the preceding grid medians for context before accepting the
corrected prerequisite baseline; never waive a functional failure or change a budget.

### Bounded close-animation frame-gap triage

Receipt `2026-10-30T01-13-32-962Z` has 236 unit passes, 80 browser passes and all
72 journeys with no errors. One of 96 comparisons fails: laptop close-viewer p95
is 49.9ms versus 33.3ms baseline, a 16.6ms/49.8% difference and 6.6ms over its
43.3ms limit. Repetitions are 33.3/50.0/49.9ms with 36/36/37 frames, versus
33.4/33.3/33.3ms with 36/34/36 frames. Each repetition in both runs has exactly
one gap over 50ms. Close-duration medians are 715.8 versus 700.2ms (+15.6ms/2.2%);
longest-task medians are 51 versus 50ms, and longest-frame medians 83 versus72.2ms.
All other budgets pass.

The only application/config changes since the accepted run are the edge import's
explicit `.ts` extension and its no-emit TypeScript permission. All 24 shared
browser JS/CSS chunks are byte-identical between the preceding Netlify package
and current QA build; only three manifest paths carry different build IDs.
The current 36-frame nearest-rank p95 is the second-worst interval, making it
sensitive to one refresh interval. [MDN's rAF reference](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame)
explains refresh-coupled sampling; [Chrome's variability guidance](https://github.com/GoogleChrome/lighthouse/blob/main/docs/variability.md)
describes browser nondeterminism even without code changes. Neither waives budgets.

Classification: likely ordinary scheduling/sample variation, medium-high
confidence; no evidence of an added browser workload. One predeclared confirmation
run will use the unchanged app, profiles, measurements and accepted baseline.
Retain both results. Do not repeatedly scan, replace the baseline or relax the
budget to get green. A repeated failure remains blocked for an explicit decision.

### Fixed-light release performance triage — October 30

The complete fixed-light receipt `2026-10-31T02-56-22-307Z` passes 249 unit tests,
80 browser cases and all 72 journeys, but fails desktop open-project longest-frame
and laptop close-viewer p95 budgets. The [release record](docs/qa/2026-10-30-light-release.md)
contains exact samples, baseline/limit comparisons, changed-code hypotheses and
primary-source research. Classification is inconclusive: reporting thresholds
and short-sample scheduling are plausible, as is changed grid playback/paint work.
One unchanged full confirmation run is predeclared. A repeated failure blocks
release; no baseline or budget change is authorized by this triage.
