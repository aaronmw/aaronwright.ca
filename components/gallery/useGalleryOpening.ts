'use client'

import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { useExperimentGallery } from '../mosaic/ExperimentGallery'
import { captureMosaicOrigin } from '../mosaic/mediaSnapshot'
import type { MosaicProject } from '../mosaic/types'
import { prepareGallerySurface } from './prepareSurface'

/** Shared card flattening; the viewer remains the sole expansion/return owner. */
export function useGalleryOpening(
  locked: boolean,
  onPreparingChange: (id: string | null) => void,
) {
  const { open, viewerProjectId } = useExperimentGallery()
  const preparation = useRef<AbortController | null>(null)
  const openedHere = useRef<string | null>(null)
  const getOpenedProject = useCallback(() => openedHere.current, [])
  useEffect(() => {
    if (!viewerProjectId) openedHere.current = null
  }, [viewerProjectId])
  const openRef = useRef(open)
  useLayoutEffect(() => {
    openRef.current = open
  }, [open])
  useEffect(() => {
    function cancel(event?: KeyboardEvent) {
      if (event && event.key !== 'Escape') return
      if (!preparation.current) return
      event?.preventDefault()
      preparation.current.abort()
      preparation.current = null
      onPreparingChange(null)
    }
    const interrupt = () => cancel()
    window.addEventListener('popstate', interrupt)
    window.addEventListener('resize', interrupt)
    window.addEventListener('keydown', cancel)
    return () => {
      window.removeEventListener('popstate', interrupt)
      window.removeEventListener('resize', interrupt)
      window.removeEventListener('keydown', cancel)
      preparation.current?.abort()
      preparation.current = null
    }
  }, [onPreparingChange])

  async function openCard(project: MosaicProject, trigger: HTMLButtonElement) {
    if (locked || preparation.current) return
    const controller = new AbortController()
    preparation.current = controller
    onPreparingChange(project.id)
    const ready = await prepareGallerySurface(
      trigger.parentElement!,
      controller.signal,
    )
    if (preparation.current !== controller) return
    preparation.current = null
    if (ready && trigger.isConnected) {
      openedHere.current = project.id
      openRef.current(
        project,
        captureMosaicOrigin(
          trigger,
          project.media[0].poster ?? project.media[0].src,
        ),
        trigger,
      )
    }
    onPreparingChange(null)
  }
  return { openCard, getOpenedProject }
}
