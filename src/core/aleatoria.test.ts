import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { generarRutina, rngSemilla } from './aleatoria'
import { parseRutinasJson } from './importar'
import { duracionRutinaSeg } from './rutina'
import type { Ejercicio, Rutina } from './types'

const CFG = { prepSeg: 5, cambioLadoSeg: 3, cambioEjercicioSeg: 5 }

function datosSinteticos() {
  const ejercicios = new Map<string, Ejercicio>()
  for (let i = 0; i < 30; i++) {
    ejercicios.set(`e${i}`, { id: `e${i}`, nombre: `E${i}`, zona: i % 3 === 0 ? 'Cadera' : i % 3 === 1 ? 'Hombros' : '', lado: i % 2 ? 'por_lados' : 'bilateral', instrucciones: '', material: '' })
  }
  const rutinas: Rutina[] = []
  for (let r = 0; r < 8; r++) {
    rutinas.push({
      id: `r${r}`, nombre: '', objetivo: '', etiquetas: [], notas: '', creada: r,
      pasos: Array.from({ length: 9 }, (_, i) => {
        const id = `e${(r * 5 + i * 3) % 30}`
        return { id: `${r}-${i}`, ejercicioId: id, series: 1, duracionSeg: (1 + ((r + i) % 3)) * 60, repeticiones: null, descansoSeg: 0, notas: '' }
      }),
    })
  }
  return { ejercicios, rutinas }
}

describe('rutina aleatoria', () => {
  it.each([7, 15, 20])('dura aproximadamente %i min, sin repetir ejercicios', (min) => {
    const { ejercicios, rutinas } = datosSinteticos()
    for (let semilla = 1; semilla <= 20; semilla++) {
      const r = generarRutina(rutinas, ejercicios, min, CFG, rngSemilla(semilla))!
      const seg = duracionRutinaSeg(r, ejercicios, CFG)
      expect(seg).toBeGreaterThanOrEqual(min * 60 - 60)
      expect(seg).toBeLessThanOrEqual(min * 60 + 30)
      const ids = r.pasos.map((p) => p.ejercicioId)
      expect(new Set(ids).size).toBe(ids.length)
    }
  })

  it('es reproducible con la misma semilla y varía con otra', () => {
    const { ejercicios, rutinas } = datosSinteticos()
    const ids = (s: number) => generarRutina(rutinas, ejercicios, 15, CFG, rngSemilla(s))!.pasos.map((p) => p.ejercicioId).join()
    expect(ids(3)).toBe(ids(3))
    expect(new Set([1, 2, 3, 4, 5].map(ids)).size).toBeGreaterThan(1)
  })

  it('solo usa ejercicios y duraciones que ya existen', () => {
    const { ejercicios, rutinas } = datosSinteticos()
    const usadas = new Set(rutinas.flatMap((r) => r.pasos.map((p) => `${p.ejercicioId}|${p.duracionSeg}`)))
    const r = generarRutina(rutinas, ejercicios, 20, CFG, rngSemilla(9))!
    for (const p of r.pasos) expect(usadas.has(`${p.ejercicioId}|${p.duracionSeg}`)).toBe(true)
  })

  it('sin rutinas devuelve null', () => {
    expect(generarRutina([], new Map(), 15, CFG)).toBeNull()
  })

  // Con tus rutinas reales (la carpeta datos\ no está en el repositorio)
  it.skipIf(!existsSync('datos/rutinas.json'))('con las rutinas reales cuadra 7, 15 y 20 min', () => {
    const { ejercicios, rutinas } = parseRutinasJson(readFileSync('datos/rutinas.json', 'utf8'))
    const mapa = new Map(ejercicios.map((e) => [e.id, e]))
    for (const min of [7, 15, 20]) {
      for (let s = 1; s <= 30; s++) {
        const r = generarRutina(rutinas, mapa, min, CFG, rngSemilla(s))!
        const seg = duracionRutinaSeg(r, mapa, CFG)
        expect(Math.abs(seg - min * 60)).toBeLessThanOrEqual(60)
      }
    }
  })
})
