# Connecteurs gratuits — Réseaux sociaux, productivité & communication

**Pour OMEGA AI — écosystème Fame Software (16 sites) — vérifié le 8 déc. 2026.**
**NE POUSSE RIEN sur GitHub. Aucun compte créé, rien dépensé, aucune clé en clair.**

## Le principe (demande de Steve, 8 déc. 2026)

**Les plus simples d'abord.** Sans compte, sans clé, sans OAuth quand c'est
possible — API publique gratuite, ou qui fonctionne dans le navigateur.
Le tableau ci-dessous est classé du plus simple au plus compliqué à activer,
avec, pour chacun, **ce qu'il faut pour l'activer**.

**Rattachement autogestion OMEGA AI v2.2** : chaque connecteur aide la tâche
propre d'UN site spécialiste (lu dans
`~/workspace/fame-software/autogestion-omega-16/registre-16.json`).
OMEGA AI est le **conducteur** : il route vers le site spécialiste.
Voir la section « Qui aide qui » plus bas et le champ `siteSpecialiste`
dans `connecteurs-social.js`.

## ⚠️ Correction honnête — Reddit

Steve a demandé « Reddit JSON public » en sans-clé. **Vérifié le 8 déc. 2026 :
c'est fermé.** Reddit a annoncé le **28 mai 2026** la fermeture des endpoints
`.json` non authentifiés (« scraping without accountability ») : depuis, un
appel sans OAuth renvoie en général **HTTP 403**. Il n'y a plus de lecture
anonyme gratuite. Reddit est donc classé **niveau 5 (OAuth, rang 22)**,
pas en sans-clé. **L'alternative libre sans clé, c'est Lemmy (rang 5).**
Le client `clients/reddit.js` refuse explicitement la lecture sans auth
au lieu de laisser croire qu'elle marche.

## Tableau classé par simplicité d'activation

