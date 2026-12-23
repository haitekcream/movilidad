import type { Lado } from './types'

export type SegKind = 'prep' | 'work' | 'transition' | 'rest'
export type Motivo = 'inicio' | 'lado' | 'ejercicio' | 'descanso'

export interface PlanStep {
  ejercicioId: string
  nombre: string
  zona: string
  lado: Lado
  series: number
  duracionSeg: number | null
  repeticiones: number | null
  descansoSeg: number
}

export interface PlanConfig {
  prepSeg: number
  cambioLadoSeg: number
  cambioEjercicioSeg: number
}

export interface Segment {
  kind: SegKind
  motivo: Motivo | null
  stepIndex: number
  ejercicioId: string
  nombre: string
  lado: 'izquierda' | 'derecha' | null
  set: number
  sets: number
  durationMs: number | null
  reps: number | null
  /** Texto de lo que viene después (siguiente trabajo). */
  siguiente: string | null
}

function etiqueta(nombre: string, lado: 'izquierda' | 'derecha' | null): string {
  return lado ? `${nombre} · ${lado}` : nombre
}

export function buildPlan(steps: PlanStep[], cfg: PlanConfig): Segment[] {
  const plan: Segment[] = []
  const base = (st: PlanStep, i: number) => ({
    stepIndex: i,
    ejercicioId: st.ejercicioId,
    nombre: st.nombre,
    sets: st.series,
  })

  steps.forEach((st, i) => {
    const lados: Array<'izquierda' | 'derecha' | null> =
      st.lado === 'por_lados' ? ['izquierda', 'derecha'] : [null]
    const series = Math.max(1, st.series)
    const entrada = (lado: 'izquierda' | 'derecha' | null, motivo: Motivo, seg: number, set: number) => {
      if (seg <= 0) return
      plan.push({
        kind: motivo === 'inicio' ? 'prep' : motivo === 'descanso' ? 'rest' : 'transition',
        motivo,
        ...base(st, i),
        lado,
        set,
        durationMs: seg * 1000,
        reps: null,
        siguiente: null,
      })
    }

    // Entrada al ejercicio
    if (i === 0) entrada(lados[0], 'inicio', cfg.prepSeg, 1)
    else entrada(lados[0], 'ejercicio', cfg.cambioEjercicioSeg, 1)

    for (let set = 1; set <= series; set++) {
      lados.forEach((lado, li) => {
        if (li > 0) entrada(lado, 'lado', cfg.cambioLadoSeg, set)
        plan.push({
          kind: 'work',
          motivo: null,
          ...base(st, i),
          lado,
          set,
          durationMs: st.duracionSeg !== null ? st.duracionSeg * 1000 : null,
          reps: st.duracionSeg !== null ? null : st.repeticiones,
          siguiente: null,
        })
      })
      if (set < series) {
        if (st.descansoSeg > 0) entrada(lados[0], 'descanso', st.descansoSeg, set + 1)
        else entrada(lados[0], 'lado', cfg.cambioLadoSeg, set + 1)
      }
    }
  })

  // Rellenar "siguiente": el próximo trabajo tras cada segmento
  for (let k = 0; k < plan.length; k++) {
    const cur = plan[k]
    for (let j = k + 1; j < plan.length; j++) {
      const n = plan[j]
      if (n.kind === 'work') {
        cur.siguiente = etiqueta(n.nombre, n.lado)
        break
      }
    }
    if (cur.kind !== 'work') {
      // Para transiciones, "siguiente" es lo que ocupa el propio segmento
      for (let j = k + 1; j < plan.length; j++) {
        if (plan[j].kind === 'work') {
          cur.siguiente = etiqueta(plan[j].nombre, plan[j].lado)
          break
        }
      }
    }
  }
  return plan
}

/** Duración estimada en segundos (los pasos por repeticiones no suman). */
export function duracionPlanSeg(plan: Segment[]): number {
  return Math.round(plan.reduce((a, s) => a + (s.durationMs ?? 0), 0) / 1000)
}

export function duracionTrabajoSeg(plan: Segment[]): number {
  return Math.round(
    plan.filter((s) => s.kind === 'work').reduce((a, s) => a + (s.durationMs ?? 0), 0) / 1000,
  )
}
