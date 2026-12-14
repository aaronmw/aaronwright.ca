import { expect, test } from '@playwright/test'
import {
  inspectFullscreenImage,
  portfolioReady,
  notesReady,
  setDetailsReading,
  viewerReady,
} from '../../scripts/qa/tasks.mjs'

test('production shows the portfolio without development controls', async ({
  page,
  request,
}) => {
  for (const route of [
    '/copy-editor',
    '/case-study-intake',
    '/case-study-brochures',
  ]) {
    expect((await request.get(route)).status()).toBe(404)
  }
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('response', response => {
    if (
      new URL(response.url()).origin === new URL(page.url()).origin &&
      response.status() >= 400
    )
      errors.push(`${response.status()} ${response.url()}`)
  })
  await page.goto('/')
  await portfolioReady(page)
  await expect(
    page.getByRole('button', { name: 'Project development tools' }),
  ).toHaveCount(0)
  await expect(
    page.getByRole('complementary', { name: 'Project cell adjustments' }),
  ).toHaveCount(0)
  await expect(
    page.locator(
      '[data-portfolio-theme-trigger], [data-portfolio-vertical-carousel]',
    ),
  ).toHaveCount(0)
  expect(errors).toEqual([])
})

test('inline videos pause behind the viewer and finished viewer videos offer replay', async ({
  page,
}) => {
  await page.goto('/')
  await portfolioReady(page)
  const backgrounds = page.locator('[data-mosaic-video]')
  const card = page.locator('[data-mosaic-project="informal-systems"]')
  await card.scrollIntoViewIfNeeded()
  await card.focus()
  await expect(card.locator('[data-mosaic-video-state]')).toHaveAttribute(
    'data-mosaic-video-state',
    'playing',
  )
  await page.locator('[data-mosaic-project="informal-systems"]').click()
  await viewerReady(page)
  const video = page.locator('.yarl__slide_current video')
  await expect
    .poll(() =>
      video.evaluate(element => (element as HTMLVideoElement).currentSrc),
    )
    .toContain('/portfolio/mosaic/informal-systems-walkthrough.mp4')
  await expect
    .poll(() => video.evaluate(element => (element as HTMLVideoElement).paused))
    .toBe(false)
  await expect
    .poll(() =>
      backgrounds.evaluateAll(elements =>
        elements.every(element => (element as HTMLVideoElement).paused),
      ),
    )
    .toBe(true)
  await notesReady(page)
  await video.click()
  await expect
    .poll(() => video.evaluate(element => (element as HTMLVideoElement).paused))
    .toBe(true)
  const pauseFlash = page.locator('[data-portfolio-icon="circlePause"]')
  await expect(pauseFlash).toBeVisible()
  expect(
    await pauseFlash.evaluate(element =>
      parseFloat(getComputedStyle(element).fontSize),
    ),
  ).toBeCloseTo(page.viewportSize()!.height * 0.2, 1)
  await video.click()
  await expect
    .poll(() => video.evaluate(element => (element as HTMLVideoElement).paused))
    .toBe(false)
  const playFlash = page.locator('[data-portfolio-icon="circlePlay"]')
  await expect(playFlash).toBeVisible()
  await expect(pauseFlash).toHaveCount(0)
  await page.getByRole('button', { name: 'Pause video', exact: true }).click()
  await expect(playFlash).toHaveCount(0)
  await expect
    .poll(() => video.evaluate(element => (element as HTMLVideoElement).paused))
    .toBe(true)
  const seek = page.getByRole('slider', { name: /^Seek through / })
  await seek.focus()
  await seek.press('Home')
  await seek.press('ArrowRight')
  await expect
    .poll(() =>
      video.evaluate(element => (element as HTMLVideoElement).currentTime),
    )
    .toBeGreaterThan(0)
  await expect(seek).toBeFocused()
  await page.getByRole('button', { name: 'Play video', exact: true }).click()
  await expect
    .poll(() => video.evaluate(element => (element as HTMLVideoElement).paused))
    .toBe(false)
  expect(
    await video.evaluate(element => (element as HTMLVideoElement).loop),
  ).toBe(false)
  await video.evaluate(element => {
    const media = element as HTMLVideoElement
    media.currentTime = media.duration - 0.1
  })
  await expect
    .poll(() => video.evaluate(element => (element as HTMLVideoElement).ended))
    .toBe(true)
  await expect(pauseFlash).toHaveCount(0)
  await expect(playFlash).toHaveCount(0)
  const replay = video.locator('..').getByRole('button', { name: 'Replay video', exact: true })
  await expect(replay).toBeVisible()
  await expect(replay).toHaveCSS('animation-name', 'none')
  await replay.click()
  await expect(page.getByRole('button', { name: 'Pause video', exact: true })).toBeVisible()
  await expect(replay).toHaveCount(0)
  await page.getByRole('button', { name: 'Close viewer', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(card.locator('[data-mosaic-video-state]')).toHaveAttribute(
    'data-mosaic-video-state',
    'playing',
  )
})

test('a portrait tug follows the pointer and settles without a second activation', async ({ page }) => {
  const viewport = page.viewportSize()!
  test.skip(viewport.width >= viewport.height, 'The sheet belongs to the portrait layout.')
  await page.goto('/work/loopio')
  await viewerReady(page)
  await notesReady(page)
  const dock = page.locator('[data-project-details-dock]')
  const stage = page.locator('[data-project-viewer-stage]')
  const handle = dock.getByRole('button', { name: /^(Expand|Collapse) project details$/ })
  const stageBox = await stage.boundingBox()

  async function tug(distance: number) {
    const box = (await handle.boundingBox())!
    const x = box.x + box.width / 2
    const y = box.y + box.height / 2
    const initialTop = (await dock.boundingBox())!.y
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x, y + distance, { steps: 4 })
    expect((await dock.boundingBox())!.y - initialTop).toBeCloseTo(distance, 0)
    expect(await stage.boundingBox()).toEqual(stageBox)
    await page.mouse.up()
    await notesReady(page)
  }

  await tug(-31)
  await expect(handle).toHaveAttribute('aria-expanded', 'false')
  await tug(-32)
  await expect(handle).toHaveAttribute('aria-expanded', 'true')
  await tug(32)
  await expect(handle).toHaveAttribute('aria-expanded', 'false')
  await handle.press('Enter')
  await expect(handle).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('Escape')
  await expect(handle).toHaveAttribute('aria-expanded', 'false')
  await expect(handle).toBeFocused()
})

test('the dock follows slide navigation and the comparison divider in both directions', async ({
  page, isMobile,
}) => {
  await page.goto('/work/freshbooks')
  await viewerReady(page)
  await notesReady(page)
  const details = page.getByRole('region', { name: 'Project details', exact: true })
  const drawer = (side: string) =>
    details.locator('button:not([inert] *)').filter({ has: page.getByText(side, { exact: true }) })
  const comparison = page.locator('.yarl__slide_current [data-image-comparison]')
  const divider = comparison.getByRole('slider', { name: 'Before and after comparison' })
  const logoClearance = (side: 'left' | 'right') => comparison.evaluate((element, side) => {
    const art = element.getBoundingClientRect()
    const handle = element.querySelector('[data-comparison-handle]')!.getBoundingClientRect()
    const line = element.querySelector('[data-comparison-divider]')!.getBoundingClientRect()
    const center = line.left + line.width / 2
    return (side === 'left' ? art.left - center : center - art.right) / handle.width
  }, side)
  await expect.poll(() => logoClearance('right')).toBeCloseTo(1, 2)
  await expect(page.getByRole('button', { name: 'Open before image fullscreen' })).toBeVisible()
  await setDetailsReading(page, true)
  await expect(drawer('Before')).toHaveAttribute('aria-expanded', 'true')
  // Register before the click, so even a fast transition yields an intermediate frame.
  const travel = comparison.evaluate(element => new Promise<boolean>(resolve => {
    let movedThroughFrame = false
    const observer = new MutationObserver(() => {
      const value = Number(element.getAttribute('data-comparison-divider-value'))
      if (value > 0 && value < 50) movedThroughFrame = true
      if (value < 0) {
        observer.disconnect()
        resolve(movedThroughFrame)
      }
    })
    observer.observe(element, { attributes: true, attributeFilter: ['data-comparison-divider-value'] })
  }))
  await drawer('After').click()
  await expect(drawer('After')).toHaveAttribute('aria-expanded', 'true')
  await expect.poll(() => logoClearance('left')).toBeCloseTo(1, 2)
  const reduced = await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  expect(await travel).toBe(!reduced)
  await setDetailsReading(page, false)
  for (const side of ['after', 'before'] as const) {
    if (side === 'before') await divider.press('End')
    const open = page.getByRole('button', { name: `Open ${side} image fullscreen` })
    const source = await comparison.locator(`[data-comparison-side="${side}"] img`).getAttribute('src')
    await open.press('Enter')
    const fullscreen = page.locator('dialog[data-fullscreen-image]')
    await expect(fullscreen.locator('img')).toHaveAttribute('src', source!)
    const zoomed = await inspectFullscreenImage(page, isMobile)
    const wrapper = fullscreen.locator('.yarl__slide_wrapper')
    const transform = await wrapper.evaluate(node => (node as HTMLElement).style.transform)
    await zoomed.press('ArrowDown')
    await zoomed.press('ArrowRight')
    await expect.poll(() => wrapper.evaluate(node => (node as HTMLElement).style.transform)).not.toBe(transform)
    await zoomed.click()
    await expect(open).toBeFocused()
  }
  await divider.focus()
  await divider.press('End')
  await expect(divider).toBeFocused()
  await setDetailsReading(page, true)
  await expect(drawer('Before')).toHaveAttribute('aria-expanded', 'true')
  await expect(drawer('After')).toHaveAttribute('aria-expanded', 'false')

  const slides = details.getByRole('heading', { level: 3 }).getByRole('button')
  await slides.nth(1).click()
  await setDetailsReading(page, false)
  const thumbnails = page.getByRole('navigation', { name: 'Project slides' })
  await expect(thumbnails.getByRole('button').nth(1)).toHaveAttribute('aria-current', 'true')
  const next = page.getByRole('button', { name: 'Next slide', exact: true })
  const previous = page.getByRole('button', { name: 'Previous slide', exact: true })
  await expect(next).toBeEnabled()
  await expect.poll(() => logoClearance('right')).toBeCloseTo(1, 2)
  const editing = comparison.locator('[data-comparison-hover]')
  await expect(editing).toHaveCount(0)
  await divider.press('Home')
  await expect(editing).toHaveAttribute('src', /redesigned-new-invoice-hover\.png$/)
  const desktop = await page.evaluate(() => matchMedia('(hover: hover) and (pointer: fine)').matches)
  if (!reduced || !desktop) await expect(editing).toHaveCSS('opacity', '1')
  const openAfter = comparison.getByRole('button', { name: 'Open after image fullscreen' })
  if (desktop) {
    const width = await openAfter.evaluate(button => button.clientWidth)
    await openAfter.hover({ position: { x: width * 0.8, y: 5 } })
    await expect(editing).toHaveCSS('opacity', '0')
    await comparison.locator('[data-hover-region]').hover()
    await expect(editing).toHaveCSS('opacity', '1')
  }
  await openAfter.click()
  const dialog = page.locator('dialog[data-fullscreen-image]')
  await expect(dialog.locator('[data-comparison-hover]')).toHaveCount(1)
  const zoomedInvoice = await inspectFullscreenImage(page, isMobile)
  await expect(dialog.locator('[data-hover-region]')).toHaveCount(1)
  await zoomedInvoice.click()
  await expect(openAfter).toBeFocused()
  await divider.fill('50')
  await expect(editing).toHaveCount(0)
  await divider.press('Home')
  await expect(editing).toHaveCount(1)
  for (const slug of ['new-client', 'new-expense']) {
    await next.click()
    await expect(comparison.locator('[data-comparison-side="before"] img')).toHaveAttribute('src', new RegExp(`/classic-${slug}\\.png$`))
    await expect(comparison.locator('[data-comparison-side="after"] img')).toHaveAttribute('src', new RegExp(`/redesigned-${slug}\\.png$`))
    await expect.poll(() => logoClearance('right')).toBeCloseTo(1, 2)
    await divider.press('Home')
    await expect(openAfter).toBeVisible()
    await expect(editing).toHaveCount(0)
  }
  await next.click()
  await expect(thumbnails.getByRole('button').last()).toHaveAttribute('aria-current', 'true')
  const arrowFill = await previous.evaluate(button => getComputedStyle(button).backgroundColor)
  expect(arrowFill).not.toBe('rgba(0, 0, 0, 0)')
  await expect(next).toBeDisabled()
  await expect(next).toHaveCSS('background-color', arrowFill)
  await expect(next).toHaveCSS('opacity', '0.3')
  await expect(next).toHaveCSS('pointer-events', 'none')
  const ordinary = page.getByRole('button', { name: 'Open image fullscreen' })
  await ordinary.click()
  await inspectFullscreenImage(page, isMobile)
  await page.keyboard.press('Escape')
  await expect(ordinary).toBeFocused()
  await previous.click()
  await expect(openAfter).toBeVisible()
  await expect(editing).toHaveCount(0)
  await thumbnails.getByRole('button').nth(1).click()
  await expect(openAfter).toBeVisible()
  await expect(editing).toHaveCount(1)
  await thumbnails.getByRole('button').first().click()
  await notesReady(page)
  await expect(previous).toBeDisabled()
  await expect(previous).toHaveCSS('background-color', arrowFill)
  await expect(previous).toHaveCSS('opacity', '0.3')
  await expect(previous).toHaveCSS('pointer-events', 'none')
  await setDetailsReading(page, true)
  await expect(slides.first()).toHaveAttribute('aria-expanded', 'true')
  await expect(drawer('Before')).toHaveAttribute('aria-expanded', 'true')
})
