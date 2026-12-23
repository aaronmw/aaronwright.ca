import type { ActionField, BaseField } from '@aaronmw/dev-panel'

/** A browser without storage can still reset in-memory edits. If a saved
 * edit can't be removed, let the panel report the failure and offer a retry. */
export function removeSavedOverrides(keys: readonly string[]) {
  let storage: Storage | undefined
  try {
    storage = globalThis.localStorage
  } catch {
    return
  }
  if (!storage) return
  try {
    for (const key of keys) {
      if (storage.getItem(key) !== null) storage.removeItem(key)
    }
  } catch {
    throw new Error('Couldn’t clear all saved edits. Check site storage and try Reset again.')
  }
}

export function propertyReset(
  field: Pick<BaseField, 'id' | 'label' | 'shortLabel'>,
  disabled: () => boolean,
  run: () => void,
): ActionField {
  return {
    kind: 'action', id: `reset-${field.id}`, resets: field.id,
    label: `Reset ${field.shortLabel ?? field.label}`, disabled, run,
  }
}
