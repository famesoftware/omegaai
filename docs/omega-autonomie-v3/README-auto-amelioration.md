# OMEGA AI — Auto-amélioration des modules + file de tâches autonome

Lot 3/4 du travail autonome OMEGA AI (9 déc. 2026, Steve).
Dépôt : `thefamecorporation/omega-ai` — site https://thefamecorporation.github.io/omega-ai/

## Fichiers

| Fichier | Rôle |
|---|---|
| `assets/js/omega-self-improve.js` v1.0.0 | OMEGA AI mesure ses propres modules et applique seul les réglages sûrs |
| `assets/js/omega-task-queue.js` v1.0.0 | File de tâches autonome persistante, priorités, tentatives, escalade |
| `tests/test-omega-self-improve.js` | Tests Node — **82/82 OK** |
| `tests/test-omega-task-queue.js` | Tests Node — **76/76 OK** |

Tests : `node tests/test-omega-self-improve.js` et `node tests/test-omega-task-queue.js`.
Zéro réseau, zéro clé, zéro secret dans les tests comme dans les modules.

## (a) omega-self-improve.js v1.0.0

**Mesure (lecture seule) :**
- taille + temps de chargement de chaque module JS (`PerformanceResourceTiming`,
  ou `registerModule()` manuel) ;
- taux de compression **réel** : ratio mesuré sur échantillon
  (`CompressionStream` / deflate) ou statistiques de FameCompression ;
- taux de cache **réel** : hits / (hits + misses) lu dans `FameCache.stats()`.

**Réglages sûrs, dans des bornes strictes (jamais dépassées) :**

| Réglage | Défaut | Bornes | Règle |
|---|---|---|---|
| TTL cache | 10 min | 5 – 30 min | +5 min si taux ≥ 80 %, −5 min si taux < 40 % ; jamais allongé si risque de données périmées |
| Qualité compression | 0,80 | 0,50 – 0,95 | −0,05 si ratio > 0,50 ; +0,05 si ratio < 0,30 |
| Taille des lots ZIP | 10 | 5 – 50 | +5 si < 50 ms/fichier ; −5 si > 300 ms/fichier |

**Sécurité :** chaque changement est validé (`validateChange`), appliqué puis
vérifié par lecture de contrôle, avec **retour en arrière automatique** en cas
d'échec. Un réglage hors bornes, sans raison, ou incohérent est refusé et
journalisé. **Jamais de suppression de fichier sans validation :**
`requestDeletion()` refuse tant que `validated === true` ET
`humanApproved === true` ne sont pas réunis — et même alors, le module
n'exécute rien : il enregistre seulement la demande approuvée, pour
exécution humaine.

**Journal avant / après :** mémoire (100 dernières entrées) + localStorage
borné (`omega-self-improve-journal-v1`) + envoi sur Drive quand OmegaDrive
est connecté (dossier « OMEGA AI », fichier `ameliorations-AAAA-MM-JJ-HHmmss.json`).

## (b) omega-task-queue.js v1.0.0

**File persistante :** localStorage (`omega-task-queue-v1`) + IndexedDB
(meilleur effort) + sauvegarde JSON sur Drive quand OmegaDrive est connecté
(dossier « OMEGA AI », fichier `file-taches-AAAA-MM-JJ-HHmmss.json`).

**Règles :**
- Priorités P0 > P1 > P2, FIFO à priorité égale (ordre d'arrivée déterministe,
  même pour des tâches créées dans la même milliseconde).
- **Une seule tâche à la fois** ; battement toutes les 5 s (`start()` / `stop()`),
  seulement quand OMEGA AI est ouvert.
- **3 tentatives maximum**, délai croissant 1 s / 2 s / 4 s (plafond 60 s).
- Après 3 échecs : **escalade vers Kit2** (niveau 1 : journal + événement
  `omega-task:escalated` + sauvegarde Drive). Si la tâche est remise en file
  et échoue encore 3 fois : **escalade vers Steve** (niveau 2). La tâche
  escaladée n'est jamais supprimée ; seul un humain la remet en file (`requeue()`).
- **Refus des secrets :** un payload contenant `password`, `token`, `pin`,
  `api_key`, etc. (même imbriqué) est refusé à la mise en file.
- Au-delà de 200 tâches, seules les plus anciennes **terminées** sont purgées —
  jamais une tâche en attente, en cours ou escaladée.

## Intégration (index.html)

Charger **après** les modules mesurés et OmegaDrive :

```html
<script src="assets/js/fame-cache.js" defer></script>
<script src="assets/js/fame-compression.js" defer></script>
<script src="assets/js/fame-zip.js" defer></script>
<script src="assets/js/omega-drive.js" defer></script>
<script src="assets/js/omega-self-improve.js" defer></script>
<script src="assets/js/omega-task-queue.js" defer></script>
<script>
  OmegaTaskQueue.registerHandler("amelioration", function (task) {
    return OmegaSelfImprove.runCycle({ sampleText: task.payload.sample || "" });
  });
  OmegaTaskQueue.enqueue({ type: "amelioration", title: "Cycle d'auto-amélioration",
    priority: "P2", payload: {} });
  OmegaTaskQueue.start();
</script>
```

Sans `fame-cache.js`, `fame-compression.js` ou `omega-drive.js`, les deux
modules dégradent gracieusement : ils mesurent ce qu'ils peuvent et
journalisent « module-absent » — ils ne cassent jamais la page.

## Drive

- Compte Drive d'OMEGA AI : **famesoftwaresupport@gmail.com** (Drive de Kit2,
  100 Go), dossier « OMEGA AI », OAuth portée `drive.file` seulement.
- Aucun secret, aucun jeton, aucun mot de passe, aucun PIN dans ces fichiers
  ni dans les journaux / sauvegardes.
- **Limite connue :** OmegaDrive v1.4.0 (`saveText`) écrit dans « OMEGA AI »
  sans sous-dossier. Les journaux portent donc le préfixe `ameliorations-`
  et les sauvegardes de file `file-taches-` dans leur nom, en attendant le
  sous-dossier `ameliorations/` (OmegaDrive v1.5.0, Kit1, ou création manuelle).

## Limites honnêtes

- **Pas de vrai background 24/7, navigateur fermé :** la file ne s'exécute que
  quand OMEGA AI est ouvert (battement de 5 s dans l'onglet). Le vrai
  background exige Worker + file + cron côté Kit1 (serveur Cloudflare).
- Les mesures de chargement ne valent que pour l'onglet ouvert ; les totaux
  ne sont pas centralisés côté serveur.
- Le ratio de compression mesuré est celui de l'échantillon (deflate) ;
  les gains média (WebP / Opus / 720p) restent ceux de FameCompression v2.0.0.
- Les sessions serveur durent 15 min sans endpoint refresh (Kit1) : la file
  locale survit à la fermeture de l'onglet, mais une tâche qui exige le
  serveur échouera tant que la session n'est pas renouvelée.

## Historique

- v1.0.0 — 9 déc. 2026 : création (lot 3/4). Tests 82/82 + 76/76.
  Deux bugs trouvés et corrigés par les tests : `autoDiscover` ignorait les
  URLs avec query string (`?v=…`) ; le FIFO n'était pas déterministe pour
  des tâches créées dans la même milliseconde (ajout d'un `seq` monotone).
