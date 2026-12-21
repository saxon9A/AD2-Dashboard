// Radar : chaque établissement placé selon son cap et sa distance réels depuis l'immeuble (nord en haut).
import { useState } from 'react'
import { COULEUR } from '../lib/constantes'
import { distance } from '../lib/format'

const cap = (a, b) => {
  const r = Math.PI / 180
  const y = Math.sin((b.lon - a.lon) * r) * Math.cos(b.lat * r)
  const x = Math.cos(a.lat * r) * Math.sin(b.lat * r) - Math.sin(a.lat * r) * Math.cos(b.lat * r) * Math.cos((b.lon - a.lon) * r)
  return Math.atan2(y, x)
}

export default function Radar({ immeuble, entreprises, rayon = 500, onOuvrir }) {
  const [survol, setSurvol] = useState(null)
  const T = 360, c = T / 2, R = c - 24
  const pts = entreprises.filter((e) => e.lat != null).map((e) => {
    const a = cap(immeuble, e), d = Math.min(e.distance_m, rayon) / rayon
    return { e, x: c + Math.sin(a) * d * R, y: c - Math.cos(a) * d * R }
  })
  const anneaux = [0.2, 0.4, 0.6, 0.8, 1]
  return (
    <div style={{ position: 'relative' }}>
      <svg viewBox={`0 0 ${T} ${T}`} width="100%" style={{ maxWidth: 420, display: 'block', margin: '0 auto' }} role="img"
        aria-label={`${pts.length} établissements placés selon leur direction et leur distance depuis l'immeuble`}>
        <defs>
          <radialGradient id="balayage" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#3ccf9a" stopOpacity=".10" /><stop offset="100%" stopColor="#3ccf9a" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="faisceau" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#3ccf9a" stopOpacity="0" /><stop offset="100%" stopColor="#3ccf9a" stopOpacity=".22" />
          </linearGradient>
        </defs>
        <circle cx={c} cy={c} r={R} fill="url(#balayage)" />
        {anneaux.map((k) => (
          <g key={k}>
            <circle cx={c} cy={c} r={R * k} fill="none" stroke="rgba(255,255,255,.08)" strokeDasharray={k === 1 ? '0' : '2 4'} />
            <text x={c + 4} y={c - R * k + 12} fill="#6f7882" fontSize="9.5">{Math.round(rayon * k)} m</text>
          </g>
        ))}
        <line x1={c} y1={c - R} x2={c} y2={c + R} stroke="rgba(255,255,255,.05)" />
        <line x1={c - R} y1={c} x2={c + R} y2={c} stroke="rgba(255,255,255,.05)" />
        {['N', 'E', 'S', 'O'].map((l, i) => (
          <text key={l} x={c + [0, R + 12, 0, -R - 12][i]} y={c + [-R - 8, 4, R + 15, 4][i]} fill="#a3acb5" fontSize="11" fontWeight="600" textAnchor="middle">{l}</text>
        ))}
        <g className="radar-faisceau" style={{ transformOrigin: `${c}px ${c}px` }}>
          <path d={`M${c},${c} L${c},${c - R} A${R},${R} 0 0 1 ${c + R * Math.sin(Math.PI / 5)},${c - R * Math.cos(Math.PI / 5)} Z`} fill="url(#faisceau)" />
        </g>
        {pts.map(({ e, x, y }) => (
          <circle key={e.siret} cx={x} cy={y} r={survol === e.siret ? 7 : 5} fill={COULEUR[e.famille]} stroke="#13161b" strokeWidth="2"
            style={{ cursor: 'pointer', transition: 'r .15s' }}
            onMouseEnter={() => setSurvol(e.siret)} onMouseLeave={() => setSurvol(null)} onClick={() => onOuvrir?.(e.siret)}>
            <title>{`${e.nom} · ${distance(e.distance_m)}`}</title>
          </circle>
        ))}
        <rect x={c - 9} y={c - 9} width="18" height="18" rx="5" fill="#d9c7a1" stroke="#0b0d10" strokeWidth="2.5" />
      </svg>
      {survol && (() => {
        const p = pts.find((x) => x.e.siret === survol)
        return p && (
          <div className="infobulle" style={{ position: 'absolute', left: `${(p.x / T) * 100}%`, top: `${(p.y / T) * 100}%`, transform: 'translate(-50%, calc(-100% - 12px))', pointerEvents: 'none', whiteSpace: 'nowrap' }}>
            <b>{p.e.nom}</b><span className="s">{p.e.famille} · {distance(p.e.distance_m)}</span>
          </div>
        )
      })()}
      <style>{`.radar-faisceau{animation:tourne 7s linear infinite}`}</style>
    </div>
  )
}
