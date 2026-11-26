# Gallery pixel fade restored — decision audit

Restored the shared single-canvas, average-color-to-detail fade for both Gallery
comparisons after Aaron requested removal of the laggy 3D rotation. Removed the
tile elements, per-tile canvases, flip state, CSS rotation rules, and DOM snapshot
settlement registration. The viewer can again copy an active dissolve canvas.

## Decisions

- **Restore the previous effect rather than optimize the rejected rotation — high
  confidence.** This follows the explicit request and removes the temporary tile
  allocation/compositing path. Runtime performance improvement is not claimed
  without measurement.
- **Keep 450–650ms fades and the existing stagger — high confidence.** The latest
  speed adjustment remains applicable; the requested rollback targets rotation.
- **Retain the measured-grid averaging correction — high confidence.** It keeps
  fractional geometry aligned with raster dimensions and is independent of 3D.
- **Restore canvas snapshot composition — high confidence.** Active pixels can be
  copied directly again. The existing disabled-state cleanup and abortable
  midpoint-before-close preparation remain in place.

## Verification and remaining review

64 focused comparison, viewer-motion, and Notes tests passed. TypeScript,
production build, and `git diff --check` passed. React Doctor: **100/100**, no
findings. Source/test searches found no remaining flip implementation references.
Tests cover full-logo geometry, fractional edges, averages, reversal continuity,
resource cleanup, reduced motion, snapshots, and absence of per-pixel DOM creation.

Other Gallery and development-routing work remains intact. The build-generated
TypeScript imports were returned to their existing development paths. No browser,
server, publishing, or QA-baseline actions were taken. Visual acceptance and
runtime performance remain unverified; review slow dragging, reversals, endpoints,
and closing during the restored fade.

## Pride gate

Am I proud of this implementation? **Yes:** the requested rollback is isolated and
the earlier rendering and transition behavior is restored with focused coverage.
Would I confidently stand behind it in production? **Yes for the verified behavior;
visual and performance acceptance still require review.**

Verdict: **ready with noted risks**. Changes remain uncommitted.
