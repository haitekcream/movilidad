import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { AJUSTES_POR_DEFECTO, type Ajustes, type Ejercicio, type Rutina, type Sesion } from '../core/types'
import type { ResultadoTest } from '../core/tests/resultados'
import { db, leerAjustes, type EnCurso } from './db'

export function useEjercicios(): Ejercicio[] | undefined {
  return useLiveQuery(() => db.ejercicios.toArray(), [])
}
export function useRutinas(): Rutina[] | undefined {
  return useLiveQuery(async () => (await db.rutinas.toArray()).sort((a, b) => a.creada - b.creada), [])
}
export function useSesiones(): Sesion[] | undefined {
  return useLiveQuery(async () => (await db.sesiones.toArray()).sort((a, b) => b.fecha - a.fecha), [])
}
export function useResultadosTest(): ResultadoTest[] | undefined {
  return useLiveQuery(async () => (await db.resultados_test.toArray()).sort((a, b) => b.fecha - a.fecha), [])
}
export function useAjustes(): Ajustes {
  return useLiveQuery(leerAjustes, [], AJUSTES_POR_DEFECTO)
}
export function useEnCurso(): EnCurso | undefined | null {
  return useLiveQuery(async () => (await db.en_curso.get('actual')) ?? null, [])
}
export function useMapaEjercicios(): Map<string, Ejercicio> {
  const e = useEjercicios()
  return useMemo(() => new Map((e ?? []).map((x) => [x.id, x])), [e])
}
