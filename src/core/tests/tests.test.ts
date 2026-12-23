import { describe, expect, it } from 'vitest'
import { anguloEntre, anguloRespecto, promedio, suavizar, type Vec3 } from './angulo'
import { BATERIA, estadoVsReferencia, referenciaEfectiva } from './bateria'
import { cambio, diferenciaLados, MARGENES_POR_DEFECTO, margenDe, mediana, resumenSerie } from './estadistica'
import { avanzar, CAPTURA_POR_DEFECTO, crearCaptura, estable } from './medicion'
import { historialSerie, valorDeIntentos, type ResultadoTest } from './resultados'

const G = 9.81
const rad = (g: number) => (g * Math.PI) / 180

/** Gravedad vista por el móvil tras girar `grados` alrededor de su eje x, partiendo de `cero`. */
function girado(cero: Vec3, grados: number): Vec3 {
  const c = Math.cos(rad(grados))
  const s = Math.sin(rad(grados))
  return { x: cero.x, y: cero.y * c - cero.z * s, z: cero.y * s + cero.z * c }
}

describe('ángulo con el vector de gravedad', () => {
  // Móvil contra la pared, eje largo vertical: la gravedad cae sobre su eje y.
  const pared: Vec3 = { x: 0, y: -G, z: 0 }
  // Móvil plano sobre el suelo: la gravedad cae sobre su eje z.
  const suelo: Vec3 = { x: 0, y: 0, z: -G }

  it.each([0, 45, 90])('lee %d° respecto a la calibración en la pared', (a) => {
    expect(anguloRespecto(pared, girado(pared, a))).toBeCloseTo(a, 6)
  })

  it.each([0, 45, 90])('lee %d° respecto a la calibración en el suelo', (a) => {
    expect(anguloRespecto(suelo, girado(suelo, a))).toBeCloseTo(a, 6)
  })

  it('es continuo al pasar por la vertical (sin saltos)', () => {
    let previo = anguloRespecto(pared, girado(pared, 80))
    for (let a = 81; a <= 100; a++) {
      const v = anguloRespecto(pared, girado(pared, a))
      expect(Math.abs(v - previo)).toBeLessThan(1.0001)
      previo = v
    }
  })

  it('llega hasta 180° sin plegarse (flexión de hombro)', () => {
    expect(anguloRespecto(suelo, girado(suelo, 135))).toBeCloseTo(135, 6)
    expect(anguloRespecto(suelo, girado(suelo, 180))).toBeCloseTo(180, 6)
  })

  it('no depende del signo de los ejes (iOS y Android lo invierten)', () => {
    const cero = { x: 0, y: G, z: 0 }
    expect(anguloRespecto(cero, girado(cero, 45))).toBeCloseTo(45, 6)
  })

  it('devuelve NaN con vectores nulos', () => {
    expect(anguloEntre({ x: 0, y: 0, z: 0 }, pared)).toBeNaN()
  })

  it('suaviza y promedia', () => {
    const s = suavizar({ x: 0, y: 0, z: 0 }, { x: 10, y: 0, z: 0 }, 0.2)
    expect(s.x).toBeCloseTo(2, 9)
    expect(promedio([{ x: 0, y: 2, z: 0 }, { x: 2, y: 4, z: 0 }])).toEqual({ x: 1, y: 3, z: 0 })
    expect(promedio([])).toBeNull()
  })
})

describe('mediana y márgenes de error', () => {
  it('mediana con número impar y par de intentos', () => {
    expect(mediana([30, 10, 20])).toBe(20)
    expect(mediana([10, 20, 30, 40])).toBe(25)
    expect(mediana([])).toBeNaN()
  })

  it('valorDeIntentos usa la mediana de los 3 intentos y redondea a 0,1', () => {
    expect(valorDeIntentos([41.2, 39.4, 40.01])).toBe(40)
    expect(valorDeIntentos([])).toBeNull()
  })

  it('en cm: todo lo inferior a 1,5 es ruido', () => {
    const m = margenDe('cm', MARGENES_POR_DEFECTO)
    expect(m).toBe(1.5)
    expect(cambio(10.4, 9, m).ruido).toBe(true)
    expect(cambio(10.5, 9, m).ruido).toBe(false)
    expect(cambio(7.6, 9, m).ruido).toBe(true)
  })

  it('en ángulos: 5° por defecto y configurable', () => {
    expect(cambio(44, 40, margenDe('°', MARGENES_POR_DEFECTO)).ruido).toBe(true)
    expect(cambio(45, 40, margenDe('°', MARGENES_POR_DEFECTO)).ruido).toBe(false)
    expect(cambio(44, 40, margenDe('°', { margenCm: 1.5, margenGrados: 3 })).ruido).toBe(false)
  })

  it('diferencia entre lados', () => {
    expect(diferenciaLados(30, 38.5)).toBe(8.5)
    expect(diferenciaLados(null, 20)).toBeNull()
  })

  it('resumen: cambio respecto al anterior y al primero', () => {
    const r = resumenSerie(
      [
        { fecha: 1, valor: 30 },
        { fecha: 2, valor: 32 },
        { fecha: 3, valor: 38 },
      ],
      5,
    )
    expect(r.actual?.valor).toBe(38)
    expect(r.vsAnterior).toEqual({ delta: 6, ruido: false })
    expect(r.vsPrimero).toEqual({ delta: 8, ruido: false })
    const u = resumenSerie([{ fecha: 1, valor: 30 }], 5)
    expect(u.vsAnterior).toBeNull()
    expect(u.vsPrimero).toBeNull()
  })
})

