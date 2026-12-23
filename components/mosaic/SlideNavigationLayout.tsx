import { cn } from '@/lib/cn'
import { MediaPlaceholder } from '../portfolio/presentation/MediaPlaceholder'
import type {
  ComponentPropsWithoutRef,
  CSSProperties,
  ReactNode,
  Ref,
} from 'react'
import type { MosaicMedia } from './types'
import styles from './SlideNavigationLayout.module.css'

/** Keep the loading and interactive bars on the same tracks, outside the media. */
export function SlideNavigationLayout({
  previous,
  next,
  railRef,
  children,
  ...props
}: ComponentPropsWithoutRef<'div'> & {
  previous: ReactNode
  next: ReactNode
  railRef?: Ref<HTMLElement>
}) {
  return (
    <div
      {...props}
      data-filmstrip=""
      className={cn(
        styles.strip,
        'pointer-events-auto fixed inset-x-0 bottom-0 z-1 grid items-center bg-portfolio-surface',
      )}
    >
      <div className="flex min-w-control justify-self-start">{previous}</div>
      <nav
        ref={railRef}
        className="relative flex min-w-0 touch-pan-x [scrollbar-width:none] self-stretch overflow-x-auto overscroll-x-contain motion-safe:scroll-smooth"
        aria-label="Project slides"
      >
        {children}
      </nav>
      <div className="flex min-w-control justify-self-end">{next}</div>
    </div>
  )
}

export function thumbnailRatio(media: MosaicMedia) {
  return media.height > media.width * 2.5 ? 4 / 3 : media.width / media.height
}

export function SlideThumbnail({
  media,
  children,
  ...props
}: ComponentPropsWithoutRef<'button'> & {
  media: MosaicMedia
}) {
  // Keep phone-shaped previews intact, but show a readable slice of long pages.
  const cropped = media.height > media.width * 2.5
  return (
    <button
      {...props}
      type="button"
      className={cn(
        styles.thumbnail,
        'relative grid min-w-control flex-none cursor-pointer place-items-center border-0 text-inherit disabled:cursor-default',
      )}
    >
      <span
        className={cn(styles.artwork, 'relative block', cropped && 'overflow-hidden')}
        data-cropped={cropped || undefined}
        style={
          { '--thumbnail-ratio': thumbnailRatio(media) } as CSSProperties
        }
      >
        {children ?? <MediaPlaceholder />}
      </span>
    </button>
  )
}

/** Reserve each preview's width without loading its media or the lightbox. */
export function LoadingSlideNavigation({
  media,
  index,
}: {
  media: MosaicMedia[]
  index: number
}) {
  return (
    <SlideNavigationLayout inert aria-hidden="true" previous={null} next={null}>
      {media.map((slide, i) => (
        <SlideThumbnail
          key={slide.id}
          media={slide}
          aria-current={i === index || undefined}
        />
      ))}
    </SlideNavigationLayout>
  )
}
