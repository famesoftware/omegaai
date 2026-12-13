# Connecteurs IMAGES, DESIGN & VIDÉO — OMEGA AI (gratuits)

Écosystème Fame Software — The Fame Corporation. OMEGA AI = conducteur.
Dossier : `~/workspace/fame-software/omega-connecteurs-gratuits/images-design/`

**Vérifié le 8 décembre 2026** (recherche web, sources ci-dessous). Aucune clé en dur,
aucun compte créé, rien poussé sur GitHub, rien dépensé.

Orshot et Canva ne sont PAS ici : Orshot est déjà branché ailleurs, Canva est en cours
par un autre agent.

## Le principe voulu par Steve (8 déc. 2026)

**Les plus simples d'abord : sans compte, sans clé, sans OAuth quand c'est possible.**
18 connecteurs sur 24 fonctionnent sans compte ni clé — la plupart directement dans
le navigateur. Les 6 autres demandent un compte gratuit + clé/token (côté serveur
uniquement, jamais dans le navigateur).

## Classement par simplicité d'activation

| Rang | Connecteur | Ce qu'il faut pour l'activer | Navigateur ? | Site spécialiste (autogestion v2.2) |
|---:|---|---|---|---|
| 1 | Placehold.co | Rien — URL à construire | Oui | Fame Software |
| 2 | DummyImage | Rien — URL à construire | Oui | Fame Software |
| 3 | Lorem Picsum | Rien | Oui | XchanGe |
| 4 | UI Avatars | Rien — URL à construire | Oui | XchanGe |
| 5 | DiceBear | Rien (non commercial) — URL à construire | Oui | XchanGe |
| 6 | LoremFlickr | Rien — URL à construire (⚠️ instable, retester) | Oui | XchanGe |
| 7 | The Color API | Rien | Oui | Fame Software |
| 8 | Google Fonts (CSS2) | Rien — coller le `<link>` | Oui | Fame Software |
| 9 | Pollinations | Rien (anonyme) ; clé gratuite optionnelle pour lever la limite | Oui | R3R Production |
| 10 | Openverse | Rien (anonyme) ; OAuth2 gratuit optionnel pour plus de quota | Oui | XchanGe |
| 11 | Wikimedia Commons | Rien ; User-Agent avec contact | Oui | Bunkers OS Zeta |
| 12 | NASA Image & Video Library | Rien | Oui | Bunkers OS Zeta |
| 13 | The Met | Rien | Oui | R3R Production |
| 14 | Art Institute of Chicago | Rien ; en-tête AIC-User-Agent suggéré | Oui | R3R Production |
| 15 | Cleveland Museum of Art | Rien — **serveur recommandé** (CORS non confirmé) | Non (serveur) | R3R Production |
| 16 | SMK (Danemark) | Rien | Oui | R3R Production |
| 17 | V&A | Rien (usage non commercial seulement) | Oui | The Fame Corporation |
| 18 | Internet Archive | Rien ; User-Agent poli | Oui | Bunkers OS Zeta |
| 19 | Pixabay | Compte gratuit + clé gratuite (serveur) | Non (serveur) | XchanGe |
| 20 | Unsplash | Compte gratuit + clé gratuite (serveur) | Non (serveur) | R3R Production |
| 21 | GIPHY | Compte gratuit + clé Bêta gratuite (serveur) | Non (serveur) | Relay |
| 22 | Coverr | Compte gratuit + clé Démo gratuite (serveur) | Non (serveur) | XchanGe |
| 23 | Cloudflare Workers AI (FLUX) | Compte gratuit + Account ID + token (serveur) | Non (serveur) | R3R Production |
| 24 | Pexels | **⛔ Bloqué : nouvelles clés en pause depuis oct. 2026** | Non (serveur) | XchanGe |

## Rattachement aux 16 sites (autogestion OMEGA v2.2)

Registre des 16 sites : `~/workspace/fame-software/autogestion-omega-16/registre-16.json`.
OMEGA AI (conducteur) route chaque demande vers le site spécialiste, qui exécute
la tâche avec le connecteur. Chaque entrée du registre porte `siteSpecialiste`,
`sitesSecondaires` et `tacheSpecialiste`.

