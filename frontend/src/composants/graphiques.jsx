// Graphiques (Recharts) : un seul axe par graphique, couleurs des familles dans un ordre fixe, info-bulle sur chaque marque.
import { Bar, BarChart, Cell, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { COULEUR, FAMILLES, GROUPES_EFFECTIF, groupeEffectif } from '../lib/constantes'
import { euros, nb } from '../lib/format'

const AXE = { stroke: '#6f7882', fontSize: 12, tickLine: false, axisLine: false }
const ENCRE = '#eef1f4'

function Bulle({ active, payload, rendu }) {
  if (!active || !payload?.length) return null
  return <div className="infobulle">{rendu(payload[0].payload)}</div>
}

// FIG. Secteurs : barres horizontales triées, couleur = famille
export function Familles({ entreprises, mesure = 'nb' }) {
  const d = FAMILLES.map((f) => {
    const l = entreprises.filter((e) => e.famille === f.nom)
    return { nom: f.nom, v: l.length, noms: l.map((e) => e.nom) }
  }).filter((x) => x.v > 0).sort((a, b) => b.v - a.v)
  return (
    <ResponsiveContainer width="100%" height={Math.max(160, d.length * 44)}>
      <BarChart data={d} layout="vertical" margin={{ left: 4, right: 40, top: 4, bottom: 4 }} barCategoryGap={10}>
        <XAxis type="number" hide />
        <YAxis type="category" dataKey="nom" width={74} {...AXE} tick={{ fill: ENCRE, fontSize: 13 }} />
        <Tooltip cursor={{ fill: 'rgba(255,255,255,.04)' }} content={<Bulle rendu={(p) => <><b>{p.nom} · {p.v}</b><span className="s">{p.noms.slice(0, 8).join(', ')}{p.noms.length > 8 ? '…' : ''}</span></>} />} />
        <Bar dataKey="v" radius={[0, 5, 5, 0]} isAnimationActive animationDuration={900}>
          {d.map((x) => <Cell key={x.nom} fill={COULEUR[x.nom]} />)}
          <LabelList dataKey="v" position="right" fill={ENCRE} fontSize={13} fontWeight={600} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

// FIG. Tranches d'effectif de l'établissement (Sirene)
export function Tranches({ entreprises }) {
  const d = GROUPES_EFFECTIF.map((g) => ({ nom: g.libelle, v: entreprises.filter((e) => groupeEffectif(e.tranche_site) === g.cle).length }))
    .filter((x) => x.v > 0)
  return (
    <ResponsiveContainer width="100%" height={230}>
      <BarChart data={d} margin={{ left: 0, right: 0, top: 22, bottom: 0 }} barCategoryGap="22%">
        <XAxis dataKey="nom" {...AXE} tick={{ fill: '#a3acb5', fontSize: 12 }} interval={0} />
        <YAxis hide />
        <Tooltip cursor={{ fill: 'rgba(255,255,255,.04)' }} content={<Bulle rendu={(p) => <><b>{p.nom} salariés</b><span className="s">{p.v} établissement(s)</span></>} />} />
        <Bar dataKey="v" fill="#3ccf9a" radius={[5, 5, 0, 0]} animationDuration={900}>
          <LabelList dataKey="v" position="top" fill={ENCRE} fontSize={13} fontWeight={600} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

// FIG. Échéances de bail estimées par semestre (une seule teinte, plus soutenue quand c'est proche)
export function Echeancier({ entreprises, jour, nb: n = 7 }) {
  const j = new Date(jour)
  let a = j.getFullYear(), h = j.getMonth() < 6 ? 1 : 2
  const cases = []
  for (let k = 0; k < n; k++) {
    cases.push({ cle: `${a}-${h}`, nom: `S${h} ${a}`, long: `${h === 1 ? '1er' : '2e'} semestre ${a}`, v: 0, noms: [], k })
    if (h === 1) h = 2; else { h = 1; a++ }
  }
  for (const e of entreprises) {
    if (!e.echeance) continue
    const [y, m] = e.echeance.split('-').map(Number)
    const c = cases.find((x) => x.cle === `${y}-${m <= 6 ? 1 : 2}`)
    if (c) { c.v++; c.noms.push(e.nom) }
  }
  const teintes = ['#f0b354', '#f0b354', '#d1953a', '#d1953a', '#a6742d', '#a6742d', '#7f5a26']
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={cases} margin={{ left: 0, right: 0, top: 22, bottom: 0 }} barCategoryGap="24%">
        <XAxis dataKey="nom" {...AXE} tick={{ fill: '#a3acb5', fontSize: 11.5 }} interval={0} />
        <YAxis hide />
        <Tooltip cursor={{ fill: 'rgba(255,255,255,.04)' }} content={<Bulle rendu={(p) => <><b>{p.long} · {p.v} échéance(s)</b><span className="s">{p.noms.slice(0, 8).join(', ')}{p.noms.length > 8 ? '…' : ''}</span></>} />} />
        <Bar dataKey="v" radius={[5, 5, 0, 0]} animationDuration={900}>
          {cases.map((c) => <Cell key={c.cle} fill={teintes[c.k] || teintes[6]} />)}
          <LabelList dataKey="v" position="top" fill={ENCRE} fontSize={13} fontWeight={600} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

// FIG. Couronnes de distance, empilées par famille
export function Couronnes({ entreprises, rayon = 500, pas = 100 }) {
  const bornes = []
  for (let b = 0; b < rayon; b += pas) bornes.push(b)
  const d = bornes.map((b) => {
    const o = { nom: `${b}–${b + pas} m` }
    for (const f of FAMILLES) o[f.nom] = entreprises.filter((e) => e.famille === f.nom && e.distance_m >= b && (e.distance_m < b + pas || (b + pas === rayon && e.distance_m <= rayon))).length
    return o
  })
  const presentes = FAMILLES.filter((f) => d.some((x) => x[f.nom]))
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={d} margin={{ left: 0, right: 0, top: 10, bottom: 0 }} barCategoryGap="22%">
        <XAxis dataKey="nom" {...AXE} tick={{ fill: '#a3acb5', fontSize: 11.5 }} />
        <YAxis {...AXE} width={24} allowDecimals={false} />
        <Tooltip cursor={{ fill: 'rgba(255,255,255,.04)' }} content={({ active, payload, label }) => active && payload?.length ? (
          <div className="infobulle"><b>{label}</b>{payload.filter((p) => p.value).map((p) => <div key={p.dataKey} className="s">{p.dataKey} : {p.value}</div>)}</div>) : null} />
        {presentes.map((f, i) => (
          <Bar key={f.nom} dataKey={f.nom} stackId="a" fill={f.couleur} stroke="#13161b" strokeWidth={2}
            radius={i === presentes.length - 1 ? [5, 5, 0, 0] : 0} animationDuration={900} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  )
}

// Libellés sur une seule ligne (Recharts coupe sinon les textes longs)
function NomAxe({ x, y, payload }) {
  return <text x={x - 6} y={y} dy={4} textAnchor="end" fill={ENCRE} fontSize={12}>{payload.value}</text>
}
function ValeurDroite({ x, y, width, height, value }) {
  return <text x={x + width + 6} y={y + height / 2} dy={4} fill={ENCRE} fontSize={12} fontWeight={600}>{euros(value)}</text>
}

// FIG. Chiffre d'affaires du dernier exercice publié (les 10 plus importants)
export function TopCA({ entreprises, onClic }) {
  const d = entreprises.filter((e) => e.ca_dernier?.ca != null && e.ca_dernier.ca > 0)
    .map((e) => ({ nom: e.nom.length > 26 ? e.nom.slice(0, 25) + '…' : e.nom, complet: e.nom, v: e.ca_dernier.ca, a: e.ca_dernier.annee, src: e.ca_dernier.source, siret: e.siret, famille: e.famille }))
    .sort((a, b) => b.v - a.v).slice(0, 10)
  return (
    <ResponsiveContainer width="100%" height={Math.max(180, d.length * 34)}>
      <BarChart data={d} layout="vertical" margin={{ left: 4, right: 64, top: 0, bottom: 0 }} barCategoryGap={8}>
        <XAxis type="number" hide />
        <YAxis type="category" dataKey="nom" width={210} {...AXE} tick={<NomAxe />} />
        <Tooltip cursor={{ fill: 'rgba(255,255,255,.04)' }} content={<Bulle rendu={(p) => <><b>{p.complet}</b><span className="s">{euros(p.v, false)} · exercice {p.a}<br />Source : {p.src}</span></>} />} />
        <Bar dataKey="v" radius={[0, 5, 5, 0]} onClick={(x) => onClic?.(x.siret)} style={{ cursor: 'pointer' }} animationDuration={900}>
          {d.map((x) => <Cell key={x.siret} fill={COULEUR[x.famille]} />)}
          <LabelList dataKey="v" content={<ValeurDroite />} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

// Historique financier d'une entreprise : deux petits graphiques (CA, résultat), jamais deux axes sur le même
export function HistoriqueFinances({ exercices, mesure }) {
  const d = exercices.filter((x) => x[mesure] != null).map((x) => ({ a: String(x.annee), v: x[mesure], src: x[`source_${mesure}`] || x.source, tb: x.type_bilan }))
  if (!d.length) return <p className="vide">Aucun exercice publié.</p>
  return (
    <ResponsiveContainer width="100%" height={180}>
      <BarChart data={d} margin={{ left: 0, right: 0, top: 20, bottom: 0 }} barCategoryGap="20%">
        <XAxis dataKey="a" {...AXE} tick={{ fill: '#a3acb5', fontSize: 11.5 }} />
        <YAxis hide domain={mesure === 'resultat' ? ['auto', 'auto'] : [0, 'auto']} />
        <ReferenceLine y={0} stroke="#474c54" />
        <Tooltip cursor={{ fill: 'rgba(255,255,255,.04)' }} content={<Bulle rendu={(p) => <><b>{p.a} · {euros(p.v, false)}</b><span className="s">Source : {p.src}{p.tb ? ` (bilan ${p.tb === 'C' ? 'complet' : 'simplifié'})` : ''}</span></>} />} />
        <Bar dataKey="v" radius={[4, 4, 0, 0]} animationDuration={700}>
          {d.map((x, i) => <Cell key={x.a} fill={mesure === 'ca' ? (i === d.length - 1 ? '#3ccf9a' : '#2a6f57') : x.v >= 0 ? '#53c556' : '#ef7a7b'} />)}
          <LabelList dataKey="v" content={<ValeurHaut />} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

function ValeurHaut({ x, y, width, height, value }) {
  const haut = Math.min(y, y + height), bas = Math.max(y, y + height)
  return <text x={x + width / 2} y={value < 0 ? bas + 13 : haut - 5} textAnchor="middle" fill="#a3acb5" fontSize={10.5}>{euros(value)}</text>
}

// Petite courbe de tendance (CA) pour le tableau et la carte de survol
export function Tendance({ exercices, largeur = 74, hauteur = 22 }) {
  const v = exercices.filter((x) => x.ca != null).map((x) => x.ca)
  if (v.length < 2) return null
  const min = Math.min(...v), max = Math.max(...v), et = max - min || 1
  const pts = v.map((y, i) => `${(i / (v.length - 1)) * (largeur - 4) + 2},${hauteur - 2 - ((y - min) / et) * (hauteur - 4)}`).join(' ')
  const hausse = v[v.length - 1] >= v[v.length - 2]
  return (
    <svg className="mini-tendance" width={largeur} height={hauteur} aria-label={`Chiffre d'affaires ${hausse ? 'en hausse' : 'en baisse'} sur le dernier exercice`}>
      <polyline points={pts} fill="none" stroke={hausse ? '#3ccf9a' : '#ef7a7b'} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}

export const formatNb = nb
