import { expect, test, type Locator } from '@playwright/test'
import { introHeadline } from '../../components/one-pager/introCopy'
import { notesReady, portfolioReady, setDetailsReading, viewerReady } from '../../scripts/qa/tasks.mjs'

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
  await expect(editor).toHaveText(introHeadline, { useInnerText: true })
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
  await panel.getByRole('button', { name: 'Copy changes' }).click()
  await expect
    .poll(() => page.locator('html').getAttribute('data-copied'))
    .toBe(JSON.stringify({ intro: { headline: 'Some _new copy_' } }, null, 2))
  await page.keyboard.press('Escape')
  await headline.press('Meta+e')
  await editor.fill(introHeadline)
  await editor.press('Tab')
  await page.getByRole('button', { name: 'Project development tools' }).click()
  await expect(
    panel.getByRole('button', { name: 'Copy changes' }),
  ).toBeDisabled()
})

test('selects headings on the first click and renames without toggling twice', async ({ page }) => {
  await page.goto('/work/loopio')
  await viewerReady(page)
  await notesReady(page)
  const details = page.getByRole('region', { name: 'Project details', exact: true })
  const drawer = (name: string) => details.getByRole('button', { name, exact: true })
  const field = details.locator('[data-inline-copy-editor]')

  const slider = page.getByRole('slider', { name: 'Before and after comparison' })
  await expect(slider).toHaveAttribute('aria-valuetext', '100% Before, 0% After')
  await setDetailsReading(page, true)
  await expect(drawer('Midpoint')).toHaveCount(0)
  if (await page.evaluate(() => matchMedia('(orientation: portrait), (max-width: 42rem), (max-height: 30rem)').matches)) {
    const launcher = page.locator('[data-project-launcher]')
    const title = details.getByRole('heading', { level: 3 }).getByRole('button')
    const tree = page.locator('[data-project-tree]')
    const choose = async (name: string) => {
      await launcher.click()
      await tree.getByRole('button', { name: 'Expand Loopio', exact: true }).click()
      if (name === 'The Results') await tree.getByRole('button', { name: 'Expand Before/After', exact: true }).click()
      await tree.getByRole('button', { name, exact: true }).click()
    }
    await choose('Documenting the System')
    await title.press('Meta+e')
    await expect(field).toBeFocused()
    await field.fill('Design patterns')
    await field.press('Enter')
    await expect(title).toBeFocused()
    await expect(title).toContainText('Design patterns')
    await choose('The Results')
    const results = drawer('Edit The Results title')
    await results.press('Meta+e')
    await field.fill('Discard this')
    await field.press('Escape')
    await expect(results).toBeFocused()
    await results.click()
    await field.fill('Redesign')
    await field.press('Tab')
    await expect(drawer('Edit Redesign title')).toBeVisible()
    await page.reload()
    await viewerReady(page)
    await setDetailsReading(page, true)
    await launcher.click()
    await tree.getByRole('button', { name: 'Expand Loopio', exact: true }).click()
    await expect(tree.getByRole('button', { name: 'Design patterns' })).toBeVisible()
    await expect(tree.getByRole('button', { name: 'Redesign', exact: true })).toBeVisible()
    return
  }
  await expect(drawer('The Challenge')).toHaveAttribute('aria-expanded', 'true')
  const comparison = drawer('Before/After')
  await drawer('Documenting the System').dblclick()
  await expect(field).toBeFocused()
  await field.fill('Design patterns')
  await field.press('Enter')
  await expect(drawer('Design patterns')).toBeFocused()
  await expect(drawer('Design patterns')).toHaveAttribute('aria-expanded', 'true')
  await comparison.click()
  await expect(comparison).toHaveAttribute('aria-expanded', 'true')

  await drawer('The Results').press('Meta+e')
  await field.fill('Discard this')
  await field.press('Escape')
  await expect(drawer('The Results')).toBeFocused()
  await expect(drawer('The Challenge')).toHaveAttribute('aria-expanded', 'true')

  await drawer('The Results').dblclick()
  await field.fill('Redesign')
  await field.press('Tab')
  await expect(drawer('Redesign')).toHaveAttribute('aria-expanded', 'true')
  await drawer('Redesign').click()
  await expect(drawer('Redesign')).toHaveAttribute('aria-expanded', 'false')

  await page.reload()
  await viewerReady(page)
  await setDetailsReading(page, true)
  await expect(drawer('Design patterns')).toBeVisible()
  await expect(drawer('Redesign')).toBeVisible()
})

