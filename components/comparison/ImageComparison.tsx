'use client'

import { cn } from '@/lib/cn'
import Image from 'next/image'
import { preload } from 'react-dom'
import { PortfolioButton } from '../portfolio/presentation/PortfolioControls'
import { MediaPlaceholder } from '../portfolio/presentation/MediaPlaceholder'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faArrowsLeftRight } from '@fortawesome/free-solid-svg-icons'
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useImperativeHandle,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
  type Ref,
} from 'react'
import {
  comparisonFrame,
  defaultDividerHitboxWidth,
  defaultDividerAngle,
  type ComparisonPair,
  type ComparisonImage as ImageData,
} from './types'
import { ComparisonDissolve } from './ComparisonDissolve'
import { AfterHover } from './AfterHover'
import { bindComparisonRange, comparisonDividerGeometry, comparisonInputBounds } from './comparisonInput'
import styles from './ImageComparison.module.css'

export type ImageComparisonProps = {
  ref?: Ref<HTMLDivElement>
  comparison: ComparisonPair
  /** Previews only. Zoom and fullscreen comparisons retain the original pixels. */
  sizes?: string
  interactive?: boolean
  viewportControls?: boolean
  dividerFade?: number
  dividerAngle?: number
  openingSkew?: number
  hitboxWidth?: number
  maxTilt?: number
  value?: number
  /** Additional travel in logo widths during an animated full reveal. */
  logoOffset?: number
  onChange?: (value: number) => void
  onGrab?: () => void
  onRelease?: (value: number) => void
  onOpenImage?: (image: ImageData, opener: HTMLButtonElement) => void
  disabled?: boolean
  effectEnabled?: boolean
  hoverPaused?: boolean
  frameOverlay?: ReactNode
  renderSideOverlay?: (side: keyof ComparisonPair, boundary: { top: number; bottom: number }) => ReactNode
  onInteractiveReady?: () => void
  onReady?: () => void
  className?: string
}
type Props = ImageComparisonProps

type LoadState = 'loading' | 'ready' | 'error'

function ComparisonImage({
  image,
  sizes,
  interactive,
  onStatus,
  imageRef,
}: {
  image: ImageData
  sizes?: string
  imageRef: RefObject<HTMLImageElement | null>
  interactive: boolean
  onStatus: (state: LoadState) => void
}) {
  return (
    <Image
      ref={imageRef}
      src={image.src}
      alt={interactive ? image.alt : ''}
      width={image.width}
      height={image.height}
      data-footer-height={image.footerHeight}
      style={image.footerHeight ? {
        clipPath: `inset(0 0 ${100 * image.footerHeight / image.height}% 0)`,
      } : undefined}
      sizes={sizes}
      unoptimized={!sizes}
      loading="eager"
      draggable={false}
      onLoad={event => {
        const element = event.currentTarget
        // The pinned footer must reuse the selected preview, never fetch the original.
        if (sizes && image.footerHeight && element.parentElement)
          element.parentElement.style.backgroundImage = `url("${element.currentSrc}")`
        void element.decode().then(
          () => {
            if (element.isConnected) onStatus('ready')
          },
          () => {
            if (element.isConnected) onStatus('error')
          },
        )
      }}
      onError={() => onStatus('error')}
    />
  )
}

