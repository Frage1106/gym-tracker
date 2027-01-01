export type Theme = 'dark' | 'light'

/** Muss zu den Farben in index.css und zum Startskript in index.html passen. */
const BAR_COLOR: Record<Theme, string> = { dark: '#1f2123', light: '#ffffff' }

// Als Farben angemeldet, damit Hell und Dunkel ineinander übergehen. Dieselbe Liste steht bei transition-property in index.css.
for (const name of ['floor', 'mat', 'raised', 'line', 'chalk', 'muted', 'key', 'on-key',
  'dock', 'star', 'green', 'on-green', 'red', 'red-text']) {
  try {
    CSS.registerProperty({ name: `--color-${name}`, syntax: '<color>', inherits: true, initialValue: 'transparent' })
  } catch {
    // Ältere Browser schalten ohne Übergang um.
  }
}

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
