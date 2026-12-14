import type { ComponentProps, CSSProperties } from 'react'
import { mosaicCompositionProperties } from '../mosaic/composition'
import { mediaMask } from '../mosaic/mediaClip'
import { MosaicCoverMedia } from '../mosaic/MosaicCoverMedia'
import type { MosaicProject } from '../mosaic/types'
import mosaic from '../mosaic/Mosaic.module.css'
import treatment from '../mosaic/mediaTreatment.module.css'
import styles from './Gallery.module.css'

export function GalleryCardFace({
  project,
  playback,
  className,
  children,
  ...button
}: ComponentProps<'button'> & {
  project: MosaicProject
  playback: Omit<ComponentProps<typeof MosaicCoverMedia>, 'media'>
}) {
  const media = project.media[0]
  return (
    <button
      {...button}
      type="button"
      className={`${mosaic.tile} ${styles.face} ${media.clip ? treatment.masked : ''} ${className ?? ''}`}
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
        className={`${mosaic.media} ${!media.clip && !media.comparison ? styles.rectangularMedia : ''}`}
        data-mosaic-media
      >
        <MosaicCoverMedia
          key={media.id}
          media={media}
          {...playback}
        />
      </span>
      {children}
    </button>
  )
}
