import { describe, expect, it } from 'vitest'
import { parseRutinasJson, planificarImport } from './importar'

const json = (o: unknown) => JSON.stringify(o)
const base = {
  ejercicios: [
    { id: 'pigeon', nombre: 'Pigeon', zona: null, lado: null, material: null },
    { id: 'relax', nombre: 'Relax', zona: null, lado: null, material: null },
  ],
  rutinas: [
    {
      id: 'r1', nombre: null, numero: 1, notas: null,
      pasos: [
        { ejercicioId: 'pigeon', series: 1, duracionSeg: 120, lado: 'por_lados', notas: null },
        { ejercicioId: 'relax', series: 1, duracionSeg: 180, lado: 'bilateral', notas: '[DUDA] x' },
      ],
    },
    { id: 'r2', nombre: 'Otra', numero: 2, pasos: [{ ejercicioId: 'relax', series: 1, duracionSeg: 60, lado: 'bilateral' }] },
  ],
}

describe('importar rutinas', () => {
  it('convierte nulos en vacíos y deduce el lado del ejercicio', () => {
    const r = parseRutinasJson(json(base), 1000)
    expect(r.ejercicios.find((e) => e.id === 'pigeon')).toMatchObject({ zona: '', material: '', lado: 'por_lados' })
    expect(r.ejercicios.find((e) => e.id === 'relax')?.lado).toBe('bilateral')
    expect(r.rutinas[0]).toMatchObject({ nombre: '', numero: 1, etiquetas: [] })
    expect(r.rutinas[0].pasos[1]).toMatchObject({ descansoSeg: 0, repeticiones: null, notas: '[DUDA] x' })
  })

  it('un paso con lado distinto al del ejercicio lo guarda como excepción', () => {
    const o = structuredClone(base)
    o.rutinas[1].pasos[0].lado = 'por_lados'
    const r = parseRutinasJson(json(o))
    expect(r.rutinas[1].pasos[0].lado).toBe('por_lados')
    expect(r.rutinas[0].pasos[0].lado).toBeUndefined()
  })

  it('rechaza JSON inválido y pasos con ejercicio desconocido', () => {
    expect(() => parseRutinasJson('{')).toThrow(/JSON/)
    expect(() => parseRutinasJson('[]')).toThrow(/Formato/)
    const o = structuredClone(base)
    o.rutinas[0].pasos[0].ejercicioId = 'nada'
    expect(() => parseRutinasJson(json(o))).toThrow(/desconocido/)
  })

  it('no pisa lo que ya existe', () => {
    const r = parseRutinasJson(json(base))
    const pigeon = r.ejercicios.find((e) => e.id === 'pigeon')!
    const p = planificarImport(r, new Map([['pigeon', pigeon]]), new Set(['r1']))
    expect(p.ejerciciosNuevos.map((e) => e.id)).toEqual(['relax'])
    expect(p.rutinasNuevas.map((x) => x.id)).toEqual(['r2'])
    expect(p.ejerciciosOmitidos).toBe(1)
    expect(p.rutinasOmitidas).toBe(1)
  })

  it('completa fichas vacías pero nunca sobrescribe lo que ya has escrito', () => {
    const o = structuredClone(base)
    Object.assign(o.ejercicios[0], { zona: 'Cadera', instrucciones: 'Texto nuevo', fuente: 'https://x', provisional: true, material: 'esterilla' })
    const r = parseRutinasJson(json(o))
    const vacio = { id: 'pigeon', nombre: 'Pigeon', zona: '', lado: 'por_lados' as const, instrucciones: '', material: '' }
    const editado = { ...vacio, zona: 'Isquios', instrucciones: 'Mi texto', material: 'banda' }
    const a = planificarImport(r, new Map([['pigeon', vacio]]), new Set())
    expect(a.ejerciciosCompletar[0].cambios).toEqual({
      zona: 'Cadera', material: 'esterilla', instrucciones: 'Texto nuevo', fuente: 'https://x', provisional: true,
    })
    const b = planificarImport(r, new Map([['pigeon', editado]]), new Set())
    expect(b.ejerciciosCompletar).toEqual([])
  })
})
