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
Control bounds update on resize, cancelling any drag that used the old geometry.
Static previews and the default standalone comparison retain image-sized controls.

`disabled` blocks divider input. `effectEnabled={false}` settles pixel effects
without changing the controlled split; use it for inactive media. `onReady`
reports a ready or failed loading surface. Reduced motion always uses sharp
pixels. Pointer events outside the divider belong to the containing surface;
Escape is allowed to propagate.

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
The viewer extends the decorative line behind its chrome. On static cards,
`--comparison-divider-fade` sets how far the line fades past each image edge.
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
