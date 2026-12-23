import type { ReactNode } from 'react'

/** Dibujos esquemáticos propios (figuras de palitos). El móvil se marca en el color de acento. */
type P = [number, number]

function Seg({ a, b, dash }: { a: P; b: P; dash?: boolean }) {
  return <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} className={dash ? 'dib-guia' : 'dib-cuerpo'} />
}

function Movil({ a, b, t = 0.5 }: { a: P; b: P; t?: number }) {
  const cx = a[0] + (b[0] - a[0]) * t
  const cy = a[1] + (b[1] - a[1]) * t
  const ang = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI - 90
  return <rect x={cx - 5} y={cy - 11} width="10" height="22" rx="2" className="dib-movil" transform={`rotate(${ang} ${cx} ${cy})`} />
}

function Cabeza({ c }: { c: P }) {
  return <circle cx={c[0]} cy={c[1]} r="9" className="dib-cabeza" />
}

function Etiqueta({ x, y, t }: { x: number; y: number; t: string }) {
  return <text x={x} y={y} className="dib-txt">{t}</text>
}

const SUELO = (y: number, x0 = 6, x1 = 214) => <line x1={x0} y1={y} x2={x1} y2={y} className="dib-suelo" />

function figura(id: string): ReactNode {
  switch (id) {
    case 'tobillo': {
      const tobillo: P = [92, 108], rodilla: P = [52, 68], cadera: P = [78, 50], hombro: P = [76, 20]
      return (
        <>
          {SUELO(112)}
          <line x1="34" y1="10" x2="34" y2="112" className="dib-pared" />
          <Seg a={[70, 112]} b={[104, 112]} />
          <Seg a={tobillo} b={rodilla} /><Seg a={rodilla} b={cadera} /><Seg a={cadera} b={hombro} />
          <Seg a={tobillo} b={[92, 68]} dash />
          <Cabeza c={[78, 12]} />
          <Movil a={tobillo} b={rodilla} t={0.55} />
          <Seg a={[34, 122]} b={[70, 122]} />
          <Etiqueta x={40} y={134} t="cm" />
        </>
      )
    }
    case 'isquios': {
      const cadera: P = [70, 96], rodilla: P = [70, 46], tobillo: P = [108, 18]
      return (
        <>
          {SUELO(104)}
          <Seg a={[20, 100]} b={cadera} /><Cabeza c={[10, 98]} />
          <Seg a={cadera} b={rodilla} /><Seg a={rodilla} b={tobillo} />
          <Seg a={rodilla} b={[70, 6]} dash />
          <Movil a={rodilla} b={tobillo} />
          <Etiqueta x={118} y={60} t="< 20°" />
        </>
      )
    }
    case 'thomas': {
      const cadera: P = [110, 72], rodilla: P = [168, 76], tobillo: P = [172, 118]
      return (
        <>
          <rect x="22" y="76" width="110" height="8" rx="2" className="dib-pared" fill="none" />
          <Seg a={[24, 70]} b={cadera} /><Cabeza c={[14, 68]} />
          <Seg a={cadera} b={[98, 46]} /><Seg a={[98, 46]} b={[72, 52]} />
          <Seg a={cadera} b={rodilla} /><Seg a={rodilla} b={tobillo} />
          <Seg a={cadera} b={[200, 72]} dash />
          <Movil a={cadera} b={rodilla} t={0.7} />
          <Etiqueta x={140} y={58} t="paralelo" />
        </>
      )
    }
    case 'rot_cadera': {
      const cadera: P = [60, 64], rodilla: P = [110, 64], tobillo: P = [110, 112], giro: P = [146, 104]
      return (
        <>
          {SUELO(120)}
          <rect x="40" y="68" width="76" height="8" rx="2" className="dib-pared" fill="none" />
          <Seg a={[58, 62]} b={[58, 20]} /><Cabeza c={[58, 10]} />
          <Seg a={cadera} b={rodilla} /><Seg a={rodilla} b={tobillo} />
          <Seg a={rodilla} b={[110, 118]} dash />
          <Seg a={rodilla} b={giro} dash />
          <Movil a={rodilla} b={tobillo} t={0.75} />
          <Etiqueta x={150} y={96} t="rotación" />
        </>
      )
    }
    case 'flex_hombro': {
      const hombro: P = [150, 102]
      return (
        <>
          {SUELO(108)}
          <Seg a={[50, 102]} b={hombro} /><Cabeza c={[170, 100]} />
          <Seg a={hombro} b={[104, 102]} dash />
          <Seg a={hombro} b={[196, 102]} />
          <Seg a={hombro} b={[150, 52]} dash />
          <Movil a={hombro} b={[196, 102]} t={0.55} />
          <Etiqueta x={60} y={90} t="lumbares pegadas" />
          <Etiqueta x={150} y={40} t="180°" />
        </>
      )
    }
    case 'rot_hombro': {
      const hombro: P = [58, 100], codo: P = [118, 100], mano: P = [118, 48]
      return (
        <>
          {SUELO(106)}
          <Seg a={[24, 100]} b={hombro} /><Seg a={hombro} b={codo} /><Seg a={codo} b={mano} />
          <Seg a={codo} b={[118, 30]} dash />
          <Seg a={codo} b={[160, 66]} dash /><Seg a={codo} b={[76, 66]} dash />
          <Movil a={codo} b={mano} />
          <Etiqueta x={132} y={52} t="ext." />
          <Etiqueta x={58} y={56} t="int." />
        </>
      )
    }
    case 'muneca': {
      const muneca: P = [64, 90], codo: P = [96, 40], hombro: P = [130, 18]
      return (
        <>
          <rect x="24" y="92" width="86" height="24" rx="2" className="dib-pared" fill="none" />
          <Seg a={muneca} b={codo} /><Seg a={codo} b={hombro} />
          <Seg a={muneca} b={[64, 20]} dash />
          <Seg a={[48, 90]} b={[80, 90]} />
          <Movil a={muneca} b={codo} />
          <Etiqueta x={118} y={78} t="más allá de la vertical" />
        </>
      )
    }
    case 'toracica': {
      const cadera: P = [150, 64], hombro: P = [78, 78]
      return (
        <>
          {SUELO(104)}
          <Seg a={[150, 104]} b={cadera} dash />
          <Seg a={[60, 100]} b={[90, 100]} />
          <Seg a={hombro} b={cadera} /><Cabeza c={[60, 82]} />
          <Seg a={cadera} b={[150, 100]} />
          <Seg a={hombro} b={[90, 100]} />
          <Seg a={hombro} b={[84, 36]} />
          <rect x="68" y="70" width="14" height="8" rx="2" className="dib-movil" />
          <Etiqueta x={96} y={34} t="giro" />
        </>
      )
    }
    case 'ohs':
    default:
      return (
        <>
          {SUELO(124)}
          <line x1="40" y1="14" x2="180" y2="14" className="dib-barra" />
          <Cabeza c={[110, 36]} />
          <Seg a={[110, 46]} b={[110, 88]} />
          <Seg a={[110, 48]} b={[66, 14]} /><Seg a={[110, 48]} b={[154, 14]} />
          <Seg a={[110, 88]} b={[78, 100]} /><Seg a={[110, 88]} b={[142, 100]} />
          <Seg a={[78, 100]} b={[78, 124]} /><Seg a={[142, 100]} b={[142, 124]} />
        </>
      )
  }
}

export function DibujoTest({ id }: { id: string }) {
  return (
    <svg viewBox="0 0 220 140" className="dibujo" role="img" aria-label="Dibujo esquemático de la posición del test">
      {figura(id)}
    </svg>
  )
}
