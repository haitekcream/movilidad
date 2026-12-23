export function mediana(v: number[]): number {
  if (v.length === 0) return NaN
  const s = [...v].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

/** Redondeo a 1 decimal para mostrar. */
export function r1(n: number): number {
  return Math.round(n * 10) / 10
}

/** Márgenes de error (ruido de medida). Los valores por defecto son convención del usuario. */
export interface Margenes {
  margenCm: number
  margenGrados: number
}

export const MARGENES_POR_DEFECTO: Margenes = { margenCm: 1.5, margenGrados: 5 }

export function margenDe(unidad: '°' | 'cm' | 'pts', m: Margenes): number {
  if (unidad === 'cm') return m.margenCm
  if (unidad === '°') return m.margenGrados
  return 0
}

export interface Cambio {
  delta: number
  /** true si |delta| < margen: no se considera cambio real */
  ruido: boolean
}

/** Cambio de `actual` respecto a `base`. Todo lo inferior al margen es ruido. */
export function cambio(actual: number, base: number, margen: number): Cambio {
  const delta = r1(actual - base)
  return { delta, ruido: Math.abs(actual - base) < margen }
}

export function diferenciaLados(izq: number | null | undefined, der: number | null | undefined): number | null {
  if (izq == null || der == null) return null
  return r1(Math.abs(izq - der))
}

export interface PuntoSerie {
  fecha: number
  valor: number
}

export interface ResumenSerie {
  n: number
  actual: PuntoSerie | null
  anterior: PuntoSerie | null
  primero: PuntoSerie | null
  vsAnterior: Cambio | null
  vsPrimero: Cambio | null
}

export function resumenSerie(puntos: PuntoSerie[], margen: number): ResumenSerie {
  const p = [...puntos].sort((a, b) => a.fecha - b.fecha)
  const actual = p.length ? p[p.length - 1] : null
  const anterior = p.length > 1 ? p[p.length - 2] : null
  const primero = p.length > 1 ? p[0] : null
  return {
    n: p.length,
    actual,
    anterior,
    primero,
    vsAnterior: actual && anterior ? cambio(actual.valor, anterior.valor, margen) : null,
    vsPrimero: actual && primero ? cambio(actual.valor, primero.valor, margen) : null,
  }
}
