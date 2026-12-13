# OMEGA AI — mémoire synchronisée

Le Worker `worker/memory-api` synchronise un snapshot mémoire entre appareils
connectés au même compte FamePin. Chaque requête vérifie la session auprès de
`fame-server`; l'identité de compte est dérivée du courriel confirmé par ce
serveur, jamais d'un identifiant fourni seul par le navigateur. Les snapshots
sont chiffrés avec AES-GCM avant leur écriture dans D1. Le Worker peut les
déchiffrer pour les renvoyer au navigateur : il s'agit d'un chiffrement au
repos, pas d'un chiffrement de bout en bout.

Les conversations sont limitées aux résumés : le Worker refuse les champs
`text`, `messages` et `entries`. Les préférences marquées personnelles doivent
déjà être chiffrées par le client. Les mises à jour utilisent une version
optimiste; une réponse `409` déclenche une fusion puis une nouvelle tentative.
Les sessions invalides ne peuvent ni lire, ni écrire, ni supprimer une mémoire.

## Configuration initiale Cloudflare

1. Dans Cloudflare, créez une base D1 nommée `omega-memory` et copiez son UUID.
2. Créez un jeton API Cloudflare autorisant Workers Scripts et D1 dans le
   compte qui héberge le Worker.
3. Dans les paramètres Actions du dépôt `famesoftware/omegaai`, ajoutez les
   secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`,
   `OMEGA_MEMORY_D1_DATABASE_ID` et `OMEGA_MEMORY_ENCRYPTION_KEY`.
   Générez la clé de chiffrement hors du dépôt avec
   `openssl rand -base64 32`. Ne la publiez jamais et conservez-la : la perdre
   rend les snapshots déjà stockés indéchiffrables.
4. Lancez **Actions → Deploy OMEGA memory API**. Le Worker utilise
   `https://fame-server.thastevefame.workers.dev` pour valider FamePin et
   autorise uniquement l'origine GitHub Pages OMEGA AI.
5. Dans les variables Actions du dépôt, ajoutez `OMEGA_MEMORY_API_BASE` avec
   l'origine HTTPS affichée par le déploiement (ex.
   `https://omega-memory-api.<sous-domaine>.workers.dev`). Relancez ensuite
   **Deploy OMEGA AI to GitHub Pages** pour injecter l'URL et ajouter uniquement
   cette origine exacte à `connect-src` de la CSP.

Tant que le Worker et `OMEGA_MEMORY_API_BASE` ne sont pas configurés, l'app
garde sa mémoire locale et indique que la synchronisation serveur est
indisponible; elle ne prétend pas avoir synchronisé.
