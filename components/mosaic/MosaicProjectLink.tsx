import { projectLinkKey, projectLinkTemplate } from '../one-pager/pageCopyFields'
import { PageAction } from '../one-pager/PageCopy'
import { PortfolioActionLink } from '@/components/portfolio/presentation/PortfolioActionLink'
import styles from './MosaicViewer.module.css'

/** Public project destination shared by every notes box. */
export function MosaicProjectLink({
  projectId,
  href,
  title,
}: {
  projectId: string
  href: string
  title: string
}) {
  const projectName = title.replace(/\u00ad/g, '')
  return (
    <PageAction id={projectLinkKey(projectId)} source={projectLinkTemplate} label={`Edit ${title} link label`}>
      {(label, events, face, labelEditor) => (
        <PortfolioActionLink
          face={face} labelEditor={labelEditor}
          {...events}
          data-copy-project={events ? projectName : undefined}
          className={styles.projectLink}
          href={href}
          external
          compact
          trailingIcon="external"
        >
          {label.replaceAll('{project}', () => projectName)}
        </PortfolioActionLink>
      )}
    </PageAction>
  )
}
