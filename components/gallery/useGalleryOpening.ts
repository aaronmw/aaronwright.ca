'use client'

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
    if (cover.comparison) origin.openingSweep = startOpeningSweep(trigger, openingRevealSeconds)
    open(project, origin, trigger)
  }
}
