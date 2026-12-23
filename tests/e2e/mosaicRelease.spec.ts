import { expect, test } from '@playwright/test'
import {
  activate,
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
  await expect(page.locator('[data-inline-copy-editor], [data-portfolio-tuning]')).toHaveCount(0)
  await expect(
    page.locator(
      '[data-portfolio-theme-trigger], [data-portfolio-vertical-carousel]',
    ),
  ).toHaveCount(0)
  expect(errors).toEqual([])
})

test('Radio App opens muted, fades to black and keeps the original demo second', async ({
  page, isMobile,
}) => {
  await page.goto('/work/radio-app')
  await viewerReady(page)
  await notesReady(page)
  const video = page.locator('.yarl__slide_current video')
  const playingSource = () => video.evaluate(element => {
    const clip = element as HTMLVideoElement
    return clip.muted && !clip.paused && clip.readyState >= 2 ? new URL(clip.currentSrc).pathname : ''
  })
  await expect.poll(playingSource).toBe('/portfolio/radio-app/modern.mp4')
  await expect(video).toHaveCSS('object-fit', 'cover')
  await expect(video).toHaveCSS('mask-image', /data:image\/svg\+xml/)
  await activate(page.getByRole('button', { name: 'Pause video', exact: true }), isMobile)
  await expect(video).toHaveJSProperty('paused', true)
  // Sample halfway through the player's half-second fade, then let it finish.
  await video.evaluate(element => {
    const clip = element as HTMLVideoElement
    clip.currentTime = clip.duration - 0.25
  })
  await expect.poll(() => video.evaluate(element => {
    const filter = getComputedStyle(element).filter.match(/^brightness\(([\d.]+)\)$/)
    return filter ? Number(filter[1]) : 1
  })).toBeCloseTo(0.5, 1)
  await activate(page.getByRole('button', { name: 'Play video', exact: true }), isMobile)
  await expect(video).toHaveJSProperty('ended', true)
  await expect(video).toHaveCSS('filter', 'brightness(0)')

  await setDetailsReading(page, true)
  const details = page.getByRole('region', { name: 'Project details', exact: true })
  const heading = details.getByRole('heading', { level: 3 })
  const slides = heading.getByRole('button')
  const compact = await page.evaluate(() =>
    matchMedia('(orientation: portrait), (max-width: 42rem), (max-height: 30rem)').matches)
  if (compact) {
    await expect(heading).toHaveAccessibleName('Modern Radio Slide 1 / 2')
    await expect(slides).toHaveCount(0)
    const launcher = page.getByRole('button', { name: 'Browse projects', exact: true })
    await activate(launcher, isMobile)
    const tree = page.locator('[data-project-tree]')
    const options = tree.getByRole('heading', { level: 5 }).getByRole('button')
    await expect(options).toHaveCount(0)
    await activate(tree.getByRole('button', { name: 'Expand Radio App', exact: true }), isMobile)
    await expect(options).toHaveCount(2)
    await expect(options.first()).toHaveAccessibleName('Modern Radio')
    await expect(options.last()).toHaveAccessibleName('Version One: Old-Timey Radio')
    await expect(options.first()).toHaveAttribute('aria-current', 'step')
    await page.keyboard.press('Escape')
    await expect(launcher).toBeFocused()
  } else {
    await expect(slides).toHaveCount(2)
    await expect(slides.first()).toHaveAccessibleName('Modern Radio')
    await expect(slides.first()).toHaveAttribute('aria-expanded', 'true')
    await expect(slides.last()).toHaveAccessibleName('Version One: Old-Timey Radio')
  }
  await expect(details.getByRole('link', { name: /ISED Canada/ }).locator('abbr'))
    .toHaveAttribute('title', 'Innovation, Science and Economic Development Canada')
  await activate(details.getByRole('button', { name: 'Next', exact: true }), isMobile)
  if (compact) {
    await expect(heading).toHaveAccessibleName('Version One: Old-Timey Radio Slide 2 / 2')
    await expect(details.getByRole('button', { name: 'Previous', exact: true })).toBeEnabled()
  } else {
    await expect(slides.last()).toHaveAttribute('aria-expanded', 'true')
    await expect(slides.first()).toHaveAttribute('aria-expanded', 'false')
  }
  await setDetailsReading(page, false)
  await expect.poll(playingSource).toBe('/portfolio/radio-app/demo.mp4')
  await expect(page.getByRole('navigation', { name: 'Project slides' }).getByRole('button').last())
    .toHaveAttribute('aria-current', 'true')
  await setDetailsReading(page, true)
  await expect(details.getByRole('button', { name: 'Back to Start', exact: true })).toHaveCount(0)
  await expect(details.getByRole('button', { name: 'Next Project', exact: true })).toBeEnabled()
  await activate(compact ? details.getByRole('button', { name: 'Previous', exact: true }) : slides.first(), isMobile)
  if (compact) await expect(heading).toHaveAccessibleName('Modern Radio Slide 1 / 2')
  else await expect(slides.first()).toHaveAttribute('aria-expanded', 'true')
  await setDetailsReading(page, false)
  await expect.poll(playingSource).toBe('/portfolio/radio-app/modern.mp4')
})

