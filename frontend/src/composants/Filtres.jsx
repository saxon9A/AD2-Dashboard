// Filtres partagés par toutes les pages : recherche, rayon, familles, tranches d'effectif, activité (libellé NAF), bail, sièges, alertes.
import { Search, RotateCcw } from 'lucide-react'
import { useMemo, useState } from 'react'
import { FAMILLES, GROUPES_EFFECTIF, groupeEffectif } from '../lib/constantes'
import { filtrer, nbFiltres, useDonnees } from '../lib/donnees'
import { Segment } from './communs'

export default function Filtres({ compact = false }) {
  const { donnees, filtres: f, setFiltres, rayonMax, raz } = useDonnees()
  const [qNaf, setQNaf] = useState('')
  const tous = donnees?.entreprises || []
  const maj = (k, v) => setFiltres((x) => ({ ...x, [k]: v }))
  const bascule = (k, v) => setFiltres((x) => ({ ...x, [k]: x[k].includes(v) ? x[k].filter((y) => y !== v) : [...x[k], v] }))
  const rayon = f.rayon ?? rayonMax

  // Comptes « à facettes » : chaque groupe compte ce qui resterait en changeant seulement ce critère
  const sans = (k) => filtrer(tous, { ...f, [k]: [] }, rayonMax)
  const cFam = useMemo(() => compter(sans('familles'), (e) => e.famille), [tous, f]) // eslint-disable-line
  const cEff = useMemo(() => compter(sans('effectifs'), (e) => groupeEffectif(e.tranche_site)), [tous, f]) // eslint-disable-line
  const cNaf = useMemo(() => compter(sans('naf'), (e) => e.activite || e.naf), [tous, f]) // eslint-disable-line
  const nafs = Object.entries(cNaf).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .filter(([n]) => n.toLowerCase().includes(qNaf.trim().toLowerCase()))
  const actifs = nbFiltres(f)

  return (
    <div>
      <div className="bloc-filtre">
        <div className="champ">
          <Search size={16} />
          <input value={f.q} onChange={(e) => maj('q', e.target.value)} placeholder="Nom, activité, adresse" aria-label="Rechercher une entreprise" />
        </div>
      </div>

      <div className="bloc-filtre">
        <h4>RAYON AUTOUR DE L'IMMEUBLE <b className="num">{rayon} m</b></h4>
        <input className="curseur" type="range" min={100} max={rayonMax} step={25} value={rayon} aria-label="Rayon en mètres"
          style={{ '--p': `${((rayon - 100) / (rayonMax - 100)) * 100}%` }}
          onChange={(e) => maj('rayon', Number(e.target.value) >= rayonMax ? null : Number(e.target.value))} />
        <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--encre-3)', fontSize: 11.5 }}><span>100 m</span><span>{rayonMax} m</span></div>
      </div>

      <div className="bloc-filtre">
        <h4>FAMILLE DE SECTEURS</h4>
        <div className="puces">
          {FAMILLES.filter((x) => cFam[x.nom] || f.familles.includes(x.nom)).map((x) => (
            <button key={x.nom} type="button" className="puce" aria-pressed={f.familles.includes(x.nom)} onClick={() => bascule('familles', x.nom)}>
              <span className="d" style={{ background: x.couleur }} />{x.nom}<span className="c num">{cFam[x.nom] || 0}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="bloc-filtre">
        <h4>EFFECTIF DE L'ÉTABLISSEMENT</h4>
        <div className="puces">
          {GROUPES_EFFECTIF.filter((g) => cEff[g.cle] || f.effectifs.includes(g.cle)).map((g) => (
            <button key={g.cle} type="button" className="puce" aria-pressed={f.effectifs.includes(g.cle)} onClick={() => bascule('effectifs', g.cle)}>
              {g.libelle}<span className="c num">{cEff[g.cle] || 0}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="bloc-filtre">
        <h4>ACTIVITÉ (LIBELLÉ NAF) {f.naf.length > 0 && <button className="bouton fantome" style={{ height: 24, padding: '0 6px', fontSize: 12 }} onClick={() => maj('naf', [])}>Tout</button>}</h4>
        <div className="champ" style={{ height: 34 }}>
          <Search size={15} />
          <input value={qNaf} onChange={(e) => setQNaf(e.target.value)} placeholder="Filtrer les activités" aria-label="Filtrer les activités" />
        </div>
        <div className="liste-naf" style={{ maxHeight: compact ? 180 : 240 }}>
          {nafs.map(([n, c]) => (
            <button key={n} type="button" className="option-naf" aria-pressed={f.naf.includes(n)} onClick={() => bascule('naf', n)}>
              <span className="case">{f.naf.includes(n) && <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4"><path d="m5 12 5 5 9-10" /></svg>}</span>
              <span>{n}</span><span className="c num">{c}</span>
            </button>
          ))}
          {!nafs.length && <span className="note">Aucune activité.</span>}
        </div>
      </div>

      <div className="bloc-filtre">
        <h4>ÉCHÉANCE DE BAIL ESTIMÉE</h4>
        <Segment etiquette="Échéance de bail" valeur={f.bail} onChange={(v) => maj('bail', v)}
          options={[{ v: 0, l: 'Toutes' }, { v: 12, l: '≤ 12 mois' }, { v: 24, l: '≤ 24 mois' }]} />
      </div>

      <div className="bloc-filtre">
        <label className="interrupteur">Sièges sociaux uniquement<input type="checkbox" checked={f.sieges} onChange={(e) => maj('sieges', e.target.checked)} /></label>
        <label className="interrupteur">Masquer les alertes BODACC<input type="checkbox" checked={f.sansAlerte} onChange={(e) => maj('sansAlerte', e.target.checked)} /></label>
      </div>

      {actifs > 0 && (
        <div className="bloc-filtre">
          <button className="bouton" style={{ width: '100%', justifyContent: 'center' }} onClick={raz}><RotateCcw size={15} />Réinitialiser les {actifs} filtre{actifs > 1 ? 's' : ''}</button>
        </div>
      )}
    </div>
  )
}

function compter(liste, cle) {
  const c = {}
  for (const e of liste) { const k = cle(e); c[k] = (c[k] || 0) + 1 }
  return c
}
