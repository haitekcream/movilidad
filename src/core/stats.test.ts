import { describe, expect, it } from 'vitest'
import { minutosPorZona, racha, sesionesPorDia, sugerirRutina, tocaTest } from './stats'
import type { Rutina } from './types'

const dia = (y: number, m: number, d: number, h = 10) => new Date(y, m - 1, d, h).getTime()

describe('estadísticas', () => {
  it('racha cuenta desde hoy o desde ayer', () => {
    const ses = [dia(2026, 3, 8), dia(2026, 3, 9), dia(2026, 3, 10)].map((fecha) => ({ fecha }))
    expect(racha(ses, dia(2026, 3, 10, 20))).toBe(3)
    expect(racha(ses, dia(2026, 3, 11, 8))).toBe(3) // hoy aún no hay: cuenta desde ayer
    expect(racha(ses, dia(2026, 3, 12, 8))).toBe(0)
  })

  it('racha se corta con un hueco', () => {
    const ses = [dia(2026, 3, 5), dia(2026, 3, 9), dia(2026, 3, 10)].map((fecha) => ({ fecha }))
    expect(racha(ses, dia(2026, 3, 10))).toBe(2)
  })

  it('racha cruza el cambio de hora', () => {
    const ses = [dia(2026, 3, 28), dia(2026, 3, 29), dia(2026, 3, 30)].map((fecha) => ({ fecha }))
    expect(racha(ses, dia(2026, 3, 30))).toBe(3)
  })

  it('sesiones por día y minutos por zona', () => {
    const ses: Array<{ fecha: number; minutosPorZona: Record<string, number> }> = [
      { fecha: dia(2026, 3, 8), minutosPorZona: { Cadera: 5, Hombros: 3 } },
      { fecha: dia(2026, 3, 8, 18), minutosPorZona: { Cadera: 2 } },
      { fecha: dia(2026, 2, 1), minutosPorZona: { Cadera: 99 } },
    ]
    expect(sesionesPorDia(ses, 2026, 2)).toEqual({ 8: 2 })
    expect(minutosPorZona(ses, dia(2026, 3, 1))).toEqual({ Cadera: 7, Hombros: 3 })
  })

  it('sugiere la rutina menos reciente', () => {
    const r = (id: string, numero: number) => ({ id, numero, creada: numero }) as Rutina
    const rutinas = [r('a', 1), r('b', 2), r('c', 3)]
    const ses = [{ fecha: 100, rutinaId: 'a' }, { fecha: 200, rutinaId: 'c' }]
    expect(sugerirRutina(rutinas, ses)?.id).toBe('b')
    expect(sugerirRutina(rutinas, [...ses, { fecha: 300, rutinaId: 'b' }])?.id).toBe('a')
    expect(sugerirRutina([], ses)).toBeNull()
  })

  it('aviso de test a las 4 semanas', () => {
    const ahora = dia(2026, 4, 1)
    expect(tocaTest(null, ahora, 28)).toBe(false)
    expect(tocaTest(dia(2026, 3, 2), ahora, 28)).toBe(true)
    expect(tocaTest(dia(2026, 3, 20), ahora, 28)).toBe(false)
  })
})

