import { expect } from '@playwright/test'

const project = 'informal-systems'
const projectPath = `/work/${project}`
const notesSelector = '.yarl__root [data-project-details-dock][data-expanded="true"]'
const biography = page => page.getByRole('region', { name: 'Biography', exact: true })
const beforeImage = page => page.locator('.yarl__slide_current')
  .getByRole('button', { name: 'Open before image fullscreen', exact: true })

export async function activate(locator, touch) {
  if (touch) await locator.tap()
  else await locator.click()
}

export async function inspectFullscreenImage(page, touch) {
  const image = page.locator('dialog[data-fullscreen-image][data-ready]')
  const fit = image.getByRole('button', { name: 'Zoom in', exact: true })
  await expect(fit).toBeVisible()
  const photo = image.locator('img.yarl__slide_image')
  await expect.poll(() => photo.evaluate(img => img.naturalWidth)).toBeGreaterThan(0)
  await expect(photo).toBeInViewport({ ratio: 0.99 })
  await activate(fit, touch)
  const zoomed = image.getByRole('button', { name: 'Return to project', exact: true })
  await expect(zoomed).toHaveAttribute('data-zoomed', 'true')
  return zoomed
}

export async function portfolioReady(page) {
  await page.waitForFunction(
    () => {
      const sections = document.querySelectorAll('[data-one-pager-project]')
      const portrait = document.querySelector('[data-one-pager-hero] img')
      return (
        document.fonts.status === 'loaded' &&
        !document.querySelector('[data-portfolio-loading]') &&
        portrait?.complete && portrait.naturalWidth > 0 &&
        sections.length === 9 &&
        Array.from(sections).every(section => {
          const card = section.querySelector('button[data-mosaic-project]')
          if (!card || card.disabled || card.closest('[inert]') || section.tabIndex !== 0) return false
          const box = card.getBoundingClientRect()
          return box.width > 0 && box.height > 0
        })
      )
    },
    undefined,
    { timeout: 60_000, polling: 'raf' },
  )
}

export async function viewerReady(page) {
  // A Promise is truthy even when it resolves to false. Keep polling synchronous.
  const ready = await page.waitForFunction(
    () => {
      const root = document.querySelector(
        '.yarl__root[data-mosaic-transition-state="open"][data-controls-ready="true"]',
      )
      if (!root || root.closest('[inert]') || root.querySelector('[data-animating]')) return false
      const comparison = root.querySelector(
        '.yarl__slide_current [data-image-comparison]',
      )
      if (comparison) return comparison.dataset.comparisonState === 'ready'
      const media = root.querySelector(
        '.yarl__slide_current video, .yarl__slide_current img',
      )
      if (media instanceof HTMLVideoElement) {
        if (!media.muted) return false
        // Reduced motion intentionally leaves preload=none and presents a still
        // poster. A decoded video frame is required only for normal playback.
        if (
          matchMedia('(prefers-reduced-motion: reduce)').matches &&
          media.paused &&
          media.poster
        ) {
          return media.poster
        }
        return media.readyState >= 2 && media.videoWidth > 0
      }
      return (
        media instanceof HTMLImageElement &&
        media.complete &&
        media.naturalWidth > 0
      )
    },
    undefined,
    { timeout: 60_000, polling: 'raf' },
  )
  const result = await ready.jsonValue()
  if (typeof result === 'string') {
    await page.evaluate(async src => {
      const poster = new Image()
      poster.src = src
      await poster.decode()
      if (!poster.naturalWidth) throw new Error('Missing reduced-motion poster')
    }, result)
  }
}

