"""Historique financier (chiffre d'affaires, résultat net) d'une entreprise, fusionné depuis toutes les sources disponibles.

Pour chaque exercice, on garde UNE valeur, prise dans la meilleure source qui la donne :
  1. INPI / RNE, bilans déposés : cache PRSimmo (table inpi_finances_cache) puis data/inpi_bilans.json ;
  2. INPI-BCE, ratios financiers (data/ratios_inpi_bce_extrait.csv, extrait du fichier de PRSimmo) ;
  3. API Recherche d'entreprises (data/recherche_entreprises.json, puis la colonne finances_historique_json de PRSimmo).
Règles reprises de PRSimmo : les comptes consolidés du groupe (bilan de type K) ne sont jamais retenus ; à année égale,
les comptes complets (C) passent avant les simplifiés (S). Un chiffre d'affaires à 0 dans un bilan « partiellement
confidentiel » n'est pas un vrai zéro : il est laissé vide. Chaque exercice indique sa source.
"""
from __future__ import annotations

import csv
import json
from functools import lru_cache

from .config import FICHIER_INPI, FICHIER_RATIOS, FICHIER_RECHERCHE

SRC_INPI = "INPI, bilans déposés"
SRC_RATIOS = "INPI-BCE, ratios financiers"
SRC_RECHERCHE = "API Recherche d'entreprises"
PRIORITE = {SRC_INPI: 0, SRC_RATIOS: 1, SRC_RECHERCHE: 2}
RANG_TYPE = {"C": 0, "S": 1, "": 2}


def _nombre(v):
    try:
        if v is None or v == "":
            return None
        x = float(v)
        return None if x != x else x
    except (TypeError, ValueError):
        return None


@lru_cache(maxsize=1)
def _ratios() -> dict[str, list[dict]]:
    sortie: dict[str, list[dict]] = {}
    if not FICHIER_RATIOS.exists():
        return sortie
    with open(FICHIER_RATIOS, encoding="utf-8-sig") as f:
        for r in csv.DictReader(f, delimiter=";"):
            sortie.setdefault(r["siren"], []).append(r)
    return sortie


@lru_cache(maxsize=1)
def _fichier_json(chemin: str) -> dict:
    try:
        with open(chemin, encoding="utf-8") as f:
            return json.load(f)
    except (FileNotFoundError, ValueError):
        return {}


def recherche_entreprises(siren: str) -> dict:
    return (_fichier_json(str(FICHIER_RECHERCHE)).get("entreprises") or {}).get(siren) or {}


def date_collecte(source: str) -> str | None:
    chemin = {SRC_RECHERCHE: FICHIER_RECHERCHE, SRC_INPI: FICHIER_INPI}[source]
    return _fichier_json(str(chemin)).get("collecte_le")


def _candidats_inpi(historique: list) -> list[dict]:
    out = []
    for h in historique or []:
        if not isinstance(h, dict):
            continue
        tb = str(h.get("type_bilan") or "").strip().upper()
        if tb == "K":
            continue
        try:
            annee = int(str(h.get("annee") or h.get("date_cloture") or "")[:4])
        except ValueError:
            continue
        confid = "confidentiel" in str(h.get("confidentialite") or "").lower()
        ca = _nombre(h.get("chiffre_affaires"))
        if confid and ca == 0:
            ca = None
        out.append({"annee": annee, "ca": ca, "resultat": _nombre(h.get("benefice_perte")), "source": SRC_INPI,
                    "type_bilan": tb, "date_cloture": str(h.get("date_cloture") or "")[:10] or None,
                    "duree_mois": _nombre(h.get("duree_exercice_mois")), "confidentiel": confid})
    return out


def _candidats_ratios(siren: str) -> list[dict]:
    out = []
    for r in _ratios().get(siren, []):
        tb = (r.get("type_bilan") or "").strip().upper()
        if tb == "K":
            continue
        confid = "confidentiel" in (r.get("confidentiality") or "").lower()
        ca = _nombre(r.get("chiffre_d_affaires"))
        if confid and ca == 0:
            ca = None
        out.append({"annee": int(r["date_cloture_exercice"][:4]), "ca": ca, "resultat": _nombre(r.get("resultat_net")),
                    "source": SRC_RATIOS, "type_bilan": tb, "date_cloture": r["date_cloture_exercice"][:10], "duree_mois": None,
                    "confidentiel": confid})
    return out


def _candidats_recherche(finances: dict | None) -> list[dict]:
    out = []
    for annee, v in (finances or {}).items():
        if not isinstance(v, dict):
            continue
        try:
            a = int(annee)
        except ValueError:
            continue
        out.append({"annee": a, "ca": _nombre(v.get("ca")), "resultat": _nombre(v.get("resultat_net")), "source": SRC_RECHERCHE,
                    "type_bilan": "", "date_cloture": None, "duree_mois": None, "confidentiel": False})
    return out


def historique(siren: str, inpi_base: dict | None, historique_prospect) -> list[dict]:
    """Exercices du plus ancien au plus récent : {annee, ca, resultat, source, type_bilan, date_cloture, duree_mois, confidentiel}."""
    inpi_fichier = (_fichier_json(str(FICHIER_INPI)).get("entreprises") or {}).get(siren) or {}
    candidats = (_candidats_inpi((inpi_base or {}).get("historique")) + _candidats_inpi(inpi_fichier.get("historique"))
                 + _candidats_ratios(siren)
                 + _candidats_recherche(recherche_entreprises(siren).get("finances"))
                 + _candidats_recherche(historique_prospect if isinstance(historique_prospect, dict) else None))
    par_annee: dict[int, dict] = {}
    for c in candidats:
        if c["ca"] is None and c["resultat"] is None:
            continue
        cle = (PRIORITE[c["source"]], RANG_TYPE.get(c["type_bilan"], 2), -(int((c["date_cloture"] or "0000")[:4]) or 0))
        actuel = par_annee.get(c["annee"])
        if actuel is None or cle < actuel["_cle"]:
            par_annee[c["annee"]] = {**c, "_cle": cle}
    # Compléter une valeur manquante (CA ou résultat) par la source suivante, en le signalant
    for a, choisi in par_annee.items():
        for champ in ("ca", "resultat"):
            if choisi[champ] is None:
                for c in sorted((x for x in candidats if x["annee"] == a and x[champ] is not None),
                                key=lambda x: PRIORITE[x["source"]]):
                    choisi[champ] = c[champ]
                    choisi[f"source_{champ}"] = c["source"]
                    break
    return [{k: v for k, v in par_annee[a].items() if k != "_cle"} for a in sorted(par_annee)]


def capital_social(inpi_base: dict | None, siren: str):
    v = (inpi_base or {}).get("capital_social")
    if v is None:
        v = ((_fichier_json(str(FICHIER_INPI)).get("entreprises") or {}).get(siren) or {}).get("capital_social")
    return _nombre(v)
