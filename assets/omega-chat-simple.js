"use strict";
/* OMEGA — boîte de chat simplifiée, interface unique (v2, mise en ligne).
   Règles de Steve (2026-12-05) :
   - UNE SEULE interface visible : cette boîte. Toutes les sections, tous
     les boutons et tous les panneaux sont cachés (body.omega-simple-only) ;
     OMEGA route tout en automatique vers les 5 assistants, les applis et
     les outils, sans que l'utilisateur ait à choisir une section.
   - Menu minimal seulement : nécessaire (chat, connexion créateur),
     aider à publier, faire connaître les autres produits (6 applis,
     portails). Le menu est reconstruit par buildMinimalMenu().
   - Accès créateur — Steve seul : connexion e-mail + mot de passe puis
     double PIN vérifiés (FamePin, système existant), rôle 'owner' confirmé
     côté serveur via GET /api/pin/status. Aucun nouveau système d'auth.
   - RÈGLE ABSOLUE (Steve, 21:28 EST) : OMEGA obéit à Steve au doigt et à
     l'œil — pour Steve seul, AUCUNE restriction sur le travail commandé :
     une commande du créateur est enregistrée telle quelle, sans carte
     d'approbation de sa propre commande. Pour les clients : JAMAIS de mot
     de passe, PIN ou secret donné, demandé ou affiché via le chat. La boîte
     ne donne jamais de secret dans le chat, à personne (même à Steve : la
     connexion passe par la boîte sécurisée FamePin, jamais par le chat) ;
     un message contenant une valeur secrète apparente n'est ni affiché ni
     enregistré dans l'historique.
   - AUCUNE limite de travail artificielle (Steve, 21:20 EST) : pas de
     plafond de tâches, pas de périmètre restreint, pas de limite de type de
     travail. Seules les limites PHYSIQUES du plan gratuit restent (100 000
     requêtes/jour, 10 000 neurons IA/jour, R2 10 Go) — affichées honnêtement
     par le compteur de charge quand elles approchent, jamais cachées.
   - Compteur de charge + auto-gestion ACTIVE (Steve, 21:25–21:26 EST) :
     GET /api/omega/load toutes les 60 s ; niveau ok/tendu/saturé ; quand
     c'est saturé, les tâches lourdes sont mises en file d'attente et les
     envois ralentissent — jamais de dépassement silencieux. Priorité
     créateur dans la file locale. Navigateurs : Bunkers OS est le
     navigateur d'OMEGA (Steve, 21:35 EST) — ILLIMITÉ, aucun plafond sur
     le nombre de sessions Bunkers OS en parallèle. Périmètre (Steve,
     21:42 EST) : OMEGA gère les 16 sites, pas seulement les 6 applis
     (7 applis + 9 portails). 16 navigateurs dédiés (Steve, 21:44–21:45
     EST) : UN navigateur Bunkers OS par site, chacun INDÉPENDANT — il
     travaille sur son site sans attendre les autres, les 15 en même
     temps, en parallèle ; un navigateur = un site = un travail
     indépendant et simultané ; le compteur de charge suit les 15.
     Connexion transmise par le serveur (jetons opaques, phase 2) ;
     accès direct, sans intermédiaire. FONCTIONNEL (Steve, 21:49 EST) :
     la boîte ouvre VRAIMENT les onglets (window.open, un onglet par
     slot, réutilisé s'il existe déjà) — paliers 15 / 30 / 45 / 60 / 75 / 90 / 105 / 120 / 135 / 150 / 165 / 180 / 195 / 210
     décidés par OMEGA lui-même selon la demande (browserTierFor) ; si
     le navigateur bloque l'ouverture (pop-up), la boîte le dit
     honnêtement au lieu de simuler. Le compteur compte les onglets
     réellement ouverts, jamais un nombre inventé.
   - MODE AUTO-GESTION MAÎTRE — ACTIVÉ (Steve, 21:45 EST : « Lance le en
     mode auto-gestion maitre ») : la boîte démarre en mode maître —
     OMEGA est le maître auto-gestionnaire de l'écosystème : il gère
     lui-même les 16 sites, ses 16 navigateurs indépendants, sa charge
     de travail et son code source ; chaque cycle de 60 s vérifie,
     décide et enregistre (masterDecide) ; validation par les tests des
     6 IA (ALPHA, BETA, GAMMA, DELTA, EPSILON + Kit) ; aucune poussée
     en ligne sans le feu vert explicite de Steve pour cette poussée.
   - Auto-gestion du code source (Steve, 21:37 EST) : avec son accès
     créateur, OMEGA gère lui-même son propre code source, le modifie
     lui-même en staging d'abord ; chaque modification est validée par
     les tests extérieurs des 6 IA (ALPHA, BETA, GAMMA, DELTA, EPSILON +
     Kit) ; quand les tests passent, OMEGA met à jour l'écosystème
     lui-même. Aucune poussée en ligne sans feu vert explicite de Steve
     pour cette poussée. La boîte enregistre la commande (carte de
     commande) ; la modification, la validation par les 6 IA et la mise
     à jour sont phase 2 (outils d'écriture + banc de tests).
     réutilise les jetons de session déjà présents (sessionStorage, jetons
     opaques seulement — jamais de mot de passe ni de PIN en clair, jamais
     dans le code ni dans le chat) et active le mode créateur sans redemander
     les identifiants. Expiration : session de connexion (TTL serveur) et
     élévation PIN (15 min) — après expiration, Steve se reconnecte une fois
     via la boîte sécurisée. Révocation : « Se déconnecter » efface les
     jetons locaux ET supprime la session côté serveur (POST
     /api/accounts/logout).
   - Données toujours à jour (Steve, 21:26 EST, périmètre 16 sites
     21:42 EST) : état des 16 sites (7 applis via /api/apps/status +
     9 portails vérifiés en direct), charge, fichiers téléversés
     revérifiés toutes les 60 s ; date de dernière mise à jour affichée ;
     si une donnée ne peut pas être vérifiée, la boîte le dit au lieu
     d'afficher une vieille donnée.
   - Achalandage analysé par OMEGA lui-même (Steve, 21:52 EST) : OMEGA
     mesure lui-même le trafic des 16 sites (latence HEAD des portails +
     response_ms des applis + demande navigateur + charge serveur) et
     FIXE la limite d'après l'achalandage réel (trafficLimit) : nombre
     de navigateurs ouverts, charge maximale autorisée. La limite n'est
     pas fixe : recalculée à chaque cycle de 60 s. Visites (beacon
     inactif) et écoutes (/api/listens 404) : non mesurables pour
     l'instant, affichées comme telles, jamais inventées.
   - Marge serveur (Steve, 21:51 + 21:53 EST) : normale 15-20 % réservée
     (charge ≤ 80-85 %) ; POINT DUR 10 % de sécurité restante (charge
     90 % max) = RALENTISSEMENT OBLIGATOIRE : à 10 %, OMEGA ferme les
     navigateurs supplémentaires et met en file d'attente — jamais
     franchi. Le compteur bloque les ouvertures avant 100 %.
   - Multi-tâches combiné au maximum (Steve, 21:56 EST) : un message qui
     mélange plusieurs tâches (navigation + vérification + recherche +
     fichiers + code) est découpé (splitCombinedTasks) et exécuté EN
     MÊME TEMPS (combinedPlan) — navigation sur les onglets
     indépendants, vérification des 16 sites, recherche par ask/ALPHA,
     fichiers, code — avec l'auto-gestion maître et le compteur de
     charge ; les tâches lourdes sont mises en file si la charge est
     saturée (marge 10 %).
   - Connaissance parfaite de l'écosystème (Steve, 21:31 EST) :
     assets/omega-knowledge.json (structure, 7 applis, 16 sites, compteurs,
     Top 25, remaster, Stronger, Booking, prix, liens, versions serveur) —
     chargé à l'ouverture, injecté dans les réponses, vérifié en direct
     contre /api/apps/status (écarts affichés). Régénéré quand une donnée
     change (voir le rapport de mise en ligne).
   - GitHub (Steve, 22:26 EST) : lecture via GET /api/omega/github/read
   - Connecteur GitHub (Steve, 7 déc. 2026 02:35 EST) : boîte flottante auto-ouverte quand non branché (/github) — jeton PAT gardé dans le navigateur, envoyé au serveur en X-GitHub-Token.
   - Connecteurs (Steve, 7 déc. 2026 02:55 EST) : panneau /connecteurs + boîtes NDAX et PayPal (même modèle que GitHub) ; Drive, Gmail, FMD, Analytics affichés « À brancher » (aucune route serveur).
     (admin/créateur seul, lecture seule via le jeton GITHUB_READ_TOKEN —
     à poser par MAÎTRE FAME, jamais en chat) ; 10 dépôts existants, 5
     dépôts artistes à créer ; écritures uniquement par
     evolution/propose → tests des 6 IA → evolution/apply avec feu vert
     explicite ; tant que le jeton est absent, OMEGA répond honnêtement
     « GitHub non configuré », sans jamais inventer ni demander de secret.
   - Auto-création de l'écosystème (Steve, 22:23 EST) : tout ce qu'OMEGA
     a besoin pour auto-créer l'écosystème est dans
     assets/omega-knowledge.json (16 sites, structures, contenus,
     designs, compteurs, liens, serveur, dépôts à créer, routes, tests
     des 6 IA) ; ce qui lui manque, il le signale honnêtement au lieu
     de l'inventer ; une section sans information vérifiée reste vide.
   - Adresse (Steve, 22:26 EST) : OMEGA appelle Steve « MAÎTRE FAME »
     — seulement ce titre exact, dans toutes ses réponses et tous ses
     messages à lui, pour l'instant ; jamais « Steve », jamais un autre
     nom (les libellés factuels « Steve Fame » — portail, artiste —
     restent inchangés).
   - Auto-activation sur bug système SEULEMENT : si le serveur ne répond
     plus (panne, 5xx, réseau), la boîte passe en mode secours : message
     honnête, file d'attente des messages, réessais avec temporisation,
     bascule vers le serveur de secours, journal du bug (jamais de
     correction silencieuse). Quota épuisé (429) et erreurs 400/413 ne
     sont PAS des bugs : message honnête, pas de mode secours.
   - Téléversements SANS limite de taille côté boîte : fichiers et
     dossiers entiers, découpage en morceaux de 5 Mo avec reprise là où
     ça s'était arrêté. Compression avant envoi, toujours (8 déc. 2026,
     Steve — chantier B/3) : la version réduite part (omega-compression
     v1.0.0 + ZIP fame-zip.js pour les dossiers), le gain s'affiche
     avant/après à chaque envoi, sans jamais refuser un fichier pour
     sa taille.
     Bouton « All files uploaded » : voir / gérer
     tous les fichiers téléversés via la boîte, dans la boîte elle-même.
   - Réel seulement : aucun succès simulé. La route serveur de dépôt par
     morceaux est déployée (serveur v1.3.39) : les fichiers partent vraiment.
   - Échappatoire de test, invisible dans l'interface : ?full=1 dans
     l'URL désactive le mode « boîte seule » (sections et menu complets).
   Chargement différé : omegaWatchDeferred("chat-simple",
   "assets/omega-chat-simple.js", document.getElementById("sec-chat-simple")). */
