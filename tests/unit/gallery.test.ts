import { describe, expect, it } from 'vitest'
import { createGalleryDrag } from '@/components/gallery/drag'
import {
  activeGalleryIndex,
  galleryMediaActive,
} from '@/components/gallery/settings'
import {
  legacyMosaicRedirectUrl,
  mosaicUrl,
  readMosaicLocation,
} from '@/components/mosaic/routing'
import { mosaicProjects } from '@/lib/mosaic'

describe('gallery route isolation', () => {
  it.each(mosaicProjects)(
    'round trips $slug without capturing the work route',
    project => {
      const path = mosaicUrl('/gallery', project, '?tag=one&tag=two&slide=old')
      expect(path).toContain('?tag=one&tag=two')
      expect(path).not.toContain('slide=')
      const pathname = path.split('?')[0]
      expect(readMosaicLocation(pathname, mosaicProjects, '/gallery')).toEqual({
        project,
        index: 0,
      })
      expect(readMosaicLocation(pathname, mosaicProjects)).toBeNull()
      expect(
        readMosaicLocation(
          mosaicUrl('/work', project),
          mosaicProjects,
          '/gallery',
        ),
      ).toBeNull()
    },
  )
  it('keeps legacy query cleanup inside the selected layout', () => {
    const search = {
      project: 'nextphrase-dot-app',
      slide: 'old',
      tag: ['one', 'two'],
    }
    expect(legacyMosaicRedirectUrl(search, mosaicProjects, '/gallery')).toBe(
      '/gallery/nextphrase?tag=one&tag=two',
    )
    expect(legacyMosaicRedirectUrl(search, mosaicProjects)).toBe(
      '/work/nextphrase?tag=one&tag=two',
    )
    expect(
      readMosaicLocation('/gallery/%', mosaicProjects, '/gallery'),
    ).toBeNull()
    expect(
      readMosaicLocation('/gallery/loopio/extra', mosaicProjects, '/gallery'),
    ).toBeNull()
  })
})

describe('gallery playback eligibility', () => {
  it('hands playback back through keyboard focus, hover, and center, including index zero', () => {
    expect(activeGalleryIndex(3, 2, 0)).toBe(0)
    expect(activeGalleryIndex(3, 2, null)).toBe(2)
    expect(activeGalleryIndex(3, null, null)).toBe(3)
  })
  it('only plays the active visible still, or all visible segments', () => {
    expect(galleryMediaActive('stills', true, 2, 2)).toBe(true)
    expect(galleryMediaActive('stills', true, 1, 2)).toBe(false)
    expect(galleryMediaActive('segments', true, 1, 2)).toBe(true)
    expect(galleryMediaActive('segments', false, 2, 2)).toBe(false)
    expect(galleryMediaActive('stills', false, 2, 2)).toBe(false)
  })
})

describe('gallery drag ownership', () => {
  it('preserves clicks within the threshold and suppresses only the click after a drag', () => {
    const drag = createGalleryDrag()
    drag.start(1, 100, 200)
    expect(drag.move(1, 106)).toBeNull()
    expect(drag.end(1)).toBe(false)
    expect(drag.consumeClick()).toBe(false)
    drag.start(2, 100, 200)
    expect(drag.move(2, 107)).toBe(193)
    expect(drag.move(2, 70)).toBe(230)
    expect(drag.end(2)).toBe(true)
    expect(drag.consumeClick()).toBe(true)
    expect(drag.consumeClick()).toBe(false)
  })
  it('ignores other pointers and cancels cleanly before a new gesture', () => {
    const drag = createGalleryDrag()
    expect(drag.start(1, 100, 0)).toBe(true)
    expect(drag.start(2, 40, 0)).toBe(false)
    expect(drag.move(2, 10)).toBeNull()
    expect(drag.end(2)).toBe(false)
    expect(drag.pointerId).toBe(1)
    drag.move(1, 80)
    expect(drag.end()).toBe(true)
    expect(drag.pointerId).toBeNull()
    expect(drag.end()).toBe(false)
    drag.start(3, 20, 20)
    expect(drag.consumeClick()).toBe(false)
    expect(drag.move(3, 0)).toBe(40)
  })
})
