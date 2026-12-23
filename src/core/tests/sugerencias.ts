import { zonasDeRutina } from '../rutina'
import type { Ejercicio, Rutina } from '../types'
import { BATERIA, estadoVsReferencia, referenciaEfectiva } from './bateria'
import { margenDe, type Margenes } from './estadistica'
import { ultimoResultadoPorTest, type ResultadoTest } from './resultados'

const fmt = (n: number) => n.toLocaleString('es-ES', { maximumFractionDigits: 1 })

export interface ZonaLimitada {
  zona: string
  /** Pruebas (test · medición) que han salido por debajo de la referencia */
  motivos: string[]
}

/**
 * Zonas con limitación: mediciones del último test cuyo valor queda por debajo de la
 * referencia (con el margen de error). Solo se consideran mediciones con referencia con fuente.
 */
export function zonasLimitadas(
  resultados: ResultadoTest[],
  editadas: Record<string, number>,
  margenes: Margenes,
): ZonaLimitada[] {
  const ultimos = ultimoResultadoPorTest(resultados)
  const mapa = new Map<string, string[]>()
  for (const t of BATERIA) {
    const r = ultimos.get(t.id)
    if (!r) continue
    for (const m of t.mediciones) {
      const l = r.lecturas[m.id]
      if (!l || l.valor === null || l.dolor) continue
      const ref = referenciaEfectiva(t, m, editadas)
      if (!ref) continue
      if (estadoVsReferencia(l.valor, ref, margenDe(m.unidad, margenes)) === 'limitado') {
        for (const z of t.zonasRutina) {
          const lista = mapa.get(z) ?? []
          lista.push(`${t.nombre} (${m.etiqueta}): ${fmt(l.valor)}${m.unidad}, referencia ${fmt(ref.valor)}${m.unidad}`)
          mapa.set(z, lista)
        }
      }
    }
  }
  return [...mapa.entries()].map(([zona, motivos]) => ({ zona, motivos }))
}

export interface SugerenciaRutina {
  rutina: Rutina
  zonas: string[]
}

/**
 * Rutinas del propio usuario que trabajan las zonas limitadas, ordenadas por cuántas cubren.
 * `sinCobertura`: zonas que ninguna de sus rutinas trabaja (no se inventa ninguna rutina).
 */
export function sugerirRutinas(
  limitadas: string[],
  rutinas: Rutina[],
  ejercicios: Map<string, Ejercicio>,
): { sugerencias: SugerenciaRutina[]; sinCobertura: string[] } {
  const cubiertas = new Set<string>()
  const sugerencias: SugerenciaRutina[] = []
  for (const r of rutinas) {
    const zr = new Set(zonasDeRutina(r, ejercicios))
    const comunes = limitadas.filter((z) => zr.has(z))
    if (comunes.length === 0) continue
    comunes.forEach((z) => cubiertas.add(z))
    sugerencias.push({ rutina: r, zonas: comunes })
  }
  sugerencias.sort((a, b) => b.zonas.length - a.zonas.length || (a.rutina.numero ?? a.rutina.creada) - (b.rutina.numero ?? b.rutina.creada))
  return { sugerencias, sinCobertura: limitadas.filter((z) => !cubiertas.has(z)) }
}