| Site spécialiste | Connecteurs rattachés | Tâche propre aidée |
|---|---|---|
| **R3R Production** (label) | Pollinations, The Met, Art Institute of Chicago, Cleveland, SMK, Unsplash, Cloudflare Workers AI | Pochettes et visuels des 6 artistes |
| **XchanGe** (réseau social) | Picsum, UI Avatars, DiceBear, LoremFlickr, Openverse, Pixabay, Coverr, Pexels | Visuels de posts, avatars, vidéos de fond |
| **Fame Software** (vitrine logiciels) | Placehold.co, DummyImage, The Color API, Google Fonts | Maquettes, palettes, typographie des 6 applications |
| **Bunkers OS Zeta** (recherche/vérification) | Wikimedia Commons, NASA, Internet Archive | Médias vérifiés avant publication |
| **The Fame Corporation** (vitrine groupe) | V&A | Vitrine non commerciale du groupe |
| **Relay** (publications organiques) | GIPHY | GIFs des publications organiques |

## Tableau des plans gratuits (limites exactes vérifiées)

| Connecteur | Plan gratuit | Limite exacte | Auth |
|---|---|---|---|
| Placehold.co | Gratuit | Aucune limite publiée | Aucune |
| DummyImage | Gratuit | Aucune limite publiée | Aucune |
| Lorem Picsum | Gratuit | Aucune limite publiée | Aucune |
| UI Avatars | Gratuit | Aucune limite annoncée | Aucune |
| DiceBear | Gratuit (non commercial) | Débit/seconde (chiffre non publié) | Aucune |
| LoremFlickr | Gratuit | Aucune limite publiée ; **instable** | Aucune |
| The Color API | Gratuit | Aucune limite publiée (usage raisonnable) | Aucune |
| Google Fonts CSS2 | Gratuit | Aucune limite publiée | Aucune |
| Pollinations (Classic) | Gratuit anonyme | **1 image à la fois, ≥ 45 s entre appels (par IP)** ; 402 + Retry-After au-delà ; JPEG max 768×768, logo en coin | Aucune |
| Openverse | Gratuit anonyme | **20 req/min (burst), 200 req/jour** ; page_size max 20 ; ~240 résultats max | Aucune (OAuth2 gratuit optionnel) |
| Wikimedia Commons | Gratuit | Aucune limite dure ; requêtes en série (~1/s) | Aucune (origin=* + User-Agent) |
| NASA | Gratuit | Aucune limite publiée | Aucune |
| The Met | Gratuit | **80 req/s** | Aucune |
| Art Institute of Chicago | Gratuit | **60 req/min par IP** | Aucune (AIC-User-Agent suggéré) |
| Cleveland Museum of Art | Gratuit | Aucune limite publiée ; recherche max 1 000 résultats | Aucune |
| SMK | Gratuit | Aucune limite publiée ; rows max 2 000 | Aucune |
| V&A | Gratuit | **1 req/s, 3 000 req/jour** ; page_size max 100 | Aucune |
| Internet Archive | Gratuit | Aucune limite officielle (~1 req/s, soyez poli) | Aucune (User-Agent poli) |
| Pixabay | Compte gratuit | **100 req/min, 5 000 req/h** ; per_page 3–200 ; max 500 résultats/recherche ; cache 24 h ; images ≤ 1 280 px | Clé gratuite (`key` en URL) |
| Unsplash | Compte gratuit | **Démo : 50 req/h ; production approuvée : 1 000 req/h** ; per_page max 30 | Access Key (Client-ID) |
| GIPHY | Compte gratuit | **Clé Bêta : 100 appels/h** ; limit max 50 | Clé gratuite (`api_key` en URL) |
| Coverr | Compte gratuit | **Démo : 50 appels/h** ; production : 2 000/h (voir note) | Clé gratuite (`x-api-key`) |
| Cloudflare Workers AI | Compte gratuit | **10 000 Neurons/jour** (≈ 173 images FLUX 1024² à 4 steps/jour) ; reset 00:00 UTC | Account ID + token |
| Pexels | Compte gratuit | **Clés existantes : 200 req/h, 20 000 req/mois** ; per_page max 80 | Clé (Authorization) |

## Corrections et points d'attention (vérifiés le 8 déc. 2026)

- **Pexels — BLOQUÉ pour les nouvelles clés.** Depuis début octobre 2026, Pexels
  a mis en pause l'émission de nouvelles clés API. Les clés existantes fonctionnent.
  Sans clé existante : utilisez Pixabay (rang 19), qui couvre aussi photos + vidéos.
- **Openverse n'a PAS de vidéo** (images + audio seulement). Pour la vidéo libre
  sans clé : Wikimedia Commons, NASA, Internet Archive.
- **Unsplash production : 1 000 req/h** dans la documentation actuelle. D'anciennes
  docs et guides disent 5 000 req/h — chiffre remplacé. Le client retient 1 000.
- **Coverr : chiffres à confirmer.** La doc Démo dit 50 appels/heure ; la page
  d'accueil mentionne aussi « 1 000 appels gratuits par mois ». Les deux sont
  notés dans le registre — re-vérifiez au premier appel.
