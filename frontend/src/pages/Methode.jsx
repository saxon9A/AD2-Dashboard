// Sources et méthode : d'où vient chaque donnée, quand elle a été lue, ce qui est estimé.
import { Database, Euro, Gavel, MapPin, Users, CalendarClock } from 'lucide-react'
import { Carte } from '../composants/communs'
import { useCascade } from '../lib/anime'
import { useDonnees } from '../lib/donnees'
import { date } from '../lib/format'

export default function Methode() {
  const { donnees, cle } = useDonnees()
  const ref = useCascade([cle])
  const o = donnees.origine, im = donnees.immeuble, sf = donnees.sources_finances || {}
  const avecFin = donnees.entreprises.filter((e) => e.finances.length).length
  const multi = donnees.entreprises.filter((e) => e.finances.filter((x) => x.ca != null).length >= 2).length
  const blocs = [
    { i: Database, t: 'Périmètre', p: <>Sélection PRSimmo « {o.selection || im.selection_prsimmo} » ({o.liste?.length ?? donnees.entreprises.length} établissements), {o.type === 'base' ? <>lue directement dans la base PRSimmo le {date(donnees.genere_le?.slice(0, 10), true)}.</> : <>lue depuis l'instantané du {date(o.date_export, true)} (base injoignable).</>} Seuls les établissements à {im.rayon_m} m ou moins de l'immeuble sont retenus.{o.manquants?.length ? ` ${o.manquants.length} SIRET de la sélection sont absents de la base.` : ''}</> },
    { i: MapPin, t: 'Position et distance', p: <>Coordonnées de l'immeuble : Base Adresse Nationale ({im.lat.toFixed(5)}, {im.lon.toFixed(5)}). Coordonnées des établissements : base PRSimmo (géocodage Sirene). Distance à vol d'oiseau (formule de haversine).</> },
    { i: Users, t: 'Effectif', p: <>Tranche d'effectif salarié de l'établissement publiée par l'Insee (Sirene). Le « minimum de salariés » additionne la borne basse de chaque tranche ; les tranches non communiquées comptent pour zéro.</> },
    { i: Euro, t: 'Finances', p: <>Comptes sociaux uniquement (les comptes consolidés sont écartés). Par exercice, la source retenue est, dans l'ordre : bilans saisis de l'INPI (RNE){sf.inpi ? `, collectés le ${date(sf.inpi, true)}` : ''} ; ratios INPI-BCE (open data) ; API Recherche d'entreprises{sf.recherche_entreprises ? `, interrogée le ${date(sf.recherche_entreprises, true)}` : ''}. Des comptes déposés confidentiels n'affichent pas de chiffre. {avecFin} entreprise(s) sur {donnees.entreprises.length} ont au moins un exercice, dont {multi} avec un historique de plusieurs années.</> },
    { i: CalendarClock, t: 'Échéance de bail', p: <>Estimation : bail 3-6-9 supposé démarrer à la date d'installation (début d'activité de l'établissement, à défaut sa création, à défaut la création de l'entreprise). La prochaine échéance triennale postérieure au {date(donnees.jour, true)} est retenue, le congé tombant six mois avant.</> },
    { i: Gavel, t: 'Événements', p: <>Annonces BODACC enregistrées par PRSimmo et signaux presse validés des douze derniers mois. Une alerte signale une procédure collective ou une difficulté publiée.</> },
  ]
  return (
    <div ref={ref}>
      <div className="entete"><div>
        <p className="surtitre">TRAÇABILITÉ</p>
        <h1 className="titre">Sources et méthode</h1>
        <p className="chapo">Aucune donnée n'est saisie à la main : tout provient de la base PRSimmo et des registres publics. Les contacts, dirigeants et notes internes ne sont ni lus ni affichés.</p>
      </div></div>
      <div className="grille g-2">
        {blocs.map((b) => (
          <Carte key={b.t}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <span style={{ width: 34, height: 34, borderRadius: 10, background: 'var(--accent-doux)', color: 'var(--accent)', display: 'grid', placeItems: 'center', flex: 'none' }}><b.i size={17} /></span>
              <div><h3 style={{ margin: '4px 0 6px', fontFamily: 'var(--titre)', fontSize: 16 }}>{b.t}</h3><p style={{ margin: 0, color: 'var(--encre-2)', lineHeight: 1.6 }}>{b.p}</p></div>
            </div>
          </Carte>
        ))}
      </div>
    </div>
  )
}