test('keeps the shaded headline and drag handle on the live hero edge', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Exercises the desktop pointer drag.')
  // Leave room for the padded identity to fit inside the 30vh minimum.
  await page.setViewportSize({ width: 1800, height: 1600 })
  await page.goto('/')
  const hero = page.locator('[data-portfolio-tuning="intro.hero"]')
  const handle = page.getByRole('button', { name: 'Adjust Hero height' })
  const headline = page.getByRole('group', { name: 'Edit intro headline' })

  async function hoverHero() {
    // The centred name is an independently tunable child of the hero.
    const position = await hero.evaluate(element => ({
      x: element.clientWidth / 2, y: element.clientHeight - 24,
    }))
    await hero.hover({ position })
  }

  async function expectEdge(y: number) {
    await expect.poll(async () => {
      const paintedTop = await headline.evaluate(element => {
        const deck = element.parentElement!
        return deck.getBoundingClientRect().top + parseFloat(getComputedStyle(deck, '::before').top)
      })
      const grip = await handle.boundingBox()
      return [Math.round(paintedTop), grip && Math.round(grip.y + grip.height / 2)]
    }).toEqual([y, y])
  }

  async function drag(delta: number, expected: number) {
    const grip = (await handle.boundingBox())!
    const x = grip.x + grip.width / 2, y = grip.y + grip.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x, y + delta, { steps: 8 })
    await expectEdge(expected)
    await page.mouse.up()
  }

  await hoverHero()
  await expectEdge(672)
  await drag(400, 1072)
  await page.reload()
  await portfolioReady(page)
  await hoverHero()
  await expectEdge(1072)

  // The handle saved a 67vh maximum. The 30vh minimum leaves 592px of travel.
  const portrait = hero.locator('img')
  const identity = hero.locator('[data-one-pager-hero-content]')
  for (const [scroll, height] of [[120, 952], [250, 822], [592, 480], [720, 480], [1072, 480], [300, 772], [120, 952], [0, 1072]]) {
    const centerError = await identity.evaluate((heading, y) => {
      window.scrollTo({ top: y, behavior: 'instant' })
      // Sample before GSAP catches up, including while the compact bar is still exiting.
      const rect = heading.getBoundingClientRect()
      const height = parseFloat(getComputedStyle(heading).getPropertyValue('--hero-visible-height'))
      return rect.top + rect.height / 2 - height / 2
    }, scroll)
    if (scroll <= 592) expect(Math.abs(centerError)).toBeLessThan(1)
    await expect(portrait).toHaveCSS('height', `${height}px`)
    if (scroll > 592) {
      await expect(hero).toHaveAttribute('data-stuck', '')
      await expect(hero).not.toHaveAttribute('data-header-entering', '')
      await expect(identity).toHaveCSS('opacity', '1')
    } else {
      await expect(hero).not.toHaveAttribute('data-stuck', '')
      await expect.poll(() => identity.evaluate(element => {
        const rect = element.getBoundingClientRect()
        return Math.round(rect.top + rect.height / 2)
      })).toBe(height / 2)
    }
  }
  await hoverHero()
  await drag(-432, 640)
  await page.getByRole('region', { name: 'Tune Hero', exact: true })
    .getByRole('button', { name: 'Reset Maximum height', exact: true }).click()
  await expectEdge(672)
})

/** Character boxes catch changed wrap points even when the total height stays the same. */
function copyGeometry(locator: Locator) {
  return locator.evaluate(element => {
    const range = document.createRange()
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
    const chars = []
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent ?? ''
      for (let i = 0; i < text.length; i++) {
        range.setStart(node, i)
        range.setEnd(node, i + 1)
        const { x, y, width, height } = range.getBoundingClientRect()
        chars.push({ char: text[i], x, y, width, height })
      }
    }
    return chars
  })
}

