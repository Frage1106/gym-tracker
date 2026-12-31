import { describe, expect, it } from 'vitest'
import { project, rubberband, spring, SPRING_MS, trackSpeed } from './motion'

const points = (css: string) => css.slice(css.indexOf('(') + 1, -1).split(', ').map(Number)

describe('spring', () => {
  it('läuft ohne Schwung gleichmäßig von 0 nach 1, ohne überzuschießen', () => {
    const p = points(spring())
    expect([p[0], p.at(-1)]).toEqual([0, 1])
    expect(p).toEqual(p.toSorted((a, b) => a - b))
  })
  it('beginnt mit dem Tempo des Fingers', () => {
    const step = SPRING_MS / 1000 / 24
    expect(points(spring(10))[1]! / step).toBeCloseTo(10, -1)
    expect(points(spring(-10))[1]).toBeLessThan(0)
  })
  it('bleibt auch bei winziger Reststrecke gültig', () => {
    expect(points(spring(Infinity)).every(Number.isFinite)).toBe(true)
  })
})

it('project trägt schnelle Bewegungen weiter als langsame', () => {
  expect(project(1000)).toBeCloseTo(499)
  expect(project(-1000, 0.99)).toBeCloseTo(-99)
})

it('rubberband folgt immer schwerer', () => {
  expect(rubberband(20, 400)).toBeLessThan(20)
  expect(rubberband(200, 400) - rubberband(100, 400)).toBeLessThan(rubberband(100, 400))
  expect(rubberband(-50, 400)).toBeCloseTo(-rubberband(50, 400))
})

it('trackSpeed zählt nur die letzten 80 ms, wer stehen bleibt, hat kein Tempo', () => {
  const speed = trackSpeed()
  speed.add(0, 0)
  speed.add(100, 500)
  speed.add(140, 520)
  expect(speed.at(150)).toBe(500)
  expect(speed.at(400)).toBe(0)
})
