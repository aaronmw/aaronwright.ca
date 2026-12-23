import { gsap } from 'gsap'
import { CustomEase } from 'gsap/CustomEase'
import { MOSAIC_ENTRANCE_EASING } from './entrance'

gsap.registerPlugin(CustomEase)

export { gsap }
export const seconds = (milliseconds: number) => milliseconds / 1000

const viewerCurve = [0.33, 1, 0.68, 1]
export const viewerEasing = `cubic-bezier(${viewerCurve.join(', ')})`

/** Match the incoming slope, allow a leftward sweep to turn, and land at rest at 100%. */
export function sweepRevealEase(value: number, velocity: number, duration: number) {
  const distance = 100 - value
  const room = velocity < 0 ? value : distance
  const lead = Math.min(duration / 3, 0.12, velocity ? room / Math.abs(velocity) : Infinity)
  return CustomEase.create('', `M0,0 C${lead / duration},${velocity * lead / distance} 0.55,1 1,1`)
}

export const mosaicEase = {
  travel: CustomEase.create('mosaic-travel', MOSAIC_ENTRANCE_EASING.travel),
  corners: CustomEase.create('mosaic-corners', MOSAIC_ENTRANCE_EASING.corners),
  viewer: CustomEase.create('mosaic-viewer', viewerCurve.join(' ')),
  fade: CustomEase.create('mosaic-fade', '0 0 0.58 1'),
}
