'use client'

import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react'
import { stopNavigationEventsPropagation } from 'yet-another-react-lightbox'
import { MotionPreview } from '../portfolio/presentation/PortfolioMotion'
import { createPortfolioDesign } from './designControls'
import { createPanelReadiness } from '@aaronmw/dev-panel'
import { OnePager, type OnePagerProps } from './OnePager'
import { InlineNote, InlineCopyEditor } from './InlineNote'
import {
  biographyDraftKey,
  captionKey,
  createNoteDraftStore,
  introDraftKey,
  slideTitleKey,
} from './noteDrafts'
import type { ViewerAuthoring } from '../mosaic/ViewerAnnotations'
import type { MosaicProject } from '../mosaic/types'
import { projectSlideTitle, slideTitleSource } from '../mosaic/projectSlides'
import { metadataText } from '@/lib/siteMetadata'
import { biographySource } from '@/lib/mosaicAboutCopy'
import { transformPortfolioMarkdown } from '@/lib/portfolioMarkdown'
import { InlineActionLabel } from './InlineActionLabel'
import { copyCaretAtClick } from './copyCaret'
import { PageCopyContext } from './PageCopy'
import { pageCopy, pageCopyKey } from './pageCopyFields'
import { introHeadline } from './introCopy'
import { DevPanel } from './DevPanel'
import { createMediaDraftStore, mergeMediaChanges } from './mediaDrafts'
import { createCardStore } from './cardPreferences'
import { annotationTuningTargets, createPortfolioTuning } from './elementTuning'
import { annotationTarget, isTuningPopupTarget } from './tuningTargets'
import { projectPanelFields, settingsChanges } from './devPanelFields'
import {
  ProjectPanelEditor,
  useProjectEditorHosts,
} from './ProjectPanelEditors'
import {
  applyProjectPalette,
  projectPalette,
  type ProjectId,
} from './projectPalette'

const subscribeToHydration = () => () => {}
const clientSnapshot = () => true
const serverSnapshot = () => false

