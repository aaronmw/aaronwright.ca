import {
  createButtonFaceControl,
  type ButtonFace,
  type CopySource,
  type ButtonIcon,
  type ButtonIconKit,
} from '@aaronmw/dev-panel/element-tuning'
import profiles from './buttonIconCatalog.json'

const byName = new Map<string, Set<string>>()
const styles = new Map<string, ButtonIconKit['styles'][number]>()
for (const [profile, names] of Object.entries(profiles)) {
  const pairs = new Set(profile.split(' '))
  for (const pair of profile.split(' ')) {
    const [family, weight] = pair.split('/')
    styles.set(pair, { family, weight })
  }
  for (const name of names.split(' ')) {
    const existing = byName.get(name)
    byName.set(name, existing ? new Set(Array.from(existing).concat(Array.from(pairs))) : pairs)
  }
}

const names = Array.from(byName.keys())
const choose = <T>(items: T[]) => items[Math.floor(Math.random() * items.length)]
export const portfolioButtonKit: ButtonIconKit = {
  styles: Array.from(styles.values()),
  has({ name, family, weight }) {
    return byName.get(name)?.has(family + '/' + weight) ?? false
  },
  random(): ButtonIcon {
    const name = choose(names)
    return { name, ...styles.get(choose(Array.from(byName.get(name)!)))! }
  },
}

export function buttonFaceControl(face: ButtonFace, label?: CopySource | string) {
  return createButtonFaceControl({
    default: face,
    kit: portfolioButtonKit,
    ...(typeof label === 'string' ? { labelPattern: label } : { labelSource: label }),
    apply(element, detail) {
      element.dispatchEvent(new CustomEvent('portfolio-button-face', { detail }))
    },
    editLabel(element) {
      const editor = element.querySelector<HTMLElement>('[data-inline-copy-editor]')
      if (editor) editor.focus()
      else element.dispatchEvent(new Event('portfolio-edit-label'))
    },
  })
}