export async function notesReady(page) {
  await page.waitForFunction(
    selector => {
      const dock = document.querySelector(selector)
      const stage = document.querySelector('[data-project-viewer-stage]')
      const content = dock?.querySelector('[aria-label="Project details"]')
      if (!stage || !content || dock.closest('[inert]')) return false
      const dockBox = dock.getBoundingClientRect()
      const stageBox = stage.getBoundingClientRect()
      const portrait = matchMedia('(orientation: portrait)').matches
      const full = dock.dataset.sheet === 'full'
      const preview = dock.dataset.sheet === 'preview'
      const collapsed = dock.dataset.sheet === 'collapsed'
      const phone = matchMedia('(max-width: 42rem)').matches
      const split = portrait && !phone
      const compact = portrait || phone || matchMedia('(max-height: 30rem)').matches
      if (portrait !== (full || preview || collapsed) || content.inert !== collapsed || full !== stage.inert) return false
      if (compact !== (dock.dataset.layout !== 'tree')) return false
      if (split !== (dock.dataset.layout === 'split')) return false
      const excerpt = content.querySelector('[data-reading-preview]')
      if (((preview || collapsed) && phone) !== Boolean(excerpt?.inert)) return false
      if (split && (excerpt || getComputedStyle(content).overflowY !== 'auto')) return false
      const launcher = (full ? dock : stage).querySelector('[data-project-launcher]')
      if (!launcher || launcher.closest('[inert]') || content.contains(launcher)) return false
      if (compact && !content.querySelector('h3')) return false
      const strip = stage.parentElement.querySelector('[data-filmstrip]')
      if (portrait && strip) {
        const bar = strip.getBoundingClientRect()
        if (strip.closest('[inert]') || bar.height <= 0 || Math.abs(bar.top - dockBox.bottom) >= 1 ||
          Math.abs(bar.bottom - stage.parentElement.getBoundingClientRect().bottom) >= 1) return false
      }
      const edge = portrait ? dockBox.top - (full ? stageBox.top : stageBox.bottom) : stageBox.left - dockBox.right
      const thickness = portrait ? dockBox.height : dockBox.width
      if ([...stage.parentElement.getAnimations(), ...dock.getAnimations()].some(animation => animation.playState === 'running')) {
        return false
      }
      return Math.abs(edge) < 1 && thickness > 0
    },
    notesSelector,
    { timeout: 15_000, polling: 'raf' },
  )
}

/** Portrait readers can navigate in the preview or expand it for the full copy. */
export async function setDetailsReading(page, reading) {
  if (!await page.evaluate(() => matchMedia('(orientation: portrait)').matches)) return
  const name = reading ? 'Expand project details' : 'Collapse project details'
  await page.getByRole('button', { name, exact: true }).click()
  await notesReady(page)
  await expect(page.locator(notesSelector)).toHaveAttribute('data-sheet', reading ? 'full' : 'preview')
}

// Observe stable interaction surfaces for 200 ms. Do not inspect video pixels,
// playback time, segmented background crops, or infinite animation timelines.
// The viewer transition exposes its completion explicitly.
export async function settled(page) {
  await page.evaluate(() => {
    delete window.__qaSettle
  })
  await page.waitForFunction(
    () => {
      const root = document.querySelector('.yarl__root')
      if (
        (root &&
          root.getAttribute('data-mosaic-transition-state') !== 'open') ||
        root?.querySelector('[data-animating]') ||
        document.querySelector('[data-mosaic-transition], dialog[data-fullscreen-image]')
      ) {
        delete window.__qaSettle
        return false
      }
      const elements = document.querySelectorAll(
        '[data-one-pager-section], [data-one-pager-compact-bar], .yarl__root, ' +
          '.yarl__slide_current, .yarl__root [data-project-details-dock], ' +
          '[data-mosaic-return-focus] [data-mosaic-media]',
      )
      if (!elements.length) return false
      const positions = [...elements]
        .map(element => {
          const box = element.getBoundingClientRect()
          return [box.x, box.y, box.width, box.height]
            .map(value => Math.round(value * 2))
            .join(',')
        })
        .join('|')
      if (window.__qaSettle?.positions !== positions)
        window.__qaSettle = { positions, since: performance.now() }
      return performance.now() - window.__qaSettle.since >= 200
    },
    undefined,
    { timeout: 15_000, polling: 'raf' },
  )
}

async function videoState(page, paused) {
  await page.waitForFunction(
    paused => {
      const video = document.querySelector('.yarl__slide_current video')
      return (
        video instanceof HTMLVideoElement &&
        video.muted &&
        video.readyState >= 2 &&
        video.paused === paused
      )
    },
    paused,
    { timeout: 30_000, polling: 'raf' },
  )
}

// Direct entry for the image task and any recovery happen outside measurement.
// Recovery cannot make a failed run eligible.
export async function prepareTask(page, task) {
  const starts = {
    'open-project': '/',
    'inspect-image': '/work/freshbooks',
    'video-controls': projectPath,
    'close-viewer': projectPath,
    'read-biography': '/',
  }
  const path = starts[task]
  if (!path) return
  const current = new URL(page.url())
  if (current.pathname + current.search !== path) {
    await page.goto(path, { waitUntil: 'domcontentloaded' })
    if (path === '/') await portfolioReady(page)
    else await viewerReady(page)
    await settled(page)
  }
  if (task === 'inspect-image') {
    // FreshBooks automatically reveals Before after both comparison images load.
    await notesReady(page)
    await expect(beforeImage(page)).toBeEnabled()
  }
  // Restore playback before measuring if the short clip has already ended.
  if (
    task === 'video-controls' &&
    (await page
      .locator('.yarl__slide_current video')
      .evaluate(video => video.ended))
  ) {
    await page.locator('.yarl__slide_current .yarl__video_container')
      .getByRole('button', { name: 'Replay video', exact: true }).click()
    await videoState(page, false)
  }
}

