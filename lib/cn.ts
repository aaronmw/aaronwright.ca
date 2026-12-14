import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

const merge = extendTailwindMerge({
  extend: {
    theme: {
      spacing: [
        'logo',
        'logo-half',
        'stroke',
        'stroke-double',
        'stroke-half',
        'control',
        'section',
        'viewer',
        'project-gap',
        'face',
        'page',
        'paragraph',
      ],
      'font-weight': ['heading', 'copy'],
      leading: ['copy'],
      text: [
        'project-heading',
        'section-heading',
        'display-heading',
        'copy',
        'category',
      ],
    },
  },
})

export function cn(...classes: ClassValue[]) {
  return merge(clsx(classes))
}
