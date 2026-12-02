import { expect } from '@playwright/test'

const project = 'informal-systems'
const projectPath = `/work/${project}`
const notesSelector = '.yarl__root [data-project-details-dock]'

async function activate(locator, touch) {
  if (touch) await locator.tap()
  else await locator.click()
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
      if (!root || root.querySelector('[data-animating]')) return false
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

export async function notesReady(page, expanded) {
  await page.waitForFunction(
    ({ selector, expanded }) => {
      const dock = document.querySelector(selector)
      const toggle = dock?.querySelector('button[aria-controls][aria-expanded]')
      if (!toggle || toggle.getAttribute('aria-expanded') !== String(expanded)) return false
      const content = document.getElementById(toggle.getAttribute('aria-controls'))
      const stage = document.querySelector('[data-project-viewer-stage]')
      if (!content || !stage || content.inert === expanded) return false
      const dockBox = dock.getBoundingClientRect()
      const stageBox = stage.getBoundingClientRect()
      const portrait = matchMedia('(orientation: portrait)').matches
      const edge = portrait ? dockBox.top - stageBox.bottom : stageBox.left - dockBox.right
      const thickness = portrait ? dockBox.height : dockBox.width
      const logo = document.querySelector('[data-five-by-five="logo"]')
      if (!logo || stage.parentElement.getAnimations().some(animation => animation.playState === 'running')) {
        return false
      }
      const rail = parseFloat(getComputedStyle(logo).width)
      return Math.abs(edge) < 1 && (expanded ? thickness > rail : Math.abs(thickness - rail) < 1)
    },
    { selector: notesSelector, expanded },
    { timeout: 15_000, polling: 'raf' },
  )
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
    'toggle-notes': projectPath,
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
  // Expanded videos now stop at the end. The preceding Notes journey may
  // outlast this short clip; restore this journey's playing start state before
  // timing the same pause/seek/resume actions. Never recover a failed action.
  if (
    task === 'video-controls' &&
    (await page
      .locator('.yarl__slide_current video')
      .evaluate(video => video.ended))
  ) {
    await page.getByRole('button', { name: 'Play video', exact: true }).click()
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
        await expect(
          page.getByRole('region', { name: 'Project details', exact: true }),
        ).toBeVisible()
      },
    },
  )

  await measure(
    'toggle-notes',
    async () => {
      await activate(
        page.getByRole('button', {
          name: 'Hide project details',
          exact: true,
        }),
        profile.touch,
      )
      await notesReady(page, false)
      await activate(
        page.getByRole('button', { name: 'Show project details', exact: true }),
        profile.touch,
      )
      await notesReady(page, true)
      await settled(page)
    },
    {
      verify: async () => {
        await expect(
          page.getByRole('region', { name: 'Project details', exact: true }),
        ).toBeVisible()
        await expect(page).toHaveURL(projectPath)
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
}
