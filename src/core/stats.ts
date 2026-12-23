import type { Rutina, Sesion } from './types'

const DIA = 86_400_000

export function claveDia(ts: number): string {
  const d = new Date(ts)
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${dd}`
}

function inicioDia(ts: number): number {
  const d = new Date(ts)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

/** Días consecutivos con sesión. Si hoy aún no hay, la racha cuenta desde ayer. */
export function racha(sesiones: Pick<Sesion, 'fecha'>[], ahora: number): number {
  const dias = new Set(sesiones.map((s) => claveDia(s.fecha)))
  let cursor = inicioDia(ahora)
  if (!dias.has(claveDia(cursor))) cursor -= DIA
  let n = 0
  while (dias.has(claveDia(cursor))) {
    n++
    // Retroceder un día natural (robusto ante cambios de hora)
    const d = new Date(cursor)
    cursor = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1).getTime()
  }
  return n
}

/** Número de sesiones por día del mes (1..31). */
export function sesionesPorDia(sesiones: Pick<Sesion, 'fecha'>[], anio: number, mes0: number): Record<number, number> {
  const out: Record<number, number> = {}
  for (const s of sesiones) {
    const d = new Date(s.fecha)
    if (d.getFullYear() === anio && d.getMonth() === mes0) out[d.getDate()] = (out[d.getDate()] ?? 0) + 1
  }
  return out
}

export function minutosPorZona(sesiones: Pick<Sesion, 'fecha' | 'minutosPorZona'>[], desde: number): Record<string, number> {
  const out: Record<string, number> = {}
  for (const s of sesiones) {
    if (s.fecha < desde) continue
    for (const [z, m] of Object.entries(s.minutosPorZona)) out[z] = (out[z] ?? 0) + m
  }
  for (const z of Object.keys(out)) out[z] = Math.round(out[z] * 10) / 10
  return out
}

/** Rutina menos reciente (las nunca hechas primero; empate: la de menor número). */
export function sugerirRutina(rutinas: Rutina[], sesiones: Pick<Sesion, 'fecha' | 'rutinaId'>[]): Rutina | null {
  if (rutinas.length === 0) return null
  const ultima = new Map<string, number>()
  for (const s of sesiones) ultima.set(s.rutinaId, Math.max(ultima.get(s.rutinaId) ?? 0, s.fecha))
  return [...rutinas].sort((a, b) => {
    const ua = ultima.get(a.id) ?? 0
    const ub = ultima.get(b.id) ?? 0
    if (ua !== ub) return ua - ub
    return (a.numero ?? a.creada) - (b.numero ?? b.creada)
  })[0]
}

export function tocaTest(ultimoTest: number | null, ahora: number, intervaloDias: number): boolean {
  if (ultimoTest === null) return false
  return ahora - ultimoTest >= intervaloDias * DIA
}