- **LoremFlickr est instable** : HTTP 200 le 21 août 2026, HTTP 500 (corps vide)
  le 5 nov. 2026 (sonde indépendante). Retestez avant usage ; repli : Picsum.
- **Hugging Face Inference : ÉCARTÉ — plus gratuit.** Depuis l'automne 2026, les
  comptes gratuits n'ont AUCUN crédit d'inférence (HTTP 402 tant qu'on n'achète
  pas de crédits ; PRO 9 $/mois inclut 2 $). Ne pas brancher comme « gratuit ».
- **Cleveland : CORS navigateur non confirmé** — appel côté serveur recommandé.
- **V&A : usage non commercial seulement** (pas CC0) — pas pour les pochettes vendues.
- **DiceBear : API hébergée gratuite pour usage non commercial seulement** —
  une app commerciale doit s'auto-héberger.
- **Met : ancien endpoint /v1/search déprécié** (retrait prévu 1er oct. 2026) —
  ce client utilise /v1.1/search.

## Fichiers

```
images-design/
├── README.md                          (ce fichier)
├── connecteurs-images-design.js       (registre : 24 connecteurs, rang, limites,
│                                       endpoints, siteSpecialiste, activation, sources)
├── clients/
│   ├── _common.js                     (validation, erreurs FR, fetch injectable)
│   ├── placehold.js  dummyimage.js    (URL builders, sans clé)
│   ├── picsum.js     ui-avatars.js   (sans clé)
│   ├── dicebear.js   loremflickr.js  (sans clé)
│   ├── thecolorapi.js google-fonts.js (sans clé)
│   ├── pollinations.js openverse.js   (sans clé)
│   ├── wikimedia-commons.js nasa.js   (sans clé)
│   ├── met.js artic.js cleveland.js   (sans clé)
│   ├── smk.js vam.js                 (sans clé)
│   ├── internet-archive.js            (sans clé)
│   ├── pixabay.js unsplash.js         (clé gratuite)
│   ├── giphy.js coverr.js             (clé gratuite)
│   ├── cloudflare-workers-ai.js       (compte + token gratuits)
│   └── pexels.js                      (clé gratuite — nouvelles clés en pause)
└── tests/
    └── test-images-design.js          (Node, fetch simulé, zéro réseau, zéro clé)
```

## Utilisation (exemples)

```js
// Sans clé, dans le navigateur — rien à activer :
const { createPicsumClient } = require('./clients/picsum');
const picsum = createPicsumClient({ fetchImpl: fetch });
const liste = await picsum.listImages({ page: 1, limit: 10 });
const url = picsum.imageUrl({ seed: 'stevefame', width: 1200, height: 630 });

const { buildImageUrl } = require('./clients/pollinations');
const pochette = buildImageUrl('album cover, red and black, music label', { width: 768, height: 768, seed: 7 });

// Avec clé gratuite, CÔTÉ SERVEUR uniquement (jamais en front) :
const { createPixabayClient } = require('./clients/pixabay');
const pixabay = createPixabayClient({ apiKey: process.env.PIXABAY_API_KEY, fetchImpl: fetch });
const photos = await pixabay.searchImages('concert', { perPage: 20 });
const videos = await pixabay.searchVideos('concert', { perPage: 10 });

// Registre :
const { listParSimplicite, listParSite, resume } = require('./connecteurs-images-design');
listParSimplicite();        // les 24, du plus simple au plus compliqué
listParSite('r3rproduction'); // connecteurs du label
resume();                   // totaux : 24, 18 sans compte, 1 bloqué (Pexels)
```

Règles communes à tous les clients : `fetch` injectable (tests Node sans réseau),
zéro clé en dur, validation des entrées, messages d'erreur en français, résultats
normalisés `{ id, titre, url, urlMiniature, urlPage, auteur, licence, attribution, source, type }`.

## Tests

```bash
node tests/test-images-design.js
```

Fetch simulé uniquement : zéro réseau, zéro clé. Le test vérifie pour chaque client :
URLs construites exactes, blocage quand un paramètre manque (requête vide, clé
absente, limite hors bornes), gestion d'erreur (401/402/429 → message FR),
normalisation des résultats, et cohérence du registre (24 connecteurs, rangs
uniques 1–24, `siteSpecialiste` valide parmi les 16 sites, 18 sans compte).

## Ce qu'il reste à faire pour activer chacun

