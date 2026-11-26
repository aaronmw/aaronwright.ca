'use client'

import Image from 'next/image'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faArrowsLeftRight } from '@fortawesome/free-solid-svg-icons'
import {
  useEffect,
  useLayoutEffect,
  useImperativeHandle,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
  type Ref,
} from 'react'
import {
  comparisonFrame,
  type ComparisonPair,
  type ComparisonImage as ImageData,
} from './types'
import { ComparisonDissolve } from './ComparisonDissolve'
import { bindComparisonRange, comparisonInputBounds } from './comparisonInput'
import styles from './ImageComparison.module.css'

export type ImageComparisonProps = {
  ref?: Ref<HTMLDivElement>
  comparison: ComparisonPair
  interactive?: boolean
  viewportControls?: boolean
  value?: number
  onChange?: (value: number) => void
  disabled?: boolean
  effectEnabled?: boolean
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
  onChange,
  disabled,
  frame,
  viewport,
}: {
  frame: RefObject<HTMLDivElement | null>
  value: number
  onChange: Props['onChange']
  disabled: boolean
  viewport: boolean
}) {
  const input = useRef<HTMLInputElement>(null)
  const controls = useRef<HTMLDivElement>(null)
  const [bounds, setBounds] = useState({ min: 0, max: 100, imageWidth: 0 })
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
      // Both rails share a centre. Values remain image-relative so Notes,
      // editors and the pixel effect continue to describe the visible image.
      const { min, max } = comparisonInputBounds(
        width,
        rail.getBoundingClientRect().width,
      )
      setBounds(previous =>
        previous.min === min &&
        previous.max === max &&
        previous.imageWidth === width
          ? previous
          : { min, max, imageWidth: width },
      )
      const clamped = Math.max(min, Math.min(max, latest.current.value))
      if (clamped !== latest.current.value) latest.current.onChange?.(clamped)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(surface)
    observer.observe(rail)
    return () => observer.disconnect()
  }, [frame, viewport])
  useEffect(() => {
    // Child layout effects precede the parent frame's ref attachment. Bind
    // after the complete commit so the divider always owns its pointer events.
    if (!input.current || !frame.current) return
    return bindComparisonRange(
      input.current,
      frame.current,
      () => latest.current.value,
      value => latest.current.onChange?.(value),
    )
  }, [frame, bounds.min, bounds.max, bounds.imageWidth])
  const revealed = Math.max(0, Math.min(100, value))
  return (
    <div
      ref={controls}
      className={styles.controls}
      data-viewport={viewport || undefined}
      style={
        {
          '--comparison-before': `${((value - bounds.min) / (bounds.max - bounds.min)) * 100}%`,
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
        aria-valuetext={`${Math.round(revealed)}% Before, ${100 - Math.round(revealed)}% After`}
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
  value = 50,
  onChange,
  disabled,
  effectEnabled = true,
  onReady,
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
  const frame = comparisonFrame(comparison)
  const dividerValue = interactive ? value : 50
  const before = Math.max(0, Math.min(100, dividerValue))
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
      data-comparison-value={before}
      data-comparison-divider-value={dividerValue}
      data-comparison-width={frame.width}
      data-comparison-height={frame.height}
      aria-busy={state === 'loading'}
      style={
        {
          'aspectRatio': `${frame.width} / ${frame.height}`,
          '--comparison-before': `${dividerValue}%`,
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
      {interactive ? (
        <ComparisonControls
          frame={root}
          viewport={viewportControls}
          value={dividerValue}
          onChange={onChange}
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
          value={before}
          disabled={!effectEnabled || Boolean(disabled)}
        />
      ) : null}
    </div>
  )
}
