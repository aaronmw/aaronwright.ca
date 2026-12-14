'use client'

import { cn } from '@/lib/cn'
import { useMotionMs } from '../portfolio/presentation/PortfolioMotion'
import { useEffect, useState, type ReactNode, type Ref } from 'react'
import { PortfolioMarkdown } from '@/components/portfolio/presentation/PortfolioText'
import styles from './MosaicBlurbContent.module.css'

/** Keep the Notes panel mounted; only its authored content changes ownership. */
function MosaicBlurbContent({
  markdown,
  stateKey,
  measureRef,
  children,
}: {
  markdown: string
  stateKey: string
  measureRef?: Ref<HTMLDivElement>
  children?: ReactNode
}) {
  const fade = useMotionMs('notesFade')
  const [content, setContent] = useState({
    key: stateKey,
    text: markdown,
    previous: '',
  })
  if (content.key !== stateKey || content.text !== markdown) {
    setContent({
      key: stateKey,
      text: markdown,
      previous: content.key !== stateKey ? content.text : content.previous,
    })
  }
  useEffect(() => {
    if (!content.previous) return
    const timer = setTimeout(
      () => setContent(current => ({ ...current, previous: '' })),
      fade,
    )
    return () => clearTimeout(timer)
  }, [content.key, content.previous, fade])
  return (
    <div
      ref={measureRef}
      className={cn(styles.content, 'relative grid')}
    >
      {content.previous ? (
        <div
          className={cn(styles.outgoing, 'pointer-events-none absolute')}
          aria-hidden="true"
          inert
        >
          <PortfolioMarkdown>{content.previous}</PortfolioMarkdown>
        </div>
      ) : null}
      <div
        key={content.key}
        className={content.previous ? styles.incoming : undefined}
      >
        {children ?? <PortfolioMarkdown>{markdown}</PortfolioMarkdown>}
      </div>
    </div>
  )
}

export function MosaicBlurbRegion({
  id,
  label,
  className,
  markdown,
  stateKey,
  measureRef,
  editor,
}: {
  id: string
  label: string
  className: string
  markdown: string
  stateKey?: string
  measureRef: Ref<HTMLDivElement>
  editor?: ReactNode
}) {
  return (
    <div
      id={id}
      className={`portfolio-markdown ${className}`}
      role="region"
      aria-label={label}
      tabIndex={editor ? undefined : 0}
    >
      {stateKey ? (
        <MosaicBlurbContent
          measureRef={measureRef}
          markdown={markdown}
          stateKey={stateKey}
        >
          {editor}
        </MosaicBlurbContent>
      ) : (
        <PortfolioMarkdown>{markdown}</PortfolioMarkdown>
      )}
    </div>
  )
}
