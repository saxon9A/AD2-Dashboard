"""Tests sans base ni réseau :  python -m pytest -q"""
import sys
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from backend import finances as F  # noqa: E402
from backend.donnees import echeance_triennale  # noqa: E402
from scripts.collecter_finances import bilan  # noqa: E402


def test_consolides_ecartes_et_confidentiel():
    h = [{"annee": "2024", "chiffre_affaires": 900, "benefice_perte": 1, "type_bilan": "K"},
         {"annee": "2024", "chiffre_affaires": 0, "benefice_perte": 5, "type_bilan": "C", "confidentialite": "Partiellement confidentiel"},
         {"annee": "2023", "chiffre_affaires": 100, "benefice_perte": -3, "type_bilan": "S"}]
    c = F._candidats_inpi(h)
    assert [x["annee"] for x in c] == [2024, 2023]
    assert c[0]["ca"] is None and c[0]["resultat"] == 5


def test_bilan_inpi_complet_et_simplifie():
    page = lambda l: {"bilanSaisi": {"bilan": {"identite": {"codeTypeBilan": l[0], "dureeExerciceN": 12}, "detail": {"pages": [{"liasses": l[1]}]}}}, "dateCloture": "2024-12-31"}
    c = bilan(page(("C", [{"code": "FJ", "m3": "1000"}, {"code": "HN", "m1": "-20"}, {"code": "YP", "m1": "12"}])))
    assert (c["chiffre_affaires"], c["benefice_perte"], c["effectif_declare"], c["annee"]) == (1000, -20, 12, "2024")
    s = bilan(page(("S", [{"code": "209", "m1": "10"}, {"code": "214", "m1": "5"}, {"code": "136", "m3": "7"}])))
    assert (s["chiffre_affaires"], s["benefice_perte"]) == (15, 7)


def test_echeance_triennale_apres_aujourdhui():
    e = echeance_triennale("2019-03-15", date(2026, 12, 21))
    assert e is not None and e > date(2026, 12, 21) and (e.year - 2019) % 3 == 0
