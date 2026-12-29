/** Auf dem Handy ist das Teilen-Menü der zuverlässige Weg zu Dateien oder Cloud, sonst ein Download. */
export async function saveFile(name: string, type: string, content: string) {
  const file = new File([content], name, { type })
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return
    }
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
