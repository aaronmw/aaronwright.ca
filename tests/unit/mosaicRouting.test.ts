import { describe, expect, it, vi } from 'vitest'
import { mosaicProjects } from '@/lib/mosaic'
import {
  legacyMosaicRedirectUrl,
  mosaicUrl,
  readMosaicLocation,
  writeMosaicLocation,
} from '@/components/mosaic/routing'

describe('canonical mosaic URLs', () => {
  it.each(mosaicProjects.filter(project => !project.about))(
    'round trips $slug without changing the internal ID',
    project => {
      const path = mosaicUrl(project)
      expect(readMosaicLocation(path, mosaicProjects)).toEqual({
        project,
        index: 0,
      })
      expect(path).toBe(
        `/work/${project.slug === 'nextphrase-dot-app' ? 'nextphrase' : project.slug}`,
      )
    },
  )

  it('preserves repeated unrelated values and removes obsolete viewer parameters', () => {
    const project = mosaicProjects.find(item => item.slug === 'loopio')!
    const search =
      '?project=nextphrase&slide=intro&modal=image&zoom=image&tag=a%26b&tag=design+systems&empty='
    expect(mosaicUrl(project, search)).toBe(
      '/work/loopio?tag=a%26b&tag=design+systems&empty=',
    )
    expect(mosaicUrl(undefined, search)).toBe(
      '/?tag=a%26b&tag=design+systems&empty=',
    )
  })

  it('keeps switches in one viewer history entry and preserves the original return behavior', () => {
    const first = mosaicProjects.find(item => item.id === 'loopio')!
    const second = { ...mosaicProjects.find(item => item.id === 'radio-app')!, pageTitle: 'Radio App | Aaron M. Wright' }
    const initial = { portfolioScrollY: 360 }
    const history = { state: initial, pushState: vi.fn(), replaceState: vi.fn() }
    vi.stubGlobal('window', { history, location: { search: '?tag=tools&slide=old' } })
    vi.stubGlobal('document', { title: '' })
    try {
      writeMosaicLocation(first, 'open')
      const viewerState = { ...initial, mosaicViewer: '/work' }
      expect(history.pushState).toHaveBeenCalledWith(viewerState, '', '/work/loopio?tag=tools')
      history.state = viewerState
      writeMosaicLocation(second, 'switch')
      expect(history.replaceState).toHaveBeenCalledWith(viewerState, '', '/work/radio-app?tag=tools')
      expect(document.title).toBe(second.pageTitle)
      // A direct visit must not acquire a Back target that was never pushed.
      history.state = initial
      writeMosaicLocation(first, 'switch')
      expect(history.replaceState).toHaveBeenLastCalledWith(initial, '', '/work/loopio?tag=tools')
      expect(history.pushState).toHaveBeenCalledTimes(1)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it.each([
    '/work',
    '/work/missing',
    '/work/loopio/missing',
    '/elsewhere/loopio',
    '/work/%',
  ])('rejects non-project location %s', path => {
    expect(readMosaicLocation(path, mosaicProjects)).toBeNull()
  })
})

describe('legacy mosaic redirects', () => {
  it('converts query viewers directly to canonical paths', () => {
    expect(
      legacyMosaicRedirectUrl(
        {
          project: 'nextphrase-dot-app',
          slide: 'intro',
          tag: ['one', 'two'],
          modal: 'image',
          zoom: 'image',
        },
        mosaicProjects,
      ),
    ).toBe('/work/nextphrase?tag=one&tag=two')
    expect(
      legacyMosaicRedirectUrl({ project: 'nextphrase' }, mosaicProjects),
    ).toBe('/work/nextphrase')
  })
  it('removes obsolete parameters for ordinary entry', () => {
    expect(
      legacyMosaicRedirectUrl({ slide: 'intro', empty: '' }, mosaicProjects),
    ).toBe('/?empty=')
    expect(legacyMosaicRedirectUrl({}, mosaicProjects)).toBe('/')
  })
  it('signals unknown projects so the route can return 404', () => {
    expect(
      legacyMosaicRedirectUrl({ project: 'missing' }, mosaicProjects),
    ).toBeNull()
  })
})
