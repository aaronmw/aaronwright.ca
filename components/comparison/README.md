# Image comparisons

`ImageComparison` owns framing, image readiness/retry, the accessible divider,
and the canvas pixel fade. It has no project, Notes, routing, or lightbox imports.

```tsx
const [value, setValue] = useState(50)
const surface = useRef<HTMLDivElement>(null)

<ImageComparison ref={surface} comparison={{ before, after }}
  interactive value={value} onChange={setValue} />
```

Each image supplies `src`, `alt`, `width`, and `height`. Omit `interactive` for a
static 50/50 preview. The frame fills its containing width without cropping;
the caller controls maximum viewer size through `className`.

`viewportControls` lets a centred expanded comparison's divider travel across
the viewport, with its handle kept inside the screen at either end. Extra room
beside the image permits travel below 0 or above 100. The range announces the
visible Before and After percentages.
In the viewer, releasing the divider within the middle quarter of the image
(37.5% through 62.5%) centres it. Elsewhere it settles one logo width beyond
the nearer image edge, just as when selecting a side.
Control bounds update on resize, cancelling any drag that used the old geometry.
Static previews and the default standalone comparison retain image-sized controls.

`disabled` blocks divider input. `effectEnabled={false}` settles pixel effects
without changing the controlled split; use it for inactive media. `onReady`
reports a ready or failed loading surface. Reduced motion always uses sharp
pixels. A primary mouse press anywhere on the comparison image eases the divider
to the cursor, then tracks it directly until release. Touch and pen drags start
on the divider. When the viewer supplies `onOpenImage`, clicking a fully revealed
image opens it fullscreen. Dragging it with the mouse picks up the divider
instead. The divider keeps its own grab band. Annotation controls keep their
own gestures and Escape propagates.

An optional `after.hover` adds a second image with the same dimensions. Its
`region` uses source pixels and its cursor target uses percentages. The viewer
preloads it independently and mounts the effect inside the existing fullscreen
button only once the whole After side is visible. The fullscreen viewer uses
the same overlay inside its zoom button and pauses the underlying demo.
`delaySeconds` runs once from reveal, while the hover image loads. The cursor
waits for both the delay and image decoding to finish before moving.
On touch, `replaySeconds` measures start to start, with enough time to finish
the current pass. Static thumbnails always use the idle image.

`captureComparisonSurface(surface.current)` returns the displayed image content
and divider, including the current canvas effect. Capture before disabling the
effect when preserving an interrupted frame. `ref` exposes the actual surface,
so snapshots never need a document-wide lookup.

Use `--comparison-pixel-size` to override the logo-sized squares. The default
uses existing portfolio tokens with standalone fallbacks (30px squares, 6px
divider, white surface, red controls). Most fades stay near 450–650ms, with a
sparse tail reaching 1300ms, plus stagger.

The interactive viewer applies the full `dividerAngle` at the image midpoint.
At −45° the redesign occupies more of the top. The configured angle and any
speed-dependent drag lean ease toward vertical as the centre of the divider
approaches either image edge. The divider stays vertical beyond the image.
The grab band and image masks follow the line while the dissolve tiles stay upright.

The Before image starts neutral
grayscale and regains colour as the divider moves right past the midpoint.
The range announces both Before/After percentages without visible badges.
The card and viewer share the Divider fade setting. It controls how far the
line fades past the top and bottom image edges via `--comparison-divider-fade`.
Pixel fills fade only within the area the divider has crossed.

Revealing After uses the enhanced average-colour pixel fade. Revealing Before
uses full-detail grayscale tiles that fade back to colour with the same timing.
The two effects retain separate progress on quick reversals and stay clipped
to their respective sides of the divider. A grayscale Before screenshot is
cached at display resolution and released on resize/unmount. Both effects use
the existing canvas and animation clock, so snapshots and reduced motion keep
their existing behavior.

The grayscale cache uses native [canvas saturation compositing](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/globalCompositeOperation),
which preserves image luminance while removing saturation; no per-frame image
filter or new DOM layer is needed. If cache preparation fails, the sharp
comparison remains usable.
