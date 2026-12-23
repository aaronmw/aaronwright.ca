# Portfolio media loading, December 23

The [first production build](../../qa/results/2026-12-23T16-27-29-761Z.md) was stopped after functional failures, before measurement. A slide and its controls shared a React key and created duplicate video elements. Clicking a comparison before its cover arrived took the fade path. Removed the colliding key and used the first ready comparison in the frame transition. The updated [production run](../../qa/results/2026-12-23T16-30-17-991Z.md) passed all 69 applicable browser cases. Three cases were inapplicable to the viewport. [Baseline](../../qa/results/2026-12-22T18-08-24-589Z.md) and candidate used the same environment, tasks, timing boundaries, throttling and budgets.

## Performance triage

All times are milliseconds. The limit is the larger of the absolute and relative allowances. Frame counts and measurements are in repetition order. A zero long task or frame means none qualified for the observer.

| Profile, task and metric | Baseline | Limit | Median | Increase | Samples | Frames |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| desktop open-project frameGapP95Ms | 16.8 | 26.8 | 33.3 | +16.5 ms (+98.2%) | 33.3, 33.3, 33.4 | 43, 41, 42 |
| small-laptop-slow open-project durationMs | 2725.0 | 3542.5 | 5249.8 | +2524.8 ms (+92.7%) | 5249.8, 5304.2, 5224.6 | 288, 291, 288 |
| small-laptop-slow open-project maxLongTaskMs | 177.0 | 230.1 | 233.0 | +56.0 ms (+31.6%) | 234.0, 233.0, 186.0 | 288, 291, 288 |
| small-laptop-slow open-project maxLongFrameMs | 219.6 | 285.5 | 318.4 | +98.8 ms (+45.0%) | 320.6, 318.4, 256.9 | 288, 291, 288 |
| small-laptop-slow close-viewer frameGapP95Ms | 33.4 | 43.4 | 83.4 | +50.0 ms (+149.7%) | 83.4, 83.4, 33.4 | 38, 39, 40 |
| small-laptop-slow read-biography frameGapP95Ms | 33.3 | 43.3 | 50.0 | +16.7 ms (+50.2%) | 33.4, 50.1, 50.0 | 14, 11, 13 |
| phone-portrait-slow cold-entry frameGapP95Ms | 16.7 | 26.7 | 33.4 | +16.7 ms (+100.0%) | 33.4, 50.1, 33.3 | 100, 97, 97 |
| phone-portrait-slow open-project durationMs | 2715.0 | 3529.5 | 5727.9 | +3012.9 ms (+111.0%) | 5727.9, 5794.0, 5698.7 | 321, 315, 319 |
| phone-landscape-slow cold-entry frameGapP95Ms | 16.7 | 26.7 | 33.3 | +16.6 ms (+99.4%) | 33.3, 33.3, 16.8 | 99, 99, 100 |
| phone-landscape-slow open-project durationMs | 2705.8 | 3517.5 | 5700.4 | +2994.6 ms (+110.7%) | 5735.2, 5700.4, 5675.8 | 320, 314, 319 |
| phone-landscape-slow close-viewer frameGapP95Ms | 33.4 | 43.4 | 50.0 | +16.6 ms (+49.7%) | 50.1, 50.0, 33.4 | 41, 42, 44 |
| phone-landscape-slow read-biography maxLongFrameMs | 0.0 | 50.0 | 52.5 | +52.5 ms (from zero) | 62.9, 52.5, 0.0 | 18, 18, 17 |