function ComparisonControls({
  value,
  geometry,
  onChange,
  onGrab,
  onRelease,
  onLogoWidth,
  disabled,
  frame,
  viewport,
  maxTilt,
  onTilt,
}: {
  frame: RefObject<HTMLDivElement | null>
  geometry: ReturnType<typeof comparisonDividerGeometry>
  value: number
  onChange: Props['onChange']
  onGrab?: () => void
  onRelease?: Props['onRelease']
  onLogoWidth: (percent: number) => void
  disabled: boolean
  viewport: boolean
  maxTilt: number
  onTilt: (angle: number) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const controls = useRef<HTMLDivElement>(null)
  const handle = useRef<HTMLSpanElement>(null)
  const [sizes, setSizes] = useState({ imageWidth: 0, railWidth: 0 })
  const railRatio = sizes.imageWidth ? sizes.railWidth / sizes.imageWidth : 1
  const bounds = comparisonInputBounds(1, railRatio)
  const latest = useRef({ value, onChange, onGrab, onRelease })
  useLayoutEffect(() => {
    latest.current = { value, onChange, onGrab, onRelease }
  })
  useLayoutEffect(() => {
    if (!viewport || !frame.current || !controls.current || !handle.current) return
    const surface = frame.current
    const rail = controls.current
    const logo = handle.current
    function measure() {
      const width = surface.getBoundingClientRect().width
      if (!width) return
      const railWidth = rail.getBoundingClientRect().width
      if (!railWidth) return
      onLogoWidth(100 * logo.getBoundingClientRect().width / width)
      setSizes(previous =>
        previous.imageWidth === width && previous.railWidth === railWidth
          ? previous
          : { imageWidth: width, railWidth },
      )
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(surface)
    observer.observe(rail)
    observer.observe(logo)
    return () => observer.disconnect()
  }, [frame, viewport, onLogoWidth])
  useEffect(() => {
    if (disabled || !viewport || !sizes.imageWidth) return
    const current = latest.current
    const clamped = Math.max(bounds.min, Math.min(bounds.max, current.value))
    if (clamped !== current.value) current.onChange?.(clamped)
  }, [bounds.min, bounds.max, sizes.imageWidth, disabled, viewport])
  useEffect(() => {
    if (disabled || !input.current || !frame.current || !controls.current) return
    // Each grab reads fresh bounds. Rebinding on resize would drop an active drag.
    return bindComparisonRange(
      input.current,
      frame.current,
      () => latest.current.value,
      value => latest.current.onChange?.(value),
      { max: maxTilt, change: onTilt },
      controls.current,
      () => latest.current.onGrab?.(),
      value => latest.current.onRelease?.(value),
    )
  }, [frame, disabled, maxTilt, onTilt])
  const revealed = Math.round(geometry.revealed)
  return (
    <div
      ref={controls}
      className={cn(styles.controls, 'pointer-events-none absolute inset-0')}
      data-viewport={viewport || undefined}
      data-angled={geometry.skew !== 0 || undefined}
      style={
        {
          '--comparison-before': `${50 + (geometry.center - 50) / railRatio}%`,
          '--rail-edge-offset': `${geometry.edgeOffset / railRatio}%`,
        } as CSSProperties
      }
    >
      <span
        ref={handle}
        className={cn(styles.handle, 'pointer-events-none absolute top-1/2 z-3 grid place-items-center rounded-none border-0')}
        data-comparison-handle
        data-viewer-chrome={viewport || undefined}
        aria-hidden="true"
      >
        <FontAwesomeIcon icon={faArrowsLeftRight} />
      </span>
      <input
        ref={input}
        className={cn(styles.range, 'pointer-events-auto absolute left-0 z-4 m-0 size-full cursor-ew-resize touch-none appearance-none border-0 bg-transparent p-0')}
        type="range"
        min={bounds.min}
        max={bounds.max}
        step="any"
        value={value}
        disabled={disabled}
        aria-label="Before and after comparison"
        aria-valuetext={`${revealed}% Before, ${100 - revealed}% After`}
        onChange={event => onChange?.(event.currentTarget.valueAsNumber)}
      />
    </div>
  )
}

function ComparisonStatus({
  failed,
  interactive,
  retry,
}: {
  failed: boolean
  interactive: boolean
  retry: () => void
}) {
  if (!failed) return <MediaPlaceholder />
  if (!interactive) return <Image src="/portfolio/missing-media.svg" alt="" fill unoptimized />
  return (
    <div
      className={cn(styles.status, 'absolute inset-0 flex flex-col items-center justify-center gap-[12px] bg-white text-[14px]')}
      role="status"
    >
      <span>Images couldn’t load.</span>
      <PortfolioButton action="retry" aria-label="Retry comparison images" onClick={retry} />
    </div>
  )
}

/** One geometry and clipping owner for shelf previews, loading, and the viewer. */
export function ImageComparison(props: Props) {
  const [attempt, setAttempt] = useState(0)
  return (
    <ComparisonSurface
      key={attempt}
      {...props}
      retry={() => setAttempt(attempt + 1)}
    />
  )
}

function ComparisonSurface({
  comparison,
  sizes,
  interactive = false,
  viewportControls = false,
  hitboxWidth = defaultDividerHitboxWidth,
  dividerFade,
  dividerAngle = defaultDividerAngle,
  openingSkew,
  maxTilt = 0,
  value = 50,
  logoOffset = 0,
  onChange,
  onGrab,
  onRelease,
  disabled,
  effectEnabled = true,
  hoverPaused,
  onReady,
  onInteractiveReady,
  onOpenImage,
  frameOverlay,
  renderSideOverlay,
  className = '',
  ref,
  retry,
}: Props & { retry: () => void }) {
  const root = useRef<HTMLDivElement>(null)
  const surface = useRef<HTMLDivElement>(null)
  useImperativeHandle(ref, () => root.current!, [])
  const beforeImage = useRef<HTMLImageElement>(null)
  const afterImage = useRef<HTMLImageElement>(null)
  const images = useRef<Record<'before' | 'after', LoadState>>({
    before: 'loading',
    after: 'loading',
  })
  const [state, setState] = useState<LoadState>('loading')
  const [tilt, setTilt] = useState(0)
  const [logoWidthPercent, setLogoWidthPercent] = useState(0)
  const frame = comparisonFrame(comparison)
  const ratio = frame.width / frame.height
  const geometry = comparisonDividerGeometry(
    interactive ? value + logoOffset * logoWidthPercent : 50,
    interactive ? dividerAngle : 0,
    tilt,
    ratio,
    openingSkew,
  )
  const { revealedSide } = geometry
  const openImageSize = revealedSide && !comparison[revealedSide].footerHeight
    ? comparison[revealedSide]
    : frame
  const { after } = comparison
  const hover = revealedSide === 'after' && effectEnabled ? after.hover : undefined
  // Close locks input one render before the viewer takes its return snapshot.
  const keepHoverFrame = hover && hoverPaused
  if (interactive && !disabled && after.hover) {
    // Fetch independently of the two images that gate divider readiness and retry.
    preload(after.hover.src, { as: 'image', fetchPriority: 'low' })
  }
  const notifyInteractive = useEffectEvent(() => onInteractiveReady?.())
  useEffect(() => {
    if (interactive && !disabled && state === 'ready') notifyInteractive()
  }, [interactive, disabled, state])
  const notified = useRef(false)
  function imageStatus(side: 'before' | 'after', status: LoadState) {
    images.current[side] = status
    const values = Object.values(images.current)
    const next = values.includes('error')
      ? 'error'
      : values.every(value => value === 'ready')
        ? 'ready'
        : 'loading'
    setState(next)
    if (!notified.current && next !== 'loading') {
      notified.current = true
      onReady?.()
    }
  }
  return (
    <div
      ref={root}
      className={cn(styles.frame, 'relative isolate w-full flex-none', className)}
      data-image-comparison
      data-comparison-state={state}
      data-interactive={interactive || undefined}
      data-comparison-value={geometry.revealed}
      data-comparison-divider-value={geometry.center}
      data-comparison-width={frame.width}
      data-comparison-height={frame.height}
      aria-busy={state === 'loading'}
      style={
        {
          'aspectRatio': `${frame.width} / ${frame.height}`,
          '--comparison-before': interactive ? `${geometry.center}%` : undefined,
          '--comparison-before-tint': interactive ? undefined : comparison.before.tint,
          '--comparison-divider-fade': dividerFade === undefined ? undefined : `${dividerFade}px`,
          '--comparison-skew': interactive ? `${geometry.skew}deg` : undefined,
          '--comparison-edge-offset': interactive ? `${geometry.edgeOffset}%` : undefined,
          '--comparison-revealed': interactive ? `${geometry.revealed}%` : undefined,
          '--comparison-hitbox-width': interactive ? `${hitboxWidth}px` : undefined,
          '--comparison-source-width': `${frame.width}px`,
          '--comparison-ratio': frame.width / frame.height,
        } as CSSProperties
      }
    >
      <div ref={surface} className={cn(styles.surface, 'absolute inset-0 isolate overflow-hidden')} data-comparison-surface>
        {(['after', 'before'] as const).map(side => (
          <div
            key={side}
            className={cn(
              styles.imageLayer,
              'absolute inset-0 bg-white',
              comparison[side].footerHeight && 'bg-size-[100%_auto] bg-bottom bg-no-repeat',
            )}
            data-comparison-side={side}
            style={!sizes && comparison[side].footerHeight ? {
              backgroundImage: `url("${comparison[side].src}")`,
            } : undefined}
          >
            <ComparisonImage
              sizes={sizes}
              imageRef={side === 'before' ? beforeImage : afterImage}
              image={comparison[side]}
              interactive={interactive}
              onStatus={status => imageStatus(side, status)}
            />
          </div>
        ))}
        {interactive && state === 'ready' ? (
          <ComparisonDissolve
            root={root}
            before={beforeImage}
            after={afterImage}
            value={geometry.center}
            slope={geometry.slope}
            disabled={!effectEnabled || Boolean(disabled)}
          />
        ) : null}
        {state !== 'ready' ? (
          <ComparisonStatus
            failed={state === 'error'}
            interactive={interactive}
            retry={retry}
          />
        ) : null}
        {interactive && (!disabled || keepHoverFrame) && state === 'ready' && onOpenImage && revealedSide && (
          <button
            type="button"
            disabled={disabled}
            className={cn(styles.openImage, 'absolute w-full cursor-zoom-in border-0 bg-transparent p-0')}
            style={{ aspectRatio: `${openImageSize.width} / ${openImageSize.height}` }}
            aria-label={`Open ${revealedSide} image fullscreen`}
            onClick={event => {
              event.currentTarget.focus({ preventScroll: true })
              onOpenImage(comparison[revealedSide], event.currentTarget)
            }}
          >
            {hover && (
              <AfterHover hover={hover} width={after.width} height={after.height} paused={hoverPaused} />
            )}
          </button>
        )}
      </div>
      {frameOverlay && state === 'ready' && <div className={cn(styles.overlayMask, 'pointer-events-none absolute inset-0 z-5')}>{frameOverlay}</div>}
      {renderSideOverlay && state === 'ready' && (['before', 'after'] as const).map(side => {
        // Annotation coordinates stay relative to the original top-aligned source.
        const source = comparison[side]
        const heightFraction = (source.height / source.width) * ratio
        const top = (geometry.center - geometry.edgeOffset) / 100
        const bottom = top + 2 * geometry.edgeOffset / 100 * heightFraction
        return (
          <div key={side} className={cn(styles.overlayMask, 'pointer-events-none absolute inset-0 z-5')} data-overlay-side={side}>
            <div className="relative w-full" style={{ height: `${heightFraction * 100}%` }}>
              {renderSideOverlay(side, { top, bottom })}
            </div>
          </div>
        )
      })}
      {interactive ? (
        <ComparisonControls
          frame={surface}
          viewport={viewportControls}
          maxTilt={maxTilt}
          onTilt={setTilt}
          value={geometry.center}
          geometry={geometry}
          onChange={onChange}
          onGrab={onGrab}
          onRelease={onRelease}
          onLogoWidth={setLogoWidthPercent}
          disabled={state !== 'ready' || Boolean(disabled)}
        />
      ) : null}
      <span
        className={cn(styles.divider, 'pointer-events-none absolute z-2', state !== 'ready' && 'invisible')}
        data-comparison-divider
        aria-hidden="true"
      />
    </div>
  )
}
