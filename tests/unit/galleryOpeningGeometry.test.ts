import { afterEach, expect, it, vi } from 'vitest'
import { galleryOpeningGeometry } from '@/components/gallery/openingGeometry'

afterEach(() => vi.unstubAllGlobals())

it('captures the crop and perspective in viewport pixels before applying the visible tilt', () => {
  const bounds = { left: 10, top: 30, width: 300, height: 150 }
  const slot = {
    getBoundingClientRect: () => ({ ...bounds, toJSON: () => bounds }),
    width: '400px',
    perspective: '1200px',
  }
  const transform = 'matrix3d(0.98,0,-0.2,0,0,1,0,0,0.2,0,0.98,0,0,0,0,1)'
  const tile = { parentElement: { transform }, closest: () => slot }
  const media = { left: '-20px', top: '10px', width: '440px', height: '180px' }
  vi.stubGlobal('getComputedStyle', (element: unknown) => element)

  expect(galleryOpeningGeometry(tile as unknown as HTMLElement, media as unknown as HTMLElement)).toEqual({
    tile: bounds,
    media: { left: -5, top: 37.5, width: 330, height: 135 },
    pose: { transform, perspective: 900 },
  })
})

it('uses the ordinary flat snapshot for a reduced-motion card', () => {
  const tile = { parentElement: { transform: 'none' }, closest: () => ({}) }
  vi.stubGlobal('getComputedStyle', (element: unknown) => element)
  expect(galleryOpeningGeometry(tile as unknown as HTMLElement, {} as HTMLElement)).toBeUndefined()
})
