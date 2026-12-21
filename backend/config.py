"""Chemins, familles de secteurs et tranches d'effectif (repris de PRSimmo)."""
from __future__ import annotations

import json
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
DATA = RACINE / "data"
FICHIER_ADRESSES = RACINE / "config" / "adresses.json"
FICHIER_NAF = DATA / "naf_domaines.json"
FICHIER_RATIOS = DATA / "ratios_inpi_bce_extrait.csv"           # extrait de ratios_inpi_bce.csv (dossier PRSimmo)
FICHIER_RECHERCHE = DATA / "recherche_entreprises.json"          # API Recherche d'entreprises (scripts/collecter_finances.py)
FICHIER_INPI = DATA / "inpi_bilans.json"                         # API INPI / RNE (scripts/collecter_finances.py)
DOSSIER_INSTANTANES = DATA / "instantanes"
DOSSIER_FRONT = RACINE / "frontend" / "dist"

# Familles de secteurs de la carte PRSimmo (src/webapp/static/index_main.js, CR_SECTEURS) : ordre de CLASSEMENT
FAMILLES = [
    ("Finance", ["finance", "fintech", "assurance", "comptable", "immobilier"]),
    ("Conseil", ["conseil_gestion_entreprise", "juridique", "ressources_humaines_interim", "administratif_soutien",
                 "architecture_ingenierie", "recherche_developpement", "securite_enquete"]),
    ("Tech", ["informatique", "telecommunications", "electronique_machines"]),
    ("Média", ["edition_audiovisuel", "medias_presse", "marketing_communication", "design_creation", "arts_spectacles",
               "evenementiel", "imprimerie", "art_antiquites"]),
    ("Santé", ["sante", "pharmacie_medical", "chimie_pharmacie", "veterinaire", "action_sociale", "cosmetique_parfumerie"]),
]
MOTS_FAMILLES = [
    ("Finance", r"financ|assur|banque|bancaire|immobili|comptab|courtage|gestion de portefeuille|fonds"),
    ("Conseil", r"conseil|juridi|avocat|ing[ée]nier|architect|recherche|audit|int[ée]rim|recrut|ressources humaines"),
    ("Tech", r"informati|logiciel|num[ée]rique|t[ée]l[ée]com|programm|[ée]lectron|data|internet"),
    ("Média", r"m[ée]dia|[ée]dition|audiovis|publicit|communicat|presse|spectacle|design|cin[ée]ma|production|[ée]v[ée]nement"),
    ("Santé", r"sant[ée]|pharma|m[ée]dic|h[ôo]pital|clinique|v[ée]t[ée]rin|cosm[ée]t|param[ée]dic"),
]

# Tranches d'effectif Sirene (code -> bornes, libellé)
TRANCHES = {
    "00": (0, 0, "0 salarié"), "01": (1, 2, "1 ou 2 salariés"), "02": (3, 5, "3 à 5 salariés"), "03": (6, 9, "6 à 9 salariés"),
    "11": (10, 19, "10 à 19 salariés"), "12": (20, 49, "20 à 49 salariés"), "21": (50, 99, "50 à 99 salariés"),
    "22": (100, 199, "100 à 199 salariés"), "31": (200, 249, "200 à 249 salariés"), "32": (250, 499, "250 à 499 salariés"),
    "41": (500, 999, "500 à 999 salariés"), "42": (1000, 1999, "1 000 à 1 999 salariés"), "51": (2000, 4999, "2 000 à 4 999 salariés"),
    "52": (5000, 9999, "5 000 à 9 999 salariés"), "53": (10000, 20000, "10 000 salariés et plus"),
}
# PRSimmo stocke le MILIEU de la tranche (effectif_estime) : on retrouve la tranche exacte à partir de ce milieu
MILIEU_VERS_TRANCHE = {round((a + b) / 2): code for code, (a, b, _) in TRANCHES.items() if b}

NATURES_JURIDIQUES = {
    "5202": "SNC", "5499": "SARL", "5599": "SA à conseil d'administration", "5699": "SA à directoire", "5710": "SAS",
    "5720": "SASU", "5800": "Société européenne (SE)", "5485": "EURL", "6540": "SCI",
}
CATEGORIES = {"PME": "PME", "ETI": "Entreprise de taille intermédiaire", "GE": "Grande entreprise"}

COLONNES_INTERDITES = {"dirigeants_json", "email", "telephone", "note", "linkedin", "lusha"}


def charger_adresses() -> list[dict]:
    with open(FICHIER_ADRESSES, encoding="utf-8") as f:
        return json.load(f)["adresses"]
