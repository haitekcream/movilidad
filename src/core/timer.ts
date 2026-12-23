import type { Segment } from './plan'
import type { PasoSesion } from './types'
import type { PlanStep } from './plan'

/**
 * Temporizador puro basado en marcas de tiempo (ms epoch) recibidas desde fuera.
 * No usa setInterval ni suma "ticks": si iOS suspende la app, al volver basta con
 * llamar a tick(state, Date.now()) y se reparte exactamente el tiempo transcurrido.
 */
export interface TimerState {
  plan: Segment[]
  index: number
  elapsedMs: number
  /** Tiempo añadido con +15 s al segmento actual. */
  extraMs: number
  running: boolean
  lastNow: number
  activeMs: number
  workMs: Record<number, number>
  skippedSegs: number[]
  finished: boolean
}

export type TimerEvent =
  | { type: 'segment'; index: number }
  | { type: 'finished' }

export interface TickResult {
  state: TimerState
  events: TimerEvent[]
}

export function createTimer(plan: Segment[], now: number): TimerState {
  return {
    plan,
    index: 0,
    elapsedMs: 0,
    extraMs: 0,
    running: plan.length > 0,
    lastNow: now,
    activeMs: 0,
    workMs: {},
    skippedSegs: [],
    finished: plan.length === 0,
  }
}

export function segmentoActual(s: TimerState): Segment {
  return s.plan[Math.min(s.index, s.plan.length - 1)]
}

export function duracionSegmento(s: TimerState): number | null {
  const d = segmentoActual(s).durationMs
  return d === null ? null : d + s.extraMs
}

export function restanteMs(s: TimerState): number | null {
  const d = duracionSegmento(s)
  return d === null ? null : Math.max(0, d - s.elapsedMs)
}

function avanzar(s: TimerState, events: TimerEvent[]): void {
  if (s.index + 1 >= s.plan.length) {
    s.finished = true
    s.running = false
    events.push({ type: 'finished' })
    return
  }
  s.index += 1
  s.elapsedMs = 0
  s.extraMs = 0
  events.push({ type: 'segment', index: s.index })
}

function clonar(s: TimerState): TimerState {
  return { ...s, workMs: { ...s.workMs }, skippedSegs: [...s.skippedSegs] }
}

export function tick(state: TimerState, now: number): TickResult {
  if (state.finished || !state.running) return { state, events: [] }
  const s = clonar(state)
  const events: TimerEvent[] = []
  let delta = Math.max(0, now - s.lastNow)
  s.lastNow = now
  while (delta > 0 && !s.finished) {
    const seg = s.plan[s.index]
    const dur = seg.durationMs === null ? null : seg.durationMs + s.extraMs
    const left = dur === null ? Infinity : Math.max(0, dur - s.elapsedMs)
    const take = Math.min(delta, left)
    s.elapsedMs += take
    s.activeMs += take
    if (seg.kind === 'work') s.workMs[seg.stepIndex] = (s.workMs[seg.stepIndex] ?? 0) + take
    delta -= take
    if (dur !== null && s.elapsedMs >= dur) avanzar(s, events)
  }
  return { state: s, events }
}

export function pause(state: TimerState, now: number): TickResult {
  const r = tick(state, now)
  if (r.state.finished || !r.state.running) return r
  return { state: { ...r.state, running: false }, events: r.events }
}

export function resume(state: TimerState, now: number): TimerState {
  if (state.finished || state.running) return state
  return { ...state, running: true, lastNow: now }
}

/** Siguiente segmento. Si se estaba trabajando, el paso queda como saltado. */
export function siguiente(state: TimerState, now: number): TickResult {
  const r = tick(state, now)
  if (r.state.finished) return r
  const s = clonar(r.state)
  const events = [...r.events]
  if (s.plan[s.index].kind === 'work' && !s.skippedSegs.includes(s.index)) s.skippedSegs.push(s.index)
  avanzar(s, events)
  if (!s.finished) s.lastNow = now
  return { state: s, events }
}

/** "Hecho": termina el segmento actual dándolo por completado (repeticiones). */
export function hecho(state: TimerState, now: number): TickResult {
  const r = tick(state, now)
  if (r.state.finished) return r
  const s = clonar(r.state)
  const events = [...r.events]
  avanzar(s, events)
  if (!s.finished) s.lastNow = now
  return { state: s, events }
}

/** Anterior: reinicia el trabajo actual si llevas >3 s; si no, vuelve al trabajo anterior. */
export function anterior(state: TimerState, now: number): TickResult {
  const r = tick(state, now)
  if (r.state.finished) return r
  const s = clonar(r.state)
  const cur = s.plan[s.index]
  let destino = s.index
  if (!(cur.kind === 'work' && s.elapsedMs > 3000)) {
    let p = -1
    for (let i = s.index - 1; i >= 0; i--) {
      if (s.plan[i].kind === 'work') {
        p = i
        break
      }
    }
    if (p >= 0) destino = p
    else destino = 0
  }
  s.index = destino
  s.elapsedMs = 0
  s.extraMs = 0
  s.lastNow = now
  return { state: s, events: destino !== state.index ? [...r.events, { type: 'segment', index: destino }] : r.events }
}

export function masTiempo(state: TimerState, now: number, ms = 15000): TickResult {
  const r = tick(state, now)
  if (r.state.finished || r.state.plan[r.state.index].durationMs === null) return r
  return { state: { ...r.state, extraMs: r.state.extraMs + ms }, events: r.events }
}

/** Progreso total 0..1 según el tiempo de segmentos con duración. */
export function progreso(s: TimerState): number {
  let total = 0
  let hecho = 0
  s.plan.forEach((seg, i) => {
    const d = seg.durationMs ?? 0
    total += d
    if (i < s.index || s.finished) hecho += d
    else if (i === s.index) hecho += Math.min(d, s.elapsedMs)
  })
  if (total === 0) return s.finished ? 1 : s.plan.length ? s.index / s.plan.length : 0
  return Math.min(1, hecho / total)
}

export interface ResumenSesion {
  pasos: PasoSesion[]
  duracionRealSeg: number
  minutosPorZona: Record<string, number>
}

export function resumirSesion(s: TimerState, steps: PlanStep[], sinZona: string): ResumenSesion {
  const saltados = new Set(s.skippedSegs.map((i) => s.plan[i].stepIndex))
  const pasos: PasoSesion[] = steps.map((st, i) => ({
    ejercicioId: st.ejercicioId,
    nombre: st.nombre,
    estado: saltados.has(i) || !(s.workMs[i] > 0) ? 'saltado' : 'hecho',
  }))
  const minutosPorZona: Record<string, number> = {}
  steps.forEach((st, i) => {
    const ms = s.workMs[i] ?? 0
    if (ms <= 0) return
    const z = st.zona || sinZona
    minutosPorZona[z] = (minutosPorZona[z] ?? 0) + ms / 60000
  })
  for (const z of Object.keys(minutosPorZona)) minutosPorZona[z] = Math.round(minutosPorZona[z] * 10) / 10
  return { pasos, duracionRealSeg: Math.round(s.activeMs / 1000), minutosPorZona }
}
