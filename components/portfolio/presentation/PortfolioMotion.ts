'use client'

import { createContext, useContext } from 'react'
import {
  motionProperty,
  portfolioMotion,
  type MotionName,
} from '@/lib/portfolioTokens'

// The development provider also reaches lightbox portals. React consumers
// update when a preview changes, without measuring or observing the DOM.
export const MotionPreview = createContext<Readonly<Record<string, string>>>({})

export function useMotionMs(name: MotionName) {
  const preview = useContext(MotionPreview)[motionProperty(name)]
  return preview === undefined ? portfolioMotion[name] : parseFloat(preview)
}
