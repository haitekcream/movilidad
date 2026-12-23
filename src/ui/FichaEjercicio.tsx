import { useEffect, useState } from 'react'
import type { Ejercicio } from '../core/types'

/** La fuente puede ser una dirección web o un texto libre (p. ej. "Capturas de ..."). */
export function Fuente({ texto }: { texto: string }) {
  if (/^https?:\/\//i.test(texto)) {
    let nombre = texto
    try { nombre = new URL(texto).hostname } catch { /* se muestra tal cual */ }
    return <a href={texto} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--acc)' }}>{nombre}</a>
  }
  return <>{texto}</>
}

export function FichaEjercicio({ e }: { e: Ejercicio }) {
  const [foto, setFoto] = useState<string | null>(null)
  useEffect(() => {
    if (!e.foto) return setFoto(null)
    const u = URL.createObjectURL(e.foto)
    setFoto(u)
    return () => URL.revokeObjectURL(u)
  }, [e.foto])

  return (
    <div>
      <div className="row wrap" style={{ gap: 6, marginBottom: 8 }}>
        <span className="tag">{e.zona || 'Sin zona'}</span>
        <span className="tag">{e.lado === 'por_lados' ? 'por lados' : 'bilateral'}</span>
        {e.material && <span className="tag">{e.material}</span>}
      </div>
      {foto && <img src={foto} alt="" style={{ maxWidth: '100%', borderRadius: 12, marginBottom: 8 }} />}
      {e.instrucciones ? (
        e.instrucciones.split('\n').map((p, i) => <p key={i}>{p}</p>)
      ) : (
        <p className="sub">Este ejercicio aún no tiene instrucciones. Puedes escribirlas en la pestaña Ejercicios.</p>
      )}
      {e.provisional && (
        <p className="sub" style={{ marginTop: 8 }}>
          ⚠️ Ficha provisional: no he encontrado una descripción fiable con este nombre. Corrígela con lo que sabes de tu cuaderno.
        </p>
      )}
      <p className="sub" style={{ marginTop: 8 }}>Detente si notas dolor punzante. Es orientativo, no sustituye a un profesional.</p>
      {e.fuente && (
        <p className="sub">
          Fuente: <Fuente texto={e.fuente} />
        </p>
      )}
    </div>
  )
}
