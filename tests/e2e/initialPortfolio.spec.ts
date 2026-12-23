import { expect, test, type Page } from '@playwright/test'

type VisibleFrame = {
  headline: string | undefined
  heroHeight: string | undefined
  visibleCovers: (string | undefined)[]
  viewer: string | undefined
  comparison: string | undefined
  slideTitle: string | undefined
  compactHeaderReady: boolean
  mainInert: boolean
}

declare global {
  interface Window {
    firstPortfolioFrame?: VisibleFrame
    loadingFrameLeaked?: boolean
    releasePortfolioImage?: () => void
  }
}

async function sampleReload(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem('portfolio.one-pager.notes-text.v1/intro/markdown', '"Restored headline"')
    localStorage.setItem('portfolio.one-pager.notes-text.v1/freshbooks/freshbooks-comparison/title', '"Restored case study"')
    localStorage.setItem('portfolio.one-pager.element-tuning.v1/["target","intro.hero","base","min-height"]', '{"value":61,"unit":"vh"}')
    function sample() {
      const main = document.querySelector<HTMLElement>('main')
      const loader = document.querySelector<HTMLElement>('[data-portfolio-loading]')
      if (loader) {
        for (const x of [8, innerWidth / 2, innerWidth - 8]) {
          if (!loader.contains(document.elementFromPoint(x, innerHeight / 2))) window.loadingFrameLeaked = true
        }
      } else if (main) {
        const hero = main.querySelector<HTMLElement>('[data-one-pager-hero]')
        const dock = document.querySelector('[data-project-details-dock]')
        const visible = Array.from(main.querySelectorAll<HTMLElement>('[data-gallery-slot]')).filter(card => {
          const box = card.getBoundingClientRect()
          return box.bottom > 0 && box.top < innerHeight
        })
        window.firstPortfolioFrame = {
          headline: main.querySelector('[aria-label="Headline"]')?.textContent ?? undefined,
          heroHeight: hero && getComputedStyle(hero).getPropertyValue('--hero-min-height').trim() || undefined,
          visibleCovers: visible.map(card => card.dataset.ready === 'true'
            ? card.closest<HTMLElement>('[data-one-pager-project]')?.dataset.onePagerProject : 'loading'),
          viewer: dock?.getAttribute('aria-label') ?? undefined,
          comparison: document.querySelector<HTMLElement>('.yarl__slide_current [data-image-comparison]')?.dataset.comparisonState,
          slideTitle: dock?.querySelector('h3')?.textContent ?? undefined,
          compactHeaderReady: Boolean(hero?.matches('[data-stuck]:not([data-header-entering])')),
          mainInert: main.inert,
        }
        return
      }
      requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  })
}

for (const view of ['hero', 'FreshBooks cover', 'FreshBooks viewer'] as const) {
  test(`reload reveals the finished ${view} on its first visible frame`, async ({ page }) => {
    await sampleReload(page)
    const project = view === 'FreshBooks viewer'
    await page.goto(project ? '/work/freshbooks' : '/')
    await page.waitForFunction(() => window.firstPortfolioFrame)
    const card = page.locator('[data-one-pager-project="freshbooks"] [data-gallery-slot]')
    if (view === 'FreshBooks cover') {
      await card.evaluate(element => element.scrollIntoView({ block: 'center', behavior: 'instant' }))
      await expect(card).toBeInViewport()
    }
    const media = view === 'hero' ? page.locator('[data-one-pager-hero] img') :
      (project ? page.locator('.yarl__slide_current') : card).locator('[data-comparison-side="after"] img')
    const src = await media.evaluate(image => (image as HTMLImageElement).currentSrc)
    // Hold one real decode through hydration, including on WebKit's warm image cache.
    await page.addInitScript(source => {
      const decode = HTMLImageElement.prototype.decode
      let release!: () => void
      const held = new Promise<void>(resolve => { release = resolve })
      HTMLImageElement.prototype.decode = async function () {
        await decode.call(this)
        if (this.currentSrc === source) {
          window.releasePortfolioImage = release
          await held
        }
      }
    }, src)
    try {
      await page.reload({ waitUntil: 'commit' })
      await page.waitForFunction(() => Boolean(window.releasePortfolioImage))
      await expect(page.locator('[data-portfolio-loading]')).toBeVisible()
      await expect(page.locator('main')).toHaveAttribute('inert', '')
      if (project) await expect(page.locator('.yarl__slide_current [data-image-comparison]')).toHaveAttribute('data-comparison-state', 'loading')
      else await expect(page.getByText('Restored headline', { exact: true })).toBeAttached()
      expect(await page.evaluate(() => window.firstPortfolioFrame)).toBeUndefined()
    } finally {
      await page.evaluate(() => window.releasePortfolioImage?.())
    }
    const first = await page.waitForFunction(() => window.firstPortfolioFrame).then(frame => frame.jsonValue())
    if (!first) throw new Error('Missing first visible portfolio frame')
    expect(await page.evaluate(() => window.loadingFrameLeaked)).toBeFalsy()
    expect(first.headline).toContain('Restored headline')
    expect(first.heroHeight).toBe('61vh')
    expect(first.mainInert).toBe(project)
    if (project) {
      expect(first.viewer).toBe('FreshBooks details')
      expect(first.slideTitle).toContain('Restored case study')
      expect(first.comparison).toBe('ready')
    } else if (view === 'FreshBooks cover') {
      expect(first.compactHeaderReady).toBe(true)
      expect(first.visibleCovers).toContain('freshbooks')
      expect(first.visibleCovers).not.toContain('loading')
    }
  })
}

test('a direct project reveals the comparison fallback when an image fails', async ({ page }) => {
  await page.route('**/freshbooks-case-study/redesigned-invoice-list.png', route => route.abort('failed'))
  await page.goto('/work/freshbooks')
  await expect(page.locator('.yarl__slide_current [data-image-comparison]')).toHaveAttribute('data-comparison-state', 'error')
  await expect(page.locator('[data-portfolio-loading]')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Close this Project', exact: true })).toBeEnabled()
})
