# Connecteurs gratuits — Recherche, savoir, actualités & utilitaires

**OMEGA AI — Écosystème Fame Software (The Fame Corporation)**
**Vérifié le 8 décembre 2026 — 30 connecteurs, 0 $ au total, zéro clé en dur.**

Chaque connecteur = un fichier client JS (`clients/*.js`, `fetch` injectable pour
les tests, zéro clé en dur, validation des entrées, messages d'erreur en
français) + une entrée dans le registre `connecteurs-savoir.js`.

**Règle de Steve : les plus simples d'abord.** Le registre classe les 30
connecteurs du plus simple au plus compliqué (`simplicite` 1 → 30) et dit pour
chacun ce qu'il faut pour l'activer : **rien**, ou **clé gratuite**.
17 connecteurs sur 30 s'activent avec **rien du tout** (un simple GET depuis
le navigateur). Aucun ne demande OAuth, aucun ne demande de carte bancaire.

**Rattachement aux 16 sites — autogestion OMEGA AI v2.2.** Chaque connecteur
est rattaché au site spécialiste dont il aide la tâche propre
(`siteSpecialiste`, registre des 16 sites :
`~/workspace/fame-software/autogestion-omega-16/registre-16.json`).
OMEGA AI, conducteur, route la demande vers ce site ; le site exécute avec
ce connecteur et rend le résultat.

## Classement du plus simple au plus compliqué

| # | Connecteur | Activation | Site spécialiste |
|---|-----------|-----------|------------------|
| 1 | Hacker News | Rien | bunkers-os-zeta |
| 2 | Open-Meteo | Rien | business-ultimum |
| 3 | Wikipédia + Wikidata SPARQL | Rien (backend recommandé pour le User-Agent) | bunkers-os-zeta |
| 4 | Open Library | Rien | bunkers-os-zeta |
| 5 | Dictionnaire (Free Dictionary API + Wiktionary) | Rien | bunkers-os-zeta |
| 6 | Datamuse | Rien jusqu'au 31 déc. 2026, clé gratuite dès le 1er janv. 2027 | bunkers-os-zeta |
| 7 | Open Trivia DB | Rien | relay |
| 8 | REST Countries | Rien (backend recommandé si CORS bloque) | bunkers-os-zeta |
| 9 | Spaceflight News | Rien | bunkers-os-zeta |
| 10 | TVMaze | Rien | relay |
| 11 | iTunes Search | Rien | r3rproduction |
| 12 | Frankfurter | Rien | marketpulse |
| 13 | WorldTimeAPI | Rien | business-ultimum |
| 14 | Nager.Date | Rien | business-ultimum |
| 15 | Crossref | Rien (courriel optionnel pour le polite pool) | bunkers-os-zeta |
| 16 | OpenAlex | Rien (courriel/clé gratuite optionnels) | bunkers-os-zeta |
| 17 | TheMealDB | Rien (clé publique de test « 1 » déjà dans le chemin) | relay |
| 18 | GDELT DOC 2.0 | Rien, backend recommandé (1 req/5 s + cache) | bunkers-os-zeta |
| 19 | Wayback Machine | Rien, backend recommandé (cache, 1-2 req/s sur CDX) | bunkers-os-zeta |
| 20 | arXiv | Rien, backend recommandé (1 req/3 s, Atom XML) | bunkers-os-zeta |
| 21 | Sunrise-Sunset | Rien, backend recommandé si CORS bloque | business-ultimum |
| 22 | MyMemory | Rien (courriel optionnel = quota x10) | xchange |
| 23 | Google Books | Rien pour tester, clé gratuite recommandée en production | bunkers-os-zeta |
| 24 | CoinGecko | Rien pour tester, clé démo gratuite recommandée en production | marketpulse |
| 25 | NASA Open APIs (APOD) | Clé gratuite obligatoire (DEMO_KEY pour tester) | omega-ai |
| 26 | MusicBrainz | Backend obligatoire (User-Agent imposé, 1 req/s) | r3rproduction |
| 27 | OpenStreetMap Nominatim | Backend obligatoire (User-Agent imposé, 1 req/s, cache) | bunkers-os-zeta |
| 28 | Numbers API | Backend obligatoire (HTTP seulement) | relay |
| 29 | Open Notify (ISS) | Backend obligatoire (HTTP seulement) | bunkers-os-zeta |
| 30 | ip-api.com | Backend obligatoire (HTTP seulement, non commercial) | bunkers-os-zeta |

