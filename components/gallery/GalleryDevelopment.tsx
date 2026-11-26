'use client'

import { useMemo, useState, useSyncExternalStore } from 'react'
import { Gallery, type GalleryProps } from './Gallery'
import {
  DEFAULT_GALLERY_MEDIA_MODE,
  DEFAULT_GALLERY_PRESET,
  galleryPresets,
  type GalleryMediaMode,
  type GalleryPreset,
  type GallerySettings,
} from './settings'
import { MosaicAdjustmentPanel } from '../mosaic/MosaicAdjustmentPanel'
import {
  AdjustmentInput,
  AdjustmentSelect,
} from '../mosaic/MosaicAdjustmentField'
import { AdjustmentButton } from '../mosaic/MosaicAdjustmentButton'
import styles from '../mosaic/MosaicAdjustmentToolbar.module.css'
import galleryStyles from './Gallery.module.css'
import { createComparisonDraftStore } from './comparisonDrafts'
import {
  ShelfComparisonEditor,
  ComparisonCopyEditor,
  ViewerDevPanel,
} from './ComparisonCopyEditor'
import type { ReactNode, ComponentProps } from 'react'
import { createNotesPositionStore, applyNotesPositions } from './notesDrafts'
import { GalleryNotesEditor } from './GalleryNotesEditor'

const presetNames = Object.keys(galleryPresets) as GalleryPreset[]
const fields: {
  key: keyof GallerySettings
  label: string
  min: number
  max: number
  step: number
}[] = [
  { key: 'height', label: 'Height', min: 160, max: 640, step: 10 },
  { key: 'gap', label: 'Gap', min: 16, max: 120, step: 2 },
  { key: 'angle', label: 'Angle', min: 0, max: 55, step: 1 },
  { key: 'thickness', label: 'Thickness', min: 2, max: 24, step: 1 },
  { key: 'tilt', label: 'Pointer tilt', min: 0, max: 12, step: 1 },
  { key: 'hoverScale', label: 'Hover scale', min: 1, max: 1.12, step: 0.01 },
  {
    key: 'inactiveOpacity',
    label: 'Other cards’ opacity',
    min: 0.1,
    max: 1,
    step: 0.02,
  },
]
type Preferences = {
  preset: GalleryPreset
  mode: GalleryMediaMode
  settings: Record<GalleryPreset, GallerySettings>
}
function defaults(): Preferences {
  return {
    preset: DEFAULT_GALLERY_PRESET,
    mode: DEFAULT_GALLERY_MEDIA_MODE,
    settings: Object.fromEntries(
      presetNames.map(name => [name, { ...galleryPresets[name].settings }]),
    ) as Preferences['settings'],
  }
}
function readPreferences(storageKey: string) {
  const result = defaults()
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null')
    if (!saved || typeof saved !== 'object') return result
    if (presetNames.includes(saved.preset)) result.preset = saved.preset
    if (saved.mode === 'stills' || saved.mode === 'segments')
      result.mode = saved.mode
    for (const name of presetNames) {
      for (const field of fields) {
        const value = saved.settings?.[name]?.[field.key]
        if (typeof value === 'number' && Number.isFinite(value))
          result.settings[name][field.key] = Math.max(
            field.min,
            Math.min(field.max, value),
          )
      }
    }
  } catch {
    /* Unavailable or old browser storage falls back to the preset. */
  }
  return result
}
const entryRef = () => {}

function createPreferenceStore(storageKey: string) {
  const serverSnapshot = defaults()
  let snapshot: Preferences | undefined
  const listeners = new Set<() => void>()
  return {
    getServerSnapshot: () => serverSnapshot,
    getSnapshot: () => (snapshot ??= readPreferences(storageKey)),
    subscribe(listener: () => void) {
      listeners.add(listener)
      const storage = (event: StorageEvent) => {
        if (event.key !== storageKey && event.key !== null) return
        snapshot = readPreferences(storageKey)
        listener()
      }
      window.addEventListener('storage', storage)
      return () => {
        listeners.delete(listener)
        window.removeEventListener('storage', storage)
      }
    },
    change(next: Preferences) {
      snapshot = next
      try {
        localStorage.setItem(storageKey, JSON.stringify(next))
      } catch {
        /* Live controls remain available when storage is unavailable. */
      }
      listeners.forEach(listener => listener())
    },
  }
}