| Groupe | Reste à faire |
|---|---|
| Rangs 1–18 (sans compte) | **Rien.** Utilisables tels quels. Seuls réglages : User-Agent avec contact pour Wikimedia / Internet Archive / Art Institute (côté serveur), et retester LoremFlickr avant usage. |
| Pixabay (19) | Compte gratuit → clé sur pixabay.com/api/docs → `PIXABAY_API_KEY` côté serveur (Kit1). |
| Unsplash (20) | Compte gratuit → appli sur unsplash.com/developers → Access Key → `UNSPLASH_ACCESS_KEY` côté serveur (Kit1). Demande Production ensuite pour passer de 50 à 1 000 req/h. |
| GIPHY (21) | Compte gratuit → appli sur developers.giphy.com (clé Bêta immédiate) → `GIPHY_API_KEY` côté serveur (Kit1). |
| Coverr (22) | Compte gratuit → clé Démo sur coverr.co/developers → `COVERR_API_KEY` côté serveur (Kit1). Re-vérifier la limite (50/h ou 1 000/mois). |
| Cloudflare Workers AI (23) | Compte gratuit Cloudflare → Account ID + token Workers AI → `CLOUDFLARE_ACCOUNT_ID` + `CLOUDFLARE_API_TOKEN` côté serveur (Kit1). |
| Pexels (24) | **Bloqué** : attendre la réouverture des nouvelles clés, ou réutiliser une clé existante de Steve (`PEXELS_API_KEY`, Kit1). |
| Tous (backend) | Kit1 : brancher les clients côté serveur (clés jamais en front), mettre en cache (Pixabay 24 h, Openverse, V&A ≤ 4 semaines), respecter les rythmes (Pollinations 45 s, V&A 1 req/s, Internet Archive ~1 req/s), afficher les attributions/licences, et appeler les endpoints de suivi (Unsplash `download_location`, Coverr `PATCH /videos/:id/stats/downloads`). Génération réelle MP3/JPG/MP4 : toujours en attente des routes serveur. |

## Sources (vérifiées le 8 déc. 2026)

- Unsplash : https://unsplash.com/developers — https://blog.laozhang.ai/en/posts/free-image-api — https://cors.dev/guides/free-image-api
- Pexels : https://www.pexels.com/api/documentation/ — https://help.pexels.com/hc/en-us/articles/47677890260761-Is-the-Pexels-API-free-to-use — https://blog.laozhang.ai/en/posts/free-image-api
- Pixabay : https://pixabay.com/api/docs/
- Openverse : https://api.openverse.org/ — https://blog.laozhang.ai/en/posts/free-image-api
- Wikimedia Commons : https://www.mediawiki.org/wiki/API:Main_page — https://cors.dev/guides/free-image-api
- Pollinations : https://raw.githubusercontent.com/pollinations/pollinations/master/APIDOCS.md — https://miniaitools.com/news/pollinations-free-image-api-first-call-2026/
- Lorem Picsum : https://picsum.photos/ — https://openpublicapis.com/api/lorempicsum
- Placehold.co / DummyImage / LoremFlickr : https://placehold.co/ — https://dummyimage.com/ — https://loremflickr.com/ — https://devresourc.es/blog/placeholder-image-services
- UI Avatars / DiceBear : https://ui-avatars.com/ — https://www.dicebear.com/ — https://mockbird.mockbird.workers.dev/status
- The Color API : https://www.thecolorapi.com/ — https://bytetools.bytevancer.com/public-apis/utility/the-color-api
- Google Fonts : https://fonts.google.com/
- NASA : https://images.nasa.gov/ — https://endtime-instruments.org/free-datasets/d/nasa-image-video-library
- The Met : https://metmuseum.github.io/
- Art Institute of Chicago : https://api.artic.edu/docs — https://endtime-instruments.org/free-datasets/d/artic
- Cleveland : https://openaccess-api.clevelandart.org/ — https://endtime-instruments.org/free-datasets/d/cleveland-museum-of-art
- SMK : https://www.smk.dk/en/article/smk-api/
- V&A : https://developers.vam.ac.uk/ — https://endtime-instruments.org/free-datasets/d/vam-collections
- Internet Archive : https://archive.org/advancedsearch.php
- GIPHY : https://developers.giphy.com/docs/api/ — https://freeapihub.com/apis/giphy-api
- Coverr : https://api.coverr.co/docs/ — https://coverr.co/
- Cloudflare Workers AI : https://developers.cloudflare.com/workers-ai/ — https://blog.laozhang.ai/en/posts/free-ai-image-generation-api
- Hugging Face (écarté) : https://aionx.co/ai-comparisons/huggingface-inference-api/ — https://klymentiev.com/blog/huggingface-inference-api
- Musées (comparatif) : https://dev.to/0012303/10-free-art-museum-apis-with-no-key-2026-3nm8 — https://cat1060.github.io/museum-collection-apis/
