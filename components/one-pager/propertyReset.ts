import type { ActionField, BaseField } from '@aaronmw/dev-panel'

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
