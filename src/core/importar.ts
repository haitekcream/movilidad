import type { Ejercicio, Lado, Paso, Rutina } from './types'

export interface ResultadoImport {
  ejercicios: Ejercicio[]
  rutinas: Rutina[]
}

type Obj = Record<string, unknown>
const esObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const txt = (v: unknown): string => (typeof v === 'string' ? v : '')
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const ladoDe = (v: unknown): Lado | undefined =>
  v === 'por_lados' || v === 'bilateral' ? v : undefined

/** Convierte el JSON de rutinas (datos/rutinas.json) al modelo de la app. */
export function parseRutinasJson(texto: string, ahora = Date.now()): ResultadoImport {
  let raw: unknown
  try {
    raw = JSON.parse(texto)
  } catch {
    throw new Error('El archivo no es un JSON válido.')
  }
  if (!esObj(raw) || !Array.isArray(raw.ejercicios) || !Array.isArray(raw.rutinas)) {
    throw new Error('Formato no reconocido: faltan "ejercicios" o "rutinas".')
  }

  const lecturas = new Map<string, Lado[]>()
  for (const r of raw.rutinas) {
    if (!esObj(r) || !Array.isArray(r.pasos)) continue
    for (const p of r.pasos) {
      if (!esObj(p)) continue
      const l = ladoDe(p.lado)
      if (l) lecturas.set(txt(p.ejercicioId), [...(lecturas.get(txt(p.ejercicioId)) ?? []), l])
    }
  }
  const mayoritario = (id: string): Lado => {
    const ls = lecturas.get(id) ?? []
    const lados = ls.filter((l) => l === 'por_lados').length
    return lados > ls.length / 2 ? 'por_lados' : 'bilateral'
  }

  const ids = new Set<string>()
  const ejercicios: Ejercicio[] = []
  for (const e of raw.ejercicios) {
    if (!esObj(e) || !txt(e.id) || !txt(e.nombre)) throw new Error('Hay un ejercicio sin "id" o "nombre".')
    const id = txt(e.id)
    ids.add(id)
    ejercicios.push({
      id,
      nombre: txt(e.nombre),
      zona: txt(e.zona),
      lado: ladoDe(e.lado) ?? mayoritario(id),
      instrucciones: txt(e.instrucciones),
      material: txt(e.material),
      ...(txt(e.fuente) ? { fuente: txt(e.fuente) } : {}),
      ...(e.provisional === true ? { provisional: true } : {}),
    })
  }
  const porId = new Map(ejercicios.map((e) => [e.id, e]))

  const rutinas: Rutina[] = []
  raw.rutinas.forEach((r, ri) => {
    if (!esObj(r) || !txt(r.id) || !Array.isArray(r.pasos)) throw new Error(`La rutina ${ri + 1} no es válida.`)
    const pasos: Paso[] = r.pasos.map((p, pi) => {
      if (!esObj(p) || !ids.has(txt(p.ejercicioId))) {
        throw new Error(`La rutina ${ri + 1}, paso ${pi + 1}: ejercicio desconocido.`)
      }
      const ej = porId.get(txt(p.ejercicioId))!
      const lado = ladoDe(p.lado)
      return {
        id: `${txt(r.id)}-p${pi + 1}`,
        ejercicioId: ej.id,
        series: Math.max(1, num(p.series) ?? 1),
        duracionSeg: num(p.duracionSeg),
        repeticiones: num(p.repeticiones),
        descansoSeg: num(p.descansoSeg) ?? 0,
        notas: txt(p.notas),
        ...(lado && lado !== ej.lado ? { lado } : {}),
      }
    })
    rutinas.push({
      id: txt(r.id),
      nombre: txt(r.nombre),
      numero: num(r.numero) ?? ri + 1,
      objetivo: txt(r.objetivo),
      etiquetas: Array.isArray(r.etiquetas) ? r.etiquetas.filter((x): x is string => typeof x === 'string') : [],
      notas: txt(r.notas),
      pasos,
      creada: ahora + ri,
    })
  })
  return { ejercicios, rutinas }
}

export interface PlanDeImport {
  ejerciciosNuevos: Ejercicio[]
  /** Ejercicios que ya existen y a los que solo se les rellenan campos VACÍOS. */
  ejerciciosCompletar: Array<{ id: string; cambios: Partial<Ejercicio> }>
  rutinasNuevas: Rutina[]
  ejerciciosOmitidos: number
  rutinasOmitidas: number
}

/**
 * No pisa nada que ya exista: lo existente (y editado) manda.
 * En ejercicios existentes solo se rellenan zona, material e instrucciones si están vacíos.
 */
export function planificarImport(
  r: ResultadoImport,
  ejerciciosExistentes: Map<string, Ejercicio>,
  rutinasExistentes: Set<string>,
): PlanDeImport {
  const ejerciciosNuevos = r.ejercicios.filter((e) => !ejerciciosExistentes.has(e.id))
  const ejerciciosCompletar: PlanDeImport['ejerciciosCompletar'] = []
  for (const e of r.ejercicios) {
    const ex = ejerciciosExistentes.get(e.id)
    if (!ex) continue
    const cambios: Partial<Ejercicio> = {}
    if (!ex.zona && e.zona) cambios.zona = e.zona
    if (!ex.material && e.material) cambios.material = e.material
    if (!ex.instrucciones && e.instrucciones) {
      cambios.instrucciones = e.instrucciones
      if (e.fuente) cambios.fuente = e.fuente
      cambios.provisional = e.provisional === true
    }
    if (Object.keys(cambios).length) ejerciciosCompletar.push({ id: e.id, cambios })
  }
  const rutinasNuevas = r.rutinas.filter((x) => !rutinasExistentes.has(x.id))
  return {
    ejerciciosNuevos,
    ejerciciosCompletar,
    rutinasNuevas,
    ejerciciosOmitidos: r.ejercicios.length - ejerciciosNuevos.length - ejerciciosCompletar.length,
    rutinasOmitidas: r.rutinas.length - rutinasNuevas.length,
  }
}
