import { buildPlan, duracionPlanSeg, type PlanConfig } from './plan'
import { pasosDePlan } from './rutina'
import type { Ejercicio, Lado, Paso, Rutina } from './types'

export const DURACIONES_ALEATORIA = [7, 15, 20] as const

interface Cand {
  ejercicioId: string
  series: number
  duracionSeg: number
  lado?: Lado
  peso: number
  pos: number
}

export type Rng = () => number

/** Generador pseudoaleatorio con semilla (para tests reproducibles). */
export function rngSemilla(semilla: number): Rng {
  let a = semilla >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function duracionDe(ids: Cand[], ejercicios: Map<string, Ejercicio>, cfg: PlanConfig): number {
  const r: Rutina = {
    id: 'tmp', nombre: '', objetivo: '', etiquetas: [], notas: '', creada: 0,
    pasos: ids.map((c, i) => ({
      id: String(i), ejercicioId: c.ejercicioId, series: c.series, duracionSeg: c.duracionSeg,
      repeticiones: null, descansoSeg: 0, notas: '', ...(c.lado ? { lado: c.lado } : {}),
    })),
  }
  return duracionPlanSeg(buildPlan(pasosDePlan(r, ejercicios), cfg))
}

/**
 * Crea una rutina nueva con ejercicios y tiempos tomados de las rutinas existentes:
 * - los ejercicios que más usas salen con más probabilidad;
 * - cada ejercicio sale una sola vez, con una de sus duraciones habituales;
 * - se ordenan según la posición media que ocupan en tus rutinas;
 * - si hay zonas asignadas, se evita repetir zona seguida.
 * La duración incluye preparación y transiciones, igual que el reproductor.
 */
export function generarRutina(
  rutinas: Rutina[],
  ejercicios: Map<string, Ejercicio>,
  minutos: number,
  cfg: PlanConfig,
  rng: Rng = Math.random,
  intentos = 150,
): Rutina | null {
  const objetivo = minutos * 60

  // Posición media relativa de cada ejercicio dentro de las rutinas
  const sumaPos = new Map<string, { s: number; n: number }>()
  const pool = new Map<string, Cand>()
  for (const r of rutinas) {
    const n = r.pasos.length
    r.pasos.forEach((p, i) => {
      if (!ejercicios.has(p.ejercicioId)) return
      const rel = n > 1 ? i / (n - 1) : 0.5
      const a = sumaPos.get(p.ejercicioId) ?? { s: 0, n: 0 }
      sumaPos.set(p.ejercicioId, { s: a.s + rel, n: a.n + 1 })
      if (p.duracionSeg === null) return
      const clave = `${p.ejercicioId}|${p.duracionSeg}|${p.series}|${p.lado ?? ''}`
      const c = pool.get(clave)
      if (c) c.peso += 1
      else pool.set(clave, { ejercicioId: p.ejercicioId, series: p.series, duracionSeg: p.duracionSeg, lado: p.lado, peso: 1, pos: 0 })
    })
  }
  const candidatos = [...pool.values()]
  if (candidatos.length === 0) return null
  for (const c of candidatos) {
    const a = sumaPos.get(c.ejercicioId)!
    c.pos = a.s / a.n
  }

  let mejor: Cand[] = []
  let mejorDif = Infinity
  for (let k = 0; k < intentos; k++) {
    let resto = [...candidatos]
    const elegidos: Cand[] = []
    let total = 0
    while (resto.length > 0 && total < objetivo - 15) {
      const zonaPrev = elegidos.map((c) => ejercicios.get(c.ejercicioId)?.zona ?? '')
      const pesos = resto.map((c) => {
        const z = ejercicios.get(c.ejercicioId)?.zona ?? ''
        const rep = z ? zonaPrev.filter((x) => x === z).length : 0
        return c.peso * Math.pow(0.5, rep)
      })
      let x = rng() * pesos.reduce((a, b) => a + b, 0)
      let idx = 0
      for (; idx < pesos.length - 1; idx++) {
        x -= pesos[idx]
        if (x <= 0) break
      }
      const c = resto[idx]
      const t = duracionDe([...elegidos, c], ejercicios, cfg)
      if (t <= objetivo + 30) {
        elegidos.push(c)
        total = t
        resto = resto.filter((y) => y.ejercicioId !== c.ejercicioId)
      } else {
        resto.splice(idx, 1)
      }
    }
    const dif = Math.abs(objetivo - total)
    if (elegidos.length > 0 && dif < mejorDif) {
      mejor = elegidos
      mejorDif = dif
      if (dif <= 15) break
    }
  }
  if (mejor.length === 0) return null

  mejor = [...mejor].sort((a, b) => a.pos - b.pos)
  const ahora = Date.now()
  const pasos: Paso[] = mejor.map((c, i) => ({
    id: `alea-${ahora}-${i}`, ejercicioId: c.ejercicioId, series: c.series, duracionSeg: c.duracionSeg,
    repeticiones: null, descansoSeg: 0, notas: '', ...(c.lado ? { lado: c.lado } : {}),
  }))
  return {
    id: `aleatoria-${ahora}`, nombre: `Aleatoria ${minutos} min`, objetivo: '', etiquetas: [],
    notas: '', pasos, creada: ahora,
  }
}