function expectCopyInPlace(before: Awaited<ReturnType<typeof copyGeometry>>, after: typeof before) {
  expect(after.map(box => box.char)).toEqual(before.map(box => box.char))
  const shifts = after.flatMap((box, i) => {
    // Native editing gives a soft-wrap space a selectable width. Compare its line
    // and origin, and compare the full rectangle of every painted character.
    const keys = box.char.trim() ? ['x', 'y', 'width', 'height'] as const : ['x', 'y'] as const
    return keys.map(key => Math.abs(box[key] - before[i][key]))
  })
  expect(Math.max(...shifts)).toBeLessThanOrEqual(1)
}

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`FreshBooks copy keeps its text, caret and adjacent controls in place at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await page.goto('/work/freshbooks')
    await viewerReady(page)
    await notesReady(page)
    await setDetailsReading(page, true)
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    const dock = page.locator('[data-project-details-dock]')
    const summary = dock.locator('[data-portfolio-tuning="freshbooks/summary"]')
    const paragraph = summary.locator('p')
    const editor = dock.getByRole('textbox')
    const visit = dock.getByRole('link', { name: /Visit FreshBooks/ })
    await paragraph.scrollIntoViewIfNeeded()
    const initial = await copyGeometry(paragraph)
    const lines = Array.from(new Set(initial.map(box => box.y)))
    expect(lines.length).toBeGreaterThanOrEqual(2)

    for (const y of [lines[0], lines[Math.floor(lines.length / 2)], lines[lines.length - 1]]) {
      const letters = initial.map((box, i) => ({ ...box, i })).filter(box => box.y === y && box.char.trim())
      const point = letters[Math.floor(letters.length / 2)]
      const button = await visit.boundingBox()
      await page.mouse.dblclick(point.x + point.width * 0.2, y + point.height / 2)
      await expect(editor).toBeFocused()
      expect(await editor.evaluate(node => {
        const selection = getSelection()!
        const prefix = document.createRange()
        prefix.selectNodeContents(node)
        prefix.setEnd(selection.anchorNode!, selection.anchorOffset)
        return selection.isCollapsed ? prefix.toString().length : -1
      })).toBe(point.i)
      expectCopyInPlace(initial, await copyGeometry(editor))
      const editedButton = await visit.boundingBox()
      for (const edge of ['x', 'y', 'width', 'height'] as const) {
        expect(Math.abs(editedButton![edge] - button![edge])).toBeLessThanOrEqual(1)
      }
      await expect(page.getByRole('region', { name: /^Tune / })).toHaveCount(0)
      await editor.press('Escape')
    }

    const heading = dock.getByRole('group', { name: 'Edit FreshBooks title', exact: true })
    const headingBefore = await copyGeometry(heading)
    await heading.dblclick()
    await expect(editor).toBeFocused()
    expectCopyInPlace(headingBefore, await copyGeometry(editor))
    await editor.press('Escape')

    const icon = visit.locator('[data-face-slot="right"]')
    await visit.scrollIntoViewIfNeeded()
    const iconBefore = await icon.boundingBox()
    await visit.locator('[data-copy-label]').dblclick()
    await expect(editor).toBeFocused()
    await expect(editor).toHaveText('Visit {project}')
    expect(await editor.evaluate(node => node.closest('a, button'))).toBeNull()
    const editIcon = await dock.locator('[data-copy-project] [data-face-slot="right"]').boundingBox()
    expect(Math.abs(editIcon!.x - iconBefore!.x)).toBeLessThanOrEqual(1)
    expect(Math.abs(editIcon!.y - iconBefore!.y)).toBeLessThanOrEqual(1)
    await editor.fill('Visit the project')
    await editor.press('Enter')
    const plainAction = dock.getByRole('link', { name: /Visit the project/ }).locator('[data-copy-label]')
    const actionBefore = await copyGeometry(plainAction)
    await plainAction.dblclick()
    expectCopyInPlace(actionBefore, await copyGeometry(editor))
    await editor.press('Escape')

    await paragraph.dblclick()
    await expect(editor).toBeFocused()
    await page.setViewportSize({ ...viewport, width: viewport.width - 28 })
    await notesReady(page)
    const scroll = dock.getByRole('region', { name: 'Project details' })
    await scroll.evaluate(node => node.scrollBy({ top: 12, behavior: 'instant' }))
    await expect(editor).toBeFocused()
    const resized = await copyGeometry(editor)
    expect(await editor.evaluate(node => getComputedStyle(node).outlineStyle)).not.toBe('none')
    await editor.press('Escape')
    expectCopyInPlace(resized, await copyGeometry(paragraph))
    await paragraph.dblclick()
    await expect(editor).toBeFocused()
    await editor.hover()
    await page.getByRole('button', { name: /Tune .*FreshBooks.*description/i }).click()
    await expect(page.getByRole('region', { name: /Tune .*FreshBooks.*description/i })).toBeVisible()
  })
}