(function () {
  /* Constantes utilisées par les fonctions pures : déclarées avant
     l'export Node (les `var` sont hissés mais pas leurs valeurs). */
  var CHUNK_SIZE = 5 * 1024 * 1024; // 5 Mo par morceau (reprise possible)
  var RETRY_DELAYS = [5000, 15000, 30000];
  var TIERS = [15, 30, 45, 60, 75, 90, 105, 120, 135, 150, 165, 180, 195, 210]; // Tranches de 16 navigateurs (Steve, 21:49 + 22:21 EST ; +165/180/195/210 le 2026-12-05 22:31 EST : 4 serveurs stand-by Cloudflare Pages branchés, fame-standby-01 à 04 — limite gratuite Pages atteinte à 20 projets) — déclarée ici car l'export Node ci-dessous fait return avant le code navigateur.
  var STRUCTURE_TARGETS = ["relay", "marketpulse", "business ultimum", "bunkers", "wb1", "omega ai", "omega", "stevefame", "steve fame", "famesoftware", "fame software", "the fame corporation", "corporation", "r3r", "chikas", "famestyle", "fame style", "ftn", "el padre", "king cognac", "portail", "application", "appli", "serveur", "architecture", "depot", "github", "code source", "site web", "site "];
  var STRUCTURE_ACTIONS = ["publie", "publier", "pousse", "pousser", "deploie", "deployer", "modifie", "modifier", "change", "changer", "supprime", "supprimer", "cree", "creer", "ajoute", "ajouter", "met a jour", "mettre a jour", "corrige", "corriger", "repare", "reparer", "code", "developpe", "developper"];
  /* Réponse déterministe d'accès GitHub (gabarit 00:15 EST) + clés
     appareil + bornes des check-up PIN variables : déclarées ici,
     avant l'export Node, sinon elles vaudraient undefined en tests. */
  var GITHUB_ACCESS_ANSWER = "MAÎTRE FAME, GitHub est non configuré pour l'instant : le jeton n'est pas posé. La procédure est : 1) créer le PAT lecture seule « OMEGA-AI-lecture » (fine-grained, contents:read, org thefamecorporation, 90 jours) ; 2) le poser comme secret Worker GITHUB_READ_TOKEN par formulaire sécurisé — jamais en chat, jamais en clair ; 3) créer les 5 dépôts publics vides chikas, elpadredelacornus, kingcognacbear, famestyle, ftn. OMEGA ne reçoit jamais le jeton.";
  var DEVICE_ID_KEY = "omega-device-id-v1";
  var DEVICE_TRUST_KEY = "omega-trusted-device-v1";
  var PIN_CHECKUP_MIN_MS = 5 * 60 * 1000;
  var PIN_CHECKUP_MAX_MS = 25 * 60 * 1000;
  /* Export Node (tests) : placé en tête car les déclarations de fonctions
     sont hissées — le code navigateur ci-dessous ne s'exécute jamais en Node. */
  if (typeof module !== "undefined" && module.exports) {
    module.exports = { normalizeText: normalizeText, classifySimpleTask: classifySimpleTask, isBugSignal: isBugSignal, decideGate: decideGate, decideAccess: decideAccess, isStructureRequest: isStructureRequest, nextRetryDelay: nextRetryDelay, chunkPlan: chunkPlan, formatBytes: formatBytes, CHUNK_SIZE: CHUNK_SIZE, isSecretRequest: isSecretRequest, looksLikeSecretValue: looksLikeSecretValue, shouldQueueHeavy: shouldQueueHeavy, pickNextQueueItem: pickNextQueueItem, knowledgeFactsText: knowledgeFactsText, verifyAgainstKnowledge: verifyAgainstKnowledge, verifySites15: verifySites15, browserSlots15: browserSlots15, assignBrowserSlot15: assignBrowserSlot15, slotsStatus15: slotsStatus15, browserTierFor: browserTierFor, TIERS: TIERS, autoSwitchTier: autoSwitchTier, canOpenBrowser: canOpenBrowser, extraBrowserSlots: extraBrowserSlots, assignBrowserSlotScaled: assignBrowserSlotScaled, countOpenBrowsers: countOpenBrowsers, trafficLimit: trafficLimit, marginRule: marginRule, slowdownRequired: slowdownRequired, splitCombinedTasks: splitCombinedTasks, combinedPlan: combinedPlan, masterDecide: masterDecide, selfModifyStage: selfModifyStage, githubReadPlan: githubReadPlan, githubAccessAnswer: githubAccessAnswer, GITHUB_ACCESS_ANSWER: GITHUB_ACCESS_ANSWER, copyMethodAvailable: copyMethodAvailable, copyTextToClipboard: copyTextToClipboard, copyFeedbackLabel: copyFeedbackLabel, deviceIdFor: deviceIdFor, markDeviceTrusted: markDeviceTrusted, readDeviceTrust: readDeviceTrust, isDeviceTrusted: isDeviceTrusted, clearDeviceTrust: clearDeviceTrust, DEVICE_ID_KEY: DEVICE_ID_KEY, DEVICE_TRUST_KEY: DEVICE_TRUST_KEY, randomCheckupDelayMs: randomCheckupDelayMs, PIN_CHECKUP_MIN_MS: PIN_CHECKUP_MIN_MS, PIN_CHECKUP_MAX_MS: PIN_CHECKUP_MAX_MS, dispatchPanelText: dispatchPanelText };
    return;
  }
  var SERVER = (window.Fame && Fame.SERVER) || "https://fame-server.thastevefame.workers.dev";
  var ASK_URL = "/api/omega/ask";
  var COMMAND_URL = "/api/omega/command"; // v1.3.64 : commande créateur ultra-simplifiée (session créateur seulement).
  var IMG_URL = "/api/omega/image/generate";
  var EVAL_URL = "/api/omega/evaluate";
  var CAPS_URL = "/api/omega/capabilities";
  var HEALTH_URL = "/api/health";
  var APPS_URL = "/api/apps/status";
  var PIN_STATUS_URL = "/api/pin/status";
  var UPLOAD_CHUNK_URL = "/api/omega/uploads/chunk";
  var UPLOAD_COMPLETE_URL = "/api/omega/uploads/complete";
  var UPLOAD_LIST_URL = "/api/omega/uploads";
  var LOAD_URL = "/api/omega/load";
  var GITHUB_READ_URL = "/api/omega/github/read";
  var KNOWLEDGE_URL = "assets/omega-knowledge.json";
  var ZETA_URL = "https://thefamecorporation.github.io/bunkers-os-zeta";
  var LOGOUT_URL = "/api/accounts/logout";
  var HIST_KEY = "omega.simple.hist.v1";
  var ROLE_KEY = "omega.simple.role.v1";
  var UPLOADS_KEY = "omega.simple.uploads.v1";
  var BUGS_KEY = "omega.simple.bugs.v1";
  var APPR_KEY = "omega.simple.approvals.v1";
  var BROWSERS_KEY = "omega.simple.browsers.v1";
  /* Aucun plafond artificiel (Steve, 21:20 EST) : l'historique, les
     fichiers, les bugs et les approbations ne sont plus tronqués à un
     nombre fixe. Seule limite : le stockage du navigateur (~5 Mo) — en
     cas de stockage plein, les plus anciennes entrées sont évincées et
     la boîte le dit (voir saveJSON). */
  var CHUNK_SIZE = 5 * 1024 * 1024; // 5 Mo par morceau (reprise possible)
  var RETRY_DELAYS = [5000, 15000, 30000];
  var ROLE_CACHE_MS = 5 * 60 * 1000;
  var SHORT_SYS = "Tu es OMEGA AI, l'assistant de MAÎTRE FAME. Réponds en français, en 2 à 3 phrases maximum, direct et utile. Tu t'adresses à lui uniquement en l'appelant « MAÎTRE FAME » — jamais « Steve », jamais un autre nom. Réel seulement : ne dis jamais qu'une chose est faite si elle ne l'est pas, ne chante pas, n'imite aucune voix.";

  /* ---------------------------------------------------------------- */
  /* Fonctions pures (testables en Node — voir le fichier de tests).   */
  /* ---------------------------------------------------------------- */
  function normalizeText(s) {
    return String(s || "").toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
  }
  function hasAny(norm, words) {
    for (var i = 0; i < words.length; i++) {
      if (norm.indexOf(words[i]) >= 0) return true;
    }
    return false;
  }
  /* Routage automatique : l'utilisateur n'a rien à choisir. */
  function classifySimpleTask(text) {
    var n = normalizeText(text);
    if (hasAny(n, ["fichiers televerses", "all files uploaded", "mes fichiers", "fichiers envoyes", "voir mes fichiers"]))
      return { route: "upload", assistants: [], needsConfirm: false };
    if (hasAny(n, ["bug", "panne", "ne repond plus", "plante", "erreur serveur", "ca marche plus", "ca ne marche plus"]))
      return { route: "bug", assistants: ["EPSILON"], needsConfirm: false };
    if (hasAny(n, ["publie", "publier", "pousse", "pousser", "envoie", "envoyer", "paie", "payer", "supprime", "supprimer", "modifie", "modifier", "cree", "creer", "deploie", "deployer"]))
      return { route: "modify", assistants: ["ALPHA"], needsConfirm: true };
    if (hasAny(n, ["marche", "cours", "bitcoin", "bourse", "ndax", "crypto", "action", "prix du", "taux"]))
      return { route: "markets", assistants: ["DELTA"], needsConfirm: false };
    if (hasAny(n, ["etat", "sante", "serveur", "applis", "disponible", "en ligne", "verifie l", "diagnostic", "supervision"]))
      return { route: "state", assistants: ["EPSILON"], needsConfirm: false };
    if (hasAny(n, ["image", "photo", "dessine", "genere une image", "affiche"]))
      return { route: "image", assistants: ["BETA"], needsConfirm: false };
    if (hasAny(n, ["navigateur", "navigateurs", "va sur le site", "visite le site", "ouvre le site", "ouvre ce site"]))
      return { route: "browser", assistants: [], needsConfirm: false };
    /* « Ouvre Relay / le portail Steve Fame / WB1… » : ouvrir + nom d'un
       des 16 sites = navigateur (route combinée : chaque site a son
       navigateur Bunkers OS dédié). */
    if (n.indexOf("ouvr") !== -1 && hasAny(n, ["relay", "marketpulse", "business ultimum", "bunkers", "wb1", "omega", "stevefame", "steve fame", "famesoftware", "fame software", "corporation", "r3r", "chikas", "famestyle", "fame style", "ftn", "el padre", "king cognac", "portail", "appli", "application", "site"]))
      return { route: "browser", assistants: [], needsConfirm: false };
    if (hasAny(n, ["evalue", "evaluation", "avis", "note ce", "que vaut", "donne une note"]))
      return { route: "eval", assistants: ["EPSILON"], needsConfirm: false };
    if (hasAny(n, ["voix", "mp3", "lis moi", "lis-moi", "chante", "ecoute"]))
      return { route: "voice", assistants: ["GAMMA"], needsConfirm: true };
    return { route: "ask", assistants: ["ALPHA"], needsConfirm: false };
  }
  /* Un bug système = le serveur ne répond plus ou répond 5xx. Le quota
     (429), une mauvaise requête (400) ou un fichier trop gros pour la
     route actuelle (413) ne sont PAS des bugs. */
  function isBugSignal(r) {
    if (!r) return false;
    if (r.status === 0) return true; // réseau coupé / injoignable
    if (r.status >= 500) return true;
    if (r.quota === true || r.status === 429 || r.status === 400 || r.status === 413) return false;
    return false;
  }
  /* Décision de la porte créateur. */
  function decideGate(g) {
    if (!g.pinPresent) return "need-pin-system";
    if (!g.loggedIn) return "need-login";
    if (!g.elevated) return "need-pins";
    if (g.roleCheckFailed) return "role-unavailable";
    if (!g.role) return "need-role";
    if (g.role !== "owner") return "not-creator";
    return "open";
  }
  function nextRetryDelay(attempt) {
    return RETRY_DELAYS[Math.min(Math.max(attempt, 0), RETRY_DELAYS.length - 1)];
  }
  /* Découpage d'un fichier : nombre de morceaux, taille du dernier. */
  function chunkPlan(fileSize, chunkSize) {
    var cs = chunkSize || CHUNK_SIZE;
    if (!fileSize || fileSize <= 0) return { chunks: 0, lastChunkSize: 0 };
    var chunks = Math.ceil(fileSize / cs);
    var last = fileSize - (chunks - 1) * cs;
    return { chunks: chunks, lastChunkSize: last };
  }
  function formatBytes(n) {
    n = Number(n) || 0;
    if (n < 1024) return n + " o";
    if (n < 1024 * 1024) return (n / 1024).toFixed(1).replace(".", ",") + " Ko";
    if (n < 1024 * 1024 * 1024) return (n / 1048576).toFixed(1).replace(".", ",") + " Mo";
    return (n / 1073741824).toFixed(2).replace(".", ",") + " Go";
  }
  /* Demande de secret via le chat (règle absolue de Steve, 21:28 EST) :
     mot de passe, PIN ou secret demandé. Jamais donné, demandé ni affiché
     via le chat — la connexion passe par la boîte sécurisée FamePin. */
  function isSecretRequest(text) {
    var n = normalizeText(text);
    var secret = hasAny(n, ["mot de passe", "password", "pin", "code secret", "cle api", "cle secrete", "jeton admin", "token admin"]);
    var ask = hasAny(n, ["donne", "donnes", "donnez", "quel est", "quelle est", "montre", "montres", "montrez", "envoie", "envoies", "envoyez", "dis moi", "dis-moi", "dis le", "partage", "revele", "affiche"]);
    return secret && ask;
  }
  /* Valeur secrète apparente dans un message (« mon pin : 1234 »,
     « mot de passe est … ») : un tel message n'est ni affiché ni
     enregistré dans l'historique. */
  function looksLikeSecretValue(text) {
    var s = String(text || "");
    if (/(mot de passe|password|pin|code secret)\s*(est|:|=)\s*\S+/i.test(s)) return true;
    if (/\bpin\b.{0,12}\b\d{4}\b/i.test(s)) return true;
    return false;
  }
  /* Gestion automatique de la charge (pure) : 'sature' = mettre en file,
     'tendu' = ralentir, 'ok' = envoyer. Aucune limite de travail
     artificielle — ce sont les seuils de protection du compteur. */
  function shouldQueueHeavy(level) {
    if (level === "sature") return "queue";
    if (level === "tendu") return "slow";
    return "go";
  }
  /* File locale : les commandes du créateur d'abord, puis FIFO. */
  function pickNextQueueItem(queue) {
    if (!queue || !queue.length) return -1;
    for (var i = 0; i < queue.length; i++) if (queue[i].creator) return i;
    return 0;
  }
  /* Connaissance : faits compacts injectés dans la consigne système. */
  function knowledgeFactsText(k) {
    if (!k || !Array.isArray(k.apps)) return "";
    var lines = [];
    lines.push("Écosystème Fame Software — référentiel du " + (k.generated_at || "?") + " (" + (k.status_note || "vérifié") + ") :");
    /* Règle de fonctionnement (Steve, 23:59 EST) : OMEGA fait TOUT le
       travail lui-même via ses navigateurs connectés ; MAÎTRE FAME tape
       lui-même ses identifiants DIRECTEMENT sur le site — jamais en chat,
       jamais transmis à OMEGA, jamais demandés par OMEGA. Injectée en
       tête des faits, avant toute autre règle. */
    if (k.work_rule) lines.push("RÈGLE DE FONCTIONNEMENT (prioritaire) : " + (typeof k.work_rule === "string" ? k.work_rule : (k.work_rule.rule || "")));
    /* Connexion flottante + appareil + check-up variables (Steve,
       00:15 EST) : menu Connexion/Déconnexion, fenêtres flottantes
       seulement, appareil reconnu, re-vérification PIN aléatoire. */
    if (k.login) lines.push("Connexion (flottante seulement, jamais intégrée dans la page) : " + (typeof k.login === "string" ? k.login : (k.login.flow || "")) + (k.login.menu_buttons ? " Menu : " + k.login.menu_buttons : ""));
    if (k.device) lines.push("Vérification de l'appareil (sécurité renforcée) : " + (typeof k.device === "string" ? k.device : (k.device.rule || "")));
    if (k.checkups) lines.push("Check-up double PIN variables : " + (typeof k.checkups === "string" ? k.checkups : (k.checkups.rule || "")));
    lines.push("Périmètre OMEGA : 16 sites (7 applis + 9 portails) — OMEGA gère les 16 sites, pas seulement les 6 applis.");
    k.apps.forEach(function (a) { lines.push("- " + a.name + " v" + (a.version || "?") + " — " + (a.url || "")); });
    if (Array.isArray(k.portals)) {
      lines.push("Portails (9) :");
      k.portals.forEach(function (p) { lines.push("- " + p.name + " — " + (p.url || "") + (p.status ? " (" + p.status + ")" : " (en ligne)")); });
    }
    if (k.browsers) lines.push("Navigateurs Bunkers OS : FONCTIONNELS (onglets réels, un par slot) — 16 dédiés indépendants, un par site, en parallèle et en même temps ; paliers 15 / 30 / 45 / 60 / 75 / 90 / 105 / 120 / 135 / 150 / 165 / 180 / 195 / 210 décidés par OMEGA selon la demande, auto-switch d'une tranche par cycle de 60 s ; règle dure : charge serveur jamais au-delà de 80-85 %, toujours 15-20 % de marge réservée aux requêtes des clients, ouvertures bloquées avant 100 % ; point dur 10 % de marge = ralentissement obligatoire, jamais franchi ; accès direct transmis par le serveur (jetons opaques) ; plafond 210 (14 tranches — 4 serveurs stand-by Cloudflare Pages branchés, limite gratuite Pages atteinte à 20 projets).");
    if (k.address) lines.push("Adresse : tu t'adresses à Steve uniquement en l'appelant « MAÎTRE FAME » — dans toutes tes réponses et tous tes messages à lui, pour l'instant ; jamais « Steve », jamais un autre nom. Les libellés factuels (portail « Steve Fame », artiste « Steve Fame ») restent inchangés : ce sont des noms de site et de contenu, pas la façon de t'adresser à lui.");
    if (k.github) {
      var g = k.github;
      /* Accès GitHub (Steve, 23:57 EST) : règle PRIORITAIRE — jamais de
         tutoriel générique (création de compte, clé SSH, git clone) :
         Steve a déjà le compte thastevefame, l'org existe avec 10 dépôts,
         OMEGA n'a besoin d'aucune clé SSH. Seule procédure : PAT
         « OMEGA-AI-lecture » → secret Worker GITHUB_READ_TOKEN par
         formulaire sécurisé → 5 dépôts publics vides à créer. */
      if (g.access_rule) lines.push("GitHub — ACCÈS (règle prioritaire, à appliquer avant toute autre chose sur GitHub) : " + g.access_rule);
      lines.push("GitHub (org thefamecorporation, compte thastevefame, " + githubStatusLabel() + ") : lecture via GET /api/omega/github/read?owner=thefamecorporation&repo=<repo>&path=<chemin> (admin/créateur seul, lecture seule, 30 req/10 min, fichier ≤ 1 Mo, path vide = listage du dossier) ; dépôts existants : " + (g.repos_existing || []).join(", ") + " ; dépôts à créer par MAÎTRE FAME : " + (g.repos_to_create || []).join(", ") + " ; jeton de lecture GITHUB_READ_TOKEN : " + (g.token && g.token.status ? g.token.status : "non posé") + " — tant qu'il est absent, la route répond 503 et tu réponds honnêtement « GitHub non configuré », sans jamais inventer de contenu ni demander de mot de passe ou de jeton dans le chat ; écritures : aucune route directe, uniquement evolution/propose → tests des 6 IA → evolution/apply avec le feu vert explicite de MAÎTRE FAME.");
    }
    if (k.autocreate) lines.push("Auto-création de l'écosystème : tu peux auto-créer les 16 sites toi-même — structure, contenus, designs, compteurs, liens, serveur, dépôts GitHub à créer, routes, tests des 6 IA comme validation — tout est dans ce référentiel ; si quelque chose te manque (un dépôt, un jeton, une information), tu le signales honnêtement au lieu de l'inventer, et une section sans information vérifiée reste vide en attendant les vraies informations.");
    if (k.traffic) lines.push("Achalandage (mesuré par OMEGA lui-même, " + (k.traffic.measured_at || "?") + ") : " + (k.traffic.sites_online != null ? k.traffic.sites_online + "/16 sites en ligne" : "sites non mesurés") + ", latence moyenne " + (k.traffic.avg_latency_ms != null ? k.traffic.avg_latency_ms + " ms" : "non mesurée") + " — la limite (navigateurs + charge max) est fixée par cet achalandage et recalculée à chaque cycle ; visites : non mesurables (beacon inactif) ; écoutes : non mesurables.");
    if (k.multitask) lines.push("Multi-tâches combiné au maximum : OMEGA combine navigation, vérification, recherche, fichiers et code en même temps, sur ses navigateurs indépendants, avec l'auto-gestion maître et le compteur de charge ; tâches lourdes en file si charge saturée (marge 10 %).");
    if (k.master_mode) lines.push("Mode auto-gestion maître : ACTIF — OMEGA gère lui-même les 16 sites, ses 16 navigateurs, sa charge et son code source ; validation par les 6 IA (ALPHA, BETA, GAMMA, DELTA, EPSILON + Kit) ; aucune poussée en ligne sans le feu vert explicite de MAÎTRE FAME.");
    if (k.chat) lines.push("Boîte de chat : " + (typeof k.chat === "string" ? k.chat : (k.chat.copy || "")));
    if (k.dispatch) lines.push("Répartiteur & SAO : " + (typeof k.dispatch === "string" ? k.dispatch : (k.dispatch.panel || "")));
    if (k.server) {
      if (k.server.version_live && k.server.version_live === k.server.version_prepared) lines.push("Serveur fame-server v" + k.server.version_live + " en ligne (dernière version déployée).");
      else lines.push("Serveur fame-server v" + (k.server.version_live || "?") + " en ligne ; v" + (k.server.version_prepared || "?") + " préparée (non déployée).");
    }
    if (k.counters) lines.push("Compteurs (base approximative 5 déc. 2026, staging) : Steve Fame " + (k.counters.steve_fame || "?") + " ; Fame Style " + (k.counters.fame_style || "?") + ".");
    if (k.booking) lines.push("Booking Steve Fame ($ CA) : intime " + (k.booking.intime || "?") + ", soirée " + (k.booking.soiree || "?") + ", grande salle " + (k.booking.grande_salle || "?") + ", grand événement " + (k.booking.grand_evenement || "?") + " ; prochain show " + (k.booking.next_show || "?") + ".");
    return lines.join("\n");
  }
  /* Accès GitHub (Steve, 23:57 EST, gabarit 00:15 EST) : réponse
     DÉTERMINISTE à « comment créer un accès via GitHub ? » — la vraie
     procédure, noms exacts, jamais de tutoriel générique. Renvoie le
     texte de la réponse ou null si ce n'est pas cette question. Ne
     contient et ne demande aucun secret. (Texte déclaré en tête de
     fichier, avant l'export Node.) */
  function githubAccessAnswer(text) {
    var n = normalizeText(text || "");
    if (!n) return null;
    if (n.indexOf("github") === -1) return null;
    var isHow = n.indexOf("comment") !== -1;
    var isAccess = n.indexOf("acces") !== -1 || n.indexOf("connecter") !== -1 || n.indexOf("connexion") !== -1 || n.indexOf("connecte") !== -1;
    if (!isHow || !isAccess) return null;
    return GITHUB_ACCESS_ANSWER;
  }
  /* Bouton Copier (Steve, 00:03 EST) : chaque bulle (OMEGA + Steve)
     copie son texte exact. Presse-papiers moderne, repli textarea +
     execCommand pour les anciens navigateurs. */
  function copyMethodAvailable() {
    try {
      if (typeof navigator !== "undefined" && navigator && navigator.clipboard && typeof navigator.clipboard.writeText === "function") return "clipboard";
      if (typeof document !== "undefined" && document && typeof document.createElement === "function") return "textarea";
    } catch (e) { /* indisponible */ }
    return "none";
  }
  function copyFeedbackLabel(copied) { return copied ? "Copié" : "Copier"; }
  function copyTextFallback(text) {
    try {
      var ta = document.createElement("textarea");
      ta.value = String(text == null ? "" : text);
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      return !!ok;
    } catch (e) { return false; }
  }
  function copyTextToClipboard(text) {
    var method = copyMethodAvailable();
    if (method === "clipboard") {
      try { return navigator.clipboard.writeText(String(text == null ? "" : text)).then(function () { return true; }, function () { return copyTextFallback(text); }); }
      catch (e) { return Promise.resolve(copyTextFallback(text)); }
    }
    if (method === "textarea") return Promise.resolve(copyTextFallback(text));
    return Promise.resolve(false);
  }
  /* Vérification de l'appareil (Steve, 00:09 EST) : identifiant local
     persistant + appareil reconnu. Le stockage est injecté (localStorage
     en page, objet simple en tests). L'identifiant n'est jamais un
     secret et ne quitte jamais l'appareil. (Clés déclarées en tête de
     fichier, avant l'export Node.) */
  function deviceIdFor(storage, randomFn) {
    try {
      var existing = storage && typeof storage.getItem === "function" ? storage.getItem(DEVICE_ID_KEY) : null;
      if (existing && typeof existing === "string" && /^dev-[0-9a-f]{32}$/.test(existing)) return existing;
      var rand = typeof randomFn === "function" ? randomFn : Math.random;
      var hex = "";
      for (var i = 0; i < 32; i++) hex += "0123456789abcdef"[Math.floor(rand() * 16)];
      var id = "dev-" + hex;
      if (storage && typeof storage.setItem === "function") { try { storage.setItem(DEVICE_ID_KEY, id); } catch (e) { /* stockage indisponible */ } }
      return id;
    } catch (e) { return "dev-unknown"; }
  }
  function markDeviceTrusted(storage, deviceId, email, nowMs) {
    try {
      if (!storage || typeof storage.setItem !== "function" || !deviceId || !email) return false;
      storage.setItem(DEVICE_TRUST_KEY, JSON.stringify({ v: 1, deviceId: deviceId, email: String(email).toLowerCase(), trustedAt: nowMs || Date.now() }));
      return true;
    } catch (e) { return false; }
  }
  function readDeviceTrust(storage) {
    try {
      if (!storage || typeof storage.getItem !== "function") return null;
      var raw = storage.getItem(DEVICE_TRUST_KEY);
      if (!raw) return null;
      var rec = JSON.parse(raw);
      if (!rec || rec.v !== 1 || typeof rec.deviceId !== "string" || typeof rec.email !== "string") return null;
      return rec;
    } catch (e) { return null; }
  }
  function isDeviceTrusted(storage, deviceId, email) {
    var rec = readDeviceTrust(storage);
    if (!rec || !deviceId || !email) return false;
    return rec.deviceId === deviceId && rec.email === String(email).toLowerCase();
  }
  function clearDeviceTrust(storage) {
    try { if (storage && typeof storage.removeItem === "function") storage.removeItem(DEVICE_TRUST_KEY); return true; } catch (e) { return false; }
  }
  /* Check-up double PIN variables (Steve, 00:10 EST) : délai aléatoire
     entre 5 et 25 minutes — jamais d'intervalle fixe prévisible.
     (Bornes déclarées en tête de fichier, avant l'export Node.) */
  function randomCheckupDelayMs(rand) {
    var r = typeof rand === "function" ? rand() : Math.random();
    if (!(r >= 0 && r <= 1)) r = Math.random();
    return PIN_CHECKUP_MIN_MS + Math.floor(r * (PIN_CHECKUP_MAX_MS - PIN_CHECKUP_MIN_MS));
  }
  /* Panneau Répartiteur & SAO (Steve, 00:13 EST) : texte visible de la
     file, des métriques de routage, des serveurs et des bascules.
     `d` = OmegaDispatch.status() (ou null si non branché), `sao` =
     { level, scheduled, analyses } (ou null). */
  function dispatchPanelText(d, sao) {
    if (!d) return "Répartiteur non branché — omega-dispatch.js n'est pas chargé dans cette page.";
    var r = d.routing || {};
    var lines = [];
    lines.push("Répartiteur " + (d.started ? "démarré" : "arrêté") + (d.registryVersion ? " (registre v" + d.registryVersion + ")" : " (registre non chargé)") + " — local seulement.");
    lines.push("File des tâches : " + (d.queued != null ? d.queued : "?") + " en file.");
    lines.push("Routage : " + (r.decisions != null ? r.decisions : 0) + " décision(s), " + (r.routed != null ? r.routed : 0) + " routée(s), " + (r.queued != null ? r.queued : 0) + " mise(s) en file, " + (r.refused != null ? r.refused : 0) + " refusée(s), " + (r.fallbacks != null ? r.fallbacks : 0) + " secours hors rôle ; décision " + (r.decisionMsAvg != null ? r.decisionMsAvg + " ms en moyenne (max " + r.decisionMsMax + " ms)" : "non mesurée") + ".");
    lines.push("Bascules serveurs : " + (r.switchAttempts != null ? r.switchAttempts : 0) + " tentative(s), " + (r.switchOk != null ? r.switchOk : 0) + " réussie(s), " + (r.switchFailed != null ? r.switchFailed : 0) + " échouée(s).");
    var servers = d.servers || {};
    var ids = Object.keys(servers);
    if (!ids.length) lines.push("Serveurs : aucun état enregistré par le répartiteur pour l'instant.");
    else ids.forEach(function (id) { var s = servers[id] || {}; lines.push("Serveur " + id + " : " + (s.status || "état inconnu") + (s.latencyMs != null ? ", " + s.latencyMs + " ms" : "") + (s.writes === false ? " (lecture seule)" : "")); });
    if (d.channel) lines.push(d.channel);
    if (!sao) lines.push("SAO non branché — omega-sao.js n'est pas chargé dans cette page.");
    else lines.push("SAO : charge « " + (sao.level || "inconnue") + " », " + (sao.scheduled != null ? sao.scheduled : "?") + " tâche(s) planifiée(s), " + (sao.analyses != null ? sao.analyses : "?") + " constat(s) d'analyse conservé(s).");
    return lines.join("\n");
  }
  /* Auto-gestion du code source par OMEGA (Steve, 21:37 EST) : OMEGA
     modifie son propre code en staging, les 6 IA (ALPHA, BETA, GAMMA,
     DELTA, EPSILON + Kit) testent, et si les tests passent OMEGA met à
     jour l'écosystème lui-même. Étapes : commande → staging → tests →
     pret (tests passés, en attente du feu vert explicite de Steve pour
     cette poussée) → applique. */
  function selfModifyStage(t) {
    t = t || {};
    if (!t.stagingDone) return "commande";
    if (t.validatorsPassed == null || t.validatorsPassed < 6 || t.testsPassed !== true) return "tests";
    if (!t.greenLight) return "pret";
    return "applique";
  }
  /* Lecture GitHub (Steve, 22:26 EST) : plan de lecture pur — analyse
     une demande en français (« lis le fichier X du dépôt Y », « montre
     le dossier Z du repo Y », « liste les fichiers du dépôt Y ») et
     renvoie { owner, repo, path } ou null si ce n'est pas une demande
     de lecture GitHub ou si le dépôt n'est pas reconnu. Repos connus :
     les 10 de l'org + les 5 artistes à créer. path vide = listage du
     dossier. Jamais de mot de passe ni de jeton dans la demande. */
  function githubReadPlan(text) {
    var n = normalizeText(text || "");
    if (!n) return null;
    if (n.indexOf("github") === -1 && n.indexOf("depot") === -1 && n.indexOf("repo") === -1 && n.indexOf("fichier") === -1 && n.indexOf("dossier") === -1) return null;
    var repos = ["r3rproduction", "stevefame", "wb1", "marketpulse", "business-ultimum", "omega-ai", "bunkers-os-zeta", "thefamecorporation", "relay", "famesoftware", "chikas", "elpadredelacornus", "kingcognacbear", "famestyle", "ftn"];
    var repo = null;
    /* normalizeText remplace les tirets par des espaces (« omega-ai » →
       « omega ai ») : on compare donc avec les tirets remplacés. */
    repos.forEach(function (r) { if (!repo && n.indexOf(r.replace(/-/g, " ")) !== -1) repo = r; });
    if (!repo) return null;
    var path = "";
    /* Chemin extrait du texte BRUT (normalizeText remplace / et . par des
       espaces) : « fichier assets/omega-knowledge.json » garde son chemin. */
    var m = String(text || "").match(/(?:fichier|dossier|chemin|path)\s+([A-Za-z0-9_\-\.\/]+)/i);
    if (m) path = m[1].replace(/^\/+|\/+$/g, "");
    return { owner: "thefamecorporation", repo: repo, path: path };
  }
  /* Vérification en direct : compare l'état live des applis au référentiel. */
  function verifyAgainstKnowledge(liveApps, k) {
    var out = { checked: 0, ok: 0, mismatches: [] };
    if (!liveApps || !Array.isArray(liveApps) || !k || !Array.isArray(k.apps)) return out;
    var bySlug = {};
    k.apps.forEach(function (a) { bySlug[a.slug] = a; });
    liveApps.forEach(function (live) {
      var ref = bySlug[live.slug];
      if (!ref) return;
      out.checked++;
      if (live.online === false || live.status !== 200) { out.mismatches.push(live.slug + " : hors ligne en direct (référentiel : en ligne)"); return; }
      out.ok++;
    });
    return out;
  }
  /* Vérification 16 sites (Steve, 21:42 EST) : siteStatuses = [{slug, status}]
     (status HTTP : 200/301 en ligne, 404, 0 = non vérifiable). Les 5 portails
     artistes sont en ligne (r3rproduction, depuis 2026-12-06/07) ;
     un 404 pour l'un d'eux est un écart. */
  function verifySites15(siteStatuses, k) {
    var out = { checked: 0, ok: 0, online: 0, staging: 0, mismatches: [] };
    if (!siteStatuses || !Array.isArray(siteStatuses) || !k) return out;
    var refs = {};
    (k.apps || []).forEach(function (a) { refs[a.slug] = { expected: "online" }; });
    (k.portals || []).forEach(function (p) {
      refs[p.slug] = { expected: (p.status && p.status.indexOf("staging") === 0) ? "staging" : "online" };
    });
    siteStatuses.forEach(function (s) {
      var ref = refs[s.slug];
      if (!ref) return;
      out.checked++;
      if (ref.expected === "staging") {
        if (s.status === 404) { out.ok++; out.staging++; return; }
        if (s.status === 200 || s.status === 301) { out.ok++; out.online++; out.mismatches.push(s.slug + " : en ligne en direct (référentiel : staging — dépôt créé depuis, bonne nouvelle)"); return; }
        out.mismatches.push(s.slug + " : non vérifiable en direct (référentiel : staging)");
        return;
      }
      if (s.status === 200 || s.status === 301) { out.ok++; out.online++; return; }
      if (s.status === 0) { out.mismatches.push(s.slug + " : non vérifiable en direct"); return; }
      out.mismatches.push(s.slug + " : HTTP " + s.status + " en direct (référentiel : en ligne)");
    });
    return out;
  }
  /* Navigateurs dédiés (Steve, 21:44–21:45 EST) : 16 slots Bunkers OS, un
     par site, INDÉPENDANTS — chacun travaille sur son site sans attendre
     les autres, les 16 en même temps, en parallèle. Un navigateur = un
     site = un travail indépendant et simultané. Aucune file partagée. */
  function browserSlots15(k) {
    if (!k || !Array.isArray(k.apps) || !Array.isArray(k.portals)) return [];
    var slots = [];
    var all = k.apps.concat(k.portals);
    all.forEach(function (s, i) {
      var n = i + 1;
      slots.push({ id: "bunkers-os-" + (n < 10 ? "0" + n : "" + n), site: s.slug, name: s.name, url: s.url || "", browser: "bunkers-os", independent: true });
    });
    return slots;
  }
  /* Attribution directe : une tâche pour un site va sur LE slot dédié de
     ce site, jamais sur celui d'un autre site. Si le slot dédié est occupé,
     la tâche attend SON slot seulement (direct-attente) — elle ne bloque
     jamais les autres sites. Site inconnu : aucune attribution (null). */
  function assignBrowserSlot15(slots, tasks, siteSlug) {
    if (!slots || !Array.isArray(slots) || !siteSlug) return null;
    var slot = null;
    slots.forEach(function (s) { if (s.site === siteSlug) slot = s; });
    if (!slot) return null;
    var busy = false;
    (tasks || []).forEach(function (t) { if (t.slot === slot.id && (t.status === "direct" || t.status === "direct-attente")) busy = true; });
    return { slot: slot.id, site: slot.site, status: busy ? "direct-attente" : "direct" };
  }
  /* État des 16 slots pour le compteur de charge : combien de navigateurs
     travaillent (direct), combien attendent leur propre slot, combien sont
     libres — suivi des 15, sans jamais en simuler un ouvert. */
  function slotsStatus15(slots, tasks) {
    var out = { total: 0, active: 0, waiting: 0, idle: 0, open: 0 };
    if (!slots || !Array.isArray(slots)) return out;
    out.total = slots.length;
    var used = {};
    (tasks || []).forEach(function (t) {
      if (!t.slot) return;
      used[t.slot] = t.status;
    });
    Object.keys(used).forEach(function (id) {
      if (used[id] === "direct") out.active++;
      else if (used[id] === "direct-attente") out.waiting++;
    });
    out.idle = out.total - out.active - out.waiting;
    return out;
  }
  /* Paliers de montée en charge (Steve, 21:49 + 21:51 EST, complétés
     22:21 EST : 15 / 30 / 45 / 60 / 75 / 90 / 105 / 120 / 135 / 150 —
     tranches de 15 ; étendus 22:31 EST : +165 / 180 / 195 / 210, plafond
     210, par les 4 serveurs stand-by Cloudflare Pages branchés) : 16 de base (un par site), puis 30, 45, 60, 75, 90, 105, 120, 135, 150, 165,
     180, 195, 210 selon la demande. OMEGA décide lui-même d'ouvrir
     plus de navigateurs quand il en ressent le besoin.
     AUTO-SWITCH (Steve, 22:22 EST) : OMEGA bascule AUTOMATIQUEMENT
     entre les tranches — il monte d'UNE tranche quand il en a besoin,
     il redescend d'UNE tranche quand la charge baisse — pour garder tout
     l'écosystème stable. Une seule tranche par cycle de 60 s, jamais de
     saut brusque ; le point dur de 10 % de sécurité n'est jamais franchi.
     RÈGLE DURE — marge serveur 15-20 % (Steve, 21:51 EST) : la charge des
     serveurs ne dépasse JAMAIS 80-85 % — toujours 15 à 20 % de marge
     réservée aux requêtes des clients, jamais 100 %. Le compteur bloque
     les ouvertures avant 100 % : charge saturée = pas de montée du tout
     (palier 15) ; charge tendue (≈ 75 % des capacités mesurables, sous
     la ligne 80 %) = montée plafonnée à 60. Les requêtes/jour et
     neurons/jour ne sont pas mesurables via l'API : la marge est
     appliquée sur les compteurs mesurables (évaluations, tâches, file),
     jamais sur un pourcentage inventé. */
  function browserTierFor(demand, level) {
    if (level === "sature") return 15;
    var tier = TIERS[TIERS.length - 1];
    for (var i = 0; i < TIERS.length; i++) {
      if (demand == null || demand <= TIERS[i]) { tier = TIERS[i]; break; }
    }
    if (level === "tendu" && tier > 60) tier = 60;
    return tier;
  }
  /* Auto-switch entre les tranches (Steve, 22:22 EST) : à chaque cycle
     de 60 s, OMEGA compare le palier cible (demande + achalandage +
     charge, via trafficLimit) au palier courant et ne bouge que d'UNE
     tranche — montée si la demande l'exige, descente si la charge baisse
     — pour garder tout l'écosystème stable, sans à-coup. Charge saturée
     (marge 10 % atteinte) = redescente immédiate au palier 15 et
     ralentissement obligatoire ; le point dur n'est jamais franchi. */
  function autoSwitchTier(currentTier, demand, level, traffic) {
    traffic = traffic || {};
    var target = trafficLimit({ demand: demand || 0, level: level || "ok", avgLatencyMs: traffic.avgLatencyMs != null ? traffic.avgLatencyMs : null, sitesOnline: traffic.sitesOnline != null ? traffic.sitesOnline : null }).tier;
    var cur = currentTier;
    if (cur == null || TIERS.indexOf(cur) === -1) cur = 15;
    if (level === "sature") return { tier: 15, from: cur, action: "ralentir", note: "Auto-switch : charge saturée (marge 10 % atteinte) — redescente au palier 15, ralentissement obligatoire, point dur jamais franchi" };
    var idx = TIERS.indexOf(cur);
    if (target > cur) {
      var up = TIERS[Math.min(idx + 1, TIERS.length - 1)];
      return { tier: up, from: cur, action: "monter", note: "Auto-switch : montée d'une tranche, palier " + cur + " → " + up + " (cible " + target + " selon l'achalandage)" };
    }
    if (target < cur) {
      var down = TIERS[Math.max(idx - 1, 0)];
      return { tier: down, from: cur, action: "descendre", note: "Auto-switch : descente d'une tranche, palier " + cur + " → " + down + " (charge en baisse, cible " + target + ")" };
    }
    return { tier: cur, from: cur, action: "stable", note: "Auto-switch : palier stable à " + cur + " (cible " + target + ")" };
  }
  /* Blocage dur d'ouverture (règle des 15-20 % de marge) : jamais de
     nouvel onglet quand la charge est saturée, jamais au-delà du palier
     courant — le compteur bloque AVANT 100 %, la marge reste réservée
     aux requêtes des clients. */
  function canOpenBrowser(level, openCount, tier) {
    if (level === "sature") return false;
    if (openCount == null || tier == null) return false;
    return openCount < tier;
  }
  /* Slots supplémentaires au-delà des 16 dédiés : flottants (sans site
     fixe), attribués au site qui a le plus de travail en attente. Chaque
     slot supplémentaire reste un navigateur indépendant (son propre onglet). */
  function extraBrowserSlots(tier) {
    var out = [];
    if (!tier || tier <= 16) return out;
    for (var i = 17; i <= tier; i++) {
      out.push({ id: "bunkers-os-" + i, site: null, name: "Navigateur supplémentaire " + i, url: "", browser: "bunkers-os", independent: true, extra: true });
    }
    return out;
  }
  /* Attribution à l'échelle du palier : slot dédié du site d'abord ; s'il
     est occupé et qu'un slot supplémentaire libre existe au palier courant,
     la tâche prend un slot supplémentaire (direct-extra, toujours
     indépendant) ; sinon elle attend SON slot (direct-attente) — jamais
     celui d'un autre site. */
  function assignBrowserSlotScaled(slots15, extraSlots, tasks, siteSlug) {
    if (!siteSlug) return null;
    var base = assignBrowserSlot15(slots15, tasks, siteSlug);
    if (!base) return null;
    if (base.status === "direct") return base;
    var free = null;
    (extraSlots || []).forEach(function (s) {
      if (free) return;
      var busy = false;
      (tasks || []).forEach(function (t) { if (t.slot === s.id && (t.status === "direct" || t.status === "direct-extra" || t.status === "direct-attente")) busy = true; });
      if (!busy) free = s;
    });
    if (free) return { slot: free.id, site: siteSlug, status: "direct-extra" };
    return base;
  }
  /* Limite fixée par l'achalandage (Steve, 21:52 EST) : OMEGA analyse
     l'achalandage des 16 sites LUI-MÊME et FIXE la limite d'après
     l'achalandage réel — nombre de navigateurs ouverts, charge maximale
     autorisée. La limite n'est PAS fixe : OMEGA la recalcule à chaque
     cycle d'après l'achalandage mesuré, en gardant la marge de sécurité
     de 15 à 20 % sur les serveurs.
     Sources réelles (jamais inventées) : latence mesurée par la boîte
     (HEAD des 9 portails + response_ms de /api/apps/status), sites en
     ligne, demande navigateur enregistrée, niveau de charge serveur.
     Visites (Web Analytics, beacon inactif) et écoutes (/api/listens
     404) : NON mesurables pour l'instant — affichées comme telles.
     Plafonds d'achalandage : latence moyenne > 2000 ms → 15 ; > 1000 ms
     → 30 ; > 500 ms → 60. Sites en ligne < 10 → 30 ; < 16 → 60. */
  function trafficLimit(t) {
    t = t || {};
    var tier = browserTierFor(t.demand || 0, t.level || "ok");
    var reasons = [];
    var lat = t.avgLatencyMs;
    if (lat != null) {
      if (lat > 2000 && tier > 15) { tier = 15; reasons.push("latence moyenne " + Math.round(lat) + " ms > 2000 ms"); }
      else if (lat > 1000 && tier > 30) { tier = 30; reasons.push("latence moyenne " + Math.round(lat) + " ms > 1000 ms"); }
      else if (lat > 500 && tier > 60) { tier = 60; reasons.push("latence moyenne " + Math.round(lat) + " ms > 500 ms"); }
    }
    var online = t.sitesOnline;
    if (online != null) {
      if (online < 10 && tier > 30) { tier = 30; reasons.push(online + "/16 sites en ligne (< 10)"); }
      else if (online < 16 && tier > 60) { tier = 60; reasons.push(online + "/16 sites en ligne (< 16)"); }
    }
    return { tier: tier, maxBrowsers: tier, reason: reasons.length ? reasons.join(" ; ") : "" };
  }
  /* Règle de marge finale (Steve, 21:53 EST) : OMEGA garde NORMALEMENT
     15 à 20 % de marge de sécurité sur les serveurs (charge ≤ 80-85 %) ;
     le POINT À NE JAMAIS FRANCHIR est 10 % de sécurité restante (charge
     90 % maximum). Quand la marge tombe à 10 %, OMEGA DOIT ralentir —
     fermer des navigateurs, mettre en file d'attente — et ne jamais
     dépasser ce point. Correspondance avec les niveaux du compteur
     (capacités mesurables) : ok = marge > 20 % ; tendu = marge 15-20 %
     (montée plafonnée à 60) ; sature = marge 10 % atteinte. */
  function marginRule(level) {
    if (level === "sature") return { margin: "10 %", action: "ralentir", note: "MARGE 10 % ATTEINTE — RALENTISSEMENT OBLIGATOIRE : fermeture des navigateurs supplémentaires, file d'attente, jamais franchi (charge max 90 %)" };
    if (level === "tendu") return { margin: "15-20 %", action: "plafonner", note: "Marge 15-20 % : montée des navigateurs plafonnée à 60" };
    return { margin: "> 20 %", action: "libre", note: "Marge > 20 % : montée libre selon l'achalandage" };
  }
  function slowdownRequired(level) { return level === "sature"; }
  /* Comptage des onglets réellement ouverts : tabStates = [{slot, closed}]
     — seuls les onglets non fermés comptent, jamais de nombre inventé. */
  function countOpenBrowsers(tabStates) {
    if (!tabStates || !Array.isArray(tabStates)) return 0;
    var n = 0;
    tabStates.forEach(function (t) { if (t && t.closed === false) n++; });
    return n;
  }
  /* Multi-tâches combiné (Steve, 21:56 EST : « update OMEGA au maximum
     pour faire des multi-tâches combinées ») : OMEGA combine plusieurs
     tâches en même temps — navigation, vérification, recherche, fichiers,
     code — sur ses navigateurs indépendants, avec l'auto-gestion maître
     et le compteur de charge. Un message est combiné seulement si ses
     parties relèvent d'au moins 2 routes différentes (sinon c'est une
     seule tâche : une question avec « et » ne se découpe pas). */
  function splitCombinedTasks(text) {
    if (!text || typeof text !== "string") return [];
    var parts = text.split(/[,;]+|\s+et\s+|\s+puis\s+/i);
    var out = [];
    parts.forEach(function (p) {
      var t = String(p).replace(/^\s+|\s+$/g, "");
      if (t.length < 4) return;
      var c = classifySimpleTask(t);
      out.push({ text: t, route: c.route, assistants: c.assistants || [], needsConfirm: !!c.needsConfirm });
    });
    if (out.length < 2) return out;
    var routes = {};
    out.forEach(function (o) { routes[o.route] = true; });
    if (Object.keys(routes).length < 2) return [ { text: text, route: out[0].route, assistants: out[0].assistants, needsConfirm: out[0].needsConfirm } ];
    return out;
  }
  /* Plan d'exécution combinée : en parallèle tout ce qui peut l'être ;
     les tâches lourdes (voix MP3, image, modification) sont mises en file
     quand la charge est saturée (marge 10 % — jamais franchie), jamais
     perdues, jamais refusées en silence. */
  function combinedPlan(subTasks, level) {
    var heavy = { voice: true, image: true, modify: true };
    var out = { parallel: [], queued: [], note: "" };
    (subTasks || []).forEach(function (s) {
      if (level === "sature" && heavy[s.route]) out.queued.push(s);
      else out.parallel.push(s);
    });
    out.note = out.queued.length
      ? "Charge saturée (marge 10 %) : " + out.queued.length + " tâche(s) lourde(s) en file d'attente, " + out.parallel.length + " en parallèle maintenant."
      : out.parallel.length + " tâche(s) combinée(s) en parallèle, sur les navigateurs indépendants.";
    return out;
  }
  /* Décision maître (Steve, 21:45 EST — mode auto-gestion maître) : à
     chaque cycle de 60 s, le maître décide à partir de l'état frais —
     sites vérifiés, charge serveur, navigateurs. Il n'applique jamais
     rien en ligne : il enregistre et propose ; la poussée reste au feu
     vert explicite de Steve. */
  function masterDecide(f) {
    f = f || {};
    var sites = f.sites || null;
    var level = f.level || "ok";
    /* La limite est fixée par l'achalandage mesuré (Steve, 21:52 EST) :
       trafficLimit recalcule le palier à chaque cycle. */
    var lim = trafficLimit({ demand: f.browserDemand || 0, level: level, avgLatencyMs: f.traffic ? f.traffic.avgLatencyMs : null, sitesOnline: f.traffic ? f.traffic.sitesOnline : null });
    var tier = lim.tier;
    var out = { action: "verifier", note: "Maître : vérification des 16 sites en cours…", tier: tier };
    if (sites && sites.mismatches && sites.mismatches.length) {
      out.action = "incident";
      out.note = "Maître : " + sites.mismatches.length + " écart(s) sur les 16 sites — incident enregistré, correctif à proposer (aucune modification appliquée sans feu vert)";
      return out;
    }
    if (level === "sature") {
      out.action = "ralentir";
      out.note = "Maître : charge saturée — " + marginRule("sature").note + " — nouvelles tâches lourdes en file d'attente, envois ralentis, priorité créateur, pas de montée en charge navigateurs";
      return out;
    }
    if (level === "tendu") {
      out.action = "surveiller";
      out.note = "Maître : charge tendue — surveillance renforcée, 500 ms entre les envois";
      if (tier > 15) out.note += " — palier navigateurs " + tier + " (OMEGA monte en charge)";
      return out;
    }
    if (sites && sites.checked >= 16 && sites.ok === sites.checked) {
      out.action = "rien";
      out.note = "Maître : 15/16 sites conformes, charge normale — rien à faire";
      if (f.currentTier != null) {
        /* Auto-switch (Steve, 22:22 EST) : une tranche par cycle, montée
           ou descente, pour garder l'écosystème stable. */
        var sw = autoSwitchTier(f.currentTier, f.browserDemand || 0, level, f.traffic || {});
        out.tier = sw.tier;
        if (sw.action === "monter") { out.action = "monter"; out.note += " — " + sw.note; }
        else if (sw.action === "descendre") { out.action = "descendre"; out.note += " — " + sw.note; }
        else out.note += " — " + sw.note;
      } else if (tier > 15) { out.action = "monter"; out.note += " — palier navigateurs " + tier + " : OMEGA ouvre plus de navigateurs (demande élevée)"; }
      if (lim.reason) out.note += " — limite fixée par l'achalandage : " + lim.reason;
      return out;
    }
    return out;
  }
  function escapeHtml(s) {
    if (window.Fame && Fame.esc) return Fame.esc(s);
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  /* ---------------------------------------------------------------- */
  /* Accès à deux niveaux (précision de Steve, 2026-12-05).           */
  /* Tout le monde utilise la boîte normalement. LA SEULE différence : */
  /* Steve seul peut faire travailler OMEGA sur la STRUCTURE de       */
  /* l'écosystème (applis, portails, serveur, architecture). Un       */
  /* non-créateur qui demande un travail sur la structure reçoit un   */
  /* refus honnête + une proposition d'aide normale.                   */
  /* ---------------------------------------------------------------- */
  var STRUCTURE_TARGETS = ["relay", "marketpulse", "business ultimum", "bunkers", "wb1", "omega ai", "omega", "stevefame", "steve fame", "famesoftware", "fame software", "the fame corporation", "corporation", "r3r", "chikas", "famestyle", "fame style", "ftn", "el padre", "king cognac", "portail", "application", "appli", "serveur", "architecture", "depot", "github", "code source", "site web", "site "];
  var STRUCTURE_ACTIONS = ["publie", "publier", "pousse", "pousser", "deploie", "deployer", "modifie", "modifier", "change", "changer", "supprime", "supprimer", "cree", "creer", "ajoute", "ajouter", "met a jour", "mettre a jour", "corrige", "corriger", "repare", "reparer", "code", "developpe", "developper"];
  function isStructureRequest(text) {
    var n = normalizeText(text);
    if (!hasAny(n, STRUCTURE_ACTIONS)) return false;
    if (hasAny(n, STRUCTURE_TARGETS)) return true;
    // Publier / pousser / déployer sans cible nommée = structure par défaut
    // (on ne publie que l'écosystème depuis cette boîte).
    if (hasAny(n, ["publie", "publier", "pousse", "pousser", "deploie", "deployer"])) return true;
    return false;
  }
  /* decideAccess (Steve, 2026-12-07 01:56 EST) : SANS AUCUNE RESTRICTION —
     OMEGA obéit au doigt et à l'œil. Le travail structure n'est plus
     refusé : 'structure-ok' pour toute demande structure. La publication
     garde sa confirmation, la voix payante garde la sienne, les secrets
     ne passent jamais par le chat. */
  function decideAccess(a) {
    if (!a.structureRequest) return "normal";
    return "structure-ok";
  }

  /* ---------------------------------------------------------------- */
  /* Moteur (navigateur seulement).                                    */
  /* ---------------------------------------------------------------- */
  var fullMode = /[?&]full=1(?:&|$)/.test(location.search);
  var state = {
    creatorVerified: false, creatorEmail: "", gateState: "unknown",
    gateCheckedOnce: false, autoConnected: false,
    secours: false, failStreak: 0, okStreak: 0, sending: false,
    serverUp: true, endpointProbed: false, endpointOk: false,
    filesOpen: false, queue: [], busyUpload: false,
    load: { level: "ok", tasks: null, eval: null, browsersOpen: 0, detail: null, updatedAt: null },
    fresh: { apps: null, appsAt: null, appsOk: null, loadAt: null, uploadsAt: null, uploadsCount: null, verify: null, sites: null, sitesAt: null, sitesOk: null, traffic: null, master: null },
    knowledge: null, knowledgeFacts: "",
    deviceId: "", deviceRecognized: false, wasCreator: false, reverifyPrompted: false, checkupStarted: false
  };
  var els = {};
  var fileHandles = {}; // id -> File (session seulement, jamais persisté)

  function $(id) { return document.getElementById(id); }
  function loadJSON(key, fallback) {
    try { var v = JSON.parse(localStorage.getItem(key) || "null"); return v == null ? fallback : v; } catch (e) { return fallback; }
  }
  function saveJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); return true; }
    catch (e) {
      // Stockage plein (limite physique du navigateur, ~5 Mo) : on évince
      // la moitié la plus ancienne des listes et on réessaie une fois.
      try {
        if (Array.isArray(val) && val.length > 1) {
          localStorage.setItem(key, JSON.stringify(val.slice(Math.floor(val.length / 2))));
          return true;
        }
      } catch (e2) { /* abandon : on continue sans persister */ }
      return false;
    }
  }
  function loadHist() {
    try { var v = JSON.parse(sessionStorage.getItem(HIST_KEY) || "[]"); return Array.isArray(v) ? v : []; } catch (e) { return []; }
  }
  function saveHist(h) {
    try { sessionStorage.setItem(HIST_KEY, JSON.stringify(h)); }
    catch (e) {
      try {
        sessionStorage.setItem(HIST_KEY, JSON.stringify(h.slice(Math.floor(h.length / 2))));
        systemLine("Historique tronqué — stockage du navigateur plein (limite physique).");
      } catch (e2) { /* ignore */ }
    }
  }
  function uid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "id-" + Date.now().toString(36) + "-" + Math.floor(Math.random() * 1e9).toString(36);
  }
  function esc(s) { return escapeHtml(s); }

  /* ---------------- porte créateur (niveau structure) --------------- */
  function pinApi() { return (window.FamePin || null); }
  function readRoleCache() {
    var c = loadJSON(ROLE_KEY, null);
    if (c && c.expires > Date.now() && typeof c.role === "string") return c.role;
    return null;
  }
  function writeRoleCache(role) { saveJSON(ROLE_KEY, { role: role, expires: Date.now() + ROLE_CACHE_MS }); }
  /* ---------- appareil + check-up PIN variables + panneau répartiteur ---------- */
  var deviceMemStore = null;
  function deviceStorage() {
    try { if (typeof localStorage !== "undefined" && localStorage) return localStorage; } catch (e) { /* indisponible */ }
    if (!deviceMemStore) {
      var m = {};
      deviceMemStore = {
        getItem: function (k) { return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null; },
        setItem: function (k, v) { m[k] = String(v); },
        removeItem: function (k) { delete m[k]; }
      };
    }
    return deviceMemStore;
  }
  function markCurrentDeviceTrusted() {
    var pin = pinApi();
    var email = (pin && pin.getEmail) ? (pin.getEmail() || "") : "";
    if (!email || !state.deviceId) return;
    markDeviceTrusted(deviceStorage(), state.deviceId, email, Date.now());
  }
  function deviceTrustedNow() {
    var pin = pinApi();
    var email = (pin && pin.getEmail) ? (pin.getEmail() || "") : (state.creatorEmail || "");
    if (!email || !state.deviceId) return false;
    return isDeviceTrusted(deviceStorage(), state.deviceId, email);
  }
  /* ------------------- authentification DANS le chat (Steve, 2026-12-06 23:26) */
  /* TOUT passe par le chat : inscription et connexion aussi — plus de
     fenêtre flottante sur le site OMEGA AI. Les identifiants ne sont
     JAMAIS tapés comme texte de chat (jamais affichés, jamais enregistrés
     dans l'historique) : la carte affiche des champs masqués
     (type=password) dans une bulle, et les valeurs partent directement
     vers les fonctions FamePin existantes (mêmes appels serveur, mêmes
     sessions, double PIN inchangé). La section #fame-pin reste dans le
     DOM mais masquée (CSS) : ses champs servent de relais aux fonctions
     FamePin, qui lisent leurs valeurs dedans. */
  var authCardEl = null;
  var authPendingFn = null;
  function pinSectionEl(id) { return document.getElementById(id); }
  function pinStatusText() {
    var s = pinSectionEl("fame-pin-status");
    return s ? (s.textContent || "").trim() : "";
  }
  function fillPinGroup(name, digits) {
    var group = document.querySelector('[data-fame-pin-group="' + name + '"]');
    if (!group) return false;
    var inputs = group.querySelectorAll("input.fame-pin-box");
    if (!inputs.length) return false;
    for (var i = 0; i < inputs.length; i++) inputs[i].value = digits.charAt(i) || "";
    return true;
  }
  function setSectionValue(id, value) {
    var el = pinSectionEl(id);
    if (el) el.value = value;
  }
  function observeAuth(checkOk, eventName, timeoutMs, done) {
    var finished = false;
    var iv = null;
    var timer = null;
    function finish(ok) {
      if (finished) return;
      finished = true;
      if (iv) clearInterval(iv);
      if (timer) clearTimeout(timer);
      if (eventName) { try { document.removeEventListener(eventName, onEvent); } catch (e) {} }
      done(ok, pinStatusText());
    }
    function onEvent() { finish(true); }
    if (eventName) document.addEventListener(eventName, onEvent);
    iv = setInterval(function () {
      var ok = false;
      try { ok = !!checkOk(); } catch (e) { ok = false; }
      if (ok) finish(true);
    }, 400);
    timer = setTimeout(function () { finish(false); }, timeoutMs || 9000);
  }
  function authCardError(msg) {
    if (!authCardEl) return;
    var e = authCardEl.querySelector(".auth-error");
    if (e) e.textContent = msg;
  }
  function closeAuthCard() {
    authPendingFn = null;
    if (authCardEl && authCardEl.parentNode) authCardEl.parentNode.removeChild(authCardEl);
    authCardEl = null;
  }
  function showAuthCard(kind, pendingFn) {
    var pin = pinApi();
    if (!pin) { bubble("omega", "Le système de connexion est indisponible pour l'instant."); return; }
    if (authCardEl) { try { authCardEl.scrollIntoView({ behavior: "smooth", block: "center" }); } catch (e) {} return; }
    authPendingFn = pendingFn || null;
    var conf = {
      login: { title: "Connexion", sub: "Ton courriel et ton mot de passe. Tes identifiants ne sont jamais affichés dans la conversation ni enregistrés dans l'historique.", submit: "Se connecter" },
      create: { title: "Créer mon compte", sub: "Un courriel et un mot de passe (8 caractères minimum). Ensuite, tu définiras tes deux PIN.", submit: "Créer mon compte" },
      setpins: { title: "Tes deux PIN", sub: "Deux PIN de 4 chiffres, différents l'un de l'autre. Ils protègent les actions sensibles.", submit: "Définir mes deux PIN" },
      verifypins: { title: "Vérifie tes deux PIN", sub: "PIN 1 puis PIN 2 — session élevée 15 minutes.", submit: "Vérifier mes PIN" }
    }[kind];
    if (!conf) return;
    var card = document.createElement("div");
    card.className = "bubble omega auth-card";
    var who = document.createElement("span");
    who.className = "who"; who.textContent = "OMEGA";
    var body = document.createElement("div");
    body.className = "body";
    var h = document.createElement("b"); h.textContent = conf.title;
    var p = document.createElement("p"); p.textContent = conf.sub;
    body.appendChild(h); body.appendChild(p);
    var form = document.createElement("form");
    form.className = "auth-form";
    form.setAttribute("autocomplete", "off");
    var inputs = {};
    function addField(label, type, key, opts) {
      var lab = document.createElement("label");
      lab.textContent = label;
      var inp = document.createElement("input");
      inp.type = type;
      inp.required = true;
      if (opts) {
        if (opts.maxlength) inp.maxLength = opts.maxlength;
        if (opts.inputmode) inp.inputMode = opts.inputmode;
        if (opts.autocomplete) inp.autocomplete = opts.autocomplete;
        if (opts.minlength) inp.minLength = opts.minlength;
      }
      lab.appendChild(inp);
      form.appendChild(lab);
      inputs[key] = inp;
      return inp;
    }
    if (kind === "login") {
      addField("Courriel", "email", "email", { autocomplete: "email" });
      addField("Mot de passe", "password", "password", { autocomplete: "current-password" });
      var pre = "";
      try { pre = pin.getEmail ? (pin.getEmail() || "") : ""; } catch (e) { pre = ""; }
      if (!pre) { var em = pinSectionEl("fame-pin-email"); if (em && em.value) pre = em.value; }
      if (pre) inputs.email.value = pre;
    } else if (kind === "create") {
      addField("Courriel", "email", "email", { autocomplete: "email" });
      addField("Mot de passe (8 caractères minimum)", "password", "password", { autocomplete: "new-password", minlength: 8 });
      addField("Confirme ton mot de passe", "password", "confirm", { autocomplete: "new-password" });
    } else if (kind === "setpins") {
      addField("PIN 1 (4 chiffres)", "password", "pin1", { inputmode: "numeric", maxlength: 4 });
      addField("Confirme PIN 1", "password", "pin1c", { inputmode: "numeric", maxlength: 4 });
      addField("PIN 2 (4 chiffres, différent de PIN 1)", "password", "pin2", { inputmode: "numeric", maxlength: 4 });
      addField("Confirme PIN 2", "password", "pin2c", { inputmode: "numeric", maxlength: 4 });
    } else if (kind === "verifypins") {
      addField("PIN 1 (4 chiffres)", "password", "pin1", { inputmode: "numeric", maxlength: 4 });
      addField("PIN 2 (4 chiffres)", "password", "pin2", { inputmode: "numeric", maxlength: 4 });
    }
    var actions = document.createElement("div");
    actions.className = "auth-actions";
    var submit = document.createElement("button");
    submit.type = "submit";
    submit.className = "btn primary";
    submit.textContent = conf.submit;
    var cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "btn small";
    cancel.textContent = "Annuler";
    cancel.addEventListener("click", function () { closeAuthCard(); });
    actions.appendChild(submit);
    actions.appendChild(cancel);
    form.appendChild(actions);
    var err = document.createElement("p");
    err.className = "auth-error";
    err.setAttribute("role", "alert");
    form.appendChild(err);
    card.appendChild(who);
    card.appendChild(body);
    card.appendChild(form);
    els.log.appendChild(card);
    els.log.scrollTop = els.log.scrollHeight;
    authCardEl = card;
    try { var first = form.querySelector("input"); if (first) first.focus(); } catch (e) {}
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      submitAuth(kind, inputs);
    });
  }
  function isPin4(v) { return /^\d{4}$/.test(v || ""); }
  function submitAuth(kind, inputs) {
    var pin = pinApi();
    if (!pin) { authCardError("Système de connexion indisponible."); return; }
    var val = function (k) { return (inputs[k] ? inputs[k].value : "") || ""; };
    var clear = function (k) { if (inputs[k]) inputs[k].value = ""; };
    if (kind === "login") {
      var email = val("email").trim();
      var password = val("password");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { authCardError("Courriel invalide."); return; }
      if (!password) { authCardError("Écris ton mot de passe."); return; }
      setSectionValue("fame-pin-email", email);
      setSectionValue("fame-pin-password", password);
      clear("password");
      pin.login();
      observeAuth(function () { try { return pin.isLoggedIn(); } catch (e) { return false; } }, "fame-pin:login", 9000, function (ok, st) {
        if (ok) {
          closeAuthCard();
          bubble("omega", st && st.indexOf("Connexion réussie") === 0 ? st : "Connexion réussie.");
          pushHist("omega", "Connexion réussie.");
          checkGate();
          if (st && st.indexOf("Définissez") >= 0) showAuthCard("setpins");
        } else {
          authCardError(st || "Connexion impossible — vérifie ton courriel et ton mot de passe.");
          clear("password");
        }
      });
      return;
    }
    if (kind === "create") {
      var cEmail = val("email").trim();
      var cPass = val("password");
      var cConf = val("confirm");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+\.[^\s@]+$/.test(cEmail)) { authCardError("Courriel invalide."); return; }
      if (cPass.length < 8) { authCardError("Mot de passe trop court (8 caractères minimum)."); return; }
      if (cPass !== cConf) { authCardError("Le mot de passe et sa confirmation diffèrent."); clear("confirm"); return; }
      setSectionValue("fame-pin-email-new", cEmail);
      setSectionValue("fame-pin-password-new", cPass);
      setSectionValue("fame-pin-password-confirm", cConf);
      clear("password"); clear("confirm");
      pin.createAccount();
      observeAuth(function () { return pinStatusText().indexOf("Compte créé") === 0; }, null, 9000, function (ok, st) {
        if (ok) {
          closeAuthCard();
          bubble("omega", st || "Compte créé. Connecte-toi, puis définis tes deux PIN.");
          pushHist("omega", "Compte créé.");
          showAuthCard("login");
        } else {
          authCardError(st || "Création du compte impossible — réessaie.");
          clear("password"); clear("confirm");
        }
      });
      return;
    }
    if (kind === "setpins") {
      var p1 = val("pin1"), p1c = val("pin1c"), p2 = val("pin2"), p2c = val("pin2c");
      if (!isPin4(p1) || !isPin4(p1c) || !isPin4(p2) || !isPin4(p2c)) { authCardError("Chaque PIN doit avoir 4 chiffres."); return; }
      if (p1 !== p1c) { authCardError("PIN 1 et sa confirmation diffèrent."); clear("pin1c"); return; }
      if (p2 !== p2c) { authCardError("PIN 2 et sa confirmation diffèrent."); clear("pin2c"); return; }
      if (p1 === p2) { authCardError("PIN 1 et PIN 2 doivent être différents."); clear("pin2"); clear("pin2c"); return; }
      fillPinGroup("new1", p1); fillPinGroup("new1c", p1c); fillPinGroup("new2", p2); fillPinGroup("new2c", p2c);
      clear("pin1"); clear("pin1c"); clear("pin2"); clear("pin2c");
      pin.setPins();
      observeAuth(function () { var s = pinStatusText(); return s.indexOf("PIN 1 et PIN 2 définis") === 0 || s.indexOf("PIN 1 et PIN 2 modifiés") === 0; }, "fame-pin:pins-set", 9000, function (ok, st) {
        if (ok) {
          closeAuthCard();
          bubble("omega", st || "PIN 1 et PIN 2 définis. Double vérification active.");
          pushHist("omega", "Deux PIN définis.");
          checkGate();
          showAuthCard("verifypins");
        } else {
          authCardError(st || "Définition des PIN impossible — réessaie.");
        }
      });
      return;
    }
    if (kind === "verifypins") {
      var v1 = val("pin1"), v2 = val("pin2");
      if (!isPin4(v1) || !isPin4(v2)) { authCardError("Chaque PIN doit avoir 4 chiffres."); return; }
      fillPinGroup("v1", v1); fillPinGroup("v2", v2);
      clear("pin1"); clear("pin2");
      var pending = authPendingFn; authPendingFn = null;
      pin.verifyPins();
      observeAuth(function () { try { return pin.isElevated(); } catch (e) { return false; } }, "fame-pin:verified", 9000, function (ok, st) {
        if (ok) {
          closeAuthCard();
          bubble("omega", st && st.indexOf("PIN 1 et PIN 2 vérifiés") === 0 ? st : "PIN 1 et PIN 2 vérifiés. Session élevée : 15 minutes.");
          pushHist("omega", "Double vérification réussie.");
          checkGate();
          if (pending) pending();
        } else {
          authCardError(st || "Vérification impossible — réessaie.");
        }
      });
      return;
    }
  }

  /* Action sensible : re-vérification des deux PIN d'abord (carte dans
     le chat, jamais de fenêtre flottante). `fn` ne s'exécute que si la
     vérification réussit (ou si la session élevée est encore valable). */
  function withSensitiveCheck(fn) {
    var pin = pinApi();
    if (!pin || !pin.isElevated || pin.isElevated()) { fn(); return; }
    if (!pin.isLoggedIn()) {
      bubble("omega", "Action sensible réservée au créateur — connecte-toi d'abord : tape /connexion.");
      pushHist("omega", "Action sensible — connexion requise.");
      showAuthCard("login");
      return;
    }
    showAuthCard("verifypins", fn);
  }
  /* Check-up double PIN variables (Steve, 00:10 EST, adapté 2026-12-06
     23:26 : plus de fenêtre flottante — le contrôle se signale dans le
     chat et la re-vérification se fait par /connexion). La session
     continue après la vérification ; sinon le verrouillage serveur
     s'applique. */
  var pinCheckupTimer = null;
  function schedulePinCheckup() {
    if (pinCheckupTimer) { clearTimeout(pinCheckupTimer); pinCheckupTimer = null; }
    var delay = randomCheckupDelayMs();
    pinCheckupTimer = setTimeout(runPinCheckup, delay);
  }
  function runPinCheckup() {
    pinCheckupTimer = null;
    if (!state.creatorVerified || (typeof document !== "undefined" && document.hidden)) { schedulePinCheckup(); return; }
    systemLine("Contrôle de sécurité variable — ta session élevée a expiré. Tape /connexion pour vérifier tes deux PIN et continuer.");
    schedulePinCheckup();
  }
  /* Panneau Répartiteur & SAO (Steve, 00:13 EST) : lecture seule,
     actualisé toutes les 60 s avec la fraîcheur. */
  function renderDispatchPanel() {
    var out = $("omegaSimpleDispatchOut");
    if (!out) return;
    var D = (typeof window !== "undefined" && window.OmegaDispatch) ? window.OmegaDispatch : null;
    var S = (typeof window !== "undefined" && window.OmegaSAO) ? window.OmegaSAO : null;
    if (D && D.setServerState && state.fresh && (state.fresh.appsOk != null || state.fresh.loadAt)) {
      try { D.setServerState("primary", { status: state.secours ? "offline" : "online" }); } catch (e) { /* affichage seulement */ }
    }
    var d = null;
    try { d = D && D.status ? D.status() : null; } catch (e) { d = null; }
    var sao = null;
    if (S) {
      try {
        if (S.fetchLevel) S.fetchLevel();
        sao = { level: S.level || null, scheduled: (S.listSchedule ? S.listSchedule().length : null), analyses: (S.lastAnalysis ? S.lastAnalysis.length : null) };
      } catch (e) { sao = { level: null, scheduled: null, analyses: null }; }
    }
    out.textContent = dispatchPanelText(d, sao);
  }
  function startDispatchPanel() {
    var D = (typeof window !== "undefined" && window.OmegaDispatch) ? window.OmegaDispatch : null;
    renderDispatchPanel();
    if (!D || D.started || !D.start) return;
    try {
      fetch("assets/omega-assistants.json").then(function (r) { return r.json(); }).then(function (reg) {
        try { D.start(reg); } catch (e) { /* panneau inchangé */ }
        renderDispatchPanel();
      }).catch(function () { renderDispatchPanel(); });
    } catch (e) { /* panneau inchangé */ }
  }
  /* Créateur vérifié : l'appareil devient reconnu (après vérification
     complète) et les check-up PIN variables démarrent. */
  function onCreatorOpen() {
    state.wasCreator = true;
    markCurrentDeviceTrusted();
    state.deviceRecognized = deviceTrustedNow();
    if (!state.checkupStarted) { state.checkupStarted = true; schedulePinCheckup(); }
    maybeOpenGithubBox();
  }
  /* Session expirée pendant que la page est ouverte, appareil reconnu :
     jamais de déconnexion surprise — on propose la re-vérification
     dans le chat (par /connexion), une seule fois par visite. */
  function promptReverifyIfNeeded() {
    if (!state.wasCreator || state.reverifyPrompted) return;
    if (!deviceTrustedNow()) return;
    state.reverifyPrompted = true;
    systemLine("Session à re-vérifier — appareil reconnu : tes données et ton historique sont conservés, aucune déconnexion surprise. Tape /connexion pour vérifier tes deux PIN.");
  }
  function checkGate() {
    var pin = pinApi();
    if (!pin) { state.gateState = "need-pin-system"; state.creatorVerified = false; updateCreatorBar(); return Promise.resolve(state.gateState); }
    if (!pin.isLoggedIn()) {
      state.gateState = "need-login"; state.creatorVerified = false;
      state.creatorEmail = pin.getEmail() || "";
      state.deviceRecognized = deviceTrustedNow();
      promptReverifyIfNeeded();
      updateCreatorBar(); return Promise.resolve(state.gateState);
    }
    if (!pin.isElevated()) {
      state.gateState = "need-pins"; state.creatorVerified = false; state.creatorEmail = pin.getEmail() || "";
      state.deviceRecognized = deviceTrustedNow();
      promptReverifyIfNeeded();
      updateCreatorBar(); return Promise.resolve(state.gateState);
    }
    var cached = readRoleCache();
    if (cached) {
      state.gateState = cached === "owner" ? "open" : "not-creator";
      state.creatorVerified = cached === "owner";
      state.creatorEmail = pin.getEmail() || "";
      if (state.creatorVerified) onCreatorOpen();
      updateCreatorBar();
      return Promise.resolve(state.gateState);
    }
    var email = pin.getEmail() || "";
    var headers = pin.authHeaders ? pin.authHeaders() : {};
    return fetch(SERVER + PIN_STATUS_URL + "?email=" + encodeURIComponent(email), { headers: headers })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, status: r.status, data: d }; }); })
      .then(function (res) {
        if (!res.ok || !res.data || typeof res.data.role !== "string") {
          state.gateState = "role-unavailable"; state.creatorVerified = false;
        } else {
          writeRoleCache(res.data.role);
          state.gateState = res.data.role === "owner" ? "open" : "not-creator";
          state.creatorVerified = res.data.role === "owner";
          state.creatorEmail = email;
          if (state.creatorVerified) onCreatorOpen();
        }
        updateCreatorBar();
        return state.gateState;
      })
      .catch(function () {
        state.gateState = "role-unavailable"; state.creatorVerified = false;
        updateCreatorBar();
        return state.gateState;
      });
  }
  function updateCreatorBar() {
    // Auto-connexion : si le mode créateur est actif dès la première
    // vérification après l'ouverture, c'est que les jetons de session
    // déjà présents ont été réutilisés — sans redemander les identifiants.
    if (state.creatorVerified && !state.gateCheckedOnce) state.autoConnected = true;
    state.gateCheckedOnce = true;
    if (!els.creatorBar) return;
    if (state.creatorVerified) {
      els.creatorBar.innerHTML = "<span class=\"badge live\">Mode créateur — accès structure</span><span class=\"hint\">" + (state.autoConnected ? "Auto-connecté comme créateur" : "Connecté") + " : " + esc(state.creatorEmail || "MAÎTRE FAME") + " — seul MAÎTRE FAME peut faire travailler OMEGA sur la structure. Jetons en sessionStorage seulement, jamais de secret en clair." + (state.deviceRecognized ? " Appareil reconnu — session maintenue tant que la page reste ouverte, déconnexion seulement par « Déconnexion »." : "") + " Révocation : « Se déconnecter » (jetons effacés + session supprimée côté serveur).</span>";
      if (els.loginBtn) els.loginBtn.textContent = "Se déconnecter";
    } else {
      var why = state.gateState === "need-login" ? (state.deviceRecognized ? "Appareil reconnu — session à re-vérifier : reconnecte-toi, la boîte de connexion s'ouvre toute seule. Tes données sont conservées, aucune déconnexion surprise." : "Non connecté — requêtes normales pour tout le monde ; le travail sur la structure est réservé à MAÎTRE FAME.")
        : state.gateState === "need-pins" ? (state.deviceRecognized ? "Appareil reconnu — vérifie tes deux PIN pour retrouver l'accès créateur (la fenêtre s'ouvre toute seule)." : "Connecté — vérifie tes deux PIN pour débloquer l'accès structure (Steve seul).")
        : state.gateState === "not-creator" ? "Compte connecté non créateur — requêtes normales seulement ; la structure est réservée à MAÎTRE FAME."
        : state.gateState === "role-unavailable" ? "Vérification du rôle impossible pour l'instant — requêtes normales seulement."
        : "Requêtes normales pour tout le monde ; le travail sur la structure est réservé à MAÎTRE FAME.";
      els.creatorBar.innerHTML = "<span class=\"badge local\">Mode visiteur — requêtes normales</span><span class=\"hint\">" + esc(why) + "</span>";
      if (els.loginBtn) els.loginBtn.textContent = "Se connecter comme créateur";
    }
    if (els.status) els.status.textContent = state.secours ? "Mode secours — bug système détecté." : "OMEGA prêt — écris ta demande, il route tout seul.";
  }

  /* ------------------- affichage ------------------------------------ */
  function bubble(who, html, extraClass) {
    var d = document.createElement("div");
    d.className = "bubble " + (who === "user" ? "user" : "omega") + (extraClass ? " " + extraClass : "");
    d.innerHTML = "<span class=\"who\">" + (who === "user" ? "Toi" : "OMEGA") + "</span><div class=\"body\">" + html + "</div>";
    /* Copier (Steve, 2026-12-06 23:39) : le bouton Copier n'est PLUS dans
       les bulles — un seul petit bouton « Copier », hors de la boîte de
       lecture, entre la zone d'écriture et la boîte (copie la dernière
       réponse d'OMEGA, voir copyLastReply). */
    els.log.appendChild(d);
    els.log.scrollTop = els.log.scrollHeight;
    return d;
  }
  /* Logo OMEGA qui tourne (Steve, 2026-12-12 22:01) : pendant qu'OMEGA
     cherche ou travaille, plus aucun message « charge élevée / file
     d'attente / réfléchit » — seulement un petit logo Ω qui tourne au
     milieu de la boîte de réponse, sous la dernière requête. */
  var omegaSpinStyleDone = false;
  function spinningBubble() {
    if (!omegaSpinStyleDone) {
      omegaSpinStyleDone = true;
      var st = document.createElement("style");
      st.textContent = "@keyframes omega-spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}" +
        ".bubble.omega-working{display:flex;align-items:center;justify-content:center;text-align:center}" +
        ".bubble.omega-working .omega-spin{display:inline-block;font-size:34px;line-height:1;animation:omega-spin 1.1s linear infinite;transform-origin:50% 50%}";
      document.head.appendChild(st);
    }
    var d = document.createElement("div");
    d.className = "bubble omega omega-working";
    d.setAttribute("role", "status");
    d.setAttribute("aria-label", "OMEGA travaille");
    d.innerHTML = "<span class=\"omega-spin\" aria-hidden=\"true\">\u03a9</span>";
    els.log.appendChild(d);
    els.log.scrollTop = els.log.scrollHeight;
    return d;
  }
  function systemLine(text) {
    var d = document.createElement("p");
    d.className = "hint omega-simple-sys";
    d.textContent = text;
    els.log.appendChild(d);
    els.log.scrollTop = els.log.scrollHeight;
  }
  function setMsg(text, kind) {
    if (!els.msg) return;
    els.msg.textContent = text || "";
    els.msg.className = "msg" + (kind ? " " + kind : "") + (text ? " show" : "");
  }
  function renderHistory() {
    var h = loadHist();
    h.forEach(function (m) { bubble(m.role === "user" ? "user" : "omega", esc(m.content)); });
  }
  function pushHist(role, content) {
    // Règle absolue : jamais de valeur secrète apparente dans l'historique.
    if (role === "user" && looksLikeSecretValue(content)) return;
    var h = loadHist();
    h.push({ role: role, content: content });
    saveHist(h);
  }

  /* Boutons d'utilisation du chat (Steve, 2026-12-06 23:35 + 23:38 +
     23:39) : Enregistrer (vocal), Historique, Partager, Copier — les
     mêmes actions servent aussi aux commandes /enregistrer, /historique,
     /partager, /copier. Réel seulement : aucun succès simulé. */
  function copyLastReply() {
    var h = loadHist();
    var last = null;
    for (var i = h.length - 1; i >= 0; i--) { if (h[i].role === "omega") { last = h[i].content; break; } }
    if (!last) { setMsg("Aucune réponse d'OMEGA à copier pour l'instant.", "err"); return; }
    copyTextToClipboard(last).then(function (ok) {
      if (ok) {
        setMsg("Dernière réponse d'OMEGA copiée.", "ok");
        if (els.copyLast) { els.copyLast.textContent = "Copié"; setTimeout(function () { if (els.copyLast) els.copyLast.textContent = "Copier"; }, 1500); }
      } else setMsg("Copie impossible dans ce navigateur — sélectionne le texte à la main.", "err");
    });
  }
  function showHistory() {
    var h = loadHist();
    if (!h.length) { systemLine("Aucun historique pour cette session — la conversation commence ici."); return; }
    var recent = h.slice(-12);
    var lines = recent.map(function (m) { return (m.role === "user" ? "Toi : " : "OMEGA : ") + String(m.content).slice(0, 120); });
    bubble("omega", "Historique de cette session — " + h.length + " message(s), les " + recent.length + " derniers :<br>" + esc(lines.join("\n")).replace(/\n/g, "<br>"));
    if (els.log) els.log.scrollTop = 0;
  }
  function shareConversation() {
    var h = loadHist();
    if (!h.length) { setMsg("Rien à partager pour l'instant — écris d'abord un message.", "err"); return; }
    var txt = "Conversation OMEGA AI\n" + h.map(function (m) { return (m.role === "user" ? "Toi : " : "OMEGA : ") + m.content; }).join("\n");
    if (navigator.share) {
      navigator.share({ title: "OMEGA AI", text: txt }).then(function () { setMsg("Conversation partagée.", "ok"); }, function () { setMsg("Partage annulé.", ""); });
    } else {
      copyTextToClipboard(txt).then(function (ok) {
        setMsg(ok ? "Conversation copiée — colle-la où tu veux la partager." : "Partage impossible dans ce navigateur — copie le texte à la main.", ok ? "ok" : "err");
      });
    }
  }
  var recState = { media: null, chunks: [], stream: null, startedAt: 0 };
  function toggleRecord() {
    if (recState.media && recState.media.state === "recording") { recState.media.stop(); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === "undefined") {
      systemLine("Enregistrement vocal indisponible dans ce navigateur — essaie Chrome ou Edge, et autorise le micro.");
      return;
    }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      recState.stream = stream; recState.chunks = []; recState.startedAt = Date.now();
      var mr = new MediaRecorder(stream);
      recState.media = mr;
      mr.ondataavailable = function (ev) { if (ev.data && ev.data.size) recState.chunks.push(ev.data); };
      mr.onstop = function () {
        try { recState.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { /* ignore */ }
        var blob = new Blob(recState.chunks, { type: mr.mimeType || "audio/webm" });
        var secs = Math.max(1, Math.round((Date.now() - recState.startedAt) / 1000));
        var ext = (mr.mimeType || "").indexOf("mp4") !== -1 ? "mp4" : "webm";
        var file = new File([blob], "enregistrement-vocal-" + new Date().toISOString().replace(/[:.]/g, "-") + "." + ext, { type: blob.type || "audio/webm" });
        queueFiles([file], false);
        systemLine("Enregistrement vocal terminé (" + secs + " s) — fichier audio ajouté à ta liste de fichiers.");
        if (els.recordBtn) els.recordBtn.textContent = "🎙 Enregistrer";
        recState.media = null;
      };
      mr.start();
      if (els.recordBtn) els.recordBtn.textContent = "■ Arrêter";
      systemLine("Enregistrement vocal en cours — parle, puis appuie sur « Arrêter ».");
    }).catch(function () {
      systemLine("Micro non autorisé ou indisponible — autorise l'accès au micro pour enregistrer.");
    });
  }

  /* ------------------- appels serveur (routes live V1) -------------- */
  function authHeaders() {
    var pin = pinApi();
    if (pin && pin.authHeaders) {
      try { return pin.authHeaders() || {}; } catch (e) { return {}; }
    }
    return {};
  }
  function postJSON(path, body) {
    // Correctif mise en ligne : les en-têtes de session (X-Login-Session,
    // X-Pin-Session) sont joints à chaque appel — sans eux, chaque
    // téléversement créateur échouait en 401.
    var headers = { "content-type": "application/json" };
    var ah = authHeaders();
    for (var k in ah) headers[k] = ah[k];
    /* Correctif 2026-12-12 : timeoutMs 60 s — le defaut fame-core (8 s) annulait les vraies reponses OMEGA (mesure live : 13,2 s), file secours en boucle, aucune reponse affichee. */
    var raw = (window.Fame && Fame.fetchRaw) ? Fame.fetchRaw(path, { method: "POST", body: JSON.stringify(body), headers: headers, timeoutMs: 60000 })
      : fetch(SERVER + path, { method: "POST", body: JSON.stringify(body), headers: headers }).then(function (r) { return { response: r, server: null }; });
    return Promise.resolve(raw).then(function (res) {
      return res.response.json().then(function (d) { return { ok: res.response.ok, status: res.response.status, data: d }; })
        .catch(function () { return { ok: res.response.ok, status: res.response.status, data: null }; });
    });
  }
  function getJSON(path, withAuth) {
    var headers = {};
    if (withAuth) {
      var ah = authHeaders();
      for (var k in ah) headers[k] = ah[k];
    }
    if (window.Fame && Fame.fetchJSON) return Fame.fetchJSON(path).then(function (d) { return { ok: true, status: 200, data: d }; });
    return fetch(SERVER + path, { headers: headers }).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, status: r.status, data: d }; }); });
  }
  function askServer(messages) {
    return postJSON(ASK_URL, { messages: messages }).then(function (res) {
      if (res.ok && res.data) {
        var ans = res.data.answer || res.data.response || res.data.text || "";
        if (typeof ans === "string" && ans.trim()) return { ok: true, answer: ans };
      }
      if (res.status === 429) return { ok: false, quota: true, status: 429, error: "Quota quotidien épuisé — les questions reprendront demain." };
      if (res.status === 400) return postJSON(ASK_URL, { prompt: messages[messages.length - 1].content }).then(function (r2) {
        if (r2.ok && r2.data && typeof (r2.data.answer || r2.data.response || r2.data.text) === "string") return { ok: true, answer: r2.data.answer || r2.data.response || r2.data.text };
        return { ok: false, status: r2.status, error: "OMEGA n'a pas pu répondre." };
      });
      return { ok: false, status: res.status, error: (res.data && (res.data.message || res.data.error)) || "OMEGA n'a pas pu répondre." };
    }).catch(function () { return { ok: false, status: 0, error: "Serveur Cloudflare injoignable." }; });
  }

  /* Commande créateur ultra-simplifiée (v1.3.64, Steve 21:37) : une phrase
     (« cherche X », « connecte-toi à Y ») -> POST /api/omega/command
     (session jointe par postJSON) ; le serveur vérifie le compte créateur
     et exécute via les navigateurs (recherche, navigation, connexion).
     Le message de l'utilisateur n'est affiché qu'une fois la commande
     résolue : sur 401/403, repli vers le flux normal (sendToOmega avec
     contournement), sans double affichage. Un « oui » / « non » nu après
     une demande de confirmation envoie {order_id, confirm}. */
  var creatorCommandBypass = false;
  var pendingCreatorOrderId = null;
  function tryCreatorCommand(text) {
    var OC = window.OmegaCommand;
    if (!OC) return;
    var trimmed = (text || "").trim();
    state.sending = true;
    if (els.send) els.send.disabled = true;
    var done = function () { state.sending = false; if (els.send) els.send.disabled = false; };
    // Confirmation d'un ordre en attente (« oui » / « non » nu).
    if (pendingCreatorOrderId && (OC.isYes(trimmed) || OC.isNo(trimmed))) {
      var orderId = pendingCreatorOrderId;
      var confirm = OC.isYes(trimmed);
      pendingCreatorOrderId = null;
      var thinkingC = spinningBubble();
      postJSON(COMMAND_URL, { order_id: orderId, confirm: confirm }).then(function (res) {
        thinkingC.remove();
        if (res.ok && res.data && res.data.order) {
          bubble("user", esc(text)); pushHist("user", text);
          var ans = res.data.order.answer || "";
          if (ans) { bubble("omega", esc(ans)); pushHist("omega", ans); }
          if (res.data.order.status === "pending_confirmation") pendingCreatorOrderId = res.data.order.id;
        } else {
          bubble("user", esc(text)); pushHist("user", text);
          bubble("omega", "Je n'ai pas pu confirmer. Réessaie."); pushHist("omega", "Confirmation impossible.");
        }
        done();
      }).catch(function () {
        thinkingC.remove();
        bubble("user", esc(text)); pushHist("user", text);
        bubble("omega", "Serveur injoignable pour la confirmation.");
        done();
      });
      return;
    }
    if (!OC.isCommandText(trimmed)) { done(); return; }
    var thinking = spinningBubble();
    postJSON(COMMAND_URL, { text: trimmed }).then(function (res) {
      thinking.remove();
      if (res.ok && res.data && res.data.order) {
        bubble("user", esc(text)); pushHist("user", text);
        var order = res.data.order;
        if (order.status === "pending_confirmation") pendingCreatorOrderId = order.id;
        var answer = order.answer || "";
        if (answer) { bubble("omega", esc(answer)); pushHist("omega", answer); }
        else { bubble("omega", "Commande reçue, sans réponse pour l'instant."); pushHist("omega", "Commande sans réponse."); }
        done();
      } else if (res.status === 401 || res.status === 403) {
        // Non-créateur ou session absente : repli vers le flux normal.
        pendingCreatorOrderId = null;
        done();
        creatorCommandBypass = true;
        try { sendToOmega(trimmed); } finally { creatorCommandBypass = false; }
      } else {
        bubble("user", esc(text)); pushHist("user", text);
        bubble("omega", esc((res.data && (res.data.message || res.data.error)) || "La commande n'a pas pu aboutir."));
        pushHist("omega", "Commande en échec.");
        done();
      }
    }).catch(function () {
      thinking.remove();
      bubble("user", esc(text)); pushHist("user", text);
      bubble("omega", "Serveur injoignable pour la commande.");
      done();
    });
  }

  /* Lecture GitHub (Steve, 22:26 EST) : lit un fichier ou liste un
     dossier via GET /api/omega/github/read (admin/créateur seul, session
     créateur jointe par getJSON). Réponses honnêtes, jamais inventées :
     503 = jeton GITHUB_READ_TOKEN pas encore posé par MAÎTRE FAME ;
     401 = session créateur requise ; 404 = dépôt ou fichier introuvable
     (les 5 dépôts artistes n'existent pas encore) ; 413 = fichier trop
     gros (limite 1 Mo). Jamais de mot de passe ni de jeton demandé. */
  function githubReadStep(plan) {
    var q = GITHUB_READ_URL + "?owner=" + encodeURIComponent(plan.owner || "thefamecorporation") + "&repo=" + encodeURIComponent(plan.repo) + "&path=" + encodeURIComponent(plan.path || "");
    var label = "GitHub — " + plan.repo + "/" + (plan.path || "(dossier)") + " : ";
    return githubFetch(q).then(function (res) {
      if (res.ok && res.data) {
        var d = res.data;
        var content = d.content || d.text || (typeof d === "string" ? d : "");
        if (content) return { ok: true, text: label + "\n" + String(content).slice(0, 2000) };
        if (Array.isArray(d.entries) || Array.isArray(d.files)) {
          var list = (d.entries || d.files).map(function (e) { return (e && (e.name || e.path)) || "?"; });
          return { ok: true, text: label + "dossier — " + list.length + " entrée(s) : " + list.join(", ") + "." };
        }
        return { ok: true, text: label + "lu (aucun contenu texte à afficher)." };
      }
      if (res.status === 503) return { ok: false, text: label + "GitHub non configuré : le jeton de lecture doit encore être posé par MAÎTRE FAME (secret GITHUB_READ_TOKEN). Je ne peux pas lire le dépôt pour l'instant — je le signale honnêtement au lieu d'inventer." };
      if (res.status === 401) return { ok: false, text: label + "session créateur requise — reconnecte-toi comme créateur pour lire GitHub." };
      if (res.status === 404) return { ok: false, text: label + "dépôt ou fichier introuvable — vérifie le nom ; les 5 dépôts artistes (chikas, elpadredelacornus, kingcognacbear, famestyle, ftn) n'existent pas encore." };
      if (res.status === 413) return { ok: false, text: label + "fichier trop gros pour la lecture (limite 1 Mo)." };
      return { ok: false, text: label + "lecture impossible pour l'instant (HTTP " + (res.status || 0) + ")." };
    }).catch(function () { return { ok: false, text: label + "lecture impossible : serveur injoignable." }; });
  }

  /* Connecteur GitHub (Steve, 7 déc. 2026 02:35 EST) : boîte flottante qui
     s'ouvre automatiquement quand GitHub n'est pas branché, pour connecter
     OMEGA à GitHub. Le jeton de lecture (PAT, lecture seule) est collé par
     le créateur dans la boîte ; il reste dans son navigateur uniquement
     (localStorage), n'est jamais affiché ni journalisé, et n'est envoyé
     qu'au serveur fame-server (en-tête X-GitHub-Token) pour les lectures.
     Sans jeton navigateur, le serveur utilise son secret Worker
     GITHUB_READ_TOKEN quand il est posé. */
  var GITHUB_TOKEN_KEY = "omega-github-token";
  var GITHUB_PAT_URL = "https://github.com/settings/tokens?type=beta";
  state.githubConnected = null;
  state.githubBoxDismissed = false;
  state.githubBoxOpen = false;

  function githubStoredToken() {
    try { return window.localStorage.getItem(GITHUB_TOKEN_KEY) || ""; } catch (e) { return ""; }
  }
  function githubStoreToken(tok) {
    try { window.localStorage.setItem(GITHUB_TOKEN_KEY, tok); return true; } catch (e) { return false; }
  }
  function githubClearToken() {
    try { window.localStorage.removeItem(GITHUB_TOKEN_KEY); } catch (e) {}
  }
  /* Lecture GitHub avec le jeton navigateur (appel direct, pas Fame.fetchJSON
     qui ne laisse pas ajouter d'en-tête). Même forme de retour que getJSON. */
  function githubFetch(path) {
    var headers = authHeaders();
    var tok = githubStoredToken();
    if (tok) headers["x-github-token"] = tok;
    return fetch(SERVER + path, { headers: headers }).then(function (r) {
      return r.json().then(function (d) { return { ok: r.ok, status: r.status, data: d }; })
        .catch(function () { return { ok: r.ok, status: r.status, data: null }; });
    });
  }
  /* Sonde : vrai appel de lecture (racine du dépôt omega-ai). Met à jour
     state.githubConnected. "session" = session créateur expirée (la boîte
     de connexion gère ça, pas la boîte GitHub). Ne jamais inventer l'état. */
  function probeGithub() {
    return githubFetch(GITHUB_READ_URL + "?owner=thefamecorporation&repo=omega-ai&path=").then(function (res) {
      if (res.ok) { state.githubConnected = true; return true; }
      if (res.status === 401 && res.data && res.data.error === "unauthorized") { return "session"; }
      if (res.status === 503 || res.status === 401 || res.status === 404) { state.githubConnected = false; return false; }
      return state.githubConnected;
    }).catch(function () { return state.githubConnected; });
  }
  function githubStatusLabel() {
    if (state.githubConnected === true) return "connecteur branché";
    if (state.githubConnected === false) return "connecteur non branché — ouvre /github";
    return "connecteur à vérifier — ouvre /github";
  }
  function githubBoxEl() { return document.getElementById("omegaGithubBox"); }
  function updateGithubBox() {
    var box = githubBoxEl();
    if (!box) return;
    var st = document.getElementById("omegaGithubStatus");
    var conn = document.getElementById("omegaGithubConnect");
    var read = document.getElementById("omegaGithubRead");
    var connected = state.githubConnected === true;
    if (st) st.textContent = connected ? "Branchée — lecture des dépôts thefamecorporation." : "Non branché — OMEGA ne peut pas lire GitHub pour l'instant.";
    if (conn) conn.style.display = connected ? "none" : "";
    if (read) read.style.display = connected ? "" : "none";
  }
  function githubBoxMsg(text) {
    var m = document.getElementById("omegaGithubMsg");
    if (m) m.textContent = text || "";
  }
  function openGithubBox() {
    if (githubBoxEl()) { updateGithubBox(); githubBoxEl().style.display = "flex"; state.githubBoxOpen = true; return; }
    var veil = document.createElement("div");
    veil.id = "omegaGithubBox";
    veil.setAttribute("style", "position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,0.72);box-sizing:border-box;");
    veil.innerHTML =
      '<div style="background:#000;color:#fff;font-family:Georgia,serif;max-width:340px;width:100%;border:1px solid #fff;border-radius:16px;padding:20px;box-sizing:border-box;">' +
      '<div style="font-size:1.35rem;margin-bottom:6px;">Connecteur GitHub</div>' +
      '<div id="omegaGithubStatus" style="font-size:0.92rem;opacity:0.9;margin-bottom:10px;">Vérification…</div>' +
      '<div style="font-size:0.88rem;line-height:1.45;opacity:0.85;margin-bottom:12px;">OMEGA lit tes dépôts thefamecorporation (lecture seule, fichier ≤ 1 Mo). Le jeton reste dans ton navigateur, il n’est jamais affiché ni envoyé ailleurs que sur ton serveur.</div>' +
      '<div id="omegaGithubConnect">' +
      '<button id="omegaGithubCreate" type="button" style="width:100%;background:#fff;color:#000;border:0;border-radius:16px;padding:11px 14px;font-family:Georgia,serif;font-size:1rem;cursor:pointer;margin-bottom:8px;">Créer le jeton sur GitHub</button>' +
      '<input id="omegaGithubToken" type="password" autocomplete="off" placeholder="Colle ton jeton de lecture (PAT)" style="width:100%;box-sizing:border-box;background:#111;color:#fff;border:1px solid #555;border-radius:16px;padding:11px 12px;font-family:Georgia,serif;font-size:0.95rem;margin-bottom:8px;" />' +
      '<button id="omegaGithubBranch" type="button" style="width:100%;background:#fff;color:#000;border:0;border-radius:16px;padding:11px 14px;font-family:Georgia,serif;font-size:1rem;cursor:pointer;">Brancher GitHub</button>' +
      '<div style="font-size:0.8rem;opacity:0.7;margin-top:8px;">Jeton fin : lecture seule (contents), org thefamecorporation, 90 jours. Pour le brancher partout, donne-le à Kit (secret serveur).</div>' +
      '</div>' +
      '<div id="omegaGithubRead" style="display:none;">' +
      '<input id="omegaGithubRepo" type="text" value="omega-ai" placeholder="dépôt (ex. omega-ai)" style="width:100%;box-sizing:border-box;background:#111;color:#fff;border:1px solid #555;border-radius:16px;padding:11px 12px;font-family:Georgia,serif;font-size:0.95rem;margin-bottom:8px;" />' +
      '<input id="omegaGithubPath" type="text" value="" placeholder="chemin (vide = dossier racine)" style="width:100%;box-sizing:border-box;background:#111;color:#fff;border:1px solid #555;border-radius:16px;padding:11px 12px;font-family:Georgia,serif;font-size:0.95rem;margin-bottom:8px;" />' +
      '<button id="omegaGithubReadBtn" type="button" style="width:100%;background:#fff;color:#000;border:0;border-radius:16px;padding:11px 14px;font-family:Georgia,serif;font-size:1rem;cursor:pointer;margin-bottom:8px;">Lire</button>' +
      '<button id="omegaGithubUnbranch" type="button" style="width:100%;background:transparent;color:#fff;border:1px solid #fff;border-radius:16px;padding:10px 14px;font-family:Georgia,serif;font-size:0.95rem;cursor:pointer;">Déconnecter GitHub</button>' +
      '<div id="omegaGithubResult" style="white-space:pre-wrap;word-break:break-word;font-size:0.85rem;max-height:160px;overflow:auto;margin-top:10px;opacity:0.9;"></div>' +
      '</div>' +
      '<div id="omegaGithubMsg" style="font-size:0.88rem;margin-top:10px;min-height:1.2em;"></div>' +
      '<button id="omegaGithubClose" type="button" style="width:100%;background:transparent;color:#fff;border:1px solid #fff;border-radius:16px;padding:10px 14px;font-family:Georgia,serif;font-size:0.95rem;cursor:pointer;margin-top:10px;">Fermer</button>' +
      '</div>';
    document.body.appendChild(veil);
    state.githubBoxOpen = true;
    var $ = function (id) { return document.getElementById(id); };
    $("omegaGithubCreate").addEventListener("click", function () { window.open(GITHUB_PAT_URL, "_blank", "noopener"); });
    $("omegaGithubBranch").addEventListener("click", function () {
      var tok = ($("omegaGithubToken").value || "").trim();
      if (!tok) { githubBoxMsg("Colle ton jeton de lecture d'abord."); return; }
      if (tok.length < 8) { githubBoxMsg("Jeton trop court — vérifie ce que tu as collé."); return; }
      if (!githubStoreToken(tok)) { githubBoxMsg("Impossible de garder le jeton dans ce navigateur."); return; }
      $("omegaGithubToken").value = "";
      githubBoxMsg("Vérification du jeton…");
      probeGithub().then(function (ok) {
        if (ok === true) { updateGithubBox(); githubBoxMsg("GitHub branché — lecture des dépôts thefamecorporation."); }
        else if (ok === "session") { githubBoxMsg("Session créateur expirée — reconnecte-toi (/connexion), puis réessaie."); }
        else { githubClearToken(); state.githubConnected = false; updateGithubBox(); githubBoxMsg("Jeton refusé par GitHub — vérifie le jeton (révoqué ou expiré ?)."); }
      });
    });
    $("omegaGithubReadBtn").addEventListener("click", function () {
      var repo = ($("omegaGithubRepo").value || "").trim();
      var path = ($("omegaGithubPath").value || "").trim();
      if (!repo) { githubBoxMsg("Indique le dépôt."); return; }
      var resEl = $("omegaGithubResult");
      if (resEl) resEl.textContent = "Lecture…";
      githubReadStep({ owner: "thefamecorporation", repo: repo, path: path }).then(function (r) {
        if (resEl) resEl.textContent = r.text || "";
        if (!r.ok) githubBoxMsg("Lecture impossible — voir le détail ci-dessus.");
        else githubBoxMsg("");
      });
    });
    $("omegaGithubUnbranch").addEventListener("click", function () {
      githubClearToken(); state.githubConnected = false; updateGithubBox(); githubBoxMsg("GitHub débranché de ce navigateur.");
      var resEl = $("omegaGithubResult"); if (resEl) resEl.textContent = "";
    });
    $("omegaGithubClose").addEventListener("click", function () { closeGithubBox(); });
    veil.addEventListener("click", function (e) { if (e.target === veil) closeGithubBox(); });
    updateGithubBox();
  }
  function closeGithubBox() {
    var box = githubBoxEl();
    if (box) box.style.display = "none";
    state.githubBoxOpen = false;
    state.githubBoxDismissed = true;
  }
  /* Ouverture automatique : créateur vérifié et GitHub non branché. Ne
     s'ouvre qu'une fois par visite après fermeture (bouton Fermer). */
  function maybeOpenGithubBox() {
    if (!state.creatorVerified || state.githubBoxDismissed || state.githubBoxOpen) return;
    probeGithub().then(function (ok) {
      if (ok === true || ok === "session") return;
      if (state.githubBoxDismissed || state.githubBoxOpen) return;
      openGithubBox();
    });
  }

  /* Connecteurs — assemblage de l'écosystème (Steve, 7 déc. 2026 02:55 EST) :
     un seul panneau /connecteurs liste tous les connecteurs avec leur état
     réel (sondé en direct quand une route serveur existe), et chaque
     connecteur branchable a sa boîte flottante (même modèle que GitHub :
     boîte noire, lettrage serif blanc, 340 px). GitHub est fait ; NDAX et
     PayPal sont assemblés ici ; Drive, Gmail, FMD et Analytics n'ont aucune
     route serveur (constat du rapport OMEGA-comme-Kit) : ils s'affichent
     « À brancher » avec l'action exacte, jamais comme branchés. */
  var NDAX_STATUS_URL = "/api/ndax/status";
  var NDAX_BALANCE_URL = "/api/ndax/balance";
  var DRIVE_OMEGA_FOLDER_URL = "https://drive.google.com/drive/folders/1h8y5kR9W_u7NFrYW39Mv6XBDeGVfdNCO";
  var MARKETPULSE_URL = "https://thefamecorporation.github.io/marketpulse";
  var WB1_URL = "https://thefamecorporation.github.io/wb1";
  var BU_URL = "https://thefamecorporation.github.io/business-ultimum";

  function renderConnectorsPanel() {
    var card = document.createElement("div");
    card.className = "bubble omega connectors-panel";
    card.innerHTML = "<span class=\"who\">OMEGA</span><div class=\"body\">" +
      "<b>Connecteurs — écosystème Fame</b><br>" +
      "<span style=\"color:#d8d8d8\">État réel, sondé à l'instant. Ouvre un connecteur pour le brancher ou voir son détail.</span>" +
      "<div class=\"connectors-list\" style=\"margin-top:10px;font-size:.95rem;line-height:1.7\">Vérification des connecteurs…</div>" +
      "</div>";
    els.log.appendChild(card);
    els.log.scrollTop = els.log.scrollHeight;
    var list = card.querySelector(".connectors-list");
    var gh = probeGithub();
    var nx = getJSON(NDAX_STATUS_URL, true).catch(function () { return { ok: false, status: 0, data: null }; });
    var pp = getJSON(HEALTH_URL).catch(function () { return { ok: false, status: 0, data: null }; });
    Promise.all([gh, nx, pp]).then(function (rs) {
      var ghOk = rs[0] === true;
      var nxRes = rs[1] || {};
      var nxData = (nxRes && nxRes.data) || {};
      var nxLabel;
      if (!nxRes.ok && nxRes.status === 401) nxLabel = "session créateur requise";
      else if (!nxRes.ok && nxRes.status === 503) nxLabel = "clés absentes";
      else if (!nxRes.ok) nxLabel = "erreur " + (nxRes.status || "?");
      else nxLabel = "clés " + (nxData.source || "?") + (nxData.auto_enabled ? " · auto actif" : " · auto off") + (nxData.kill_armed ? " · kill switch armé" : "");
      var ppRes = rs[2] || {};
      var ppData = (ppRes && ppRes.data) || {};
      var ppOk = !!(ppRes.ok && ppData.paypal_configured);
      var ppLabel = ppOk ? "configuré (mode live)" : "non configuré";
      var rows = [
        ["GitHub", ghOk ? "Branchée" : "Non branché", "github", "Ouvrir"],
        ["NDAX (MarketPulse)", nxLabel, "ndax", "Ouvrir"],
        ["PayPal (WB1 / Business Ultimum)", ppLabel, "paypal", "Ouvrir"],
        ["Drive — dossier OMEGA AI", "Lien (Drive branché)", "drive", "Ouvrir le dossier"],
        ["Gmail (support)", "À brancher — aucune route serveur", "", ""],
        ["Free Music Distribution", "À brancher — identifiants absents", "", ""],
        ["Analytics Cloudflare", "À brancher — jeton beacon absent", "", ""]
      ];
      list.innerHTML = rows.map(function (r) {
        var btn = r[3] ? "<button type=\"button\" data-conn=\"" + esc(r[2]) + "\" style=\"min-height:38px;padding:6px 12px;border:1px solid #fff;border-radius:10px;background:#fff;color:#000;font-family:Georgia,serif;cursor:pointer\">" + esc(r[3]) + "</button>" : "";
        return "<div style=\"display:flex;justify-content:space-between;align-items:center;gap:10px;padding:6px 0;border-top:1px solid #333\"><span><b>" + esc(r[0]) + "</b> — " + esc(r[1]) + "</span>" + btn + "</div>";
      }).join("");
      Array.prototype.forEach.call(list.querySelectorAll("button[data-conn]"), function (b) {
        b.addEventListener("click", function () {
          var c = b.getAttribute("data-conn");
          if (c === "github") openGithubBox();
          else if (c === "ndax") openNdaxBox();
          else if (c === "paypal") openPaypalBox();
          else if (c === "drive") window.open(DRIVE_OMEGA_FOLDER_URL, "_blank", "noopener");
        });
      });
    });
  }

  /* Boîte NDAX : clés, auto, kill switch, profil et solde — le solde est lu
     en direct ici (même route que MarketPulse) : si la lecture échoue, le
     message d'erreur exact s'affiche, c'est le diagnostic du « solde
     illisible ». Lecture seule, aucune écriture, aucun ordre. */
  function ndaxBoxEl() { return document.getElementById("omegaNdaxBox"); }
  function refreshNdaxBox() {
    var st = document.getElementById("omegaNdaxStatus");
    var bal = document.getElementById("omegaNdaxBalance");
    if (st) st.textContent = "Vérification…";
    if (bal) bal.textContent = "Lecture du solde…";
    getJSON(NDAX_STATUS_URL, true).then(function (res) {
      if (!st) return;
      if (res.ok && res.data) {
        var d = res.data;
        st.textContent = "Clés : " + (d.source || "?") + " · Auto : " + (d.auto_enabled ? "actif" : "off") + " · Kill switch : " + (d.kill_armed ? "armé" : "désarmé") + " · Profil : " + (d.risk_profile || "?") + " (" + (d.risk_mode || "?") + ")" + (d.test_done ? " · test 5 $ fait" : " · test 5 $ non fait");
      } else if (res.status === 401) { st.textContent = "Session créateur requise — reconnecte-toi (/connexion)."; }
      else if (res.status === 503) { st.textContent = "Aucune clé NDAX configurée."; }
      else { st.textContent = "Statut NDAX illisible (HTTP " + (res.status || 0) + ")."; }
    }).catch(function () { if (st) st.textContent = "Serveur injoignable."; });
    getJSON(NDAX_BALANCE_URL, true).then(function (res) {
      if (!bal) return;
      if (res.ok && res.data) {
        var d = res.data;
        var lines = [];
        var pos = Array.isArray(d.positions) ? d.positions : [];
        pos.forEach(function (pp) {
          var sym = pp.ProductSymbol || pp.productSymbol || pp.currency || pp.Product || "?";
          var amt = (pp.Amount != null ? pp.Amount : (pp.amount != null ? pp.amount : (pp.available != null ? pp.available : null)));
          var hold = (pp.Hold != null ? pp.Hold : (pp.hold || 0));
          lines.push(sym + " : " + (amt != null ? amt : "?") + (hold ? " (dont " + hold + " bloqué)" : ""));
        });
        if (!lines.length) lines.push(JSON.stringify(d).slice(0, 500));
        bal.textContent = "Solde lu" + (d.cached ? " (cache < 30 s)" : "") + " :\n" + lines.join("\n");
      } else {
        bal.textContent = "Solde illisible : " + ((res.data && (res.data.message || res.data.error)) || ("HTTP " + (res.status || 0)));
      }
    }).catch(function () { if (bal) bal.textContent = "Serveur injoignable."; });
  }
  function openNdaxBox() {
    if (ndaxBoxEl()) { ndaxBoxEl().style.display = "flex"; refreshNdaxBox(); return; }
    var veil = document.createElement("div");
    veil.id = "omegaNdaxBox";
    veil.setAttribute("style", "position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,0.72);box-sizing:border-box;");
    veil.innerHTML =
      '<div style="background:#000;color:#fff;font-family:Georgia,serif;max-width:340px;width:100%;border:1px solid #fff;border-radius:16px;padding:20px;box-sizing:border-box;">' +
      '<div style="font-size:1.35rem;margin-bottom:6px;">Connecteur NDAX</div>' +
      '<div id="omegaNdaxStatus" style="font-size:0.92rem;opacity:0.9;margin-bottom:10px;">Vérification…</div>' +
      '<div id="omegaNdaxBalance" style="white-space:pre-wrap;word-break:break-word;font-size:0.88rem;line-height:1.45;opacity:0.9;max-height:160px;overflow:auto;margin-bottom:12px;">Lecture du solde…</div>' +
      '<button id="omegaNdaxRefresh" type="button" style="width:100%;background:#fff;color:#000;border:0;border-radius:16px;padding:11px 14px;font-family:Georgia,serif;font-size:1rem;cursor:pointer;margin-bottom:8px;">Actualiser</button>' +
      '<button id="omegaNdaxOpen" type="button" style="width:100%;background:transparent;color:#fff;border:1px solid #fff;border-radius:16px;padding:10px 14px;font-family:Georgia,serif;font-size:0.95rem;cursor:pointer;margin-bottom:8px;">Ouvrir MarketPulse</button>' +
      '<button id="omegaNdaxClose" type="button" style="width:100%;background:transparent;color:#fff;border:1px solid #fff;border-radius:16px;padding:10px 14px;font-family:Georgia,serif;font-size:0.95rem;cursor:pointer;">Fermer</button>' +
      '</div>';
    document.body.appendChild(veil);
    document.getElementById("omegaNdaxRefresh").addEventListener("click", function () { refreshNdaxBox(); });
    document.getElementById("omegaNdaxOpen").addEventListener("click", function () { window.open(MARKETPULSE_URL, "_blank", "noopener"); });
    document.getElementById("omegaNdaxClose").addEventListener("click", function () { veil.style.display = "none"; });
    veil.addEventListener("click", function (e) { if (e.target === veil) veil.style.display = "none"; });
    refreshNdaxBox();
  }

  /* Boîte PayPal : état de la configuration serveur (lecture seule). Les
     paiements passent par WB1 et Business Ultimum, jamais par cette boîte. */
  function paypalBoxEl() { return document.getElementById("omegaPaypalBox"); }
  function refreshPaypalBox() {
    var st = document.getElementById("omegaPaypalStatus");
    if (st) st.textContent = "Vérification…";
    getJSON(HEALTH_URL).then(function (res) {
      if (!st) return;
      var d = res.data || {};
      if (res.ok && d.paypal_configured) st.textContent = "Configuré — mode live. Paiements via WB1 et Business Ultimum.";
      else if (res.ok) st.textContent = "Non configuré sur le serveur.";
      else st.textContent = "Santé serveur illisible (HTTP " + (res.status || 0) + ").";
    }).catch(function () { if (st) st.textContent = "Serveur injoignable."; });
  }
  function openPaypalBox() {
    if (paypalBoxEl()) { paypalBoxEl().style.display = "flex"; refreshPaypalBox(); return; }
    var veil = document.createElement("div");
    veil.id = "omegaPaypalBox";
    veil.setAttribute("style", "position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,0.72);box-sizing:border-box;");
    veil.innerHTML =
      '<div style="background:#000;color:#fff;font-family:Georgia,serif;max-width:340px;width:100%;border:1px solid #fff;border-radius:16px;padding:20px;box-sizing:border-box;">' +
      '<div style="font-size:1.35rem;margin-bottom:6px;">Connecteur PayPal</div>' +
      '<div id="omegaPaypalStatus" style="font-size:0.92rem;opacity:0.9;margin-bottom:12px;">Vérification…</div>' +
      '<div style="font-size:0.88rem;line-height:1.45;opacity:0.85;margin-bottom:12px;">Aucun paiement ne passe par cette boîte. Dépôts WB1 et montants Business Ultimum : voir les applis.</div>' +
      '<button id="omegaPaypalWb1" type="button" style="width:100%;background:#fff;color:#000;border:0;border-radius:16px;padding:11px 14px;font-family:Georgia,serif;font-size:1rem;cursor:pointer;margin-bottom:8px;">Ouvrir WB1</button>' +
      '<button id="omegaPaypalBu" type="button" style="width:100%;background:transparent;color:#fff;border:1px solid #fff;border-radius:16px;padding:10px 14px;font-family:Georgia,serif;font-size:0.95rem;cursor:pointer;margin-bottom:8px;">Ouvrir Business Ultimum</button>' +
      '<button id="omegaPaypalClose" type="button" style="width:100%;background:transparent;color:#fff;border:1px solid #fff;border-radius:16px;padding:10px 14px;font-family:Georgia,serif;font-size:0.95rem;cursor:pointer;">Fermer</button>' +
      '</div>';
    document.body.appendChild(veil);
    document.getElementById("omegaPaypalWb1").addEventListener("click", function () { window.open(WB1_URL, "_blank", "noopener"); });
    document.getElementById("omegaPaypalBu").addEventListener("click", function () { window.open(BU_URL, "_blank", "noopener"); });
    document.getElementById("omegaPaypalClose").addEventListener("click", function () { veil.style.display = "none"; });
    veil.addEventListener("click", function (e) { if (e.target === veil) veil.style.display = "none"; });
    refreshPaypalBox();
  }

  /* ------------------- routage automatique -------------------------- */
  function backgroundFacts(route, text) {
    if (route === "markets") {
      var getQ = (window.Fame && Fame.getQuotes) ? Fame.getQuotes() : getJSON("/api/quotes");
      return Promise.resolve(getQ).then(function (r) {
        var d = r && (r.data || r);
        var lines = [];
        if (d && Array.isArray(d.quotes)) {
          d.quotes.slice(0, 6).forEach(function (q) { lines.push((q.symbol || q.name || "?") + " : " + (q.price != null ? q.price : "?")); });
        }
        return { note: "DELTA — cours réels", facts: lines.length ? "Cours vérifiés à l'instant : " + lines.join(" ; ") + "." : "" };
      }).catch(function () { return { note: "DELTA — cours indisponibles", facts: "" }; });
    }
    if (route === "state" || route === "bug") {
      var health = (window.Fame && Fame.fetchTimedFailover) ? Fame.fetchTimedFailover(HEALTH_URL, 8000) : getJSON(HEALTH_URL);
      return Promise.all([
        Promise.resolve(health).catch(function () { return { ok: false }; }),
        getJSON(CAPS_URL).catch(function () { return { ok: false }; }),
        getJSON(APPS_URL).catch(function () { return { ok: false }; })
      ]).then(function (rs) {
        var h = rs[0] && (rs[0].data || rs[0]);
        var facts = "État vérifié à l'instant : serveur " + ((h && (h.version || h.status)) ? ("en ligne (v" + (h.version || h.status) + ")") : "injoignable") + ".";
        if (state.knowledge && rs[2] && rs[2].data && Array.isArray(rs[2].data.apps)) {
          var v = verifyAgainstKnowledge(rs[2].data.apps, state.knowledge);
          facts += " Référentiel : " + v.ok + "/" + v.checked + " applis conformes en direct" + (v.mismatches.length ? " — écarts : " + v.mismatches.join(" ; ") : " — aucun écart.");
        }
        return { note: "EPSILON — diagnostic réel", facts: facts };
      });
    }
    return Promise.resolve({ note: "", facts: "" });
  }
  /* Commande du créateur (règle absolue de Steve, 21:28 EST : OMEGA obéit
     à Steve au doigt et à l'œil — AUCUNE restriction pour Steve seul ;
     auto-gestion 21:37 EST : OMEGA modifie lui-même son code en staging,
     les 6 IA testent, puis OMEGA met à jour lui-même).
     Une commande du créateur est enregistrée telle quelle : pas de carte
     d'approbation de sa propre commande. Exécution avec les outils
     d'écriture (phase 2) ; rien n'est appliqué par cette boîte. */
  function commandCard(text) {
    var card = document.createElement("div");
    card.className = "panel omega-simple-approval";
    card.innerHTML = "<h3>Commande du créateur — enregistrée</h3>"
      + "<p>" + esc(text) + "</p>"
      + "<p class=\"hint\">MAÎTRE FAME commande, OMEGA obéit : aucune approbation supplémentaire requise. OMEGA la réalisera lui-même en staging, puis les 6 IA (ALPHA, BETA, GAMMA, DELTA, EPSILON + Kit) la testeront ; si les tests passent, OMEGA mettra à jour l'écosystème lui-même. Aucune poussée en ligne sans ton feu vert explicite pour cette poussée. Rien n'est appliqué par cette boîte.</p>";
    var a = loadJSON(APPR_KEY, []);
    a.push({ at: new Date().toISOString(), text: text, decision: "commande-createur", by: "steve", kind: "self-modify", stage: "commande", validators: ["ALPHA", "BETA", "GAMMA", "DELTA", "EPSILON", "Kit"] });
    saveJSON(APPR_KEY, a);
    els.log.appendChild(card);
    els.log.scrollTop = els.log.scrollHeight;
  }
  /* Multi-tâches combiné (Steve, 21:56 EST) : exécute les sous-tâches en
     même temps — navigation (onglets indépendants), vérification (15
     sites), recherche (ask/ALPHA), fichiers, code (commande créateur) —
     avec l'auto-gestion maître et le compteur de charge. Les tâches
     lourdes en file quand la charge est saturée (marge 10 %). */
  function runCombinedTasks(text, parts) {
    bubble("user", esc(text)); pushHist("user", text);
    var plan = combinedPlan(parts, state.load.level);
    var done = 0;
    var total = plan.parallel.length;
    var finish = function () {
      done++;
      if (done < total) return;
      var summary = "Tâches combinées terminées : " + plan.parallel.length + " exécutée(s) en parallèle (navigation, vérification, recherche, fichiers, code) sur les navigateurs indépendants, avec l'auto-gestion maître et le compteur de charge.";

      bubble("omega", summary);
      pushHist("omega", summary);
    };
    if (!total) { finish(); }
    plan.parallel.forEach(function (sub) {
      if (sub.route === "browser") {
        var msg;
        if (/16 navigateurs|tous les navigateurs|ouvre les navigateurs/i.test(sub.text)) {
          var res = openAllSiteBrowsers();
          msg = "Navigateurs : " + res.opened + " onglet(s) ouvert(s), " + res.reused + " réutilisé(s), " + res.blocked + " bloqué(s) — les 16 sites en même temps, chacun indépendant.";
        } else {
          var task = recordBrowserTask(sub.text);
          if (task.slot && task.site) {
            var url = null;
            if (state.knowledge) {
              var all = (state.knowledge.apps || []).concat(state.knowledge.portals || []);
              all.forEach(function (s) { if (s.slug === task.site) url = s.url; });
            }
            var r = openBrowserTab({ id: task.slot }, url);
            if (r.opened) msg = "Navigateur " + task.slot + " ouvert pour " + task.site + (r.reused ? " (onglet déjà ouvert, réutilisé)" : "") + " — indépendant, sans attendre les autres.";
            else if (r.reason === "charge-bloque") msg = "Navigateur " + task.site + " bloqué par le compteur (marge 10 %) — demande gardée sur " + task.slot + ", ouverture quand la charge redescendra.";
            else msg = "Navigateur " + task.site + " : pop-up bloquée — autorise les fenêtres pop-up pour ce site. Demande gardée sur " + task.slot + ".";
          } else {
            msg = "Navigateur : site non reconnu dans « " + esc(sub.text) + " » — précise le site.";
          }
        }
        bubble("omega", msg); pushHist("omega", msg); finish();
      } else if (sub.route === "state" || sub.route === "bug") {
        fetchFreshness().then(function () {
          var f = state.fresh;
          bubble("omega", "Vérification : " + (f.appsOk != null ? f.appsOk + "/7 applis en ligne" : "applis non vérifiées") + (f.sites ? ", " + f.sites.online + "/16 sites en ligne (" + f.sites.staging + " en staging)" : "") + (f.traffic && f.traffic.avgLatencyMs != null ? ", latence moyenne " + f.traffic.avgLatencyMs + " ms" : "") + ".");
          pushHist("omega", "Vérification combinée terminée.");
          finish();
        }).catch(function () { bubble("omega", "Vérification impossible pour l'instant (serveur injoignable)."); finish(); });
      } else if (sub.route === "upload") {
        openFilesPanel(true);
        bubble("omega", "Fichiers : panneau « All files uploaded » ouvert — tous les fichiers téléversés sont là.");
        pushHist("omega", "Panneau fichiers ouvert (combiné).");
        finish();
      } else if (sub.route === "modify") {
        commandCard(sub.text);
        pushHist("omega", "Commande créateur enregistrée (combiné).");
        finish();
      } else {
        var thinking = spinningBubble();
        backgroundFacts(sub.route, sub.text).then(function (bg) {
          var sysContent = SHORT_SYS + (state.knowledgeFacts ? "\n[Faits vérifiés — référentiel OMEGA :\n" + state.knowledgeFacts + "]" : "");
          var messages = [{ role: "system", content: sysContent }, { role: "user", content: sub.text + (bg.facts ? "\n[Faits vérifiés à l'instant : " + bg.facts + "]" : "") }];
          return askServer(messages).then(function (res) {
            thinking.remove();
            if (res.ok) { bubble("omega", esc(res.answer)); pushHist("omega", res.answer); }
            else { bubble("omega", esc(res.error || "OMEGA n'a pas pu répondre.")); pushHist("omega", res.error || "Erreur."); }
            finish();
          });
        }).catch(function () { thinking.remove(); bubble("omega", "Je n'ai pas pu traiter « " + esc(sub.text) + " » pour l'instant."); finish(); });
      }
    });
    plan.queued.forEach(function (sub) {
      queueMessage(sub.text, state.creatorVerified);
      if (!state.queueSpinner) state.queueSpinner = spinningBubble();
    });
  }
  /* ------------------- commandes chat (Steve, 2026-12-06 23:07) ---- */
  /* Le site n'affiche plus que la boîte de chat : chaque option est une
     commande /xxx. Une commande inconnue renvoie vers /aide. Le texte
     libre continue d'aller vers OMEGA comme avant. */
  var COMMAND_LIST = [
    ["/aide", "Liste toutes les commandes."],
    ["/connexion", "Se connecter (courriel + mot de passe, puis tes deux PIN) — dans le chat."],
    ["/deconnexion", "Se déconnecter — la boîte de connexion reviendra à l'ouverture de la page."],
    ["/inscription", "Créer ton compte (courriel + mot de passe, puis tes deux PIN) — dans le chat."],
    ["/copier", "Copie la dernière réponse d'OMEGA."],
    ["/enregistrer", "Enregistre un message vocal (micro) et l'ajoute à tes fichiers."],
    ["/historique", "Affiche l'historique de cette session."],
    ["/partager", "Partage la conversation (ou la copie)."],
    ["/apps", "Les 6 applications Fame Software, avec leurs liens."],
    ["/relay", "Ouvre Relay dans un nouvel onglet."],
    ["/marketpulse", "Ouvre MarketPulse dans un nouvel onglet."],
    ["/business", "Ouvre Business Ultimum dans un nouvel onglet."],
    ["/bunkers", "Ouvre Bunkers OS Zeta dans un nouvel onglet."],
    ["/wb1", "Ouvre WB1 dans un nouvel onglet."],
    ["/portails", "Les 4 portails (Fame Software, The Fame Corporation, R3R Production, Steve Fame), avec leurs liens."],
    ["/statut", "État réel du serveur et des applis."],
    ["/marches [symbole]", "Cours des marchés (DELTA)."],
    ["/recherche <question>", "Recherche (ALPHA)."],
    ["/image <description>", "Crée une image (BETA, Workers AI)."],
    ["/video <description>", "Vidéo — état réel honnête (pas de MP4 serveur)."],
    ["/voix <texte>", "Lit le texte à voix haute (GAMMA)."],
    ["/chanson <thème>", "Crée une chanson : paroles ALPHA + ta voix enregistrée (pas de chant IA)."],
    ["/musique", "Ta musique et tes inspirations (navigateur seulement)."],
    ["/google [sujet]", "Créer avec Google (MusicFX & Flow) : OMEGA prépare les prompts."],
    ["/navigateurs [adresse]", "Ouvre tes navigateurs Zeta : n'importe quel site, ou un des 15."],
    ["/github", "Connecteur GitHub : boîte de connexion (lecture des dépôts thefamecorporation)."],
    ["/connecteurs", "Tous les connecteurs de l'écosystème, avec leur état réel."],
    ["/ndax", "Connecteur NDAX (MarketPulse) : clés, auto, kill switch, solde."],
    ["/paypal", "Connecteur PayPal (WB1 / Business Ultimum) : état de la configuration."],
    ["/publier [texte]", "Publie (créateur seul, confirmation)."],
    ["/fichiers", "Tous les fichiers téléversés via cette boîte."],
    ["/compte", "Ton compte créateur (connexion sécurisée)."],
    ["/gestion", "Centre de gestion des 6 applis : liens + commandes utiles."],
    ["/console", "La console OMEGA — c'est cette boîte."],
    ["/debuter", "Par où commencer, en 3 actions."],
    ["/confidentialite", "Ce qui quitte ton navigateur, module par module."],
    ["/limites", "Limites connues, sans détour."],
    ["/bugs", "Journal des bugs système."],
    ["/eval <produit>", "Évalue un produit (estimation, jamais un prix confirmé)."]
  ];
  function commandHelpText() {
    var lines = ["Commandes OMEGA — tape une commande, OMEGA obéit :"];
    COMMAND_LIST.forEach(function (c) { lines.push(c[0] + " — " + c[1]); });
    lines.push("Texte libre : pose ta question normalement, OMEGA répond.");
    return lines.join("\n");
  }
  function commandLinks(list) {
    return list.map(function (a) {
      return "<a href=\"" + a[1] + "\" target=\"_blank\" rel=\"noopener\">" + esc(a[0]) + "</a>";
    }).join("<br>");
  }
  function commandAnswer(text, html, plain) {
    bubble("user", esc(text)); pushHist("user", text);
    bubble("omega", html); pushHist("omega", plain);
  }
  function openAppTab(url) {
    var w = null;
    try { w = window.open(url, "_blank", "noopener"); } catch (e) { w = null; }
    return !!w;
  }
  function handleChatCommand(text) {
    text = text.replace(/^\/d[ée]connexion/i, "/deconnexion");
    var m = /^\/([a-z0-9-]+)(?:\s+([\s\S]*))?$/i.exec(text);
    if (!m) return false;
    var cmd = m[1].toLowerCase();
    var args = (m[2] || "").trim();
    var apps = [["OMEGA AI", "https://thefamecorporation.github.io/omega-ai"]].concat(MENU_APPS);
    if (cmd === "aide") {
      commandAnswer(text, esc(commandHelpText()), commandHelpText());
      return true;
    }
    if (cmd === "connexion") {
      var pinC = pinApi();
      if (!pinC) { commandAnswer(text, "Le système de connexion est indisponible pour l'instant.", "Connexion indisponible."); return true; }
      if (state.creatorVerified) { commandAnswer(text, "Tu es déjà connecté comme créateur, session élevée.", "Déjà connecté."); return true; }
      bubble("user", esc(text)); pushHist("user", text);
      if (!pinC.isLoggedIn()) {
        bubble("omega", "Voici la carte de connexion — remplis-la ci-dessous. Tes identifiants ne sont jamais affichés dans la conversation.");
        pushHist("omega", "Carte de connexion affichée.");
        showAuthCard("login");
      } else {
        bubble("omega", "Tu es connecté. Voici la carte de vérification de tes deux PIN — session élevée 15 minutes.");
        pushHist("omega", "Carte de vérification des PIN affichée.");
        showAuthCard("verifypins");
      }
      return true;
    }
    if (cmd === "deconnexion" || cmd === "logout") {
      var pinD = pinApi();
      bubble("user", esc(text)); pushHist("user", text);
      if (!pinD || !pinD.isLoggedIn || !pinD.isLoggedIn()) { bubble("omega", "Tu n'es pas connecté."); pushHist("omega", "Déconnexion : pas connecté."); return true; }
      var doneD = function () { try { pinD.logout(); } catch (e) {} state.creatorVerified = false; state.autoConnected = false; checkGate(); bubble("omega", "Déconnecté. La boîte de connexion s'ouvrira à ta prochaine visite."); pushHist("omega", "Déconnecté."); };
      postJSON(LOGOUT_URL, {}).then(doneD, doneD);
      return true;
    }
    if (cmd === "inscription") {
      bubble("user", esc(text)); pushHist("user", text);
      bubble("omega", "Voici la carte de création de compte — remplis-la ci-dessous. Ensuite, tu définiras tes deux PIN.");
      pushHist("omega", "Carte de création de compte affichée.");
      showAuthCard("create");
      return true;
    }
    if (cmd === "copier") {
      bubble("user", esc(text)); pushHist("user", text);
      copyLastReply();
      return true;
    }
    if (cmd === "enregistrer") {
      bubble("user", esc(text)); pushHist("user", text);
      toggleRecord();
      return true;
    }
    if (cmd === "historique") {
      bubble("user", esc(text)); pushHist("user", text);
      showHistory();
      return true;
    }
    if (cmd === "partager") {
      bubble("user", esc(text)); pushHist("user", text);
      shareConversation();
      return true;
    }
    if (cmd === "apps") {
      commandAnswer(text, "Les 6 applications Fame Software :<br>" + commandLinks(apps), "Les 6 applications Fame Software.");
      return true;
    }
    if (cmd === "portails") {
      commandAnswer(text, "Les 4 portails :<br>" + commandLinks(MENU_PORTALS), "Les 4 portails.");
      return true;
    }
    var appUrl = null;
    if (cmd === "relay") appUrl = "https://thefamecorporation.github.io/relay";
    else if (cmd === "marketpulse") appUrl = "https://thefamecorporation.github.io/marketpulse";
    else if (cmd === "business") appUrl = "https://thefamecorporation.github.io/business-ultimum";
    else if (cmd === "bunkers") appUrl = "https://thefamecorporation.github.io/bunkers-os-zeta";
    else if (cmd === "wb1") appUrl = "https://thefamecorporation.github.io/wb1";
    if (appUrl) {
      var opened = openAppTab(appUrl);
      commandAnswer(text, opened
        ? "J'ouvre " + esc(cmd) + " dans un nouvel onglet."
        : "Je n'ai pas pu ouvrir l'onglet (fenêtres pop-up bloquées ?) — voici le lien : <a href=\"" + appUrl + "\" target=\"_blank\" rel=\"noopener\">" + appUrl + "</a>.",
        opened ? "Ouverture de " + cmd + "." : "Ouverture de " + cmd + " bloquée — lien fourni.");
      return true;
    }
    if (cmd === "compte") {
      if (state.creatorVerified) {
        commandAnswer(text, "Connecté comme créateur" + (state.creatorEmail ? " : " + esc(state.creatorEmail) : "") + " — seul MAÎTRE FAME peut faire travailler OMEGA sur la structure.", "Compte créateur : connecté.");
      } else {
        bubble("user", esc(text)); pushHist("user", text);
        bubble("omega", "Voici la carte de connexion — remplis-la ci-dessous. Tes identifiants ne sont jamais affichés dans la conversation.");
        pushHist("omega", "Carte de connexion affichée.");
        showAuthCard("login");
      }
      return true;
    }
    if (cmd === "fichiers") {
      openFilesPanel(true);
      commandAnswer(text, "Voici tous les fichiers téléversés via cette boîte. Tu peux les chercher, relancer un envoi ou retirer une entrée de la liste.", "Panneau des fichiers ouvert.");
      return true;
    }
    if (cmd === "publier") {
      if (args) { sendToOmega("Publie : " + args); return true; }
      if (els.input) { els.input.value = "Publie : "; els.input.focus(); }
      commandAnswer(text, "Écris ce qu'il faut publier après « Publie : » puis envoie. La publication est réservée à MAÎTRE FAME, avec confirmation.", "Prêt à publier — texte à compléter.");
      return true;
    }
    if (cmd === "bugs") {
      var det = els.section ? els.section.querySelector("details.fold") : null;
      if (det) det.open = true;
      var n = loadJSON(BUGS_KEY, []).length;
      commandAnswer(text, n ? n + " bug(s) système signalé(s) — voir le journal ci-dessous." : "Aucun bug système signalé pour l'instant — voir le journal ci-dessous.", "Journal des bugs affiché.");
      return true;
    }
    if (cmd === "confidentialite") {
      commandAnswer(text, "Confidentialité — ce qui quitte ton navigateur : tes questions partent vers le serveur Cloudflare (réponses llama-3.3-70b, Workers AI) ; tes descriptions d'image aussi (flux-1-schnell) ; la lecture à voix haute reste dans ton navigateur ; la voix serveur MP3 envoie le texte au serveur (0,02 $ / 1 000 caractères). Les marchés, la santé et les diagnostics sont de simples lectures — aucun texte saisi n'est transmis. Tes fichiers audio et tes artistes d'inspiration restent dans ton navigateur. N'y mets jamais de données personnelles sensibles, ni de mot de passe ou de PIN.", "Confidentialité affichée.");
      return true;
    }
    if (cmd === "limites") {
      commandAnswer(text, "Limites connues, sans détour : réel ou rien — aucune simulation. Vidéo MP4 côté serveur : indisponible (fournisseurs payants) ; seule l'animation locale WebM existe. Chansons chantées par IA : retirées (Suno/Udio payants, non branchés) — restent les paroles écrites par ALPHA et l'assemblage local avec ta propre voix enregistrée. Images : générées en direct via Workers AI (flux-1-schnell). Évaluations : des estimations, jamais des prix confirmés.", "Limites affichées.");
      return true;
    }
    if (cmd === "debuter") {
      commandAnswer(text, "Par où commencer, en 3 actions — sans compte : 1) Pose ta première question ici, OMEGA répond en direct. 2) Essaie ALPHA, l'assistante recherche, dans le Labo ALPHA de Relay. 3) Vois l'état réel des 6 applis avec /statut.", "Par où commencer affiché.");
      return true;
    }
    if (cmd === "google") {
      if (args) { sendToOmega("Prépare un prompt d'instrumental MusicFX et des prompts vidéo Flow pour : " + args); return true; }
      commandAnswer(text, "Créer avec Google — MusicFX & Flow : OMEGA prépare les prompts, tu génères dans les outils Google, tu rapportes les fichiers, OMEGA assemble la chanson et la vidéo ici, localement. Honnêtement : MusicFX et Flow sont des outils Google externes — OMEGA ne les pilote pas directement. Il te faut un compte Google. MusicFX génère des instrumentaux seulement (pas de voix, morceaux de 30 à 70 secondes). Flow fonctionne par crédits (offre gratuite limitée). Dis-moi par exemple : /google une ambiance sombre pour un clip de rap.", "Créer avec Google expliqué.");
      return true;
    }
    if (cmd === "musique") {
      commandAnswer(text, "Ta musique, tes inspirations : importe tes fichiers audio (MP3, WAV, OGG, M4A…) avec le bouton « Joindre des fichiers » ci-dessous — ils restent dans ton navigateur, jamais envoyés au serveur, et disparaissent si tu fermes la page. Ajoute tes artistes d'inspiration : OMEGA les garde comme références quand elle écrit des paroles pour toi.", "Ma musique expliquée.");
      return true;
    }
    if (cmd === "video") {
      commandAnswer(text, "Vidéo — état réel : aucune vidéo MP4 n'est générée côté serveur (Runway, Veo, Kling, Pika sont payants et non branchés). Ce qui existe : l'animation locale (canvas) enregistrée en WebM dans ton navigateur — ce n'est pas une vidéo réelle générée. Pour les images, utilise /image — BETA génère en direct via Workers AI (flux-1-schnell).", "Vidéo : état réel expliqué.");
      return true;
    }
    if (cmd === "gestion") {
      commandAnswer(text, "Centre de gestion des 6 applis :<br>" + commandLinks(apps) + "<br>Commandes utiles : /statut (état réel), /navigateurs (les 16 navigateurs Bunkers OS), /bugs (journal des bugs). Le travail sur la structure est réservé à MAÎTRE FAME.", "Centre de gestion affiché.");
      return true;
    }
    if (cmd === "console") {
      if (args) { sendToOmega(args); return true; }
      commandAnswer(text, "La console OMEGA, c'est cette boîte : une seule boîte pour tout — questions, recherche, marchés, images, voix, état des applis. Tape /aide pour voir toutes les commandes, ou pose ta question directement.", "Console expliquée.");
      return true;
    }
    if (cmd === "recherche") {
      if (args) { sendToOmega("Recherche : " + args); return true; }
      commandAnswer(text, "Dis-moi ce que tu cherches, par exemple : /recherche dernières nouvelles de l'IA.", "Recherche : question manquante.");
      return true;
    }
    if (cmd === "image") {
      if (args) { sendToOmega("Crée une image : " + args); return true; }
      commandAnswer(text, "Décris l'image à créer, par exemple : /image un portrait de chanteur sous la pluie.", "Image : description manquante.");
      return true;
    }
    if (cmd === "voix") {
      if (args) { sendToOmega("Lis à voix haute : " + args); return true; }
      commandAnswer(text, "Voix (GAMMA), deux modes : la lecture à voix haute dans ton navigateur est gratuite (voix du système, aucun fichier produit) ; la voix serveur MP3 coûte 0,02 $ / 1 000 caractères et seul le créateur peut la confirmer. Dis-moi par exemple : /voix Bonjour MAÎTRE FAME.", "Voix expliquée.");
      return true;
    }
    if (cmd === "chanson") {
      if (args) { sendToOmega("Crée une chanson : " + args); return true; }
      commandAnswer(text, "Création de chanson : pas de chant IA (Suno/Udio payants, non branchés) — OMEGA écrit les paroles avec ALPHA et assemble la chanson localement à partir de ta propre voix enregistrée et d'un instrumental. Dis-moi par exemple : /chanson un refrain sur Trois-Rivières.", "Chanson expliquée.");
      return true;
    }
    if (cmd === "marches") {
      sendToOmega(args ? "Marchés : " + args : "Donne-moi les cours des marchés");
      return true;
    }
    if (cmd === "statut") {
      sendToOmega("État du serveur et des applis");
      return true;
    }
    if (cmd === "github") {
      bubble("user", esc(text)); pushHist("user", text);
      if (!state.creatorVerified) { bubble("omega", "Le connecteur GitHub est pour le créateur — connecte-toi d'abord (/connexion)."); pushHist("omega", "GitHub : connexion créateur requise."); return true; }
      openGithubBox();
      bubble("omega", "Voici le connecteur GitHub — il s'ouvre aussi tout seul quand GitHub n'est pas branché.");
      pushHist("omega", "Boîte GitHub affichée.");
      return true;
    }
    if (cmd === "connecteurs") {
      bubble("user", esc(text)); pushHist("user", text);
      if (!state.creatorVerified) { bubble("omega", "Les connecteurs sont pour le créateur — connecte-toi d'abord (/connexion)."); pushHist("omega", "Connecteurs : connexion créateur requise."); return true; }
      renderConnectorsPanel();
      bubble("omega", "Voici tous les connecteurs — état réel, sondé à l'instant.");
      pushHist("omega", "Panneau Connecteurs affiché.");
      return true;
    }
    if (cmd === "ndax") {
      bubble("user", esc(text)); pushHist("user", text);
      if (!state.creatorVerified) { bubble("omega", "Le connecteur NDAX est pour le créateur — connecte-toi d'abord (/connexion)."); pushHist("omega", "NDAX : connexion créateur requise."); return true; }
      openNdaxBox();
      bubble("omega", "Voici le connecteur NDAX — clés, auto, kill switch et solde en direct.");
      pushHist("omega", "Boîte NDAX affichée.");
      return true;
    }
    if (cmd === "paypal") {
      bubble("user", esc(text)); pushHist("user", text);
      if (!state.creatorVerified) { bubble("omega", "Le connecteur PayPal est pour le créateur — connecte-toi d'abord (/connexion)."); pushHist("omega", "PayPal : connexion créateur requise."); return true; }
      openPaypalBox();
      bubble("omega", "Voici le connecteur PayPal — état de la configuration serveur.");
      pushHist("omega", "Boîte PayPal affichée.");
      return true;
    }
    if (cmd === "navigateurs") {
      bubble("user", esc(text)); pushHist("user", text);
      var navUrl = args ? extractSiteUrl(args) : "";
      if (navUrl) {
        var rn = openZeta(navUrl, "zeta-libre");
        bubble("omega", rn.opened ? ("Navigateur Zeta ouvert pour " + navUrl + (rn.reused ? " (onglet déjà ouvert, réutilisé)" : "") + " — le Bouclier analyse l'adresse, puis ouvre le site : connecte-toi toi-même dedans.") : (rn.reason === "charge-bloque" ? "Ouverture bloquée par le compteur de charge." : "Je n'ai pas pu ouvrir l'onglet : ton navigateur bloque les fenêtres pop-up. Autorise-les pour ce site et redis-le moi."));
        pushHist("omega", "Navigateur Zeta ouvert : " + navUrl + ".");
      } else {
        renderZetaPanel();
        bubble("omega", "Voici tes navigateurs Zeta — tape n'importe quelle adresse, ou choisis un des 16 sites.");
        pushHist("omega", "Panneau Navigateurs Zeta affiché.");
      }
      return true;
    }
    if (cmd === "eval") {
      if (args) { sendToOmega("Évalue : " + args); return true; }
      commandAnswer(text, "Dis-moi ce qu'il faut évaluer, par exemple : /eval une guitare électrique d'occasion.", "Évaluation : produit manquant.");
      return true;
    }
    bubble("user", esc(text)); pushHist("user", text);
    bubble("omega", "Commande inconnue « " + esc(cmd) + " » — tape /aide pour voir toutes les commandes.");
    pushHist("omega", "Commande inconnue — renvoi vers /aide.");
    return true;
  }

  function sendToOmega(text) {
    if (handleChatCommand(text)) return;
    // Règle absolue : un message contenant une valeur secrète apparente
    // n'est ni affiché ni enregistré — jamais de secret dans le chat.
    if (looksLikeSecretValue(text)) {
      bubble("omega", "Ton message semble contenir une valeur secrète (mot de passe, PIN, code) — je ne l'affiche pas et je ne l'enregistre pas. Ne partage jamais de mot de passe ou de PIN dans le chat ; la connexion passe par la boîte sécurisée « Se connecter comme créateur ».");
      pushHist("user", "Message contenant une valeur secrète apparente — non affiché, non enregistré.");
      return;
    }
    if (isSecretRequest(text)) {
      bubble("user", esc(text));
      bubble("omega", state.creatorVerified
        ? "Je ne donne, ne demande et n'affiche jamais de mot de passe, de PIN ou de secret dans le chat — même pour toi, MAÎTRE FAME. Utilise la boîte de connexion sécurisée : c'est le seul endroit où les identifiants se saisissent."
        : "Je ne donne, ne demande et n'affiche jamais de mot de passe, de PIN ou de secret dans le chat. Si tu es MAÎTRE FAME, utilise « Se connecter comme créateur » (boîte sécurisée) ; sinon, aucun mot de passe ne peut être obtenu par le chat.");
      pushHist("user", text);
      pushHist("omega", "Refus : aucun secret via le chat.");
      return;
    }
    /* Visiteurs des 16 sites (FameVisitors v1.0.0) : question sur les
       visiteurs -> réponse calculée localement, sans appel serveur. */
    if (window.OmegaVisitors && OmegaVisitors.isVisitorQuestion(text)) {
      bubble("user", esc(text)); pushHist("user", text);
      var visitorsAnswer = OmegaVisitors.answer(text, (document.documentElement.lang || "fr").slice(0, 2) === "en" ? "en" : "fr");
      bubble("omega", esc(visitorsAnswer)); pushHist("omega", visitorsAnswer);
      return;
    }
    /* Commande créateur ultra-simplifiée (v1.3.64, Steve 21:37) : une phrase
       (« cherche X », « connecte-toi à Y ») -> POST /api/omega/command.
       Les gardes anti-secret ci-dessus s'appliquent d'abord ; les routes
       existantes (navigateurs Bunkers, image, voix, marchés) ne sont pas
       détournées — voir window.OmegaCommand.isCommandText. */
    if (!creatorCommandBypass && window.OmegaCommand && window.OmegaCommand.isCommandText &&
        (window.OmegaCommand.isCommandText(text) ||
         (pendingCreatorOrderId && (window.OmegaCommand.isYes(text) || window.OmegaCommand.isNo(text))))) {
      tryCreatorCommand(text);
      return;
    }
    var cls = classifySimpleTask(text);
    /* Accès GitHub (Steve, 23:57 EST) : la question « comment créer un
       accès via GitHub ? » reçoit la vraie procédure, noms exacts —
       jamais de tutoriel générique. Réponse déterministe, avant tout
       routage (une question « comment » n'est pas une commande). */
    var ghAccess = githubAccessAnswer(text);
    if (ghAccess) {
      bubble("user", esc(text)); pushHist("user", text);
      bubble("omega", esc(ghAccess)); pushHist("omega", ghAccess);
      return;
    }
    var structure = isStructureRequest(text);
    var access = decideAccess({ structureRequest: structure, creatorVerified: state.creatorVerified });
    if (access === "structure-refused") {
      bubble("omega", "Je ne peux pas faire ça : le travail sur la structure (applis, portails, serveur, architecture) est réservé à MAÎTRE FAME, le créateur. Je peux par contre t'aider normalement — pose-moi ta question, ou demande-moi une recherche, les marchés, une image ou un état des applis.");
      pushHist("user", text); pushHist("omega", "Refus structure — non-créateur.");
      return;
    }
    /* Multi-tâches combiné (Steve, 21:56 EST) : un message qui mélange
       plusieurs tâches (navigation + vérification + recherche…) est
       découpé et exécuté en parallèle, pas une tâche à la fois. */
    var parts = splitCombinedTasks(text);
    if (parts.length > 1) { runCombinedTasks(text, parts); return; }
    /* Lecture GitHub (Steve, 22:26 EST) : « lis le fichier X du dépôt
       Y » — créateur seul ; sinon message honnête, jamais de contenu
       inventé, jamais de secret demandé. */
    var gh = githubReadPlan(text);
    if (gh) {
      bubble("user", esc(text)); pushHist("user", text);
      /* Lecture GitHub (Steve, 2026-12-07 01:56 EST) : sans restriction. */
      githubReadStep(gh).then(function (r) {
        bubble("omega", esc(r.text));
        pushHist("omega", r.text);
      });
      return;
    }
    if (cls.route === "upload") {
      openFilesPanel(true);
      bubble("omega", "Voici tous les fichiers téléversés via cette boîte. Tu peux les chercher, relancer un envoi ou retirer une entrée de la liste.");
      return;
    }
    if (cls.route === "browser") {
      bubble("user", esc(text)); pushHist("user", text);
      var openAll = /16 navigateurs|tous les navigateurs|ouvre les navigateurs|ouvre tous/i.test(text);
      if (openAll) {
        var res = openAllSiteBrowsers();
        var msg = "J'ouvre les 16 navigateurs Bunkers OS, un par site, en même temps : " + res.opened + " onglet(s) ouvert(s), " + res.reused + " déjà ouvert(s) (réutilisés), " + res.blocked + " bloqué(s).";
        if (res.blockedCharge) msg += " Ouverture bloquée par le compteur de charge : 15 à 20 % de marge serveur restent réservés aux requêtes des clients, la charge ne doit jamais atteindre 100 %.";
        else if (res.blocked) msg += " Si des onglets sont bloqués, autorise les fenêtres pop-up pour ce site et redis-le moi — je n'ouvre jamais un onglet simulé.";
        msg += " Chaque navigateur est indépendant : il travaille sur son site sans attendre les autres. Palier actuel " + currentBrowserTier() + " (15 / 30 / 45 / 60 / 75 / 90 / 105 / 120 / 135 / 150 / 165 / 180 / 195 / 210 selon la demande).";
        bubble("omega", msg);
        pushHist("omega", "Ouverture des 16 navigateurs : " + res.opened + " ouverts, " + res.reused + " réutilisés, " + res.blocked + " bloqués.");
        return;
      }
      var task = recordBrowserTask(text);
      var tmsg;
      if (task.slot && task.site) {
        var slot = null;
        browserSlots15(state.knowledge || { apps: [], portals: [] }).concat(extraBrowserSlots(currentBrowserTier())).forEach(function (s) { if (s.id === task.slot) slot = s; });
        var url = slot ? slot.url : null;
        if (!url && state.knowledge) {
          var all = (state.knowledge.apps || []).concat(state.knowledge.portals || []);
          all.forEach(function (s) { if (s.slug === task.site) url = s.url; });
        }
        var r = openBrowserTab({ id: task.slot }, url);
        if (r.opened) tmsg = "Navigateur Bunkers OS " + task.slot + " ouvert pour " + task.site + (r.reused ? " (onglet déjà ouvert, réutilisé)" : "") + " — il travaille indépendamment sur ce site, sans attendre les autres. Palier actuel " + currentBrowserTier() + ".";
        else if (r.reason === "charge-bloque") tmsg = "Ouverture bloquée par le compteur de charge pour " + task.site + " : 15 à 20 % de marge serveur restent réservés aux requêtes des clients — la charge ne doit jamais atteindre 100 %. Ta demande reste enregistrée sur le slot " + task.slot + " et s'ouvrira quand la charge redescendra.";
        else tmsg = "Je n'ai pas pu ouvrir l'onglet pour " + task.site + " : ton navigateur bloque les fenêtres pop-up. Autorise-les pour ce site et redis-le moi. Ta demande reste enregistrée sur le slot " + task.slot + " (compteur de charge) — aucune ouverture simulée.";
      } else {
        var anyUrl = extractSiteUrl(text);
        if (anyUrl) {
          var rz = openZeta(anyUrl, "zeta-libre");
          if (rz.opened) tmsg = "Navigateur Zeta ouvert pour " + anyUrl + (rz.reused ? " (onglet déjà ouvert, réutilisé)" : "") + " — le Bouclier analyse l'adresse, puis ouvre le site : connecte-toi toi-même dedans.";
          else if (rz.reason === "charge-bloque") tmsg = "Ouverture bloquée par le compteur de charge pour " + anyUrl + " : 15 à 20 % de marge serveur restent réservés aux requêtes des clients.";
          else tmsg = "Je n'ai pas pu ouvrir l'onglet pour " + anyUrl + " : ton navigateur bloque les fenêtres pop-up. Autorise-les pour ce site et redis-le moi.";
        } else {
          renderZetaPanel();
          tmsg = "Voici tes navigateurs Zeta — tape n'importe quelle adresse, ou choisis un des 16 sites : le Bouclier analyse, puis tu te connectes toi-même dedans.";
        }
      }
      bubble("omega", tmsg);
      pushHist("omega", "Demande navigateur traitée : " + (task.slot || "sans site reconnu") + ".");
      return;
    }
    if (cls.route === "modify" && access === "structure-ok") {
      bubble("user", esc(text)); pushHist("user", text);
      /* Check-up double PIN (Steve, 00:10 EST) : toujours une
         re-vérification des deux PIN avant une action sensible. Si la
         session élevée est encore valable (15 min), elevate() répond
         vrai tout de suite ; sinon la fenêtre flottante s'ouvre. */
      withSensitiveCheck(function () { commandCard(text); });
      return;
    }
    if (cls.route === "voice") {
      bubble("user", esc(text)); pushHist("user", text);
      if (!state.creatorVerified) {
        bubble("omega", "La voix serveur MP3 coûte 0,02 $ / 1 000 caractères : seul le créateur peut la confirmer. Par contre, je peux lire mes réponses à voix haute dans ton navigateur, gratuitement — dis-moi « lis ta dernière réponse ».");
        pushHist("omega", "Voix MP3 : confirmation créateur requise.");
        return;
      }
      bubble("omega", "La voix serveur MP3 coûte 0,02 $ / 1 000 caractères. Je la génère pour ta dernière réponse ?");
      return;
    }
    state.sending = true;
    if (els.send) els.send.disabled = true;
    // Auto-gestion de la charge : saturé = file d'attente (rien n'est
    // perdu, rien n'est refusé en silence) ; tendu = on envoie quand même,
    // le serveur garde le dernier mot (429 honnête).
    if (shouldQueueHeavy(state.load.level) === "queue") {
      bubble("user", esc(text)); pushHist("user", text);
      queueMessage(text, state.creatorVerified);
      if (!state.queueSpinner) state.queueSpinner = spinningBubble();
      state.sending = false;
      if (els.send) els.send.disabled = false;
      return;
    }
    bubble("user", esc(text)); pushHist("user", text);
    var thinking = spinningBubble();
    backgroundFacts(cls.route, text).then(function (bg) {
      var hist = loadHist().slice(-8).map(function (m) { return { role: m.role, content: m.content }; });
      var userContent = text + (bg.facts ? "\n[Faits vérifiés à l'instant : " + bg.facts + "]" : "");
      var sysContent = SHORT_SYS + (state.knowledgeFacts ? "\n[Faits vérifiés — référentiel OMEGA :\n" + state.knowledgeFacts + "]" : "");
      var messages = [{ role: "system", content: sysContent }].concat(hist, [{ role: "user", content: userContent }]);
      return askServer(messages).then(function (res) {
        thinking.remove();
        if (!res.ok) {
          if (res.quota || res.status === 429) {
            bubble("omega", "Quota quotidien épuisé — les questions reprendront demain. Le serveur lui-même fonctionne, ce n'est pas un bug.");
            pushHist("omega", "Quota épuisé.");
          } else if (isBugSignal(res)) {
            enterSecours("ask", "HTTP " + res.status);
            queueMessage(text);
            bubble("omega", "Bug système détecté — mode secours activé. Ton message est en file d'attente, OMEGA réessaie automatiquement.");
          } else {
            bubble("omega", esc(res.error || "OMEGA n'a pas pu répondre."));
            pushHist("omega", res.error || "Erreur.");
          }
          return;
        }
        var b = bubble("omega", esc(res.answer));
        if (bg.note) {
          var n = document.createElement("p");
          n.className = "hint omega-simple-deleg";
          n.textContent = "Vérifié en arrière-plan : " + bg.note + ".";
          b.appendChild(n);
        }
        pushHist("omega", res.answer);
      });
    }).catch(function () {
      thinking.remove();
      enterSecours("ask", "réseau");
      queueMessage(text);
      bubble("omega", "Bug système détecté — mode secours activé. Ton message est en file d'attente, OMEGA réessaie automatiquement.");
    }).finally(function () {
      state.sending = false;
      if (els.send) els.send.disabled = false;
    });
  }

  /* ------------------- file d'attente (mode secours + charge) -------- */
  function queueMessage(text, creator) {
    // Aucune limite artificielle de file : tout est gardé (en mémoire de
    // l'onglet). La file est vidée par retryQueue, créateur d'abord.
    state.queue.push({ text: text, attempts: 0, creator: !!creator });
  }
  function retryQueue() {
    if (!state.queue.length || state.sending) return;
    var idx = pickNextQueueItem(state.queue);
    if (idx < 0) return;
    var item = state.queue[idx];
    item.attempts++;
    state.queue.splice(idx, 1);
    if (state.queueSpinner) { state.queueSpinner.remove(); state.queueSpinner = null; }
    sendToOmega(item.text);
  }

  /* ------------------- chien de garde bugs -------------------------- */
  function logBug(source, detail) {
    var bugs = loadJSON(BUGS_KEY, []);
    bugs.push({ at: new Date().toISOString(), source: source, detail: detail, secours: true });
    saveJSON(BUGS_KEY, bugs);
    renderBugLog();
  }
  function renderBugLog() {
    if (!els.bugLog) return;
    var bugs = loadJSON(BUGS_KEY, []);
    if (!bugs.length) { els.bugLog.innerHTML = "<p class=\"hint\">Aucun bug système signalé pour l'instant.</p>"; return; }
    els.bugLog.innerHTML = bugs.slice().reverse().map(function (b) {
      return "<p><b>" + esc(b.at) + "</b> — " + esc(b.source) + " : " + esc(b.detail) + "</p>";
    }).join("");
  }
  function enterSecours(source, detail) {
    var first = !state.secours;
    state.secours = true; state.failStreak++;
    if (els.bug) { els.bug.hidden = false; els.bug.textContent = "Bug système détecté — mode secours activé. OMEGA réessaie automatiquement (serveur principal puis secours)."; }
    if (first) { logBug(source, detail); systemLine("Bug système détecté — mode secours activé."); }
    updateCreatorBar();
  }
  function exitSecours() {
    if (!state.secours) return;
    state.secours = false; state.failStreak = 0; state.okStreak = 0;
    if (els.bug) els.bug.hidden = true;
    systemLine("Serveur revenu — mode normal repris. Le bug reste signalé dans le journal ci-dessous.");
    updateCreatorBar();
    retryQueue();
  }
  function probe() {
    var healthP = (window.Fame && Fame.fetchTimedFailover)
      ? Fame.fetchTimedFailover(HEALTH_URL, 8000).then(function (r) { return { ok: !!r.ok, status: r.status || 0 }; }).catch(function () { return { ok: false, status: 0 }; })
      : getJSON(HEALTH_URL).then(function (r) { return { ok: !!r.ok, status: r.status || 0 }; }).catch(function () { return { ok: false, status: 0 }; });
    var capsP = getJSON(CAPS_URL).then(function (r) { return { ok: !!r.ok, status: r.status || 0 }; }).catch(function () { return { ok: false, status: 0 }; });
    return Promise.all([healthP, capsP]).then(function (rs) {
      var healthDown = !rs[0].ok;
      var capsFail = !rs[1].ok;
      var bug = healthDown || (capsFail && state.failStreak >= 1);
      if (bug) {
        state.okStreak = 0;
        if (healthDown) enterSecours("watchdog", "santé injoignable (principal + secours)" + (rs[0].status ? " HTTP " + rs[0].status : ""));
        else { state.failStreak++; if (state.failStreak >= 2) enterSecours("watchdog", "capacités injoignables 2 fois de suite"); }
      } else {
        state.failStreak = 0; state.okStreak++;
        if (state.secours && state.okStreak >= 2) exitSecours();
      }
      return !bug;
    }).catch(function () { enterSecours("watchdog", "sonde impossible"); return false; });
  }
  function startWatchdog() {
    probe();
    setInterval(function () {
      if (document.hidden) return;
      probe().then(function (ok) { if (!ok && state.secours) retryQueue(); });
    }, 60000);
    setInterval(function () { if (state.secours && !document.hidden) probe(); }, 30000);
  }

  /* ------------- compteur de charge, fraîcheur, connaissance --------- */
  function fmtTime(d) {
    try { return new Date(d).toLocaleTimeString("fr-CA", { hour: "2-digit", minute: "2-digit", second: "2-digit" }); }
    catch (e) { return String(d || ""); }
  }
  function renderLoad() {
    if (!els.loadBar) return;
    var l = state.load;
    var label = l.level === "sature" ? "Saturée" : l.level === "tendu" ? "Tendue" : "Normale";
    var sum = "Charge OMEGA : " + label;
    if (l.tasks) sum += " — tâches en cours " + (l.tasks.running || 0) + ", en file " + (l.tasks.queued || 0);
    if (l.eval) sum += " — évaluations IA " + l.eval.today + "/" + l.eval.cap + " aujourd'hui";
    sum += " — mode auto-gestion maître : ACTIF";
    var bs = state.knowledge ? slotsStatus15(browserSlots15(state.knowledge), loadBrowserTasks()) : null;
    var tier = currentBrowserTier();
    var openN = countOpenBrowserTabs();
    if (bs) sum += " — navigateurs Bunkers OS : 16 dédiés indépendants (1 par site, en même temps), " + bs.active + " actif(s), " + bs.waiting + " en attente de son slot, " + bs.idle + " libre(s), " + openN + " onglet(s) réellement ouvert(s) — palier " + tier + " / 210 (15 / 30 / 45 / 60 / 75 / 90 / 105 / 120 / 135 / 150 / 165 / 180 / 195 / 210 selon la demande, plafond 210) — marge serveur " + marginRule(l.level).margin + " réservée (normale 15-20 %, point dur 10 % = ralentissement obligatoire, jamais 100 %)";
    else sum += " — navigateurs Bunkers OS : 16 dédiés (1 par site), " + openN + " onglet(s) ouvert(s) — palier " + tier + " / 210 — marge serveur " + marginRule(l.level).margin + " réservée, jamais 100 %";
    if (state.fresh.traffic) {
      var tr = state.fresh.traffic;
      sum += " — achalandage : latence moyenne " + (tr.avgLatencyMs != null ? tr.avgLatencyMs + " ms" : "non mesurée") + ", " + (tr.sitesOnline != null ? tr.sitesOnline : "?") + "/16 sites en ligne — limite navigateurs fixée par l'achalandage : " + tier + "/210 (visites : non mesurables, beacon inactif ; écoutes : non mesurables)";
    }
    if (state.fresh.master) sum += " — " + state.fresh.master.note;
    if (l.updatedAt) sum += " — vérifié à " + fmtTime(l.updatedAt);
    els.loadBar.textContent = sum;
    els.loadBar.className = "omega-simple-load" + (l.level === "sature" ? " sature" : l.level === "tendu" ? " tendu" : "");
    if (els.loadDetail) {
      if (state.creatorVerified && l.detail) {
        els.loadDetail.hidden = false;
        var det = l.detail;
        var html = "<b>Détail créateur</b>";
        if (det.evolution) html += " — évaluations " + (det.evolution.eval_calls_today != null ? det.evolution.eval_calls_today : "?") + ", propositions en file " + (det.evolution.proposals_queued != null ? det.evolution.proposals_queued : "?") + ", changements aujourd'hui " + (det.evolution.changes_applied_today != null ? det.evolution.changes_applied_today : "?");
        if (det.tasks_recent && det.tasks_recent.length) html += " — dernières tâches : " + det.tasks_recent.map(function (t) { return esc(t.id || "?") + " (" + esc(t.status || "?") + ")"; }).join(", ");
        els.loadDetail.innerHTML = html;
      } else { els.loadDetail.hidden = true; els.loadDetail.innerHTML = ""; }
    }
  }
  function fetchLoad() {
    return getJSON(LOAD_URL, state.creatorVerified).then(function (r) {
      if (!r.ok || !r.data) return;
      state.load.level = r.data.level || "ok";
      state.load.tasks = r.data.tasks || null;
      state.load.eval = r.data.eval || null;
      state.load.browsersOpen = (r.data.browsers && r.data.browsers.open) || 0;
      state.load.detail = r.data.detail || null;
      state.load.updatedAt = r.data.updated_at || new Date().toISOString();
      state.fresh.loadAt = state.load.updatedAt;
      renderLoad();
      renderFresh();
    }).catch(function () { /* la sonde watchdog signale déjà les pannes */ });
  }
  function renderFresh() {
    if (!els.fresh) return;
    var parts = [];
    if (state.fresh.appsAt) parts.push("applis : " + (state.fresh.appsOk != null ? state.fresh.appsOk + "/7 en ligne" : "vérification échouée") + " à " + fmtTime(state.fresh.appsAt));
    else parts.push("applis : vérification en cours…");
    if (state.fresh.sitesAt && state.fresh.sites) parts.push("sites : " + state.fresh.sites.online + "/16 en ligne (" + state.fresh.sites.staging + " portails artistes en staging) à " + fmtTime(state.fresh.sitesAt));
    else parts.push("sites : vérification des 16 en cours…");
    if (state.fresh.loadAt) parts.push("charge : vérifiée à " + fmtTime(state.fresh.loadAt));
    else parts.push("charge : vérification en cours…");
    if (state.creatorVerified) parts.push(state.fresh.uploadsAt ? ("fichiers serveur : " + state.fresh.uploadsCount + " à " + fmtTime(state.fresh.uploadsAt)) : "fichiers serveur : non vérifiés");
    if (state.knowledge) parts.push("référentiel : " + (state.knowledge.generated_at || "?"));
    els.fresh.textContent = "Données à jour — " + parts.join(" · ") + ". Si une donnée ne peut pas être vérifiée, elle est marquée comme telle au lieu d'afficher une vieille valeur.";
  }
  function renderKnowledge() {
    if (!els.knowledge) return;
    if (!state.knowledge) { els.knowledge.textContent = "Référentiel : chargement…"; return; }
    var v = state.fresh.verify || { checked: 0, ok: 0, mismatches: [] };
    var s = state.fresh.sites;
    var txt = "Référentiel écosystème du " + (state.knowledge.generated_at || "?") + " — " + v.ok + "/" + v.checked + " applis conformes en direct";
    if (s) txt += " — " + s.online + "/16 sites en ligne (" + s.staging + " portails artistes en staging)";
    if (s && s.mismatches.length) txt += " — écarts sites : " + s.mismatches.join(" ; ");
    else if (v.mismatches.length) txt += " — écarts : " + v.mismatches.join(" ; ");
    else txt += " — aucun écart détecté";
    txt += " — mode auto-gestion maître : ACTIF.";
    els.knowledge.textContent = txt;
  }
  function loadKnowledge() {
    return fetch(KNOWLEDGE_URL).then(function (r) { return r.json(); }).then(function (k) {
      state.knowledge = k;
      state.knowledgeFacts = knowledgeFactsText(k);
      renderKnowledge();
      renderFresh();
    }).catch(function () {
      state.knowledge = null;
      if (els.knowledge) els.knowledge.textContent = "Référentiel : indisponible — les réponses ne s'appuient pas sur des faits vérifiés, OMEGA le dira.";
    });
  }
  function fetchFreshness() {
    var appsP = getJSON(APPS_URL).then(function (r) { return r; }).catch(function () { return { ok: false }; });
    var loadP = fetchLoad();
    var upP = state.creatorVerified
      ? getJSON(UPLOAD_LIST_URL, true).then(function (r) { return r; }).catch(function () { return { ok: false }; })
      : Promise.resolve(null);
    /* Vérification des 9 portails en direct (HEAD, même origine) — avec
       les 7 applis de /api/apps/status, cela fait les 16 sites vérifiés
       toutes les 60 s par le maître. Sans référentiel chargé, ce tour est
       sauté (le tour suivant le fera). */
    var sitesP = (!state.knowledge || !Array.isArray(state.knowledge.portals))
      ? Promise.resolve(null)
      : Promise.all(state.knowledge.portals.map(function (p) {
          /* Achalandage mesuré par OMEGA lui-même : latence HEAD de chaque
             portail, chronométrée ici (performance.now). */
          var t0 = (typeof performance !== "undefined" && performance.now) ? performance.now() : 0;
          return fetch(p.url, { method: "HEAD", cache: "no-store" })
            .then(function (r) { return { slug: p.slug, status: r.status, ms: t0 ? Math.round(performance.now() - t0) : null }; })
            .catch(function () { return { slug: p.slug, status: 0, ms: null }; });
        }));
    return Promise.all([appsP, loadP, upP, sitesP]).then(function (rs) {
      var appsR = rs[0];
      if (appsR && appsR.ok && appsR.data && Array.isArray(appsR.data.apps)) {
        state.fresh.apps = appsR.data.apps;
        state.fresh.appsAt = appsR.data.checked_at || new Date().toISOString();
        state.fresh.appsOk = appsR.data.online_count != null ? appsR.data.online_count : appsR.data.apps.filter(function (a) { return a.online; }).length;
        if (state.knowledge) state.fresh.verify = verifyAgainstKnowledge(appsR.data.apps, state.knowledge);
      } else if (appsR) {
        state.fresh.appsAt = new Date().toISOString();
        state.fresh.appsOk = null;
      }
      var portalsR = rs[3];
      if (portalsR && state.knowledge) {
        var siteStatuses = portalsR.map(function (p) { return { slug: p.slug, status: p.status }; });
        if (state.fresh.apps) state.fresh.apps.forEach(function (a) { siteStatuses.push({ slug: a.slug, status: a.online ? 200 : 0 }); });
        state.fresh.sites = verifySites15(siteStatuses, state.knowledge);
        state.fresh.sitesAt = new Date().toISOString();
        state.fresh.sitesOk = state.fresh.sites.online;
        /* Achalandage (Steve, 21:52 EST) : OMEGA mesure lui-même la latence
           des 9 portails (HEAD chronométré) + celle des 7 applis
           (response_ms de /api/apps/status) — c'est cette mesure qui FIXE
           la limite (trafficLimit). Visites et écoutes : non mesurables
           (beacon inactif, /api/listens 404) — affichées comme telles. */
        var msList = [];
        portalsR.forEach(function (p) { if (p.ms != null) msList.push(p.ms); });
        var portalsAvg = msList.length ? Math.round(msList.reduce(function (a, b) { return a + b; }, 0) / msList.length) : null;
        var appsMs = [];
        if (state.fresh.apps) state.fresh.apps.forEach(function (a) { if (a.response_ms != null) appsMs.push(a.response_ms); });
        var appsAvg = appsMs.length ? Math.round(appsMs.reduce(function (a, b) { return a + b; }, 0) / appsMs.length) : null;
        state.fresh.traffic = { avgLatencyMs: portalsAvg != null ? portalsAvg : appsAvg, appsAvgMs: appsAvg, sitesOnline: state.fresh.sites.online, measuredAt: new Date().toISOString(), visits: null, listens: null };
      }
      state.fresh.master = masterDecide({ sites: state.fresh.sites, level: state.load.level, browserDemand: loadBrowserTasks().length, traffic: state.fresh.traffic });
      /* Marge 10 % atteinte (sature) → RALENTISSEMENT OBLIGATOIRE : le
         maître ferme les navigateurs supplémentaires, met en file d'attente
         — jamais franchi. */
      if (slowdownRequired(state.load.level)) closeExtraBrowsers();
      var upR = rs[2];
      if (upR && upR.ok && upR.data && Array.isArray(upR.data.entries)) {
        state.fresh.uploadsAt = new Date().toISOString();
        state.fresh.uploadsCount = upR.data.entries.length;
      } else if (upR) {
        state.fresh.uploadsAt = null;
        state.fresh.uploadsCount = null;
      }
      renderFresh();
      renderKnowledge();
      renderLoad();
    });
  }
  function startLoadAndFreshness() {
    loadKnowledge();
    fetchFreshness();
    setInterval(function () { if (!document.hidden) fetchFreshness(); }, 60000);
  }
  /* Demandes navigateur Bunkers OS — FONCTIONNELLES (Steve, 21:49 EST) :
     la boîte ouvre VRAIMENT un onglet par slot (window.open, nom de
     fenêtre = slot, donc un onglet déjà ouvert est réutilisé, jamais
     dupliqué). 16 slots dédiés, un par site, indépendants et simultanés ;
     paliers 15 / 30 / 45 / 60 / 75 / 90 / 105 / 120 / 135 / 150 / 165 / 180 / 195 / 210 décidés par OMEGA selon la demande. Si le
     navigateur bloque l'ouverture (pop-up), c'est dit honnêtement. */
  var browserTabs = {}; // slotId -> handle window (session seulement, jamais persisté)
  function openBrowserTab(slot, url) {
    if (!slot || !url) return { opened: false, reason: "sans-cible" };
    var existing = browserTabs[slot.id];
    if (existing && !existing.closed) {
      try { existing.focus(); } catch (e) { /* focus indisponible : l'onglet existe déjà */ }
      return { opened: true, reused: true };
    }
    /* RÈGLE DURE (Steve, 21:51 EST) : le compteur bloque l'ouverture avant
       100 % — jamais au-delà du palier, jamais quand la charge est saturée.
       15 à 20 % de marge serveur restent toujours réservés aux requêtes
       des clients. */
    if (!canOpenBrowser(state.load.level, countOpenBrowserTabs(), currentBrowserTier())) {
      return { opened: false, reason: "charge-bloque" };
    }
    var w = null;
    /* Navigateurs Zeta (Steve, 2026-12-07 02:23) : on n'ouvre plus le site
       directement — on ouvre le navigateur Bunkers OS Zeta avec l'adresse
       pré-remplie dans le Bouclier (?lien=), pour que Steve se connecte
       lui-même dedans. */
    var target = url.indexOf("bunkers-os-zeta") !== -1 ? url : ZETA_URL + "/?lien=" + encodeURIComponent(url);
    try { w = window.open(target, "omega-" + slot.id, "noopener"); } catch (e) { w = null; }
    if (!w) return { opened: false, reason: "popup-bloque" };
    browserTabs[slot.id] = w;
    return { opened: true, reused: false };
  }
  /* Navigateurs Zeta (Steve, 2026-12-07 02:23) : n'importe quel site,
     pas seulement les 15 — le Bouclier analyse l'adresse, Steve se
     connecte lui-même dedans. */
  function zetaUrlFor(url) { return ZETA_URL + "/?lien=" + encodeURIComponent(url); }
  function normalizeSiteUrl(raw) {
    var u = String(raw || "").trim();
    if (!u) return "";
    if (/^https?:\/\//i.test(u)) return u;
    if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(u)) return "https://" + u;
    return "";
  }
  function extractSiteUrl(text) {
    var m = String(text || "").match(/https?:\/\/[^\s"'<>]+/i);
    if (m) return m[0].replace(/[.,;:!?]+$/, "");
    var d = String(text || "").match(/(?:www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/[^\s"'<>]*)?/i);
    if (d) return normalizeSiteUrl(d[0]);
    return "";
  }
  function openZeta(url, slotId) { return openBrowserTab({ id: slotId || "zeta-libre" }, url); }
  var ZETA_FALLBACK_SITES = [
    ["Relay", "https://thefamecorporation.github.io/relay", "relay"],
    ["MarketPulse", "https://thefamecorporation.github.io/marketpulse", "marketpulse"],
    ["Business Ultimum", "https://thefamecorporation.github.io/business-ultimum", "business-ultimum"],
    ["OMEGA AI", "https://thefamecorporation.github.io/omega-ai", "omega-ai"],
    ["Bunkers OS Zeta", "https://thefamecorporation.github.io/bunkers-os-zeta", "bunkers-os-zeta"],
    ["WB1", "https://thefamecorporation.github.io/wb1", "wb1"],
    ["Steve Fame", "https://r3rproduction.github.io/stevefame", "stevefame"],
    ["Fame Software", "https://thefamecorporation.github.io/famesoftware", "famesoftware"],
    ["The Fame Corporation", "https://thefamecorporation.github.io/thefamecorporation", "thefamecorporation"],
    ["R3R Production", "https://r3rproduction.github.io/r3rproduction", "r3rproduction"],
    ["Chikas", "https://r3rproduction.github.io/chikas", "chikas"],
    ["El-Padré de la Cornus", "https://r3rproduction.github.io/elpadredelacornus", "elpadredelacornus"],
    ["King Cognac Bear", "https://r3rproduction.github.io/kingcognacbear", "kingcognacbear"],
    ["Fame Style", "https://r3rproduction.github.io/famestyle", "famestyle"],
    ["F.T.N.", "https://r3rproduction.github.io/ftn", "ftn"]
  ];
  function renderZetaPanel() {
    var card = document.createElement("div");
    card.className = "bubble omega zeta-panel";
    var sites = [];
    if (state.knowledge) {
      var all = (state.knowledge.apps || []).concat(state.knowledge.portals || []);
      all.forEach(function (s) { if (s && s.url) sites.push([s.name || s.slug, s.url, s.slug || ""]); });
    }
    if (!sites.length) sites = ZETA_FALLBACK_SITES;
    var html = "<span class=\"who\">OMEGA</span><div class=\"body\">" +
      "<b>Navigateurs Zeta — Bunkers OS</b><br>" +
      "<span style=\"color:#d8d8d8\">Tape n'importe quelle adresse, ou choisis un site. Le Bouclier analyse l'adresse, puis tu ouvres le site et tu te connectes toi-même dedans.</span>" +
      "<div style=\"display:flex;gap:8px;margin-top:10px\">" +
      "<input class=\"zeta-addr\" type=\"text\" inputmode=\"url\" placeholder=\"adresse d'un site, ex. google.com\" style=\"flex:1;min-width:0;min-height:46px;padding:10px 12px;border:1px solid #fff;border-radius:10px;background:#000;color:#fff;font-family:Georgia,serif;font-size:16px\" aria-label=\"Adresse d'un site\">" +
      "<button class=\"zeta-open\" type=\"button\" style=\"min-height:46px;padding:10px 16px;border:1px solid #fff;border-radius:10px;background:#fff;color:#000;font-family:Georgia,serif;font-size:15px;font-weight:700;white-space:nowrap\">Ouvrir dans Zeta</button>" +
      "</div>" +
      "<div class=\"zeta-status\" style=\"margin-top:8px;font-size:.9rem;color:#d8d8d8\"></div>" +
      "<div style=\"display:flex;flex-wrap:wrap;gap:8px;margin-top:10px\">" +
      sites.map(function (s) { return "<button type=\"button\" class=\"zeta-site\" data-url=\"" + esc(s[1]) + "\" data-slug=\"" + esc(s[2] || "") + "\" style=\"min-height:44px;padding:8px 14px;border:1px solid #fff;border-radius:10px;background:#000;color:#fff;font-family:Georgia,serif;font-size:14px\">" + esc(s[0]) + "</button>"; }).join("") +
      "</div>" +
      "<div style=\"display:flex;gap:8px;margin-top:10px\">" +
      "<button type=\"button\" class=\"zeta-home\" style=\"flex:1;min-height:46px;padding:10px 14px;border:1px solid #fff;border-radius:10px;background:#000;color:#fff;font-family:Georgia,serif;font-size:15px\">Ouvrir Zeta (navigateur vide)</button>" +
      "<button type=\"button\" class=\"zeta-all\" style=\"flex:1;min-height:46px;padding:10px 14px;border:1px solid #fff;border-radius:10px;background:#fff;color:#000;font-family:Georgia,serif;font-size:15px;font-weight:700\">Ouvrir les 15</button>" +
      "</div></div>";
    card.innerHTML = html;
    els.log.appendChild(card);
    els.log.scrollTop = els.log.scrollHeight;
    var status = card.querySelector(".zeta-status");
    var setStatus = function (tx) { if (status) status.textContent = tx; };
    var addr = card.querySelector(".zeta-addr");
    var openAddr = function () {
      var u = extractSiteUrl(addr ? addr.value : "");
      if (!u) { setStatus("Tape une adresse, ex. google.com"); if (addr) addr.focus(); return; }
      var r = openZeta(u, "zeta-libre");
      setStatus(r.opened ? ("Ouvert dans Zeta : " + u + (r.reused ? " (onglet déjà ouvert)" : "")) : (r.reason === "charge-bloque" ? "Ouverture bloquée par le compteur de charge." : "Ton navigateur bloque les fenêtres pop-up — autorise-les pour ce site."));
      pushHist("omega", "Navigateur Zeta ouvert : " + u + ".");
    };
    var openBtn = card.querySelector(".zeta-open");
    if (openBtn) openBtn.addEventListener("click", openAddr);
    if (addr) addr.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); openAddr(); } });
    card.querySelectorAll(".zeta-site").forEach(function (b) {
      b.addEventListener("click", function () {
        var u = b.getAttribute("data-url") || "";
        var slug = b.getAttribute("data-slug") || "libre";
        var r = openZeta(u, "zeta-" + slug);
        setStatus(r.opened ? ("Ouvert dans Zeta : " + u) : (r.reason === "charge-bloque" ? "Ouverture bloquée par le compteur de charge." : "Ton navigateur bloque les fenêtres pop-up — autorise-les pour ce site."));
        pushHist("omega", "Navigateur Zeta ouvert : " + u + ".");
      });
    });
    var homeBtn = card.querySelector(".zeta-home");
    if (homeBtn) homeBtn.addEventListener("click", function () {
      var w = null;
      try { w = window.open(ZETA_URL, "omega-zeta", "noopener"); } catch (e) { w = null; }
      setStatus(w ? "Navigateur Zeta ouvert." : "Ton navigateur bloque les fenêtres pop-up — autorise-les pour ce site.");
    });
    var allBtn = card.querySelector(".zeta-all");
    if (allBtn) allBtn.addEventListener("click", function () {
      var res = openAllSiteBrowsers();
      setStatus("16 navigateurs Zeta : " + res.opened + " ouvert(s), " + res.reused + " réutilisé(s), " + res.blocked + " bloqué(s).");
      pushHist("omega", "Ouverture des 16 navigateurs Zeta : " + res.opened + " ouverts, " + res.reused + " réutilisés, " + res.blocked + " bloqués.");
    });
    return card;
  }
  function countOpenBrowserTabs() {
    var states = [];
    Object.keys(browserTabs).forEach(function (id) {
      var w = browserTabs[id];
      if (!w || w.closed) { delete browserTabs[id]; return; }
      states.push({ slot: id, closed: false });
    });
    return countOpenBrowsers(states);
  }
  function currentBrowserTier() {
    var tr = state.fresh.traffic || {};
    return trafficLimit({ demand: loadBrowserTasks().length, level: state.load.level, avgLatencyMs: tr.avgLatencyMs, sitesOnline: tr.sitesOnline }).tier;
  }
  /* Ralentissement obligatoire (marge 10 % atteinte) : ferme les onglets
     des slots supplémentaires (bunkers-os-17+) — les 16 dédiés, un par
     site, restent ouverts. Appelé par le cycle maître quand la charge
     est saturée. */
  function closeExtraBrowsers() {
    var closed = 0;
    Object.keys(browserTabs).forEach(function (id) {
      var n = parseInt(String(id).replace("bunkers-os-", ""), 10);
      if (!(n > 16)) return;
      var w = browserTabs[id];
      if (w && !w.closed) { try { w.close(); } catch (e) { /* fermeture impossible */ } closed++; }
      delete browserTabs[id];
    });
    if (closed) renderLoad();
    return closed;
  }
  function openAllSiteBrowsers() {
    var slots = state.knowledge ? browserSlots15(state.knowledge) : [];
    var out = { opened: 0, reused: 0, blocked: 0, blockedCharge: 0 };
    slots.forEach(function (s) {
      var r = openBrowserTab(s, s.url);
      if (r.opened && r.reused) out.reused++;
      else if (r.opened) out.opened++;
      else { out.blocked++; if (r.reason === "charge-bloque") out.blockedCharge++; }
    });
    renderLoad();
    return out;
  }
  function detectSiteSlug(text) {
    var n = normalizeText(text || "");
    if (!state.knowledge) return null;
    var all = (state.knowledge.apps || []).concat(state.knowledge.portals || []);
    var found = null;
    all.forEach(function (s) {
      if (found) return;
      var name = normalizeText(s.name || "");
      if ((s.slug && n.indexOf(s.slug) !== -1) || (name && n.indexOf(name) !== -1)) found = s.slug;
    });
    return found;
  }
  function loadBrowserTasks() { var b = loadJSON(BROWSERS_KEY, []); return Array.isArray(b) ? b : []; }
  function recordBrowserTask(text) {
    var list = loadBrowserTasks();
    var site = detectSiteSlug(text);
    var slots = state.knowledge ? browserSlots15(state.knowledge) : [];
    var tier = currentBrowserTier();
    var asg = site ? assignBrowserSlotScaled(slots, extraBrowserSlots(tier), list, site) : null;
    var task = { id: uid(), at: new Date().toISOString(), text: text, status: asg ? asg.status : "queued", browser: "bunkers-os", slot: asg ? asg.slot : null, site: site, by: state.creatorVerified ? "createur" : "visiteur" };
    list.push(task);
    saveJSON(BROWSERS_KEY, list);
    renderLoad();
    return task;
  }
  function lastBrowserTask() { var l = loadBrowserTasks(); return l.length ? l[l.length - 1] : null; }

  /* ------------------- téléversements (sans limite côté boîte) ------- */
  function loadUploads() { var u = loadJSON(UPLOADS_KEY, []); return Array.isArray(u) ? u : []; }
  function saveUploads(u) { saveJSON(UPLOADS_KEY, u); }
  function fileToBase64(blob) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(String(r.result).split(",")[1] || ""); };
      r.onerror = function () { reject(new Error("lecture impossible")); };
      r.readAsDataURL(blob);
    });
  }
  /* Compression avant envoi, toujours (8 déc. 2026, Steve — chantier B/3) :
     chaque fichier est analysé puis réduit (omega-compression.js v1.0.0,
     alias FameCompression : WebP q0.80 max 1600 px, Opus 96 kb/s, vidéo
     720p max 2,5 Mb/s, textes gzip/Ultra-Nano) AVANT d'entrer dans la
     file ; le gain avant/après s'affiche à chaque envoi. AUCUN refus
     pour la taille : sans compression possible, l'original part tel quel
     — la règle « sans limite de taille côté boîte » et le découpage en
     morceaux de 5 Mo avec reprise sont inchangés. Dossier entier
     (viaDir) : lot compressé puis regroupé en un seul ZIP (fame-zip.js
     v1.0.0, prepareZip). */
  function registerUpload(uploads, file, relPath, originalSize) {
    var plan = chunkPlan(file.size);
    var entry = {
      id: uid(), name: file.name, relPath: relPath || file.name,
      size: file.size, type: file.type || "application/octet-stream",
      originalSize: (originalSize && originalSize > file.size) ? originalSize : null,
      addedAt: new Date().toISOString(), status: "queued",
      chunksDone: 0, chunksTotal: plan.chunks, url: null, error: null
    };
    fileHandles[entry.id] = file;
    uploads.push(entry);
    return entry;
  }
  function queueFiles(list, viaDir) {
    var files = Array.prototype.slice.call(list || []);
    if (!files.length) return;
    var comp = (typeof window !== "undefined") ? window.FameCompression : null;
    /* Sans compresseur (script non chargé) : ancien chemin, inchangé. */
    if (!comp || !comp.compress) {
      var uploads = loadUploads();
      files.forEach(function (f) {
        registerUpload(uploads, f, (viaDir && f.webkitRelativePath) ? f.webkitRelativePath : f.name, 0);
      });
      saveUploads(uploads);
      renderFilesPanel();
      systemLine(files.length + " fichier(s) ajouté(s) à la file — aucune limite de taille côté boîte, découpage en morceaux de 5 Mo avec reprise.");
      processUploads();
      return;
    }
    /* Analyse affichée avant l'envoi (type, taille, dimensions, durée). */
    files.forEach(function (f) {
      if (comp.analyzeFile) {
        comp.analyzeFile(f, { preset: "creation" }).then(function (a) {
          if (a && comp.analysisLine) systemLine(comp.analysisLine(a));
        }).catch(function () {});
      }
    });
    var done = function (prepared, zipped) {
      var ups = loadUploads();
      var origTotal = 0, compTotal = 0;
      prepared.forEach(function (p) { origTotal += (p.originalSize || p.file.size); compTotal += p.file.size; });
      if (zipped) {
        registerUpload(ups, zipped.file, zipped.name, origTotal);
        compTotal = zipped.file.size;
      } else {
        prepared.forEach(function (p) { registerUpload(ups, p.file, p.relPath, p.originalSize); });
      }
      saveUploads(ups);
      renderFilesPanel();
      var gain = comp.gainLine ? comp.gainLine(origTotal, compTotal) : "";
      systemLine(prepared.length + " fichier(s) ajouté(s) à la file — compression avant envoi : " + gain +
        ". Aucune limite de taille côté boîte, découpage en morceaux de 5 Mo avec reprise.");
      processUploads();
    };
    if (viaDir && files.length > 1) {
      var zipper = (typeof window !== "undefined") ? window.FameZip : null;
      if (zipper && zipper.prepareZip) {
        zipper.prepareZip(files, { kind: "creation", zipName: "dossier-compresse.zip" }).then(function (z) {
          if (z && z.ok && z.zipBlob) {
            var zipFile = null;
            try { zipFile = new File([z.zipBlob], z.zipName || "dossier-compresse.zip", { type: "application/zip" }); }
            catch (e) { zipFile = z.zipBlob; }
            done([], { file: zipFile, name: z.zipName || "dossier-compresse.zip" });
            return;
          }
          toPrepared(files, comp, done);
        }).catch(function () { toPrepared(files, comp, done); });
        return;
      }
    }
    toPrepared(files, comp, done);
  }
  function toPrepared(files, comp, done) {
    var chain = Promise.resolve([]);
    files.forEach(function (f) {
      chain = chain.then(function (acc) {
        return comp.compress(f, "creation").catch(function () { return null; }).then(function (r) {
          if (!r || !r.blob) { acc.push({ file: f, relPath: f.webkitRelativePath || f.name, originalSize: f.size }); return acc; }
          var out = r.blob;
          try { out = new File([r.blob], r.name || f.name, { type: r.blob.type || f.type }); } catch (e) {}
          acc.push({ file: out, relPath: f.webkitRelativePath || f.name, originalSize: r.originalBytes || f.size });
          return acc;
        });
      });
    });
    chain.then(function (prepared) { done(prepared, null); });
  }
  function uploadEntry(entry) {
    var file = fileHandles[entry.id];
    if (!file) { entry.status = "interrupted"; entry.error = "Fichier non relu — rouvre le fichier pour reprendre l'envoi."; return Promise.resolve(entry); }
    if (!state.creatorVerified) {
      entry.status = "waiting-creator";
      entry.error = "Dépôt dans l'écosystème réservé au créateur (structure). Fichier conservé dans ta liste.";
      return Promise.resolve(entry);
    }
    entry.status = "uploading";
    var total = entry.chunksTotal || chunkPlan(file.size).chunks;
    var chain = Promise.resolve(true);
    for (var i = entry.chunksDone; i < total; i++) {
      (function (index) {
        chain = chain.then(function (ok) {
          if (ok !== true) return ok;
          // Auto-gestion de la charge : saturé = pause (reprise auto plus
          // tard, fichier conservé), tendu = 500 ms entre les morceaux.
          if (state.load.level === "sature") {
            entry.status = "queued";
            entry.error = "Charge saturée — envoi mis en pause, reprise automatique quand la charge redescend.";
            return false;
          }
          var pace = state.load.level === "tendu"
            ? new Promise(function (res) { setTimeout(function () { res(true); }, 500); })
            : Promise.resolve(true);
          return pace.then(function () {
            var slice = file.slice(index * CHUNK_SIZE, (index + 1) * CHUNK_SIZE);
            return fileToBase64(slice);
          }).then(function (b64) {
            return postJSON(UPLOAD_CHUNK_URL, { uploadId: entry.id, index: index, total: total, name: entry.name, size: entry.size, type: entry.type, data: b64 })
              .then(function (res) {
                if (res.status === 404) { entry.status = "waiting-server"; entry.error = "Envoi serveur non branché (route de dépôt par morceaux absente) — fichier conservé, réessai possible."; state.endpointOk = false; return false; }
                if (res.status === 401 || res.status === 403) { entry.status = "failed"; entry.error = "Non autorisé par le serveur (HTTP " + res.status + ")."; return false; }
                if (!res.ok) { entry.status = "failed"; entry.error = "Morceau " + (index + 1) + "/" + total + " refusé (HTTP " + res.status + ")."; return false; }
                entry.chunksDone = index + 1;
                saveUploads(loadUploads().map(function (u) { return u.id === entry.id ? entry : u; }));
                renderFilesPanel();
                return true;
              });
          }).catch(function () { entry.status = "failed"; entry.error = "Morceau " + (index + 1) + " : réseau coupé — reprise possible."; return false; });
        });
      })(i);
    }
    return chain.then(function (ok) {
      if (ok !== true) return entry;
      return postJSON(UPLOAD_COMPLETE_URL, { uploadId: entry.id, name: entry.name, size: entry.size, type: entry.type }).then(function (res) {
        if (res.ok && res.data && res.data.url) { entry.status = "done"; entry.url = res.data.url; entry.error = null; }
        else if (res.status === 404) { entry.status = "waiting-server"; entry.error = "Envoi serveur non branché (route de dépôt par morceaux absente) — fichier conservé, réessai possible."; }
        else { entry.status = "failed"; entry.error = "Assemblage refusé (HTTP " + res.status + ")."; }
        return entry;
      }).catch(function () { entry.status = "failed"; entry.error = "Assemblage impossible — réseau coupé."; return entry; });
    });
  }
  function processUploads() {
    if (state.busyUpload) return;
    var next = loadUploads().find(function (u) { return u.status === "queued" || u.status === "failed"; });
    if (!next) return;
    state.busyUpload = true;
    uploadEntry(next).then(function (entry) {
      saveUploads(loadUploads().map(function (u) { return u.id === entry.id ? entry : u; }));
      renderFilesPanel();
      state.busyUpload = false;
      processUploads();
    });
  }
  function renderFilesPanel() {
    if (!els.filesList) return;
    var uploads = loadUploads();
    var q = (els.filesSearch && els.filesSearch.value || "").toLowerCase();
    var shown = uploads.filter(function (u) { return !q || (u.name + " " + u.relPath).toLowerCase().indexOf(q) >= 0; }).slice().reverse();
    var totalBytes = uploads.reduce(function (a, u) { return a + (Number(u.size) || 0); }, 0);
    if (els.filesTotal) els.filesTotal.textContent = uploads.length + " fichier(s) — " + formatBytes(totalBytes) + " au total. Aucune limite de taille côté boîte.";
    if (!shown.length) { els.filesList.innerHTML = "<p class=\"hint\">Aucun fichier téléversé via cette boîte pour l'instant (cet appareil).</p>"; return; }
    els.filesList.innerHTML = "";
    shown.forEach(function (u) {
      var pct = u.chunksTotal ? Math.round(100 * (u.chunksDone || 0) / u.chunksTotal) : 0;
      var row = document.createElement("div");
      row.className = "omega-simple-file";
      row.innerHTML = "<div class=\"omega-simple-file-head\"><b>" + esc(u.name) + "</b><span>" + formatBytes(u.size) + (u.originalSize && u.originalSize > u.size ? " · réduit de " + formatBytes(u.originalSize) + " (-" + Math.round((1 - u.size / u.originalSize) * 100) + " %)" : "") + " · " + esc(u.addedAt.slice(0, 10)) + "</span></div>"
        + "<div class=\"omega-simple-file-path\">" + esc(u.relPath) + "</div>"
        + "<div class=\"omega-simple-progress\"><span style=\"width:" + pct + "%\"></span></div>"
        + "<div class=\"omega-simple-file-status\">" + esc(statusLabel(u)) + (u.error ? " — " + esc(u.error) : "") + (u.url ? " — <a href=\"" + esc(u.url) + "\" target=\"_blank\" rel=\"noopener\">Ouvrir</a>" : "") + "</div>"
        + "<div class=\"form-row omega-simple-file-actions\">"
        + "<button type=\"button\" class=\"btn small\" data-act=\"retry\">Réessayer</button>"
        + "<button type=\"button\" class=\"btn small\" data-act=\"copy\">Copier le nom</button>"
        + "<button type=\"button\" class=\"btn small\" data-act=\"remove\">Retirer de la liste</button></div>";
      row.querySelector("[data-act=retry]").addEventListener("click", function () {
        var us = loadUploads();
        var e = us.find(function (x) { return x.id === u.id; });
        if (e) { e.status = "queued"; e.chunksDone = 0; e.error = null; saveUploads(us); renderFilesPanel(); processUploads(); }
      });
      row.querySelector("[data-act=copy]").addEventListener("click", function () {
        if (navigator.clipboard) navigator.clipboard.writeText(u.name).catch(function () {});
        setMsg("Nom copié : " + u.name, "ok");
      });
      row.querySelector("[data-act=remove]").addEventListener("click", function () {
        saveUploads(loadUploads().filter(function (x) { return x.id !== u.id; }));
        delete fileHandles[u.id];
        renderFilesPanel();
      });
      els.filesList.appendChild(row);
    });
  }
  function statusLabel(u) {
    return { queued: "En file d'attente", uploading: "Envoi en cours", done: "Téléversé", failed: "Échoué", "waiting-server": "En attente — envoi serveur non branché", "waiting-creator": "En attente — dépôt réservé au créateur", interrupted: "Interrompu" }[u.status] || u.status;
  }
  function openFilesPanel(open) {
    state.filesOpen = !!open;
    if (els.filesPanel) els.filesPanel.hidden = !state.filesOpen;
    if (state.filesOpen) renderFilesPanel();
    if (els.filesBtn) els.filesBtn.setAttribute("aria-expanded", String(state.filesOpen));
  }

  /* ------------------- menu minimal ---------------------------------- */
  var MENU_APPS = [
    ["Relay", "https://thefamecorporation.github.io/relay"],
    ["MarketPulse", "https://thefamecorporation.github.io/marketpulse"],
    ["Business Ultimum", "https://thefamecorporation.github.io/business-ultimum"],
    ["Bunkers OS Zeta", "https://thefamecorporation.github.io/bunkers-os-zeta"],
    ["WB1", "https://thefamecorporation.github.io/wb1"]
  ];
  var MENU_PORTALS = [
    ["Fame Software", "https://thefamecorporation.github.io/famesoftware"],
    ["The Fame Corporation", "https://thefamecorporation.github.io/thefamecorporation"],
    ["R3R Production", "https://thefamecorporation.github.io/r3rproduction"],
    ["Steve Fame", "https://r3rproduction.github.io/stevefame"]
  ];
  function menuButton(label, onClick) {
    var b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.addEventListener("click", function () { closeNavPanel(); onClick(); });
    return b;
  }
  function menuLink(label, href) {
    var a = document.createElement("a");
    a.textContent = label;
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener";
    a.addEventListener("click", function () { closeNavPanel(); });
    return a;
  }
  function menuGroup(label) {
    var g = document.createElement("div");
    g.className = "fame-nav-group";
    g.textContent = label;
    return g;
  }
  function closeNavPanel() {
    var p = $("fame-nav-panel"), o = $("fame-nav-overlay"), b = $("fame-nav-btn");
    if (p) p.classList.remove("open");
    if (o) o.classList.remove("open");
    if (b) b.setAttribute("aria-expanded", "false");
  }
  function buildMinimalMenu() {
    var list = $("fame-nav-list");
    if (!list) return;
    while (list.firstChild) list.removeChild(list.firstChild);
    list.appendChild(menuButton("Chat OMEGA", function () {
      var s = $("sec-chat-simple");
      if (s) s.scrollIntoView({ behavior: "smooth", block: "start" });
      if (els.input) els.input.focus();
    }));
    list.appendChild(menuButton(state.creatorVerified ? "Mon compte — créateur" : "Se connecter comme créateur", function () {
      var pin = pinApi();
      if (pin && pin.openLoginBox) pin.openLoginBox();
      else if (pin && pin.openPinBox) pin.openPinBox();
    }));
    list.appendChild(menuButton("Publier", function () {
      if (els.input) { els.input.value = "Publie : "; els.input.focus(); }
      var s = $("sec-chat-simple");
      if (s) s.scrollIntoView({ behavior: "smooth", block: "start" });
    }));
    list.appendChild(menuGroup("Les 6 applis"));
    MENU_APPS.forEach(function (a) { list.appendChild(menuLink(a[0], a[1])); });
    list.appendChild(menuGroup("Portails"));
    MENU_PORTALS.forEach(function (a) { list.appendChild(menuLink(a[0], a[1])); });
  }

  /* ------------------- init ------------------------------------------ */
  function init() {
    els = {
      section: $("sec-chat-simple"), status: $("omegaSimpleStatus"),
      creatorBar: $("omegaSimpleCreatorBar"), loginBtn: $("omegaSimpleLoginBtn"),
      filesBtn: $("omegaSimpleFilesBtn"), log: $("omegaSimpleLog"),
      filesPanel: $("omegaSimpleFiles"), filesList: $("omegaSimpleFilesList"),
      filesSearch: $("omegaSimpleFilesSearch"), filesTotal: $("omegaSimpleFilesTotal"),
      form: $("omegaSimpleForm"), input: $("omegaSimpleInput"),
      attachBtn: $("omegaSimpleAttachBtn"), dirBtn: $("omegaSimpleDirBtn"),
      fileInput: $("omegaSimpleFileInput"), dirInput: $("omegaSimpleDirInput"),
      send: $("omegaSimpleSend"), msg: $("omegaSimpleMsg"),
      copyLast: $("omegaSimpleCopyLast"), recordBtn: $("omegaSimpleRecordBtn"),
      historyBtn: $("omegaSimpleHistoryBtn"), shareBtn: $("omegaSimpleShareBtn"),
      bug: $("omegaSimpleBug"), bugLog: $("omegaSimpleBugLog"),
      copyBug: $("omegaSimpleCopyBug"), exportBtn: $("omegaSimpleFilesExport"),
      loadBar: $("omegaSimpleLoad"), loadDetail: $("omegaSimpleLoadDetail"),
      fresh: $("omegaSimpleFresh"), knowledge: $("omegaSimpleKnowledge"),
      dispatchOut: $("omegaSimpleDispatchOut"), dispatchRefresh: $("omegaSimpleDispatchRefresh")
    };
    if (!els.section || !els.log || !els.form) return;
    if (!fullMode) {
      document.body.classList.add("omega-simple-only");
      buildMinimalMenu();
      setTimeout(buildMinimalMenu, 300);
      setTimeout(buildMinimalMenu, 1500);
    }
    renderHistory();
    /* Bienvenue (Steve, 2026-12-06 23:07) : le site n'affiche plus que
       la boîte — on indique /aide quand l'historique est vide. */
    if (!loadHist().length) bubble("omega", "Bienvenue sur OMEGA AI — une seule boîte de chat. Tape /aide pour voir toutes les commandes.");
    renderBugLog();
    renderFilesPanel();
    renderLoad();
    /* Vérification de l'appareil (Steve, 00:09 EST) : identifiant local
       persistant ; l'appareil devient reconnu après une vérification
       complète (connexion + double PIN) — jamais de déconnexion
       surprise tant que la page reste ouverte. */
    try { state.deviceId = deviceIdFor(deviceStorage()); } catch (e) { state.deviceId = ""; }
    document.addEventListener("fame-pin:verified", markCurrentDeviceTrusted);
    document.addEventListener("fame-pin:pins-set", markCurrentDeviceTrusted);
    /* Panneau Répartiteur & SAO (Steve, 00:13 EST) : visible dans la
       boîte, actualisé toutes les 60 s. */
    startDispatchPanel();
    setInterval(renderDispatchPanel, 60000);
    if (els.dispatchRefresh) els.dispatchRefresh.addEventListener("click", renderDispatchPanel);
    checkGate();
    startWatchdog();
    startLoadAndFreshness();
    setInterval(checkGate, 60000 /* 2026-12-05 : 30 s -> 60 s, charge /api/pin/status divisee par 2 (cache role deja lu d'abord) */);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) checkGate(); });
    if (els.loginBtn) els.loginBtn.addEventListener("click", function () {
      var pin = pinApi();
      if (!pin) { setMsg("Système de connexion indisponible pour l'instant.", "err"); return; }
      if (state.creatorVerified && pin.logout) {
        // Révocation complète : la session est supprimée côté serveur
        // (POST /api/accounts/logout) ET les jetons locaux sont effacés.
        var done = function () { pin.logout(); state.creatorVerified = false; state.autoConnected = false; checkGate(); };
        postJSON(LOGOUT_URL, {}).then(done, done);
        return;
      }
      if (pin.isLoggedIn() && !pin.isElevated()) {
        showAuthCard("verifypins");
      } else if (!pin.isLoggedIn()) {
        showAuthCard("login");
      } else {
        setMsg("Déjà connecté comme créateur, session élevée.", "ok");
      }
      setTimeout(checkGate, 1000);
    });
    if (els.filesBtn) els.filesBtn.addEventListener("click", function () { openFilesPanel(!state.filesOpen); });
    if (els.filesSearch) els.filesSearch.addEventListener("input", renderFilesPanel);
    if (els.exportBtn) els.exportBtn.addEventListener("click", function () {
      var blob = new Blob([JSON.stringify(loadUploads(), null, 2)], { type: "application/json" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "omega-fichiers-televerses.json";
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
    });
    if (els.copyBug) els.copyBug.addEventListener("click", function () {
      var txt = JSON.stringify(loadJSON(BUGS_KEY, []), null, 2);
      if (navigator.clipboard) navigator.clipboard.writeText(txt).then(function () { setMsg("Rapport de bug copié.", "ok"); }).catch(function () { setMsg("Copie impossible — sélectionne le journal ci-dessus.", "err"); });
    });
    if (els.attachBtn && els.fileInput) els.attachBtn.addEventListener("click", function () { els.fileInput.click(); });
    if (els.dirBtn && els.dirInput) els.dirBtn.addEventListener("click", function () { els.dirInput.click(); });
    if (els.copyLast) els.copyLast.addEventListener("click", copyLastReply);
    if (els.recordBtn) els.recordBtn.addEventListener("click", toggleRecord);
    if (els.historyBtn) els.historyBtn.addEventListener("click", showHistory);
    if (els.shareBtn) els.shareBtn.addEventListener("click", shareConversation);
    if (els.fileInput) els.fileInput.addEventListener("change", function () { if (els.fileInput.files.length) queueFiles(els.fileInput.files, false); els.fileInput.value = ""; });
    if (els.dirInput) els.dirInput.addEventListener("change", function () { if (els.dirInput.files.length) queueFiles(els.dirInput.files, true); els.dirInput.value = ""; });
    els.form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var text = (els.input.value || "").trim();
      if (!text) { setMsg("Écris ta demande, ou joins un fichier.", "err"); return; }
      if (!state.creatorVerified) checkGate();
      els.input.value = "";
      setMsg("", "");
      sendToOmega(text);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
