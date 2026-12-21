"""API du site et service des pages : uvicorn backend.main:app

- GET /api/immeubles              liste des immeubles
- GET /api/immeubles/{cle}        toutes les entreprises du rayon, avec leurs fiches complètes
- GET /api/sante                  état de la connexion à la base (sans aucun secret)
Le site compilé (frontend/dist) est servi à la racine. Mot de passe facultatif : variable SITE_MOT_DE_PASSE.
"""
from __future__ import annotations

import base64
import os
import secrets
import time
from datetime import date

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles

from .config import DOSSIER_FRONT, charger_adresses
from .db import BaseIndisponible, tester, url_base
from .donnees import charger

app = FastAPI(title="Immeubles · entreprises repérées · PRSimmo", docs_url=None, redoc_url=None)
app.add_middleware(GZipMiddleware, minimum_size=1000)

_CACHE: dict[str, tuple[float, dict]] = {}
DUREE_CACHE = int(os.getenv("DUREE_CACHE_S", "900"))


@app.middleware("http")
async def protection(request: Request, call_next):
    """Mot de passe facultatif (authentification HTTP simple) : actif seulement si SITE_MOT_DE_PASSE est défini."""
    attendu = os.getenv("SITE_MOT_DE_PASSE")
    if attendu and request.url.path != "/api/sante":
        entete = request.headers.get("authorization", "")
        ok = False
        if entete.startswith("Basic "):
            try:
                _, _, mdp = base64.b64decode(entete[6:]).decode("utf-8").partition(":")
                ok = secrets.compare_digest(mdp, attendu)
            except Exception:
                ok = False
        if not ok:
            return Response("Accès réservé.", status_code=401, headers={"WWW-Authenticate": 'Basic realm="Immeubles PRSimmo"'})
    reponse = await call_next(request)
    reponse.headers["X-Content-Type-Options"] = "nosniff"
    reponse.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return reponse


@app.get("/api/immeubles")
def immeubles():
    return [{k: a.get(k) for k in ("cle", "libelle", "libelle_court", "adresse_complete", "lat", "lon", "rayon_m")}
            for a in charger_adresses()]


@app.get("/api/immeubles/{cle}")
def immeuble(cle: str, rafraichir: bool = False):
    if cle not in {a["cle"] for a in charger_adresses()}:
        raise HTTPException(404, "Immeuble inconnu.")
    cle_cache = f"{cle}:{date.today().isoformat()}"
    if not rafraichir and cle_cache in _CACHE and time.time() - _CACHE[cle_cache][0] < DUREE_CACHE:
        return _CACHE[cle_cache][1]
    try:
        donnees = charger(cle)
    except (BaseIndisponible, FileNotFoundError) as e:
        raise HTTPException(503, f"Base PRSimmo injoignable et aucun instantané local : {e}")
    _CACHE[cle_cache] = (time.time(), donnees)
    return donnees


@app.get("/api/sante")
def sante():
    if not url_base():
        return {"base": False, "message": "DATABASE_URL n'est pas renseignée."}
    try:
        return {"base": True, **tester()}
    except BaseIndisponible as e:
        return JSONResponse({"base": False, "message": str(e)})


if DOSSIER_FRONT.exists():
    app.mount("/assets", StaticFiles(directory=DOSSIER_FRONT / "assets"), name="assets")

    @app.get("/{chemin:path}")
    def page(chemin: str):
        fichier = DOSSIER_FRONT / chemin
        if chemin and fichier.is_file() and DOSSIER_FRONT in fichier.resolve().parents:
            return FileResponse(fichier)
        return FileResponse(DOSSIER_FRONT / "index.html")       # routes de l'application (/carte, /entreprises…)
