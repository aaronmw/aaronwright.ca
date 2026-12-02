export const displayModes = ['system', 'light', 'dark'] as const
export type DisplayMode = (typeof displayModes)[number]
export const displayModeKey = 'portfolio-theme'

export function displayMode(value: string | null | undefined): DisplayMode {
  return value === 'light' || value === 'dark' ? value : 'system'
}

// Restore the saved override before the first paint. CSS follows the OS by default.
export const displayModeBootstrap = `try{const v=localStorage.getItem('${displayModeKey}');if(v==='light'||v==='dark')document.documentElement.dataset.displayMode=v}catch{}`
export const serverDisplayMode = (): DisplayMode => 'system'
export const currentDisplayMode = () =>
  displayMode(document.documentElement.dataset.displayMode)

export function chooseDisplayMode(mode: DisplayMode) {
  document.documentElement.dataset.displayMode = mode
  try {
    localStorage.setItem(displayModeKey, mode)
  } catch {
    /* Keep this tab's choice. */
  }
  window.dispatchEvent(new Event('portfolio-display-mode'))
}

export function subscribeDisplayMode(notify: () => void) {
  function storage(event: StorageEvent) {
    if (event.key !== displayModeKey && event.key !== null) return
    document.documentElement.dataset.displayMode = displayMode(event.newValue)
    notify()
  }
  window.addEventListener('storage', storage)
  window.addEventListener('portfolio-display-mode', notify)
  return () => {
    window.removeEventListener('storage', storage)
    window.removeEventListener('portfolio-display-mode', notify)
  }
}
