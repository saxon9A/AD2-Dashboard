# Immeubles · entreprises repérées (PRSimmo)

Site web interactif qui présente, pour deux immeubles, les entreprises installées dans un rayon de 500 m, repérées avec PRSimmo :

- 8 rue de Presbourg, 75116 Paris
- 36 avenue Pierre Ier de Serbie, 75008 Paris

Il sert de support à un rapport de commercialisation : montrer aux propriétaires que BNP Paribas Real Estate connaît déjà les entreprises du quartier.

## Pages

| Page | Contenu |
|---|---|
| Synthèse | chiffres clés, aperçu de la carte, radar des directions et distances, familles de secteurs, tranches d'effectif, échéances, couronnes de distance, chiffres d'affaires, établissements les plus proches |
| Carte interactive | carte OpenStreetMap en plein écran. Survol d'un point : toutes les informations de l'entreprise. Clic : fiche complète. Filtres : rayon, famille, tranche d'effectif, activité (libellé NAF), échéance, sièges, alertes |
| Entreprises | tableau triable avec les mêmes filtres et un export CSV |
| Échéances de bail | prochaine échéance triennale estimée, par semestre |
| Sources et méthode | origine et date de chaque donnée |

Ctrl + K ouvre la recherche rapide (entreprise, page, immeuble).

## Architecture

- `backend/` : API Python (FastAPI). Elle lit la base PRSimmo **en lecture seule**. Elle ne lit jamais les contacts, les dirigeants, les notes, LinkedIn ni Lusha. Elle sert aussi le site construit.
- `frontend/` : site React (Vite) avec Leaflet, Recharts, anime.js et les icônes Lucide.
- `data/` : données publiques enregistrées en local :
  - `ratios_inpi_bce_extrait.csv`, extrait du fichier PRSimmo ;
  - `recherche_entreprises.json`, issu de l'API Recherche d'entreprises ;
  - `inpi_bilans.json`, issu de l'API INPI, créé par le script de collecte ;
  - `instantanes/`, exports PRSimmo de secours si la base ne répond pas.
- `config/adresses.json` : les deux immeubles, avec coordonnées BAN, rayon et nom de la sélection PRSimmo.

Finances : pour chaque exercice, la valeur vient de la meilleure source disponible, dans cet ordre :

1. bilans INPI (cache PRSimmo, puis `inpi_bilans.json`) ;
2. ratios INPI-BCE ;
3. API Recherche d'entreprises.

Les comptes consolidés sont écartés. Chaque exercice indique sa source dans la fiche.

## Lancer en local (Git Bash, Windows)

```bash
cd /c/Users/DELL/Documents/dashboard-commercialisation-immeubles

# 1. Python
python -m venv .venv
source .venv/Scripts/activate
pip install -r requirements.txt

# 2. Secrets : copier le modèle puis y coller DATABASE_URL (et INPI_USERNAME / INPI_PASSWORD) depuis le .env de PRSimmo
cp .env.example .env
python scripts/verifier_connexion.py

# 3. Compléter les finances (API Recherche d'entreprises + INPI)
python scripts/collecter_finances.py

# 4. Construire le site
cd frontend && npm install && npm run build && cd ..

# 5. Démarrer
uvicorn backend.main:app --reload
# -> http://localhost:8000
```

Pour modifier l'interface avec rechargement instantané, lancez `uvicorn backend.main:app --reload` dans un premier terminal, puis `cd frontend && npm run dev` dans un second. Ouvrez ensuite http://localhost:5173.

Tests : `python -m pytest -q`

## Mettre en ligne (Render)

1. Poussez le dossier sur GitHub. Le `.gitignore` exclut `.env`.
2. Sur Render, créez un service « New + → Blueprint » à partir du dépôt. Le fichier `render.yaml` construit l'image Docker.
3. Renseignez `DATABASE_URL`, et `SITE_MOT_DE_PASSE` pour protéger l'accès.
4. Les fichiers de `data/` sont inclus dans l'image. Après une nouvelle collecte de finances, poussez-les puis redéployez.
