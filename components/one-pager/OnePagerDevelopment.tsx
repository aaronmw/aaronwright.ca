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
import { createPanelReadiness } from '@aaronmw/dev-panel'
import { OnePager, type OnePagerProps } from './OnePager'
import { InlineNote, InlineCopyEditor } from './InlineNote'
import { createAcronymReporter } from './acronymWarnings'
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
import { biographySource } from '@/lib/mosaicAboutCopy'
import { transformPortfolioMarkdown } from '@/lib/portfolioMarkdown'
import { InlineActionLabel } from './InlineActionLabel'
import { copyCaretAtClick } from './copyCaret'
import { PageCopyContext } from './PageCopy'
import { pageCopy, pageCopyKey } from './pageCopyFields'
import { introHeadline } from './introCopy'
import { DevPanel } from './DevPanel'
import { createMediaDraftStore, mergeMediaChanges } from './mediaDrafts'
import { createCardStore, sectionPaddingField } from './cardPreferences'
import { orderedProjects } from './projects'
import { annotationTuningTargets, createPortfolioTuning } from './elementTuning'
import { annotationTarget, isTuningPopupTarget } from './tuningTargets'
import { createPortfolioControls, settingsChanges } from './devPanelFields'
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
  useLayoutEffect(store.retireMergedDrafts, [store])
  // Fast Refresh rebuilds this memo so newly added controls pick up their defaults.
  const cards = useMemo(() => createCardStore(), [])
  const basePreferences = useSyncExternalStore(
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
  const baseProjects = useMemo(
    () => mediaStore.apply(projects, mediaDrafts),
    [mediaStore, projects, mediaDrafts],
  )
  const { hosts: editorHosts, mount: mountEditor } = useProjectEditorHosts()
  const [preview, setPreview] = useState<{
    controls: ReturnType<typeof createPortfolioControls>
    apply: ReturnType<ReturnType<typeof createPortfolioControls>['snapshot']>
    tokens: Record<string, string>
    designChanges: Record<string, string>
  }>()
  useLayoutEffect(() => {
    const controls = createPortfolioControls(
      document.documentElement, projects, cards, store, mediaStore, mountEditor,
    )
    const sync = () => setPreview({
      controls,
      apply: controls.snapshot(),
      tokens: controls.design.preview(),
      designChanges: controls.design.getChanges(),
    })
    const stopDesign = controls.design.subscribe(sync)
    const stopResponsive = controls.responsive.subscribe(sync)
    sync()
    return () => {
      stopResponsive()
      stopDesign()
      controls.dispose()
    }
  }, [projects, cards, store, mediaStore, mountEditor])
  const controls = preview?.controls
  const overrides = preview?.tokens ?? {}
  const { preferences, projects: mediaProjects, overridesPadding } = useMemo(
    () => preview?.apply(basePreferences, baseProjects) ??
      { preferences: basePreferences, projects: baseProjects, overridesPadding: false },
    [preview, basePreferences, baseProjects],
  )
  const reportAcronyms = useMemo(createAcronymReporter, [])
  useEffect(() => {
    if (!hydrated) return
    // Let draft restoration and bursts of typing settle before reporting.
    const timer = window.setTimeout(
      () => reportAcronyms(store.publishedMarkdown, drafts, mediaProjects),
      400,
    )
    return () => window.clearTimeout(timer)
  }, [hydrated, reportAcronyms, store, drafts, mediaProjects])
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
  // Adding or removing a note must not dispose the Tune popup that owns its form.
  const nextCatalogKey =
    editorHosts.some((host) => host.editor === 'annotation') &&
    catalog?.projects === projects
      ? catalog.key
      : catalogKey
  useEffect(() => {
    if (!hydrated || !controls) return
    // Start the picker in the restored order and keep authored values for resets.
    const groups = store.projectGroups(store.getSnapshot(), cards.getSnapshot().projectOrder)
    const ordered = orderedProjects(mediaStore.apply(projects, mediaStore.getSnapshot()), groups)
    const tuning = createPortfolioTuning(
      ordered,
      currentAnnotations(),
      readiness,
      controls,
      store.labelSource,
      mountEditor,
    )
    setCatalog({ key: nextCatalogKey, projects, tuning })
    return () => tuning.dispose()
  }, [
    controls,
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
  const projectGroups = useMemo(
    () => store.projectGroups(drafts, preferences.projectOrder),
    [store, drafts, preferences.projectOrder],
  )
  const editable = useMemo(
    () =>
      orderedProjects(themedProjects, projectGroups).map((project) => {
        const copy = store.comparisonCopy(project, drafts)
        const title = store.projectTitle(project.id, drafts)
        return title === project.title ? copy : { ...copy, title }
      }),
    [themedProjects, projectGroups, store, drafts],
  )
  useLayoutEffect(() => {
    tuning?.updateProjects(editable)
  }, [tuning, editable])
  const headline = drafts[introDraftKey] ?? introHeadline
  const biography = drafts[biographyDraftKey] ?? biographySource
  const panel = {
    controls,
    readiness,
    cards,
    notes: store,
    tuning,
    changes: {
      ...settingsChanges(
        basePreferences,
        mergeMediaChanges(
          store.changes(drafts),
          mediaStore.changes(mediaDrafts),
        ),
      ),
      ...(preview && Object.keys(preview.designChanges).length && { design: preview.designChanges }),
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
        <PageCopyContext.Provider value={null}>
          <DevPanel {...panel} viewer={Boolean(viewer)} />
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
              projectGroups,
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
                const button = tuning?.hasTarget(key) && tuning.buttonLabel(key)
                if (!button) return render(source)
                return (
                  <InlineActionLabel
                    source={button}
                    targetId={key}
                    label={label}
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
          sectionPadding={overridesPadding || preferences.sectionPadding !== sectionPaddingField.default
            ? preferences.sectionPadding : undefined}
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
                  title: editCaption(project.id, 'title', project.title, `Edit ${project.title} title`),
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
