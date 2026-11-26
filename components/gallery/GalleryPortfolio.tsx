import dynamic from 'next/dynamic'
import { mosaicProjects } from '@/lib/mosaic'
import { HOME_SEO, mosaicSeoCopy } from '@/lib/siteMetadata'
import { Gallery } from './Gallery'
import { galleryProject } from './projects'

const DevelopmentGallery =
  process.env.NODE_ENV === 'development'
    ? dynamic(() =>
        import('./GalleryDevelopment').then(
          module => module.GalleryDevelopment,
        ),
      )
    : null

export function GalleryPortfolio() {
  const projects = mosaicProjects.map(project => ({
    ...galleryProject(project),
    pageTitle: mosaicSeoCopy(project).title,
  }))
  return DevelopmentGallery ? (
    <DevelopmentGallery
      projects={projects}
      galleryTitle={HOME_SEO.title}
    />
  ) : (
    <Gallery
      projects={projects}
      galleryTitle={HOME_SEO.title}
    />
  )
}
