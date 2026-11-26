import { GalleryPortfolio } from '@/components/gallery/GalleryPortfolio'

export default function GalleryLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <>
      <GalleryPortfolio />
      {children}
    </>
  )
}
