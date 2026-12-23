import { cn } from '@/lib/cn'
import type { CSSProperties, ReactNode } from 'react'
import type { MosaicMedia } from './types'
import { mediaCover, mediaMask } from './mediaClip'
import treatment from './mediaTreatment.module.css'

/** Clip pixels only; preserve the viewer's layout, controls and hit targets. */
export function MosaicMediaClip({
  clip,
  children,
}: {
  clip: MosaicMedia['clip']
  children: ReactNode
}) {
  return (
    <div
      className={cn(treatment.clip, mediaCover(clip) && treatment.cover, 'contents')}
      style={{ '--mosaic-media-mask': mediaMask(clip) } as CSSProperties}
    >
      {children}
    </div>
  )
}
