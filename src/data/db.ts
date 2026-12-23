import Dexie, { type Table } from 'dexie'
import type { PlanStep } from '../core/plan'
import type { TimerState } from '../core/timer'
import type { ResultadoTest } from '../core/tests/resultados'
import { AJUSTES_POR_DEFECTO, type Ajustes, type Ejercicio, type Rutina, type Sesion } from '../core/types'

export interface EnCurso {
  id: 'actual'
  rutinaId: string
  rutinaNombre: string
  guardado: number
  pasos: PlanStep[]
  timer: TimerState
}

export interface VideoTest {
  id: string
  resultadoId: string
  vista: 'frente' | 'perfil'
  blob: Blob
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
  resultados_test!: Table<ResultadoTest, string>
  videos_test!: Table<VideoTest, string>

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
    // Fase 2: solo se AÑADEN tablas. Los datos de la versión 1 no se tocan.
    this.version(2).stores({
      resultados_test: 'id, testId, fecha, bateriaId',
      videos_test: 'id, resultadoId',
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
