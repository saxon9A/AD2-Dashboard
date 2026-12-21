// Échéances triennales estimées : frise par semestre, chaque établissement est cliquable.
import { CalendarClock, Info } from 'lucide-react'
import { Carte, Fig } from '../composants/communs'
import { Echeancier } from '../composants/graphiques'
import { useCascade } from '../lib/anime'
import { COULEUR } from '../lib/constantes'
import { useDonnees } from '../lib/donnees'
import { date, distance } from '../lib/format'

export default function Baux() {
  const { vue, donnees, ouvrirFiche, cle } = useDonnees()
  const ref = useCascade([cle])
  const avec = vue.filter((e) => e.echeance).sort((a, b) => a.echeance.localeCompare(b.echeance))
  const groupes = []
  for (const e of avec) {
    const [y, m] = e.echeance.split('-').map(Number)
    const k = `${m <= 6 ? '1er' : '2e'} semestre ${y}`
    let g = groupes.find((x) => x.k === k)
    if (!g) groupes.push((g = { k, l: [] }))
    g.l.push(e)
  }
  const sans = vue.length - avec.length

  return (
    <div ref={ref}>
      <div className="entete">
        <div>
          <p className="surtitre"><CalendarClock size={14} />ESTIMATION</p>
          <h1 className="titre">Échéances de bail</h1>
          <p className="chapo">Prochaine échéance triennale de chaque établissement, en supposant un bail commercial 3-6-9 démarrant à la date d'installation à l'adresse. Le congé doit être donné six mois avant.</p>
        </div>
      </div>
      <Carte style={{ marginBottom: 16 }}>
        <Fig n={1} titre="Échéances par semestre" sous={`${avec.length} établissement(s) avec une date d'installation connue`} />
        <Echeancier entreprises={vue} jour={donnees.jour} nb={7} />
      </Carte>
      <div className="grille g-2">
        {groupes.map((g) => (
          <Carte key={g.k}>
            <Fig titre={g.k} droite={<span className="badge num">{g.l.length}</span>} />
            <div className="proches">
              {g.l.map((e) => (
                <button key={e.siret} className="proche" onClick={() => ouvrirFiche(e.siret)}>
                  <span className="d" style={{ background: COULEUR[e.famille] }} />
                  <span style={{ minWidth: 0 }}><span className="t" style={{ display: 'block' }}>{e.nom}</span>
                    <span className="s">installé en {e.date_installation?.slice(0, 4)} · {e.tranche_site?.libelle || 'effectif n.c.'} · {distance(e.distance_m)}</span></span>
                  <span className="m num">{date(e.echeance)}<br /><span className="s">congé avant {date(e.conge)}</span></span>
                </button>
              ))}
            </div>
          </Carte>
        ))}
      </div>
      <p className="note" style={{ marginTop: 16 }}><Info size={12} style={{ verticalAlign: -2 }} /> Ces dates ne sont pas celles des baux réels, qui ne sont pas publics. {sans > 0 && `${sans} établissement(s) sans date d'installation ne figurent pas ici.`}</p>
    </div>
  )
}
