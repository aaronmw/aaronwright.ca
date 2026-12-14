import { expect, test } from '@playwright/test'
import { portfolioReady, viewerReady } from '../../scripts/qa/tasks.mjs'

test('the homepage has an inline biography and nine keyboard-accessible projects', async ({
  page,
}) => {
  await page.goto('/')
  await portfolioReady(page)
  await expect(
    page.getByRole('heading', { name: /Aaron M\. Wright/i, level: 1 }),
  ).toBeVisible()
  await expect(page.locator('#about a[href^="mailto:"]')).toBeVisible()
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
  await sections.first().evaluate(section => section.scrollIntoView({ block: 'center', behavior: 'instant' }))
  await page.keyboard.press('ArrowDown')
  await expect(sections.first()).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(sections.nth(1)).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(sections.first()).toBeFocused()
  await page.keyboard.press('Enter')
  await viewerReady(page)
  await expect(page).toHaveURL('/work/loopio')
  await page.keyboard.press('Escape')
  await expect(sections.first()).toBeFocused()
})

test('display mode follows System, retains overrides and works inside the viewer', async ({
  page,
}) => {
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
})
