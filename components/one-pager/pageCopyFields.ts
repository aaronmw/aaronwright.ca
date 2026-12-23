import { portfolioIdentity } from '@/lib/portfolioIdentity'

export const pageCopy = {
  name: portfolioIdentity.name,
  role: portfolioIdentity.role.join(' & '),
  projectsHeading: 'Projects',
  viewed: 'Viewed',
  resume: 'Resume',
  linkedIn: 'LinkedIn',
  figma: 'Figma Community',
  email: 'Email me',
}

export type PageCopyField = keyof typeof pageCopy

export const projectLinkTemplate = 'Visit {project}'

export function projectLinkKey(projectId: string) {
  return `${projectId}/linkLabel`
}

export function pageCopyKey(field: PageCopyField) {
  return `page/${field}`
}
