// Petits composants partagés : carte à halo, chiffre animé, segmenté à pastille glissante, en-tête de figure.
import { useLayoutEffect, useRef, useState } from 'react'
import { useCompteur } from '../lib/anime'

export function Carte({ className = '', children, ...props }) {
  const ref = useRef(null)
  const bouger = (e) => {
    const r = ref.current.getBoundingClientRect()
    ref.current.style.setProperty('--mx', `${e.clientX - r.left}px`)
    ref.current.style.setProperty('--my', `${e.clientY - r.top}px`)
  }
  return (
    <div ref={ref} className={`carte halo ${className}`} onMouseMove={bouger} data-cascade {...props}>
      {children}
    </div>
  )
}

export function Fig({ n, titre, sous, droite }) {
  return (
    <div className="fig">
      <div>
        <h3>{titre}</h3>
        {sous && <p>{sous}</p>}
      </div>
      {droite || (n && <span className="n">FIG. {String(n).padStart(2, '0')}</span>)}
    </div>
  )
}

export function Chiffre({ valeur, format = (v) => Math.round(v).toLocaleString('fr-FR') }) {
  const ref = useCompteur(valeur, format)
  return <span ref={ref} className="num">{valeur == null ? '—' : format(0)}</span>
}

export function Segment({ options, valeur, onChange, etiquette }) {
  const ref = useRef(null)
  const [pos, setPos] = useState({ left: 4, width: 0 })
  useLayoutEffect(() => {
    const b = ref.current?.querySelector(`[data-v="${CSS.escape(String(valeur))}"]`)
    if (b) setPos({ left: b.offsetLeft, width: b.offsetWidth })
  }, [valeur, options.length])
  return (
    <div className="segment" ref={ref} role="group" aria-label={etiquette}>
      <span className="glisse" style={{ left: pos.left, width: pos.width }} />
      {options.map((o) => (
        <button key={o.v} type="button" data-v={o.v} aria-pressed={o.v === valeur} onClick={() => onChange(o.v)}>
          {o.icone}{o.l}
        </button>
      ))}
    </div>
  )
}

export function Etat({ children, chargeur }) {
  return <div className="etat"><div>{chargeur && <div className="chargeur" style={{ margin: '0 auto 14px' }} />}{children}</div></div>
}
