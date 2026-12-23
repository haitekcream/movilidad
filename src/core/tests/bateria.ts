/**
 * Batería de tests de movilidad. Las instrucciones están redactadas con palabras propias
 * a partir de los protocolos enlazados en `fuentes`. Los valores de referencia SOLO
 * incluyen los que aparecen en esas fuentes; son orientativos y el usuario puede editarlos.
 */
export type Unidad = '°' | 'cm' | 'pts'
export type Superficie = 'pared' | 'suelo'

export interface Fuente {
  texto: string
  url: string
}

export interface Referencia {
  valor: number
  /** 'menor': mejor cuanto más bajo; 'mayor': mejor cuanto más alto */
  mejor: 'menor' | 'mayor'
  texto: string
  fuente: string
}

export interface MedicionDef {
  id: string
  etiqueta: string
  lado: 'izq' | 'der' | null
  unidad: Unidad
  /** 'sensor' = inclinómetro; 'manual' = solo se introduce a mano (p. ej. cm con cinta) */
  entrada: 'sensor' | 'manual'
  referencia?: Referencia
  opcional?: boolean
}

export interface ItemChecklist {
  id: string
  texto: string
}

export interface TestDef {
  id: string
  nombre: string
  zona: string
  /** Zonas de MIS ejercicios (types.ts ZONAS) que trabajan esta limitación */
  zonasRutina: string[]
  metodo: 'inclinometro' | 'distancia' | 'checklist'
  /** Dónde se calibra el 0°: contra la pared (eje largo del móvil vertical) o en el suelo (móvil plano). */
  superficie: Superficie | null
  mediciones: MedicionDef[]
  colocacion: string
  instrucciones: string[]
  errores: string[]
  notas?: string
  fuentes: Fuente[]
  items?: ItemChecklist[]
  opcional?: boolean
  mejorConAyuda?: boolean
}

const SF1: Fuente = {
  texto: 'SimpliFaster: guía de evaluación de movilidad (Howe)',
  url: 'https://simplifaster.com/articles/mobility-assessment-guide-strength-coaches/',
}
const SF2: Fuente = { texto: 'SimpliFaster (artículo 32692)', url: 'https://simplifaster.com/?p=32692' }
const PMC: Fuente = {
  texto: 'Rodilla a pared, fiabilidad de la medida (PMC3484905; no he podido leer el texto completo)',
  url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3484905',
}
const CDC: Fuente = {
  texto: 'CDC: rangos articulares de referencia por edad y sexo',
  url: 'https://archive.cdc.gov/www_cdc_gov/ncbddd/jointrom/index.html',
}

const SIMPLI = 'SimpliFaster'

function lados(base: string, unidad: Unidad, ref?: Referencia, entrada: 'sensor' | 'manual' = 'sensor', opcional = false): MedicionDef[] {
  return [
    { id: `izq${base}`, etiqueta: 'Izquierda', lado: 'izq', unidad, entrada, referencia: ref, opcional },
    { id: `der${base}`, etiqueta: 'Derecha', lado: 'der', unidad, entrada, referencia: ref, opcional },
  ]
}

function rotacion(
  nombreInt: string,
  nombreExt: string,
  refInt: Referencia,
  refExt: Referencia,
): MedicionDef[] {
  const m = (lado: 'izq' | 'der', etLado: string, tipo: 'int' | 'ext', etTipo: string, ref: Referencia): MedicionDef => ({
    id: `${lado}_${tipo}`,
    etiqueta: `${etLado} · ${etTipo}`,
    lado,
    unidad: '°',
    entrada: 'sensor',
    referencia: ref,
  })
  return [
    m('izq', 'Izquierda', 'int', nombreInt, refInt),
    m('izq', 'Izquierda', 'ext', nombreExt, refExt),
    m('der', 'Derecha', 'int', nombreInt, refInt),
    m('der', 'Derecha', 'ext', nombreExt, refExt),
  ]
}

