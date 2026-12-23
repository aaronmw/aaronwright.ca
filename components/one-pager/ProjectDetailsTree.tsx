'use client'

import { cn } from '@/lib/cn'
import {
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react'
import { scrollFadeDepth } from '../mosaic/ScrollViewport'
import { phaseLabels } from '../mosaic/projectSlides'
import type { MosaicProject } from '../mosaic/types'
import type { MosaicViewerProps } from '../mosaic/useMosaicViewerTransition'
import type { SelectedAnnotation } from '../mosaic/ViewerAnnotations'
import { authoredFace, drawerFace } from '../portfolio/presentation/actionFaces'
import {
  faceAttributes,
  PortfolioButtonFace,
} from '../portfolio/presentation/PortfolioButtonFace'
import { defaultSidebarBranches, type SidebarBranches } from './cardPreferences'
import { copyEditShortcut, isCopyEditShortcut } from './copyShortcut'
import { detailTitle, type DetailTitle } from './ProjectSlideNote'
import type { ReadingNode } from './detailReadingOrder'
import { projectSlidesTarget, useTuningTarget } from './tuningTargets'
import { useButtonFaceTarget } from './useButtonFaceTarget'
import styles from './ProjectDetailsDock.module.css'

export type DetailItem = DetailTitle & {
  id: string
  caption?: string
  children?: DetailItem[]
  body?: ReactNode
  singleSlide?: boolean
  readingIndex?: number
  revealRequest?: SelectedAnnotation
  openPanel?: (heading: HTMLElement) => void
  current?: boolean | 'page' | 'step'
  open?: boolean
  initiallyOpen?: boolean
  onToggle?: () => void
  onSelect?: (keyboard: boolean) => void
}

/** The same slides, phases and annotations drive the sidebar and the project
 * browser. Each caller supplies what activating a row does. */
export function projectTreeItems(
  viewer: Pick<MosaicViewerProps, 'renderDetailTitle'>,
  project: MosaicProject,
  nodes: ReadingNode[],
  configure: (node: ReadingNode) => Partial<DetailItem>,
): DetailItem[] {
  function item(node: ReadingNode): DetailItem {
    const { slideIndex, scope, note } = node
    const media = project.media[slideIndex]
    const phase = scope === 'slide' ? undefined : scope
    const title = note
      ? { title: note.title }
      : detailTitle(viewer, project, media, phase)
    return {
      id: node.id,
      ...title,
      caption: !note && phase ? phaseLabels[phase] : undefined,
      readingIndex: node.position,
      children: node.children.map(item),
      ...configure(node),
    }
  }
  return nodes.map(item)
}

export function DetailTree({
  items,
  branches = defaultSidebarBranches,
  projectId,
  headingLevel = 3,
}: {
  items: DetailItem[]
  branches?: SidebarBranches
  projectId?: string
  headingLevel?: 3 | 4
}) {
  const target = useTuningTarget(
    projectId ? projectSlidesTarget(projectId) : undefined,
  )
  return (
    <div
      {...target}
      className={cn(styles.slides, 'relative grid grid-cols-1')}
      style={
        {
          '--slide-count': items.length,
          '--branch-weight': `${branches.weight}px`,
          '--branch-opacity': `${branches.opacity}%`,
          '--branch-length-scale': branches.length / 100,
          '--icon-gap-scale': branches.iconGap / 100,
        } as CSSProperties
      }
    >
      {items.map((item) => (
        <DetailDrawer key={item.id} item={item} level={headingLevel} />
      ))}
    </div>
  )
}

export function revealDockHeading(
  trigger: HTMLElement,
  afterReveal?: () => void,
  focus = true,
) {
  const dock = trigger.closest<HTMLElement>(`.${styles.scroll}`)
  const drawer = trigger.closest<HTMLElement>(
    `.${styles.drawer}, .${styles.singleSlide}`,
  )
  if (!dock || !drawer) return
  if (focus) trigger.focus({ preventScroll: true })
  const scroll = () => {
    const view = dock.getBoundingClientRect()
    const note = drawer.getBoundingClientRect()
    const inset = scrollFadeDepth(dock.clientHeight)
    if (note.top < view.top + inset || note.bottom > view.bottom - inset) {
      dock.scrollTop += note.top - view.top - inset
    }
  }
  scroll()
  // The outgoing drawer can still be collapsing above the new heading.
  let active = true
  const frame = requestAnimationFrame(() => {
    const transitions = dock
      .getAnimations({ subtree: true })
      .filter((animation) => animation instanceof CSSTransition)
    for (let el = dock.parentElement; el; el = el.parentElement) {
      transitions.push(
        ...el
          .getAnimations()
          .filter((animation) => animation instanceof CSSTransition),
      )
    }
    void Promise.allSettled(
      transitions.map((animation) => animation.finished),
    ).then(() => {
      if (!active) return
      if (!focus || document.activeElement === trigger) scroll()
      afterReveal?.()
    })
  })
  return () => {
    active = false
    cancelAnimationFrame(frame)
  }
}

function DetailDrawer({ item, level, nested = false }: { item: DetailItem; level: number; nested?: boolean }) {
  const {
    title,
    caption,
    singleSlide,
    editor,
    targetId,
    readingIndex,
    revealRequest,
    openPanel,
    current,
    onSelect,
  } = item
  const [expanded, setExpanded] = useState(item.initiallyOpen ?? false)
  const open = item.open ?? expanded
  const separateToggle = Boolean(onSelect && item.children?.length)
  const Heading = (['h3', 'h4', 'h5', 'h6'] as const)[Math.min(level, 6) - 3]
  const children = (
    <>
      {item.body}
      {Boolean(item.children?.length) && (
        <div className={styles.phases}>
          {item.children?.map((child) => (
            <DetailDrawer key={child.id} item={child} level={level + 1} nested />
          ))}
        </div>
      )}
    </>
  )
  const id = useId()
  const {
    ref: bindFace,
    attributes,
    face: draftFace,
  } = useButtonFaceTarget(targetId, () => edit())
  const configuredFace = onSelect && !separateToggle
    ? authoredFace(true, 'leafNode')
    : (draftFace ?? drawerFace())
  const face =
    open && configuredFace.left?.name === 'square-plus'
      ? {
          ...configuredFace,
          left: { ...configuredFace.left, name: 'square-minus' },
        }
      : configuredFace
  const showCaption = Boolean(caption && caption !== title && face.showLabel)
  const button = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const [editing, setEditing] = useState<ReactNode>(null)
  const restoreFocus = useRef(false)
  const openLinkedPanel = useEffectEvent((heading: HTMLElement) =>
    openPanel?.(heading),
  )
  const panelRequested = Boolean(openPanel)
  function edit(click?: MouseEvent<HTMLButtonElement>) {
    setEditing(
      editor?.((focus) => {
        restoreFocus.current = focus
        setEditing(null)
      }, click),
    )
  }
  function editOnShortcut(event: KeyboardEvent<HTMLButtonElement>) {
    if (!editor || !isCopyEditShortcut(event.nativeEvent)) return
    event.preventDefault()
    event.stopPropagation()
    edit()
  }
  useLayoutEffect(() => {
    if (!editing && restoreFocus.current) {
      restoreFocus.current = false
      button.current?.focus({ preventScroll: true })
    }
  }, [editing])
  useLayoutEffect(() => {
    const trigger = button.current
    if (!revealRequest?.fromRegion || !trigger) return
    if (revealRequest.request && !panelRequested) return
    return revealDockHeading(trigger, () => {
      if (panelRequested && trigger.parentElement)
        openLinkedPanel(trigger.parentElement)
    })
  }, [revealRequest, panelRequested])
  useLayoutEffect(() => {
    if (!open && panel.current?.contains(document.activeElement)) {
      button.current?.focus({ preventScroll: true })
    }
  }, [open])
  if (singleSlide) {
    return (
      <section className={styles.singleSlide}>
        <Heading
          ref={bindFace}
          {...attributes}
          className={cn(
            styles.singleHeading,
            'grid min-h-control grid-cols-1 content-center font-heading',
          )}
          data-reading-heading={readingIndex}
          tabIndex={-1}
        >
          {editing ??
            (editor ? (
              <button
                type="button"
                ref={button}
                data-copy-label=""
                aria-label={`Edit ${title} title`}
                aria-keyshortcuts={copyEditShortcut}
                onKeyDown={editOnShortcut}
                onClick={(event) => edit(event.detail ? event : undefined)}
              >
                {title}
              </button>
            ) : (
              <span>{title}</span>
            ))}
        </Heading>
        {children}
      </section>
    )
  }
  const appearance = faceAttributes(
    face,
    title,
    cn(
      styles.trigger,
      'flex w-full items-center justify-between text-start',
      !onSelect && 'font-heading',
      onSelect && !nested && 'text-copy leading-tight font-semibold',
      onSelect && nested && 'text-base leading-tight',
      onSelect && nested && (current ? 'font-semibold' : 'font-normal'),
    ),
  )
  const content = (
    <>
      <PortfolioButtonFace
        face={face}
        label={title}
        rightName="right"
        iconSize="label"
        labelEditor={editing}
        chevronClass={styles.chevron}
        labelClass={styles.drawerText}
      />
      {showCaption && (
        <small
          className={cn(
            styles.rowCaption,
            'justify-self-end text-[0.75rem] font-normal whitespace-nowrap text-portfolio-text-dimmed',
          )}
          id={`${id}-caption`}
        >
          {caption}
        </small>
      )}
    </>
  )
  return (
    <div
      className={cn(styles.drawer, 'relative grid')}
      data-nested={nested || undefined}
    >
      <div className={cn(styles.header, 'flex items-center gap-2')}>
        {separateToggle && (
          <button
            type="button"
            className={cn(
              styles.branchToggle,
              'absolute z-3 size-logo cursor-pointer border-0 bg-transparent p-0',
            )}
            aria-label={`${open ? 'Collapse' : 'Expand'} ${title}`}
            aria-expanded={open}
            aria-controls={id}
            onClick={() => setExpanded(!open)}
          />
        )}
        <Heading
          ref={bindFace}
          {...attributes}
          className={cn(styles.heading, 'm-0 min-w-0 flex-auto')}
        >
          {editing ? (
            <span {...appearance} data-expanded={open}>
              {content}
            </span>
          ) : (
            <button
              type="button"
              ref={button}
              {...appearance}
              data-reading-heading={readingIndex}
              data-expanded={separateToggle ? open : undefined}
              aria-label={showCaption || !face.showLabel ? title : undefined}
              aria-describedby={showCaption ? `${id}-caption` : undefined}
              aria-expanded={onSelect ? undefined : open}
              aria-current={current || undefined}
              aria-controls={onSelect ? undefined : id}
              aria-keyshortcuts={editor ? copyEditShortcut : undefined}
              onKeyDown={editOnShortcut}
              onClick={(event) => {
                // The first click selects the drawer. The second belongs to rename.
                if (editor && event.detail >= 2) return
                if (onSelect) onSelect(event.detail === 0)
                else if (item.onToggle) item.onToggle()
                else setExpanded(!expanded)
              }}
              onDoubleClick={editor ? edit : undefined}
            >
              {content}
            </button>
          )}
        </Heading>
      </div>
      {(!onSelect || Boolean(item.children?.length)) && (
        <div
          ref={panel}
          id={id}
          className={cn(styles.reveal, 'grid')}
          inert={!open}
          aria-hidden={!open}
        >
          <div className={cn(styles.clip, 'min-h-0 overflow-hidden')}>
            {children}
          </div>
        </div>
      )}
    </div>
  )
}
