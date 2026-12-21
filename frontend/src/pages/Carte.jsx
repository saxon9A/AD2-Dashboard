// Carte plein écran : filtres dans un panneau flottant, survol = toutes les infos, clic = fiche complète.
import { Moon, PanelLeftClose, PanelLeftOpen, Sun } from 'lucide-react'
import { useState } from 'react'
import CarteLeaflet from '../composants/CarteLeaflet'
import Filtres from '../composants/Filtres'
import { COULEUR, FAMILLES } from '../lib/constantes'
import { useDonnees } from '../lib/donnees'

export default function Carte() {
  const { donnees, vue, filtres, rayonMax, fiche, ouvrirFiche, cle } = useDonnees()
  const [sombre, setSombre] = useState(true)
  const [filtresVisibles, setFiltresVisibles] = useState(true)
  const rayon = filtres.rayon ?? rayonMax
  const fams = FAMILLES.filter((f) => vue.some((e) => e.famille === f.nom))
  const salaries = vue.reduce((s, e) => s + (e.tranche_site?.min || 0), 0)

  return (
    <div className="page-carte">
      <CarteLeaflet immeuble={{ ...donnees.immeuble, cle }} entreprises={vue} tous={donnees.entreprises} rayon={rayon} gauche={filtresVisibles ? 340 : 0}
        selection={fiche} onOuvrir={ouvrirFiche} sombre={sombre} />
      {filtresVisibles && <div className="panneau filtres"><Filtres compact /></div>}
      <div className={`panneau compte ${filtresVisibles ? '' : 'sans-filtres'}`} aria-live="polite">
        <span><b className="num">{vue.length}</b>sur {donnees.entreprises.length} établissements</span>
        <span><b className="num">{salaries.toLocaleString('fr-FR')}</b>salariés au minimum</span>
      </div>
      <div className="panneau outils">
        <button className="bouton fantome" onClick={() => setFiltresVisibles((v) => !v)} aria-pressed={!filtresVisibles}
          title={filtresVisibles ? 'Masquer les filtres' : 'Afficher les filtres'}>
          {filtresVisibles ? <PanelLeftClose size={16} /> : <PanelLeftOpen size={16} />}{filtresVisibles ? 'Masquer les filtres' : 'Afficher les filtres'}
        </button>
        <button className="bouton fantome" onClick={() => setSombre((s) => !s)} title={sombre ? 'Plan clair' : 'Plan sombre'} aria-label={sombre ? 'Passer au plan clair' : 'Passer au plan sombre'}>
          {sombre ? <Sun size={16} /> : <Moon size={16} />}{sombre ? 'Plan clair' : 'Plan sombre'}
        </button>
      </div>
      <div className={`panneau legende ${filtresVisibles ? '' : 'sans-filtres'}`} aria-label="Légende">
        <span><i style={{ background: '#d9c7a1', borderRadius: 3 }} />Immeuble</span>
        {fams.map((f) => <span key={f.nom}><i style={{ background: COULEUR[f.nom] }} />{f.nom}</span>)}
        <span style={{ color: 'var(--encre-3)' }}>Taille du point : effectif du site</span>
      </div>
    </div>
  )
}
