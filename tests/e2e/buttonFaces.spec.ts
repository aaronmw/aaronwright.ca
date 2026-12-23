import { expect, test, type Locator } from '@playwright/test'
import { viewerReady } from '../../scripts/qa/tasks.mjs'

async function expectSlots(action: Locator, parts: string[]) {
  await expect
    .poll(() =>
      action
        .locator(':scope > [data-face-slot], :scope > [data-copy-label]')
        .evaluateAll(nodes => nodes.map(node => node.getAttribute('data-face-slot') ?? 'label')),
    )
    .toEqual(parts)
  await expect
    .poll(() =>
      action.locator('[data-face-slot]').evaluateAll(slots =>
        slots.every(slot => {
          const box = slot.getBoundingClientRect()
          const action = slot.parentElement!
          const parent = action.getBoundingClientRect()
          const style = getComputedStyle(action)
          const edge = slot.getAttribute('data-face-slot') === 'left' ? 'left' : 'right'
          const contentEdge = edge === 'left' ? parent.left + parseFloat(style.paddingLeft) : parent.right - parseFloat(style.paddingRight)
          // Contact links center a lone icon in their equal-width grid columns.
          const offset = action.hasAttribute('data-icon-only') && style.justifyContent === 'center'
            ? box.x + box.width / 2 - (parent.x + parent.width / 2)
            : box[edge] - contentEdge
          return box.width > 0 && Math.abs(box.height - box.width) <= 1 && Math.abs(offset) <= 1
        }),
      ),
    )
    .toBe(true)
}

test('edit all six button faces, retain a hidden label and reset one action', async ({ page }) => {
  await page.goto('/')
  const link = page.locator('a[data-portfolio-tuning="page/linkedIn"]:not([inert] *)')
  const sibling = page.locator('a[data-portfolio-tuning="page/figma"]')
  const popup = page.getByRole('region', { name: 'Tune LinkedIn', exact: true })
  const field = page.getByRole('textbox', { name: 'Edit LinkedIn label' })
  await link.dblclick()
  await expect(field).toBeFocused()
  await expect(field.locator('xpath=ancestor::a | ancestor::button')).toHaveCount(0)
  await expect(popup).toBeHidden()
  await field.fill('My design profile')
  await field.press('Enter')
  await link.hover()
  await page.getByRole('button', { name: 'Tune LinkedIn', exact: true }).click()
  const property = (name: string) => popup.getByLabel(`${name} — LinkedIn only`, { exact: true })
  const label = property('Show label')
  const left = property('Left icon')
  const right = property('Right icon')
  await expectSlots(link, ['left'])
  await label.check()
  await expectSlots(link, ['left', 'label'])
  await left.uncheck()
  await expectSlots(link, ['label'])
  await label.uncheck()
  // Zero or two icons temporarily restore the label without changing the setting.
  await expect(label).not.toBeChecked()
  await expectSlots(link, ['label'])
  await expect(popup.getByText(/Label shown until exactly one icon/)).toBeVisible()
  await right.check()
  await expectSlots(link, ['right'])
  await label.check()
  await expectSlots(link, ['label', 'right'])
  await left.check()
  await expectSlots(link, ['left', 'label', 'right'])
  const name = property('Right icon name')
  await property('Right icon family').selectOption('classic')
  await property('Right icon weight').selectOption('solid')
  await name.fill('circle-arrow-right')
  await expect(link.locator('[data-face-slot="right"] i')).toHaveClass(/fa-circle-arrow-right/)
  await name.fill('not-an-installed-glyph')
  await expect(name).toHaveAttribute('aria-invalid', 'true')
  await expect(link.locator('[data-face-slot="right"] i')).toHaveClass(/fa-circle-arrow-right/)
  await label.uncheck()
  await expectSlots(link, ['left', 'label', 'right'])
  await left.uncheck()
  await expectSlots(link, ['right'])
  const chosen = await link.locator('[data-face-slot] i').getAttribute('class')
  await expect(link).toHaveAccessibleName('My design profile')
  await expectSlots(sibling, ['left'])

  await page.reload()
  await expect(link).toHaveAccessibleName('My design profile')
  await expect(link.locator('[data-face-slot] i')).toHaveAttribute('class', chosen!)
  await link.focus()
  await expect(link.getByRole('tooltip')).toHaveText('My design profile')
  await link.press('Escape')
  await expect(link.getByRole('tooltip')).toHaveCount(0)
  await link.hover()
  await expect(link.getByRole('tooltip')).toBeVisible()
  await link.press('F2')
  await expect(field).toBeFocused()
  await field.fill('Discarded')
  await field.press('Escape')
  await expect(link).toBeFocused()
  await expect(popup).toBeHidden()

  await page.getByRole('button', { name: 'Project development tools' }).click()
  const panel = page.getByRole('complementary', { name: 'Developer tools' })
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (value: string) => {
          document.documentElement.dataset.testClipboard = value
        },
      },
    }),
  )
  await panel.getByRole('button', { name: 'Copy changes' }).click()
  await expect
    .poll(async () => {
      const json = await page.locator('html').getAttribute('data-test-clipboard')
      return json ? JSON.parse(json) : undefined
    })
    .toEqual({
      tuning: { targets: {
        'page/linkedIn': { base: {
          'button-label': 'My design profile',
          'left-icon': false, 'right-icon': true, 'right-icon-name': 'circle-arrow-right',
          'right-icon-family': 'classic', 'right-icon-weight': 'solid',
        } },
      } },
    })
  await panel.getByLabel('Element', { exact: true }).selectOption('page/linkedIn')
  const panelLabel = panel.getByRole('textbox', { name: 'Label — LinkedIn only', exact: true })
  await expect(panelLabel).toHaveValue('My design profile')
  await panelLabel.fill('Profile from the panel')
  await expect(link).toHaveAccessibleName('Profile from the panel')
  await expect(popup.getByRole('textbox', { name: 'Label — LinkedIn only', exact: true })).toHaveValue('Profile from the panel')
  await popup.getByRole('button', { name: 'Close page controls' }).click()
  await panel.press('Escape')
  await link.hover()
  await page.getByRole('button', { name: 'Tune LinkedIn', exact: true }).click()
  await popup.getByRole('button', { name: 'Edit label' }).click()
  await expect(field).toBeFocused()
  await field.fill('My portfolio')
  await field.press('Enter')
  await expect(link).toHaveAccessibleName('My portfolio')
  if (!await popup.isVisible()) {
    await link.hover()
    await page.getByRole('button', { name: 'Tune LinkedIn', exact: true }).click()
  }
  for (const part of ['Right icon name', 'Right icon family', 'Right icon weight', 'Right icon', 'Left icon'])
    await popup.getByRole('button', { name: `Reset ${part} — LinkedIn only`, exact: true }).click()
  await popup.getByRole('button', { name: 'Close page controls' }).click()
  await expectSlots(link, ['left'])
  await expect(link).toHaveAccessibleName('My portfolio')
  await link.press('Meta+e')
  await expect(field).toBeFocused()
  await page.locator('#about').click({ position: { x: 10, y: 20 } })
  await expect(field).toBeHidden()
  await expect(popup).toBeHidden()
})