**Compte par niveau d'activation :** rien : 17 · rien + backend recommandé : 5 ·
clé gratuite optionnelle : 2 · clé gratuite obligatoire : 1 · clé gratuite
future (Datamuse, 2027) : 1 · backend obligatoire : 5 (dont 3 HTTP seulement).

**Compte par site spécialiste :** bunkers-os-zeta : 16 · business-ultimum : 4 ·
relay : 4 · marketpulse : 2 · r3rproduction : 2 · xchange : 1 · omega-ai : 1.

## Plans gratuits — tableau vérifié le 8 déc. 2026

| Connecteur | Gratuit | Limite gratuite vérifiée | Clé / compte |
|---|---|---|---|
| Hacker News | Oui | Aucune limite officielle ; Algolia 10 000 req/h/IP | Non |
| Open-Meteo | Oui | ~10 000 req/jour (usage équitable, non commercial) | Non |
| Wikipédia / Wikidata | Oui | REST ~200 req/min (avec User-Agent) ; SPARQL 60 s/req, 5 parallèles/IP | Non |
| Open Library | Oui | 1 req/s (3 req/s avec User-Agent identifiant) | Non |
| Dictionnaire | Oui | 450 req/5 min par IP (code source officiel) | Non |
| Datamuse | Oui | 100 000 req/jour | Non jusqu'au 31 déc. 2026 ; clé gratuite dès le 1er janv. 2027 |
| Open Trivia DB | Oui | 1 req/5 s par IP ; max 50 questions/appel | Non |
| REST Countries | Oui | Aucune limite publiée | Non |
| Spaceflight News | Oui | Aucune limite publiée | Non |
| TVMaze | Oui | 20 req/10 s par IP | Non |
| iTunes Search | Oui | ~20 appels/min par IP | Non |
| Frankfurter | Oui | Aucun quota ; anti-abus non chiffré (mettre en cache) | Non |
| WorldTimeAPI | Oui | 1 req/s | Non |
| Nager.Date | Oui | Aucune limite publiée | Non |
| Crossref | Oui | 50 req/s (polite pool plus rapide avec courriel) | Non |
| OpenAlex | Oui | 100 000 req/jour, 10 req/s | Non (clé gratuite optionnelle) |
| TheMealDB | Oui | Aucune limite publiée (clé de test partagée « 1 ») | Non |
| GDELT | Oui | 1 req/5 s ; max 250 articles/appel ; ~3 derniers mois | Non |
| Wayback Machine | Oui | Politesse 1-2 req/s (CDX : 429 en cas d'abus) | Non |
| arXiv | Oui | 1 req/3 s ; tranches ≤ 2 000 ; plafond 30 000/req | Non |
| Sunrise-Sunset | Oui | Aucune limite chiffrée publiée | Non |
| MyMemory | Oui | 5 000 car./jour anonyme ; 50 000 avec courriel ; 500 o/req | Non |
| Google Books | Oui | Sans clé ~1 000 req/jour/IP ; avec clé gratuite 1 000 req/100 s, défaut 1 M/jour | Optionnelle (gratuite) |
| CoinGecko | Oui | Sans clé ~5 appels/min/IP partagée ; clé démo gratuite 100/min + 10 000 crédits/mois | Optionnelle (gratuite) |
| NASA APOD | Oui | DEMO_KEY ~30 req/h, ~50/jour ; clé gratuite 1 000 req/h | Obligatoire (gratuite) |
| MusicBrainz | Oui | 1 req/s ; User-Agent obligatoire | Non |
| Nominatim | Oui | 1 req/s absolu ; User-Agent obligatoire ; pas d'autocomplétion | Non |
| Numbers API | Oui | Aucune limite publiée ; HTTP seulement | Non |
| Open Notify | Oui | Aucune limite publiée ; HTTP seulement | Non |
| ip-api.com | Oui | 45 req/min/IP ; non commercial ; HTTP seulement | Non (Pro payant pour HTTPS) |

## Ce qu'il reste à faire pour activer chacun

**Rien à faire (17) :** Hacker News, Open-Meteo, Wikipédia, Open Library,
Dictionnaire, Open Trivia DB, REST Countries, Spaceflight News, TVMaze,
iTunes Search, Frankfurter, WorldTimeAPI, Nager.Date, Crossref, OpenAlex,
TheMealDB, MyMemory (anonyme). Les clients sont prêts ; il suffit de les
appeler depuis OMEGA AI.

**Backend Kit1 (5 + 5) :**
- **Backend recommandé** — Wikipédia (User-Agent complet), GDELT (file 5 s +
  cache), Wayback (cache + politesse CDX), arXiv (file 3 s + cache),
  Sunrise-Sunset et REST Countries (si CORS bloque) : un proxy same-origin
  qui ajoute les en-têtes et met en cache.
- **Backend obligatoire** — MusicBrainz et Nominatim (User-Agent imposé,
  1 req/s, cache), Numbers API, Open Notify, ip-api.com (HTTP seulement,
  contenu mixte bloqué en HTTPS) : ces 5 ne peuvent pas être appelés
  depuis une page HTTPS, le serveur doit les appeler et renvoyer le JSON.
- **User-Agent / contact à fournir côté serveur :** ajouter un courriel de
  contact réel de The Fame Corporation dans `USER_AGENT_OMEGA`
  (`clients/_http.js`) pour Wikipédia, MusicBrainz, Nominatim, Crossref et
  OpenAlex (polite pools). Aucun courriel n'a été inventé ici.

**Clés gratuites (4) :**
- **NASA** : créer la clé gratuite sur https://api.nasa.gov (nom +
  courriel, 10 s, sans carte) → la passer en option serveur
  (`creerClientNasa({ cleApi })`). DEMO_KEY suffit pour les tests.