describe('captura automática por estabilidad', () => {
  const cfg = CAPTURA_POR_DEFECTO

  /** Simula muestras cada 50 ms con la función `ang(t)` (t desde el inicio). */
  function simular(ang: (t: number) => number, hasta: number) {
    let est = crearCaptura(0)
    const eventos: string[] = []
    for (let t = 0; t <= hasta; t += 50) {
      const r = avanzar(est, t, ang(t), cfg)
      est = r.estado
      for (const e of r.eventos) eventos.push(e.tipo === 'tic' ? `tic${e.resta}` : e.tipo)
      if (est.fase === 'hecho' || est.fase === 'timeout') break
    }
    return { est, eventos }
  }

  it('cuenta atrás de 5 s con pitidos en los últimos 3 y pitido de inicio', () => {
    const { eventos } = simular(() => 20, 5100)
    expect(eventos.slice(0, 4)).toEqual(['tic3', 'tic2', 'tic1', 'inicio'])
  })

  it('captura cuando el ángulo se mantiene < 1° durante 2 s y pita al final', () => {
    // Se mueve hasta los 7 s y luego se queda quieto en 42°, con 0,2° de ruido.
    const ang = (t: number) => (t < 7000 ? 10 + (t - 5000) / 50 : 42 + (t % 100 < 50 ? 0.2 : -0.2))
    const { est, eventos } = simular(ang, 20000)
    expect(est.fase).toBe('hecho')
    expect(est.valor).toBeCloseTo(42, 0)
    expect(eventos.at(-1)).toBe('fin')
  })

  it('no captura si la variación es de 1° o más', () => {
    expect(estable(Array.from({ length: 41 }, (_, i) => ({ t: i * 50, a: 30 + (i % 2) * 1.2 })), 2000, 2000, 1)).toBeNull()
    expect(estable(Array.from({ length: 41 }, (_, i) => ({ t: i * 50, a: 30 + (i % 2) * 0.8 })), 2000, 2000, 1)).not.toBeNull()
  })

  it('no captura con huecos largos entre muestras ni con pocas muestras', () => {
    expect(estable([{ t: 0, a: 30 }, { t: 1000, a: 30 }, { t: 2000, a: 30 }], 2000, 2000, 1)).toBeNull()
  })

  it('agota el tiempo si nunca se estabiliza', () => {
    const { est, eventos } = simular((t) => (t * 0.01) % 30, 60000)
    expect(est.fase).toBe('timeout')
    expect(eventos.at(-1)).toBe('timeout')
  })

  it('usa marcas de tiempo reales: un salto grande de reloj acaba la cuenta atrás', () => {
    const r = avanzar(crearCaptura(0), 9000, 20, cfg)
    expect(r.estado.fase).toBe('buscando')
    expect(r.eventos).toContainEqual({ tipo: 'inicio' })
  })
})

describe('batería de tests', () => {
  it('tiene los 9 tests y cada medición con referencia lleva fuente', () => {
    expect(BATERIA).toHaveLength(9)
    for (const t of BATERIA) {
      expect(t.fuentes.length).toBeGreaterThan(0)
      for (const m of t.mediciones) if (m.referencia) expect(m.referencia.fuente).toBeTruthy()
    }
  })

  it('no inventa referencia para rodilla a pared en cm', () => {
    const t = BATERIA.find((x) => x.id === 'tobillo')!
    expect(t.mediciones.find((m) => m.id === 'izq_cm')?.referencia).toBeUndefined()
  })

  it('la referencia editada por el usuario sustituye a la de la fuente', () => {
    const t = BATERIA.find((x) => x.id === 'isquios')!
    const m = t.mediciones[0]
    expect(referenciaEfectiva(t, m, {})?.valor).toBe(20)
    const ed = referenciaEfectiva(t, m, { 'isquios.izq': 25 })
    expect(ed?.valor).toBe(25)
    expect(ed?.editada).toBe(true)
  })

  it('estado respecto a la referencia con margen', () => {
    const ref = { valor: 20, mejor: 'menor' as const, texto: '', fuente: '' }
    expect(estadoVsReferencia(24, ref, 5)).toBe('cumple')
    expect(estadoVsReferencia(26, ref, 5)).toBe('limitado')
    expect(estadoVsReferencia(10, null, 5)).toBe('sin_referencia')
  })
})

describe('historial por serie', () => {
  const mk = (fecha: number, valor: number | null, dolor = false): ResultadoTest => ({
    id: String(fecha),
    bateriaId: null,
    fecha,
    testId: 'isquios',
    lecturas: { izq: { intentos: valor === null ? [] : [valor], valor, metodo: 'manual', dolor } },
    condiciones: { horaAprox: 'mañana', calentamiento: true, descalzo: true, nota: '' },
  })

  it('ordena por fecha y omite lecturas con dolor o sin valor', () => {
    const h = historialSerie([mk(3, 20), mk(1, 30), mk(2, null, true)], 'isquios', 'izq')
    expect(h).toEqual([
      { fecha: 1, valor: 30 },
      { fecha: 3, valor: 20 },
    ])
  })
})