test('the shared viewer close button keeps its native activation across projects', async ({ page }) => {
  await page.goto('/work/freshbooks')
  await viewerReady(page)
  const close = page.getByRole('button', { name: 'Close this Project', exact: true })
  await expect(page.locator('[data-portfolio-loading]')).toHaveCount(0)
  await expect(close).toHaveAttribute('data-portfolio-tuning', 'freshbooks/actions/close-project')
  await close.focus()
  await expect(close).toBeFocused()
  await close.hover()
  await page.getByRole('button', { name: /Tune .*Close this Project/ }).click()
  const popup = page.getByRole('region', { name: /Tune .*Close this Project/ })
  await popup.getByLabel('Show label — All Close this Project buttons', { exact: true }).check()
  await expectSlots(close, ['left', 'label'])
  await popup.getByRole('button', { name: 'Close page controls' }).click()
  const mode = page.getByRole('dialog').getByRole('button', { name: /^Display mode:/ })
  const modeBox = await mode.boundingBox()
  const closeBox = await close.boundingBox()
  expect(Math.abs(modeBox!.x + modeBox!.width - closeBox!.x)).toBeLessThanOrEqual(1)
  await close.press('Enter')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.setViewportSize({ width: 1100, height: 760 })
  await page.goto('/work/loopio')
  await viewerReady(page)
  await expect(close).toHaveAttribute('data-portfolio-tuning', 'loopio/actions/close-project')
  await expectSlots(close, ['left', 'label'])
  const before = page.getByRole('button', { name: 'The Challenge', exact: true })
  await expect(before.locator('[data-face-slot="left"]')).toBeVisible()
  await expect.poll(() => before.evaluate(button => {
    const scroll = button.closest('[aria-label="Project details"]')!
    const row = button.getBoundingClientRect()
    const marker = button.querySelector('[data-face-slot="left"]')!.getBoundingClientRect()
    const arm = getComputedStyle(button, '::before')
    const start = row.left + parseFloat(arm.insetInlineStart)
    const parent = scroll.querySelector('h3 [aria-expanded="true"] [data-face-slot="left"]')!.getBoundingClientRect()
    return Math.abs(row.left - scroll.getBoundingClientRect().left) < 1
      && Math.abs(row.width - scroll.clientWidth) < 1
      && Math.abs(start - (parent.left + parent.width / 2)) < 1
      && Math.abs(start + parseFloat(arm.inlineSize) - (marker.left + marker.width / 2)) < 1
  })).toBe(true)
  await expectSlots(page.getByRole('link', { name: /Visit Loopio/ }), ['label', 'right'])
  await before.press('Meta+e')
  const editor = page.locator('[data-inline-copy-editor]')
  await expect(editor).toBeFocused()
  await expect(page.getByRole('region', { name: /Tune.*before/i })).toBeHidden()
  await expect.poll(() => editor.evaluate(field => {
    const { left, top, right, bottom } = field.getBoundingClientRect()
    return [[left + 2, top + 2], [right - 2, bottom - 2]].every(([x, y]) => field.contains(document.elementFromPoint(x, y)))
  })).toBe(true)
  await page.keyboard.press('Escape')
  await expect(before).toBeFocused()
})
