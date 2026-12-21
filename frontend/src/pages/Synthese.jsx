// Synthèse : ce qu'un propriétaire doit voir d'abord. Le périmètre complet (rayon de l'immeuble), sans les filtres.
import { ArrowUpRight, Landmark, MapPin } from 'lucide-react'
import { Link } from 'react-router-dom'
import CarteLeaflet from '../composants/CarteLeaflet'
import { Carte, Chiffre, Fig } from '../composants/communs'
import { Couronnes, Echeancier, Familles, TopCA, Tranches } from '../composants/graphiques'
import Radar from '../composants/Radar'
import { useCascade } from '../lib/anime'
import { COULEUR } from '../lib/constantes'
import { useDonnees } from '../lib/donnees'
import { distance } from '../lib/format'

export default function Synthese() {
  const { donnees, cle, ouvrirFiche } = useDonnees()
  const ref = useCascade([cle])
  const im = donnees.immeuble
  const tous = donnees.entreprises
  const familles = [...new Set(tous.map((e) => e.famille))]
  const proches = [...tous].sort((a, b) => a.distance_m - b.distance_m).slice(0, 7)

  return (
    <div ref={ref}>
      <div className="entete" style={{ marginBottom: 22 }}>
        <div>
          <p className="surtitre"><MapPin size={14} className="pierre" />{im.adresse_complete.toUpperCase()}</p>
          <h1 className="titre"><Chiffre valeur={tous.length} /> entreprises installées<br /><em>à moins de {im.rayon_m} m de l'immeuble</em></h1>
          <p className="chapo">Établissements actifs repérés par PRSimmo dans un rayon de {im.rayon_m} m, répartis en {familles.length} familles de secteurs. Toutes les données viennent de la base PRSimmo et des registres publics (Sirene, BODACC, INPI).</p>
        </div>
        <Link to="/carte" className="bouton plein"><MapPin size={16} />Ouvrir la carte</Link>
      </div>

      <div className="grille g-hero" style={{ marginBottom: 16 }}>
        <Carte style={{ padding: 0, minHeight: 440 }}>
          <div className="apercu-carte" style={{ border: 0, borderRadius: 0, height: '100%' }}>
            <CarteLeaflet immeuble={{ ...im, cle }} entreprises={tous} rayon={im.rayon_m} onOuvrir={ouvrirFiche} compact />
          </div>
        </Carte>
        <Carte>
          <Fig n={1} titre="Autour de l'immeuble" sous="Chaque point à sa direction et sa distance réelles, nord en haut" />
          <Radar immeuble={im} entreprises={tous} rayon={im.rayon_m} onOuvrir={ouvrirFiche} />
          <div className="puces" style={{ justifyContent: 'center', marginTop: 8 }}>
            {familles.map((f) => <span key={f} className="etiquette"><span className="d" style={{ background: COULEUR[f] }} />{f}</span>)}
          </div>
        </Carte>
      </div>

      <div className="grille g-2" style={{ marginBottom: 16 }}>
        <Carte><Fig n={2} titre="Familles de secteurs" sous="Nombre d'établissements par famille" /><Familles entreprises={tous} /></Carte>
        <Carte><Fig n={3} titre="Effectif des établissements" sous="Tranche d'effectif salarié du site (Sirene)" /><Tranches entreprises={tous} /></Carte>
      </div>
      <div className="grille g-2" style={{ marginBottom: 16 }}>
        <Carte><Fig n={4} titre="Prochaines échéances triennales" sous="Estimation par semestre, à partir de la date d'installation" droite={<Link to="/baux" className="bouton fantome" style={{ height: 30 }}>Détail<ArrowUpRight size={14} /></Link>} /><Echeancier entreprises={tous} jour={donnees.jour} /></Carte>
        <Carte><Fig n={5} titre="Distance à l'immeuble" sous="Établissements par couronne de 100 m" /><Couronnes entreprises={tous} rayon={im.rayon_m} /></Carte>
      </div>
      <div className="grille g-2">
        <Carte><Fig n={6} titre="Chiffre d'affaires" sous="Dernier exercice publié, les dix plus importants" /><TopCA entreprises={tous} onClic={ouvrirFiche} /></Carte>
        <Carte>
          <Fig n={7} titre="Les plus proches" sous="Établissements les plus près de l'immeuble" droite={<Link to="/entreprises" className="bouton fantome" style={{ height: 30 }}>Tout voir<ArrowUpRight size={14} /></Link>} />
          <div className="proches">
            {proches.map((e) => (
              <button key={e.siret} className="proche" onClick={() => ouvrirFiche(e.siret)}>
                <span className="d" style={{ background: COULEUR[e.famille] }} />
                <span style={{ minWidth: 0 }}><span className="t" style={{ display: 'block' }}>{e.nom}</span><span className="s">{e.activite || e.secteur}</span></span>
                <span className="m num">{distance(e.distance_m)}<br /><span className="s">{e.tranche_site?.libelle || 'effectif n.c.'}</span></span>
              </button>
            ))}
          </div>
        </Carte>
      </div>
      {donnees.hors_rayon?.length > 0 && (
        <p className="note" style={{ marginTop: 16 }}><Landmark size={12} style={{ verticalAlign: -2 }} /> {donnees.hors_rayon.length} établissement(s) de la sélection PRSimmo situé(s) au-delà de {im.rayon_m} m ne sont pas comptés.</p>
      )}
    </div>
  )
}
