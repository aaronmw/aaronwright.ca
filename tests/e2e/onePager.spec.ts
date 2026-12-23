import { expect, test } from '@playwright/test'
import {
  activate,
  notesReady,
  portfolioReady,
  setDetailsReading,
  viewerReady,
} from '../../scripts/qa/tasks.mjs'

test('the homepage has an inline biography and nine keyboard-accessible projects', async ({
  page,
}) => {
  await page.goto('/')
  await portfolioReady(page)
  const hero = page.locator('[data-one-pager-hero-content]')
  const name = hero.getByRole('heading', { name: /Aaron M\. Wright/i, level: 1 })
  await expect(name).toBeVisible()
  await expect(name).toBeInViewport()
  await expect(hero.getByText(/Principal Product Designer/)).toBeVisible()
  const biography = page.getByRole('region', { name: 'Biography' })
  const resume = biography.getByRole('link', { name: 'Resume', exact: true })
  await expect(resume).toBeVisible()
  await expect(resume).toHaveAttribute('href', '/resume.pdf')
  await expect(resume).toHaveAttribute('target', '_blank')
  const pdf = await page.request.head('/resume.pdf')
  expect(pdf.ok()).toBe(true)
  expect(pdf.headers()['content-type']).toContain('application/pdf')
  const mobilePortrait = await page.evaluate(() =>
    matchMedia('(max-width: 42rem) and (orientation: portrait)').matches)
  await expect(biography).toHaveCSS('padding-top', mobilePortrait ? '80px' : '120px')
  // The image is zoomed inside the circular frame.
  const diameter = await page.locator('#about .dp-pan-zoom').evaluate(image =>
    image.parentElement!.getBoundingClientRect().width * 100 / Math.min(innerWidth, innerHeight))
  expect(diameter).toBeCloseTo(mobilePortrait ? 40 : 20, 1)
  for (const name of ['reach out', 'Email me']) {
    const link = biography.getByRole('link', { name, exact: true })
    await expect(link).toHaveAttribute('href', 'mailto:aaron@aaronwright.ca')
    await expect(link).toBeVisible()
  }
  const cards = page.locator(
    '[data-one-pager-project] button[aria-haspopup="dialog"]',
  )
  await expect(cards).toHaveCount(9)
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
  const sections = page.locator('[data-one-pager-project]')
  await expect(sections).toHaveCount(9)
  for (const section of await sections.all()) {
    await expect(section).toHaveAttribute('tabindex', '0')
    await expect(section).toHaveAttribute('aria-haspopup', 'dialog')
  }
  await sections.first().evaluate(section => section.scrollIntoView({ block: 'center', behavior: 'instant' }))
  await page.keyboard.press('ArrowDown')
  await expect(sections.first()).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(sections.nth(1)).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(sections.first()).toBeFocused()
  await page.keyboard.press('Enter')
  await viewerReady(page)
  await expect(page).toHaveURL('/work/freshbooks')
  await page.keyboard.press('Escape')
  await expect(sections.first()).toBeFocused()
})

