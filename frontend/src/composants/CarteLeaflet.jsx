// Carte OpenStreetMap (Leaflet) : l'immeuble, le cercle du rayon choisi, les établissements colorés par famille.
// Survol d'un point : carte d'information complète ; clic : fiche détaillée.
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Circle, CircleMarker, MapContainer, Marker, TileLayer, Tooltip, useMap, ZoomControl } from 'react-leaflet'
import { COULEUR } from '../lib/constantes'
import { date, distance, euros, pct } from '../lib/format'
import { Tendance } from './graphiques'

const OSM = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
const ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">contributeurs OpenStreetMap</a>'

const iconeImmeuble = L.divIcon({
  className: '', iconSize: [40, 40], iconAnchor: [20, 20],
  html: '<div class="marqueur-immeuble"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 21V9l8-5 8 5v12M9 21v-6h6v6"/></svg></div>',
})

// Taille du point selon la tranche d'effectif de l'établissement (borne basse, échelle racine)
const rayonPoint = (e) => {
  const m = e.tranche_site?.min
  return m == null ? 6 : Math.min(17, 6 + Math.sqrt(m) * 0.42)
}

function Cadrage({ centre, rayon, signature, gauche = 0 }) {
  const map = useMap()
  useEffect(() => {
    map.fitBounds(L.latLng(centre).toBounds(rayon * 2.1), { animate: true, duration: 0.8, paddingTopLeft: [gauche, 60], paddingBottomRight: [20, 50] })
  }, [signature]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

export default function CarteLeaflet({ immeuble, entreprises, tous, rayon, selection, onOuvrir, sombre = true, compact = false, gauche = 340 }) {
  const [survol, setSurvol] = useState(null)
  const zone = useRef(null)
  const centre = [immeuble.lat, immeuble.lon]
  const visibles = useMemo(() => new Set(entreprises.map((e) => e.siret)), [entreprises])

  const auSurvol = (e, ev) => {
    const r = zone.current.getBoundingClientRect()
    const x = ev.originalEvent.clientX - r.left, y = ev.originalEvent.clientY - r.top
    setSurvol({ e, x, y, w: r.width, h: r.height })
  }

  return (
    <div ref={zone} className={sombre ? 'plan-sombre' : ''} style={{ position: 'absolute', inset: 0 }}>
      <MapContainer center={centre} zoom={16} zoomSnap={0.25} scrollWheelZoom={!compact} zoomControl={false} attributionControl
        style={{ position: 'absolute', inset: 0 }} preferCanvas={false}>
        <TileLayer url={OSM} attribution={ATTR} maxZoom={19} />
        {!compact && <ZoomControl position="bottomright" />}
        <Cadrage centre={centre} rayon={compact ? 520 : rayon} signature={`${immeuble.cle}-${gauche}`} gauche={compact ? 0 : gauche} />
        <Circle center={centre} radius={250} pathOptions={{ color: '#d9c7a1', weight: 1, opacity: 0.45, dashArray: '3 7', fill: false }} interactive={false} />
        <Circle center={centre} radius={rayon} pathOptions={{ color: '#3ccf9a', weight: 1.6, opacity: 0.9, dashArray: '6 6', fillColor: '#3ccf9a', fillOpacity: 0.05 }} interactive={false} />
        {/* Établissements écartés par les filtres : discrets, non interactifs */}
        {(tous || []).filter((e) => !visibles.has(e.siret) && e.lat != null).map((e) => (
          <CircleMarker key={`x${e.siret}`} center={[e.lat, e.lon]} radius={4} interactive={false}
            pathOptions={{ stroke: false, fillColor: '#6f7882', fillOpacity: 0.35 }} />
        ))}
        {entreprises.filter((e) => e.lat != null).map((e) => {
          const actif = selection === e.siret || survol?.e.siret === e.siret
          return (
            <CircleMarker key={e.siret} center={[e.lat, e.lon]} radius={rayonPoint(e) + (actif ? 3 : 0)}
              pathOptions={{ color: actif ? '#ffffff' : '#0b0d10', weight: actif ? 2.5 : 1.5, fillColor: COULEUR[e.famille], fillOpacity: 0.95 }}
              eventHandlers={{
                mouseover: (ev) => auSurvol(e, ev),
                mousemove: (ev) => auSurvol(e, ev),
                mouseout: () => setSurvol(null),
                click: () => onOuvrir?.(e.siret),
              }} />
          )
        })}
        <Marker position={centre} icon={iconeImmeuble} zIndexOffset={1000}>
          <Tooltip direction="top" offset={[0, -18]}>{immeuble.adresse_complete}</Tooltip>
        </Marker>
      </MapContainer>
      {survol && <CarteSurvol {...survol} />}
    </div>
  )
}

function CarteSurvol({ e, x, y, w, h }) {
  const larg = 340, haut = 330
  const left = x + 18 + larg > w ? x - larg - 18 : x + 18
  const top = Math.min(Math.max(y - 40, 12), h - haut - 12)
  const ca = e.ca_dernier, res = e.resultat_dernier
  return (
    <div className="panneau survol" style={{ left, top }} role="tooltip">
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        <span className="etiquette"><span className="d" style={{ background: COULEUR[e.famille] }} />{e.famille}</span>
        {e.siege && <span className="etiquette">Siège social</span>}
        {e.alerte && <span className="etiquette alerte">Alerte BODACC</span>}
      </div>
      <h3>{e.nom}</h3>
      <div className="act">{e.activite || e.secteur}{e.naf ? ` · ${e.naf}` : ''}</div>
      <dl>
        <div><dt>Distance</dt><dd className="num">{distance(e.distance_m)}</dd></div>
        <div><dt>Effectif du site</dt><dd>{e.tranche_site?.libelle || 'Non communiqué'}</dd></div>
        <div><dt>Effectif entreprise</dt><dd>{e.tranche_entreprise?.libelle || '—'}</dd></div>
        <div><dt>Installé depuis</dt><dd className="num">{e.date_installation ? `${e.date_installation.slice(0, 4)} (${Math.floor(e.anciennete_ans)} ans)` : '—'}</dd></div>
        <div><dt>CA {ca ? ca.annee : ''}</dt><dd className="num">{ca ? euros(ca.ca) : '—'} {e.variation_ca_pct != null && <small style={{ color: e.variation_ca_pct >= 0 ? '#3ccf9a' : '#ef7a7b' }}>{pct(e.variation_ca_pct)}</small>}</dd></div>
        <div><dt>Résultat {res ? res.annee : ''}</dt><dd className="num" style={{ color: res && res.resultat < 0 ? '#ef7a7b' : undefined }}>{res ? euros(res.resultat) : '—'}</dd></div>
        <div><dt>Bail (estimation)</dt><dd className="num">{e.echeance ? date(e.echeance) : '—'}</dd></div>
        <div><dt>Annonces BODACC</dt><dd className="num">{e.bodacc.length}</dd></div>
      </dl>
      <div className="pied"><span>{e.adresse}</span><Tendance exercices={e.finances} /></div>
    </div>
  )
}
