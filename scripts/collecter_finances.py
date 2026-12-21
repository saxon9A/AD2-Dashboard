"""Complète les finances des entreprises des deux immeubles, depuis les API publiques, et les enregistre en local.

    python scripts/collecter_finances.py              # les deux sources
    python scripts/collecter_finances.py --sans-inpi  # seulement l'API Recherche d'entreprises (sans compte)

Ce que fait le script (en lecture seule sur la base PRSimmo) :
  1. lit les SIREN des sélections PRSimmo des deux immeubles (base, sinon config/adresses.json) ;
  2. interroge l'API Recherche d'entreprises (gratuite, sans clé) -> data/recherche_entreprises.json :
     catégorie, forme juridique, tranche d'effectif de l'entreprise, dernier CA et résultat publiés ;
  3. si INPI_USERNAME / INPI_PASSWORD sont dans .env : interroge l'API INPI / RNE -> data/inpi_bilans.json :
     capital social et TOUS les bilans saisis (CA, résultat, effectif déclaré), mêmes règles que PRSimmo
     (src/ingestion/inpi_client.py) : comptes consolidés (K) écartés, un seul jeton pour toute la collecte.

Le mot de passe INPI n'est jamais affiché. En cas de refus (403) ou de limite atteinte (429), le script s'arrête
proprement et garde ce qu'il a déjà collecté : relancez-le plus tard, il reprend là où il s'est arrêté.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import time
from datetime import date
from pathlib import Path

import requests
from dotenv import load_dotenv

RACINE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RACINE))
load_dotenv(RACINE / ".env")

from backend.config import FICHIER_INPI, FICHIER_RECHERCHE, charger_adresses  # noqa: E402
from backend.db import BaseIndisponible, lire_perimetre  # noqa: E402

API_RECHERCHE = "https://recherche-entreprises.api.gouv.fr/search"
API_INPI = "https://registre-national-entreprises.inpi.fr/api"
PAUSE = 0.5

# Codes des liasses fiscales (repris de PRSimmo, src/ingestion/inpi_client.py)
CA = {"C": [("m3", "FJ")]}
CA_SIMPLIFIE = [("m1", c) for c in ("209", "215", "217", "210", "214", "218")]
RESULTAT = {"C": [("m1", "HN"), ("m1", "DI")], "S": [("m1", "310"), ("m3", "136")]}
EFFECTIF = {"C": ("m1", "YP"), "S": ("m1", "376")}


class Arret(Exception):
    """Limite ou refus de l'API : on arrête et on garde ce qui est collecté."""


def lire_json(chemin: Path) -> dict:
    try:
        return json.loads(chemin.read_text(encoding="utf-8"))
    except (FileNotFoundError, ValueError):
        return {}


def ecrire_json(chemin: Path, contenu: dict) -> None:
    tmp = chemin.with_suffix(".tmp")
    tmp.write_text(json.dumps(contenu, ensure_ascii=False, indent=1), encoding="utf-8")
    tmp.replace(chemin)


def sirens_des_immeubles() -> list[str]:
    sirens = set()
    for a in charger_adresses():
        try:
            r = lire_perimetre(a["selection_prsimmo"], a["sirets"])
            sirets = r["sirets_demandes"]
            print(f"- {a['libelle_court']} : {len(sirets)} établissements (base PRSimmo)")
        except BaseIndisponible as e:
            sirets = a["sirets"]
            print(f"- {a['libelle_court']} : base injoignable ({e}), liste de config/adresses.json ({len(sirets)})")
        sirens.update(s[:9] for s in sirets if s)
    return sorted(sirens)


# ---------- API Recherche d'entreprises ----------
def recherche(siren: str) -> dict | None:
    r = requests.get(API_RECHERCHE, params={"q": siren, "per_page": 1}, timeout=20)
    if r.status_code in (403, 429):
        raise Arret(f"API Recherche d'entreprises : {r.status_code}")
    r.raise_for_status()
    for e in r.json().get("results", []):
        if e.get("siren") != siren:
            continue
        fin = {}
        for annee, v in (e.get("finances") or {}).items():
            fin[annee] = {"ca": v.get("ca"), "resultat_net": v.get("resultat_net")}
        return {"categorie": e.get("categorie_entreprise"), "nature_juridique": e.get("nature_juridique"),
                "date_creation": e.get("date_creation"), "tranche_effectif_entreprise": e.get("tranche_effectif_salarie"),
                "annee_tranche": e.get("annee_tranche_effectif_salarie"),
                "nb_etablissements_ouverts": e.get("nombre_etablissements_ouverts"), "finances": fin}
    return None


def collecter_recherche(sirens: list[str]) -> None:
    contenu = lire_json(FICHIER_RECHERCHE) or {}
    ent = contenu.get("entreprises") or {}
    ok = 0
    print(f"\nAPI Recherche d'entreprises : {len(sirens)} SIREN")
    try:
        for s in sirens:
            d = recherche(s)
            if d:
                ent[s] = d
                ok += 1
            time.sleep(PAUSE)
    except Arret as e:
        print(f"  Arrêt : {e}. Ce qui est collecté est gardé.")
    ecrire_json(FICHIER_RECHERCHE, {"source": "API Recherche d'entreprises (recherche-entreprises.api.gouv.fr)",
                                    "collecte_le": date.today().isoformat(), "entreprises": ent})
    print(f"  {ok} entreprises mises à jour -> {FICHIER_RECHERCHE.relative_to(RACINE)}")


