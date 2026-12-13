# Connexion GitHub complète — OMEGA AI

Ordre de Steve, 13 décembre 2026 : connexion complète OMEGA AI à son compte
GitHub. Steve s'occupe des serveurs lui-même.

## Fait côté OMEGA AI (ce dépôt)

- `assets/js/omega-github.js` : panneau GitHub dans la console (interface de
  travail, après connexion OMEGA AI), bouton « Connecter GitHub », état
  connecté / non connecté, bouton « Déconnecter GitHub », liste des dépôts.
- État lu depuis `GET https://fame-server.thastevefame.workers.dev/api/omega/github/status`
  avec l'en-tête de session OMEGA AI habituel.
- Connexion : redirection vers `/api/omega/github/connect`.
  Déconnexion : `POST /api/omega/github/disconnect`.
- Lecture dépôts / issues / commits via les routes serveur
  `/api/omega/github/repos|issues|commits`, organisations
  `thefamecorporation` et `r3rproduction` seulement. Repli lecture publique
  `api.github.com` sans jeton tant que le serveur ne répond pas.
- Aucun jeton GitHub dans le navigateur, aucun champ pour coller un jeton,
  aucun secret dans ce dépôt. Textes FR et EN séparés.
- Tests du module (mock fetch) : 8/8.

## Reste à Steve, côté serveur

1. Créer l'OAuth App sur github.com/settings/developers : nom
   `OMEGA AI Fame Software`, page d'accueil
   `https://thefamecorporation.github.io/omega-ai/`, callback exact
   `https://fame-server.thastevefame.workers.dev/api/omega/github/callback`.
2. Poser les secrets dans le Worker Cloudflare `fame-server` :
   `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_TOKEN_ENCRYPTION_KEY`.
   Jamais dans le chat, le code, GitHub ou un courriel.
3. Routes serveur `/api/omega/github/connect`, `/callback`, `/status`,
   `/disconnect`, `/repos`, `/issues`, `/commits` — écriture seulement avec
   session OMEGA AI vérifiée et rôle `owner`, aucune suppression.
4. Régler le rôle `owner` du compte de Steve côté serveur.

État constaté le 13 déc. 2026 : `/api/omega/github/status` répond
`connected: false`, `mode: not_configured`. La connexion complète n'est donc
pas terminée tant que les étapes serveur de Steve ne sont pas faites.
