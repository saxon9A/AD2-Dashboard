// Formats français : nombres, euros, dates, distances.

const nf0 = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })
const nf1 = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1, minimumFractionDigits: 1 })
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']
const MOIS_L = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']

export const nb = (x) => (x == null || Number.isNaN(x) ? '—' : nf0.format(x))

export function euros(v, court = true) {
  if (v == null) return '—'
  const a = Math.abs(v)
  if (!court) return `${nf0.format(v)} €`
  if (a >= 1e9) return `${nf1.format(v / 1e9)} Md€`
  if (a >= 1e6) return `${nf1.format(v / 1e6)} M€`
  if (a >= 1e3) return `${nf0.format(v / 1e3)} k€`
  return `${nf0.format(v)} €`
}

export function date(iso, longue = false) {
  if (!iso) return '—'
  const [a, m, j] = iso.slice(0, 10).split('-').map(Number)
  if (!m) return String(a)
  return longue ? `${j} ${MOIS_L[m - 1]} ${a}` : `${MOIS[m - 1]} ${a}`
}

export const distance = (d) => (d == null ? '—' : d < 15 ? "dans l'immeuble" : `${nf0.format(d)} m`)

export const pct = (v) => (v == null ? '—' : `${v > 0 ? '+' : ''}${nf1.format(v)} %`)

export const pluriel = (n, mot, motP) => `${nb(n)} ${n > 1 ? motP || mot + 's' : mot}`

// Libellés Sirene parfois sans accents (« Activites specialisees… ») : forme française
export const joli = (t) =>
  (t || '')
    .replace(/\bActivites\b/g, 'Activités').replace(/\bspecialisees\b/g, 'spécialisées').replace(/\bscientifiques\b/g, 'scientifiques')
    .replace(/\breparation\b/g, 'réparation').replace(/\bintermediation monetaire\b/g, 'intermédiation monétaire')
    .replace(/\bimmobilieres\b/g, 'immobilières').replace(/\bmanufacturiere\b/g, 'manufacturière')
