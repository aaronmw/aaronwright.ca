'use client'

import Image from 'next/image'
import { useState, type Ref } from 'react'
import { designSizes } from '@/lib/portfolioTokens'
import type { MosaicMedia } from './types'

export function coverSizes({ width, height }: MosaicMedia) {
  const [size, unit] = designSizes['--one-pager-card-size']
  return `${Math.ceil(size * Math.min(1, width / height))}${unit}`
}

const missing = '/portfolio/missing-media.svg'

/** Posters and static previews share one responsive image and fallback. */
export function PreviewImage({
  ref, src = missing, sizes, className, hidden, onReady,
}: {
  ref?: Ref<HTMLImageElement>
  src?: string
  sizes: string
  className: string
  hidden?: boolean
  onReady?: () => void
}) {
  const [failed, setFailed] = useState(false)
  return (
    <Image
      ref={ref}
      src={failed ? missing : src}
      sizes={sizes}
      fill
      loading="eager"
      alt=""
      data-media-preview=""
      className={className}
      hidden={hidden}
      draggable={false}
      onLoad={onReady}
      onError={() => {
        if (failed || src === missing) onReady?.()
        else setFailed(true)
      }}
    />
  )
}
