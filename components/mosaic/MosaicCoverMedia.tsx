'use client'

import { memo } from 'react'
import { coverSizes, PreviewImage } from './PreviewImage'
import { MosaicVideo, type MosaicVideoProps } from './MosaicVideo'
import { MosaicMediaClip } from './MosaicMediaClip'
import { MosaicComparison } from './MosaicComparison'
import type { MosaicMedia } from './types'
import treatment from './mediaTreatment.module.css'
import type { MosaicPlaybackTempo } from './mosaicPlaybackTempo'

/** Changes to card focus, badges or tilt don't change the preview pixels. */
export const MosaicCoverMedia = memo(function MosaicCoverMedia({
  media,
  paused,
  inspect = false,
  onDuration,
  preview,
  onReady,
  tempo,
  active,
  onPosterReady,
}: {
  tempo?: MosaicPlaybackTempo
  active?: boolean
  onPosterReady?: () => void
  onReady?: () => void
  preview?: MosaicVideoProps['preview']
  media: MosaicMedia
  paused: boolean
  inspect?: boolean
  onDuration?: (id: string, duration: number) => void
}) {
  return (
    <MosaicMediaClip clip={media.clip}>
      {media.comparison ? (
        <MosaicComparison
          comparison={media.comparison}
          sizes={coverSizes(media)}
          onReady={() => {
            onReady?.()
            onPosterReady?.()
          }}
        />
      ) : media.video ? (
        <MosaicVideo
          media={media}
          preview={preview}
          paused={paused}
          inspect={inspect}
          onDuration={onDuration}
          onReady={onReady}
          tempo={tempo}
          active={active}
          onPosterReady={onPosterReady}
        />
      ) : (
        <PreviewImage
          className={treatment.image}
          src={media.poster ?? media.src}
          sizes={coverSizes(media)}
          onReady={onReady}
        />
      )}
    </MosaicMediaClip>
  )
})