export async function runTasks({ page, profile, measure }) {
  await measure(
    'cold-entry',
    async () => {
      await page.goto('/', { waitUntil: 'domcontentloaded' })
      await portfolioReady(page)
      await settled(page)
    },
    {
      navigation: true,
      verify: async () => {
        await expect(page).toHaveURL('/')
        await expect(page.locator('[data-one-pager-project]')).toHaveCount(9)
        const name = page.locator('[data-one-pager-hero-content]')
          .getByRole('heading', { level: 1, name: /Aaron M\. Wright/i })
        await expect(name).toBeVisible()
        await expect(name).toBeInViewport()
      },
    },
  )

  await measure(
    'open-project',
    async () => {
      await activate(
        page.locator(`[data-mosaic-project="${project}"]`),
        profile.touch,
      )
      await viewerReady(page)
      await notesReady(page)
      await settled(page)
    },
    {
      verify: async () => {
        await expect(page).toHaveURL(projectPath)
        await expect(page.getByRole('dialog')).toBeVisible()
        await expect(page.locator(notesSelector)).toHaveAttribute('aria-label', 'Informal Systems details')
        const portrait = await page.evaluate(() => matchMedia('(orientation: portrait)').matches)
        await expect(portrait
          ? page.getByRole('button', { name: 'Expand project details' })
          : page.getByRole('region', { name: 'Project details', exact: true })).toBeVisible()
      },
    },
  )

  await measure('video-controls', async () => {
    await videoState(page, false)
    await activate(
      page.getByRole('button', { name: 'Pause video', exact: true }),
      profile.touch,
    )
    await videoState(page, true)
    const seek = page.getByRole('slider', { name: /^Seek through / })
    const box = await seek.boundingBox()
    expect(box).not.toBeNull()
    if (profile.touch)
      await page.touchscreen.tap(
        box.x + box.width * 0.5,
        box.y + box.height * 0.5,
      )
    else
      await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5)
    await page.waitForFunction(
      () => {
        const video = document.querySelector('.yarl__slide_current video')
        return (
          video instanceof HTMLVideoElement &&
          !video.seeking &&
          Math.abs(video.currentTime / video.duration - 0.5) < 0.08
        )
      },
      undefined,
      { timeout: 30_000, polling: 'raf' },
    )
    await activate(
      page.getByRole('button', { name: 'Play video', exact: true }),
      profile.touch,
    )
    await videoState(page, false)
    await settled(page)
  })

  await measure(
    'close-viewer',
    async () => {
      await activate(
        page.getByRole('button', { name: 'Close this Project', exact: true }),
        profile.touch,
      )
      await page.waitForFunction(
        () =>
          !document.querySelector(
            '.yarl__root, [data-mosaic-source-hidden], [data-mosaic-transition]',
          ),
        undefined,
        { timeout: 15_000, polling: 'raf' },
      )
      await portfolioReady(page)
      await settled(page)
    },
    {
      verify: async () => {
        await expect(page).toHaveURL('/')
      },
    },
  )

  await measure(
    'read-biography',
    async () => {
      await biography(page)
        .getByRole('link', { name: 'Email me', exact: true })
        .scrollIntoViewIfNeeded()
      await settled(page)
    },
    {
      verify: async () => {
        const bio = biography(page)
        const email = bio.getByRole('link', { name: 'Email me', exact: true })
        const copy = bio.locator('[data-portfolio-slide-narrative-content]')
        await expect(email).toBeInViewport()
        await expect(email).toHaveAttribute('href', 'mailto:aaron@aaronwright.ca')
        await expect(copy).toBeVisible()
        await expect(copy).toBeInViewport()
        await expect(page.locator('[data-one-pager-compact-bar]')).toBeInViewport()
        await expect(page).toHaveURL('/')
      },
    },
  )

  await measure(
    'inspect-image',
    async () => {
      await activate(beforeImage(page), profile.touch)
      const surface = await inspectFullscreenImage(page, profile.touch)
      await activate(surface, profile.touch)
      await notesReady(page)
      await settled(page)
    },
    {
      verify: async () => {
        await expect(page.locator('dialog[data-fullscreen-image]')).toHaveCount(0)
        await expect(beforeImage(page)).toBeFocused()
        await expect(page).toHaveURL('/work/freshbooks')
      },
    },
  )
}
