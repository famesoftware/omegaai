# Étapes exactes pour Steve — connecter son compte Canva personnel à OMEGA AI

**Date :** 8 décembre 2026
**Principe :** Steve n'envoie JAMAIS un mot de passe ni une clé en chat.
Le secret Canva va en secret du Worker (Kit1), jamais dans le code ni dans GitHub.

## Étape 1 — Créer l'app OMEGA AI dans Canva (5 minutes, une seule fois)

1. Aller sur https://www.canva.com/developers/apps (se connecter avec le
   compte Canva personnel de Steve).
2. Cliquer **Create an app**.
   - Nom : `OMEGA AI`
   - **Who can use your app?** : **Public app**.
3. **Outside Canva → Start integrating** → activer **Canva REST APIs**.
4. **Outside Canva → Configuration → Credentials** :
   - Noter le **Client ID**.
   - Cliquer **Generate secret** → le secret n'est montré qu'**une seule fois**.
     Le copier aussitôt et le transmettre à Kit1 **par le canal sécurisé du
     Worker** (`wrangler secret put CANVA_CLIENT_SECRET`), jamais en chat,
     jamais par courriel.
5. **Scopes** (cocher dans le portail) :
   `design:content:read`, `design:content:write`, `design:meta:read`,
   `design:meta:write`, `asset:read`, `asset:write`, `folder:read`,
   `folder:write`, `brandtemplate:meta:read`, `brandtemplate:content:read`,
   `profile:read`, `openid`, `profile`.
6. **Redirect URLs** — URL 1, à saisir telle quelle :
   `https://fame-server.thastevefame.workers.dev/api/omega/canva/oauth/callback`

## Étape 2 — Kit1 met les secrets et livre les routes (backend)

Kit1 met `CANVA_CLIENT_ID` et `CANVA_CLIENT_SECRET` en secrets du Worker,
puis livre les 12 routes de `spec-serveur-canva.md`
(`/api/omega/canva/status`, `/auth/start`, `/oauth/callback`, `/disconnect`,
`/designs`, `/exports`, `/assets/upload`, `/brand-templates`, `/autofills`).
Tant que ces routes ne sont pas en ligne, OMEGA AI affiche
« Compte Canva non connecté » — c'est normal, pas une erreur.

## Étape 3 — Steve autorise son compte dans OMEGA AI (1 minute)

1. Ouvrir OMEGA AI et se connecter (compte créateur, double PIN).
2. Cliquer **« Connecter Canva »**.
3. Sur canva.com, se connecter avec le compte Canva personnel et cliquer
   **Autoriser** pour les scopes listés (designs, assets, dossiers, modèles
   de marque, profil).
4. Retour automatique dans OMEGA AI : badge **« Canva connecté »**.

## Étape 4 — Vérifier (1 minute)

1. Dans OMEGA AI, demander : « Liste mes designs Canva ».
   → la liste du compte personnel de Steve s'affiche.
2. Demander : « Crée un post Canva "Test OMEGA" ».
   → OMEGA AI renvoie le lien **« Ouvrir dans Canva »** ; le design est
   visible dans le compte Canva de Steve, éditable dans l'éditeur Canva.
3. Demander l'export en JPG → bouton **« ↓ Télécharger »** dans OMEGA AI.

## Déconnexion (à tout moment)

Dans OMEGA AI : **« Déconnecter Canva »** → le jeton est révoqué chez
Canva et supprimé du serveur. On peut aussi révoquer l'accès dans Canva :
Paramètres → Applications connectées → OMEGA AI → Révoquer.

## Ce que Steve ne doit PAS faire

- Ne pas envoyer son mot de passe Canva ni le client secret en chat, par
  courriel ou dans GitHub.
- Ne pas utiliser la connexion Canva de Muse pour OMEGA AI : c'est une
  connexion distincte, propre à Muse, que le Worker ne peut pas réutiliser.
- Ne pas créer une service app : elle agit au nom de l'app, pas du compte
  personnel de Steve, et ses requêtes consomment un pool de crédits payants.
