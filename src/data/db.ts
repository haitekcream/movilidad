import Dexie, { type Table } from 'dexie'
import type { PlanStep } from '../core/plan'
import type { TimerState } from '../core/timer'
import { AJUSTES_POR_DEFECTO, type Ajustes, type Ejercicio, type Rutina, type Sesion } from '../core/types'

export interface EnCurso {
  id: 'actual'
  rutinaId: string
  rutinaNombre: string
  guardado: number
  pasos: PlanStep[]
  timer: TimerState
}

interface FilaAjuste {
  clave: string
  valor: unknown
}

class MovilidadDB extends Dexie {
  ejercicios!: Table<Ejercicio, string>
  rutinas!: Table<Rutina, string>
  sesiones!: Table<Sesion, string>
  ajustes!: Table<FilaAjuste, string>
  en_curso!: Table<EnCurso, string>

  constructor() {
    super('movilidad')
    // Regla: las migraciones solo AÑADEN versiones; nunca se borran tablas con datos del usuario.
    this.version(1).stores({
      ejercicios: 'id, nombre, zona',
      rutinas: 'id, creada',
      sesiones: 'id, fecha, rutinaId',
      ajustes: 'clave',
      en_curso: 'id',
    })
  }
}

export const db = new MovilidadDB()

export function nuevoId(): string {
  return crypto.randomUUID()
}

export async function leerAjustes(): Promise<Ajustes> {
  const filas = await db.ajustes.toArray()
  const m = new Map(filas.map((f) => [f.clave, f.valor]))
  const out: Ajustes = { ...AJUSTES_POR_DEFECTO }
  for (const k of Object.keys(out) as (keyof Ajustes)[]) {
    if (m.has(k)) (out as unknown as Record<string, unknown>)[k] = m.get(k)
  }
  return out
}

export async function guardarAjuste<K extends keyof Ajustes>(clave: K, valor: Ajustes[K]): Promise<void> {
  await db.ajustes.put({ clave, valor })
}
