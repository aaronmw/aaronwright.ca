'use client'

import Image from 'next/image'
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
import { bindComparisonRange, comparisonDividerGeometry, comparisonInputBounds } from './comparisonInput'
import styles from './ImageComparison.module.css'

export type ImageComparisonProps = {
  ref?: Ref<HTMLDivElement>
  comparison: ComparisonPair
  interactive?: boolean
  viewportControls?: boolean
  dividerAngle?: number
  hitboxWidth?: number
  maxTilt?: number
  value?: number
  onChange?: (value: number) => void
  onGrab?: () => void
  disabled?: boolean
  effectEnabled?: boolean
  renderSideOverlay?: (side: keyof ComparisonPair, boundary: { top: number; bottom: number }) => ReactNode
  onInteractiveReady?: () => void
  onReady?: () => void
  className?: string
}
type Props = ImageComparisonProps

type LoadState = 'loading' | 'ready' | 'error'

function ComparisonImage({
  image,
  interactive,
  onStatus,
  imageRef,
}: {
  image: ImageData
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
      unoptimized
      loading="eager"
      draggable={false}
      onLoad={event => {
        const element = event.currentTarget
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
  disabled: boolean
  viewport: boolean
  maxTilt: number
  onTilt: (angle: number) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const controls = useRef<HTMLDivElement>(null)
  const [sizes, setSizes] = useState({ imageWidth: 0, railWidth: 0 })
  const railRatio = sizes.imageWidth ? sizes.railWidth / sizes.imageWidth : 1
  const bounds = comparisonInputBounds(1, railRatio)
  const latest = useRef({ value, onChange })
  useLayoutEffect(() => {
    latest.current = { value, onChange }
  })
  useEffect(() => {
    if (!viewport || !frame.current || !controls.current) return
    const surface = frame.current
    const rail = controls.current
    function measure() {
      const width = surface.getBoundingClientRect().width
      if (!width) return
      const railWidth = rail.getBoundingClientRect().width
      if (!railWidth) return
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
    return () => observer.disconnect()
  }, [frame, viewport])
  useEffect(() => {
    if (disabled || !viewport || !sizes.imageWidth) return
    const current = latest.current
    const clamped = Math.max(bounds.min, Math.min(bounds.max, current.value))
    if (clamped !== current.value) current.onChange?.(clamped)
  }, [bounds.min, bounds.max, sizes.imageWidth, disabled, viewport])
  useEffect(() => {
    // Child layout effects precede the parent frame's ref attachment. Bind
    // after the complete commit so the divider always owns its pointer events.
    if (disabled || !input.current || !frame.current || !controls.current) return
    return bindComparisonRange(
      input.current,
      frame.current,
      () => latest.current.value,
      value => latest.current.onChange?.(value),
      { max: maxTilt, change: onTilt },
      controls.current,
    )
  }, [frame, bounds.min, bounds.max, sizes.imageWidth, disabled, maxTilt, onTilt])
  const revealed = Math.round(geometry.revealed)
  return (
    <div
      ref={controls}
      className={styles.controls}
      data-viewport={viewport || undefined}
      data-angled={geometry.skew !== 0 || undefined}
      onPointerDownCapture={onGrab}
      style={
        {
          '--comparison-before': `${50 + (geometry.center - 50) / railRatio}%`,
          '--rail-edge-offset': `${geometry.edgeOffset / railRatio}%`,
        } as CSSProperties
      }
    >
      <span
        className={styles.handle}
        aria-hidden="true"
      >
        <FontAwesomeIcon icon={faArrowsLeftRight} />
      </span>
      <input
        ref={input}
        className={styles.range}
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
  return (
    <div
      className={styles.status}
      role={interactive ? 'status' : undefined}
    >
      {failed ? (
        <>
          <span>Images couldn’t load.</span>
          {interactive ? (
            <button
              type="button"
              aria-label="Retry comparison images"
              onClick={retry}
            >
              Retry
            </button>
          ) : null}
        </>
      ) : (
        <span
          className={styles.loading}
          aria-label="Loading comparison"
        />
      )}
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
  interactive = false,
  viewportControls = false,
  hitboxWidth = defaultDividerHitboxWidth,
  dividerAngle = defaultDividerAngle,
  maxTilt = 0,
  value = 50,
  onChange,
  onGrab,
  disabled,
  effectEnabled = true,
  onReady,
  onInteractiveReady,
  renderSideOverlay,
  className = '',
  ref,
  retry,
}: Props & { retry: () => void }) {
  const root = useRef<HTMLDivElement>(null)
  useImperativeHandle(ref, () => root.current!, [])
  const beforeImage = useRef<HTMLImageElement>(null)
  const afterImage = useRef<HTMLImageElement>(null)
  const images = useRef<Record<'before' | 'after', LoadState>>({
    before: 'loading',
    after: 'loading',
  })
  const [state, setState] = useState<LoadState>('loading')
  const [tilt, setTilt] = useState(0)
  const frame = comparisonFrame(comparison)
  const ratio = frame.width / frame.height
  const geometry = comparisonDividerGeometry(
    interactive ? value : 50,
    interactive ? dividerAngle : 0,
    tilt,
    ratio,
  )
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
      className={`${styles.frame} ${className}`}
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
          '--comparison-before': interactive
            ? `${geometry.center}%`
            : 'var(--comparison-preview-before, 50%)',
          '--comparison-before-tint': interactive ? undefined : comparison.before.tint,
          '--comparison-skew': interactive ? `${geometry.skew}deg` : undefined,
          '--comparison-edge-offset': interactive ? `${geometry.edgeOffset}%` : undefined,
          '--comparison-revealed': interactive ? `${geometry.revealed}%` : undefined,
          '--comparison-hitbox-width': interactive ? `${hitboxWidth}px` : undefined,
          '--comparison-source-width': `${frame.width}px`,
          '--comparison-ratio': frame.width / frame.height,
        } as CSSProperties
      }
    >
      <div className={styles.surface}>
        {(['after', 'before'] as const).map(side => (
          <div
            key={side}
            className={styles.imageLayer}
            data-comparison-side={side}
          >
            <ComparisonImage
              imageRef={side === 'before' ? beforeImage : afterImage}
              image={comparison[side]}
              interactive={interactive}
              onStatus={status => imageStatus(side, status)}
            />
          </div>
        ))}
        {state !== 'ready' ? (
          <ComparisonStatus
            failed={state === 'error'}
            interactive={interactive}
            retry={retry}
          />
        ) : null}
      </div>
      {renderSideOverlay && state === 'ready' && (['before', 'after'] as const).map(side => {
        // The images share a top edge and width. A shorter source leaves blank
        // space below it, outside that side's authorable rectangle.
        const source = comparison[side]
        const heightFraction = (source.height / source.width) * ratio
        const top = (geometry.center - geometry.edgeOffset) / 100
        const bottom = top + 2 * geometry.edgeOffset / 100 * heightFraction
        return (
          <div key={side} className={styles.overlayMask} data-overlay-side={side}>
            <div className={styles.overlaySource} style={{ height: `${heightFraction * 100}%` }}>
              {renderSideOverlay(side, { top, bottom })}
            </div>
          </div>
        )
      })}
      {interactive ? (
        <ComparisonControls
          frame={root}
          viewport={viewportControls}
          maxTilt={maxTilt}
          onTilt={setTilt}
          value={value}
          geometry={geometry}
          onChange={onChange}
          onGrab={onGrab}
          disabled={state !== 'ready' || Boolean(disabled)}
        />
      ) : null}
      <span
        className={styles.divider}
        data-comparison-divider
        aria-hidden="true"
      />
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
    </div>
  )
}