test('Loopio’s documentation scrolls vertically and keeps the reading position through fullscreen', async ({
  page, isMobile,
}) => {
  await page.goto('/work/loopio')
  await viewerReady(page)
  await notesReady(page)
  const thumbnails = page.getByRole('navigation', { name: 'Project slides' }).getByRole('button')
  await activate(thumbnails.nth(1), isMobile)
  const documentImage = page.locator('.yarl__slide_current [data-scrolling-image]')
  const open = documentImage.getByRole('button', { name: 'Open image fullscreen' })
  await expect(open).toBeVisible()
  await expect(open).toBeEnabled()
  await open.focus()
  await expect(documentImage).toHaveAttribute('data-overflow-bottom', '')
  await expect(documentImage).toHaveJSProperty('scrollTop', 0)
  await documentImage.evaluate(pane => { pane.scrollTop = pane.scrollHeight })
  await expect(documentImage).toHaveAttribute('data-overflow-top', '')
  await expect(documentImage).not.toHaveAttribute('data-overflow-bottom')
  // Keyboard activation avoids recentering the tall image at the pointer.
  await page.keyboard.press('Enter')
  const dialog = page.locator('dialog[data-fullscreen-image][data-ready]')
  const full = dialog.locator('[data-scrolling-image]')
  await expect(full).toBeFocused()
  await expect(full).toHaveAttribute('data-overflow-top', '')
  await expect(full).not.toHaveAttribute('data-overflow-bottom')
  await full.evaluate(pane => { pane.scrollTop = pane.scrollHeight / 4 })
  await activate(dialog.getByRole('button', { name: 'Close fullscreen image' }), isMobile)
  await expect(dialog).toHaveCount(0)
  await expect(open).toBeFocused()
  await expect.poll(() => documentImage.evaluate(pane => pane.scrollTop / pane.scrollHeight))
    .toBeCloseTo(0.25, 2)
  await activate(thumbnails.first(), isMobile)
  await expect(thumbnails.first()).toHaveAttribute('aria-current', 'true')
  await activate(thumbnails.nth(1), isMobile)
  await expect(documentImage).toHaveJSProperty('scrollTop', 0)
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
  await page.getByRole('button', { name: 'Close this Project', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(card.locator('[data-mosaic-video-state]')).toHaveAttribute(
    'data-mosaic-video-state',
    'playing',
  )
})

test('the portrait details sheet supports tugs, minimize, keyboard and focus return', async ({ page }) => {
  const viewport = page.viewportSize()!
  test.skip(viewport.width >= viewport.height, 'The sheet belongs to the portrait layout.')
  await page.goto('/work/loopio')
  await viewerReady(page)
  await notesReady(page)
  const dock = page.locator('[data-project-details-dock]')
  const stage = page.locator('[data-project-viewer-stage]')
  const handle = dock.getByRole('button', { name: /^(Expand|Collapse) project details$/ })
  const stageBox = (await stage.boundingBox())!
  const previewTop = (await dock.boundingBox())!.y
  const heading = dock.getByRole('heading', { level: 3 })
  await page.getByRole('button', { name: 'Browse projects', exact: true }).tap()
  const menu = page.getByRole('dialog', { name: 'Projects', exact: true })
  await menu.getByRole('button', { name: 'Expand Loopio' }).tap()
  await menu.getByRole('button', { name: 'The Results' }).and(page.locator(':not([inert] *)')).tap()
  await expect(menu).toBeHidden()
  await expect(handle).toHaveAttribute('aria-expanded', 'false')
  await expect(heading).toContainText('Slide 1 / 2')
  await dock.getByRole('button', { name: 'Previous', exact: true }).tap()
  await expect(handle).toHaveAttribute('aria-expanded', 'false')
  await expect(dock.getByRole('button', { name: 'Next', exact: true })).toBeVisible()
  for (const title of [dock.locator('h2'), heading]) {
    const rect = (await title.boundingBox())!
    await page.touchscreen.tap(rect.x + rect.width / 2, rect.y + rect.height / 2)
    await expect(dock).toHaveAttribute('data-sheet', 'preview')
  }

  async function tug(distance: number) {
    const box = (await handle.boundingBox())!
    const x = box.x + box.width / 2
    const y = box.y + Math.min(box.height / 2, 10)
    const initialTop = (await dock.boundingBox())!.y
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x, y + distance, { steps: 4 })
    expect((await dock.boundingBox())!.y - initialTop).toBeCloseTo(distance, 0)
    const media = (await stage.boundingBox())!
    expect(media.y + media.height).toBeCloseTo(Math.max(previewTop, initialTop + distance), 0)
    await page.mouse.up()
    await notesReady(page)
  }

  await tug(32)
  await expect(dock).toHaveAttribute('data-sheet', 'collapsed')
  await expect(dock.getByRole('region', { name: 'Project details', includeHidden: true }))
    .toHaveJSProperty('inert', true)
  expect((await stage.boundingBox())!.height).toBeGreaterThan(stageBox.height)
  await handle.tap()
  await notesReady(page)
  await expect(dock).toHaveAttribute('data-sheet', 'preview')
  await handle.tap()
  await notesReady(page)
  await expect(dock).toHaveAttribute('data-sheet', 'full')
  await handle.tap()
  await notesReady(page)
  await expect(dock).toHaveAttribute('data-sheet', 'preview')
  await handle.press('ArrowDown')
  await notesReady(page)
  await expect(dock).toHaveAttribute('data-sheet', 'collapsed')
  await tug(-32)
  await expect(dock).toHaveAttribute('data-sheet', 'preview')
  await tug(32)
  // WebKit delivers integer mouse coordinates even when the preview is fractional.
  await tug(Math.round(previewTop - (await dock.boundingBox())!.y - 10))
  await expect(dock).toHaveAttribute('data-sheet', 'full')
  await handle.press('ArrowDown')
  await notesReady(page)
  await expect(dock).toHaveAttribute('data-sheet', 'preview')
  await tug(-31)
  await expect(handle).toHaveAttribute('aria-expanded', 'false')
  await tug(-32)
  await expect(handle).toHaveAttribute('aria-expanded', 'true')
  const strip = page.locator('[data-filmstrip]')
  const thumbnails = strip.getByRole('navigation').getByRole('button')
  await expect.poll(async () => {
    const bar = (await strip.boundingBox())!
    return bar.y + bar.height
  }).toBeCloseTo(viewport.height, 0)
  await strip.getByRole('button', { name: 'Next, The Results' }).tap()
  await expect(handle).toHaveAttribute('aria-expanded', 'true')
  await expect(heading).toContainText('Slide 1 / 2')
  await expect(dock.getByRole('button', { name: 'Previous', exact: true })).toBeVisible()
  await thumbnails.first().tap()
  await notesReady(page)
  await expect(handle).toHaveAttribute('aria-expanded', 'false')
  await expect(strip.getByRole('button', { name: 'Previous, The Challenge' })).toBeVisible()
  await handle.tap()
  await notesReady(page)
  await thumbnails.last().tap()
  await notesReady(page)
  await expect(handle).toHaveAttribute('aria-expanded', 'false')
  await expect(heading).toContainText('Slide 2 / 2')
  await thumbnails.first().tap()
  await expect(heading).toContainText('Slide 1 / 2')
  await handle.tap()
  await notesReady(page)
  await tug(32)
  await expect(handle).toHaveAttribute('aria-expanded', 'false')
  await handle.tap()
  await notesReady(page)
  await dock.getByRole('button', { name: 'Minimize project details', exact: true }).tap()
  await notesReady(page)
  await expect(handle).toHaveAttribute('aria-expanded', 'false')
  await expect(handle).toBeFocused()
  await expect(page).toHaveURL('/work/loopio')
  await expect(page.getByRole('button', { name: 'Close this Project', exact: true })).toBeVisible()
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
  const compact = await page.evaluate(() =>
    matchMedia('(orientation: portrait), (max-width: 42rem), (max-height: 30rem)').matches)
  const launcher = page.getByRole('button', { name: 'Browse projects', exact: true })
  const heading = details.getByRole('heading', { level: 3 })
  const drawer = (side: string) =>
    details.locator('button:not([inert] *)').filter({ has: page.getByText(side, { exact: true }) })
  async function expectSide(name: string) {
    if (compact) {
      await expect(details.getByRole('heading', { level: 4 })).toContainText(name)
      await expect(heading).toContainText('Slide 1 / 5')
    } else await expect(drawer(name)).toHaveAttribute('aria-expanded', 'true')
  }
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
  if (await page.evaluate(() => matchMedia('(orientation: landscape)').matches)) {
    const toolbar = (await launcher.boundingBox())!
    expect((await comparison.boundingBox())!.y).toBeGreaterThanOrEqual(toolbar.y + toolbar.height)
  }
  await expect(page.getByRole('button', { name: 'Open before image fullscreen' })).toBeVisible()
  await setDetailsReading(page, true)
  await expectSide('The Challenge')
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
  if (compact) {
    await activate(launcher, isMobile)
    const tree = page.locator('[data-project-tree]')
    await activate(tree.getByRole('button', { name: 'Expand FreshBooks', exact: true }), isMobile)
    await expect(tree.locator('[aria-current="step"]')).toHaveAccessibleName('The Challenge')
    const interactive = page.locator(':not([inert] *)')
    await expect(tree.getByRole('heading', { level: 5 }).and(interactive)).toHaveCount(5)
    await activate(tree.getByRole('button', { name: 'The Results' }).and(interactive), isMobile)
  } else await drawer('The Results').click()
  await expectSide('The Results')
  await expect.poll(() => logoClearance('left')).toBeCloseTo(1, 2)
  const reduced = await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  expect(await travel).toBe(!reduced)
  await setDetailsReading(page, false)
  for (const side of ['after', 'before'] as const) {
    if (side === 'before') await divider.press('End')
    const open = page.getByRole('button', { name: `Open ${side} image fullscreen` })
    const source = await comparison.locator(`[data-comparison-side="${side}"] img`).evaluate(img => (img as HTMLImageElement).src)
    await open.press('Enter')
    const fullscreen = page.locator('dialog[data-fullscreen-image]')
    await expect(fullscreen.locator('img')).toHaveJSProperty('src', source)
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
  await expectSide('The Challenge')
  const slides = heading.getByRole('button')
  if (compact) {
    await activate(launcher, isMobile)
    const tree = page.locator('[data-project-tree]')
    await activate(tree.getByRole('button', { name: 'Expand FreshBooks', exact: true }), isMobile)
    await expect(tree.locator('[aria-current="step"]')).toHaveAccessibleName('The Challenge')
    await activate(tree.getByRole('button', { name: 'The Design System' }), isMobile)
    await expect(heading).toContainText('Slide 2 / 5')
  } else {
    await expect(drawer('The Results')).toHaveAttribute('aria-expanded', 'false')
    await slides.nth(1).click()
  }
  await setDetailsReading(page, false)
  const thumbnails = page.getByRole('navigation', { name: 'Project slides' })
  await expect(thumbnails.getByRole('button').nth(1)).toHaveAttribute('aria-current', 'true')
  const arrows = page.locator('[data-filmstrip] [data-icon-only]')
  const next = arrows.last()
  const previous = arrows.first()
  await expect(next).toBeEnabled()
  const ordinary = page.getByRole('button', { name: 'Open image fullscreen' })
  await ordinary.click()
  await inspectFullscreenImage(page, isMobile)
  await page.keyboard.press('Escape')
  await expect(ordinary).toBeFocused()
  await next.click()
  await expect(thumbnails.getByRole('button').nth(2)).toHaveAttribute('aria-current', 'true')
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
  await expect(thumbnails.getByRole('button').last()).toHaveAttribute('aria-current', 'true')
  const marker = thumbnails.locator('[data-active-thumbnail-marker]')
  const tint = await marker.evaluate(element => getComputedStyle(element).backgroundColor)
  expect(tint).not.toBe('rgba(0, 0, 0, 0)')
  // The selection fill is deliberately pale. Measure the arrow against the strip.
  const contrast = await previous.evaluate(button => {
    const ctx = document.createElement('canvas').getContext('2d')!
    function luminance(color: string) {
      ctx.fillStyle = color
      ctx.fillRect(0, 0, 1, 1)
      const [r, g, b] = Array.from(ctx.getImageData(0, 0, 1, 1).data, byte => {
        const c = byte / 255
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const ink = luminance(getComputedStyle(button).color)
    const surface = luminance(getComputedStyle(button.closest('[data-filmstrip]')!).backgroundColor)
    return (Math.max(ink, surface) + 0.05) / (Math.min(ink, surface) + 0.05)
  })
  expect(contrast).toBeGreaterThanOrEqual(4.5)
  await expect(previous).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await expect.poll(async () => (await marker.boundingBox())?.height)
    .toBe((await thumbnails.boundingBox())!.height)
  await expect(next).toBeDisabled()
  await expect(next).toBeHidden()
  await previous.click()
  await expect(thumbnails.getByRole('button').last()).toHaveAttribute('aria-current', 'true')
  await expect.poll(() => logoClearance('right')).toBeCloseTo(1, 2)
  await expect(next).toHaveAccessibleName('Next, After')
  await previous.click()
  await expect(thumbnails.getByRole('button').nth(3)).toHaveAttribute('aria-current', 'true')
  await expect(openAfter).toBeVisible()
  await expect(editing).toHaveCount(0)
  await thumbnails.getByRole('button').nth(2).click()
  await expect(openAfter).toBeVisible()
  await expect(editing).toHaveCount(1)
  await thumbnails.getByRole('button').first().click()
  await notesReady(page)
  await expect(previous).toBeDisabled()
  await expect(previous).toBeHidden()
  await setDetailsReading(page, true)
  if (compact) await expect(heading).toContainText('Modernizing a Classic')
  else await expect(slides.first()).toHaveAttribute('aria-expanded', 'true')
  await expectSide('The Challenge')
})