Phone startup now samples 97–100 frame gaps per repetition compared with 843–850 before. The new cold-entry median durations are 4.47 s portrait and 4.37 s landscape, down from 17.92 and 17.93 s. The corresponding longest animation frames fell from about 3.5 s to 2.4 s. There were three to five gaps over 50 ms on the phones versus two to three before. Faster readiness makes the same few dropped frames count more toward p95, though extra drops can still be real. The avatar added a loading animation and a state update during startup. The [long animation frame API](https://developer.mozilla.org/en-US/docs/Web/API/PerformanceLongAnimationFrameTiming) observes rendering work separately from our animation frame callback intervals.

Close and biography tasks have particularly few frames. At 39 samples the second largest gap determines p95. At 40 it is the third largest, and below 20 the maximum is reported. On laptop close each rep had two gaps above 50 ms. Biography scrolling also starts loading the first nearby covers. The suite samples geometry and runs observers throughout, without a trace tying any one frame to a function. The sample count explains sensitivity but cannot establish that these misses are noise. Treat the frame misses as inconclusive with medium confidence. Trim avoidable initial and offscreen loading work and let React schedule nonurgent cover updates in the background alongside the poster correction.

### What changed

The initial HTML still includes all project copy, links and fixed-size card slots. It no longer directs the browser to fetch all eleven cover images. The phone and laptop now load the responsive portrait first and fetch the approaching covers separately. The comparison test that deliberately holds a decode uses the viewer's own image for a direct entry because the cover and full-size image now have different URLs. No task readiness criteria changed.

Immediate activation of a distant project is the worst case for this strategy. The measured open starts before the jump, includes the first playable video and details, and ends after geometry settles. The viewer import was moved to the vicinity of the projects. There may be no decoded cover, or even a selected URL, when the jump happens. In that case the viewer and opening transition use the original video poster and wait on its decode. The existing video preparation then runs after the animation.

A separate Chromium phone probe at 1.6 Mbps, 150 ms latency and 4× CPU slowdown recorded 38,385 bytes of viewer JS and a 245,616-byte original poster following a small optimized preview. The original poster took about 2.64 s in that trace. A diagnostic substitution of a 640px Next image reduced that poster to 11,476 bytes. This was a directional check during functional testing with a different pixel ratio and request interception. It cannot isolate the exact time attributable to the poster. Neither probe counted as a release sample.

[MDN's video reference](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/video#poster) describes the independent single-URL poster and the advisory preload attribute. [Next's getImageProps reference](https://nextjs.org/docs/app/api-reference/components/image#getimageprops) provides a way to supply an optimized URL outside an image component. [Chrome's variability notes](https://github.com/GoogleChrome/lighthouse/blob/main/docs/variability.md) describe contention and scheduling effects under throttling. [The Long Tasks specification](https://www.w3.org/TR/longtasks-1/) explains the 50 ms qualification threshold. These sources supply mechanisms and caveats, not new budgets.

### Disposition

High confidence in an application regression on the immediate jump. Repeated multi-second differences and a large extra transfer are unlikely to be observer noise. Medium confidence about individual frame and CPU costs. Mounting several nearby previews, importing the viewer and activating controls during the same interaction can increase work. Observer callbacks and scheduling can also affect short samples. Network duration does not itself measure main-thread execution.

Hold release. Warm the viewer code after hydration while retaining on-approach image loading, supply an optimized poster for activation before cover selection, and overlap preparation of the selected video with its opening motion. Run one new full production check against the unchanged baseline after those changes. Keep every report.

## Optimized poster and concurrent video preparation

The [next production run](../../qa/results/2026-12-23T16-38-35-439Z.md) completed all 72 samples on the same environment and configuration. Median cold entry was 0.75 s on desktop and 4.37–4.40 s under throttling. Immediate opening was 0.76 s on desktop and 2.14–2.23 s under throttling. All task duration budgets passed. A throttled phone check outside the timed suite confirmed a single 11,476-byte poster request. The previous original-size poster was absent.

| Profile, task and metric | Baseline | Limit | Median | Increase | Samples | Frames |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| small-laptop-slow cold-entry frameGapP95Ms | 16.7 | 26.7 | 33.3 | +16.6 ms (+99.4%) | 33.4, 33.3, 16.8 | 99, 102, 102 |
| phone-portrait-slow close-viewer frameGapP95Ms | 33.4 | 43.4 | 50.0 | +16.6 ms (+49.7%) | 50.0, 33.3, 50.0 | 40, 41, 41 |
| phone-portrait-slow read-biography maxLongFrameMs | 0.0 | 50.0 | 50.6 | +50.6 ms (from zero) | 50.6, 0.0, 53.0 | 14, 14, 13 |
| phone-landscape-slow cold-entry frameGapP95Ms | 16.7 | 26.7 | 33.3 | +16.6 ms (+99.4%) | 33.4, 16.8, 33.3 | 96, 100, 99 |
| phone-landscape-slow open-project frameGapP95Ms | 16.8 | 26.8 | 33.3 | +16.5 ms (+98.2%) | 33.3, 33.3, 33.3 | 109, 111, 106 |
| phone-landscape-slow close-viewer frameGapP95Ms | 33.4 | 43.4 | 50.0 | +16.6 ms (+49.7%) | 50.0, 50.0, 50.0 | 41, 41, 41 |

The same frame sampling caveat applies. The landscape open now finishes in 106–111 frame samples versus 314–321 before the poster correction and 148–149 in the baseline. The time spent opening was reduced by over half from the previous candidate. Both phone close medians are one missed refresh away from the reference. The biography's 50.6 ms long frame is close to the observer cutoff. Evidence for a unique cause of those small differences is weak. Cold-entry and landscape close p95 misses repeat across both optimized builds, while the other misses move across tasks. Treat them as unresolved, with medium confidence that the amount and timing of work near mount matter. No CPU profile isolates one function.

Code inspection found that the scroll theme discarded and rebuilt its nine sets of tweens on every refresh, including the initial setup, font readiness and initial resize notifications. [GSAP documents how refresh remeasures positions](https://gsap.com/docs/v3/Plugins/ScrollTrigger/refresh()/). Repeated unchanged geometry does not need new tweens. The gallery also rerenders for visibility and focus changes even when a preview's inputs are unchanged. The measurement observer and short sampling windows can amplify these costs. Retain the same measurements, avoid rebuilding identical timelines, and isolate preview updates.

### WebKit landscape navigation

68 applicable cases passed. In the 844 × 390 WebKit touch case, return from the project viewer, dismiss the projects menu and tap Websites. The URL and focus moved successfully, but the document stopped at scroll position 4000 from 3134. The trace still showed the spotlight between Radio App and Gift Exchanges, with Cycles.money outside the viewport eight seconds after activation. This resembles the [previous WebKit fragment failure](2026-12-22-one-page-readiness.md). The trace does not identify the exact interruption. A [document scrollend](https://developer.mozilla.org/en-US/docs/Web/API/Document/scrollend_event) check can finish an interrupted category jump when its anchor is still focused and off screen, without fighting manual scrolling or changing native history.

Keep the gate closed. After the navigation correction and bounded rendering work, run one full check against the same baseline. If frame misses persist, record the remaining issues separately and keep release blocked. Do not change budgets or repeat for a better sample.

## Validation after the rendering and navigation fixes

[Final production results](../../qa/results/2026-12-23T16-46-43-261Z.md) include 524 passing unit tests and 69 passing browser cases. Three cases do not apply to their viewport. All 72 timed samples completed in the matching environment with the original configuration and baseline. All 24 median task durations passed, including opening the project. The eight remaining phone misses are listed below.

| Profile, task and metric | Baseline | Limit | Median | Increase | Samples | Frames |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| phone-portrait-slow cold-entry frameGapP95Ms | 16.7 | 26.7 | 33.3 | +16.6 ms (+99.4%) | 33.3, 33.3, 16.8 | 100, 101, 100 |
| phone-portrait-slow open-project maxLongTaskMs | 167.0 | 217.1 | 234.0 | +67.0 ms (+40.1%) | 248.0, 234.0, 210.0 | 107, 105, 107 |
| phone-portrait-slow open-project maxLongFrameMs | 181.3 | 235.7 | 245.7 | +64.4 ms (+35.5%) | 256.2, 245.7, 222.0 | 107, 105, 107 |
| phone-portrait-slow open-project frameGapP95Ms | 16.8 | 26.8 | 33.2 | +16.4 ms (+97.6%) | 33.3, 33.2, 16.8 | 107, 105, 107 |
| phone-portrait-slow close-viewer frameGapP95Ms | 33.4 | 43.4 | 49.9 | +16.5 ms (+49.4%) | 83.4, 49.9, 33.4 | 38, 41, 43 |
| phone-landscape-slow cold-entry frameGapP95Ms | 16.7 | 26.7 | 33.4 | +16.7 ms (+100.0%) | 16.8, 33.4, 49.9 | 102, 96, 105 |
| phone-landscape-slow open-project maxLongTaskMs | 162.0 | 212.0 | 216.0 | +54.0 ms (+33.3%) | 195.0, 216.0, 508.0 | 111, 108, 98 |
| phone-landscape-slow close-viewer frameGapP95Ms | 33.4 | 43.4 | 66.7 | +33.3 ms (+99.7%) | 50.0, 66.7, 100.1 | 41, 39, 37 |

| Time to interactive and settled | Baseline | Final | Median video project open, baseline → final |
| --- | ---: | ---: | ---: |
| Desktop | 868 ms | 732 ms | 752 → 752 ms |
| Throttled laptop | 18,849 ms | 4,307 ms | 2,725 → 2,119 ms |
| Throttled phone, portrait | 17,921 ms | 4,507 ms | 2,715 → 2,271 ms |
| Throttled phone, landscape | 17,930 ms | 4,440 ms | 2,706 → 2,222 ms |

### What the timing evidence shows

Phone startup has 96–105 sampled gaps versus over 840 previously. Three or four were longer than 50 ms in each new repetition. This is more sensitive to the few frames spent applying styles, mounting the site and starting the gallery. The longest observed animation frame at phone startup fell by around one second, but the p95 interval still misses. Closing in landscape repeatedly exceeds the old frame gap limit. The third landscape repetition also has an unusually long 508 ms task on opening. The median across all three is 216 ms, 4 ms over the allowed limit. That outlier alone cannot explain the miss.

One separate diagnostic during browser verification used the landscape phone viewport, cold cache, 4× CPU slowdown, 150 ms latency and 1.6 Mbps download. See local evidence in `test-results/qa/2026-12-23T16-46-43-261Z/landscape-diagnostic.json`. The image finished around 0.48 s. A nested Font Awesome stylesheet finished around 2.41 s, first content painted at 2.57 s, and the largest JS file (230 KB transferred) finished around 3.81 s. The page was ready at 4.41 s. The icon kit supplies the class-based control icons. [Render-blocking CSS](https://web.dev/articles/critical-rendering-path/render-blocking-css) explains why the stylesheet chain may affect first paint. The 2.37 s animation frame does not show 2.37 s of uninterrupted script execution.

The opening diagnostic attributed 225 ms of synchronous layout and style work to a scroll handler in the ScrollTrigger bundle, and 60 ms to the document click event. Closing showed about 29 ms of layout in popstate and 68 ms in a scheduled callback. [Chrome's forced reflow documentation](https://developer.chrome.com/docs/performance/insights/forced-reflow) and [script timing attribution](https://developer.mozilla.org/en-US/docs/Web/API/PerformanceScriptTiming/forcedStyleAndLayoutDuration) explain these categories. Attribution identifies where layout was forced, not necessarily which change invalidated it. The trace ran separately from the acceptance samples. Observer overhead and machine contention remain possible contributors.

The gallery creates previously absent previews near the destination. The theme and sticky identity update inherited variables and read layout as scroll position changes. The viewer also switches the main region between interactive and inert and restores focus. The new layout cache avoids reconstructing identical tweens, but it cannot prevent every style recalculation or viewer handoff. Medium confidence that forced layout contributes to the mobile interaction misses, low confidence that one handler explains all of them. The desktop and laptop passed. The performance gate remains closed for the phone profiles. Preserve the evidence and thresholds. A separate targeted investigation should isolate layout invalidations around scrolling, history and focus restoration before further release scans.

### Visual and network checks

- The [local screenshot review](../../test-results/qa/2026-12-23T16-46-43-261Z/index.html) pairs held and ready images. On desktop the FreshBooks cover began loading while 340 px offscreen. Its rectangle stayed 466.25 × 540 CSS px. Five in-place thumbnail indicators were visible with requests held. Releasing them loaded 64–128px variants. Jumping to the last slide displayed the intended comparison.
- Fresh browser contexts at 1440 × 900 (1×), 390 × 844 and 844 × 390 (3×), 820 × 1180 and 1180 × 820 (2×) each fetched one optimized portrait at startup. Transfers ranged from 5,708 to 23,436 bytes. The original is 177,030 bytes. No project cover images were requested before scrolling in those checks. Desktop hover loaded the second pose.
- The avatar ring matched the logo stroke at all five screenshot sizes. Resume was the first of four biography links and opened an application/pdf document in a separate tab.
- At 844 × 390 in WebKit, deliberately interrupting the Websites jump still placed the first project at y=56.67 with a height of 333 px beneath the header. The full menu and history journey passed in all four browser profiles. These are browser simulations, not physical-device or Netlify measurements.

## Follow-up on the eight phone misses

The next check is one complete production run after changes to scroll interpolation, header sizing, caption reuse, icon stylesheet placement and the viewer handoff. Compare against the accepted December 22 baseline and use [the eight-miss run](../../qa/results/2026-12-23T16-46-43-261Z.md) for before/after context. Keep the original tasks, throttle, timings and budgets. Repeat the separate landscape attribution probe once during functional verification, outside the timed sample window. Retain the outcome even if it fails.

### Results of the first follow-up

[Report](../../qa/results/2026-12-23T17-02-50-207Z.md) and [raw samples](../../qa/results/2026-12-23T17-02-50-207Z.json). Matching environment and configuration. All 69 applicable browser cases and all task durations passed. The remaining three misses are all close-viewer. Units are milliseconds.

| Profile, task and metric | Baseline | Limit | Median | Increase | Samples | Frames |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| small-laptop-slow close-viewer frameGapP95Ms | 33.4 | 43.4 | 50.1 | +16.7 ms (+50.0%) | 50.1, 49.9, 66.7 | 38, 38, 38 |
| phone-portrait-slow close-viewer frameGapP95Ms | 33.4 | 43.4 | 50.1 | +16.7 ms (+50.0%) | 66.7, 50.0, 50.1 | 36, 37, 39 |
| phone-landscape-slow close-viewer frameGapP95Ms | 33.4 | 43.4 | 49.9 | +16.5 ms (+49.4%) | 49.9, 66.7, 33.3 | 39, 38, 40 |

The 95th percentile is the second-largest sample with 36–39 gaps, the third-largest with 40. Counts over 50 ms were 2/1/2 on the laptop, 2/1/2 in portrait and 1/2/1 in landscape. The portrait close duration fell from 884 to 767 ms and landscape from 852 to 772 ms. The shorter measurement contains fewer frames and gives the two handoff stalls more weight. This can make the percentile worse even as completion gets faster. No change to the timing boundaries or the accepted baseline is warranted.

The separate [landscape trace](../../test-results/qa/2026-12-23T17-02-50-207Z/landscape-diagnostic.json) saw first content at 680 ms while the nested icon stylesheet finished at 2619 ms. Previously first content was at 2572 ms. Moving the stylesheet allows the text to appear independently, with a possible delay before icon glyphs arrive. The [initial screen](../../test-results/qa/2026-12-23T17-02-50-207Z/landscape-cold-entry.png) and [returned screen](../../test-results/qa/2026-12-23T17-02-50-207Z/landscape-close-viewer.png) show the controls in place after settling. The earlier 225 ms forced layout in the scroll handler did not recur. There were still 71 ms of forced layout in the click event. The portrait and landscape opening main-thread medians dropped from 234 and 216 ms to 125 and 79 ms. The isolated diagnostic includes extra observers during browser verification. The release samples do not.

Close produced two long frames in that trace, 136 ms (56 ms of forced style/layout in the history handler) and 97 ms (64 ms in a scheduled callback). The former maps to ExperimentGallery.syncLocation and React committing the close. The latter coincides with removing the viewer and restoring the page. useMosaicViewerTransition measures after changing the page's return attributes and fitting the hidden source. ExperimentGallery also explicitly focuses and immediately blurs a pointer-opened card, which triggers gallery updates at a sensitive time. This probe cannot prove the exact cost of focus. Reusing the video snapshot removes copies but those two events persist.

[Chrome on forced layout](https://developer.chrome.com/docs/performance/insights/forced-reflow) explains why the order of style mutations and geometry queries matters. [MDN on focus](https://developer.mozilla.org/en-US/docs/Web/API/HTMLElement/focus) distinguishes preventing scroll from suppressing focus changes. [Chrome's variability notes](https://github.com/GoogleChrome/lighthouse/blob/main/docs/variability.md) support keeping all the runs and looking at aggregate results. These sources supply no alternate tolerances.

Medium confidence in a remaining application cost at the two ends of the animation, combined with high sensitivity to the short sample. The laptop previously passed and one landscape sample still passes. The release is blocked. Limit the next change to reducing handoff work for real interactions, preserving focus for keyboard users and all normal motion timings. Run one production check after that change, with one focused trace during functional verification. Keep all results.

### Viewer return and final measurements

[Release report](../../qa/results/2026-12-23T17-13-03-592Z.md) · [Raw samples](../../qa/results/2026-12-23T17-13-03-592Z.json) · [Previous phone misses](../../qa/results/2026-12-23T16-46-43-261Z.md). Same environment and contract. All 72 journeys completed, all 96 comparisons passed and the three throttled close medians returned to budget. TypeScript, 524 unit tests and 69 applicable browser tests passed. Three browser cases were inapplicable. Bootstrapper stopped the temporary QA server. The table uses the original eight-miss revision as “Before” and shows milliseconds.

| Profile, task and metric | Accepted baseline | Limit | Before | After | New samples | Frames | Gaps over 50 ms | Result |
| --- | ---: | ---: | ---: | ---: | --- | --- | --- | --- |
| phone-portrait-slow cold-entry durationMs | 17921.2 | 23297.6 | 4506.8 | 4407.2 | 4403, 4407.2, 4423.9 | 211, 213, 212 | 5, 3, 4 | pass |
| phone-portrait-slow cold-entry frameGapP95Ms | 16.7 | 26.7 | 33.3 | 16.8 | 16.8, 16.8, 16.8 | 211, 213, 212 | 5, 3, 4 | pass |
| phone-portrait-slow open-project durationMs | 2715 | 3529.5 | 2271.1 | 2039.7 | 2107.8, 2039.7, 2037.8 | 110, 109, 112 | 3, 2, 2 | pass |
| phone-portrait-slow open-project maxLongTaskMs | 167 | 217.1 | 234 | 88 | 156, 88, 84 | 110, 109, 112 | 3, 2, 2 | pass |
| phone-portrait-slow open-project maxLongFrameMs | 181.3 | 235.7 | 245.7 | 93.4 | 159.7, 93.4, 90.3 | 110, 109, 112 | 3, 2, 2 | pass |
| phone-portrait-slow open-project frameGapP95Ms | 16.8 | 26.8 | 33.2 | 16.8 | 16.8, 16.8, 16.8 | 110, 109, 112 | 3, 2, 2 | pass |
| phone-portrait-slow close-viewer durationMs | 820.9 | 1120.9 | 883.9 | 735.2 | 732.5, 751.8, 735.2 | 37, 39, 39 | 1, 1, 1 | pass |
| phone-portrait-slow close-viewer frameGapP95Ms | 33.4 | 43.4 | 49.9 | 33.4 | 33.4, 33.4, 33.4 | 37, 39, 39 | 1, 1, 1 | pass |
| phone-landscape-slow cold-entry durationMs | 17930.4 | 23309.5 | 4440.4 | 4374.9 | 4374.9, 4338.7, 4406.9 | 211, 209, 209 | 4, 4, 5 | pass |
| phone-landscape-slow cold-entry frameGapP95Ms | 16.7 | 26.7 | 33.4 | 16.8 | 16.8, 16.8, 16.8 | 211, 209, 209 | 4, 4, 5 | pass |
| phone-landscape-slow open-project durationMs | 2705.8 | 3517.5 | 2221.5 | 2089.6 | 2055.7, 2089.6, 2107.7 | 105, 111, 106 | 2, 3, 3 | pass |
| phone-landscape-slow open-project maxLongTaskMs | 162 | 212 | 216 | 161 | 161, 90, 161 | 105, 111, 106 | 2, 3, 3 | pass |
| phone-landscape-slow close-viewer durationMs | 820 | 1120 | 852.2 | 752.2 | 748.9, 752.2, 779 | 38, 37, 38 | 1, 1, 1 | pass |
| phone-landscape-slow close-viewer frameGapP95Ms | 33.4 | 43.4 | 66.7 | 33.3 | 33.3, 33.3, 50 | 38, 37, 38 | 1, 1, 1 | pass |

The throttled laptop's close p95 was 33.4 ms, under 43.4 ms. The page now prepares the fitted card behind the open viewer. The visible media and target rectangles are read together before playback changes. A stable gallery context avoids rendering the background again for slide changes or the start of a close. A pointer click leaves the card unfocused without issuing a focus and blur pair. Keyboard navigation and direct-link returns still restore focus. Timing, reduced motion, the original acceptance thresholds and the journey boundaries are unchanged in this follow-up.

The separate [landscape diagnostic](../../test-results/qa/2026-12-23T17-13-03-592Z/landscape-diagnostic.json) recorded first content at 744 ms and no page errors. On [open](../../test-results/qa/2026-12-23T17-13-03-592Z/landscape-open-project.png) and [return](../../test-results/qa/2026-12-23T17-13-03-592Z/landscape-close-viewer.png) the page remained at y=4769, the header at 57 px and Informal Systems at full scale. The [filtered Chrome trace](../../test-results/qa/2026-12-23T17-13-03-592Z/close-layout-trace.json) shows style reads in the lightbox's direction check, the transition clip calculation and the portal's own focus cleanup. The scheduled callback had 15 ms of forced layout compared with 64 ms in the earlier probe, although tracing itself adds overhead. The history callback still includes synchronous style updates. There was one gap over 50 ms in every measured phone close and one landscape repetition had a 50 ms p95. Passing the median is not a guarantee of smoothness on physical devices. The production gate passed for source `b60dded9ab6f` with no baseline replacement during this investigation.
