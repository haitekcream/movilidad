import { buildPlan, duracionPlanSeg, type PlanConfig, type PlanStep } from './plan'
import { SIN_ZONA, type Ejercicio, type Rutina } from './types'

export function pasosDePlan(rutina: Rutina, ejercicios: Map<string, Ejercicio>): PlanStep[] {
  const out: PlanStep[] = []
  for (const p of rutina.pasos) {
    const e = ejercicios.get(p.ejercicioId)
    if (!e) continue
    out.push({
      ejercicioId: e.id,
      nombre: e.nombre,
      zona: e.zona,
      lado: p.lado ?? e.lado,
      series: p.series,
      duracionSeg: p.duracionSeg,
      repeticiones: p.duracionSeg === null ? (p.repeticiones ?? 10) : null,
      descansoSeg: p.descansoSeg,
    })
  }
  return out
}

export function duracionRutinaSeg(rutina: Rutina, ejercicios: Map<string, Ejercicio>, cfg: PlanConfig): number {
  return duracionPlanSeg(buildPlan(pasosDePlan(rutina, ejercicios), cfg))
}

export function zonasDeRutina(rutina: Rutina, ejercicios: Map<string, Ejercicio>): string[] {
  const z = new Set<string>()
  for (const p of rutina.pasos) z.add(ejercicios.get(p.ejercicioId)?.zona || SIN_ZONA)
  return [...z]
}

export function formatoMin(seg: number): string {
  const m = Math.round(seg / 60)
  return `${m} min`
}

export function formatoReloj(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, '0')}`
}
