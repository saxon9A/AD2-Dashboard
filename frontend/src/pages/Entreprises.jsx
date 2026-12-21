// Liste filtrable et triable de tous les établissements du périmètre, export CSV de la vue.
import { ChevronDown, ChevronUp, ChevronsUpDown, Download } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Carte } from '../composants/communs'
import Filtres from '../composants/Filtres'
import { Tendance } from '../composants/graphiques'
import { useCascade } from '../lib/anime'
import { COULEUR } from '../lib/constantes'
import { useDonnees } from '../lib/donnees'
import { date, distance, euros, pct } from '../lib/format'

const COLONNES = [
  { k: 'nom', l: 'Entreprise', v: (e) => e.nom.toLowerCase() },
  { k: 'famille', l: 'Famille', v: (e) => e.famille },
  { k: 'distance', l: 'Distance', v: (e) => e.distance_m, droite: true },
  { k: 'effectif', l: 'Effectif du site', v: (e) => e.tranche_site?.min ?? -1 },
  { k: 'installation', l: 'Installé', v: (e) => e.date_installation || '' },
  { k: 'echeance', l: 'Échéance estimée', v: (e) => e.echeance || '9999' },
  { k: 'ca', l: 'CA', v: (e) => e.ca_dernier?.ca ?? -Infinity, droite: true },
  { k: 'tendance', l: 'Évolution du CA', v: (e) => e.variation_ca_pct ?? -Infinity },
  { k: 'resultat', l: 'Résultat', v: (e) => e.resultat_dernier?.resultat ?? -Infinity, droite: true },
]

export default function Entreprises() {
  const { vue, donnees, fiche, ouvrirFiche, cle } = useDonnees()
  const ref = useCascade([cle])
  const [tri, setTri] = useState({ k: 'distance', sens: 1 })
  const lignes = useMemo(() => {
    const c = COLONNES.find((x) => x.k === tri.k)
    return [...vue].sort((a, b) => { const x = c.v(a), y = c.v(b); return (x < y ? -1 : x > y ? 1 : 0) * tri.sens })
  }, [vue, tri])
  const trier = (k) => setTri((t) => ({ k, sens: t.k === k ? -t.sens : k === 'nom' || k === 'distance' || k === 'echeance' ? 1 : -1 }))

  const exporter = () => {
    const ent = ['Entreprise', 'SIRET', 'Famille', 'Activité', 'NAF', 'Adresse', 'Distance (m)', 'Effectif du site', 'Siège', 'Installation', 'Échéance estimée', 'CA', 'Exercice CA', 'Résultat', 'Alerte BODACC']
    const val = lignes.map((e) => [e.nom, e.siret, e.famille, e.activite, e.naf, e.adresse, e.distance_m, e.tranche_site?.libelle || '', e.siege ? 'oui' : 'non',
      e.date_installation || '', e.echeance || '', e.ca_dernier?.ca ?? '', e.ca_dernier?.annee ?? '', e.resultat_dernier?.resultat ?? '', e.alerte ? 'oui' : 'non'])
    const csv = [ent, ...val].map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(';')).join('\r\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }))
    a.download = `entreprises-${cle}-${donnees.jour}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }
  const max = donnees.immeuble.rayon_m

  return (
    <div ref={ref}>
      <div className="entete">
        <div>
          <p className="surtitre">{lignes.length} SUR {donnees.entreprises.length} ÉTABLISSEMENTS</p>
          <h1 className="titre">Entreprises du périmètre</h1>
          <p className="chapo">Cliquez sur une ligne pour ouvrir la fiche : identité, historique financier et annonces.</p>
        </div>
        <button className="bouton" onClick={exporter}><Download size={16} />Exporter la vue (CSV)</button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(260px, 300px) minmax(0, 1fr)', gap: 16, alignItems: 'start' }} className="grille-liste">
        <Carte style={{ position: 'sticky', top: 80 }}><Filtres /></Carte>
        <div className="tableau-zone" data-cascade>
          <table className="tableau">
            <thead>
              <tr>{COLONNES.map((c) => (
                <th key={c.k} aria-sort={tri.k === c.k ? (tri.sens > 0 ? 'ascending' : 'descending') : 'none'} className={c.droite ? 'droite' : ''}>
                  <button onClick={() => trier(c.k)} style={c.droite ? { justifyContent: 'flex-end' } : undefined}>{c.l}
                    {tri.k === c.k ? (tri.sens > 0 ? <ChevronUp size={14} /> : <ChevronDown size={14} />) : <ChevronsUpDown size={13} style={{ opacity: 0.4 }} />}
                  </button>
                </th>))}
              </tr>
            </thead>
            <tbody>
              {lignes.map((e) => (
                <tr key={e.siret} className={fiche === e.siret ? 'sel' : ''} onClick={() => ouvrirFiche(e.siret)} tabIndex={0} onKeyDown={(k) => k.key === 'Enter' && ouvrirFiche(e.siret)}>
                  <td><div className="nom" title={e.nom}>{e.nom}{e.alerte && <span className="etiquette alerte" style={{ marginLeft: 8 }}>BODACC</span>}</div><div className="sous" title={e.activite}>{e.activite || e.secteur}</div></td>
                  <td><span className="etiquette"><span className="d" style={{ background: COULEUR[e.famille] }} />{e.famille}</span></td>
                  <td className="droite"><div className="barre-dist" style={{ justifyContent: 'flex-end' }}><span className="num">{distance(e.distance_m)}</span><i style={{ width: Math.max(3, (e.distance_m / max) * 60) }} /></div></td>
                  <td style={{ whiteSpace: 'nowrap' }}>{e.tranche_site?.libelle?.replace(/ salariés?$/, '') || <span style={{ color: 'var(--encre-3)' }}>n.c.</span>}{e.siege && <div className="sous">siège social</div>}</td>
                  <td className="num">{e.date_installation ? e.date_installation.slice(0, 4) : '—'}</td>
                  <td className="num">{e.echeance ? date(e.echeance) : '—'}{e.mois_echeance != null && <div className="sous">dans {e.mois_echeance} mois</div>}</td>
                  <td className="droite num">{e.ca_dernier ? euros(e.ca_dernier.ca) : '—'}{e.ca_dernier && <div className="sous">{e.ca_dernier.annee}</div>}</td>
                  <td><span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}><Tendance exercices={e.finances} />{e.variation_ca_pct != null && <span className="num" style={{ fontSize: 12, color: e.variation_ca_pct >= 0 ? '#3ccf9a' : '#ef7a7b' }}>{pct(e.variation_ca_pct)}</span>}</span></td>
                  <td className="droite num" style={{ color: e.resultat_dernier?.resultat < 0 ? '#ef7a7b' : undefined }}>{e.resultat_dernier ? euros(e.resultat_dernier.resultat) : '—'}</td>
                </tr>
              ))}
              {!lignes.length && <tr><td colSpan={COLONNES.length} className="vide" style={{ textAlign: 'center' }}>Aucun établissement ne correspond aux filtres.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
      <style>{`@media (max-width: 900px) { .grille-liste { grid-template-columns: 1fr !important; } .grille-liste > .carte { position: static !important; } }`}</style>
    </div>
  )
}
