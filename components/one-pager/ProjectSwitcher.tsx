'use client'

import { useId, useLayoutEffect, useRef, useState } from 'react'
import { mosaicFont } from '@/lib/mosaicFonts'
import theme from '../mosaic/MosaicTheme.module.css'
import { cn } from '@/lib/cn'
import { MosaicViewerButton } from '../mosaic/MosaicViewerButton'
import { restoreButtonFocus } from '../portfolio/presentation/PortfolioButtonFace'
import { ScrollViewport } from '../mosaic/ScrollViewport'
import type { AnnotationScope } from '../mosaic/annotations'
import type { MosaicProject } from '../mosaic/types'
import type { MosaicViewerProps } from '../mosaic/useMosaicViewerTransition'
import { useProjectGroups } from './PageCopy'
import {
  projectReading,
  readingDestination,
  slideOpeningIndex,
} from './detailReadingOrder'
import {
  DetailTree,
  projectTreeItems,
  type DetailItem,
} from './ProjectDetailsTree'
import styles from './ProjectSwitcher.module.css'

export type ProjectDestination = {
  mediaId: string
  scope: AnnotationScope
  noteId?: string
  full: boolean
}

export type ProjectMenu = {
  opener: HTMLButtonElement
  active?: {
    project: MosaicProject
    index: number
    position: number
    full: boolean
    navigate: (destination: ReturnType<typeof readingDestination>) => void
  }
}

export type ProjectNavigation = {
  browse?: (menu: ProjectMenu) => void
  projects: readonly MosaicProject[]
  select: (
    project: MosaicProject,
    destination: ProjectDestination,
    keyboard: boolean,
  ) => void
}

export function ProjectTreeDialog({
  navigation,
  renderDetailTitle,
  sidebarBranches,
  active,
  opener,
  dismiss,
  switching,
}: Pick<MosaicViewerProps, 'renderDetailTitle' | 'sidebarBranches'> & ProjectMenu & {
  navigation: ProjectNavigation
  dismiss: () => void
  switching?: 'loading' | 'ready'
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const groups = useProjectGroups()
  const menuId = useId()
  const [closing, setClosing] = useState(false)
  const exiting = closing || switching === 'ready'

  function closeMenu(destination?: ReturnType<typeof readingDestination>) {
    if (switching || closing) return
    if (destination) active?.navigate(destination)
    setClosing(true)
  }

  // Keep the real modal in the top layer throughout loading and the exit.
  // Zero-duration and reduced-motion exits have no transition to await.
  useLayoutEffect(() => {
    if (!exiting) return
    const slide = dialog.current!.getAnimations().find(animation =>
      animation instanceof CSSTransition && animation.transitionProperty === 'translate')
    if (!slide) return dismiss()
    let cancelled = false
    const finish = () => { if (!cancelled) dismiss() }
    void slide.finished.then(finish, finish)
    return () => { cancelled = true }
  }, [exiting, dismiss])

  function projectItem(project: MosaicProject): DetailItem {
    const current = active?.project.id === project.id ? active : undefined
    const { nodes, stops } = projectReading(project.media)
    const select = (position: number) => (keyboard: boolean) => {
      const destination = readingDestination(stops, position)
      if (current) return closeMenu(destination)
      const { stop } = destination
      navigation.select(project, {
        mediaId: project.media[stop.slideIndex].id,
        scope: stop.scope,
        noteId: stop.note?.id,
        full: active?.full ?? false,
      }, keyboard)
    }
    return {
      id: project.id,
      title: project.title,
      current: current ? 'page' : undefined,
      onSelect: select(slideOpeningIndex(stops, 0)),
      children: projectTreeItems({ renderDetailTitle }, project, nodes, (node) => {
        const { position } = node
        return {
          // Read live titles without binding a second editor to the same field.
          editor: undefined,
          targetId: undefined,
          // Once the visitor expands this project, reveal the current reading step.
          initiallyOpen: node.slideIndex === current?.index,
          current: current && current.position === position ? 'step' : undefined,
          onSelect: select(position ?? slideOpeningIndex(stops, node.slideIndex)),
        }
      }),
    }
  }

  useLayoutEffect(() => {
    const element = dialog.current!
    element.showModal()
    element.querySelector<HTMLElement>('[aria-current="page"]')?.focus()
    return () => {
      element.close()
      const trigger = opener.isConnected
        ? opener
        : document.querySelector<HTMLElement>('[data-project-launcher]')
      restoreButtonFocus(trigger)
    }
  }, [opener])

  return (
    <dialog
      ref={dialog}
      data-project-tree=""
      data-exiting={exiting || undefined}
      aria-busy={switching === 'loading' || undefined}
      style={active?.project.viewerAccentStyle ?? active?.project.accentStyle}
      aria-label="Projects"
      className={cn(
        styles.dialog, theme.scope, mosaicFont.className,
        'fixed inset-0 m-0 size-full max-h-none max-w-none overflow-hidden border-0 bg-portfolio-surface text-portfolio-text',
      )}
      onClickCapture={event => {
        if (switching || closing) event.stopPropagation()
      }}
      onKeyDown={(event) => event.stopPropagation()}
      onCancel={(event) => {
        event.preventDefault()
        closeMenu()
      }}
    >
      <div className="mx-auto grid h-full max-w-[calc(var(--project-menu-max-width)-var(--toggle-overhang))] grid-cols-1 grid-rows-[auto_minmax(0,1fr)]">
        <header className="flex items-start justify-between gap-logo-half">
          <h2 className="m-0 pb-(--row-trailing) text-project-heading leading-[1cap] font-heading">Projects</h2>
          <MosaicViewerButton action="close-projects" onClick={() => closeMenu()} />
        </header>
        <ScrollViewport className={cn(styles.tree, 'grid grid-cols-1 content-start overflow-y-auto overscroll-contain')}>
          {groups.map(group => {
            const members = navigation.projects.filter(project => group.projects.includes(project.id))
            if (!members.length) return null
            const headingId = `${menuId}-${group.id}`
            return (
              <section key={group.id} aria-labelledby={headingId} className="grid min-w-0 grid-cols-1">
                <h3 id={headingId} className={cn(styles.category, 'm-0 ps-(--toggle-overhang) text-category leading-tight font-medium tracking-wider text-portfolio-text-dimmed')}>
                  {group.title}
                </h3>
                <DetailTree items={members.map(projectItem)} branches={sidebarBranches} headingLevel={4} />
              </section>
            )
          })}
        </ScrollViewport>
      </div>
    </dialog>
  )
}
