'use client'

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
      200,
    )
    return () => clearTimeout(timer)
  }, [content.key, content.previous])
  return (
    <div
      ref={measureRef}
      className={styles.content}
    >
      {content.previous ? (
        <div
          className={styles.outgoing}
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
