import type { ComponentProps, CSSProperties } from 'react'
import { mosaicCompositionProperties } from '../mosaic/composition'
import { mediaMask } from '../mosaic/mediaClip'
import { MosaicCoverMedia } from '../mosaic/MosaicCoverMedia'
import { MediaPlaceholder } from '../portfolio/presentation/MediaPlaceholder'
import { cn } from '@/lib/cn'
import type { MosaicProject } from '../mosaic/types'
import mosaic from '../mosaic/Mosaic.module.css'
import treatment from '../mosaic/mediaTreatment.module.css'
import styles from './Gallery.module.css'

export function GalleryCardFace({
  project,
  playback,
  loadMedia = true,
  pending = false,
  className,
  children,
  ...button
}: ComponentProps<'button'> & {
  project: MosaicProject
  loadMedia?: boolean
  pending?: boolean
  playback: Omit<ComponentProps<typeof MosaicCoverMedia>, 'media'>
}) {
  const media = project.media[0]
  return (
    <button
      {...button}
      type="button"
      className={cn(
        mosaic.tile, styles.face, media.clip && treatment.masked,
        'relative isolate block size-full min-h-0 min-w-0 cursor-pointer overflow-hidden border-0 bg-portfolio-surface p-0 select-none',
        className,
      )}
      style={
        {
          '--mosaic-ratio': media.width / media.height,
          ...mosaicCompositionProperties(project.composition),
          ...(media.clip && { '--mosaic-media-mask': mediaMask(media.clip) }),
          ...button.style,
        } as CSSProperties
      }
    >
      <span
        className={cn(mosaic.media, 'pointer-events-none absolute block', !media.clip && !media.comparison && styles.rectangularMedia)}
        data-mosaic-media
      >
        {loadMedia && (
          <MosaicCoverMedia key={media.id} media={media} {...playback} />
        )}
      </span>
      {(!loadMedia || (pending && !media.comparison)) && <MediaPlaceholder active={loadMedia} />}
      {children}
    </button>
  )
}
