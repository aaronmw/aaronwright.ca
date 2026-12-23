# One-page release readiness

The [first run](../../qa/results/2026-12-22T17-50-03-223Z.md) was interrupted to measure the circular frame independently of the portrait's zoom. The [second run](../../qa/results/2026-12-22T17-50-45-307Z.md) is blocked. Its [samples](../../qa/results/2026-12-22T17-50-45-307Z.json) are diagnostic only. The browser suite had 18 failures. We stopped the run during the first slow phone journey after reproducing the issue independently on the same server. The overlapping diagnostic also rules this run out for timing comparisons.

## Slow connection

At 1280 × 720 with 4× CPU throttling, 150 ms latency and 1.6 Mbps down, each of the three attempts to open Informal Systems and each of the three attempts to inspect FreshBooks exceeded the 15,000 ms wait. Opening also timed out in the first portrait phone attempt. No completed samples, frame counts or medians exist for these failures. The October grid does not measure this journey, so no baseline delta or relative allowance applies.

The preceding cold-entry measurements on the laptop were 6675, 6635 and 6641 ms (180, 177 and 178 sampled frames, median 6641 ms). The portrait sample was 6643 ms over 175 frames. The desktop completed all three attempts of each task. This pattern warranted checking startup under throttling rather than changing tolerances.

The failed opening screenshot still shows the homepage. In a focused throttled reproduction, clicking at about 6.5 s left the URL unchanged and there was no viewer. In a second probe with the same settings the card had its React event bindings at 18.65 s. Activating then changed the URL and opened the viewer with usable details. These diagnostic times include the probe and concurrent work. They are evidence of event ordering, not a speed comparison.

[Playwright's hydration guidance](https://playwright.dev/docs/navigations#hydration) describes this lost click when server markup precedes event binding. High confidence in a real readiness issue. Keep project cards disabled and sections out of the tab order through the first client viewport measurement. Cold entry now includes that wait.

The old viewer predicate was async for reduced-motion poster decoding. [Playwright polling](https://playwright.dev/docs/api/class-page#page-wait-for-function) looks for a truthy result. The installed 1.64.1 implementation tests the predicate's immediate return value. A Promise qualified even when the viewer was absent, as observed in the probe. High confidence in a second measurement defect. Poll synchronously and decode the reduced-motion poster after that check. This also explains why a direct FreshBooks load could start the details timeout too early, with medium confidence until verified.

## Release decision

Keep this evidence blocked. Validate the fixes with a complete production run under the same four profiles, three repetitions, six tasks, timeouts and regression tolerances. Only a fully reviewed one-page run can establish the first matching baseline.

## History and category navigation

The [next run](../../qa/results/2026-12-22T18-00-45-771Z.md) fixed the comparison, video, canonical, menu and 404 checks. It stopped after the browser matrix with five navigation failures. The partial measurements ended with the managed stop. In all four browser profiles, moving the portfolio into individual pages made the original card disappear on Back after refresh. A Chromium reproduction confirmed the marked button was detached. Keep the shared layout across valid routes and suppress it for errors and redirects. Desktop WebKit also moved focus to Websites but remained above that category. Make each category fragment a snap target at the same position as its first project.

The [layout build](../../qa/results/2026-12-22T18-04-20-821Z.md) stopped at prerendering. The shared route guard needs the request URL to distinguish legacy queries. Await the request in the layout so the portfolio remains in the initial HTML on the already dynamic routes.

The [shared layout run](../../qa/results/2026-12-22T18-04-54-028Z.md) passed history and 404 checks in all four profiles. Desktop WebKit still focused Websites without moving the page after the menu closed. The anchor was 4050 px from the viewport top for 1.7 s in a 1440 × 900 reproduction. Reusing the existing focus navigation on the next frame put it at 501 px, centered between the 102 px header and the viewport bottom. Keep native fragment history and the CSS motion preference. The interrupted run remains blocked.

## First version 5 baseline

The [complete run](../../qa/results/2026-12-22T18-08-24-589Z.md) and [raw results](../../qa/results/2026-12-22T18-08-24-589Z.json) passed 522 unit tests and all 69 applicable browser cases. The three portrait-only cases were inapplicable on the landscape profiles. All 72 timed samples completed without errors. The project history, category jump, and both previously blocked tasks passed. The only initial block was comparison against the earlier grid contract.

Accept this as the first version 5 reference. The former grid, separate biography, and notes-toggle journeys do not measure the one-page experience with an inline biography and fullscreen inspection. The new readiness check also includes the wait until all nine projects respond. No timing budgets changed. The original report retains its initial status. The release check re-evaluates the candidate against the accepted reference and source fingerprint.

Cold-entry medians were 0.87 s on desktop, 18.85 s on the throttled laptop and 17.92–17.93 s on the throttled phones. The slow profiles recorded a median longest animation frame of about 3.5 s at entry. Opening a project took about 2.7 s once interactive. This identifies a slow-start concern to investigate separately. The baseline records the cost and does not certify acceptable speed on slow connections or predict CDN performance.
