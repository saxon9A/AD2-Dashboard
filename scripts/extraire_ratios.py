"""Extrait du gros fichier PRSimmo ratios_inpi_bce.csv les seules lignes des entreprises des deux immeubles.

    python scripts/extraire_ratios.py "C:/Users/DELL/Documents/repertoire_projets/PRSimmo/data/ratios_inpi_bce.csv"

Résultat : data/ratios_inpi_bce_extrait.csv (quelques centaines de lignes), lu par le site.
"""
import csv
import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RACINE))
from backend.config import FICHIER_RATIOS, charger_adresses  # noqa: E402
from backend.db import BaseIndisponible, lire_perimetre  # noqa: E402

COLONNES = ["siren", "date_cloture_exercice", "chiffre_d_affaires", "resultat_net", "confidentiality", "type_bilan"]

if len(sys.argv) < 2:
    sys.exit(__doc__)
source = Path(sys.argv[1])
sirens = set()
for a in charger_adresses():
    try:
        sirets = lire_perimetre(a["selection_prsimmo"], a["sirets"])["sirets_demandes"]
    except BaseIndisponible:
        sirets = a["sirets"]
    sirens.update(s[:9] for s in sirets)

n = 0
with open(source, encoding="utf-8-sig", newline="") as fe, open(FICHIER_RATIOS, "w", encoding="utf-8", newline="") as fs:
    lecteur = csv.DictReader(fe, delimiter=";")
    ecrivain = csv.writer(fs, delimiter=";")
    ecrivain.writerow(COLONNES)
    for r in lecteur:
        if r.get("siren") in sirens:
            ecrivain.writerow([r.get(c, "") for c in COLONNES])
            n += 1
print(f"{n} lignes pour {len(sirens)} SIREN -> {FICHIER_RATIOS.relative_to(RACINE)}")
