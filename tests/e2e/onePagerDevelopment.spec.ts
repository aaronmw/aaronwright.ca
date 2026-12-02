import { expect, test } from '@playwright/test'
import { notesReady, portfolioReady, viewerReady } from '../../scripts/qa/tasks.mjs'

test('edit headline Markdown in place and copy only changed fields from the dev panel', async ({
  page,
}) => {
  await page.goto('/')
  await portfolioReady(page)
  const headline = page.getByRole('group', { name: 'Edit intro headline' })
  await headline.click()
  await expect(page.getByRole('textbox', { name: 'Edit intro headline' })).toHaveCount(0)
  await headline.dblclick()
  const editor = page.getByRole('textbox', { name: 'Edit intro headline' })
  const original = await editor.inputValue()
  await editor.fill('Some _new copy_')
  await editor.press('Tab')
  await expect(page.locator('#about em', { hasText: 'new copy' })).toHaveCSS(
    'font-style',
    'normal',
  )
  await page.reload()
  await expect(page.locator('#about em', { hasText: 'new copy' })).toBeVisible()
  await page.getByRole('button', { name: 'Project development tools' }).click()
  const panel = page.getByRole('complementary', { name: 'Developer tools' })
  await expect(panel.locator('textarea:visible')).toHaveCount(0)
  await expect(
    panel.getByRole('spinbutton', { name: /Travel from centre/ }),
  ).toHaveValue('20')
  await expect(
    panel.getByRole('spinbutton', { name: /Cycle duration/ }),
  ).toHaveValue('2')
  await expect(
    panel.getByRole('searchbox', { name: 'Filter settings' }),
  ).toBeVisible()
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText(text: string) {
          document.documentElement.dataset.copied = text
          return Promise.resolve()
        },
      },
    }),
  )
  await panel.getByRole('button', { name: 'Copy settings' }).click()
  await expect
    .poll(() => page.locator('html').getAttribute('data-copied'))
    .toBe(JSON.stringify({ intro: { headline: 'Some _new copy_' } }, null, 2))
  await page.keyboard.press('Escape')
  await headline.press('F2')
  await editor.fill(original)
  await editor.press('Tab')
  await page.getByRole('button', { name: 'Project development tools' }).click()
  await expect(
    panel.getByRole('button', { name: 'Copy settings' }),
  ).toBeDisabled()
})

test('selects headings on the first click and renames without toggling twice', async ({ page }) => {
  await page.goto('/work/loopio')
  await viewerReady(page)
  await notesReady(page, true)
  const details = page.getByRole('region', { name: 'Project details', exact: true })
  const drawer = (name: string) => details.getByRole('button', { name, exact: true })
  const field = details.locator('input[data-inline-copy-editor]')

  await expect(drawer('Midpoint')).toHaveCount(0)
  await expect(drawer('Before')).toHaveAttribute('aria-expanded', 'true')
  const slider = page.getByRole('slider', { name: 'Before and after comparison' })
  await expect(slider).toHaveValue('100')
  await drawer('Slide 2').dblclick()
  await expect(field).toBeFocused()
  await field.fill('Design patterns')
  await field.press('Enter')
  await expect(drawer('Design patterns')).toBeFocused()
  await expect(drawer('Design patterns')).toHaveAttribute('aria-expanded', 'true')
  await drawer('Slide 1').click()
  await expect(drawer('Slide 1')).toHaveAttribute('aria-expanded', 'true')

  await drawer('After').press('F2')
  await field.fill('Discard this')
  await field.press('Escape')
  await expect(drawer('After')).toBeFocused()
  await expect(drawer('Before')).toHaveAttribute('aria-expanded', 'true')

  await drawer('After').dblclick()
  await field.fill('Redesign')
  await field.press('Tab')
  await expect(drawer('Redesign')).toHaveAttribute('aria-expanded', 'true')
  await drawer('Redesign').click()
  await expect(drawer('Redesign')).toHaveAttribute('aria-expanded', 'false')

  await page.reload()
  await viewerReady(page)
  await expect(drawer('Design patterns')).toBeVisible()
  await expect(drawer('Redesign')).toBeVisible()
})