- **Google Books** : créer un projet Google Cloud gratuit, activer l'API
  Books, créer une clé → option serveur (`creerClientGoogleBooks({ cleApi })`).
- **CoinGecko** : créer un compte gratuit, clé démo → en-tête serveur
  (`creerClientCoingecko({ cleDemo })`). Sans elle, production impossible.
- **Datamuse** : demander la clé gratuite **avant le 1er janv. 2027**
  (annoncé sur datamuse.com) — le client devra alors l'envoyer (option à
  ajouter côté serveur à ce moment-là).

**Rien d'autre :** aucun OAuth, aucune carte bancaire, aucun abonnement.
Le coût total est de 0 $.

## Points d'attention (honnêteté)

- **Datamuse change de règle le 1er janv. 2027** (clé gratuite exigée).
  Prévoir la demande de clé et la mise à jour du client avant cette date.
- **OpenAlex :** les docs officielles disent 100 000 req/jour sans clé ;
  une source tierce (déc. 2026) signale un budget journalier compté en
  dollars pour les appels sans clé. À surveiller ; en cas de 429 persistant,
  créer la clé gratuite.
- **Dictionnaire :** 450 req/5 min (code source officiel) ; certaines
  sources disent 1 000/h — retenir 450/5 min.
- **CoinGecko sans clé** (~5/min, IP partagée) est réservé aux tests.
- **Google Books sans clé** partage le quota de l'IP : 429 fréquents sur
  hébergement mutualisé.
- **Nominatim et MusicBrainz** partagent la même limite de 1 req/s pour
  tout l'écosystème : un seul client partagé + cache côté serveur.
- **ip-api.com gratuit = non commercial + HTTP seulement.** Usage
  commercial ou HTTPS = plan Pro payant (non retenu).
- **Numbers API, Open Notify, ip-api.com = HTTP seulement** : jamais
  appelables depuis une page HTTPS.
- **GDELT** ne renvoie que des métadonnées (pas le texte des articles) ;
  **TheMealDB** renvoie `{"meals":null}` quand rien n'est trouvé (géré) ;
  **arXiv** répond en Atom XML (analyse minimale incluse).

## Fichiers créés

```
savoir-utilitaires/
├── README.md                    ← ce fichier
├── connecteurs-savoir.js        ← registre des 30 connecteurs
│                                  (id, simplicite 1-30, siteSpecialiste,
│                                   activation, limites, endpoints, ...)
├── clients/
│   ├── _http.js                 ← erreurs FR, construction d'URL, fetch JSON/texte
│   ├── index.js                 ← point d'entrée unique (require)
│   ├── open-meteo.js            ├── wikipedia.js
│   ├── open-library.js          ├── dictionnaire.js
│   ├── rest-countries.js        ├── hacker-news.js
│   ├── frankfurter.js           ├── nominatim.js
│   ├── google-books.js          ├── nasa.js
│   ├── datamuse.js              ├── nombres.js
│   ├── open-trivia-db.js        ├── nager-date.js
│   ├── worldtimeapi.js          ├── sunrise-sunset.js
│   ├── open-notify.js           ├── ip-api.js
│   ├── gdelt.js                 ├── spaceflight-news.js
│   ├── wayback.js               ├── crossref.js
│   ├── openalex.js              ├── arxiv.js
│   ├── musicbrainz.js           ├── itunes-search.js
│   ├── tvmaze.js                ├── themealdb.js
│   ├── mymemory.js              └── coingecko.js
└── tests/
    └── test-savoir.js           ← tests Node, zéro réseau, zéro clé
```

