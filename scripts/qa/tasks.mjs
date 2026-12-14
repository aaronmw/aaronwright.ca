import { expect } from '@playwright/test'

const project = 'informal-systems'
const projectPath = `/work/${project}`
const notesSelector = '.yarl__root [data-project-details-dock]'

async function activate(locator, touch) {
  if (touch) await locator.tap()
  else await locator.click()
}

export async function inspectFullscreenImage(page, touch) {
  const image = page.locator('dialog[data-fullscreen-image]')
  const fit = image.getByRole('button', { name: 'Zoom in', exact: true })
  await expect(fit).toBeVisible()
  await expect(image.locator('img.yarl__slide_image')).toBeInViewport({ ratio: 0.99 })
  await activate(fit, touch)
  const zoomed = image.getByRole('button', { name: 'Return to project', exact: true })
  await expect(zoomed).toHaveAttribute('data-zoomed', 'true')
  return zoomed
}

export async function portfolioReady(page) {
  await page.waitForFunction(
    () => {
      const cards = document.querySelectorAll(
        '[data-one-pager-project] [data-mosaic-project]',
      )
      return (
        document.fonts.status === 'loaded' &&
        cards.length === 9 &&
        Array.from(cards).every(
          card =>
            !card.closest('[inert]') && card.getBoundingClientRect().width > 0,
        )
      )
    },
    undefined,
    { timeout: 60_000, polling: 'raf' },
  )
}

export async function viewerReady(page) {
  await page.waitForFunction(
    async () => {
      const root = document.querySelector(
        '.yarl__root[data-mosaic-transition-state="open"]',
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
        // Reduced motion intentionally leaves preload=none and presents a still
        // poster. A decoded video frame is required only for normal playback.
        if (
          matchMedia('(prefers-reduced-motion: reduce)').matches &&
          media.paused &&
          media.poster
        ) {
          const poster = new Image()
          poster.src = media.poster
          await poster.decode()
          return poster.naturalWidth > 0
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
      if (portrait !== (full || preview) || preview !== content.inert || full !== stage.inert) return false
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

/** Portrait readers switch between the project media and its interactive details. */
export async function setDetailsReading(page, reading) {
  if (!await page.evaluate(() => matchMedia('(orientation: portrait)').matches)) return
  const name = reading ? 'Expand project details' : 'Collapse project details'
  await page.getByRole('button', { name, exact: true }).click()
  await notesReady(page)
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
        document.querySelector('[data-mosaic-transition]')
      ) {
        delete window.__qaSettle
        return false
      }
      const elements = document.querySelectorAll(
        '[data-one-pager-hero], [data-one-pager-project], .yarl__root, ' +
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
        video.readyState >= 2 &&
        video.paused === paused
      )
    },
    paused,
    { timeout: 30_000, polling: 'raf' },
  )
}

// Recovery happens outside measurement and cannot make a failed run eligible.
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
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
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
      await settled(page)
    },
    {
      verify: async () => {
        await expect(page).toHaveURL(projectPath)
        await expect(page.getByRole('dialog')).toBeVisible()
        await notesReady(page)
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
        page.getByRole('button', { name: 'Close viewer', exact: true }),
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
      await page
        .getByRole('link', { name: 'Email me' })
        .scrollIntoViewIfNeeded()
      await settled(page)
    },
    {
      verify: async () => {
        await expect(
          page.getByRole('link', { name: 'Email me' }),
        ).toBeInViewport()
        await expect(
          page.locator('#about [data-portfolio-slide-narrative-content]'),
        ).toBeVisible()
        await expect(page).toHaveURL('/')
      },
    },
  )

  await measure(
    'inspect-image',
    async () => {
      const before = page.getByRole('button', { name: 'Open before image fullscreen' })
      await activate(before, profile.touch)
      const surface = await inspectFullscreenImage(page, profile.touch)
      await activate(surface, profile.touch)
      await notesReady(page)
      await settled(page)
    },
    {
      verify: async () => {
        await expect(page.locator('dialog[data-fullscreen-image]')).toHaveCount(0)
        await expect(page.getByRole('button', { name: 'Open before image fullscreen' })).toBeFocused()
        await expect(page).toHaveURL('/work/freshbooks')
      },
    },
  )
}
