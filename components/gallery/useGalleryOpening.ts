'use client'

import { getImageProps } from 'next/image'
import { useExperimentGallery } from '../mosaic/ExperimentGallery'
import { captureMosaicOrigin } from '../mosaic/mediaSnapshot'
import type { MosaicProject } from '../mosaic/types'
import { startOpeningSweep } from './openingSweep'
import { defaultOpeningRevealSeconds } from './settings'

export function useGalleryOpening(openingRevealSeconds = defaultOpeningRevealSeconds) {
  const { open, playbackPaused } = useExperimentGallery()

  return function openCard(project: MosaicProject, trigger: HTMLButtonElement) {
    if (playbackPaused) return
    const cover = project.media[0]
    const origin = captureMosaicOrigin(trigger, cover.poster ?? cover.src, { opening: true })
    // A direct jump can arrive before the browser has selected a cover. Video
    // posters accept one URL, so use Next's fallback for the same card size.
    if (cover.video && cover.poster && origin.poster === cover.poster) {
      origin.poster = getImageProps({
        src: cover.poster,
        alt: '',
        width: Math.max(1, Math.ceil(origin.tile.width)),
        height: Math.max(1, Math.ceil(origin.tile.height)),
      }).props.src
    }
    if (cover.comparison) origin.openingSweep = startOpeningSweep(trigger, openingRevealSeconds)
    open(project, origin, trigger)
  }
}
