"""Construit les données d'un immeuble pour l'interface : une fiche complète par établissement du rayon.

Origine : la base PRSimmo (lecture seule). Si elle est injoignable, l'export PRSimmo enregistré dans data/instantanes,
complété par les fichiers de finances locaux ; l'origine est toujours renvoyée à l'interface.
Rien n'est inventé : une valeur absente reste vide. Seuls calculs : distance, famille de secteurs, tranche (retrouvée à
partir du milieu de tranche stocké par PRSimmo), échéance de bail estimée (règle PRSimmo) et variation du CA.
"""
from __future__ import annotations

import json
import math
import re
from datetime import date, datetime

from . import finances as F
from .config import (CATEGORIES, DOSSIER_INSTANTANES, FAMILLES, FICHIER_NAF, MILIEU_VERS_TRANCHE, MOTS_FAMILLES,
                     NATURES_JURIDIQUES, TRANCHES, charger_adresses)
from .db import BaseIndisponible, json_sur, lire_perimetre

with open(FICHIER_NAF, encoding="utf-8") as _f:
    _NAF: dict = json.load(_f)


def distance_m(lat1, lon1, lat2, lon2):
    if None in (lat1, lon1, lat2, lon2):
        return None
    r, p = 6_371_000, math.pi / 180
    a = math.sin((lat2 - lat1) * p / 2) ** 2 + math.cos(lat1 * p) * math.cos(lat2 * p) * math.sin((lon2 - lon1) * p / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def famille(naf, secteur, activite) -> str:
    doms = _NAF.get((naf or "").strip(), [])
    for nom, domaines in FAMILLES:
        if any(d in doms for d in domaines):
            return nom
    texte = f"{secteur or ''} {activite or ''}"
    for nom, motif in MOTS_FAMILLES:
        if re.search(motif, texte, re.I):
            return nom
    return "Autres"


def _nombre(v):
    try:
        if v is None or v == "":
            return None
        x = float(v)
        return None if x != x else x
    except (TypeError, ValueError):
        return None


def _date(v):
    if not v:
        return None
    if isinstance(v, datetime):
        return v.date()
    if isinstance(v, date):
        return v
    try:
        return date.fromisoformat(str(v)[:10])
    except ValueError:
        return None


def _ajouter_mois(d: date, mois: int) -> date:
    total = d.year * 12 + (d.month - 1) + mois
    a, m = divmod(total, 12)
    j = d.day
    while True:
        try:
            return date(a, m + 1, j)
        except ValueError:
            j -= 1


def echeance_triennale(inst, jour: date):
    """Règle PRSimmo : prochaine échéance d'un bail 3-6-9 SUPPOSÉ démarrer à la date d'installation."""
    d = _date(inst)
    if d is None or d > jour:
        return None
    k = 3
    while True:
        e = _ajouter_mois(d, 12 * k)
        if e > jour:
            return e
        k += 3


def _tranche(code=None, milieu=None, libelle_brut=None) -> dict | None:
    if not code and milieu is not None:
        code = MILIEU_VERS_TRANCHE.get(round(milieu))
    if code in TRANCHES:
        a, b, lib = TRANCHES[code]
        return {"code": code, "libelle": lib, "min": a, "max": b}
    if libelle_brut:
        return {"code": None, "libelle": str(libelle_brut).replace(" a ", " à ").replace("salaries", "salariés"), "min": None, "max": None}
    return None


def _arrondissement(brut):
    m = re.search(r"(\d+)", str(brut or ""))
    if not m:
        return None
    n = int(m.group(1))
    if 75001 <= n <= 75020:
        n -= 75000
    if 75101 <= n <= 75120:
        n -= 75100
    return n if 1 <= n <= 20 else None


def _bodacc(brut) -> list[dict]:
    s = json_sur(brut)
    if not isinstance(s, list):
        return []
    out = [{"libelle": str(x.get("libelle") or "").strip(), "date": str(x.get("date") or "")[:10]}
           for x in s if isinstance(x, dict) and x.get("libelle")]
    return sorted(out, key=lambda x: x["date"], reverse=True)


SOURCES_INSTALLATION = {"date_debut_activite_etablissement": "début d'activité de l'établissement (Sirene)",
                        "date_creation_etablissement": "création de l'établissement (Sirene)",
                        "date_creation_entreprise (moins precis)": "création de l'entreprise (Sirene, moins précis)"}


def _fiche(p: dict, inpi: dict | None, presse: list, variation: dict | None, immeuble: dict, jour: date) -> dict:
    siren = p.get("siren")
    re_ = F.recherche_entreprises(siren)
    hist = F.historique(siren, inpi, json_sur(p.get("finances_historique_json")))
    avec_ca = [h for h in hist if h["ca"] is not None]
    avec_res = [h for h in hist if h["resultat"] is not None]
    var_ca = None
    if len(avec_ca) >= 2 and avec_ca[-2]["ca"] and avec_ca[-1]["annee"] - avec_ca[-2]["annee"] == 1:
        var_ca = (avec_ca[-1]["ca"] - avec_ca[-2]["ca"]) / abs(avec_ca[-2]["ca"]) * 100
    lat, lon = _nombre(p.get("latitude")), _nombre(p.get("longitude"))
    ech = echeance_triennale(p.get("date_installation"), jour)
    score = _nombre(p.get("score_global"))
    if score is not None and score <= 1:
        score *= 100
    inst = _date(p.get("date_installation"))
    tr_ent = _tranche(p.get("effectif_entreprise_tranche") or re_.get("tranche_effectif_entreprise"),
                      None, p.get("effectif_entreprise_libelle"))
    return {
        "siret": p.get("siret"), "siren": siren, "nom": p.get("denomination") or p.get("siret"),
        "naf": p.get("code_naf") or "", "activite": p.get("activite_precise") or "", "secteur": p.get("secteur_libelle") or "",
        "famille": famille(p.get("code_naf"), p.get("secteur_libelle"), p.get("activite_precise")),
        "adresse": p.get("adresse") or "", "arrondissement": _arrondissement(p.get("arrondissement")),
        "siege": bool(p.get("est_siege")), "lat": lat, "lon": lon,
        "distance_m": None if lat is None else round(distance_m(immeuble["lat"], immeuble["lon"], lat, lon)),
        "tranche_site": _tranche(None, _nombre(p.get("effectif_estime")), p.get("effectif_libelle")),
        "tranche_entreprise": tr_ent, "tranche_entreprise_annee": re_.get("annee_tranche") or p.get("effectif_entreprise_millesime"),
        "categorie": CATEGORIES.get(re_.get("categorie")) if re_.get("categorie") else None,
        "forme_juridique": NATURES_JURIDIQUES.get(str(re_.get("nature_juridique") or "")),
        "date_creation_entreprise": re_.get("date_creation"), "nb_etablissements": re_.get("nb_etablissements_ouverts"),
        "date_installation": inst.isoformat() if inst else None,
        "anciennete_ans": round((jour - inst).days / 365.25, 1) if inst else None,
        "installation_source": SOURCES_INSTALLATION.get(p.get("date_installation_source") or "", None),
        "echeance": ech.isoformat() if ech else None, "conge": _ajouter_mois(ech, -6).isoformat() if ech else None,
        "mois_echeance": round((ech - jour).days / 30.4375) if ech else None,
        "finances": hist, "capital_social": F.capital_social(inpi, siren),
        "ca_dernier": avec_ca[-1] if avec_ca else None, "resultat_dernier": avec_res[-1] if avec_res else None,
        "variation_ca_pct": None if var_ca is None else round(var_ca, 1),
        "bodacc": _bodacc(p.get("signaux_bodacc")), "alerte": bool(p.get("alerte_difficulte")), "presse": presse or [],
        "statut_sirene": p.get("statut_sirene") or None, "date_fermeture": str(p.get("date_fermeture") or "")[:10] or None,
        "score": None if score is None else round(score),
        "maj": {"entreprise": str(p.get("entreprise_derniere_maj") or "")[:10] or None,
                "bodacc": str(p.get("bodacc_derniere_maj") or "")[:10] or None,
                "inpi": (inpi or {}).get("lu_le")},
    }


def _prospect_depuis_export(e: dict) -> dict:
    """Une entreprise de l'export PRSimmo, au format d'une ligne de `prospects`."""
    bodacc = []
    for s in e.get("sig") or []:
        if s.get("k") == "bodacc":
            m = re.match(r"^(.*?)(?: \((\d{4})\))?$", s.get("t", ""))
            bodacc.append({"libelle": m.group(1), "date": m.group(2) or ""})
    return {"siret": e["siret"], "siren": e["siren"], "denomination": e["nom"], "code_naf": e.get("naf"),
            "activite_precise": e.get("ap"), "secteur_libelle": e.get("act"), "adresse": e.get("adr"), "arrondissement": e.get("arr"),
            "est_siege": e.get("sg"), "latitude": e.get("lat"), "longitude": e.get("lon"), "effectif_estime": e.get("eff"),
            "effectif_entreprise_libelle": e.get("effl"), "score_global": e.get("sc"), "alerte_difficulte": e.get("dif"),
            "signaux_bodacc": bodacc, "date_installation": e.get("inst"),
            "finances_historique_json": {str(a): {"ca": v} for a, v in (e.get("ca") or [])}}


def charger(cle: str, jour: date | None = None) -> dict:
    jour = jour or date.today()
    immeuble = next(a for a in charger_adresses() if a["cle"] == cle)
    rayon = immeuble.get("rayon_m", 500)
    try:
        b = lire_perimetre(immeuble.get("selection_prsimmo"), immeuble.get("sirets") or [])
        fiches = [_fiche(p, b["inpi"].get(p.get("siren")), b["presse"].get(p.get("siren"), []), b["variations"].get(p.get("siren")),
                         immeuble, jour) for p in b["prospects"]]
        trouves = {f["siret"] for f in fiches}
        origine = {"type": "base", "liste": "selection" if b["origine_liste"] == "selection" else "config",
                   "selection": immeuble.get("selection_prsimmo"),
                   "manquants": [s for s in b["sirets_demandes"] if s not in trouves], "message": None}
    except BaseIndisponible as e:
        export = json.loads((DOSSIER_INSTANTANES / f"{cle}.json").read_text(encoding="utf-8"))
        fiches = [_fiche(_prospect_depuis_export(x), None, [], None, immeuble, jour) for x in export["entreprises"]]
        origine = {"type": "instantane", "liste": "export", "selection": immeuble.get("selection_prsimmo"),
                   "date_export": export.get("ref"), "manquants": [], "message": str(e)}
    dans = sorted([f for f in fiches if f["distance_m"] is not None and f["distance_m"] <= rayon], key=lambda f: f["distance_m"])
    hors = [{"nom": f["nom"], "siret": f["siret"], "distance_m": f["distance_m"]} for f in fiches if f not in dans]
    return {
        "immeuble": {k: immeuble[k] for k in ("cle", "libelle", "libelle_court", "adresse_complete", "code_postal", "lat", "lon",
                                              "geocodage", "rayon_m") if k in immeuble},
        "entreprises": dans, "hors_rayon": hors, "origine": origine,
        "genere_le": datetime.now().isoformat(timespec="minutes"), "jour": jour.isoformat(),
        "sources_finances": {"recherche_entreprises": F.date_collecte(F.SRC_RECHERCHE), "inpi": F.date_collecte(F.SRC_INPI)},
    }
