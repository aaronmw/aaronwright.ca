import dynamic from 'next/dynamic'
import { authoredScreenshotDescriptions } from '@/lib/portfolio'
import { mosaicProjects } from '@/lib/mosaic'
import { HOME_SEO, mosaicSeoCopy } from '@/lib/siteMetadata'
import { OnePager } from './OnePager'
import { onePagerProjects } from './projects'

const DevelopmentOnePager =
  process.env.NODE_ENV === 'development'
    ? dynamic(() =>
        import('./OnePagerDevelopment').then(
          module => module.OnePagerDevelopment,
        ),
      )
    : null

export function OnePagerPortfolio() {
  const projects = onePagerProjects(mosaicProjects).map(project => ({
    ...project,
    pageTitle: mosaicSeoCopy(project).title,
  }))
  const about = mosaicProjects.find(project => project.about)?.about
  if (!about) throw new Error('Missing portfolio biography')
  const props = {
    projects,
    galleryTitle: HOME_SEO.title,
    biography: about.overviewMarkdown,
  }
  return DevelopmentOnePager ? (
    <DevelopmentOnePager
      {...props}
      descriptions={authoredScreenshotDescriptions()}
    />
  ) : (
    <OnePager {...props} />
  )
}
