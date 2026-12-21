// Palette de commande (Ctrl+K) : aller à une page, changer d'immeuble, ouvrir la fiche d'un établissement.
import { ArrowUpRight, Building, Building2, CalendarClock, BookOpen, LayoutGrid, Map as IconeCarte, Search, Table2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { COULEUR } from '../lib/constantes'
import { distance } from '../lib/format'
import { useDonnees } from '../lib/donnees'

export const PAGES = [
  { chemin: '/', titre: 'Synthèse', icone: LayoutGrid },
  { chemin: '/carte', titre: 'Carte interactive', icone: IconeCarte },
  { chemin: '/entreprises', titre: 'Entreprises', icone: Table2 },
  { chemin: '/baux', titre: 'Échéances de bail', icone: CalendarClock },
  { chemin: '/methode', titre: 'Sources et méthode', icone: BookOpen },
]

export default function Palette() {
  const { palette, setPalette, donnees, immeubles, setCle, ouvrirFiche } = useDonnees()
  const [q, setQ] = useState('')
  const [i, setI] = useState(0)
  const nav = useNavigate()
  const champ = useRef(null)

  useEffect(() => {
    const k = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((p) => !p) }
      if (e.key === 'Escape') setPalette(false)
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [setPalette])
  useEffect(() => { if (palette) { setQ(''); setI(0); setTimeout(() => champ.current?.focus(), 10) } }, [palette])

  const items = useMemo(() => {
    const t = q.trim().toLowerCase()
    const ok = (s) => !t || s.toLowerCase().includes(t)
    const l = []
    for (const p of PAGES) if (ok(p.titre)) l.push({ id: 'p' + p.chemin, icone: <p.icone size={17} />, t: p.titre, s: 'Page', faire: () => nav(p.chemin) })
    for (const im of immeubles) if (ok(im.libelle + ' ' + im.adresse_complete)) l.push({ id: 'i' + im.cle, icone: <Building size={17} />, t: im.adresse_complete, s: 'Changer d\'immeuble', faire: () => setCle(im.cle) })
    for (const e of donnees?.entreprises || []) {
      if (ok(`${e.nom} ${e.activite} ${e.naf}`)) l.push({
        id: e.siret, icone: <span style={{ width: 10, height: 10, borderRadius: '50%', background: COULEUR[e.famille], display: 'inline-block', margin: '0 3px' }} />,
        t: e.nom, s: e.activite || e.secteur, fin: distance(e.distance_m), faire: () => ouvrirFiche(e.siret),
      })
    }
    return l.slice(0, 40)
  }, [q, donnees, immeubles]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!palette) return null
  const valider = (it) => { it?.faire(); setPalette(false) }
  const touche = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setI((x) => Math.min(x + 1, items.length - 1)) }
    if (e.key === 'ArrowUp') { e.preventDefault(); setI((x) => Math.max(x - 1, 0)) }
    if (e.key === 'Enter') valider(items[i])
  }
  return (
    <>
      <div className="voile" style={{ zIndex: 2000 }} onClick={() => setPalette(false)} />
      <div className="palette" role="dialog" aria-label="Recherche rapide">
        <div className="champ"><Search size={18} />
          <input ref={champ} value={q} onChange={(e) => { setQ(e.target.value); setI(0) }} onKeyDown={touche}
            placeholder="Rechercher une entreprise, une page, un immeuble" aria-label="Recherche rapide" />
          <span className="touche">Échap</span>
        </div>
        <ul>
          {items.map((it, k) => (
            <li key={it.id}>
              <button data-actif={k === i} onMouseEnter={() => setI(k)} onClick={() => valider(it)}>
                <span style={{ color: 'var(--encre-2)', display: 'grid', placeItems: 'center', width: 20 }}>{it.icone}</span>
                <span style={{ minWidth: 0 }}><span className="t">{it.t}</span><br /><span className="s">{it.s}</span></span>
                <span className="fin">{it.fin || <ArrowUpRight size={15} />}</span>
              </button>
            </li>
          ))}
          {!items.length && <li className="vide" style={{ padding: 16 }}>Aucun résultat pour « {q} ».</li>}
        </ul>
      </div>
    </>
  )
}

export const IconeImmeuble = Building2