test('category links, project captions and the fullscreen project tree follow the homepage order', async ({
  page, isMobile,
}) => {
  await page.goto('/?ref=portfolio')
  await portfolioReady(page)
  const projects = page.locator('[data-one-pager-project]')
  const titles = await projects.locator('h3').allTextContents()
  expect(titles).toHaveLength(9)
  const categories = page.getByRole('navigation', { name: 'Project types' }).getByRole('link')
  await expect(categories).toHaveText(['Product Redesigns', 'Apps & Tools', 'Websites'])
  await activate(categories.nth(1), isMobile)
  await expect(page).toHaveURL('/?ref=portfolio#apps-tools')
  const firstApp = page.locator('[data-one-pager-project="aarons-toolbox"]')
  await expect(firstApp).toBeInViewport()
  const caption = firstApp.getByRole('heading', { level: 3 })
  const compact = page.locator('[data-one-pager-compact-bar]')
  await expect(compact.getByRole('heading', { name: /Aaron M\. Wright/i })).toBeInViewport()
  const role = compact.getByText(/Principal Product Designer/)
  await expect(role).toHaveCount(1)
  const shortLandscape = await page.evaluate(() =>
    matchMedia('(orientation: landscape) and (max-height: 30rem)').matches)
  const portraitPhone = await page.evaluate(() =>
    matchMedia('(max-width: 42rem) and (orientation: portrait)').matches)
  if (shortLandscape) {
    await expect(page.locator('[data-project-nav-slot]')).toHaveAttribute('data-stuck', '')
    const bar = (await compact.boundingBox())!
    const link = (await categories.nth(1).boundingBox())!
    expect(link.y).toBeGreaterThanOrEqual(bar.y)
    expect(link.y + link.height).toBeLessThanOrEqual(bar.y + bar.height)
    const title = (await caption.boundingBox())!
    expect(title.y).toBeGreaterThanOrEqual(bar.y + bar.height)
    const art = (await firstApp.locator('[data-gallery-slot]').boundingBox())!
    expect(title.x + title.width).toBeLessThanOrEqual(art.x)
  }
  if (portraitPhone || shortLandscape) await expect(role).toBeHidden()
  else await expect(role).toBeVisible()

  // Use the caption, outside the media button. The other journeys activate the media.
  await activate(caption, isMobile)
  await expect(page).toHaveURL('/work/aarons-toolbox?ref=portfolio')
  await viewerReady(page)
  await notesReady(page)
  await setDetailsReading(page, true)
  const trigger = page.locator('[data-project-launcher]')
  await expect(page.locator('[data-project-details-dock] h2 button')).toHaveCount(0)
  await activate(trigger, isMobile)
  const tree = page.getByRole('dialog', { name: 'Projects', exact: true })
  await expect(tree.getByRole('heading', { level: 3 })).toHaveText(['Product Redesigns', 'Apps & Tools', 'Websites'])
  await expect(tree.getByRole('heading', { level: 4 })).toHaveText(titles)
  await expect(tree.getByRole('button', { expanded: true })).toHaveCount(0)
  await expect(tree.locator('[aria-current="page"]')).toHaveAccessibleName('Aaron’s Toolbox')
  await expect(tree.locator('[aria-current="page"]')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(tree).toBeHidden()
  await expect(trigger).toBeFocused()
  await trigger.press('Enter')
  await activate(tree.getByRole('button', { name: 'Radio App', exact: true }), isMobile)
  await expect(tree).toBeHidden()
  await expect(page).toHaveURL('/work/radio-app?ref=portfolio')
  await viewerReady(page)
  await notesReady(page)
  await expect(page.getByRole('dialog')).toHaveCount(1)
  await expect(page.locator('[data-project-details-dock]')).toHaveAttribute('aria-label', 'Radio App details')
  await setDetailsReading(page, false)
  await expect(page.getByRole('navigation', { name: 'Project slides' }).getByRole('button').first())
    .toHaveAttribute('aria-current', 'true')
  // A cross-project choice must land on the requested side, even on first reveal.
  await activate(trigger, isMobile)
  const expand = tree.getByRole('button', { name: 'Expand Loopio', exact: true })
  const size = await expand.evaluate(button => {
    const { width, height } = button.getBoundingClientRect()
    const close = button.closest('dialog')!.querySelector('header button')!
    return { width, height, logo: close.getBoundingClientRect().height }
  })
  expect(size.width).toBe(size.logo)
  expect(size.height).toBe(size.logo)
  await activate(expand, isMobile)
  await expect(tree).toBeVisible()
  await activate(tree.getByRole('button', { name: 'Expand Before/After', exact: true }), isMobile)
  // Collapsed branches remain mounted for the height transition.
  const interactive = page.locator(':not([inert] *)')
  await activate(tree.getByRole('button', { name: 'The Results', exact: true }).and(interactive), isMobile)
  await expect(page).toHaveURL('/work/loopio?ref=portfolio')
  await viewerReady(page)
  await notesReady(page)
  await expect(page.getByRole('slider', { name: 'Before and after comparison' }))
    .toHaveAttribute('aria-valuetext', '0% Before, 100% After')
  await activate(trigger, isMobile)
  await expect(tree.locator('[aria-current="page"]')).toHaveAccessibleName('Loopio')
  await expect(tree.getByRole('heading', { level: 5 }).and(interactive)).toHaveCount(0)
  await activate(expand, isMobile)
  await expect(tree.locator('[aria-current="step"]')).toHaveAccessibleName('The Results')
  await activate(tree.getByRole('button', { name: 'Before/After', exact: true }), isMobile)
  await expect(tree).toBeHidden()
  await expect(page.getByRole('slider', { name: 'Before and after comparison' }))
    .toHaveAttribute('aria-valuetext', '100% Before, 0% After')
  await activate(trigger, isMobile)
  await activate(tree.getByRole('button', { name: 'Close projects', exact: true }), isMobile)
  await expect(tree).toHaveCount(0)
  // Switching replaces the open viewer entry. One Back returns to the category.
  await page.goBack()
  await portfolioReady(page)
  await expect(page).toHaveURL('/?ref=portfolio#apps-tools')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await activate(trigger, isMobile)
  await expect(tree.getByRole('heading', { level: 3 }).locator('button, a')).toHaveCount(0)
  for (const [name, count] of [['Product Redesigns', 2], ['Apps & Tools', 4], ['Websites', 3]] as const) {
    const group = tree.getByRole('region', { name, exact: true })
    await expect(group.getByRole('heading', { level: 4 })).toHaveCount(count)
  }
  await activate(tree.getByRole('button', { name: 'Close projects', exact: true }), isMobile)
  await activate(categories.last(), isMobile)
  await portfolioReady(page)
  await expect(page).toHaveURL('/?ref=portfolio#websites')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('#websites')).toBeFocused()
  await expect(page.locator('[data-one-pager-project="cycles-dot-money"]')).toBeInViewport()
})

test('display mode follows System, retains overrides and works inside the viewer', async ({
  page,
}) => {
  const errors: Error[] = []
  page.on('pageerror', error => errors.push(error))
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await page.goto('/')
  await portfolioReady(page)
  const trigger = () => page.getByRole('button', { name: /^Display mode:/ })
  await expect(trigger()).toHaveAccessibleName('Display mode: system')
  await expect(page.locator('body')).toHaveCSS(
    'background-color',
    'rgb(0, 0, 0)',
  )
  await page.emulateMedia({ colorScheme: 'light' })
  await expect(page.locator('body')).toHaveCSS(
    'background-color',
    'rgb(255, 255, 255)',
  )
  await trigger().click()
  await page.getByRole('button', { name: 'Dark', exact: true }).click()
  await expect(trigger()).toHaveAccessibleName('Display mode: dark')
  await expect(trigger()).toBeFocused()
  await expect(trigger().getByRole('tooltip')).toBeHidden()
  await page.goto('/work/freshbooks')
  await viewerReady(page)
  await expect(trigger()).toHaveAccessibleName('Display mode: dark')
  await trigger().click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeVisible()
  await trigger().click()
  await page.getByRole('button', { name: 'Light', exact: true }).click()
  await expect(page.locator('body')).toHaveCSS(
    'background-color',
    'rgb(255, 255, 255)',
  )
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(trigger()).toHaveAccessibleName('Display mode: light')
  expect(errors).toEqual([])
})
