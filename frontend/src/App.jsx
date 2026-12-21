// Mise en page : barre latérale de navigation, barre supérieure (immeuble, recherche, fraîcheur des données), pages.
import { Building2, PanelLeftClose, PanelLeftOpen, RefreshCw, Search } from 'lucide-react'
import { useState } from 'react'
import { NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { Etat, Segment } from './composants/communs'
import Palette, { PAGES } from './composants/Palette'
import Tiroir from './composants/Tiroir'
import { useDonnees } from './lib/donnees'
import { date } from './lib/format'
import Baux from './pages/Baux'
import Carte from './pages/Carte'
import Entreprises from './pages/Entreprises'
import Methode from './pages/Methode'
import Synthese from './pages/Synthese'

export default function App() {
  const { immeubles, cle, setCle, donnees, erreur, chargement, setPalette, recharger } = useDonnees()
  const [replie, setReplie] = useState(false)
  const loc = useLocation()
  const pleinEcran = loc.pathname === '/carte'
  const o = donnees?.origine

  return (
    <div className={`app ${replie ? 'replie' : ''}`}>
      <nav className="lateral" aria-label="Navigation principale">
        <div className="marque">
          <span className="logo"><Building2 size={18} /></span>
          <div><b>Immeubles</b><span>Entreprises repérées</span></div>
        </div>
        {PAGES.map((p) => (
          <NavLink key={p.chemin} to={p.chemin} end className={({ isActive }) => `nav-lien ${isActive ? 'actif' : ''}`} title={p.titre}>
            <p.icone size={18} /><span>{p.titre}</span>
          </NavLink>
        ))}
        <div className="bas">
          <button className="nav-lien" style={{ border: 0, background: 'none' }} onClick={() => setReplie((r) => !r)} title={replie ? 'Déplier le menu' : 'Replier le menu'}>
            {replie ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}<span>Replier le menu</span>
          </button>
          <p className="masque note" style={{ padding: '0 10px' }}>Données PRSimmo · BNP Paribas Real Estate</p>
        </div>
      </nav>

      <div className="principal">
        <header className="barre">
          {immeubles.length > 0 && (
            <Segment etiquette="Immeuble" valeur={cle} onChange={setCle}
              options={immeubles.map((im) => ({ v: im.cle, l: im.libelle_court, icone: <Building2 size={15} /> }))} />
          )}
          <button className="bouton recherche-btn" onClick={() => setPalette(true)}><Search size={16} />Rechercher<span className="touche">Ctrl K</span></button>
          <div style={{ marginLeft: 'auto', display: 'flex', gap: 10, alignItems: 'center' }}>
            {o && (
              <span className={`badge ${o.type === 'base' ? '' : 'attention'}`} title={o.message || ''}>
                <span className="point" />
                {o.type === 'base' ? `Base PRSimmo lue le ${date(donnees.genere_le?.slice(0, 10), true)} à ${donnees.genere_le?.slice(11, 16).replace(':', ' h ')}` : `Instantané du ${date(o.date_export)}`}
              </span>
            )}
            <button className="bouton fantome" onClick={recharger} disabled={chargement} title="Relire la base" aria-label="Relire la base">
              <RefreshCw size={16} style={chargement ? { animation: 'tourne 1s linear infinite' } : undefined} />
            </button>
          </div>
        </header>

        <main className={pleinEcran ? '' : 'contenu'}>
          {erreur && !donnees ? <Etat>{erreur}<br /><button className="bouton" style={{ marginTop: 14 }} onClick={recharger}>Réessayer</button></Etat>
            : !donnees ? <Etat chargeur>Lecture de la base PRSimmo…</Etat>
              : (
                <Routes>
                  <Route path="/" element={<Synthese />} />
                  <Route path="/carte" element={<Carte />} />
                  <Route path="/entreprises" element={<Entreprises />} />
                  <Route path="/baux" element={<Baux />} />
                  <Route path="/methode" element={<Methode />} />
                  <Route path="*" element={<Synthese />} />
                </Routes>
              )}
        </main>
      </div>
      <Palette />
      <Tiroir />
    </div>
  )
}