## Utilisation

```js
const { creerClientWikipedia, creerClientOpenMeteo } = require('./clients/index.js');

// Sans clé, sans compte — navigateur ou Node :
const wiki = creerClientWikipedia({ fetchImpl: fetch });
const resume = await wiki.resume('Trois-Rivières', { langue: 'fr' });

const meteo = creerClientOpenMeteo({ fetchImpl: fetch });
const previsions = await meteo.meteoParLieu('Trois-Rivières', { jours: 7 });

// Avec clé gratuite (serveur Kit1 uniquement, jamais en dur) :
const nasa = creerClientNasa({ fetchImpl: fetch, cleApi: process.env.NASA_API_KEY });
const apod = await nasa.apod({});
```

## Tests

```bash
node tests/test-savoir.js
```

Zéro réseau, zéro clé : `fetch` simulé. Chaque client est testé sur
l'URL exacte construite, le blocage quand un paramètre manque, et la
gestion d'erreur (404 → INTROUVABLE, 429 → LIMITE_ATTEINTE, JSON invalide).

## Sources vérifiées le 8 déc. 2026

- Open-Meteo : https://open-meteo.com/en/docs
- Wikimedia REST / WDQS : https://api.wikimedia.org/ —
  https://www.mediawiki.org/wiki/Wikidata_Query_Service/User_Manual
- Open Library : https://openlibrary.org/developers/api
- Free Dictionary API : https://dictionaryapi.dev/ (limite 450/5 min :
  code source app.js)
- Datamuse : https://www.datamuse.com/api/ (clé requise dès 2027-01-01)
- Open Trivia DB : https://opentdb.com/api_config.php
- REST Countries : https://restcountries.com/
- Spaceflight News : https://api.spaceflightnewsapi.net/v4/docs/
- TVMaze : https://www.tvmaze.com/api
- iTunes Search : https://performance-partners.apple.com/search-api
- Frankfurter : https://frankfurter.dev/
- WorldTimeAPI : http://worldtimeapi.org/
- Nager.Date : https://date.nager.at/
- Crossref : https://api.crossref.org/
- OpenAlex : https://docs.openalex.org/
- TheMealDB : https://www.themealdb.com/api.php
- GDELT DOC 2.0 : https://blog.gdeltproject.org/gdelt-doc-2-0-api-debuts/
- Wayback Machine : https://archive.org/help/wayback_api.php
- arXiv : https://info.arxiv.org/help/api/
- Sunrise-Sunset : https://sunrise-sunset.org/api
- MyMemory : https://mymemory.translated.net/doc/spec.php
- Google Books : https://developers.google.com/books/docs/v1/using
- CoinGecko : https://docs.coingecko.com/docs/keyless-public-api
- NASA Open APIs : https://api.nasa.gov/
- MusicBrainz : https://musicbrainz.org/doc/MusicBrainz_API
- Nominatim : https://nominatim.org/release-docs/develop/api/Search/ —
  https://operations.osmfoundation.org/policies/nominatim/
- Numbers API : http://numbersapi.com/
- Open Notify : http://open-notify.org/Open-Notify-API/
- ip-api.com : https://ip-api.com/docs/api:json
- Hacker News : https://github.com/HackerNews/API

## Statut

- **Prêt en local, rien poussé sur GitHub** (consigne : ne rien pousser).
- **Reste à faire :** routage OMEGA AI → site spécialiste (conducteur,
  autogestion v2.2) ; proxy backend Kit1 pour les 5 connecteurs
  « backend obligatoire » + User-Agent/courriel de contact ; clés gratuites
  NASA / Google Books / CoinGecko (et Datamuse avant janv. 2027).
- **Non couvert ici :** génération réelle (MP3/JPG/MP4, hyper-mastering),
  paiements, comptes utilisateurs — routes serveur Kit1, hors périmètre.
