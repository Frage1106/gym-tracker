import { describe, expect, it } from 'vitest'
import type { PlanDay } from '../db/schema'
import { runScript, textsOf, type Node } from './scriptableMock'
import { buildScript, updateLink, widgetDays } from './widget'

const plan: PlanDay[] = [
  { id: 'a', name: 'Push', weekdays: [1, 5], order: 0 },
  { id: 'b', name: 'Beine "schwer" $& \'x\'', weekdays: [4], order: 1 },
]
const days = widgetDays(plan)
const code = buildScript(days, 1000)
const TUESDAY = new Date(2026, 11, 29, 18, 30)
const FRIDAY = new Date(2027, 0, 1, 8, 0)

const highlighted = (n: Node): string[][] =>
  (n.kind === 'stack' && n.backgroundColor ? [textsOf(n)] : []).concat(n.children.flatMap(highlighted))

describe('Daten für das Widget', () => {
  it('Wochenplan von Montag bis Sonntag', () => {
    expect(days).toEqual(['Push', null, null, plan[1]!.name, 'Push', null, null])
  })
})

describe('Widget-Skript', () => {
  it.each(['small', 'medium', 'large', 'extraLarge'])('zeigt in Größe %s alle sieben Tage und markiert heute', async (family) => {
    const { widget, completed } = await runScript(code, { family, now: FRIDAY })
    const texts = textsOf(widget!)
    expect(texts.filter((t) => t === 'Ruhetag')).toHaveLength(4)
    expect(texts).toContain(plan[1]!.name)
    expect(highlighted(widget!)).toEqual([[family === 'small' || family === 'medium' ? 'Fr' : 'Freitag', 'Push']])
    expect(completed).toBe(true)
  })
  it('nennt Training oder Ruhetag von heute groß', async () => {
    expect(textsOf((await runScript(code, { family: 'medium', now: FRIDAY })).widget!).slice(0, 2)).toEqual(['Heute', 'Push'])
    expect(textsOf((await runScript(code, { family: 'medium', now: TUESDAY })).widget!).slice(0, 2)).toEqual(['Heute', 'Ruhetag'])
  })
  it('erneuert sich nach Mitternacht, auch am Jahresende', async () => {
    const { widget } = await runScript(code, { family: 'small', now: new Date(2026, 11, 31, 23, 59) })
    expect(new Date(widget!.refreshAfterDate).getTime()).toBe(new Date(2027, 0, 1, 0, 1).getTime())
  })
  it('auf dem Sperrbildschirm steht nur das heutige Training', async () => {
    expect(textsOf((await runScript(code, { family: 'accessoryRectangular', now: FRIDAY })).widget!)).toEqual(['Push'])
  })

  const query = (link: string) => Object.fromEntries(new URL(link).searchParams)
  it('übernimmt einen aus der App geschickten Plan und behält ihn', async () => {
    const files = new Map<string, string>()
    const changed = ['Ganzkörper & Co', null, null, null, null, null, null]
    const link = updateLink(changed, 2000)
    expect(link.startsWith('scriptable:///run/Gym%20Tracker?plan=')).toBe(true)
    const sent = await runScript(code, { family: null, now: FRIDAY, query: query(link), files })
    expect(textsOf(sent.presented!)).toContain('Ganzkörper & Co')
    expect(textsOf((await runScript(code, { family: 'small', now: FRIDAY, files })).widget!)).toContain('Ganzkörper & Co')
    // Neu kopierter Code ist jünger als der gespeicherte Stand
    const newer = buildScript(days, 3000)
    expect(textsOf((await runScript(newer, { family: 'small', now: FRIDAY, files })).widget!)).toContain('Push')
  })
  it('ignoriert unbrauchbare Pläne', async () => {
    for (const bad of ['kaputt', '{"at":9000,"days":["a"]}', '{"at":9000,"days":[1,2,3,4,5,6,7]}']) {
      const files = new Map<string, string>()
      const { presented } = await runScript(code, { family: null, now: FRIDAY, query: { plan: bad }, files })
      expect(textsOf(presented!)).toContain('Push')
      expect(files.size).toBe(0)
    }
  })
})
