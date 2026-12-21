"""Lecture de la base PRSimmo (Supabase / PostgreSQL), en LECTURE SEULE.

- DATABASE_URL vient de l'environnement ou du fichier .env du projet ; elle n'est jamais affichée ni renvoyée par l'API.
- Chaque lecture passe dans une transaction READ ONLY, annulée à la fin : aucune requête ne peut modifier la base.
- Seules des colonnes d'entreprise sont lues : jamais de dirigeants, de coordonnées, de notes ni de contacts.
"""
from __future__ import annotations

import json
import os
import re
from contextlib import contextmanager

from .config import COLONNES_INTERDITES, RACINE

COLONNES_PROSPECTS = [
    "siret", "siren", "denomination", "secteur_libelle", "activite_precise", "code_naf", "est_siege",
    "effectif_estime", "effectif_libelle", "effectif_entreprise_tranche", "effectif_entreprise_libelle", "effectif_source",
    "effectif_millesime", "effectif_entreprise_millesime",
    "arrondissement", "adresse", "latitude", "longitude",
    "score_global", "score_bail", "score_evenements", "score_finances", "score_presse", "finances_direction",
    "alerte_difficulte", "signaux_bodacc", "bodacc_derniere_maj",
    "chiffre_affaires", "resultat_net", "finances_annee", "finances_historique_json", "finances_source",
    "date_installation", "date_installation_source",
    "statut_sirene", "statut_sirene_le", "date_fermeture",
    "entreprise_derniere_maj", "scores_maj",
]


class BaseIndisponible(RuntimeError):
    """La base n'est pas joignable ou DATABASE_URL n'est pas renseignée (message sans aucun secret)."""


def url_base() -> str | None:
    try:
        from dotenv import load_dotenv
        load_dotenv(RACINE / ".env", override=False)
    except ImportError:
        pass
    url = (os.environ.get("DATABASE_URL") or "").strip().strip('"').strip("'")
    return url or None


@contextmanager
def connexion():
    import psycopg2
    import psycopg2.extras

    url = url_base()
    if not url:
        raise BaseIndisponible("DATABASE_URL n'est pas renseignée dans le fichier .env.")
    extra = {}
    if "sslmode=" not in url and not re.search(r"@(localhost|127\.0\.0\.1|\[::1\])[:/]", url):
        extra["sslmode"] = os.getenv("DB_SSLMODE", "require")      # même règle que PRSimmo
    try:
        conn = psycopg2.connect(url, connect_timeout=10, cursor_factory=psycopg2.extras.RealDictCursor, **extra)
    except Exception as e:  # le message de psycopg2 peut contenir l'hôte : on ne le propage pas
        raise BaseIndisponible(f"Connexion à la base impossible ({type(e).__name__}).") from None
    try:
        conn.set_session(readonly=True, autocommit=False)
        yield conn
    finally:
        try:
            conn.rollback()
        finally:
            conn.close()


def _tables(cur) -> set[str]:
    cur.execute("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'")
    return {r["table_name"] for r in cur.fetchall()}


def _colonnes(cur, table: str) -> set[str]:
    cur.execute("SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = %s", (table,))
    return {r["column_name"] for r in cur.fetchall()}


def json_sur(v):
    if v is None or v == "":
        return None
    if isinstance(v, (list, dict)):
        return v
    try:
        return json.loads(v)
    except (TypeError, ValueError):
        return None


def lire_perimetre(nom_selection: str, sirets_secours: list[str]) -> dict:
    """Établissements d'un périmètre et tout ce que la base sait d'eux, en une connexion."""
    with connexion() as conn, conn.cursor() as cur:
        tables = _tables(cur)
        sirets, origine = [], "config"
        if nom_selection and "selections" in tables:
            cur.execute(
                "SELECT i.siret FROM selection_items i WHERE i.selection_id = "
                "(SELECT id FROM selections WHERE nom = %s ORDER BY maj_le DESC LIMIT 1)", (nom_selection,))
            sirets = [r["siret"] for r in cur.fetchall()]
            origine = "selection" if sirets else "config"
        if not sirets:
            sirets = list(sirets_secours)

        dispo = _colonnes(cur, "prospects")
        cols = [c for c in COLONNES_PROSPECTS if c in dispo and c not in COLONNES_INTERDITES]
        cur.execute(f"SELECT {', '.join(cols)} FROM prospects WHERE siret = ANY(%s)", (sirets,))
        prospects = [dict(r) for r in cur.fetchall()]
        sirens = sorted({p["siren"] for p in prospects if p.get("siren")})

        inpi = {}
        if "inpi_finances_cache" in tables and sirens:
            cur.execute("SELECT siren, capital_social, historique_ca_json, fetched_at FROM inpi_finances_cache WHERE siren = ANY(%s)",
                        (sirens,))
            for r in cur.fetchall():
                inpi[r["siren"]] = {"capital_social": r["capital_social"], "historique": json_sur(r["historique_ca_json"]) or [],
                                    "lu_le": str(r["fetched_at"] or "")[:10]}

        variations = {}
        if "variations_finances" in tables and sirens:
            cur.execute("SELECT siren, ca_sens, ca_pct, resultat_sens, resultat_pct FROM variations_finances WHERE siren = ANY(%s)",
                        (sirens,))
            variations = {r["siren"]: dict(r) for r in cur.fetchall()}

        presse = {}
        if "signaux_presse" in tables and sirens:
            # catégorie et date seulement (ni titre, ni lien), comme l'export PRSimmo
            cur.execute(
                "SELECT siren, categorie, LEFT(date_article, 10) AS jour FROM signaux_presse "
                "WHERE siren = ANY(%s) AND statut IN ('valide', 'a_valider') AND doublon_de IS NULL "
                "AND date_article ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}' "
                "AND LEFT(date_article, 10) >= to_char(now() - interval '365 days', 'YYYY-MM-DD') ORDER BY jour DESC",
                (sirens,))
            for r in cur.fetchall():
                if r.get("categorie"):
                    presse.setdefault(r["siren"], []).append({"categorie": r["categorie"], "date": r["jour"]})

    return {"origine_liste": origine, "sirets_demandes": sirets, "prospects": prospects, "inpi": inpi,
            "variations": variations, "presse": presse}


def tester() -> dict:
    with connexion() as conn, conn.cursor() as cur:
        cur.execute("SELECT COUNT(*) AS n FROM prospects")
        n = cur.fetchone()["n"]
        t = _tables(cur)
    return {"prospects": n, **{k: k in t for k in ("selections", "inpi_finances_cache", "variations_finances", "signaux_presse")}}
