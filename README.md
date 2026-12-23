# aaronwright.ca

Aaron’s portfolio, built with Next.js and deployed on Netlify.

## Development

Before running `pnpm install --frozen-lockfile`, place the private build of
`@aaronmw/dev-panel` at `.local-packages/7db996ce3152/aaronmw-dev-panel-0.10.0.tgz`.
The lockfile pins the archive's contents. Supply the same archive to CI.
To pack it locally from the matching dev-panel checkout with its dependencies installed,
run these commands from the portfolio root:

```sh
destination="$PWD/.local-packages/7db996ce3152"
mkdir -p "$destination"
(cd "${DEV_PANEL_PATH:-$HOME/Projects/dev-panel}" && npm pack --pack-destination "$destination")
```

Run `pnpm dev`, then open
[aaronwright-dot-ca.localhost](https://aaronwright-dot-ca.localhost). The local
router proxies to `127.0.0.1:3031`. `pnpm dev:lan` exposes that same port on a
trusted local network. Ordinary test commands do not start either server.

Local development uses `~/Projects/dev-panel/dist` when available. Set
`DEV_PANEL_PATH` to use a different checkout. Run `npm run build` there after
editing the package. CI and machines without a built checkout resolve the
installed package.

### Development tools

The portfolio renders the gear with `getPanelLauncherProps` and positions its
native popover. The gear stays out of the editable action catalogue. The package
ships its compiled Tailwind styles with its JavaScript and shares them across
the panel, footer and Tune shadow roots. The site imports only the public
`pan-zoom.css` image rule. The avatar applies it to the layer that holds
both portraits, so the hover swap preserves the crop.

`DevPanel.module.css` sets the red `--dp-accent` and the tracer colours. The
hover outline is 1px, the editing outline is 2px and both sit 2px outside the
target. Override `--dp-hover-tracer-color`, `--dp-hover-tracer-width` and
`--dp-hover-tracer-offset` or their `--dp-edit-tracer-*` equivalents on a
section or target. Negative offsets draw inside the target. For mixed or
photographic backgrounds, `--dp-tune-scheme: light` or `dark` selects a fixed
button and handle colour scheme. The default `auto` follows the target's
colour scheme and uses the opposite treatment.

Use the custom field mount context to focus the owning filter or create a
preview slot. React portals render the editor controls inside the isolated
root. `ProjectPanelEditors.shadow.css` contains the portfolio-specific rules
for those controls. The live card, its accessible description and the drawing
surface on a slide stay in the document so they use the site's real styles.

### Styling and design controls

The site owns its production defaults. `lib/portfolioTokens.ts` exposes sizing and
motion values on the document root, alongside the palette, so the viewer and
portals inherit the same values. Keep derived values linked. For example, a logo
is five strokes wide and `gap-y-logo-half` follows half its size.

Use complete Tailwind classes in shared React components. Register named scales
in `styles/globals.css` with `@theme inline` and extend the corresponding merge
groups in `lib/cn.ts`. Use `cn()` for conditional or overridable classes. Prettier
sorts the utilities. Keep coordinated selectors, media geometry and animation
choreography in their existing CSS Modules. Reuse the components in
`PortfolioText` and `PortfolioList` for authored and Markdown content.

In development, open **Design** to adjust shared sizes, spacing, typography,
colours and motion. Each project retains its own palette. Existing **Tune** and
media settings keep their own scopes. Reset restores the original value.
**Copy changes** includes base Design edits under `design`, keyed by CSS
property with units preserved. Drafts stay in the current browser.

**Reset** in the main panel asks for confirmation, then restores the portfolio
defaults for this address in this browser. It clears edits across projects and
layouts, including copy, media, ordering, design and Tune changes. The display
mode, viewed projects and archived copy are preserved.

The main panel and Tune popups share three choices in
`components/one-pager/responsivePreview.ts`. **Portrait** and **Landscape**
apply at any width. **Portrait mobile** takes precedence in portrait up to
42rem, only for the properties you edit there.

Resize the window, then use **+** to add or focus the row for the current
layout. Use the adjacent arrow to choose a different layout. For example,
in a narrow portrait window, **+** beside **Minimum height** in **Intro headline**
opens **Portrait mobile**. Removing that override restores the current
Portrait value if set, or the latest base value. The hero and biography
section have independent height controls.

Use **+** beside **Diameter** in the avatar’s **Tune** popup or **Design → Avatar**
for the same breakpoint choices. The base diameter is 20vmin. **Copy changes**
exports the base under `design` and overrides under `responsive`, both with
the property `--avatar-diameter`. Zoom and pan stay under `tuning` and apply
to every layout.

**Copy changes** includes edits for all three layouts under `responsive`, even
when inactive. Drafts for retired choices stay in browser storage and are
excluded from previews and exports. To apply the exported edits to the
site, use the exported media conditions with the corresponding authored
styles or settings. Previewing an override leaves production defaults intact.

Register editable inputs in `components/one-pager/designControls.ts`. The panel
owns previews, storage and reset. Use `motionMs` when an animation starts and
`useMotionMs` for React values that follow live edits. Keep scroll distances and
video positions separate from effect durations.

### Editing copy and page elements

In development, double-click editable copy or focus it and press ⌘E. Blurring
the field previews the edit with the portfolio's Markdown styles. Escape
restores its value from the start of the edit. **Copy changes** includes text
that differs from its authored source.

For buttons, **F2**, **Edit label** and the Label field in **Page elements**
or **Tune** edit the same source. A shared Visit label can contain `{project}`.
For example, `Explore {project}` displays “Explore Loopio” on Loopio. Use
**+** to give a group or one button its own wording or icon property. Use
**×** to restore inheritance for just that property.

The filmstrip arrow, the next note and Next Project share the Next Slide role.
Their starting labels and icons match their different placements. The final
“Back to First Project” wording always follows the last project in the list.
Icon edits stay with the button. **Copy changes** includes button properties
once under `tuning`. Slide and annotation titles remain part of the project copy.

Drag the hero’s height handle, or use its **Tune** popup to adjust the height in
1vh steps from 0 to 100vh. In the same popup, **Portrait mask** controls the fade on the
photo. Choose a linear direction or a radial origin, then adjust the stops.
The Projects heading and project titles use the existing
project, section, and display font sizes. Each project title shares its draft
between the homepage and the expanded viewer. Choose **All project headings**
to change the shared size. The main panel’s **Copy changes** exports edits from
every **Tune** popup alongside your text, card, and media edits, even after you
close the popup.

Open **Tune** and choose **Apply to** once for both alignment and line wrapping.
It starts with the selected piece. Slide notes, comparison notes, and annotation
text also offer **All sidebar section copy** and **All body copy**. Other pieces
offer their named text style. Each property keeps its individual edits until you
use **Apply to all** for that property. Formatting a Markdown field affects the
whole piece and leaves the raw Markdown in the copy editor intact.

### Editing slide media

Hover over a project title and choose **Tune** to edit project colours, media
overlay icons, annotations, and card video settings for video covers. On the
homepage, the project section’s **Tune** button opens the same project settings.

For projects with multiple slides, choose **Page elements → Element → FreshBooks slides**
(or the corresponding project) in the gear panel, or open **Slide order** in the
project’s **Tune** popup. Dropping a slide or using a move button applies the order
immediately. The first slide becomes the homepage cover and opens first on the next visit.

The project’s **Annotations** group lists its saved notes. Choose a note to open
its slide, reveal its comparison side or video time, and open its Tune panel.
To add a note, open **Tune** on the slide or comparison-side heading in the viewer
and choose **Add annotation**. Video notes can have a start and end time.
**Card video** appears on a video cover and
edits the sequence used by its project card. The expanded slide plays the full
recording.

Saved edits are local to the browser. Use **Copy changes** to export them.
For publication, merge `slideOrder` into the matching project and `segments` and
`annotations` into the matching slides in `components/one-pager/publishedMedia.ts`.
An empty list clears the corresponding published segments or annotation side.

## Portfolio video compression

Keep an original recording outside `public/` and encode to a separate temporary
file before replacing the shipped asset. Install FFmpeg, including `ffprobe`,
and inspect the source first:

```sh
ffprobe -v error \
  -show_entries stream=codec_name,width,height,pix_fmt,avg_frame_rate \
  -show_entries format=duration,size -of json /path/to/original.mp4
```

Use H.264 MP4 at 30 fps with CRF 24, the `slow` preset, and `yuv420p` pixel format.
This keeps screen recordings reasonably small while retaining readable text and
broad browser compatibility. Remove audio for these muted portfolio loops.
`+faststart` places playback metadata at the front of the file so playback can
begin before the download finishes.

For Informal Systems, encode from the corrected iMovie export
(`Informal Systems Walkthrough - Edited White Background.mp4`). This
1920 × 1080 export has white padding around all four edges. Crop 188 px from
each side and 8 px from the top and bottom, producing 1544 × 1064 without
scaling the content. These bounds sit just inside the padding's antialiased
edges so the footage meets the portfolio frame without a white inset:

```sh
ffmpeg -hide_banner -i /path/to/original.mp4 \
  -an -vf 'crop=1544:1064:188:8,fps=30' \
  -c:v libx264 -preset slow -crf 24 -pix_fmt yuv420p \
  -movflags +faststart /path/to/optimized.mp4
```

The recording's unwanted edge pixels and rounded window corners were removed
or filled with white before importing it into iMovie, and the source was padded
to 16:9 with white. Keep that order: iMovie's Cross Blur transitions spread any
black borders into the picture, so cropping the final export cannot fully remove
them. When preparing a replacement source for an existing edit, preserve its
duration, frame rate, and frame count so the cuts remain aligned.

The crop is specific to this recording. For a replacement with different framing,
inspect representative frames and adjust or remove `crop`, keeping `fps=30`.
Always encode from the original, rather than recompressing an already optimized
asset. Lower CRF values preserve more detail at a larger file size; review small
text and moving sections before increasing CRF to save more space.

Validate the output before copying it into `public/portfolio/<project>/`:

```sh
# Confirm dimensions, frame rate, duration, codec, and file size.
ffprobe -v error \
  -show_entries stream=codec_name,width,height,pix_fmt,avg_frame_rate \
  -show_entries format=duration,size -of json /path/to/optimized.mp4

# Decode the entire video; successful output is silent.
ffmpeg -v error -i /path/to/optimized.mp4 -f null -

# Extract a representative frame for visual comparison with the original.
ffmpeg -hide_banner -ss 20 -i /path/to/optimized.mp4 \
  -frames:v 1 /path/to/optimized-frame.png
```

Update the corresponding dimensions in `lib/portfolio.ts` to match the output.
For recordings with baked-in rounded corners, express the measured corner radius
as a fraction of the output width and height in `clip`; the shared media surface
uses those values to clip the content. Its outer frame thickness comes from
`--portfolio-media-frame-width`, independently of the recording's corner radius.
Preserve deferred loading: inactive, unvisited videos have no `src` and use
`preload="none"`; activation attaches the source and starts the muted inline loop.
Media changes require a fresh release QA report before publishing.

## Tests and release QA

- `pnpm test:unit`: fast Vitest checks for routing, gesture logic, media behavior,
  Markdown sanitization, metadata, and release-report validation.
- For editor checks, point `PLAYWRIGHT_BASE_URL` at a running development build
  and use `pnpm test:e2e onePagerDevelopment.spec.ts initialPortfolio.spec.ts buttonFaces.spec.ts devPanelIsolation.spec.ts`.
  The public release checks require a production build without those tools.
- `pnpm qa:run`: build production, temporarily serve it on an available loopback port, run
  public-portfolio browser checks and measured visitor tasks, and save repo-local
  results. The command stops its own server when finished.
- `pnpm qa:check`: verify that the latest report is complete, matches this checkout and
  passes comparison with the explicitly accepted baseline. Netlify requires this.

See [TASKS.md](TASKS.md) for tasks, screen sizes, slow-device conditions, baseline
review, evidence files, and the agent-assisted exploratory workflow.
