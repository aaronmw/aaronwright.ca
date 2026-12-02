import type { Field } from '@aaronmw/dev-panel'
import { defaultDividerAngle, defaultDividerHitboxWidth } from '../comparison/types'
import type { NoteChanges } from './noteDrafts'
import {
  defaultCardSettings,
  defaultPhaseTransitionSeconds,
  defaultOpeningRevealSeconds,
  type GallerySettings,
} from '../gallery/settings'
import {
  cardFields,
  changedCardSettings,
  phaseTransitionField,
  openingRevealField,
  dividerHitboxField,
  dividerAngleField,
  type CardPreferences,
  type createCardStore,
} from './cardPreferences'

export type PanelProps = {
  changes: string
  cards: ReturnType<typeof createCardStore>
  viewer?: boolean
}

export function serializeSettingsChanges(
  preferences: CardPreferences,
  text: NoteChanges,
) {
  const cards = changedCardSettings(preferences)
  const viewer = {
    ...(preferences.openingRevealSeconds !== defaultOpeningRevealSeconds && {
      openingRevealSeconds: preferences.openingRevealSeconds,
    }),
    ...(preferences.phaseTransitionSeconds !== defaultPhaseTransitionSeconds && {
      phaseTransitionSeconds: preferences.phaseTransitionSeconds,
    }),
    ...(preferences.dividerAngle !== defaultDividerAngle && { dividerAngle: preferences.dividerAngle }),
    ...(preferences.dividerHitboxWidth !== defaultDividerHitboxWidth && {
      dividerHitboxWidth: preferences.dividerHitboxWidth,
    }),
  }
  const patch = {
    ...(Object.keys(cards).length && { cards }),
    ...(Object.keys(viewer).length && { viewer }),
    ...text,
  }
  return Object.keys(patch).length ? JSON.stringify(patch, null, 2) : ''
}

export function devPanelFields({ cards, viewer }: PanelProps): Field[] {
  if (viewer) {
    return [phaseTransitionField, dividerHitboxField, dividerAngleField, openingRevealField].map((field): Field => ({
      ...field,
      kind: 'number',
      get: () => cards.getSnapshot()[field.id],
      set: value => cards.change({ ...cards.getSnapshot(), [field.id]: value }),
    }))
  }
  function setCardSetting<K extends keyof GallerySettings>(
    key: K,
    value: GallerySettings[K],
  ) {
    const current = cards.getSnapshot()
    cards.change({
      ...current,
      settings: { ...current.settings, [key]: value },
    })
  }
  return [
    {
      kind: 'group',
      id: 'cards',
      label: 'Cards',
      fields: [
        {
          kind: 'choice',
          id: 'media',
          label: 'Media',
          choices: [
            { value: 'stills', label: 'Stills' },
            { value: 'segments', label: 'Segments' },
          ],
          get: () => cards.getSnapshot().mode,
          set: mode =>
            cards.change({
              ...cards.getSnapshot(),
              mode: mode === 'segments' ? mode : 'stills',
            }),
        },
        ...cardFields.map((field): Field => {
          const { key, label } = field
          if (key === 'redesignHoverAnimation')
            return {
              kind: 'toggle',
              id: key,
              label,
              get: () => cards.getSnapshot().settings[key],
              set: value => setCardSetting(key, value),
            }
          return {
            ...field,
            kind: 'number',
            id: key,
            get: () => cards.getSnapshot().settings[key],
            set: value => setCardSetting(key, value),
          }
        }),
      ],
      actions: [
        {
          kind: 'action',
          id: 'reset-cards',
          label: 'Reset cards',
          run: () =>
            cards.change({
              ...cards.getSnapshot(),
              settings: defaultCardSettings,
            }),
        },
      ],
    },
  ]
}
