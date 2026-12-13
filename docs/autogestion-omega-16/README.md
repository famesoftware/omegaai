# Autogestion de l'écosystème via OMEGA AI — 16 sites, calibration ultime

**Date :** 8 décembre 2026 — **Version :** 2.2
**Décision de Steve (8 déc. 2026) :** l'écosystème complet s'autogère via OMEGA AI.
OMEGA AI est le **conducteur** : il reçoit chaque demande, la classe, la route vers
le site spécialiste, suit la file de tâches en background et rend le résultat.
Les 16 sites sont les 16 assistants d'OMEGA AI, chacun avec sa spécialité et ses
tâches propres. Cette décision remplace le principe des 15 cœurs égaux sans chef
(7 déc. 2026) pour l'orchestration uniquement : chaque site garde sa spécialité
unique et continue d'afficher son propre contenu même si OMEGA AI est indisponible.

**Nouveau (8 déc. 2026, v2.2) :** des **assistants AI gratuits** sur les 16 sites,
en background — 6 moteurs gratuits, sans clé, sans compte, sans dépense
(OMEGA ask, LibreTranslate, Wikipédia, Wikidata, DuckDuckGo, résumeur local).

## Fichiers

| Fichier | Rôle |
|---|---|
| `registre-16.json` | Registre des 16 sites : spécialité, tâches propres, outils, responsable, URL en direct (Steve Fame sur `r3rproduction.github.io/stevefame/`, XchanGe sur `thefamecorporation.github.io/xchange/`). |
| `routeur-v2.js` | Routeur : `FameAutogestion.routeTask(type, site)` — 16 sites, 50+ types, mode `local` ou `serveur`, classification d'une demande en langage naturel. |
| `file-taches.js` | File de tâches en background : création, anti-doublon, prise par site, exécution locale, **BLOQUÉ** pour la génération (jamais simulée), escalade après 3 échecs. |
| `omega-conducteur.js` | Conducteur OMEGA AI : `demander(file, routeur, texte)` — classe, route, crée, lance le background, rend le résultat ou dit BLOQUÉ / veto / à qualifier. Balayage quotidien 09 h (16 tâches). |
| `calibration.js` | Calibration de synchronisation ultime : vérifie 100 % de couverture des options, 0 trou, 0 doublon, 16/16 sites, fréquences valides. |
| `inventaire-options.json` | **89 options** de l'écosystème inventoriées, chacune rattachée à un seul site spécialiste et à un seul type (65 local / 24 serveur). |
| `assistants-gratuits.js` | Assistants AI gratuits : 6 moteurs gratuits, un assistant par site, enrichissement des tâches, minuteur background (60 s). |
| `tests/` | `test-autogestion.js` (43), `test-calibration.js` (30), `test-assistants-gratuits.js` (22) — **95/95**. |
| `SPEC-autogestion-omega-16.md` | Spécification complète (architecture, tâches par site, calibration, limites). |
| `spec-serveur-autogestion.md` | Ce que le backend doit livrer (Kit1) : routes, file D1, génération, paiements, prix à décider. |

## Utilisation

```bash
cd ~/workspace/fame-software/autogestion-omega-16
node tests/test-autogestion.js       # 43/43
node tests/test-calibration.js       # 30/30
node tests/test-assistants-gratuits.js  # 22/22
```

```js
const routeur = require('./routeur-v2.js');
const FileTaches = require('./file-taches.js');
const Conducteur = require('./omega-conducteur.js');
const AG = require('./assistants-gratuits.js');
const file = FileTaches.creerFile(localStorage); // ou null sous Node
Conducteur.demander(file, routeur, "Recherche en ligne sur les badges verts");
// -> { statut: "fait", tache, reponse: "Fait par Bunkers OS Zeta : ..." }
Conducteur.demander(file, routeur, "Crée une chanson MP3");
// -> { statut: "bloque", reponse: "BLOQUÉ — /api/omega/generate (type=song) — 404 ..." }
AG.demarrer("xchange", file, routeur, { intervalleMs: 60000 }); // background gratuit
```

