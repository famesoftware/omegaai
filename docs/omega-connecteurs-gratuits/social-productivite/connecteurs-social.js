'use strict';
/**
 * connecteurs-social.js — REGISTRE des connecteurs gratuits
 * Réseaux sociaux, productivité & communication — pour OMEGA AI.
 * Vérifié le 8 déc. 2026. NE POUSSE RIEN, aucune clé en dur.
 *
 * CLASSEMENT (demande de Steve, 8 déc. 2026) : du plus simple au plus
 * compliqué à activer. Les sans compte / sans clé / sans OAuth d'abord.
 *   Niveau 1 : sans compte, sans clé, sans OAuth — lecture publique directe.
 *   Niveau 2 : déjà connecté — rien à créer (réutilise Muse).
 *   Niveau 3 : compte gratuit + 1 secret à copier-coller (pas d'OAuth).
 *   Niveau 4 : compte gratuit + login, ou protocole spécial (WebSocket).
 *   Niveau 5 : OAuth — application à créer + approbation éventuelle.
 *   Niveau 6 : BLOQUÉ / PAYANT / À VÉRIFIER — à NE PAS promettre.
 *
 * RATTACHEMENT (demande de Steve, 8 déc. 2026 — autogestion OMEGA AI v2.2) :
 * chaque connecteur aide la tâche propre d'UN site spécialiste, lu dans
 * ~/workspace/fame-software/autogestion-omega-16/registre-16.json :
 *   - relay            : communication unifiée, diffusion organique.
 *   - xchange          : réseau social (badges, fil, traduction FR/EN).
 *   - famesoftware     : catalogue des 6 applications, registre des 300 connecteurs.
 *   - bunkers-os-zeta  : sécurité + RECHERCHE EN LIGNE, vérification des sources.
 *   - business-ultimum : gestion d'entreprise (clients, devis, projets).
 * OMEGA AI reste le CONDUCTEUR : il route vers le site spécialiste, il
 * n'est le spécialiste d'aucun connecteur (son champ n'apparaît pas ici).
 *
 * HONNÊTETÉ — Reddit : Steve a demandé « Reddit JSON public » en sans-clé.
 * Vérifié le 8 déc. 2026 : Reddit a FERMÉ le .json non authentifié le
 * 28 mai 2026 (403 en général). Il est donc classé niveau 5 (OAuth),
 * PAS en sans-clé. L'alternative libre sans clé, c'est Lemmy (rang 5).
 */

const SITES_16 = [
  'famesoftware', 'thefamecorporation', 'r3rproduction', 'stevefame',
  'relay', 'omega-ai', 'marketpulse', 'business-ultimum', 'bunkers-os-zeta',
  'wb1', 'famestyle', 'chikas', 'elpadredelacornus', 'kingcognacbear',
  'ftn', 'xchange',
];

