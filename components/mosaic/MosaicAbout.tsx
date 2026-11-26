import { stopNavigationEventsPropagation } from 'yet-another-react-lightbox'
import {
  PortfolioBiography,
  PortfolioAboutName,
  PortfolioAboutHeadline,
  PortfolioAboutLinks,
  PortfolioProfessionalTitle,
} from '@/components/portfolio/presentation/PortfolioAboutContent'
import { PortfolioLogoMark } from '@/components/portfolio/presentation/PortfolioLogoMark'
import { MosaicPortrait } from './MosaicPortrait'
import type { MosaicProject } from './types'
import styles from './MosaicViewer.module.css'

/** About shares the modal lifecycle, but gives the biography its own editorial layout. */
export function MosaicAbout({ project }: { project: MosaicProject }) {
  if (!project.about) return null
  return (
    <div
      className={styles.aboutViewport}
      role="region"
      aria-label="About Aaron Wright"
      {...stopNavigationEventsPropagation()}
    >
      <section className={styles.aboutPage}>
        <div className={styles.aboutColumns}>
          <MosaicPortrait expanded />
          <article
            className={styles.aboutCopy}
            aria-label="Biography"
          >
            <header className={styles.aboutMasthead}>
              <div className={styles.aboutIdentity}>
                <PortfolioLogoMark className={styles.aboutLogo} />
                <PortfolioAboutName />
              </div>
              <PortfolioProfessionalTitle />
            </header>
            <PortfolioAboutHeadline />
            <PortfolioBiography markdown={project.about.overviewMarkdown} />
            <footer className={styles.aboutFooter}>
              <PortfolioAboutLinks />
            </footer>
          </article>
        </div>
      </section>
    </div>
  )
}
