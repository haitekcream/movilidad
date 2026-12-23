export type Lado = 'bilateral' | 'por_lados'

export interface Ejercicio {
  id: string
  nombre: string
  zona: string
  lado: Lado
  instrucciones: string
  material: string
  foto?: Blob
  /** Enlace de donde se tomó la información de la ficha (opcional). */
  fuente?: string
  /** Ficha prudente que conviene confirmar con el cuaderno. */
  provisional?: boolean
}

export interface Paso {
  id: string
  ejercicioId: string
  series: number
  duracionSeg: number | null
  repeticiones: number | null
  descansoSeg: number
  notas: string
  /** Si existe, sustituye al lado del ejercicio solo en este paso. */
  lado?: Lado
}

export interface Rutina {
  id: string
  nombre: string
  numero?: number
  objetivo: string
  etiquetas: string[]
  notas: string
  pasos: Paso[]
  creada: number
}

export type EstadoPaso = 'hecho' | 'saltado'

export interface PasoSesion {
  ejercicioId: string
  nombre: string
  estado: EstadoPaso
}

export interface Sesion {
  id: string
  fecha: number
  rutinaId: string
  rutinaNombre: string
  pasos: PasoSesion[]
  duracionRealSeg: number
  sensacion: number | null
  nota: string
  minutosPorZona: Record<string, number>
}

export interface Ajustes {
  prepSeg: number
  cambioLadoSeg: number
  cambioEjercicioSeg: number
  sonido: boolean
  voz: boolean
  /** Fase 2: margen de error de las medidas (convención del usuario, configurable) */
  margenCm: number
  margenGrados: number
  /** Días entre tests de la batería para el recordatorio (por defecto 4 semanas) */
  recordatorioTestDias: number
  /** Referencias editadas por el usuario: clave "testId.medicionId" */
  referenciasTest: Record<string, number>
}

export const AJUSTES_POR_DEFECTO: Ajustes = {
  prepSeg: 5,
  cambioLadoSeg: 3,
  cambioEjercicioSeg: 5,
  sonido: true,
  voz: false,
  margenCm: 1.5,
  margenGrados: 5,
  recordatorioTestDias: 28,
  referenciasTest: {},
}

export const ZONAS = [
  'Hombros',
  'Pecho',
  'Tríceps',
  'Espalda',
  'Columna',
  'Cuello',
  'Cadera',
  'Cuádriceps',
  'Isquios',
  'Tobillo y gemelo',
  'Muñeca y antebrazo',
  'Cuerpo entero',
] as const

export const SIN_ZONA = 'Sin zona'

export const ETIQUETAS_BASE = ['pre-entreno', 'post-entreno', 'descanso'] as const

export function tituloRutina(r: Pick<Rutina, 'nombre' | 'numero'>): string {
  if (r.nombre.trim()) return r.nombre
  return r.numero ? `Rutina ${r.numero}` : 'Rutina sin nombre'
}
