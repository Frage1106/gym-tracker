export type Theme = 'dark' | 'light'

/** Muss zu den Farben in index.css und zum Startskript in index.html passen. */
const BAR_COLOR: Record<Theme, string> = { dark: '#12151a', light: '#eceff3' }

export function getTheme(): Theme {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
}

export function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', BAR_COLOR[theme])
  try {
    localStorage.setItem('gym-tracker-theme', theme)
  } catch {
    // Ohne Speicher gilt die Wahl nur bis zum nächsten Start.
  }
}
