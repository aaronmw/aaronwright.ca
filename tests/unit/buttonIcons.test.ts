import { expect, it } from 'vitest'
import { portfolioButtonKit } from '@/components/one-pager/buttonFaceTuning'
import {
  actionDefaults,
  authoredFace,
  portfolioGlyph,
} from '@/components/portfolio/presentation/actionFaces'

it('resolves Pro, brand and custom glyphs against the configured kit', () => {
  for (const [name, family, weight] of [
    ['circle-arrow-right', 'classic', 'solid'],
    ['circle-arrow-right', 'sharp-duotone', 'light'],
    ['linkedin', 'brands', 'regular'],
    ['arrow-right-long-slash-forward', 'kit', 'regular'],
  ])
    expect(portfolioButtonKit.has({ name, family, weight })).toBe(true)

  expect(portfolioButtonKit.has({ name: 'linkedin', family: 'classic', weight: 'solid' })).toBe(false)
  expect(
    portfolioButtonKit.has({ name: 'unavailable-portfolio-glyph', family: 'sharp', weight: 'solid' }),
  ).toBe(false)
  for (const [, icon] of Object.values(actionDefaults)) {
    if (icon) expect(portfolioButtonKit.has(portfolioGlyph(icon))).toBe(true)
  }
  expect(authoredFace(true)).toEqual({ showLabel: true, left: null, right: null })
  expect(portfolioButtonKit.has(portfolioButtonKit.random())).toBe(true)
})
