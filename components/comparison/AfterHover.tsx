'use client'

import { cn } from '@/lib/cn'
import { faHandPointer } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { gsap } from 'gsap'
import Image from 'next/image'
import { useEffectEvent, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import type { ComparisonHover, CursorDemo } from './types'
import styles from './AfterHover.module.css'

import { portfolioMotion } from '@/lib/portfolioTokens'
import { useMotionMs } from '../portfolio/presentation/PortfolioMotion'

export function cursorDemoTiming({
  holdSeconds,
  replaySeconds,
}: Pick<CursorDemo, 'holdSeconds' | 'replaySeconds'>,
  travel = portfolioMotion.cursorTravel / 1000,
  dissolve = portfolioMotion.cursorDissolve / 1000,
) {
  const exit = travel + dissolve + holdSeconds
  return { exit, repeatDelay: Math.max(0, replaySeconds - exit - travel) }
}

/** Both the comparison and fullscreen buttons use their own image as the coordinate space. */
export function AfterHover({
  hover,
  width,
  height,
  paused = false,
}: {
  hover: ComparisonHover
  width: number
  height: number
  paused?: boolean
}) {
  const travel = useMotionMs('cursorTravel') / 1000
  const dissolve = useMotionMs('cursorDissolve') / 1000
  const { src, region, cursor } = hover
  const { x, y, delaySeconds, holdSeconds, replaySeconds } = cursor
  const [decoded, setDecoded] = useState<string>()
  const ready = decoded === src
  const layer = useRef<HTMLSpanElement>(null)
  const track = useRef<HTMLSpanElement>(null)
  const playback = useRef<gsap.core.Timeline | null>(null)
  const syncPlayback = useEffectEvent(() => {
    playback.current?.paused(paused || document.hidden)
  })
  // Count from reveal while the hover image decodes. Wait at the start if it is still loading.
  const waitForImage = useEffectEvent(() => {
    if (!ready) playback.current?.pause(0)
  })
  useLayoutEffect(() => {
    syncPlayback()
  }, [paused, ready])
  useLayoutEffect(() => {
    const root = layer.current
    const hand = track.current
    if (!root || !hand) return
    const media = gsap.matchMedia()
    media.add(
      {
        animate: '(prefers-reduced-motion: no-preference)',
        desktop: '(hover: hover) and (pointer: fine)',
      },
      context => {
        if (!context.conditions?.animate) return
        const { exit, repeatDelay } = cursorDemoTiming({ holdSeconds, replaySeconds }, travel, dissolve)
        // One clock per visible image. The real pointer independently owns CSS :hover.
        playback.current = gsap
          .timeline({
            delay: delaySeconds,
            onStart: waitForImage,
            repeat: context.conditions.desktop ? 0 : -1,
            repeatDelay,
            paused: true,
          })
          .fromTo(
            hand,
            { xPercent: 115, visibility: 'visible' },
            { xPercent: x, duration: travel, ease: 'power2.inOut' },
          )
          .set(root, { '--demo-opacity': 1 })
          .set(root, { '--demo-opacity': 0 }, exit)
          .to(hand, { xPercent: 115, duration: travel, ease: 'power2.inOut' }, exit)
        syncPlayback()
        document.addEventListener('visibilitychange', syncPlayback)
        return () => {
          document.removeEventListener('visibilitychange', syncPlayback)
          playback.current = null
        }
      },
    )
    return () => media.revert()
  }, [src, x, y, delaySeconds, holdSeconds, replaySeconds, travel, dissolve])

  return (
    <span
      ref={layer}
      className={cn(styles.layer, 'pointer-events-none absolute inset-0 overflow-hidden')}
      aria-hidden="true"
      style={{
        '--hover-dissolve': `${dissolve}s`,
        '--cursor-delay': `${delaySeconds}s`,
        '--cursor-hold': `${holdSeconds}s`,
        '--cursor-replay': `${replaySeconds}s`,
      } as CSSProperties}
    >
      {ready && (
        <span
          className={styles.region}
          data-hover-region
          style={{
            left: `${(region.x / width) * 100}%`,
            top: `${(region.y / height) * 100}%`,
            width: `${(region.width / width) * 100}%`,
            height: `${(region.height / height) * 100}%`,
          }}
        />
      )}
      <Image
        className={cn(styles.editing, 'absolute inset-0 size-full opacity-0')}
        data-comparison-hover={ready || undefined}
        src={src}
        alt=""
        unoptimized
        width={width}
        height={height}
        draggable={false}
        loading="eager"
        onLoad={event => {
          const image = event.currentTarget
          void image.decode().then(
            () => {
              if (image.isConnected) setDecoded(src)
            },
            () => setDecoded(undefined),
          )
        }}
        onError={() => setDecoded(undefined)}
      />
      <span
        ref={track}
        className={cn(styles.track, 'invisible absolute left-0 w-full text-left leading-none')}
        style={{ top: `${y}%` }}
        data-demo-cursor
      >
        <FontAwesomeIcon icon={faHandPointer} />
      </span>
    </span>
  )
}
