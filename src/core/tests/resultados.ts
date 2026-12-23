import { mediana, r1, type PuntoSerie } from './estadistica'

export interface Condiciones {
  /** Franja aproximada del día en que se hizo (para comparar a la misma hora) */
  horaAprox: string
  calentamiento: boolean
  descalzo: boolean
  nota: string
}

export interface LecturaSerie {
  /** Todos los intentos guardados (3 por lado con el sensor) */
  intentos: number[]
  /** Valor usado = mediana de los intentos, o el valor escrito a mano */
  valor: number | null
  metodo: 'sensor' | 'manual'
  /** El usuario pulsó "Me duele": no hay valor */
  dolor?: boolean
  nota?: string
}

export interface ResultadoTest {
  id: string
  /** Mismo id para los tests hechos en una misma tanda de la batería */
  bateriaId: string | null
  fecha: number
  testId: string
  lecturas: Record<string, LecturaSerie>
  /** Solo para checklists (0, 1 o 2 por punto) */
  puntos?: Record<string, 0 | 1 | 2>
  condiciones: Condiciones
  nota?: string
}

/** Valor de una serie: la mediana de los intentos (null si no hay). */
export function valorDeIntentos(intentos: number[]): number | null {
  const v = intentos.filter((n) => Number.isFinite(n))
  if (v.length === 0) return null
  return r1(mediana(v))
}

/** Suma de una lista de comprobación (solo de esa lista, no es una puntuación global). */
export function sumaChecklist(puntos: Record<string, number> | undefined, ids: string[]): number | null {
  if (!puntos) return null
  let hay = false
  let s = 0
  for (const id of ids) {
    if (id in puntos) {
      hay = true
      s += puntos[id]
    }
  }
  return hay ? s : null
}

export function historialSerie(resultados: ResultadoTest[], testId: string, medId: string): PuntoSerie[] {
  const out: PuntoSerie[] = []
  for (const r of resultados) {
    if (r.testId !== testId) continue
    const l = r.lecturas[medId]
    if (l && l.valor !== null && !l.dolor) out.push({ fecha: r.fecha, valor: l.valor })
  }
  return out.sort((a, b) => a.fecha - b.fecha)
}

export function ultimoResultadoPorTest(resultados: ResultadoTest[]): Map<string, ResultadoTest> {
  const m = new Map<string, ResultadoTest>()
  for (const r of resultados) {
    const p = m.get(r.testId)
    if (!p || r.fecha > p.fecha) m.set(r.testId, r)
  }
  return m
}

/** Fecha del último test de la batería hecho (para el recordatorio), o null. */
export function fechaUltimoTest(resultados: ResultadoTest[]): number | null {
  let max: number | null = null
  for (const r of resultados) if (max === null || r.fecha > max) max = r.fecha
  return max
}
