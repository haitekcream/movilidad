import { mediana } from './estadistica'

/**
 * Máquina de estados de una captura automática (una persona sola, sin ver la pantalla):
 * cuenta atrás -> pitido de inicio -> espera a que el ángulo se estabilice -> pitido final.
 * Todo el tiempo sale de marcas de tiempo reales (`ahora`), nunca de sumar ticks.
 */
export interface ConfigCaptura {
  cuentaSeg: number
  ventanaMs: number
  toleranciaGrados: number
  timeoutSeg: number
}

export const CAPTURA_POR_DEFECTO: ConfigCaptura = {
  cuentaSeg: 5,
  ventanaMs: 2000,
  toleranciaGrados: 1,
  timeoutSeg: 40,
}

export interface Muestra {
  t: number
  a: number
}

export type FaseCaptura = 'cuenta' | 'buscando' | 'hecho' | 'timeout'

export interface EstadoCaptura {
  fase: FaseCaptura
  inicio: number
  inicioBusqueda: number | null
  muestras: Muestra[]
  valor: number | null
  ultimoTic: number
}

export type EventoCaptura = { tipo: 'tic'; resta: number } | { tipo: 'inicio' } | { tipo: 'fin' } | { tipo: 'timeout' }

export function crearCaptura(ahora: number): EstadoCaptura {
  return { fase: 'cuenta', inicio: ahora, inicioBusqueda: null, muestras: [], valor: null, ultimoTic: Infinity }
}

/**
 * ¿Se ha mantenido estable el ángulo durante `ventanaMs`?
 * Estable = variación (máx - mín) menor que `tolerancia` en toda la ventana,
 * con muestras que cubren la ventana entera. Devuelve la mediana de la ventana.
 */
export function estable(muestras: Muestra[], ahora: number, ventanaMs: number, tolerancia: number): number | null {
  const desde = ahora - ventanaMs
  const ventana = muestras.filter((m) => m.t >= desde)
  if (ventana.length < 5) return null
  // La primera muestra de la ventana debe quedar cerca de su inicio (sin huecos largos).
  if (ventana[0].t - desde > 300) return null
  let min = Infinity
  let max = -Infinity
  for (const m of ventana) {
    if (m.a < min) min = m.a
    if (m.a > max) max = m.a
  }
  if (max - min >= tolerancia) return null
  return mediana(ventana.map((m) => m.a))
}

export function avanzar(
  est: EstadoCaptura,
  ahora: number,
  angulo: number | null,
  cfg: ConfigCaptura = CAPTURA_POR_DEFECTO,
): { estado: EstadoCaptura; eventos: EventoCaptura[] } {
  const eventos: EventoCaptura[] = []
  let s = est
  if (s.fase === 'cuenta') {
    const resta = Math.ceil((cfg.cuentaSeg * 1000 - (ahora - s.inicio)) / 1000)
    if (resta <= 0) {
      s = { ...s, fase: 'buscando', inicioBusqueda: ahora, muestras: [], ultimoTic: 0 }
      eventos.push({ tipo: 'inicio' })
    } else if (resta !== s.ultimoTic) {
      s = { ...s, ultimoTic: resta }
      if (resta <= 3) eventos.push({ tipo: 'tic', resta })
    }
  }
  if (s.fase === 'buscando') {
    let muestras = s.muestras
    if (angulo !== null && Number.isFinite(angulo)) {
      muestras = [...muestras.filter((m) => m.t >= ahora - cfg.ventanaMs - 500), { t: ahora, a: angulo }]
    }
    const v = estable(muestras, ahora, cfg.ventanaMs, cfg.toleranciaGrados)
    // No se acepta hasta haber pasado al menos una ventana completa desde el pitido de inicio.
    const pasado = s.inicioBusqueda !== null && ahora - s.inicioBusqueda >= cfg.ventanaMs
    if (v !== null && pasado) {
      s = { ...s, muestras, fase: 'hecho', valor: v }
      eventos.push({ tipo: 'fin' })
    } else if (s.inicioBusqueda !== null && ahora - s.inicioBusqueda >= cfg.timeoutSeg * 1000) {
      s = { ...s, muestras, fase: 'timeout' }
      eventos.push({ tipo: 'timeout' })
    } else {
      s = { ...s, muestras }
    }
  }
  return { estado: s, eventos }
}
