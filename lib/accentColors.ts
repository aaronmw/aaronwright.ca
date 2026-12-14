// sRGB hex works for native colour pickers and GSAP's interpolated colour stops.
export function channels(hex: string) {
  return [1, 3, 5].map(start => parseInt(hex.slice(start, start + 2), 16))
}

export function hexColor(rgb: number[]) {
  return '#' + rgb.map(channel => Math.max(0, Math.min(255, Math.round(channel))).toString(16).padStart(2, '0')).join('')
}

export function shade(hex: string, percent: number) {
  const end = percent < 0 ? 0 : 255
  return hexColor(channels(hex).map(value => value + (end - value) * Math.abs(percent) / 100))
}

export function lightness(hex: string) {
  const rgb = channels(hex)
  return (Math.min(...rgb) + Math.max(...rgb)) / 510 * 100
}

export function atLightness(hex: string, target: number) {
  const current = lightness(hex)
  if (target === Math.round(current)) return hex
  const distance = target > current ? 100 - current : current
  return shade(hex, 100 * (target - current) / distance)
}

function luminance(hex: string) {
  const [r, g, b] = channels(hex).map(byte => {
    const value = byte / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

const darkInk = '#0c0a09'
const darkReference = luminance(darkInk) + 0.05

export function contrastInk(fill: string) {
  const background = luminance(fill) + 0.05
  const darkContrast = background / darkReference
  const whiteContrast = 1.05 / background
  if (Math.max(darkContrast, whiteContrast) < 4.5) return '#000000'
  return darkContrast >= whiteContrast ? darkInk : '#ffffff'
}

export function controlTint(base: string) {
  return shade(base, 76)
}

export function controlStyle(base: string, fill = controlTint(base)) {
  // Move the tint toward the accent on hover. If the two are already close,
  // mix toward the label colour so even an all-white or all-black theme responds.
  const ink = contrastInk(fill)
  const target = channels(Math.abs(lightness(base) - lightness(fill)) < 24 ? ink : base)
  const hover = hexColor(channels(fill).map((value, i) => value + (target[i] - value) * 0.13))
  return {
    '--project-control-fill': fill, '--project-control-ink': ink,
    '--project-control-hover': hover, '--project-control-hover-ink': contrastInk(hover),
  }
}