# ---------- API INPI / RNE ----------
def jeton_inpi() -> str | None:
    u, p = os.environ.get("INPI_USERNAME"), os.environ.get("INPI_PASSWORD")
    if not u or not p:
        return None
    r = requests.post(f"{API_INPI}/sso/login", json={"username": u, "password": p}, timeout=20)
    if r.status_code != 200:
        raise Arret(f"connexion INPI refusée ({r.status_code}) : vérifiez INPI_USERNAME / INPI_PASSWORD")
    return r.json()["token"]


def _valeur(pages, champ, code):
    for page in pages:
        for l in page.get("liasses", []):
            if l.get("code") == code:
                try:
                    return int(l[champ])
                except (KeyError, ValueError, TypeError):
                    return None
    return None


def _premiere(pages, liste):
    for champ, code in liste:
        v = _valeur(pages, champ, code)
        if v is not None:
            return v
    return None


def bilan(b: dict) -> dict:
    ident = (((b.get("bilanSaisi") or {}).get("bilan") or {}).get("identite") or {})
    tb = ident.get("codeTypeBilan")
    pages = (((b.get("bilanSaisi") or {}).get("bilan") or {}).get("detail") or {}).get("pages") or []
    if tb == "S":
        vals = [_valeur(pages, c, k) for c, k in CA_SIMPLIFIE]
        ca = sum(v for v in vals if v is not None) if any(v is not None for v in vals) else None
    else:
        ca = _premiere(pages, CA.get(tb, []))
    eff = EFFECTIF.get(tb)
    return {"annee": str(b.get("dateCloture") or "")[:4], "date_cloture": b.get("dateCloture"), "type_bilan": tb,
            "chiffre_affaires": ca, "benefice_perte": _premiere(pages, RESULTAT.get(tb, [])),
            "effectif_declare": _valeur(pages, *eff) if eff else None,
            "duree_exercice_mois": ident.get("dureeExerciceN"), "confidentialite": b.get("confidentiality")}


def inpi(siren: str, entetes: dict) -> dict | None:
    sortie = {"capital_social": None, "historique": []}
    r = requests.get(f"{API_INPI}/companies/{siren}", headers=entetes, timeout=20)
    if r.status_code in (403, 429):
        raise Arret(f"INPI : {r.status_code}")
    if r.status_code == 404:
        return None
    r.raise_for_status()
    try:
        sortie["capital_social"] = r.json()["formality"]["content"]["personneMorale"]["identite"]["description"]["montantCapital"]
    except (KeyError, TypeError):
        pass
    time.sleep(PAUSE)
    r = requests.get(f"{API_INPI}/companies/{siren}/attachments", headers=entetes, timeout=30)
    if r.status_code in (403, 429):
        raise Arret(f"INPI : {r.status_code}")
    if r.status_code == 200:
        bilans = [b for b in r.json().get("bilansSaisis", [])
                  if (((b.get("bilanSaisi") or {}).get("bilan") or {}).get("identite") or {}).get("codeTypeBilan") != "K"]
        sortie["historique"] = [bilan(b) for b in bilans]
    return sortie


def collecter_inpi(sirens: list[str], forcer: bool) -> None:
    try:
        jeton = jeton_inpi()
    except Arret as e:
        print(f"\nINPI : {e}")
        return
    if not jeton:
        print("\nINPI : INPI_USERNAME / INPI_PASSWORD absents de .env, étape ignorée.")
        return
    contenu = lire_json(FICHIER_INPI) or {}
    ent = contenu.get("entreprises") or {}
    a_faire = [s for s in sirens if forcer or s not in ent]
    print(f"\nAPI INPI / RNE : {len(a_faire)} SIREN à interroger ({len(sirens) - len(a_faire)} déjà collectés)")
    entetes = {"Authorization": f"Bearer {jeton}"}
    n = 0
    try:
        for s in a_faire:
            d = inpi(s, entetes)
            if d is not None:
                ent[s] = d
                n += 1
                print(f"  {s} : {len(d['historique'])} bilan(s)")
            time.sleep(PAUSE)
    except Arret as e:
        print(f"  Arrêt : {e}. Relancez plus tard, le script reprendra.")
    finally:
        ecrire_json(FICHIER_INPI, {"source": "API INPI / RNE (registre-national-entreprises.inpi.fr)",
                                   "collecte_le": date.today().isoformat(), "entreprises": ent})
    print(f"  {n} entreprises collectées -> {FICHIER_INPI.relative_to(RACINE)}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--sans-inpi", action="store_true", help="ne pas interroger l'INPI")
    ap.add_argument("--forcer", action="store_true", help="réinterroger l'INPI même pour les SIREN déjà collectés")
    args = ap.parse_args()
    print("SIREN des deux immeubles :")
    liste = sirens_des_immeubles()
    collecter_recherche(liste)
    if not args.sans_inpi:
        collecter_inpi(liste, args.forcer)
    print("\nTerminé. Relancez le site (ou le bouton « Relire la base ») pour voir les nouvelles données.")
