import { describe, expect, it } from 'vitest'
import { buildPlan, type PlanStep } from './plan'
import { anterior, createTimer, hecho, masTiempo, pause, progreso, resume, resumirSesion, siguiente, tick } from './timer'

const CFG = { prepSeg: 5, cambioLadoSeg: 3, cambioEjercicioSeg: 5 }
const paso = (o: Partial<PlanStep> = {}): PlanStep => ({
  ejercicioId: 'a', nombre: 'A', zona: 'Cadera', lado: 'bilateral', series: 1,
  duracionSeg: 60, repeticiones: null, descansoSeg: 0, ...o,
})

describe('plan', () => {
  it('encadena izquierda y derecha con transición y prepara al inicio', () => {
    const plan = buildPlan([paso({ lado: 'por_lados' }), paso({ ejercicioId: 'b', nombre: 'B' })], CFG)
    expect(plan.map((s) => `${s.kind}:${s.lado ?? '-'}:${(s.durationMs ?? 0) / 1000}`)).toEqual([
      'prep:izquierda:5', 'work:izquierda:60', 'transition:derecha:3', 'work:derecha:60',
      'transition:-:5', 'work:-:60',
    ])
    expect(plan[0].siguiente).toBe('A · izquierda')
    expect(plan[3].siguiente).toBe('B')
  })

  it('series con descanso y sin descanso', () => {
    const conDescanso = buildPlan([paso({ series: 2, descansoSeg: 20 })], CFG)
    expect(conDescanso.map((s) => s.kind)).toEqual(['prep', 'work', 'rest', 'work'])
    const sin = buildPlan([paso({ series: 2 })], CFG)
    expect(sin.map((s) => s.kind)).toEqual(['prep', 'work', 'transition', 'work'])
  })

  it('por repeticiones no tiene duración', () => {
    const plan = buildPlan([paso({ duracionSeg: null, repeticiones: 12 })], CFG)
    expect(plan[1].durationMs).toBeNull()
    expect(plan[1].reps).toBe(12)
  })
})

describe('temporizador con marcas de tiempo', () => {
  const plan = () => buildPlan([paso({ lado: 'por_lados' })], CFG)

  it('avanza exactamente aunque la app se suspenda (un solo tick enorme)', () => {
    const t0 = 1_000_000
    const s = createTimer(plan(), t0)
    // 5 prep + 60 izq + 3 transición + 10 s dentro de derecha = 78 s
    const r = tick(s, t0 + 78_000)
    expect(r.state.index).toBe(3)
    expect(r.state.elapsedMs).toBe(10_000)
    expect(r.events.filter((e) => e.type === 'segment')).toHaveLength(3)
  })

  it('da igual cuántos ticks intermedios haya', () => {
    const t0 = 0
    let a = createTimer(plan(), t0)
    for (let t = 100; t <= 78_000; t += 100) a = tick(a, t).state
    const b = tick(createTimer(plan(), t0), 78_000).state
    expect([a.index, a.elapsedMs]).toEqual([b.index, b.elapsedMs])
  })

  it('la pausa no consume tiempo', () => {
    const t0 = 0
    let s = tick(createTimer(plan(), t0), 10_000).state // 5 s dentro de izquierda
    s = pause(s, 10_000).state
    expect(s.running).toBe(false)
    s = tick(s, 500_000).state
    expect(s.index).toBe(1)
    expect(s.elapsedMs).toBe(5_000)
    s = resume(s, 500_000)
    s = tick(s, 505_000).state
    expect(s.elapsedMs).toBe(10_000)
  })

  it('cambio de lado: izquierda -> transición -> derecha y final', () => {
    const t0 = 0
    const fin = tick(createTimer(plan(), t0), 5_000 + 60_000 + 3_000 + 60_000 + 999).state
    expect(fin.finished).toBe(true)
    expect(fin.activeMs).toBe(128_000)
    expect(fin.running).toBe(false)
  })

  it('+15 s alarga el segmento actual', () => {
    let s = tick(createTimer(plan(), 0), 5_000).state // empieza izquierda
    s = masTiempo(s, 5_000).state
    s = tick(s, 5_000 + 70_000).state
    expect(s.index).toBe(1) // 75 s en total: sigue en izquierda
    s = tick(s, 5_000 + 75_000).state
    expect(s.index).toBe(2)
  })

  it('siguiente marca saltado; hecho no; anterior reinicia o vuelve', () => {
    const steps = [paso(), paso({ ejercicioId: 'b', nombre: 'B' })]
    let s = createTimer(buildPlan(steps, CFG), 0)
    s = tick(s, 5_000).state // a trabajar en A
    s = siguiente(s, 5_000 + 20_000).state // salto A tras 20 s
    expect(s.skippedSegs).toEqual([1])
    s = tick(s, 5_000 + 20_000 + 5_000).state // en B
    expect(s.plan[s.index].nombre).toBe('B')
    s = hecho(s, 5_000 + 25_000 + 10_000).state
    expect(s.finished).toBe(true)
    const r = resumirSesion(s, steps, 'Sin zona')
    expect(r.pasos.map((p) => p.estado)).toEqual(['saltado', 'hecho'])
    expect(r.minutosPorZona['Cadera']).toBeCloseTo((20_000 + 10_000) / 60_000, 1)
  })

  it('anterior: >3 s reinicia el trabajo actual; <=3 s vuelve al anterior', () => {
    const steps = [paso(), paso({ ejercicioId: 'b', nombre: 'B' })]
    let s = createTimer(buildPlan(steps, CFG), 0)
    s = tick(s, 5_000 + 60_000 + 5_000 + 10_000).state // B lleva 10 s
    expect(s.plan[s.index].nombre).toBe('B')
    s = anterior(s, 80_000).state
    expect(s.elapsedMs).toBe(0)
    expect(s.plan[s.index].nombre).toBe('B')
    s = tick(s, 81_000).state
    s = anterior(s, 81_000).state
    expect(s.plan[s.index].nombre).toBe('A')
  })

  it('repeticiones cuentan hacia arriba hasta pulsar Hecho', () => {
    const plan = buildPlan([paso({ duracionSeg: null, repeticiones: 10 })], CFG)
    let s = tick(createTimer(plan, 0), 5_000 + 3_600_000).state
    expect(s.index).toBe(1)
    expect(s.elapsedMs).toBe(3_600_000)
    s = hecho(s, 5_000 + 3_600_000).state
    expect(s.finished).toBe(true)
  })

  it('progreso va de 0 a 1', () => {
    const s0 = createTimer(plan(), 0)
    expect(progreso(s0)).toBe(0)
    const s1 = tick(s0, 5_000 + 60_000).state
    expect(progreso(s1)).toBeGreaterThan(0.4)
    expect(progreso(tick(s0, 10_000_000).state)).toBe(1)
  })
})

