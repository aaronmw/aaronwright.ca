import { OnePagerPortfolio } from '@/components/one-pager/OnePagerPortfolio'

export default function OnePagerLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <>
      <OnePagerPortfolio />
      {children}
    </>
  )
}
