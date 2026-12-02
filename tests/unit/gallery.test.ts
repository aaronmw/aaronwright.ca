import { expect, it } from 'vitest'
import { galleryMediaActive } from '@/components/gallery/settings'

it('only plays the active visible still, or all visible segments', () => {
  expect(galleryMediaActive('stills', true, 2, 2)).toBe(true)
  expect(galleryMediaActive('stills', true, 1, 2)).toBe(false)
  expect(galleryMediaActive('segments', true, 1, 2)).toBe(true)
  expect(galleryMediaActive('segments', false, 2, 2)).toBe(false)
  expect(galleryMediaActive('stills', false, 2, 2)).toBe(false)
})