export function OnePagerDevelopment({
  projects,
  descriptions,
  ...props
}: OnePagerProps & { descriptions: Record<string, string> }) {
  // Hydrate the published captions before adding controls or restoring drafts.
  const hydrated = useSyncExternalStore(
    subscribeToHydration,
    clientSnapshot,
    serverSnapshot,
  )
  const [readiness] = useState(createPanelReadiness)
  // One owner survives viewer and toolbar remounts. Restore before revealing the page.
  const [design, setDesign] =
    useState<ReturnType<typeof createPortfolioDesign>>()
  const [overrides, setOverrides] = useState<Record<string, string>>({})
  useLayoutEffect(() => {
    const controls = createPortfolioDesign(document.documentElement)
    const sync = () => setOverrides(controls.getChanges())
    const unsubscribe = controls.subscribe(sync)
    setDesign(controls)
    sync()
    return () => {
      unsubscribe()
      controls.dispose()
    }
  }, [])
  const isLoading = useSyncExternalStore(
    readiness.subscribe,
    () => readiness.isLoading,
    clientSnapshot,
  )
  const store = useMemo(
    () => createNoteDraftStore(projects, descriptions, readiness),
    [projects, descriptions, readiness],
  )
  const drafts = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getServerSnapshot,
  )
  // Fast Refresh rebuilds this memo so newly added controls pick up their defaults.
  const cards = useMemo(() => createCardStore(), [])
  const preferences = useSyncExternalStore(
    cards.subscribe,
    cards.getSnapshot,
    cards.getServerSnapshot,
  )
  const mediaStore = useMemo(() => createMediaDraftStore(projects), [projects])
  const mediaDrafts = useSyncExternalStore(
    mediaStore.subscribe,
    mediaStore.getSnapshot,
    mediaStore.getServerSnapshot,
  )
  const mediaProjects = useMemo(
    () => mediaStore.apply(projects, mediaDrafts),
    [mediaStore, projects, mediaDrafts],
  )
  const annotations = useMemo(
    () => annotationTuningTargets(mediaProjects, mediaStore, store.labelSource),
    [mediaProjects, mediaStore, store],
  )
  // Reordering slides also reorders their annotations. Only a change in
  // target membership should replace the open popup and its focused control.
  const catalogKey = JSON.stringify(annotations.map((item) => item.id).sort())
  const currentAnnotations = useEffectEvent(() => annotations)
  const [catalog, setCatalog] = useState<{
    key: string
    projects: MosaicProject[]
    tuning: ReturnType<typeof createPortfolioTuning>
  }>()
  const tuning = catalog?.tuning
  const { hosts: editorHosts, mount: mountEditor } = useProjectEditorHosts()
  // Adding or removing a note must not dispose the Tune popup that owns its form.
  const nextCatalogKey =
    editorHosts.some((host) => host.editor === 'annotation') &&
    catalog?.projects === projects
      ? catalog.key
      : catalogKey
  useEffect(() => {
    if (!hydrated) return
    // Start the picker in the restored order and keep authored values for resets.
    const ordered = projects.map((project) => ({
      ...project,
      media: mediaStore.orderedMedia(project),
    }))
    const tuning = createPortfolioTuning(
      ordered,
      currentAnnotations(),
      readiness,
      (project) =>
        projectPanelFields(
          project,
          mediaStore,
          cards,
          mountEditor,
          store.getSnapshot,
        ),
      store.labelSource,
      mountEditor,
    )
    setCatalog({ key: nextCatalogKey, projects, tuning })
    return () => tuning.dispose()
  }, [
    hydrated,
    projects,
    nextCatalogKey,
    readiness,
    mediaStore,
    cards,
    mountEditor,
    store,
  ])
  useLayoutEffect(() => {
    // Child refs have now applied this catalog to the restored, draft-backed DOM.
    if (
      hydrated &&
      catalog?.key === catalogKey &&
      catalog.projects === projects
    )
      readiness.finishInitialRender()
  }, [hydrated, catalog, catalogKey, projects, readiness])
  const themedProjects = useMemo(
    () =>
      mediaProjects.map((project) => {
        const draft = preferences.projectThemes[project.id as ProjectId]
        return draft ? applyProjectPalette(project, draft) : project
      }),
    [mediaProjects, preferences.projectThemes],
  )
  const themeOverrides = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(preferences.projectThemes).map(([id, draft]) => [
          id,
          projectPalette(id as ProjectId, draft).colors,
        ]),
      ),
    [preferences.projectThemes],
  )
  const editable = useMemo(
    () =>
      themedProjects.map((project) => {
        const copy = store.comparisonCopy(project, drafts)
        const title = drafts[captionKey(project.id, 'title')]
        return title === undefined
          ? copy
          : { ...copy, title: metadataText(title) || project.title }
      }),
    [themedProjects, store, drafts],
  )
  const headline = drafts[introDraftKey] ?? introHeadline
  const biography = drafts[biographyDraftKey] ?? biographySource
  const panel = {
    design,
    readiness,
    cards,
    tuning,
    changes: {
      ...settingsChanges(
        preferences,
        mergeMediaChanges(
          store.changes(drafts),
          mediaStore.changes(mediaDrafts),
        ),
      ),
      ...(Object.keys(overrides).length && { design: overrides }),
    },
  }
  function renderTools(viewer?: ViewerAuthoring) {
    return (
      <div
        {...stopNavigationEventsPropagation()}
        onKeyDown={(event) => {
          // Let Escape from a portaled field reach the Tune popup's dismissal handler.
          if (event.key !== 'Escape' || !isTuningPopupTarget(event.target))
            event.stopPropagation()
        }}
      >
        <DevPanel {...panel} viewer={Boolean(viewer)} />
        <PageCopyContext.Provider value={null}>
          {editorHosts.map((host) => {
            const project =
              viewer?.project ??
              editable.find((item) => item.id === host.projectId)
            if (project?.id !== host.projectId) return null
            return (
              <ProjectPanelEditor
                key={host.node.dataset.fieldId}
                host={host}
                project={project}
                mediaStore={mediaStore}
                viewer={viewer}
                drafts={drafts}
              />
            )
          })}
        </PageCopyContext.Provider>
      </div>
    )
  }
  function editCaption(
    owner: string,
    field: 'title' | 'category' | 'summary',
    published: string,
    label: string,
  ) {
    const key = captionKey(owner, field)
    const markdown = drafts[key] ?? published
    return (
      <InlineNote
        compact
        inline={field !== 'summary'}
        targetId={field === 'title' ? undefined : key}
        label={label}
        source={markdown}
        preview={markdown}
        change={(value) => store.change(key, value)}
      />
    )
  }
  return (
    <PageCopyContext.Provider
      value={
        hydrated
          ? {
              tuning,
              projectGroups: store.projectGroups(drafts),
              text(field, render, editable) {
                const key = pageCopyKey(field)
                const value = drafts[key] ?? pageCopy[field]
                if (!editable)
                  return value.trim()
                    ? render(value)
                    : `Edit ${pageCopy[field]}`
                return (
                  <InlineNote
                    compact
                    inline
                    targetId={field === 'viewed' ? key : undefined}
                    label={`Edit ${pageCopy[field]}`}
                    source={value}
                    preview={value}
                    change={(text) => store.change(key, text)}
                  >
                    {render(value)}
                  </InlineNote>
                )
              },
              action(key, source, label, render) {
                return (
                  <InlineActionLabel
                    source={source}
                    targetId={key}
                    label={label}
                    value={drafts[key] ?? source}
                    change={(text) => store.change(key, text)}
                    render={render}
                  />
                )
              },
            }
          : null
      }
    >
      <MotionPreview value={overrides}>
        <OnePager
          {...props}
          {...preferences}
          panelLoading={isLoading}
          projects={editable}
          themeOverrides={themeOverrides}
          introAccent={overrides['--portfolio-red-600']}
          introLight={overrides['--portfolio-surface-light']}
          introDark={overrides['--portfolio-intro-dark']}
          biography={
            drafts[biographyDraftKey] === undefined
              ? props.biography
              : transformPortfolioMarkdown(biography)
          }
          renderCaption={
            hydrated
              ? (project, group) => ({
                  title: editCaption(
                    project.id,
                    'title',
                    project.title,
                    `Edit ${project.title} title`,
                  ),
                  category: editCaption(
                    group.id,
                    'category',
                    group.title,
                    `Edit category for ${project.title}`,
                  ),
                  summary: editCaption(
                    project.id,
                    'summary',
                    project.summary,
                    `Edit ${project.title} description`,
                  ),
                })
              : undefined
          }
          toolbar={renderTools()}
          viewerTools={renderTools}
          renderDetailTitle={(project, media, phase, fallback) => {
            const key = slideTitleKey(project.id, media.id, phase)
            const source = drafts[key] ?? slideTitleSource(media, phase)
            return {
              targetId: key,
              title: projectSlideTitle(media, phase, source),
              editor: (finish, click) => (
                <InlineCopyEditor
                  selectOnFocus
                  key={key}
                  label={`Edit ${project.title} ${fallback} title`}
                  source={source}
                  caret={click && copyCaretAtClick(click, source)}
                  change={(text) => store.change(key, text)}
                  finish={finish}
                />
              ),
            }
          }}
          biographyEditor={
            hydrated
              ? (preview) => (
                  <InlineNote
                    targetId={biographyDraftKey}
                    label="Edit biography"
                    source={biography}
                    preview={biography}
                    change={(value) => store.change(biographyDraftKey, value)}
                    compact
                  >
                    {preview}
                  </InlineNote>
                )
              : undefined
          }
          headlineEditor={
            <InlineNote
              compact
              label="Edit intro headline"
              source={headline}
              preview={headline}
              change={(value) => store.change(introDraftKey, value)}
            />
          }
          renderAnnotation={(project, media, scope, note) => {
            const target = annotationTarget(
              project.id,
              media.id,
              scope,
              note.id,
            )
            const change = (field: 'title' | 'markdown', value: string) =>
              mediaStore.changeAnnotationText(
                project.id,
                media.id,
                scope,
                note.id,
                field,
                value,
              )
            return {
              targetId: `${target}/title`,
              openPanel: tuning?.hasTarget(`${target}/title`)
                ? (heading) => tuning.select(`${target}/title`, heading)
                : undefined,
              editor: (finish, click) => (
                <InlineCopyEditor
                  selectOnFocus
                  label="Edit annotation title"
                  source={note.title}
                  caret={click && copyCaretAtClick(click, note.title)}
                  change={(text) => change('title', text)}
                  finish={finish}
                />
              ),
              body: (
                <InlineNote
                  targetId={`${target}/markdown`}
                  label={`Edit ${note.title} annotation`}
                  source={note.markdown}
                  preview={note.markdown}
                  change={(text) => change('markdown', text)}
                />
              ),
            }
          }}
          renderNote={(project, media, state) => {
            const note = store.note(
              project.id,
              media.id,
              media.comparison ? state : 'markdown',
            )
            const draft = drafts[note.key]
            const markdown = draft ?? note.published
            return {
              markdown,
              editor: (
                <InlineNote
                  targetId={note.key}
                  label={`Edit ${project.title} Notes`}
                  source={draft ?? note.source}
                  preview={markdown}
                  change={(text) => store.change(note.key, text)}
                />
              ),
            }
          }}
        />
      </MotionPreview>
    </PageCopyContext.Provider>
  )
}