| Rang | Connecteur | Niveau | Ce qu'il faut pour l'activer | Limite gratuite vérifiée | Site spécialiste |
|---:|---|---|---|---|---|
| 1 | RSS / Atom | 1 — sans compte, sans clé | Rien. Copier l'URL du flux. | Aucun quota d'API | Bunkers OS Zeta (veille) |
| 2 | Hacker News | 1 | Rien. | Aucune limite publiée ; Algolia 10 000 req/h/IP | Bunkers OS Zeta (veille) |
| 3 | Wikipedia | 1 | Rien. User-Agent descriptif obligatoire. | ~200 req/min avec User-Agent | Bunkers OS Zeta (recherche) |
| 4 | DEV.to | 1 | Rien pour lire. | ~10 req/s/IP ; 429 après ~6 appels rapides | Bunkers OS Zeta (veille) |
| 5 | Lemmy | 1 | Rien. Choisir une instance (lemmy.world). | 50 posts/appel ; limites dans /site | XchanGe (veille sociale) |
| 6 | GitHub public | 1 | Rien pour lire. Token gratuit optionnel. | 60 req/h sans clé ; 5 000 req/h avec token | Fame Software (écosystème) |
| 7 | GitLab public | 1 | Rien pour lire. Token gratuit optionnel. | 60 req/h sans clé (depuis 19 oct. 2026) ; 5 000 req/h avec token | Fame Software (écosystème) |
| 8 | Mastodon public | 1 | Rien pour lire. (Serveur, pas de CORS.) | 300 req / 5 min par instance | XchanGe (réseau social) |
| 9 | Bluesky public | 1 | Rien pour lire. | Aucune limite mensuelle publiée | XchanGe (réseau social) |
| 10 | Stack Exchange | 1 | Rien pour lire. Clé gratuite optionnelle. | 300 req/jour sans clé ; 10 000/jour avec clé | Bunkers OS Zeta (recherche) |
| 11 | Publication organique | 2 — déjà connecté | **Rien à créer.** Via Muse (FB/IG/Threads déjà connectés). | IG : 2 200 car., 30 hashtags, 20 mentions | Relay (diffusion) |
| 12 | Discord webhook | 3 — 1 secret à copier | Compte gratuit + webhook (Paramètres serveur > Intégrations). | 2 000 car./message ; envoi seulement | Relay (messages) |
| 13 | Slack webhook | 3 | Compte gratuit + app Slack + webhook. | ~1 msg/s/canal ; 50 blocs max | Relay (messages) |
| 14 | Telegram Bot | 3 | Compte gratuit + @BotFather /newbot → token. | ~30 msg/s/bot ; ~1 msg/s/chat ; 20 msg/min/groupe | Relay (messages) |
| 15 | Notion | 3 | Compte gratuit + intégration → token. | 180 req/min (Free/Plus) | Business Ultimum (gestion) |
| 16 | Trello | 3 | Compte gratuit + Power-Up (clé) + token. | 300 req/10 s/clé ; 100 req/10 s/token | Business Ultimum (projets) |
| 17 | Todoist | 3 | Compte gratuit + token personnel. | 1 000 req / 15 min | Business Ultimum (tâches) |
| 18 | Asana | 3 | Compte gratuit + token personnel. | 150 req/min (domaine Free) | Business Ultimum (projets) |
| 19 | Airtable | 3 | Compte gratuit + token personnel. | **1 000 appels / MOIS** (Free) — le plus petit quota | Business Ultimum (données) |
| 20 | Matrix | 4 — login | Compte gratuit sur un homeserver + login. Salons publics sans auth. | Par homeserver (non publié ici) | Relay (messages) |
| 21 | Nostr | 4 — protocole | Aucune inscription. Relais wss:// publics. Publication = signature (serveur). | Par relais | Relay (messages) |
| 22 | Reddit | 5 — OAuth | Application Reddit + OAuth (client_id/secret). | 100 req/min. **JSON sans auth FERMÉ 28 mai 2026.** | XchanGe (veille sociale) |
| 23 | Meta Graph (FB/IG) | 6 — BLOQUÉ | App Meta + App Review pour publier. | Lecture OK ; publication = révision | Relay (diffusion) |
| 24 | Threads API | 6 — BLOQUÉ | App Meta + autorisation séparée + App Review. | Non vérifié en détail | Relay (diffusion) |
| 25 | X / Twitter | 6 — PAYANT | Crédits prépayés. **Aucun plan gratuit.** | 0,005 $/lecture ; 0,015 $/post (0,20 $ avec lien) | XchanGe (veille) |
| 26 | Signal | 6 — BLOQUÉ | Aucune API publique officielle. | — | Relay (messages) |
| 27 | WhatsApp Cloud | 6 — À VÉRIFIER | App Meta + WhatsApp Business (non vérifié). | Non vérifié | Relay (messages) |
| 28 | Google Agenda/Sheets | 6 — À VÉRIFIER | Compte Google + OAuth (non vérifié en détail). | Non vérifié | Business Ultimum (gestion) |

