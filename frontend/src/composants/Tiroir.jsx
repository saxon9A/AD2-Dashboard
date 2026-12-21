// Fiche détaillée d'un établissement, en tiroir latéral : Identité, Finances, Événements.
import { Building2, Calendar, Clock, Euro, Gavel, Landmark, MapPin, Newspaper, Ruler, Users, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { COULEUR } from '../lib/constantes'
import { date, distance, euros, nb, pct } from '../lib/format'
import { useDonnees } from '../lib/donnees'
import { HistoriqueFinances } from './graphiques'

export default function Tiroir() {
  const { donnees, fiche, ouvrirFiche } = useDonnees()
  const [onglet, setOnglet] = useState('identite')
  const e = donnees?.entreprises.find((x) => x.siret === fiche)
  useEffect(() => { setOnglet('identite') }, [fiche])
  useEffect(() => {
    const k = (ev) => ev.key === 'Escape' && ouvrirFiche(null)
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [ouvrirFiche])
  if (!e) return null
  const ca = e.ca_dernier, res = e.resultat_dernier

  return (
    <>
      <div className="voile" onClick={() => ouvrirFiche(null)} />
      <aside className="tiroir" role="dialog" aria-modal="true" aria-label={`Fiche ${e.nom}`}>
        <header>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <span className="etiquette"><span className="d" style={{ background: COULEUR[e.famille] }} />{e.famille}</span>
              {e.siege && <span className="etiquette">Siège social</span>}
              {e.alerte && <span className="etiquette alerte">Alerte BODACC</span>}
              {(e.date_fermeture || (e.statut_sirene && !['A', 'actif'].includes(e.statut_sirene))) && <span className="etiquette alerte">Établissement fermé</span>}
            </div>
            <button className="bouton fantome" style={{ width: 38, padding: 0, justifyContent: 'center' }} onClick={() => ouvrirFiche(null)} aria-label="Fermer la fiche"><X size={18} /></button>
          </div>
          <h2>{e.nom}</h2>
          <div style={{ color: 'var(--encre-2)' }}>{e.activite || e.secteur}{e.naf ? ` · NAF ${e.naf}` : ''}</div>
          <div className="onglets" role="tablist">
            {[['identite', 'Identité', Building2], ['finances', 'Finances', Euro], ['evenements', 'Événements', Newspaper]].map(([k, l, I]) => (
              <button key={k} role="tab" aria-selected={onglet === k} onClick={() => setOnglet(k)}><I size={15} />{l}</button>
            ))}
          </div>
        </header>
        <div className="corps">
          {onglet === 'identite' && (
            <>
              <dl className="def">
                <div className="large"><dt><MapPin size={13} />Adresse</dt><dd>{e.adresse}{e.arrondissement ? <small> · Paris {e.arrondissement}e</small> : null}</dd></div>
                <div><dt><Ruler size={13} />Distance de l'immeuble</dt><dd className="num">{distance(e.distance_m)}</dd></div>
                <div><dt><Users size={13} />Effectif de l'établissement</dt><dd>{e.tranche_site?.libelle || 'Non communiqué'}</dd></div>
                <div><dt><Users size={13} />Effectif de l'entreprise</dt><dd>{e.tranche_entreprise?.libelle || '—'}{e.tranche_entreprise_annee ? <small> · {e.tranche_entreprise_annee}</small> : null}</dd></div>
                <div><dt><Landmark size={13} />Catégorie</dt><dd>{e.categorie || '—'}</dd></div>
                <div><dt>Forme juridique</dt><dd>{e.forme_juridique || '—'}</dd></div>
                <div><dt>Établissements ouverts</dt><dd className="num">{nb(e.nb_etablissements)}</dd></div>
                <div><dt><Calendar size={13} />Entreprise créée le</dt><dd className="num">{date(e.date_creation_entreprise, true)}</dd></div>
                <div><dt><Calendar size={13} />Installé à cette adresse</dt><dd className="num">{date(e.date_installation, true)}{e.anciennete_ans != null && <small> · {Math.floor(e.anciennete_ans)} ans</small>}</dd></div>
                <div className="large"><dt><Clock size={13} />Prochaine échéance triennale (estimation)</dt>
                  <dd className="num">{e.echeance ? <>{date(e.echeance, true)} <small>· congé à donner avant le {date(e.conge, true)}{e.mois_echeance != null ? ` · dans ${e.mois_echeance} mois` : ''}</small></> : '—'}</dd></div>
                <div><dt>SIRET</dt><dd className="num">{e.siret}</dd></div>
                <div><dt>Capital social</dt><dd className="num">{e.capital_social != null ? euros(e.capital_social, false) : '—'}</dd></div>
              </dl>
              <p className="note">Échéance estimée en supposant un bail 3-6-9 démarrant à la date d'installation ({e.installation_source || 'source non précisée'}). Ce n'est pas la date réelle du bail.</p>
            </>
          )}

          {onglet === 'finances' && (
            <>
              <dl className="def">
                <div><dt>Chiffre d'affaires {ca ? ca.annee : ''}</dt><dd className="num">{ca ? euros(ca.ca, false) : '—'}{e.variation_ca_pct != null && <small style={{ color: e.variation_ca_pct >= 0 ? '#3ccf9a' : '#ef7a7b' }}> {pct(e.variation_ca_pct)} sur un an</small>}</dd></div>
                <div><dt>Résultat net {res ? res.annee : ''}</dt><dd className="num" style={{ color: res && res.resultat < 0 ? '#ef7a7b' : undefined }}>{res ? euros(res.resultat, false) : '—'}</dd></div>
              </dl>
              <h4 style={{ margin: '18px 0 4px', fontSize: 13 }}>Chiffre d'affaires par exercice</h4>
              <HistoriqueFinances exercices={e.finances} mesure="ca" />
              <h4 style={{ margin: '18px 0 4px', fontSize: 13 }}>Résultat net par exercice</h4>
              <HistoriqueFinances exercices={e.finances} mesure="resultat" />
              {e.finances.length > 0 && (
                <table className="tableau" style={{ minWidth: 0, marginTop: 14 }}>
                  <thead><tr><th style={{ padding: '8px 10px' }}>Exercice</th><th style={{ padding: '8px 10px' }} className="droite">CA</th><th style={{ padding: '8px 10px' }} className="droite">Résultat</th><th style={{ padding: '8px 10px' }}>Source</th></tr></thead>
                  <tbody>
                    {[...e.finances].reverse().map((x) => (
                      <tr key={x.annee} style={{ cursor: 'default' }}>
                        <td className="num">{x.annee}{x.duree_mois && x.duree_mois !== 12 ? <small style={{ color: 'var(--encre-3)' }}> ({x.duree_mois} mois)</small> : null}</td>
                        <td className="droite num">{x.ca != null ? euros(x.ca) : x.confidentiel ? 'confidentiel' : '—'}</td>
                        <td className="droite num" style={{ color: x.resultat < 0 ? '#ef7a7b' : undefined }}>{x.resultat != null ? euros(x.resultat) : '—'}</td>
                        <td style={{ color: 'var(--encre-3)', fontSize: 12 }}>{x.source}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <p className="note">Comptes sociaux (hors comptes consolidés). Sources par ordre de priorité : bilans INPI (RNE), ratios INPI-BCE, API Recherche d'entreprises.</p>
            </>
          )}

          {onglet === 'evenements' && (
            <>
              <h4 style={{ margin: '18px 0 0', fontSize: 13, display: 'flex', gap: 8, alignItems: 'center' }}><Gavel size={15} />Annonces BODACC</h4>
              {e.bodacc.length ? (
                <ul className="evts">{e.bodacc.map((b, i) => <li key={i}><span>{date(b.date)}</span><span>{b.libelle}</span></li>)}</ul>
              ) : <p className="vide">Aucune annonce BODACC enregistrée.</p>}
              <h4 style={{ margin: '22px 0 0', fontSize: 13, display: 'flex', gap: 8, alignItems: 'center' }}><Newspaper size={15} />Signaux presse validés (12 derniers mois)</h4>
              {e.presse?.length ? (
                <ul className="evts">{e.presse.map((p, i) => <li key={i}><span>{date(p.date)}</span><span>{p.categorie}</span></li>)}</ul>
              ) : <p className="vide">Aucun signal presse validé.</p>}
              <p className="note">Dernières mises à jour : BODACC {date(e.maj?.bodacc)} · fiche entreprise {date(e.maj?.entreprise)}.</p>
            </>
          )}
        </div>
      </aside>
    </>
  )
}
