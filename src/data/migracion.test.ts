import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { describe, expect, it } from 'vitest'

describe('migración de la base de datos', () => {
  it('pasar de la versión 1 a la 2 conserva los datos y añade las tablas de tests', async () => {
    // Base de datos tal y como la dejó la Fase 1 (versión 1) con datos del usuario.
    const v1 = new Dexie('movilidad')
    v1.version(1).stores({
      ejercicios: 'id, nombre, zona',
      rutinas: 'id, creada',
      sesiones: 'id, fecha, rutinaId',
      ajustes: 'clave',
      en_curso: 'id',
    })
    await v1.table('ejercicios').put({ id: 'e1', nombre: 'Pigeon', zona: 'Cadera', lado: 'por_lados', instrucciones: 'x', material: '' })
    await v1.table('rutinas').put({ id: 'r1', nombre: 'Mi rutina', creada: 1, pasos: [] })
    await v1.table('sesiones').put({ id: 's1', fecha: 5, rutinaId: 'r1' })
    await v1.table('ajustes').put({ clave: 'prepSeg', valor: 8 })
    v1.close()

    // La app actual abre la misma base con el esquema nuevo (versión 2).
    const { db, leerAjustes } = await import('./db')
    await db.open()
    expect(db.verno).toBe(2)
    expect(await db.ejercicios.get('e1')).toMatchObject({ nombre: 'Pigeon' })
    expect(await db.rutinas.get('r1')).toMatchObject({ nombre: 'Mi rutina' })
    expect(await db.sesiones.count()).toBe(1)
    const aj = await leerAjustes()
    expect(aj.prepSeg).toBe(8) // ajuste del usuario intacto
    expect(aj.margenGrados).toBe(5) // ajustes nuevos con su valor por defecto
    expect(aj.margenCm).toBe(1.5)
    expect(aj.recordatorioTestDias).toBe(28)

    await db.resultados_test.put({
      id: 't1',
      bateriaId: null,
      fecha: 1,
      testId: 'isquios',
      lecturas: { izq: { intentos: [30], valor: 30, metodo: 'manual' } },
      condiciones: { horaAprox: 'mañana', calentamiento: true, descalzo: true, nota: '' },
    })
    expect(await db.resultados_test.where('testId').equals('isquios').count()).toBe(1)
    db.close()
  })
})
