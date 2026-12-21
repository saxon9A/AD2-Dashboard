"""Vérifie que le site lit bien la base PRSimmo (en lecture seule), sans jamais afficher DATABASE_URL.

    python scripts/verifier_connexion.py
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from backend.config import charger_adresses  # noqa: E402
from backend.db import BaseIndisponible, tester  # noqa: E402
from backend.donnees import charger  # noqa: E402

try:
    t = tester()
except BaseIndisponible as e:
    sys.exit(f"ÉCHEC : {e}")
print(f"Connexion OK (lecture seule) · {t['prospects']} établissements dans prospects")
print("Tables : " + ", ".join(f"{k} {'oui' if v else 'non'}" for k, v in t.items() if k != "prospects"))
for a in charger_adresses():
    d = charger(a["cle"])
    avec = sum(1 for e in d["entreprises"] if any(x["ca"] is not None for x in e["finances"]))
    multi = sum(1 for e in d["entreprises"] if sum(x["ca"] is not None for x in e["finances"]) >= 2)
    print(f"- {a['libelle_court']} : {len(d['entreprises'])} dans le rayon, {len(d['hors_rayon'])} au-delà · "
          f"origine {d['origine']['type']} · finances {avec} (dont {multi} sur plusieurs années)")