function GalleryDevPanel({
  preferences,
  change,
  children,
  vertical = false,
}: {
  vertical?: boolean
  preferences: Preferences
  change: (preferences: Preferences) => void
  children?: ReactNode
}) {
  const { preset, mode, settings } = preferences
  return (
    <MosaicAdjustmentPanel
      editing={false}
      projectEditor={false}
      entryRef={entryRef}
    >
      <div className={styles.row}>
        {!vertical ? (
          <AdjustmentSelect
            label="Shelf"
            value={preset}
            onChange={event =>
              change({
                ...preferences,
                preset: event.target.value as GalleryPreset,
              })
            }
          >
            {presetNames.map(name => (
              <option
                key={name}
                value={name}
              >
                {galleryPresets[name].label}
              </option>
            ))}
          </AdjustmentSelect>
        ) : null}
        <AdjustmentSelect
          label="Media"
          value={mode}
          onChange={event =>
            change({
              ...preferences,
              mode: event.target.value as GalleryMediaMode,
            })
          }
        >
          <option value="stills">Stills</option>
          <option value="segments">Segments</option>
        </AdjustmentSelect>
      </div>
      <div className={styles.row}>
        {fields
          .filter(
            field =>
              !vertical || (field.key !== 'gap' && field.key !== 'height'),
          )
          .map(field => (
            <AdjustmentInput
              key={field.key}
              label={`${field.label} · ${settings[preset][field.key]}`}
              type="range"
              className={galleryStyles.tuningRange}
              min={field.min}
              max={field.max}
              step={field.step}
              value={settings[preset][field.key]}
              onChange={event => {
                const value = event.target.valueAsNumber
                if (!Number.isFinite(value)) return
                change({
                  ...preferences,
                  settings: {
                    ...settings,
                    [preset]: {
                      ...settings[preset],
                      [field.key]: Math.max(
                        field.min,
                        Math.min(field.max, value),
                      ),
                    },
                  },
                })
              }}
            />
          ))}
      </div>
      <AdjustmentButton
        onClick={() =>
          change({
            ...preferences,
            settings: {
              ...settings,
              [preset]: { ...galleryPresets[preset].settings },
            },
          })
        }
      >
        {vertical ? 'Reset cards' : 'Reset this shelf'}
      </AdjustmentButton>
      {children}
    </MosaicAdjustmentPanel>
  )
}

export function GalleryDevelopment(props: GalleryProps) {
  const [drafts] = useState(() => createComparisonDraftStore(props.projects))
  const projects = useSyncExternalStore(
    drafts.subscribe,
    drafts.getSnapshot,
    drafts.getServerSnapshot,
  )
  return (
    <GalleryDevelopmentControls
      {...props}
      projects={projects}
      changeComparison={(project, field, value) =>
        drafts.change(project.id, {
          ...project.comparisonBlurbs!,
          [field]: value,
        })
      }
    />
  )
}

export function GalleryDevelopmentControls({
  namespace = 'portfolio.gallery',
  vertical = false,
  renderGallery,
  changeComparison,
  notesExport,
  ...props
}: GalleryProps & {
  namespace?: string
  vertical?: boolean
  renderGallery?: (props: ComponentProps<typeof Gallery>) => ReactNode
  changeComparison: ComponentProps<typeof ShelfComparisonEditor>['change']
  notesExport?: ReactNode
}) {
  const [store] = useState(() => createPreferenceStore(`${namespace}.v1`))
  const [notes] = useState(() =>
    createNotesPositionStore(`${namespace}.notes-positions.v1`),
  )
  const positions = useSyncExternalStore(
    notes.subscribe,
    notes.getSnapshot,
    notes.getServerSnapshot,
  )
  const projects = useMemo(
    () => applyNotesPositions(props.projects, positions),
    [props.projects, positions],
  )
  const preferences = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getServerSnapshot,
  )
  const galleryProps: ComponentProps<typeof Gallery> = {
    ...props,
    projects,
    preset: vertical ? 'straight' : preferences.preset,
    mode: preferences.mode,
    settings: preferences.settings[vertical ? 'straight' : preferences.preset],
    toolbar: (
      <GalleryDevPanel
        preferences={{
          ...preferences,
          preset: vertical ? 'straight' : preferences.preset,
        }}
        change={store.change}
        vertical={vertical}
      >
        {notesExport}
        <GalleryNotesEditor
          projects={projects}
          drafts={positions}
          change={notes.change}
        />
        <ShelfComparisonEditor
          projects={projects}
          change={changeComparison}
        />
      </GalleryDevPanel>
    ),
    viewerTools: (project, controls) =>
      controls || notesExport ? (
        <ViewerDevPanel>
          {notesExport}
          {controls && (
            <ComparisonCopyEditor
              project={project}
              change={changeComparison}
              value={controls.value}
              preview={controls.change}
            />
          )}
        </ViewerDevPanel>
      ) : null,
  }
  return renderGallery ? (
    renderGallery(galleryProps)
  ) : (
    <Gallery {...galleryProps} />
  )
}