Intégration dans un site (une ligne, aucun changement d'interface) :

```html
<script src="assets/js/fame-autogestion.js"></script>
<script>FameAssistantsGratuits.demarrer("xchange", FameTaskQueue.creerFile(localStorage), FameAutogestion);</script>
```

## Calibration ultime (v2.1) — chiffres vérifiés par les tests

- **89 options** inventoriées, **89/89 couvertes = 100 %**, 0 trou, 0 doublon.
- **16/16 sites** couverts (XchanGe 12 options, OMEGA AI 15, Bunkers OS Zeta 6).
- **50+ types** de tâches, un seul spécialiste par type.
- Fréquences calibrées : 60 s (cours, PIN), 1 min (pubs XchanGe), 15 min (sessions
  serveur), 1 h (déconnexion sans utilisation), 09 h (balayage quotidien),
  10 h (publication organique), à chaque chargement (visiteurs, version, auto-sync, fil).
- Ordre de balayage : sécurité (Bunkers) → argent (MarketPulse, WB1) → cohérence
  → contenu → XchanGe en dernier.

## Ce qui est VRAIMENT en background — et ce qui ne l'est pas

- **En background, dès maintenant (navigateur ouvert) :** recherche, vérification
  de liens et de sources, classement du fil, traduction, résumés, préparation de
  publications, vérification des 16 sites, compteurs visiteurs, auto-sync.
- **BLOQUÉ, en attente du backend (Kit1) :** génération MP3/JPG/MP4, hyper-mastering,
  refresh de session, registre d'appareils, rôle owner, session unique, paiements,
  App Connect. La file les crée et les garde ; elle ne les simule jamais.
- **Vrai background 24/7 (navigateur fermé) :** exige le Worker Cloudflare + D1
  (cron + file serveur) — voir `spec-serveur-autogestion.md`. Sans onglet ouvert,
  rien ne tourne côté client : c'est dit tel quel, pas caché.
- **Vétos absolus (jamais levés) :** retraits NDAX, kill switch, journalisation,
  ouverture WB1 aux clients, KYC/AML, verrouillage PIN. Le conducteur les refuse.
- **Règle de Steve :** si une information manque, la section reste vide — jamais
  de texte de remplissage, jamais de donnée inventée.

## Poussé / bloqué (8 déc. 2026, v2.2)

- **Poussé et vérifié :** `thefamecorporation/omega-ai`, commit `fcef8cd0` — `docs/autogestion-omega-16/`
  (système complet : README, SPEC, spec serveur, registre, inventaire) +
  `assets/js/fame-autogestion/` (routeur-v2, file-taches, omega-conducteur, calibration,
  assistants-gratuits) ; puis commit `903b98e` — `assets/js/fame-assistant-gratuit.js`.
  Interface OMEGA AI non touchée (console de chat simple conservée).
- **Poussé et vérifié :** `thefamecorporation/xchange`, commits `1d8a8f5` (modules JS)
  et `8118fb9` (index.html branché : les assistants gratuits démarrent en background,
  minuteur 60 s, après `omega-assistant.js`). Vérifié en direct : `xchange` en 200,
  `assets/js/fame-assistant-gratuit.js` en 200 sur Pages (après délai de déploiement).
- **Poussé et vérifié :** `assets/js/fame-assistant-gratuit.js` dans les 10 dépôts
  `thefamecorporation` (famesoftware, thefamecorporation, r3rproduction, relay,
  marketpulse, business-ultimum, bunkers-os-zeta, wb1, omega-ai, xchange) — vérifié
  par l'API GitHub (200 sur les 10 dépôts). Le branchement (une ligne `<script>`)
  dans les 9 autres sites reste à faire par Kit1/Steve : le module seul expose
  `window.FameAssistantsGratuits`, il ne démarre pas tout seul.
- **Bloqué 403 (`r3rproduction`) :** paquets prêts dans `push-ready-r3r/` (module
  assistant + note d'intégration, un dossier par site : stevefame, famestyle,
  chikas, elpadredelacornus, kingcognacbear, ftn) — à téléverser par navigateur.
- **Backend (Kit1) :** voir `spec-serveur-autogestion.md` — 14 routes, dont
  `/api/tasks`, `/api/omega/generate`, `/api/omega/master`, `/api/accounts/refresh`,
  `/api/devices/register`, `/api/accounts/role`, `/api/visitors/*`, `/api/xchange/*`.

## v2.2 — Connecteurs gratuits intégrés (build écosystème complet, 8 déc. 2026)

- **97 clients connecteurs gratuits** (`../omega-connecteurs-gratuits/`, 4 dossiers :
  musique-video 21, images-design 24, savoir-utilitaires 30, social-productivite 22),
  **91 services uniques** (6 services en double implémentation : openverse,
  musicbrainz, nasa, wikipedia, hacker-news, itunes), **63 utilisables sans clé**,
  **28 avec clé/token gratuit côté serveur**, **2 bloqués pour une nouvelle
  activation** (Last.fm : clé réservée Pro depuis le 1er déc. 2026 ; Pexels :
  nouvelles clés en pause — clients conservés, utilisables avec une clé existante).
- Chaque service est rattaché à son **site spécialiste** (14/16 sites ; wb1 en
  secondaire seulement — frankfurter, coingecko ; omega-ai : aucun, nasa rattaché
  à Bunkers). Registre unifié : `connecteurs-gratuits.json` (généré par
  `../ecosysteme-complet/scripts/integrer-connecteurs.js`).
- **Inventaire : 180 options** (89 + 91), couverture 100 %, 0 trou, 0 doublon
  (`node tests/test-calibration.js` — 38/38). Nouveau type de tâche
  `connecteur-gratuit` (par site) dans `routeur-v2.js`.
- **Bug réel corrigé :** `frankfurter.js` — `taux()` et `historique()` attendaient
  le format v1 (`{rates: {...}}`) alors que la v2 renvoie un tableau de lignes
  `{date, base, quote, rate}` (vérifié en direct le 8 déc. 2026 :
  `/v2/rate/EUR/USD` -> `{"rate":1.0842}`) ; les deux méthodes normalisent
  désormais le tableau v2 (repli v1 conservé).
- **Tests connecteurs :** `../omega-connecteurs-gratuits/tests/` — musique-video
  82, social 79, images-design 125, savoir-utilitaires 155 (fetch simulé,
  zéro réseau, zéro clé ; URLs vérifiées contre les origines déclarées).
