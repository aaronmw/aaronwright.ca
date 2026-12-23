import { cn } from '@/lib/cn'
import { createPortal } from 'react-dom'
import type { PreviewSlot } from './devPanelFields'
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  type KeyboardEvent,
  type CSSProperties,
} from 'react'
import { GalleryCardFace } from '../gallery/GalleryCardFace'
import {
  MIN_MOSAIC_ZOOM,
  MAX_MOSAIC_ZOOM,
  panMosaicComposition,
  zoomMosaicComposition,
} from '../mosaic/composition'
import type { MosaicComposition, MosaicProject } from '../mosaic/types'
import type { MosaicVideoProps } from '../mosaic/MosaicVideo'
import gallery from '../gallery/Gallery.module.css'
import styles from './CardVideoEditor.module.css'

export function CardFramingPreview({
  previewSlot,
  project,
  preview,
  composition,
  canFrame,
  onDuration,
  change,
  loop,
}: {
  previewSlot?: PreviewSlot
  project: MosaicProject
  preview: NonNullable<MosaicVideoProps['preview']>
  composition: MosaicComposition
  canFrame: boolean
  onDuration: (id: string, duration: number) => void
  change: (composition: MosaicComposition) => void
  loop: () => void
}) {
  const face = useRef<HTMLButtonElement>(null)
  const drag = useRef<{
    pointer: number
    x: number
    y: number
    size: DOMRect
    composition: MosaicComposition
  } | null>(null)
  const help = useId()
  const mountSlot = useCallback((node: HTMLDivElement | null) => {
    if (!node || !previewSlot) return
    node.append(previewSlot.slot)
    return () => previewSlot.slot.remove()
  }, [previewSlot])
  const media = project.media[0]
  const ratio = media.width / media.height

  function zoom(value: number, x?: number, y?: number) {
    const rect = face.current?.getBoundingClientRect()
    if (!rect || !canFrame) return
    change(
      zoomMosaicComposition(composition, ratio, rect, value, {
        x: x === undefined ? rect.width / 2 : x - rect.left,
        y: y === undefined ? rect.height / 2 : y - rect.top,
      }),
    )
  }
  // A non-passive listener keeps a modifier-wheel zoom inside the preview.
  const wheelZoom = useEffectEvent((event: WheelEvent) => {
    if (!(event.metaKey || event.ctrlKey) || !canFrame || drag.current) return
    event.preventDefault()
    const unit =
      event.deltaMode === 1
        ? 16
        : event.deltaMode === 2
          ? face.current!.clientHeight
          : 1
    zoom(
      composition.zoom * Math.exp(-event.deltaY * unit * 0.002),
      event.clientX,
      event.clientY,
    )
  })
  useEffect(() => {
    const node = face.current!
    const wheel = (event: WheelEvent) => wheelZoom(event)
    node.addEventListener('wheel', wheel, { passive: false })
    return () => node.removeEventListener('wheel', wheel)
  }, [])

  function nudge(event: KeyboardEvent<HTMLButtonElement>) {
    if (!canFrame || event.metaKey || event.altKey || event.ctrlKey) return
    const distance = event.shiftKey ? 24 : 4
    const delta = {
      ArrowLeft: { x: -distance, y: 0 },
      ArrowRight: { x: distance, y: 0 },
      ArrowUp: { x: 0, y: -distance },
      ArrowDown: { x: 0, y: distance },
    }[event.key]
    if (delta) {
      change(
        panMosaicComposition(
          composition,
          ratio,
          event.currentTarget.getBoundingClientRect(),
          delta,
        ),
      )
    } else if (['+', '=', '-'].includes(event.key)) {
      zoom(composition.zoom * (event.key === '-' ? 1 / 1.1 : 1.1))
    } else return
    event.preventDefault()
    event.stopPropagation()
  }

  const card = (
    <>
      <div className={cn(styles.previewBox, 'grid justify-items-center')}>
        <div
          className={cn(gallery.slot, 'relative flex-none snap-center')}
          data-sizing="square"
          style={{ '--card-ratio': ratio } as CSSProperties}
        >
          <GalleryCardFace
            ref={face}
            project={project}
            playback={{ paused: false, inspect: true, preview, onDuration }}
            data-card-video-preview
            aria-label="Loop selected segment and adjust its framing"
            aria-describedby={help}
            className={styles.preview}
            data-can-frame={canFrame || undefined}
            onClick={event => {
              if (event.detail === 0) loop()
            }}
            onKeyDown={nudge}
            onPointerDown={event => {
              if (!event.isPrimary || event.button !== 0) return
              if (!canFrame) {
                loop()
                return
              }
              const tile = event.currentTarget
              event.preventDefault()
              tile.focus({ preventScroll: true })
              tile.setPointerCapture(event.pointerId)
              drag.current = {
                pointer: event.pointerId,
                x: event.clientX,
                y: event.clientY,
                size: tile.getBoundingClientRect(),
                composition,
              }
            }}
            onPointerMove={event => {
              const start = drag.current
              if (!canFrame || !start || start.pointer !== event.pointerId)
                return
              change(
                panMosaicComposition(start.composition, ratio, start.size, {
                  x: event.clientX - start.x,
                  y: event.clientY - start.y,
                }),
              )
            }}
            onLostPointerCapture={() => {
              drag.current = null
            }}
          />
        </div>
      </div>
      <span
        id={help}
        className="sr-only"
      >
        Drag or use the arrow keys to pan. Use plus and minus to zoom.
      </span>
    </>
  )
  return (
    <>
      {previewSlot ? (
        <div className="dp-custom" ref={mountSlot}>
          {createPortal(card, previewSlot.host)}
        </div>
      ) : card}
      <label className="dp-row dp-number">
        Zoom
        <input
          type="range"
          min={MIN_MOSAIC_ZOOM}
          max={MAX_MOSAIC_ZOOM}
          step={0.01}
          disabled={!canFrame}
          value={composition.zoom}
          aria-valuetext={`${composition.zoom.toFixed(2)} times`}
          onChange={event => zoom(event.currentTarget.valueAsNumber)}
        />
        <span
          aria-hidden="true"
          className="dp-readout"
        >
          {composition.zoom.toFixed(2)}×
        </span>
      </label>
    </>
  )
}
