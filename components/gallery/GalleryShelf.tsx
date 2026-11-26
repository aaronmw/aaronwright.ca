'use client'

import {
  useCallback,
  useEffect,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faChevronLeft,
  faChevronRight,
} from '@fortawesome/free-solid-svg-icons'
import { useExperimentGallery } from '../mosaic/ExperimentGallery'
import { MosaicViewerButton } from '../mosaic/MosaicViewerButton'
import type { MosaicProject } from '../mosaic/types'
import { GalleryCard } from './GalleryCard'
import { useGalleryCarousel } from './useGalleryCarousel'
import { useGalleryOpening } from './useGalleryOpening'
import {
  activeGalleryIndex,
  galleryAngle,
  galleryMediaActive,
  type GalleryMediaMode,
  type GalleryPreset,
  type GallerySettings,
} from './settings'
import styles from './Gallery.module.css'

export function GalleryShelf({
  projects,
  preset,
  mode,
  settings,
  preparing,
  onPreparingChange,
}: {
  projects: MosaicProject[]
  preset: GalleryPreset
  mode: GalleryMediaMode
  settings: GallerySettings
  preparing: string | null
  onPreparingChange: (projectId: string | null) => void
}) {
  const { playbackPaused, viewerProjectId, visitedProjects } =
    useExperimentGallery()
  const [hovered, setHovered] = useState<number | null>(null)
  const [focused, setFocused] = useState<number | null>(null)
  const locked = playbackPaused || preparing !== null
  const geometry = `${settings.height}:${settings.gap}:${settings.hoverScale}`
  const onDragStart = useCallback(() => {
    setHovered(null)
    setFocused(null)
  }, [])
  const { viewportRef, center, visible, dragging, goTo } = useGalleryCarousel(
    projects.length,
    locked,
    geometry,
    onDragStart,
  )
  const emphasis = !locked && !dragging ? (focused ?? hovered) : null
  const active = activeGalleryIndex(center, dragging ? null : hovered, focused)
  const flatId = preparing ?? viewerProjectId
  const visibleIndices = new Set(visible)
  const visitedIds = new Set(visitedProjects)

  const { openCard, getOpenedProject } = useGalleryOpening(
    locked || dragging,
    onPreparingChange,
  )

  useEffect(() => {
    if (viewerProjectId && viewerProjectId !== getOpenedProject()) {
      const index = projects.findIndex(
        project => project.id === viewerProjectId,
      )
      if (index >= 0) goTo(index, true)
    }
  }, [viewerProjectId, projects, goTo, getOpenedProject])

  function keyboard(event: KeyboardEvent<HTMLDivElement>) {
    if (locked || event.altKey || event.ctrlKey || event.metaKey) return
    const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End']
    if (!keys.includes(event.key)) return
    event.preventDefault()
    const current = Number(
      (event.target as HTMLElement).closest<HTMLElement>('[data-gallery-slot]')
        ?.dataset.gallerySlot ?? center,
    )
    const target =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? projects.length - 1
          : Math.max(
              0,
              Math.min(
                projects.length - 1,
                current + (event.key === 'ArrowRight' ? 1 : -1),
              ),
            )
    goTo(target)
    viewportRef.current
      ?.querySelector<HTMLButtonElement>(
        `[data-gallery-slot="${target}"] button`,
      )
      ?.focus({ preventScroll: true })
  }
  const first = projects[0].media[0]
  const last = projects[projects.length - 1].media[0]
  return (
    <>
      <div
        ref={viewportRef}
        className={styles.viewport}
        role="region"
        aria-label="Projects"
        aria-roledescription="carousel"
        tabIndex={0}
        data-locked={locked || undefined}
        onKeyDown={keyboard}
        style={
          {
            '--first-ratio': first.width / first.height,
            '--last-ratio': last.width / last.height,
          } as CSSProperties
        }
      >
        <div className={styles.track}>
          {projects.map((project, index) => (
            <GalleryCard
              key={project.id}
              project={project}
              index={index}
              angle={galleryAngle(preset, settings.angle, index, center)}
              emphasized={index === emphasis}
              dimmed={emphasis !== null && index !== emphasis}
              flat={project.id === flatId}
              interactive={!locked && !dragging}
              active={galleryMediaActive(
                mode,
                visibleIndices.has(index),
                index,
                active,
              )}
              paused={locked || dragging || !visibleIndices.has(index)}
              visited={visitedIds.has(project.id)}
              onHover={setHovered}
              onFocus={index => {
                setFocused(index)
                if (index !== null) goTo(index)
              }}
              onOpen={openCard}
            />
          ))}
        </div>
      </div>
      <nav
        className={styles.navigation}
        aria-label="Gallery navigation"
      >
        <MosaicViewerButton
          label="Previous project"
          disabled={locked || center === 0}
          onClick={() => goTo(center - 1)}
        >
          <FontAwesomeIcon
            icon={faChevronLeft}
            aria-hidden="true"
          />
        </MosaicViewerButton>
        <span
          className={styles.position}
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          {center + 1} / {projects.length}
        </span>
        <MosaicViewerButton
          label="Next project"
          disabled={locked || center === projects.length - 1}
          onClick={() => goTo(center + 1)}
        >
          <FontAwesomeIcon
            icon={faChevronRight}
            aria-hidden="true"
          />
        </MosaicViewerButton>
      </nav>
    </>
  )
}
