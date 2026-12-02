import { expect, test } from '@playwright/test'
import {
  portfolioReady,
  notesReady,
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

test('inline videos pause behind the viewer; click feedback, controls and silent ending work', async ({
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
  await page
    .getByRole('button', { name: 'Hide project details', exact: true })
    .click()
  await notesReady(page, false)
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
  await page.getByRole('button', { name: 'Close viewer', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(card.locator('[data-mosaic-video-state]')).toHaveAttribute(
    'data-mosaic-video-state',
    'playing',
  )
})

test('the dock follows slide navigation and the comparison divider in both directions', async ({
  page,
}) => {
  await page.goto('/work/freshbooks')
  await viewerReady(page)
  await notesReady(page, true)
  const details = page.getByRole('region', { name: 'Project details', exact: true })
  const drawer = (name: string) => details.getByRole('button', { name, exact: true })
  const divider = page.getByRole('slider', { name: 'Before and after comparison' })
  await expect(drawer('Midpoint')).toHaveAttribute('aria-expanded', 'true')
  const comparison = page.locator('.yarl__slide_current [data-image-comparison]')
  // Register before the click, so even a fast transition yields an intermediate frame.
  const travel = comparison.evaluate(element => new Promise<boolean>(resolve => {
    let movedThroughFrame = false
    const observer = new MutationObserver(() => {
      const value = Number(element.getAttribute('data-comparison-divider-value'))
      if (value > 0 && value < 50) movedThroughFrame = true
      if (value === 0) {
        observer.disconnect()
        resolve(movedThroughFrame)
      }
    })
    observer.observe(element, { attributes: true, attributeFilter: ['data-comparison-divider-value'] })
  }))
  await drawer('After').click()
  await expect(drawer('After')).toHaveAttribute('aria-expanded', 'true')
  await expect(divider).toHaveValue('0')
  const reduced = await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  expect(await travel).toBe(!reduced)
  await divider.focus()
  await divider.press('End')
  await expect(drawer('Before')).toHaveAttribute('aria-expanded', 'true')
  await expect(drawer('After')).toHaveAttribute('aria-expanded', 'false')
  await expect(divider).toBeFocused()

  const slides = details.getByRole('heading', { level: 3 }).getByRole('button')
  await slides.nth(1).click()
  const thumbnails = page.getByRole('navigation', { name: 'Project slides' })
  await expect(thumbnails.getByRole('button').nth(1)).toHaveAttribute('aria-current', 'true')
  await page.getByRole('button', { name: 'Hide project details' }).click()
  await notesReady(page, false)
  await thumbnails.getByRole('button').first().click()
  await page.getByRole('button', { name: 'Show project details' }).click()
  await notesReady(page, true)
  await expect(slides.first()).toHaveAttribute('aria-expanded', 'true')
  await expect(drawer('Before')).toHaveAttribute('aria-expanded', 'true')
})