const CONNECTEURS_SOCIAL = [
  // ── NIVEAU 1 : sans compte, sans clé, sans OAuth ──────────────────────
  {
    rang: 1, niveau: 1, niveauLabel: 'Sans compte, sans clé, sans OAuth',
    id: 'rss', nom: 'RSS / Atom générique', categorie: 'veille',
    gratuit: true, sansCompte: true, sansCle: true, navigateur: 'oui',
    statut: 'pret', client: 'clients/rss.js',
    auth: 'Aucune.',
    activation: ['Copier l\'URL du flux (blog, média, communiqué). Rien d\'autre.'],
    limites: 'Aucun quota d\'API — seule limite : celle du site qui publie le flux. Espacer les lectures (15-60 min), respecter robots.txt.',
    endpoints: [{ methode: 'GET', url: '{URL du flux}', auth: 'aucune' }],
    apporte: 'À OMEGA AI : veille sur n\'importe quel blog / média / communiqué, sans compte. Alimente les brouillons et les annonces.',
    bloque: 'Pas de recherche plein texte ; pas d\'historique au-delà du flux ; certains flux tronquent le contenu.',
    siteSpecialiste: { slug: 'bunkers-os-zeta', nom: 'Bunkers OS Zeta', tacheAidee: 'Recherche en ligne sécurisée ; vérifier une source avant publication ou reprise.', pourquoi: 'Le flux RSS est la veille de base : Bunkers vérifie la source avant que Relay ne diffuse.' },
    sources: ['Standard RSS 2.0 / Atom — pas d\'API, pas de quota.'],
  },
  {
    rang: 2, niveau: 1, niveauLabel: 'Sans compte, sans clé, sans OAuth',
    id: 'hackernews', nom: 'Hacker News (Firebase v0 + Algolia)', categorie: 'veille-tech',
    gratuit: true, sansCompte: true, sansCle: true, navigateur: 'oui',
    statut: 'pret', client: 'clients/hackernews.js',
    auth: 'Aucune.',
    activation: ['Rien à créer. Appeler directement.'],
    limites: 'Aucune limite publiée dans le README officiel (« currently no rate limit ») ; Algolia Search : 10 000 req/h par IP. Lecture seule.',
    endpoints: [
      { methode: 'GET', url: 'https://hacker-news.firebaseio.com/v0/topstories.json', auth: 'aucune' },
      { methode: 'GET', url: 'https://hacker-news.firebaseio.com/v0/item/{id}.json', auth: 'aucune' },
      { methode: 'GET', url: 'https://hn.algolia.com/api/v1/search?query={q}', auth: 'aucune' },
    ],
    apporte: 'À OMEGA AI : veille tech / IA / outils, top stories, recherche plein texte (Algolia).',
    bloque: 'Lecture seule (pas de vote, pas de commentaire, pas de publication). Pas de recherche sur Firebase (Algolia seulement).',
    siteSpecialiste: { slug: 'bunkers-os-zeta', nom: 'Bunkers OS Zeta', tacheAidee: 'Recherche en ligne sécurisée.', pourquoi: 'Veille technologique à vérifier avant reprise, comme toute source externe.' },
    sources: ['https://github.com/HackerNews/API', 'https://dev.to/odeeb/hacker-news-firebase-api-vs-algolia-which-one-to-use-3g2n'],
  },
  {
    rang: 3, niveau: 1, niveauLabel: 'Sans compte, sans clé, sans OAuth',
    id: 'wikipedia', nom: 'Wikipedia / Wikimedia', categorie: 'recherche',
    gratuit: true, sansCompte: true, sansCle: true, navigateur: 'oui',
    statut: 'pret', client: 'clients/wikipedia.js',
    auth: 'Aucune clé — User-Agent descriptif (avec contact) obligatoire, sinon 403 ou 10 req/min.',
    activation: ['Rien à créer. Mettre un User-Agent qui identifie OMEGA AI / Fame Software.'],
    limites: '~200 req/min avec User-Agent conforme (depuis mars 2026) ; 10 req/min sans identification. Contenu CC BY-SA — citer la source.',
    endpoints: [
      { methode: 'GET', url: 'https://{lang}.wikipedia.org/api/rest_v1/page/summary/{titre}', auth: 'aucune' },
      { methode: 'GET', url: 'https://{lang}.wikipedia.org/w/api.php?action=query&list=search&format=json', auth: 'aucune' },
    ],
    apporte: 'À OMEGA AI : résumés et définitions vérifiables (FR/EN, 300+ langues) pour répondre et rédiger. Déjà moteur des assistants gratuits v2.2.',
    bloque: 'Lecture seule. Écrire exige un compte + OAuth.',
    siteSpecialiste: { slug: 'bunkers-os-zeta', nom: 'Bunkers OS Zeta', tacheAidee: 'Recherche en ligne sécurisée ; vérifier une source avant publication ou reprise.', pourquoi: 'Wikipedia est déjà listé comme moteur gratuit dans autogestion v2.2 — c\'est la source de référence de Bunkers.' },
    sources: ['https://hyperresearch.ai/guides/wikipedia-api', 'https://www.techingeneral.com/agent-tools/wikipedia-rest-api/'],
  },
  {
    rang: 4, niveau: 1, niveauLabel: 'Sans compte, sans clé, sans OAuth',
    id: 'devto', nom: 'DEV.to (Forem)', categorie: 'social-dev',
    gratuit: true, sansCompte: true, sansCle: true, navigateur: 'oui',
    statut: 'pret', client: 'clients/devto.js',
    auth: 'Aucune pour la lecture publique. Écriture : clé api-key gratuite.',
    activation: ['Rien à créer pour lire. Pour publier : clé gratuite sur dev.to/settings/extensions.'],
    limites: '~10 req/s par IP (docs) ; rafales de ~6 appels rapides → 429 avec Retry-After: 1 s.',
    endpoints: [
      { methode: 'GET', url: 'https://dev.to/api/articles?tag={tag}&top={jours}', auth: 'aucune' },
      { methode: 'GET', url: 'https://dev.to/api/articles/search?q={q}', auth: 'aucune' },
      { methode: 'GET', url: 'https://dev.to/api/articles/{id}', auth: 'aucune' },
    ],
    apporte: 'À OMEGA AI : veille développeurs / IA, articles, commentaires, profils publics.',
    bloque: 'Publier / lire ses brouillons et stats : clé api-key requise (serveur seulement, pas de CORS).',
    siteSpecialiste: { slug: 'bunkers-os-zeta', nom: 'Bunkers OS Zeta', tacheAidee: 'Recherche en ligne sécurisée.', pourquoi: 'Veille technique et tutoriels à vérifier avant reprise dans les docs Fame Software.' },
    sources: ['https://dev.to/gogumaa/dev-has-a-public-api-and-you-dont-need-a-key-5-curl-commands-for-articles-authors-and-comments-4pkb', 'https://dev.to/mckennachapman/the-dev-forem-api-in-practice-drafts-updates-and-the-edge-cases-the-docs-skip-3acb'],
  },
  {
    rang: 5, niveau: 1, niveauLabel: 'Sans compte, sans clé, sans OAuth',
    id: 'lemmy', nom: 'Lemmy (fédéré, type Reddit libre)', categorie: 'reseau-social',
    gratuit: true, sansCompte: true, sansCle: true, navigateur: 'oui',
    statut: 'pret', client: 'clients/lemmy.js',
    auth: 'Aucune pour la lecture publique. Voter / publier : compte + JWT sur l\'instance.',
    activation: ['Rien à créer. Choisir une instance publique (défaut : lemmy.world).'],
    limites: 'Limites publiées par chaque instance dans /site ; lemmy.world : 50 posts max par appel (limit=100 = erreur).',
    endpoints: [
      { methode: 'GET', url: 'https://{instance}/api/v3/post/list?community_name={nom}&sort=Hot', auth: 'aucune' },
      { methode: 'GET', url: 'https://{instance}/api/v3/search?q={q}', auth: 'aucune' },
      { methode: 'GET', url: 'https://{instance}/api/v3/site', auth: 'aucune' },
    ],
    apporte: 'À OMEGA AI : l\'alternative libre à Reddit — discussions et communautés lisibles sans clé, là où Reddit a fermé.',
    bloque: 'Voter / publier / s\'abonner : compte sur l\'instance requis. Instances privées : login requis même pour lire.',
    siteSpecialiste: { slug: 'xchange', nom: 'XchanGe', tacheAidee: 'Classer le fil par badge ; tenir les comptes des 16 produits.', pourquoi: 'XchanGe est le réseau social de l\'écosystème : Lemmy est sa veille sociale fédérée, le modèle libre que Reddit n\'est plus.' },
    sources: ['https://www.endtime-instruments.org/free-datasets/d/lemmy-api', 'https://projects.halit.org/random-memes/blog/lemmy-api.html'],
  },
  {
    rang: 6, niveau: 1, niveauLabel: 'Sans compte, sans clé, sans OAuth',
    id: 'github', nom: 'GitHub REST API publique', categorie: 'code-ecosysteme',
    gratuit: true, sansCompte: true, sansCle: true, navigateur: 'oui',
    statut: 'pret', client: 'clients/github.js',
    auth: 'Aucune pour la lecture publique. Avec personal access token : 5 000 req/h.',
    activation: ['Rien à créer pour lire les dépôts publics. Pour 5 000 req/h : personal access token gratuit sur github.com/settings/tokens.'],
    limites: 'Sans clé : 60 req/h par IP. Avec token : 5 000 req/h. GITHUB_TOKEN (Actions) : 1 000 req/h par dépôt. Search API : limite distincte, plus basse.',
    endpoints: [
      { methode: 'GET', url: 'https://api.github.com/repos/{owner}/{repo}', auth: 'aucune' },
      { methode: 'GET', url: 'https://api.github.com/repos/{owner}/{repo}/issues', auth: 'aucune' },
      { methode: 'GET', url: 'https://api.github.com/repos/{owner}/{repo}/commits', auth: 'aucune' },
      { methode: 'GET', url: 'https://api.github.com/rate_limit', auth: 'aucune' },
    ],
    apporte: 'À OMEGA AI : suivre les 16 dépôts de l\'écosystème (commits, issues, versions), alimenter le registre des 300 connecteurs.',
    bloque: 'Écrire (push, issues, PR) : token requis. Dépôts privés : token requis.',
    siteSpecialiste: { slug: 'famesoftware', nom: 'Fame Software', tacheAidee: 'Tenir la section Multi-connecteurs et le registre des 300 connecteurs ; mettre à jour prix et versions.', pourquoi: 'Fame Software est le catalogue de l\'écosystème : GitHub est sa source de vérité sur les dépôts, versions et issues.' },
    sources: ['https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api?apiVersion=2022-11-28'],
  },
  {
    rang: 7, niveau: 1, niveauLabel: 'Sans compte, sans clé, sans OAuth',
    id: 'gitlab', nom: 'GitLab API v4 publique', categorie: 'code-ecosysteme',
    gratuit: true, sansCompte: true, sansCle: true, navigateur: 'oui',
    statut: 'pret', client: 'clients/gitlab.js',
    auth: 'Aucune pour les projets publics. Avec token : 5 000 req/h (compte Free).',
    activation: ['Rien à créer pour lire. Pour dépasser 60 req/h : compte gratuit + personal access token.'],
    limites: 'Depuis le 19 oct. 2026 : sans auth, 60 req/h par IP sur GitLab.com (429 ensuite). Avec token Free : 5 000 req/h.',
    endpoints: [
      { methode: 'GET', url: 'https://gitlab.com/api/v4/projects?visibility=public', auth: 'aucune' },
      { methode: 'GET', url: 'https://gitlab.com/api/v4/projects/{id}', auth: 'aucune' },
      { methode: 'GET', url: 'https://gitlab.com/api/v4/projects/{id}/repository/commits', auth: 'aucune' },
    ],
    apporte: 'À OMEGA AI : miroir de GitHub pour les projets hébergés sur GitLab, même lecture publique.',
    bloque: 'Écrire : token requis. 60 req/h sans token — prévoir un token gratuit dès qu\'on dépasse.',
    siteSpecialiste: { slug: 'famesoftware', nom: 'Fame Software', tacheAidee: 'Tenir la section Multi-connecteurs et le registre des 300 connecteurs.', pourquoi: 'Même rôle que GitHub : source de vérité code pour le catalogue Fame Software.' },
    sources: ['https://www.devopsness.com/blog/gitlab-rate-limits-october-19-what-to-fix-now', 'http://dev.to/devopsdaily/gitlabcoms-60-requests-an-hour-limit-is-live-and-the-headers-wont-warn-you-4lge'],
  },
  {
    rang: 8, niveau: 1, niveauLabel: 'Sans compte, sans clé, sans OAuth',
    id: 'mastodon', nom: 'Mastodon (fédéré)', categorie: 'reseau-social',
    gratuit: true, sansCompte: true, sansCle: true, navigateur: 'serveur',
    statut: 'pret', client: 'clients/mastodon.js',
    auth: 'Aucune pour les lectures publiques. Publier / fil d\'accueil : OAuth (application + compte sur l\'instance).',
    activation: ['Rien à créer pour lire. Choisir une instance (défaut : mastodon.social). Pour publier : compte + application sur l\'instance.'],
    limites: 'Défaut par instance : 300 req / 5 min, par compte ET par IP (chaque instance peut changer les chiffres — lire X-RateLimit-*). Médias : 30 envois / 30 min. Pas de CORS sur la plupart des instances : appeler depuis le serveur.',
    endpoints: [
      { methode: 'GET', url: 'https://{instance}/api/v1/timelines/public', auth: 'aucune' },
      { methode: 'GET', url: 'https://{instance}/api/v1/timelines/tag/{hashtag}', auth: 'aucune' },
      { methode: 'GET', url: 'https://{instance}/api/v1/trends/tags', auth: 'aucune' },
      { methode: 'GET', url: 'https://{instance}/api/v2/instance', auth: 'aucune' },
    ],
    apporte: 'À OMEGA AI : veille sociale fédérée, tendances, timelines publiques par instance — sans clé.',
    bloque: 'Publier, fil d\'accueil, recherche plein texte : OAuth requis. Pas de recherche globale (une instance à la fois).',
    siteSpecialiste: { slug: 'xchange', nom: 'XchanGe', tacheAidee: 'Classer le fil par badge ; auto-traduire FR/EN en affichant toujours les posts originaux.', pourquoi: 'XchanGe est le réseau social de l\'écosystème : Mastodon est le réseau fédéré de référence à surveiller et, un jour, où publier.' },
    sources: ['https://docs.joinmastodon.org/api/rate-limits/', 'https://bytetools.bytevancer.com/public-apis/social/mastodon-api'],
  },
  {
    rang: 9, niveau: 1, niveauLabel: 'Sans compte, sans clé, sans OAuth',
    id: 'bluesky', nom: 'Bluesky / AT Protocol', categorie: 'reseau-social',
    gratuit: true, sansCompte: true, sansCle: true, navigateur: 'serveur',
    statut: 'pret', client: 'clients/bluesky.js',
    auth: 'Aucune pour les lectures publiques (public.api.bsky.app). Écrire / fil d\'accueil / recherche : compte + mot de passe d\'application.',
    activation: ['Rien à créer pour lire. Pour publier : compte Bluesky gratuit + mot de passe d\'application (Réglages > Mots de passe d\'application).'],
    limites: 'Aucune limite « requêtes/mois » publiée ; respecter les 429. Publication : 300 caractères max.',
    endpoints: [
      { methode: 'GET', url: 'https://public.api.bsky.app/xrpc/app.bsky.actor.getProfile?actor={handle}', auth: 'aucune' },
      { methode: 'GET', url: 'https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed?actor={handle}', auth: 'aucune' },
      { methode: 'GET', url: 'https://public.api.bsky.app/xrpc/app.bsky.feed.getPostThread?uri={at-uri}', auth: 'aucune' },
    ],
    apporte: 'À OMEGA AI : veille sur les comptes et fils publics Bluesky, sans clé, sans révision d\'app.',
    bloque: 'Fil d\'accueil, recherche de posts (403 sans auth sur l\'AppView publique), likes, publication : auth requise.',
    siteSpecialiste: { slug: 'xchange', nom: 'XchanGe', tacheAidee: 'Classer le fil par badge ; tenir les comptes des 16 produits.', pourquoi: 'XchanGe est le réseau social de l\'écosystème : Bluesky est le réseau ouvert à surveiller, sans barrière d\'entrée.' },
    sources: ['https://github.com/dennisonbertram/claude-tauri-boilerplate/issues/393', 'https://github.com/imoonkey/openweb/commit/b9c9028e532d2435c945d15a42cd00614313f300'],
  },
  {
    rang: 10, niveau: 1, niveauLabel: 'Sans compte, sans clé, sans OAuth',
    id: 'stackexchange', nom: 'Stack Exchange (Stack Overflow)', categorie: 'recherche',
    gratuit: true, sansCompte: true, sansCle: true, navigateur: 'serveur',
    statut: 'pret', client: 'clients/stackexchange.js',
    auth: 'Aucune pour la lecture. Clé gratuite (stackapps.com, sans OAuth) : 10 000 req/jour au lieu de 300.',
    activation: ['Rien à créer pour lire (300 req/jour). Pour 10 000/jour : clé gratuite sur stackapps.com.'],
    limites: 'Sans clé : 300 req/jour par IP. Avec clé gratuite : 10 000 req/jour. Respecter le champ « backoff » ; >30 req/s = bannissement temporaire. Contenu CC BY-SA.',
    endpoints: [
      { methode: 'GET', url: 'https://api.stackexchange.com/2.3/questions?site=stackoverflow', auth: 'aucune' },
      { methode: 'GET', url: 'https://api.stackexchange.com/2.3/search/advanced?q={q}&site=stackoverflow', auth: 'aucune' },
      { methode: 'GET', url: 'https://api.stackexchange.com/2.3/questions/{id}/answers?site=stackoverflow', auth: 'aucune' },
    ],
    apporte: 'À OMEGA AI : réponses techniques vérifiées (code, erreurs, outils) pour aider au développement des 16 sites.',
    bloque: 'Écrire (poser une question, voter) : OAuth requis. 300 req/jour sans clé — petit volume seulement.',
    siteSpecialiste: { slug: 'bunkers-os-zeta', nom: 'Bunkers OS Zeta', tacheAidee: 'Recherche en ligne sécurisée.', pourquoi: 'Bunkers fait la recherche technique de l\'écosystème : Stack Overflow est sa source de réponses code.' },
    sources: ['https://github.com/browser-use/browser-harness/blob/HEAD/agent-workspace/domain-skills/stackoverflow/scraping.md', 'https://apileague.com/articles/public-apis-list/'],
  },

  // ── NIVEAU 2 : déjà connecté, rien à créer ─────────────────────────────
  {
    rang: 11, niveau: 2, niveauLabel: 'Déjà connecté — rien à créer',
    id: 'publication-organique', nom: 'Publication organique (via Muse)', categorie: 'publication',
    gratuit: true, sansCompte: true, sansCle: true, navigateur: 'non-applicable',
    statut: 'pret', client: 'clients/publication-organique.js',
    auth: 'Aucune nouvelle : réutilise les connecteurs Muse déjà connectés (facebook_cli, instagram, threads).',
    activation: ['Rien à créer. Le module prépare et valide le brouillon ; la publication passe par Muse, avec validation de Steve.'],
    limites: 'Instagram : légende 2 200 caractères max, 30 hashtags max, 20 mentions max. Organique seulement (décision de Steve, 6 déc. 2026 : aucune pub Meta payante).',
    endpoints: [{ methode: '—', url: 'Connecteurs Muse existants : facebook_cli / instagram / threads', auth: 'déjà connectée' }],
    apporte: 'À OMEGA AI : préparer des publications organiques valides (Facebook, Instagram, Threads) sans recréer d\'app Meta.',
    bloque: 'Ce module NE POSTE RIEN directement. Publication directe via Meta Graph API = app + App Review (voir entrée meta-graph, niveau 6).',
    siteSpecialiste: { slug: 'relay', nom: 'Relay', tacheAidee: 'Diffuser les publications organiques (Facebook, Instagram, Threads).', pourquoi: 'C\'est la tâche propre exacte de Relay : ce connecteur est son outil de diffusion.' },
    sources: ['Connecteurs Muse déjà connectés (facebook_cli, instagram, threads) — vérifiés dans l\'écosystème Muse.'],
  },

  // ── NIVEAU 3 : compte gratuit + 1 secret à copier ─────────────────────
  {
    rang: 12, niveau: 3, niveauLabel: 'Compte gratuit + 1 secret à copier (pas d\'OAuth)',
    id: 'discord', nom: 'Discord (webhook entrant)', categorie: 'communication',
    gratuit: true, sansCompte: false, sansCle: false, navigateur: 'serveur',
    statut: 'pret', client: 'clients/discord.js',
    auth: 'URL de webhook (le secret). Pas de bot, pas d\'OAuth.',
    activation: ['Compte Discord gratuit.', 'Serveur Discord → Paramètres > Intégrations > Webhooks > Nouveau webhook → Copier l\'URL.', 'Coller l\'URL en option webhookUrl (jamais en dur).'],
    limites: 'Contenu 2 000 caractères max. Un webhook = un canal. Envoi seulement.',
    endpoints: [{ methode: 'POST', url: 'https://discord.com/api/webhooks/{id}/{token}', auth: 'URL secrète' }],
    apporte: 'À OMEGA AI : envoyer alertes et résumés dans un canal Discord de l\'équipe, sans héberger de bot.',
    bloque: 'Aucune lecture, aucune réaction, aucune commande, aucun DM. L\'URL fuitée = n\'importe qui peut poster (et supprimer le webhook).',
    siteSpecialiste: { slug: 'relay', nom: 'Relay', tacheAidee: 'Recevoir, trier et répondre aux messages de tous les canaux.', pourquoi: 'Relay est la boîte de réception unifiée : Discord est un de ses canaux d\'alerte.' },
    sources: ['https://docs.discord.com/developers/resources/webhook'],
  },
  {
    rang: 13, niveau: 3, niveauLabel: 'Compte gratuit + 1 secret à copier (pas d\'OAuth)',
    id: 'slack', nom: 'Slack (incoming webhook)', categorie: 'communication',
    gratuit: true, sansCompte: false, sansCle: false, navigateur: 'serveur',
    statut: 'pret', client: 'clients/slack.js',
    auth: 'URL de webhook (le secret). App Slack à créer, pas d\'OAuth à coder.',
    activation: ['Compte Slack gratuit + workspace.', 'api.slack.com/apps → Create App (From scratch) → activer Incoming Webhooks → Add New Webhook to Workspace → choisir le canal → copier l\'URL.', 'Coller l\'URL en option webhookUrl (jamais en dur).'],
    limites: '~1 message/s par canal (usage constaté) ; 50 blocs max par message ; 3 000 caractères par section. Réponse 200 + « ok ». Envoi seulement.',
    endpoints: [{ methode: 'POST', url: 'https://hooks.slack.com/services/T.../B.../...', auth: 'URL secrète' }],
    apporte: 'À OMEGA AI : envoyer alertes et résumés dans un canal Slack, sans bot à héberger.',
    bloque: 'Aucune lecture. Un webhook = un canal. L\'URL fuitée = n\'importe qui peut poster.',
    siteSpecialiste: { slug: 'relay', nom: 'Relay', tacheAidee: 'Recevoir, trier et répondre aux messages de tous les canaux.', pourquoi: 'Relay est la boîte unifiée : Slack est un de ses canaux d\'alerte.' },
    sources: ['https://docs.slack.dev/tools/java-slack-sdk/guides/incoming-webhooks/'],
  },
  {
    rang: 14, niveau: 3, niveauLabel: 'Compte gratuit + 1 secret à copier (pas d\'OAuth)',
    id: 'telegram', nom: 'Telegram Bot API', categorie: 'communication',
    gratuit: true, sansCompte: false, sansCle: false, navigateur: 'serveur',
    statut: 'pret', client: 'clients/telegram.js',
    auth: 'Token de bot gratuit (via @BotFather).',
    activation: ['Compte Telegram gratuit.', 'Parler à @BotFather (vérifier la coche bleue) → /newbot → nom + username finissant par « bot » → copier le token.', 'Coller le token en option token (jamais en dur). Aucun bot créé ici.'],
    limites: 'Gratuit, sans frais par message. ~30 messages/s par bot au total ; ~1 message/s vers un même chat ; 20 messages/min vers un même groupe. 429 avec retry_after. Fichiers : envoi 50 Mo, téléchargement 20 Mo.',
    endpoints: [
      { methode: 'GET', url: 'https://api.telegram.org/bot<TOKEN>/getMe', auth: 'token' },
      { methode: 'POST', url: 'https://api.telegram.org/bot<TOKEN>/sendMessage', auth: 'token' },
      { methode: 'GET', url: 'https://api.telegram.org/bot<TOKEN>/getUpdates', auth: 'token' },
    ],
    apporte: 'À OMEGA AI : envoyer des alertes et répondre aux utilisateurs Telegram ; lire les messages reçus (getUpdates). Canal déjà listé dans les outils propres de Relay.',
    bloque: 'Un bot ne peut pas écrire à un utilisateur qui ne lui a jamais parlé. Le token fuitée = contrôle total du bot (révoquer via /token chez @BotFather).',
    siteSpecialiste: { slug: 'relay', nom: 'Relay', tacheAidee: 'Recevoir, trier et répondre aux messages de tous les canaux.', pourquoi: 'Telegram est nommé dans les outils propres de Relay (canaux WhatsApp, Messenger, Instagram, Telegram, courriels, SMS).' },
    sources: ['https://www.conferbot.com/limits/telegram', 'https://www.activepieces.com/blog/telegram-bot-api-rate-limits-file-sizes-errors'],
  },
  {
    rang: 15, niveau: 3, niveauLabel: 'Compte gratuit + 1 secret à copier (pas d\'OAuth)',
    id: 'notion', nom: 'Notion API', categorie: 'productivite',
    gratuit: true, sansCompte: false, sansCle: false, navigateur: 'serveur',
    statut: 'pret', client: 'clients/notion.js',
    auth: 'Token d\'intégration interne (secret).',
    activation: ['Compte Notion gratuit.', 'notion.so/my-integrations → New integration → copier le secret.', 'Partager la page / base avec l\'intégration.', 'Coller le token en option token (jamais en dur).'],
    limites: 'API incluse dans tous les plans, Free compris. Depuis le 9 sept. 2026 : 180 req/min par connexion (Free/Plus), 600 (Business/Enterprise) ; data source ~3 req/s. 429 avec Retry-After.',
    endpoints: [
      { methode: 'GET', url: 'https://api.notion.com/v1/pages/{page_id}', auth: 'token' },
      { methode: 'POST', url: 'https://api.notion.com/v1/databases/{id}/query', auth: 'token' },
      { methode: 'POST', url: 'https://api.notion.com/v1/search', auth: 'token' },
    ],
    apporte: 'À OMEGA AI : lire / créer des pages et des bases (docs, suivis, tableaux) pour l\'entreprise.',
    bloque: 'Workspace Free multi-membres : 1 000 blocs à vie (appliqué via l\'API). Ne pas mettre le token côté navigateur.',
    siteSpecialiste: { slug: 'business-ultimum', nom: 'Business Ultimum', tacheAidee: 'Suivre clients et projets ; tenir le tableau de bord d\'une entreprise cliente.', pourquoi: 'Business Ultimum gère les projets et tableaux de bord : Notion est son outil de documentation et de suivi.' },
    sources: ['https://www.stackscout.net/articles/cc_20260805_172404.html', 'https://aftermachines.com/insights/notion-automation/'],
  },
  {
    rang: 16, niveau: 3, niveauLabel: 'Compte gratuit + 1 secret à copier (pas d\'OAuth)',
    id: 'trello', nom: 'Trello REST API', categorie: 'productivite',
    gratuit: true, sansCompte: false, sansCle: false, navigateur: 'serveur',
    statut: 'pret', client: 'clients/trello.js',
    auth: 'Clé API (Power-Up) + token utilisateur, en paramètres d\'URL.',
    activation: ['Compte Trello gratuit.', 'trello.com/power-ups/admin → créer un Power-Up → onglet API Key → copier la clé.', 'Générer le token via trello.com/1/authorize?expiration=never&scope=read,write&response_type=token&name=...&key=<CLE>.', 'Coller clé + token en options (jamais en dur).'],
    limites: 'Gratuit, tous plans, sans frais par appel. 300 req / 10 s par clé ; 100 req / 10 s par token ; /1/members : 100 req / 900 s. 429 avec Retry-After.',
    endpoints: [
      { methode: 'GET', url: 'https://api.trello.com/1/members/me/boards?key={cle}&token={token}', auth: 'clé + token' },
      { methode: 'GET', url: 'https://api.trello.com/1/boards/{id}/lists?key={cle}&token={token}', auth: 'clé + token' },
      { methode: 'POST', url: 'https://api.trello.com/1/cards?idList={id}&name={nom}&key={cle}&token={token}', auth: 'clé + token' },
    ],
    apporte: 'À OMEGA AI : lire / créer des cartes sur les tableaux de suivi (sorties, tâches, publications).',
    bloque: 'Le token donne accès à tout le compte Trello de l\'utilisateur — le protéger comme un mot de passe. La clé seule ne donne rien.',
    siteSpecialiste: { slug: 'business-ultimum', nom: 'Business Ultimum', tacheAidee: 'Suivre clients et projets.', pourquoi: 'Business Ultimum suit les projets : Trello est son tableau de tâches.' },
    sources: ['https://www.activepieces.com/blog/trello-api-keys-tokens-and-rate-limits-2026-guide'],
  },
  {
    rang: 17, niveau: 3, niveauLabel: 'Compte gratuit + 1 secret à copier (pas d\'OAuth)',
    id: 'todoist', nom: 'Todoist API v1', categorie: 'productivite',
    gratuit: true, sansCompte: false, sansCle: false, navigateur: 'serveur',
    statut: 'pret', client: 'clients/todoist.js',
    auth: 'Token personnel (Bearer).',
    activation: ['Compte Todoist gratuit.', 'Réglages > Intégrations > Développeur → copier le token personnel.', 'Coller le token en option token (jamais en dur).'],
    limites: 'Gratuite, sans frais par appel. 1 000 req / 15 min par utilisateur. (API v1 unifiée ; REST v2 + Sync v9 fermées en fév. 2026.)',
    endpoints: [
      { methode: 'GET', url: 'https://api.todoist.com/api/v1/tasks', auth: 'token' },
      { methode: 'POST', url: 'https://api.todoist.com/api/v1/tasks', auth: 'token' },
      { methode: 'GET', url: 'https://api.todoist.com/api/v1/projects', auth: 'token' },
    ],
    apporte: 'À OMEGA AI : gérer les tâches de Steve et de l\'équipe (créer, lister, fermer).',
    bloque: 'Le token donne accès à tout le compte — le protéger. OAuth seulement si l\'app agit pour d\'autres utilisateurs.',
    siteSpecialiste: { slug: 'business-ultimum', nom: 'Business Ultimum', tacheAidee: 'Suivre clients et projets.', pourquoi: 'Business Ultimum suit les projets : Todoist est sa liste de tâches.' },
    sources: ['https://www.activepieces.com/blog/todoist-api-endpoints-rate-limits-and-errors-2026', 'https://github.com/matyasstoch/david-skills/blob/HEAD/skills/todoist/api-reference.md'],
  },
  {
    rang: 18, niveau: 3, niveauLabel: 'Compte gratuit + 1 secret à copier (pas d\'OAuth)',
    id: 'asana', nom: 'Asana REST API v1', categorie: 'productivite',
    gratuit: true, sansCompte: false, sansCle: false, navigateur: 'serveur',
    statut: 'pret', client: 'clients/asana.js',
    auth: 'Token personnel (PAT, Bearer).',
    activation: ['Compte Asana gratuit (Personal, 15 utilisateurs).', 'app.asana.com/0/my-apps → New Access Token → copier.', 'Coller le token en option token (jamais en dur).'],
    limites: 'API sur tous les plans, Free compris. Par token, fenêtres d\'1 min : 150 req/min (domaine Free), 1 500 (domaine payant) ; recherche 60 req/min. 429 avec Retry-After.',
    endpoints: [
      { methode: 'GET', url: 'https://app.asana.com/api/1.0/users/me', auth: 'token' },
      { methode: 'GET', url: 'https://app.asana.com/api/1.0/tasks?project={id}', auth: 'token' },
      { methode: 'POST', url: 'https://app.asana.com/api/1.0/tasks', auth: 'token' },
    ],
    apporte: 'À OMEGA AI : gérer tâches et projets d\'équipe, avec plus de structure que Todoist.',
    bloque: 'Certains objets premium renvoient une erreur sur un workspace Free. OAuth pour les apps multi-utilisateurs.',
    siteSpecialiste: { slug: 'business-ultimum', nom: 'Business Ultimum', tacheAidee: 'Suivre clients et projets.', pourquoi: 'Business Ultimum suit les projets : Asana est son outil de gestion d\'équipe.' },
    sources: ['https://developers.asana.com/docs/rate-limits', 'https://www.lilachbullock.com/does-asana-have-an-api/'],
  },
  {
    rang: 19, niveau: 3, niveauLabel: 'Compte gratuit + 1 secret à copier (pas d\'OAuth)',
    id: 'airtable', nom: 'Airtable Web API', categorie: 'productivite',
    gratuit: true, sansCompte: false, sansCle: false, navigateur: 'serveur',
    statut: 'pret', client: 'clients/airtable.js',
    auth: 'Token personnel (Bearer, scopes + base).',
    activation: ['Compte Airtable gratuit.', 'Builder hub → Personal access tokens → Create token (scopes data.records:read/write) + ajouter la base.', 'Coller le token en option token (jamais en dur).'],
    limites: 'Plan Free : 1 000 appels API / MOIS par workspace (après une seule grâce de 30 jours, blocage jusqu\'au 1er du mois). Débit : 5 req/s par base, 50 req/s par utilisateur. 10 enregistrements max par écriture. LE PLUS PETIT quota du lot — petits volumes seulement.',
    endpoints: [
      { methode: 'GET', url: 'https://api.airtable.com/v0/{baseId}/{table}', auth: 'token' },
      { methode: 'POST', url: 'https://api.airtable.com/v0/{baseId}/{table}', auth: 'token' },
    ],
    apporte: 'À OMEGA AI : tenir de petites bases de données (suivis, listes) quand 1 000 appels/mois suffisent.',
    bloque: '1 000 appels/mois : OMEGA AI peut l\'épuiser en quelques jours s\'il interroge souvent. Préférer Notion/Trello pour les volumes.',
    siteSpecialiste: { slug: 'business-ultimum', nom: 'Business Ultimum', tacheAidee: 'Tenir le tableau de bord d\'une entreprise cliente.', pourquoi: 'Business Ultimum tient des tableaux de bord : Airtable est sa petite base de données — avec son quota mensuel à surveiller.' },
    sources: ['https://support.airtable.com/articles/7735693959-managing-api-call-limits-in-airtable'],
  },

  // ── NIVEAU 4 : compte + login, ou protocole spécial ───────────────────
  {
    rang: 20, niveau: 4, niveauLabel: 'Compte gratuit + login (ou protocole spécial)',
    id: 'matrix', nom: 'Matrix (Client-Server API)', categorie: 'communication',
    gratuit: true, sansCompte: false, sansCle: false, navigateur: 'serveur',
    statut: 'pret', client: 'clients/matrix.js',
    auth: 'Compte gratuit sur un homeserver + login (access_token). Salons publics lisibles sans auth.',
    activation: ['Créer un compte gratuit sur un homeserver (ex. matrix.org) ou utiliser son propre serveur.', 'POST /_matrix/client/v3/login → access_token.', 'Coller le token en option accessToken (jamais en dur).'],
    limites: 'Protocole ouvert, gratuit, sans clé centrale. Aucune limite publiée ici : chaque homeserver fixe les siennes. Messages chiffrés : ce client ne gère que le texte clair.',
    endpoints: [
      { methode: 'POST', url: 'https://{homeserver}/_matrix/client/v3/publicRooms', auth: 'aucune' },
      { methode: 'POST', url: 'https://{homeserver}/_matrix/client/v3/login', auth: 'mot de passe' },
      { methode: 'PUT', url: 'https://{homeserver}/_matrix/client/v3/rooms/{roomId}/send/m.room.message/{txnId}', auth: 'token' },
    ],
    apporte: 'À OMEGA AI : messagerie ouverte et fédérée, salons publics lisibles sans compte.',
    bloque: 'Accès invité (guest) désactivé sur matrix.org. Chiffrement de bout en bout non géré par ce client.',
    siteSpecialiste: { slug: 'relay', nom: 'Relay', tacheAidee: 'Recevoir, trier et répondre aux messages de tous les canaux.', pourquoi: 'Relay est la boîte unifiée : Matrix est un canal de messagerie ouvert de plus.' },
    sources: ['https://spec.matrix.org/latest/client-server-api/#get_matrixclientv3publicrooms', 'https://matrix.org/docs/older/matrix-enact/'],
  },
  {
    rang: 21, niveau: 4, niveauLabel: 'Compte gratuit + login (ou protocole spécial)',
    id: 'nostr', nom: 'Nostr (relais publics, WebSocket)', categorie: 'reseau-social',
    gratuit: true, sansCompte: true, sansCle: true, navigateur: 'non-applicable',
    statut: 'pret-partiel', client: 'clients/nostr.js',
    auth: 'Aucun compte, aucune clé API. L\'identité est une paire de clés (npub publique / nsec privée).',
    activation: ['Aucune inscription. Choisir des relais publics gratuits (défaut : wss://relay.damus.io, wss://nos.lol, wss://relay.primal.net).', 'Pour publier : générer une paire de clés dans un client Nostr (ne JAMAIS mettre la clé privée en code).'],
    limites: 'Pas d\'API HTTP : WebSocket (wss://) uniquement — ce module construit les messages REQ, il ne se connecte pas. Chaque relais fixe ses règles anti-spam (preuve de travail, Lightning, liste d\'accès).',
    endpoints: [{ methode: 'WSS', url: 'wss://relay.damus.io (REQ + filtres, NIP-01)', auth: 'aucune pour lire' }],
    apporte: 'À OMEGA AI : veille sur un réseau social sans entreprise au milieu, sans compte, sans clé.',
    bloque: 'Publication NON implémentée ici : elle exige une signature Schnorr avec la clé privée — à brancher côté serveur (Kit1), jamais dans le navigateur.',
    siteSpecialiste: { slug: 'relay', nom: 'Relay', tacheAidee: 'Recevoir, trier et répondre aux messages de tous les canaux.', pourquoi: 'Relay est la communication unifiée : Nostr est un canal décentralisé de plus — lecture immédiate, publication côté serveur.' },
    sources: ['https://d-central.tech/nostr-relay-directory/', 'https://freedomrelay.dev/'],
  },

  // ── NIVEAU 5 : OAuth ───────────────────────────────────────────────────
  {
    rang: 22, niveau: 5, niveauLabel: 'OAuth — application à créer',
    id: 'reddit', nom: 'Reddit Data API (OAuth UNIQUEMENT)', categorie: 'reseau-social',
    gratuit: true, sansCompte: false, sansCle: false, navigateur: 'serveur',
    statut: 'pret-oauth', client: 'clients/reddit.js',
    auth: 'OAuth2 obligatoire (application Reddit + client_id / client_secret).',
    activation: ['Créer une application sur reddit.com/prefs/apps (compte Reddit gratuit).', 'Échanger client_id/secret contre un bearer token (POST /api/v1/access_token).', 'Appeler oauth.reddit.com avec le token + User-Agent au format <plateforme>:<app>:<version> (par /u/<nom>).'],
    limites: '100 req/min par client ID (en-têtes X-Ratelimit-*). ⚠️ Le JSON public SANS auth est FERMÉ depuis le 28 mai 2026 (403 en général) — il n\'y a plus de lecture anonyme gratuite. RSS Reddit dégradé (~1 req/min + 429/403).',
    endpoints: [
      { methode: 'POST', url: 'https://www.reddit.com/api/v1/access_token', auth: 'Basic client_id:secret' },
      { methode: 'GET', url: 'https://oauth.reddit.com/r/{subreddit}/hot', auth: 'Bearer OAuth' },
    ],
    apporte: 'À OMEGA AI : veille sur les communautés Reddit (musique, marketing, tech) — une fois l\'OAuth en place.',
    bloque: 'Lecture .json anonyme FERMÉE (28 mai 2026). Ne pas promettre « Reddit sans clé » : c\'est faux depuis 2026. Alternative sans clé : Lemmy (rang 5).',
    siteSpecialiste: { slug: 'xchange', nom: 'XchanGe', tacheAidee: 'Classer le fil par badge.', pourquoi: 'XchanGe est le réseau social de l\'écosystème : Reddit est une source de veille sociale — une fois l\'OAuth créé, c\'est XchanGe qui l\'exploite.' },
    sources: ['https://github.com/verebelyin/vibe-quant/blob/HEAD/docs/reddit-access-research.md', 'https://fetchlayer.dev/blog/reddit-api-rate-limits', 'https://dev.to/tonywangca/why-reddit-blocked-unauthenticated-json-in-2026-and-how-to-still-get-reddit-data-58b9'],
  },

  // ── NIVEAU 6 : BLOQUÉ / PAYANT / À VÉRIFIER — NE PAS PROMETTRE ────────
  {
    rang: 23, niveau: 6, niveauLabel: 'Bloqué / payant / à vérifier — NE PAS promettre',
    id: 'meta-graph', nom: 'Meta Graph API (Facebook + Instagram)', categorie: 'publication',
    gratuit: false, sansCompte: false, sansCle: false, navigateur: 'serveur',
    statut: 'bloque', client: null,
    auth: 'App Meta + OAuth + tokens (Page 60 jours) + App Review pour publier.',
    activation: ['Créer une app Meta (gratuite) + compte Instagram Professionnel lié à une Page Facebook.', 'Demander pages_manage_posts, instagram_content_publish, etc.', 'Passer l\'App Review de Meta pour publier (lecture possible avant, publication non).'],
    limites: 'Lecture possible une fois connecté ; PUBLICATION = App Review obligatoire. Instagram : légende 2 200 caractères, 30 hashtags, 20 mentions.',
    endpoints: [{ methode: 'POST', url: 'https://graph.facebook.com/v25.0/{page-id}/feed', auth: 'Page token + App Review' }],
    apporte: 'À OMEGA AI (un jour) : publier directement sur la Page Facebook et Instagram de Steve, sans passer par Muse.',
    bloque: 'AUJOURD\'HUI : ne pas promettre la publication directe. Utiliser publication-organique (rang 11, via Muse, déjà connecté).',
    siteSpecialiste: { slug: 'relay', nom: 'Relay', tacheAidee: 'Diffuser les publications organiques (Facebook, Instagram, Threads).', pourquoi: 'Quand Meta autorisera la publication directe, c\'est Relay qui diffusera — en attendant, Relay utilise Muse.' },
    sources: ['https://github.com/CrisPEngine/crisp-content-engine/blob/main/META_GRAPH_API_REQUIREMENTS_2026.md', 'https://www.agentsws.com/en/docs/conn-meta/'],
  },
  {
    rang: 24, niveau: 6, niveauLabel: 'Bloqué / payant / à vérifier — NE PAS promettre',
    id: 'threads', nom: 'Threads API (Meta)', categorie: 'publication',
    gratuit: false, sansCompte: false, sansCle: false, navigateur: 'serveur',
    statut: 'bloque', client: null,
    auth: 'App Meta + autorisation séparée de FB/IG + App Review.',
    activation: ['Créer une app Meta, autoriser Threads séparément.', 'Passer l\'App Review pour publier.'],
    limites: 'Publication et gestion des réponses via l\'API Threads ; révision requise. Limites exactes non vérifiées ici — à re-vérifier avant toute promesse.',
    endpoints: [],
    apporte: 'À OMEGA AI (un jour) : publier et gérer les réponses Threads directement.',
    bloque: 'AUJOURD\'HUI : ne pas promettre. Utiliser le connecteur Muse threads (déjà connecté) via publication-organique (rang 11).',
    siteSpecialiste: { slug: 'relay', nom: 'Relay', tacheAidee: 'Diffuser les publications organiques (Facebook, Instagram, Threads).', pourquoi: 'Threads fait partie de la diffusion organique de Relay, comme Facebook et Instagram.' },
    sources: ['https://www.agentsws.com/en/docs/conn-meta/'],
  },
  {
    rang: 25, niveau: 6, niveauLabel: 'Bloqué / payant / à vérifier — NE PAS promettre',
    id: 'x-twitter', nom: 'X / Twitter API v2', categorie: 'reseau-social',
    gratuit: false, sansCompte: false, sansCle: false, navigateur: 'serveur',
    statut: 'payant', client: null,
    auth: 'Compte développeur + crédits prépayés. Aucun plan gratuit pour les nouveaux développeurs.',
    activation: ['Créer une app développeur X, acheter des crédits. PAS de gratuit.'],
    limites: 'Pay-per-use depuis fév. 2026 (Basic migré après le 1er juin 2026) : lecture 0,005 $/post, création 0,015 $/post (0,20 $ avec lien) ; plafond 3 M de lectures/mois puis Enterprise. Crédits de bienvenue jusqu\'à 70 $ (après premier achat) — ce n\'est PAS un plan gratuit.',
    endpoints: [],
    apporte: 'Rien gratuitement. Ne pas l\'intégrer tant que Steve n\'a pas approuvé un budget.',
    bloque: 'AUCUN plan gratuit. Ne jamais dire « X gratuit » à Steve. Veille X = via Bluesky / Mastodon / recherche manuelle en attendant.',
    siteSpecialiste: { slug: 'xchange', nom: 'XchanGe', tacheAidee: 'Classer le fil par badge.', pourquoi: 'Si un jour X est payé et branché, c\'est XchanGe (réseau social) qui exploitera sa veille — pas avant.' },
    sources: ['https://www.outstand.so/blog/x-api-pricing', 'https://www.lobstr.io/blog/x-api-pricing'],
  },
  {
    rang: 26, niveau: 6, niveauLabel: 'Bloqué / payant / à vérifier — NE PAS promettre',
    id: 'signal', nom: 'Signal', categorie: 'communication',
    gratuit: false, sansCompte: false, sansCle: false, navigateur: 'non-applicable',
    statut: 'bloque', client: null,
    auth: 'Aucune API publique officielle.',
    activation: ['Aucune voie officielle vérifiée le 8 déc. 2026.'],
    limites: 'Signal ne publie pas d\'API bot / webhook officielle. Les passerelles tierces (signal-cli, etc.) ne sont pas vérifiées ici.',
    endpoints: [],
    apporte: 'Rien aujourd\'hui via une API officielle.',
    bloque: 'NE PAS promettre Signal. Relay liste déjà SMS / courriels comme canaux — Signal n\'en fait pas partie tant qu\'aucune voie officielle n\'est vérifiée.',
    siteSpecialiste: { slug: 'relay', nom: 'Relay', tacheAidee: 'Recevoir, trier et répondre aux messages de tous les canaux.', pourquoi: 'Si une voie officielle apparaît un jour, Relay l\'ajoutera à ses canaux — pas avant.' },
    sources: ['Aucune API officielle vérifiée le 8 déc. 2026 — à re-vérifier avant toute promesse.'],
  },
  {
    rang: 27, niveau: 6, niveauLabel: 'Bloqué / payant / à vérifier — NE PAS promettre',
    id: 'whatsapp-cloud', nom: 'WhatsApp Cloud API (Meta)', categorie: 'communication',
    gratuit: false, sansCompte: false, sansCle: false, navigateur: 'serveur',
    statut: 'a-verifier', client: null,
    auth: 'App Meta + numéro WhatsApp Business + token. Endpoints non vérifiés ici.',
    activation: ['À vérifier : app Meta, WhatsApp Business, vérification du numéro, modèles de messages.'],
    limites: 'Non vérifiées le 8 déc. 2026 — ne pas citer de chiffres.',
    endpoints: [],
    apporte: 'À OMEGA AI (un jour) : écrire aux clients WhatsApp — canal déjà listé dans les outils propres de Relay.',
    bloque: 'Non vérifié : ne rien promettre, ne pas coder avant vérification des endpoints et des coûts (messages modèles payants au-delà du gratuit).',
    siteSpecialiste: { slug: 'relay', nom: 'Relay', tacheAidee: 'Recevoir, trier et répondre aux messages de tous les canaux.', pourquoi: 'WhatsApp est nommé dans les outils propres de Relay — c\'est Relay qui l\'exploitera quand il sera vérifié.' },
    sources: ['Non vérifié le 8 déc. 2026 — à vérifier avant toute implémentation.'],
  },
  {
    rang: 28, niveau: 6, niveauLabel: 'Bloqué / payant / à vérifier — NE PAS promettre',
    id: 'google-agenda', nom: 'Google Agenda + Google Sheets (OAuth)', categorie: 'productivite',
    gratuit: true, sansCompte: false, sansCle: false, navigateur: 'serveur',
    statut: 'a-verifier', client: null,
    auth: 'Compte Google gratuit + OAuth 2.0 (projet Google Cloud, écran de consentement).',
    activation: ['À vérifier : projet Google Cloud, API Agenda/Sheets activées, OAuth, refresh token côté serveur (Kit1).'],
    limites: 'Non vérifiées le 8 déc. 2026 — ne pas citer de chiffres.',
    endpoints: [],
    apporte: 'À OMEGA AI (un jour) : agenda de Steve (booking, spectacles, sorties) et tableaux de suivi partagés.',
    bloque: 'Non vérifié en détail : ne pas coder avant vérification. Les connecteurs Google existent déjà dans Muse (google_calendar, google_sheets) — c\'est la voie simple en attendant.',
    siteSpecialiste: { slug: 'business-ultimum', nom: 'Business Ultimum', tacheAidee: 'Suivre clients et projets ; tenir le tableau de bord d\'une entreprise cliente.', pourquoi: 'Agenda et tableaux = gestion d\'entreprise : Business Ultimum les exploitera quand ils seront vérifiés.' },
    sources: ['Non vérifié en détail le 8 déc. 2026 — connecteurs Muse google_calendar / google_sheets déjà connectés en attendant.'],
  },
];

function getConnecteur(id) {
  return CONNECTEURS_SOCIAL.find((c) => c.id === id) || null;
}

function listerParRang() {
  return [...CONNECTEURS_SOCIAL].sort((a, b) => a.rang - b.rang);
}

function listerParSite(slug) {
  if (!SITES_16.includes(slug)) return [];
  return CONNECTEURS_SOCIAL.filter((c) => c.siteSpecialiste && c.siteSpecialiste.slug === slug)
    .sort((a, b) => a.rang - b.rang);
}

function listerSansCle() {
  return CONNECTEURS_SOCIAL.filter((c) => c.sansCle === true).sort((a, b) => a.rang - b.rang);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { CONNECTEURS_SOCIAL, SITES_16, getConnecteur, listerParRang, listerParSite, listerSansCle };
}
