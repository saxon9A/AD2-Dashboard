// État partagé : immeuble actif, données reçues de l'API, filtres (communs à toutes les pages), fiche ouverte.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { groupeEffectif } from './constantes'

const Ctx = createContext(null)

export const FILTRES_VIDES = { q: '', familles: [], effectifs: [], naf: [], rayon: null, sieges: false, sansAlerte: false, bail: 0 }

export function filtrer(entreprises, f, rayonMax) {
  const q = f.q.trim().toLowerCase()
  const rayon = f.rayon ?? rayonMax
  return entreprises.filter((e) => {
    if (e.distance_m > rayon) return false
    if (q && !`${e.nom} ${e.activite} ${e.naf} ${e.adresse}`.toLowerCase().includes(q)) return false
    if (f.familles.length && !f.familles.includes(e.famille)) return false
    if (f.effectifs.length && !f.effectifs.includes(groupeEffectif(e.tranche_site))) return false
    if (f.naf.length && !f.naf.includes(e.activite || e.naf)) return false
    if (f.sieges && !e.siege) return false
    if (f.sansAlerte && e.alerte) return false
    if (f.bail && (e.mois_echeance == null || e.mois_echeance > f.bail)) return false
    return true
  })
}

export function nbFiltres(f) {
  return [f.q.trim(), f.familles.length, f.effectifs.length, f.naf.length, f.rayon != null, f.sieges, f.sansAlerte, f.bail]
    .filter(Boolean).length
}

export function FournisseurDonnees({ children }) {
  const [immeubles, setImmeubles] = useState([])
  const [cle, setCle] = useState(() => localStorage.getItem('immeuble') || 'presbourg')
  const [cache, setCache] = useState({})
  const [erreur, setErreur] = useState(null)
  const [chargement, setChargement] = useState(false)
  const [filtres, setFiltres] = useState(FILTRES_VIDES)
  const [fiche, setFiche] = useState(null) // siret de la fiche ouverte
  const [palette, setPalette] = useState(false)

  useEffect(() => {
    fetch('/api/immeubles').then((r) => r.json()).then(setImmeubles).catch(() => setErreur("L'API ne répond pas."))
  }, [])

  const charger = useCallback(async (c, rafraichir = false) => {
    setChargement(true)
    setErreur(null)
    try {
      const r = await fetch(`/api/immeubles/${c}${rafraichir ? '?rafraichir=true' : ''}`)
      if (!r.ok) throw new Error(`Erreur ${r.status}`)
      const d = await r.json()
      setCache((x) => ({ ...x, [c]: d }))
    } catch (e) {
      setErreur(`Impossible de charger les données (${e.message}).`)
    } finally {
      setChargement(false)
    }
  }, [])

  useEffect(() => {
    try { localStorage.setItem('immeuble', cle) } catch { /* stockage indisponible */ }
    if (!cache[cle]) charger(cle)
    setFiltres(FILTRES_VIDES)
    setFiche(null)
  }, [cle]) // eslint-disable-line react-hooks/exhaustive-deps

  const donnees = cache[cle] || null
  const rayonMax = donnees?.immeuble?.rayon_m || 500
  const vue = useMemo(() => (donnees ? filtrer(donnees.entreprises, filtres, rayonMax) : []), [donnees, filtres, rayonMax])

  const valeur = {
    immeubles, cle, setCle, donnees, vue, rayonMax, erreur, chargement,
    filtres, setFiltres, raz: () => setFiltres(FILTRES_VIDES),
    fiche, ouvrirFiche: setFiche, palette, setPalette, recharger: () => charger(cle, true),
  }
  return <Ctx.Provider value={valeur}>{children}</Ctx.Provider>
}

export const useDonnees = () => useContext(Ctx)
