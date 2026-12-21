// Familles de secteurs : couleurs validées (contraste et daltonisme) sur fond sombre, dans un ORDRE FIXE.
// La couleur suit la famille, jamais le rang : un filtre ne repeint pas les familles restantes.
export const FAMILLES = [
  { nom: 'Finance', couleur: '#338ced' },
  { nom: 'Média', couleur: '#e76624' },
  { nom: 'Conseil', couleur: '#00a888' },
  { nom: 'Tech', couleur: '#d28e05' },
  { nom: 'Santé', couleur: '#e24d8b' },
  { nom: 'Autres', couleur: '#8a9199' },
]
export const COULEUR = Object.fromEntries(FAMILLES.map((f) => [f.nom, f.couleur]))

// Tranches d'effectif regroupées pour les filtres (bornes Sirene)
export const GROUPES_EFFECTIF = [
  { cle: 'g0', libelle: 'Moins de 50', test: (t) => t && t.max != null && t.max < 50 },
  { cle: 'g1', libelle: '50 à 99', test: (t) => t && t.min === 50 },
  { cle: 'g2', libelle: '100 à 199', test: (t) => t && t.min === 100 },
  { cle: 'g3', libelle: '200 à 249', test: (t) => t && t.min === 200 },
  { cle: 'g4', libelle: '250 à 499', test: (t) => t && t.min === 250 },
  { cle: 'g5', libelle: '500 à 999', test: (t) => t && t.min === 500 },
  { cle: 'g6', libelle: '1 000 et plus', test: (t) => t && t.min != null && t.min >= 1000 },
  { cle: 'nc', libelle: 'Non communiqué', test: (t) => !t || t.min == null },
]
export const groupeEffectif = (t) => GROUPES_EFFECTIF.find((g) => g.test(t))?.cle || 'nc'

export const ACCENT = '#3ccf9a'
export const PIERRE = '#d9c7a1' // l'immeuble : teinte pierre de Paris
