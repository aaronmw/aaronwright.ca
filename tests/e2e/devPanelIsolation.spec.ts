import { expect, test, type Locator } from '@playwright/test'
import { portfolioReady } from '../../scripts/qa/tasks.mjs'

function controlStyle(control: Locator) {
  return control.evaluate((element) => {
    const { font, backgroundColor, color, border, padding, width, height } =
      getComputedStyle(element)
    return { font, backgroundColor, color, border, padding, width, height }
  })
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await portfolioReady(page)
})

test('the site owns the gear and conflicting page styles cannot restyle panel fields or footer controls', async ({
  page,
}) => {
  const gear = page.getByRole('button', { name: 'Project development tools' })
  await expect(gear).not.toHaveAttribute('data-portfolio-tuning')
  await gear.click()
  const panel = page.getByRole('complementary', { name: 'Developer tools' })
  const filter = panel.getByRole('searchbox')
  const copy = panel.getByRole('button', { name: 'Copy changes' })
  await expect(filter).toBeVisible()
  await expect(copy).toBeDisabled()
  await expect(copy).toBeInViewport()
  const before = await Promise.all([filter, copy].map(controlStyle))
  const conflict = await page.addStyleTag({
    content: `
    button, input, select, textarea {
      border: 7px dashed lime !important;
      background: purple !important;
      font: italic 32px monospace !important;
      color: yellow !important;
      padding: 18px !important;
    }
    html { --dp-panel-bg: hotpink; --dp-panel-row-height: 73px; }
  `,
  })
  await expect(gear).toHaveCSS('border-top-width', '7px')
  expect(await Promise.all([filter, copy].map(controlStyle))).toEqual(before)
  await conflict.evaluate((style) => style.parentNode?.removeChild(style))

  await page.keyboard.press('Meta+k')
  await expect(filter).toBeFocused()
  await filter.fill('vertical padding')
  const title = panel.getByRole('group', {
    name: 'Developer tools',
    exact: true,
  })
  await title.press('ArrowLeft')
  await expect(panel).toHaveAttribute('data-dp-detached', '')
  await title.press('Shift+ArrowRight')
  await expect(panel).toHaveAttribute('data-dp-sized', '')
  await panel.getByRole('button', { name: 'Reattach to launcher' }).click()
  await expect(panel).not.toHaveAttribute('data-dp-detached')
  await expect(filter).toHaveValue('vertical padding')
  await title.press('Escape')
  await expect(panel).toBeHidden()
  await expect(gear).toBeFocused()
})

test('hover and editing outlines resolve their own target properties across the overlay boundary', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Hover requires a pointing device.')
  const headline = page.locator('[data-portfolio-tuning="intro.headline"]')
  const tune = page.getByRole('button', {
    name: 'Tune Intro headline',
    exact: true,
  })
  const hover = page.locator('.dp-tuning-outline')
  await page.addStyleTag({
    content: `
    [data-portfolio-tuning="intro.headline"] {
      --dp-hover-tracer-color: rgb(1, 99, 203);
      --dp-hover-tracer-width: 3px;
      --dp-hover-tracer-offset: -4px;
      --dp-edit-tracer-color: rgb(202, 55, 124);
      --dp-edit-tracer-width: 4px;
      --dp-edit-tracer-offset: 0px;
      color-scheme: light;
    }
  `,
  })
  await headline.hover()
  await expect(tune).toBeVisible()
  await expect(hover).toHaveCSS('outline-color', 'rgb(1, 99, 203)')
  await expect(hover).toHaveCSS('outline-width', '3px')
  await expect(hover).toHaveCSS('outline-offset', '-4px')

  const dark = (await controlStyle(tune)).backgroundColor
  await headline.evaluate((el) => {
    el.style.colorScheme = 'dark'
  })
  await expect(tune).not.toHaveCSS('background-color', dark)
  const light = (await controlStyle(tune)).backgroundColor
  await headline.evaluate((el) =>
    el.style.setProperty('--dp-tune-scheme', 'dark'),
  )
  await expect(tune).toHaveCSS('background-color', dark)
  await headline.evaluate((el) =>
    el.style.setProperty('--dp-tune-scheme', 'light'),
  )
  await expect(tune).toHaveCSS('background-color', light)

  await page.getByRole('group', { name: 'Edit intro headline' }).dblclick()
  const editor = page.getByRole('textbox', { name: 'Edit intro headline' })
  await expect(editor).toBeFocused()
  const edit = page.locator('.dp-copy-outline')
  await expect(edit).toHaveCSS('outline-color', 'rgb(202, 55, 124)')
  await expect(edit).toHaveCSS('outline-width', '4px')
  await expect(edit).toHaveCSS('outline-offset', '0px')
  await headline.evaluate((el) =>
    el.style.setProperty('--dp-edit-tracer-offset', '6px'),
  )
  await expect(edit).toHaveCSS('outline-offset', '6px')
  await editor.press('Escape')
  await expect(edit).toHaveCount(0)
})

test('Tune keeps the live card in the document and the editor inside the popup', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Opens Tune by hovering the title.')
  const title = page.locator(
    '[data-portfolio-tuning="projects.cycles-dot-money.heading"]',
  )
  await title.hover()
  await page.getByRole('button', { name: 'Tune Cycles', exact: true }).click()
  const popup = page.getByRole('region', { name: 'Tune Cycles', exact: true })
  await popup.getByText('Card video', { exact: true }).click()
  const preview = page.locator('[data-card-video-preview]')
  const segment = popup.getByRole('combobox', { name: 'Segment', exact: true })
  await expect(preview).toBeVisible()
  await expect(segment).toBeEnabled()
  expect(await preview.evaluate((el) => el.getRootNode() === document)).toBe(
    true,
  )
  expect(
    await segment.evaluate((el) => el.getRootNode() instanceof ShadowRoot),
  ).toBe(true)
  await segment.press('Meta+k')
  await expect(popup.getByRole('searchbox')).toBeFocused()
  await popup.getByRole('button', { name: 'Close page controls' }).click()
  await expect(preview).toHaveCount(0)
  await expect(popup).toBeHidden()
})

test('the Tune popup owns its shortcut and Escape while both tools are open', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Opens the separate Tune popup by hovering the headline.')
  await page.getByRole('button', { name: 'Project development tools' }).click()
  const panel = page.getByRole('complementary', { name: 'Developer tools' })
  await page.locator('[data-portfolio-tuning="intro.headline"]').hover()
  await page
    .getByRole('button', { name: 'Tune Intro headline', exact: true })
    .click()
  const popup = page.getByRole('region', {
    name: 'Tune Intro headline',
    exact: true,
  })
  const filter = popup.getByRole('searchbox')
  await filter.click()
  await page.keyboard.press('Meta+k')
  await expect(filter).toBeFocused()
  await expect(panel).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(popup).toBeHidden()
  await expect(panel).toBeVisible()
  await page.keyboard.press('Meta+k')
  await expect(panel.getByRole('searchbox')).toBeFocused()
})
