import { connection } from 'next/server'
import { OnePagerPortfolio } from '@/components/one-pager/OnePagerPortfolio'
import { mosaicUrl } from '@/components/mosaic/routing'
import { mosaicProjects } from '@/lib/mosaic'
import { PortfolioRoute } from './PortfolioRoute'

const paths = [
  '/',
  '/work',
  ...mosaicProjects.filter(project => !project.about).map(project => mosaicUrl(project)),
]

export default async function OnePagerLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // Render the portfolio with the same request URL as the page that validates it.
  await connection()
  return (
    <>
      <PortfolioRoute paths={paths}>
        <OnePagerPortfolio />
      </PortfolioRoute>
      {children}
    </>
  )
}
