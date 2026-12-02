import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { CardVideoEditor } from '@/components/one-pager/CardVideoEditor'
import type { MosaicProject } from '@/components/mosaic/types'

const project: MosaicProject = {
  id: 'phone',
  slug: 'phone',
  title: 'Phone',
  summary: '',
  composition: {
    focal: { x: 0.5, y: 0.5 },
    target: { x: 0.5, y: 0.5 },
    zoom: 1,
  },
  media: [
    {
      id: 'cover',
      slug: 'cover',
      src: '/clip.mp4',
      poster: '/poster.jpg',
      alt: '',
      video: true,
      width: 320,
      height: 640,
      clip: { kind: 'phone' },
      segments: [
        {
          start: 2,
          end: 4,
          speed: 0.5,
          fadeIn: false,
          fadeOut: true,
          fadeOutColor: 'white',
        },
        { start: 0, end: 1, fadeIn: false, fadeOut: false },
      ],
    },
  ],
}

it('shows the cover shape and playback order without becoming a viewer return target', () => {
  const html = renderToStaticMarkup(
    <CardVideoEditor
      project={project}
      change={() => {}}
    />,
  )
  expect(html).toContain('data-card-video-preview')
  expect(html).not.toContain('data-mosaic-project=')
  expect(html).toContain('data-sizing="square"')
  expect(html).toContain('--card-ratio:0.5')
  expect(html).toContain('--mosaic-media-mask:')
  expect(html).toContain('data-mosaic-video="cover"')
  expect(html).toMatch(/1 · 2\.00–4\.00s[\s\S]*2 · 0\.00–1\.00s/)
  expect(html).toContain('Fade out to')
  expect(html).toContain('<option value="white" selected="">White</option>')
  expect(html).toContain('Drag loop start')
  expect(html).toContain('Drag loop end')
  expect(html).toContain('Play All')
  expect(html).toContain('Use full video')
})

it('requires source metadata before editing an untrimmed cover, and omits the editor on still covers', () => {
  const full = {
    ...project,
    media: [{ ...project.media[0], segments: undefined }],
  }
  const html = renderToStaticMarkup(
    <CardVideoEditor
      project={full}
      change={() => {}}
    />,
  )
  expect(html).toMatch(/<fieldset[^>]+disabled/)
  expect(html).toContain('Loading video duration')
  const still = {
    ...full,
    media: [{ ...full.media[0], video: false }, project.media[0]],
  }
  expect(
    renderToStaticMarkup(
      <CardVideoEditor
        project={still}
        change={() => {}}
      />,
    ),
  ).toBe('')
})