export const BATERIA: TestDef[] = [
  {
    id: 'tobillo',
    nombre: 'Tobillo: rodilla a pared',
    zona: 'Tobillo',
    zonasRutina: ['Tobillo y gemelo'],
    metodo: 'distancia',
    superficie: 'pared',
    mediciones: [
      ...lados('_cm', 'cm', undefined, 'manual'),
      ...lados(
        '_tibia',
        '°',
        {
          valor: 40,
          mejor: 'mayor',
          texto: 'Unos 40° de inclinación de la tibia hacen falta para una sentadilla profunda; el autor prefiere 45° para tener margen.',
          fuente: SIMPLI,
        },
        'sensor',
        true,
      ),
    ],
    colocacion:
      'Descalzo, de cara a la pared, con el pie en línea recta y la rodilla apuntando al segundo dedo. Para la tibia: el móvil con la pantalla hacia fuera, justo bajo la rodilla, en la cara delantera de la tibia.',
    instrucciones: [
      'Pon el pie a una distancia de la pared y lleva la rodilla hacia delante hasta tocarla, sin levantar el talón.',
      'Si la rodilla toca la pared con facilidad, aleja el pie un poco y repite. Si no llega, acércalo.',
      'Busca la distancia más larga en la que aún tocas la pared con el talón apoyado.',
      'Mide con una cinta la distancia entre la punta del dedo gordo y la pared, en cm.',
      'Opcional: con el móvil en la tibia, la lectura es la inclinación de la tibia respecto a la vertical (calibra contra la pared).',
    ],
    errores: [
      'Despegar el talón del suelo (invalida la medida).',
      'Que la rodilla se meta hacia dentro en lugar de seguir la línea del segundo dedo.',
      'Girar el pie hacia fuera o hacia dentro entre intentos.',
      'Medir hasta el talón en lugar de hasta el dedo gordo, o cambiar de punto de referencia entre sesiones.',
    ],
    notas:
      'No tengo una referencia en cm con fuente, así que no la muestro: lo importante es tu evolución. Margen provisional de 1,5 cm: es una convención tuya, no un valor de la literatura.',
    fuentes: [SF1, PMC],
  },
  {
    id: 'isquios',
    nombre: 'Isquios: extensión activa de rodilla',
    zona: 'Isquios',
    zonasRutina: ['Isquios'],
    metodo: 'inclinometro',
    superficie: 'pared',
    mediciones: lados('', '°', {
      valor: 20,
      mejor: 'menor',
      texto: 'Normal: menos de 20° respecto a la vertical (tibia respecto a la vertical, con la cadera a 90°).',
      fuente: SIMPLI,
    }),
    colocacion: 'Tumbado boca arriba, cadera y rodilla a 90°. Móvil sujeto a la tibia (cara delantera), con el eje largo siguiendo la tibia.',
    instrucciones: [
      'Calibra contra la pared con el móvil en la misma orientación en la que irá en la tibia.',
      'Tumbado, mantén el muslo vertical (cadera a 90°) sujetándolo con las manos detrás o con un compañero.',
      'Con la tibia en vertical, esa es la posición de partida (0°).',
      'Estira la rodilla de forma activa, con el cuádriceps, sin balancearte, hasta el máximo sin molestias.',
      'La lectura es el ángulo de la tibia respecto a la vertical: cuanto menor, mejor extensión.',
    ],
    errores: [
      'Dejar caer el muslo y perder los 90° de cadera.',
      'Usar impulso o rebotar para llegar más lejos.',
      'Despegar la pelvis o arquear la zona lumbar.',
      'Medir con el pie en flexión plantar un intento y en flexión dorsal otro.',
    ],
    fuentes: [SF1, SF2],
  },
  {
    id: 'thomas',
    nombre: 'Flexores de cadera: test de Thomas',
    zona: 'Cadera',
    zonasRutina: ['Cadera', 'Cuádriceps'],
    metodo: 'inclinometro',
    superficie: 'suelo',
    mediciones: lados('', '°', {
      valor: 0,
      mejor: 'menor',
      texto:
        'La fuente indica que el muslo debe quedar paralelo al suelo (sin dar grados). Aquí eso equivale a 0° respecto a la horizontal.',
      fuente: SIMPLI,
    }),
    colocacion:
      'Sentado al borde de una camilla o banco, llévate una rodilla al pecho y túmbate hacia atrás. Móvil en el muslo de la pierna que cuelga, unos 5 cm por encima de la rótula.',
    instrucciones: [
      'Calibra con el móvil plano sobre el suelo o una superficie horizontal, en la orientación con la que irá en el muslo.',
      'Sentado en el borde, agarra una rodilla y llévala al pecho mientras te tumbas boca arriba; mantenla abrazada.',
      'Deja que la otra pierna cuelgue relajada fuera del borde.',
      'La lectura es la inclinación del muslo que cuelga respecto a la horizontal: lo ideal es que quede paralelo al suelo.',
    ],
    errores: [
      'Soltar la rodilla que abrazas y perder la pelvis neutra.',
      'Arquear la zona lumbar para que el muslo parezca más bajo.',
      'Cambiar la posición del móvil entre lados o entre sesiones.',
      'Rotar la cadera de la pierna que cuelga.',
    ],
    fuentes: [SF1],
  },
  {
    id: 'rot_cadera',
    nombre: 'Rotación de cadera sentado',
    zona: 'Cadera',
    zonasRutina: ['Cadera'],
    metodo: 'inclinometro',
    superficie: 'pared',
    mediciones: rotacion(
      'Interna',
      'Externa',
      { valor: 35, mejor: 'mayor', texto: 'Referencia de rotación interna: 35° (Neumann, 2002, citado en SimpliFaster).', fuente: SIMPLI },
      { valor: 45, mejor: 'mayor', texto: 'Referencia de rotación externa: 45° (Neumann, 2002, citado en SimpliFaster).', fuente: SIMPLI },
    ),
    colocacion:
      'Sentado en una silla alta o banco, rodilla a 90°, muslo apoyado. Móvil en la tibia, cerca del tobillo, con el borde inferior alineado unos 10 cm sobre el maléolo externo.',
    instrucciones: [
      'Calibra contra la pared con la tibia en vertical como posición 0°.',
      'Interna: mueve el pie hacia fuera (la cadera rota hacia dentro) sin que se levante el muslo ni se incline el tronco.',
      'Externa: mueve el pie hacia dentro (la cadera rota hacia fuera) con las mismas condiciones.',
      'Lee el ángulo de la tibia respecto a la vertical al final del recorrido.',
    ],
    errores: [
      'Levantar el muslo del asiento o inclinar el tronco para ganar grados.',
      'Mover la rodilla en lugar de girar desde la cadera.',
      'Cambiar la posición del móvil en la tibia entre lados.',
    ],
    notas:
      'La forma del hueso influye mucho en este rango: no te compares con la referencia, compárate con tus propios resultados anteriores.',
    fuentes: [SF1],
  },
  {
    id: 'flex_hombro',
    nombre: 'Flexión de hombro tumbado',
    zona: 'Hombro',
    zonasRutina: ['Hombros', 'Pecho', 'Espalda'],
    metodo: 'inclinometro',
    superficie: 'suelo',
    mediciones: lados('', '°', {
      valor: 180,
      mejor: 'mayor',
      texto:
        'Objetivo: brazo hasta el suelo (180°) con las lumbares pegadas. Referencia en culturistas (Barlow, 2002, citado en SimpliFaster).',
      fuente: SIMPLI,
    }),
    colocacion: 'Tumbado boca arriba, rodillas dobladas, lumbares pegadas al suelo. Móvil en la cara posterior del brazo (tríceps), por debajo del codo, siguiendo el brazo.',
    instrucciones: [
      'Calibra con el móvil plano sobre el suelo y con el brazo pegado al cuerpo como 0°.',
      'Con las lumbares pegadas al suelo y las costillas bajas hacia dentro, lleva el brazo estirado por encima de la cabeza describiendo un arco.',
      'Para al llegar al máximo sin que se despeguen las lumbares.',
      'La lectura es el ángulo del brazo respecto a su posición inicial.',
    ],
    errores: [
      'Arquear la zona lumbar o abrir las costillas para que el brazo llegue más lejos.',
      'Doblar el codo.',
      'Rotar el brazo hacia fuera durante el movimiento.',
    ],
    notas: `Como contexto, el CDC da medias de unos 172° (mujeres) y 169° (hombres) de flexión de hombro entre 20 y 44 años.`,
    fuentes: [SF1, CDC],
  },
  {
    id: 'rot_hombro',
    nombre: 'Rotación de hombro tumbado',
    zona: 'Hombro',
    zonasRutina: ['Hombros', 'Pecho'],
    metodo: 'inclinometro',
    superficie: 'pared',
    mediciones: rotacion(
      'Interna',
      'Externa',
      {
        valor: 70,
        mejor: 'mayor',
        texto: 'Referencia en personas que entrenan fuerza: rotación interna 70° (Barlow, 2002, citado en SimpliFaster).',
        fuente: SIMPLI,
      },
      {
        valor: 105,
        mejor: 'mayor',
        texto: 'Referencia en personas que entrenan fuerza: rotación externa 105° (Barlow, 2002, citado en SimpliFaster).',
        fuente: SIMPLI,
      },
    ),
    colocacion: 'Tumbado boca arriba, brazo a 90° de abducción y codo a 90°. Móvil en el antebrazo: en la cara anterior para la externa y en la posterior para la interna.',
    instrucciones: [
      'Calibra contra la pared: el antebrazo en vertical (apuntando al techo) es 0°.',
      'Externa: lleva el dorso de la mano hacia el suelo por encima de la cabeza, con el codo fijo.',
      'Interna: lleva la palma hacia el suelo por el lado de los pies, con el codo fijo.',
      'Mantén el hombro apoyado en el suelo y no dejes que suba hacia la oreja.',
    ],
    errores: [
      'Levantar el hombro o el codo del suelo para sumar grados.',
      'Perder los 90° de abducción o los 90° de flexión de codo.',
      'Mover la muñeca y no el antebrazo entero.',
    ],
    fuentes: [SF1],
  },
  {
    id: 'muneca',
    nombre: 'Extensión de muñeca con apoyo',
    zona: 'Muñeca',
    zonasRutina: ['Muñeca y antebrazo'],
    metodo: 'inclinometro',
    superficie: 'pared',
    mediciones: lados('', '°', {
      valor: 5,
      mejor: 'mayor',
      texto:
        'Normal: unos 95° de extensión, es decir, antebrazo al menos 5° más allá de la vertical. Aquí la lectura es el ángulo pasado de la vertical (Bousquet y Olson, 2018, citado en SimpliFaster).',
      fuente: SIMPLI,
    }),
    colocacion: 'Palma plana apoyada en una caja o banco a la altura adecuada, con el codo extendido. Móvil en la cara del antebrazo, por debajo del codo, siguiendo el antebrazo.',
    instrucciones: [
      'Calibra contra la pared con el antebrazo en vertical como 0°.',
      'Apoya la palma plana con el codo estirado y los dedos hacia delante.',
      'Desplaza el peso del cuerpo hacia delante hasta el máximo sin despegar la palma ni doblar el codo.',
      'La lectura es cuánto se pasa el antebrazo de la vertical.',
    ],
    errores: [
      'Despegar el talón de la mano o los dedos.',
      'Doblar el codo para ganar ángulo.',
      'Cambiar el ángulo de la mano (dedos hacia fuera o hacia dentro) entre intentos.',
    ],
    fuentes: [SF1],
  },
  {
    id: 'toracica',
    nombre: 'Rotación torácica (opcional)',
    zona: 'Columna torácica',
    zonasRutina: ['Columna', 'Espalda'],
    metodo: 'inclinometro',
    superficie: 'suelo',
    opcional: true,
    mejorConAyuda: true,
    mediciones: lados('', '°', {
      valor: 40,
      mejor: 'mayor',
      texto: 'Referencia: unos 40° de rotación (Johnson, 2012, citado en SimpliFaster).',
      fuente: SIMPLI,
    }),
    colocacion:
      'A cuatro apoyos sobre los antebrazos, rodillas separadas, caderas hacia atrás sobre los talones. Móvil en la base del cuello, hacia el cuello de una camiseta.',
    instrucciones: [
      'Calibra con el móvil plano sobre el suelo (espalda en posición neutra).',
      'Con las caderas bloqueadas hacia atrás, apoya una mano en la nuca y gira el codo hacia el techo.',
      'Mantén las caderas quietas para que solo gire la espalda alta.',
      'La lectura es la inclinación del móvil respecto a la posición neutra.',
    ],
    errores: [
      'Mover las caderas o sentarse sobre los talones al girar.',
      'Girar con los hombros y no con la espalda alta.',
      'Hacerlo sin ayuda: es más fiable con una segunda persona que sujete las caderas.',
    ],
    fuentes: [SF1],
  },
  {
    id: 'ohs',
    nombre: 'Overhead squat con pica',
    zona: 'Cuerpo entero',
    zonasRutina: [],
    metodo: 'checklist',
    superficie: null,
    mediciones: [{ id: 'checklist', etiqueta: 'Lista de comprobación', lado: null, unidad: 'pts', entrada: 'manual' }],
    colocacion: 'Pica sobre la cabeza, brazos extendidos, pies a la anchura de los hombros. Grábate de frente y de perfil, o sube los vídeos después.',
    instrucciones: [
      'Haz de 3 a 5 sentadillas lentas con la pica sobre la cabeza.',
      'Grábate de frente en una repetición y de perfil en otra.',
      'Puntúa cada punto de la lista: 0 = no, 1 = a medias, 2 = sí.',
    ],
    errores: [
      'Grabar con el móvil demasiado cerca y no ver los pies completos.',
      'Hacerlo con zapatillas con elevación y compararlo con sesiones descalzo.',
    ],
    notas: 'La puntuación es la suma de esta lista concreta, no una puntuación global de movilidad.',
    items: [
      { id: 'talones', texto: 'Los talones se mantienen apoyados en el suelo' },
      { id: 'cadera', texto: 'La cadera baja por debajo de las rodillas' },
      { id: 'rodillas', texto: 'Las rodillas siguen la línea de los pies' },
      { id: 'torso', texto: 'El torso se mantiene erguido' },
      { id: 'pica', texto: 'La pica queda sobre el centro del pie' },
    ],
    fuentes: [SF1],
  },
]

export function testPorId(id: string): TestDef | undefined {
  return BATERIA.find((t) => t.id === id)
}

export function medicionesDe(t: TestDef): MedicionDef[] {
  return t.mediciones
}

/** Referencia efectiva: la editada por el usuario (si existe) o la de la fuente. */
export function referenciaEfectiva(
  t: TestDef,
  m: MedicionDef,
  editadas: Record<string, number>,
): (Referencia & { editada: boolean }) | null {
  const base = m.referencia
  const clave = `${t.id}.${m.id}`
  if (!base) return null
  if (clave in editadas) return { ...base, valor: editadas[clave], editada: true }
  return { ...base, editada: false }
}

export type EstadoRef = 'cumple' | 'limitado' | 'sin_referencia'

/** ¿Está el valor lejos de la referencia más allá del margen? */
export function estadoVsReferencia(valor: number, ref: Referencia | null, margen: number): EstadoRef {
  if (!ref) return 'sin_referencia'
  if (ref.mejor === 'mayor') return valor >= ref.valor - margen ? 'cumple' : 'limitado'
  return valor <= ref.valor + margen ? 'cumple' : 'limitado'
}