**Niveaux :** 1 = sans compte, sans clé, sans OAuth · 2 = déjà connecté, rien à
créer · 3 = compte gratuit + 1 secret à copier (pas d'OAuth) · 4 = compte +
login ou protocole spécial · 5 = OAuth · 6 = bloqué / payant / à vérifier —
**à NE PAS promettre**.

## Qui aide qui (autogestion v2.2)

| Site spécialiste (tâche propre aidée) | Connecteurs rattachés |
|---|---|
| **Relay** — communication unifiée ; diffuser les publications organiques ; recevoir/trier/répondre aux messages de tous les canaux | Publication organique (11), Discord (12), Slack (13), Telegram (14), Matrix (20), Nostr (21), Meta Graph (23, bloqué), Threads (24, bloqué), Signal (26, bloqué), WhatsApp Cloud (27, à vérifier) |
| **XchanGe** — réseau social ; classer le fil par badge ; auto-traduire FR/EN | Lemmy (5), Mastodon (8), Bluesky (9), Reddit (22, OAuth), X/Twitter (25, payant) |
| **Fame Software** — catalogue des 6 applications ; registre des 300 connecteurs | GitHub (6), GitLab (7) |
| **Bunkers OS Zeta** — recherche en ligne ; vérifier une source avant publication | RSS (1), Hacker News (2), Wikipedia (3), DEV.to (4), Stack Exchange (10) |
| **Business Ultimum** — gestion d'entreprise ; suivre clients et projets | Notion (15), Trello (16), Todoist (17), Asana (18), Airtable (19), Google Agenda/Sheets (28, à vérifier) |

OMEGA AI n'est le spécialiste d'aucun connecteur : il est le **conducteur**
(registre-16.json v2.0 : il reçoit, classe, route vers le site spécialiste,
suit la file, escalade vers Steve).

## Fichiers créés

```
social-productivite/
├── README.md                    ← ce fichier
├── connecteurs-social.js        ← registre (28 entrées, champ siteSpecialiste, trié par rang)
├── clients/
│   ├── _commun.js               ← helpers partagés (validation, erreurs FR, fetch injectable)
│   ├── rss.js                   ← rang 1
│   ├── hackernews.js            ← rang 2
│   ├── wikipedia.js             ← rang 3
│   ├── devto.js                 ← rang 4
│   ├── lemmy.js                 ← rang 5
│   ├── github.js                ← rang 6
│   ├── gitlab.js                ← rang 7
│   ├── mastodon.js              ← rang 8
│   ├── bluesky.js               ← rang 9
│   ├── stackexchange.js         ← rang 10
│   ├── publication-organique.js ← rang 11 (prépare seulement, ne poste rien)
│   ├── discord.js               ← rang 12
│   ├── slack.js                 ← rang 13
│   ├── telegram.js              ← rang 14
│   ├── notion.js                ← rang 15
│   ├── trello.js                ← rang 16
│   ├── todoist.js               ← rang 17
│   ├── asana.js                 ← rang 18
│   ├── airtable.js              ← rang 19
│   ├── matrix.js                ← rang 20
│   ├── nostr.js                 ← rang 21 (REQ/filtres purs, pas de WebSocket ici)
│   └── reddit.js                ← rang 22 (OAuth uniquement)
└── tests/
    └── test-social.js           ← tests Node, fetch simulé, zéro réseau, zéro clé
```

Rangs 23-28 (Meta Graph, Threads, X, Signal, WhatsApp, Google) : **aucun
client** — volontairement. On ne code pas ce qui est bloqué, payant ou non
vérifié.

## Règles communes à tous les clients

- `fetch` injectable (`{ fetchImpl }`) — tests sans réseau, et usage navigateur
  ou Node 18+ avec le `fetch` global.
- **Zéro clé en dur** : chaque secret se passe en option (`token`, `key`,
  `webhookUrl`…) et n'apparaît jamais dans le code.
- Validation des entrées (paramètre manquant = erreur explicite, en français).
- Erreurs HTTP traduites en français (429 = limite atteinte, 401 = token
  invalide, 403 = accès refusé / accès public fermé, 404 = introuvable).
- **Navigateur :** RSS, Hacker News, Wikipedia, DEV.to, Lemmy, GitHub, GitLab
  fonctionnent directement dans le navigateur (CORS `*` ou origine reflétée).
  Mastodon, Bluesky, Stack Exchange et tous les connecteurs à secret :
  **côté serveur** (pas de CORS, ou secret à ne jamais exposer).

## Tests

```bash
node tests/test-social.js
```

Zéro réseau, zéro clé : chaque client est testé avec un `fetch` simulé
(URLs construites exactes, blocage quand un paramètre manque, gestion des
erreurs 404/429/403, refus explicite des accès fermés comme Reddit sans auth).
Le test doit passer — voir le résultat dans le rapport remis au parent.

## Ce qu'il reste à faire pour activer chacun

| Rang | Reste à faire (par Steve / Kit1) |
|---:|---|
| 1-10 | **Rien.** Appeler directement depuis OMEGA AI / le serveur. (GitHub/GitLab : token gratuit optionnel si > 60 req/h ; Stack Exchange : clé gratuite optionnelle si > 300 req/jour.) |
| 11 | **Rien.** Passer par Muse (déjà connecté) avec validation de Steve avant chaque publication. |
| 12 | Steve : créer le webhook Discord, donner l'URL à Kit1 (secret, jamais dans GitHub). |
| 13 | Steve : créer l'app Slack + webhook, donner l'URL à Kit1 (secret). |
| 14 | Steve : créer le bot via @BotFather (/newbot), donner le token à Kit1 (secret). Aucun bot créé ici. |
| 15-19 | Steve : créer le compte gratuit + copier le token/clé, donner à Kit1 (secret). Kit1 : stocker côté serveur, jamais dans le navigateur. |
| 20 | Steve : compte Matrix gratuit ; Kit1 : login serveur, stocker l'access_token. |
| 21 | Kit1 : brancher un client WebSocket Nostr côté serveur + signer avec la clé privée de Steve (jamais dans le navigateur, jamais dans GitHub). Lecture seule déjà possible via les helpers. |
| 22 | Steve : créer l'application Reddit (reddit.com/prefs/apps). Kit1 : flux OAuth + refresh côté serveur. |
| 23-24 | **Bloqué :** app Meta + App Review (Steve décide si on le lance ; en attendant : rang 11 via Muse). |
| 25 | **Payant :** budget à approuver par Steve avant tout (aucun gratuit). |
| 26-28 | **À vérifier** avant toute promesse ou code (Signal : aucune API officielle ; WhatsApp/Google : endpoints et coûts à vérifier). |

**Backend (Kit1) :** les secrets vivent côté serveur uniquement ; les appels
sans clé peuvent partir du navigateur, les autres non. Vrai background 24/7
exige le Worker + D1 (registre-16.json : minuteur 60 s par site sinon).

## Sources vérifiées le 8 déc. 2026

- GitHub : https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api?apiVersion=2022-11-28
- GitLab : https://www.devopsness.com/blog/gitlab-rate-limits-october-19-what-to-fix-now
- Mastodon : https://docs.joinmastodon.org/api/rate-limits/ · https://bytetools.bytevancer.com/public-apis/social/mastodon-api
- Bluesky : https://github.com/dennisonbertram/claude-tauri-boilerplate/issues/393
- Reddit (fermeture .json) : https://github.com/verebelyin/vibe-quant/blob/HEAD/docs/reddit-access-research.md · https://fetchlayer.dev/blog/reddit-api-rate-limits · https://dev.to/tonywangca/why-reddit-blocked-unauthenticated-json-in-2026-and-how-to-still-get-reddit-data-58b9
- Lemmy : https://www.endtime-instruments.org/free-datasets/d/lemmy-api · https://projects.halit.org/random-memes/blog/lemmy-api.html
- Telegram : https://www.conferbot.com/limits/telegram
- Discord : https://docs.discord.com/developers/resources/webhook
- Slack : https://docs.slack.dev/tools/java-slack-sdk/guides/incoming-webhooks/
- Hacker News : https://github.com/HackerNews/API · https://dev.to/odeeb/hacker-news-firebase-api-vs-algolia-which-one-to-use-3g2n
- DEV.to : https://dev.to/gogumaa/dev-has-a-public-api-and-you-dont-need-a-key-5-curl-commands-for-articles-authors-and-comments-4pkb
- Wikipedia : https://hyperresearch.ai/guides/wikipedia-api · https://www.techingeneral.com/agent-tools/wikipedia-rest-api/
- Stack Exchange : https://github.com/browser-use/browser-harness/blob/HEAD/agent-workspace/domain-skills/stackoverflow/scraping.md
- Notion : https://www.stackscout.net/articles/cc_20260805_172404.html · https://aftermachines.com/insights/notion-automation/
- Trello : https://www.activepieces.com/blog/trello-api-keys-tokens-and-rate-limits-2026-guide
- Todoist : https://www.activepieces.com/blog/todoist-api-endpoints-rate-limits-and-errors-2026
- Asana : https://developers.asana.com/docs/rate-limits
- Airtable : https://support.airtable.com/articles/7735693959-managing-api-call-limits-in-airtable
- Matrix : https://spec.matrix.org/latest/client-server-api/#get_matrixclientv3publicrooms
- Nostr : https://d-central.tech/nostr-relay-directory/ · https://freedomrelay.dev/
- X / Twitter (payant) : https://www.outstand.so/blog/x-api-pricing · https://www.lobstr.io/blog/x-api-pricing
- Meta Graph / Threads : https://github.com/CrisPEngine/crisp-content-engine/blob/main/META_GRAPH_API_REQUIREMENTS_2026.md · https://www.agentsws.com/en/docs/conn-meta/
- Autogestion v2.2 : `~/workspace/fame-software/autogestion-omega-16/registre-16.json`
