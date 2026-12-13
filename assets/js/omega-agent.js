/* ==========================================================================
   OMEGA AI — Agent autonome v1.0.0 (9 déc. 2026, Steve)
   Pont entre la boîte de chat v2 / l'autonomie v3 et les routes serveur
   RÉELLES. Aucune simulation : chaque appel part vers fame-server, chaque
   indisponibilité est affichée telle quelle (404 / 401 / 503 + route).

   Ce que ce module fait (navigateur) :
   - ask() : conversation FR/EN. Essaie d'abord POST /api/omega/generate
     {kind:"text"} (live v1.3.64) ; en 404 il bascule sur POST
     /api/omega/ask (live, Workers AI llama) et le dit.
     Aucune réponse inventée : en échec, l'erreur serveur est affichée.
   - createSong() : paroles + structure via ask() (texte réel). JAMAIS de
     chant IA : OMEGA AI ne chante pas, aucune synthèse de chant. La voix
     chantée ne vient que d'un enregistrement du client.
   - createImage() : POST /api/omega/generate {kind:"image"} si dispo,
     sinon POST /api/omega/image/generate (live, flux-1-schnell, JPEG brut).
     Corrige un vrai trou du chat v2 : IMG_URL y était défini mais jamais
     appelé — « Crée une image » passait par ask() (texte seulement).
   - createVoice() : voix PARLÉE seulement (MP3, Deepgram Aura). Refuse
     toute demande de chant ou d'imitation de voix sans permission
     explicite de l'artiste.
   - createVideo() / requestMastering() : REFUS HONNÊTE. Vidéo = 503
     video_not_configured, mastering = 503 mastering_not_configured, tant
     que le moteur n'est pas branché (décision D12, clé Steve requise —
     non tranchée ici). Aucun faux fichier n'est jamais produit.
   - Tâches multi-étapes : enregistrées dans OmegaTaskQueue v3
     (localStorage + IndexedDB, 3 essais, escalade) avec des gestionnaires
     qui appellent les vraies routes. La file serveur /api/omega/tasks est
     admin seul (401 sans jeton admin) : la synchronisation serveur est
     donc signalée indisponible, jamais simulée.
   - Mémoire : OmegaMemory v3, persistance LOCALE étiquetée comme telle.
     La mémoire serveur POST/GET /api/omega/memory est admin seul : non
     synchronisée, signalé.
   - Approbations : toute action sensible (paiement, suppression, envoi,
     publication / poussée GitHub, dépense) crée une carte d'approbation
     et NE S'EXÉCUTE JAMAIS sans le clic explicite de Steve. Aucune
     action sensible auto-exécutée, jamais.
   - Planifié : le client seul ne peut pas faire tourner de crons
     navigateur fermé. Le panneau l'explique et lit la dernière analyse
     serveur (GET /api/omega/analysis/latest, owner/admin) quand elle
     existe ; cron minuit « 0 5 * * * » commenté en P0 (feu vert Steve).
   - Gouvernance : journal local de chaque action (route, statut, qui a
     approuvé) + lecture du journal public d'évolution serveur
     (GET /api/omega/evolution/log). Mots de passe et PIN jamais en clair,
     jamais dans le journal, jamais dans les tâches.

   Routes connues (état vérifié par appels HTTP réels 2026-12-09 00:13 EST,
   live v1.3.52 — la fusion P0 a été déployée pendant ce travail : le live
   est passé de v1.3.50 à v1.3.52, toutes les routes P0 sont en ligne).
     LIVE v1.3.52 : /api/health, /api/omega/capabilities, /api/omega/ask,
       /api/omega/generate (texte/image/voix ; vidéo 503),
       /api/omega/image/generate, /api/omega/voice/synthesize,
       /api/omega/evaluate, /api/omega/load, /api/omega/master (analyse
       MP3 réelle + 503 mastering_not_configured),
       /api/omega/drive/config (configured:true, compte de service),
       /api/omega/drive/status|list (401 sans session),
       /api/omega/tasks + /api/omega/memory (401 sans jeton admin),
       /api/omega/analysis/latest|run (401 sans session owner/admin),
       /api/accounts/role|refresh (401 sans session),
       /api/visitors, /api/listens/total (stevefame — total de référence : 2 141 191 ; la route répondait 194 250, compteur partiel, à la vérification),
       /api/privacy/status, /api/omega/evolution/state|log.
     MANQUANTES (aucune route, ni live ni P0) : recherche web,
       courriel, calendrier, navigateur piloté, /api/stats,
       /api/omega/jobs/:id (file asynchrone), /api/omega/credits.
   ========================================================================== */
(function (global) {
  "use strict";

  var VERSION = "1.0.0";
  var DATE = "2026-12-09";
  var SERVER = "https://fame-server.thastevefame.workers.dev";
  var LIVE_VERSION = "1.3.64";
  var P0_VERSION = "1.3.64";

  /* --- Table des routes : ce qui est branché, sur quoi, ou manquant. --- */
  var ROUTES = {
    ask:        { method: "POST", path: "/api/omega/ask",             state: "live",    note: "Texte (Workers AI llama-3.3-70b), live v1.3.64." },
    generate:   { method: "POST", path: "/api/omega/generate",        state: "live",      note: "Génération unifiée (texte/image/voix ; vidéo 503). Live v1.3.64 (vérifié)." },
    image:      { method: "POST", path: "/api/omega/image/generate",  state: "live",    note: "Image JPEG brute (flux-1-schnell), live v1.3.64." },
    voice:      { method: "POST", path: "/api/omega/voice/synthesize",state: "live",    note: "Voix parlée MP3 (Deepgram Aura), live v1.3.64. Parole seulement, pas de chant." },
    evaluate:   { method: "POST", path: "/api/omega/evaluate",        state: "live",    note: "Évaluation texte, live v1.3.64." },
    master:     { method: "POST", path: "/api/omega/master",          state: "live",      note: "Analyse MP3 réelle + 503 mastering_not_configured. Live v1.3.64 (vérifié, FormData file)." },
    capabilities:{ method: "GET", path: "/api/omega/capabilities",    state: "live",    note: "État vivant des capacités, live v1.3.64." },
    health:     { method: "GET",  path: "/api/health",                state: "live",    note: "Santé serveur, live v1.3.64." },
    load:       { method: "GET",  path: "/api/omega/load",            state: "live",    note: "Charge + file serveur, live v1.3.64." },
    driveConfig:{ method: "GET",  path: "/api/omega/drive/config",    state: "live",      note: "Config Drive (compte de service, configured:true). Live v1.3.64 (vérifié)." },
    driveStatus:{ method: "GET",  path: "/api/omega/drive/status",    state: "live",    note: "Drive configuré + quota. 401 sans session (live)." },
    driveList:  { method: "GET",  path: "/api/omega/drive/list",      state: "live",    note: "Liste Drive serveur. 401 sans session (live)." },
    tasks:      { method: "GET",  path: "/api/omega/tasks",           state: "live",    note: "File serveur. Admin seul : 401 sans jeton admin (live)." },
    memory:     { method: "GET",  path: "/api/omega/memory",          state: "live",    note: "Mémoire serveur. Admin seul : 401 sans jeton admin (live)." },
    analysisLatest:{ method: "GET", path: "/api/omega/analysis/latest", state: "live",   note: "Dernière analyse de minuit. Live v1.3.64, 401 sans session owner/admin (vérifié)." },
    analysisRun:{ method: "POST", path: "/api/omega/analysis/run",    state: "live",     note: "Déclenche l'analyse (admin seul). Live v1.3.64 (vérifié)." },
    accountsRole:{ method: "GET", path: "/api/accounts/role",         state: "live",      note: "Rôle owner. Live v1.3.64, 401 sans session (vérifié)." },
    accountsRefresh:{ method: "POST", path: "/api/accounts/refresh",  state: "live",     note: "Refresh session. Live v1.3.64, 401 sans session (vérifié)." },
    visitors:   { method: "GET",  path: "/api/visitors",              state: "live",      note: "Compteurs visiteurs. Live v1.3.64 (vérifié : omega-ai 0 sur 30 j)." },
    listens:    { method: "GET",  path: "/api/listens/total",         state: "live",      note: "Total écoutes stevefame. Live v1.3.64 (total de référence : 2 141 191 écoutes ; /api/listens/total répondait 194 250 à la vérification, compteur partiel)." },
    privacy:    { method: "GET",  path: "/api/privacy/status",        state: "live",      note: "État vie privée. Live v1.3.64 (vérifié)." },
    evolutionLog:{ method: "GET", path: "/api/omega/evolution/log",   state: "live",    note: "Journal public d'évolution (lecture seule), live." },
    githubRead: { method: "GET",  path: "/api/omega/github/read",     state: "live",    note: "Lecture GitHub seule, admin/créateur seul." },
    uploads:    { method: "GET",  path: "/api/omega/uploads",         state: "live",    note: "Fichiers déposés (R2), créateur seul." }
  };

  /* Outils demandés par Steve : branché sur quelle route, ou manquant. */
  var TOOLS = [
    { tool: "Conversation (FR/EN)", route: "ask",        status: "branché", detail: "POST /api/omega/ask, live. Bascule vers /api/omega/generate (texte) dès son déploiement." },
    { tool: "Recherche (texte / connaissances)", route: "ask", status: "branché (partiel)", detail: "Recherche par le modèle texte uniquement. Pas de recherche web : aucune route /api/omega/search — MANQUANTE." },
    { tool: "Navigateur (Bunkers / Zeta)", route: null,  status: "local seulement", detail: "Ouverture d'onglets par la boîte v2 (window.open). Aucune route serveur : OMEGA ne pilote pas de navigateur côté serveur — MANQUANT." },
    { tool: "Fichiers (dépôt / lecture)", route: "uploads", status: "branché", detail: "POST /api/omega/uploads/chunk + /complete (R2, live, créateur seul) ; lecture /api/omega/uploads." },
    { tool: "Drive", route: "driveConfig", status: "branché (config live)", detail: "GET /api/omega/drive/config 200 live v1.3.64 (configured:true, compte de service). Liste/recherche/fichier : session requise (401 sans session)." },
    { tool: "Code (lecture)", route: "githubRead", status: "branché (lecture)", detail: "GET /api/omega/github/read, admin/créateur seul. Aucune écriture directe : evolution/propose → tests → evolution/apply, feu vert Steve." },
    { tool: "GitHub (poussées)", route: null, status: "approbation requise", detail: "Aucune poussée sans carte d'approbation de Steve. Pas de route d'écriture directe." },
    { tool: "Courriel", route: null, status: "manquant", detail: "Aucune route serveur d'envoi/lecture de courriel (ni live ni P0). Route à créer : /api/omega/mail/*." },
    { tool: "Calendrier", route: null, status: "manquant", detail: "Aucune route serveur de calendrier (ni live ni P0). Route à créer : /api/omega/calendar/*." },
    { tool: "Création chansons (paroles)", route: "generate", status: "branché", detail: "Paroles + structure via /api/omega/generate {kind:text} (live v1.3.64) ou ask. Chant IA : interdit, jamais." },
    { tool: "Création images", route: "image", status: "branché", detail: "POST /api/omega/generate {kind:image} (live v1.3.64, JPEG brut vérifié) ou /api/omega/image/generate direct." },
    { tool: "Création vidéos", route: "generate", status: "non disponible", detail: "503 video_not_configured (P0). Décision D12 bloquante (moteur vidéo + clé Steve) — non tranchée." },
    { tool: "Mastering audio", route: "master", status: "non disponible", detail: "503 mastering_not_configured (P0) après analyse MP3 réelle. Décision D12 bloquante — non tranchée." },
    { tool: "Tâches planifiées (crons)", route: "analysisLatest", status: "serveur seulement", detail: "Cron */15 actif ; analyse minuit « 0 5 * * * » commentée en P0 (feu vert Steve). Navigateur fermé = aucun cron client possible." },
    { tool: "Mémoire persistante", route: "memory", status: "locale seulement", detail: "OmegaMemory v3 en localStorage. Mémoire serveur admin seul (401) : non synchronisée, signalé." }
  ];

  var SENSITIVE_KINDS = ["paiement", "suppression", "envoi", "publication", "poussee-github", "depense"];
  var SINGING_WORDS = ["chante", "chanté", "chanter", "chantée", "chanson chantée", "voix chantée", "imite la voix", "imiter la voix", "imitation de voix", "sing", "sings", "singing"];
  var APPROVALS_KEY = "omega-agent-approvals-v1";
  var GOVERNANCE_KEY = "omega-agent-governance-v1";
  var TASKS_KEY = "omega-agent-tasks-v1";

  /* ---------------- Fonctions pures (testables en Node) ---------------- */
  function isSensitiveKind(kind) {
    return SENSITIVE_KINDS.indexOf(String(kind || "").toLowerCase()) !== -1;
  }
  function wantsSinging(text) {
    var n = String(text || "").toLowerCase();
    for (var i = 0; i < SINGING_WORDS.length; i++) {
      if (n.indexOf(SINGING_WORDS[i]) !== -1) return SINGING_WORDS[i];
    }
    return null;
  }
  function creationKind(text) {
    var n = String(text || "").toLowerCase();
    if (/(vidéo|video|mp4|clip)/.test(n)) return "video";
    if (/(mastering|masteris|masterise)/.test(n)) return "mastering";
    if (/(chanson|paroles|refrain|couplet|lyrics|song)/.test(n)) return "chanson";
    if (/(image|photo|dessine|affiche|illustration|picture)/.test(n)) return "image";
    if (/(voix|parlée|parle|lis |lire à voix|speech|voice)/.test(n)) return "voix";
    return null;
  }
  function buildLyricsPrompt(theme, lang) {
    var t = String(theme || "").trim() || "thème libre";
    if (lang === "en") {
      return "Write French rap song lyrics (Steve Fame style, Trois-Rivières) about: " + t +
        ". Structure: [Intro] 4 lines, [Couplet 1] 8 lines, [Refrain] 4 lines, [Couplet 2] 8 lines, [Refrain] 4 lines, [Outro] 2 lines. Lyrics only, no singing, no audio.";
    }
    return "Écris des paroles de rap français (style Steve Fame, Trois-Rivières) sur : " + t +
      ". Structure : [Intro] 4 lignes, [Couplet 1] 8 lignes, [Refrain] 4 lignes, [Couplet 2] 8 lignes, [Refrain] 4 lignes, [Outro] 2 lignes. Paroles seulement, aucun chant, aucun audio.";
  }
  function systemPrompt(lang) {
    if (lang === "en") return "You are OMEGA AI, assistant of MAÎTRE FAME. Answer in English, direct and useful, 2-3 sentences. Real only: never claim something is done if it is not. Never sing, never imitate any voice.";
    return "Tu es OMEGA AI, l'assistant de MAÎTRE FAME. Réponds en français, en 2 à 3 phrases maximum, direct et utile. Tu t'adresses à lui uniquement en l'appelant « MAÎTRE FAME » — jamais « Steve », jamais un autre nom. Réel seulement : ne dis jamais qu'une chose est faite si elle ne l'est pas, ne chante pas, n'imite aucune voix.";
  }
  function routeLabel(key) {
    var r = ROUTES[key];
    if (!r) return key + " : route inconnue.";
    return r.method + " " + r.path + " — " + r.state + " — " + r.note;
  }
  function videoUnavailableMessage(lang) {
    if (lang === "en") return "Video generation is not available: the server answers 503 video_not_configured — no video engine is connected (decision D12, Steve's key required, not decided). No fake video file is produced.";
    return "Génération vidéo non disponible : le serveur répond 503 video_not_configured — aucun moteur vidéo n'est branché (décision D12, clé Steve requise, non tranchée). Aucune fausse vidéo n'est produite.";
  }
  function masteringUnavailableMessage(lang) {
    if (lang === "en") return "Mastering is not available: the server analyses the MP3 for real, then answers 503 mastering_not_configured — no mastering engine is connected (decision D12, not decided). No fake mastered MP3 is produced.";
    return "Mastering non disponible : le serveur analyse le MP3 réellement, puis répond 503 mastering_not_configured — aucun moteur de mastering n'est branché (décision D12, non tranchée). Aucun faux MP3 masterisé n'est produit.";
  }
  function singingRefusalMessage(lang, word) {
    if (lang === "en") return "Refused: OMEGA AI cannot sing and never synthesises singing (" + word + "). Only your recorded voice can be mixed, mastered or exported. I can write the lyrics.";
    return "Refusé : OMEGA AI ne peut pas chanter, aucune synthèse de chant (« " + word + " »). Seule ta voix enregistrée peut être mixée, masterisée ou exportée. Je peux écrire les paroles.";
  }

  /* ---------------- Stockage local (jamais de secret) ---------------- */
  function storeGet(key, fallback) {
    try {
      var v = JSON.parse(localStorage.getItem(key) || "null");
      return v == null ? fallback : v;
    } catch (e) { return fallback; }
  }
  function storeSet(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (e) { return false; }
  }
  function governanceLog(action, detail) {
    if (typeof localStorage === "undefined") return null;
    var log = storeGet(GOVERNANCE_KEY, []);
    var entry = { at: new Date().toISOString(), action: action, detail: String(detail || "") };
    log.push(entry);
    storeSet(GOVERNANCE_KEY, log);
    return entry;
  }

  /* ---------------- Appels serveur (fetch injectable, tests) ---------- */
  function defaultFetch() {
    if (typeof fetch !== "undefined") return fetch;
    if (typeof window !== "undefined" && window.fetch) return window.fetch;
    return null;
  }
  function sessionHeaders() {
    var h = { "Content-Type": "application/json" };
    try {
      if (typeof window !== "undefined" && window.FamePin && window.FamePin.getSessionHeaders) {
        var extra = window.FamePin.getSessionHeaders() || {};
        for (var k in extra) h[k] = extra[k];
      }
    } catch (e) {}
    return h;
  }
  function postJSON(fetchFn, path, body) {
    return fetchFn(SERVER + path, { method: "POST", headers: sessionHeaders(), body: JSON.stringify(body) })
      .then(function (res) {
        var ct = "";
        try { ct = res.headers.get("content-type") || ""; } catch (e) {}
        if (ct.indexOf("application/json") !== -1 || ct.indexOf("text/json") !== -1) {
          return res.json().then(function (d) { return { ok: res.ok, status: res.status, data: d }; });
        }
        return res.text().then(function (t) { return { ok: res.ok, status: res.status, data: { raw: t } }; });
      });
  }
  function getJSON(fetchFn, path) {
    return fetchFn(SERVER + path, { method: "GET", headers: sessionHeaders() })
      .then(function (res) {
        return res.json().then(function (d) { return { ok: res.ok, status: res.status, data: d }; })
          .catch(function () { return { ok: res.ok, status: res.status, data: null }; });
      });
  }
  /* Demande de génération unifiée : essaie /generate, bascule sur la
     route directe live en 404 (jamais de réponse inventée). */
  function generateVia(fetchFn, kind, body, directPath) {
    return postJSON(fetchFn, "/api/omega/generate", { kind: kind, prompt: body.prompt, text: body.text, voice: body.voice })
      .then(function (r) {
        if (r.status === 404) {
          return { ok: false, status: 404, error: "generate-404-live", fallback: directPath,
            message: "POST /api/omega/generate répond 404 en live v" + LIVE_VERSION + " (présente en staging P0 v" + P0_VERSION + "). Bascule vers la route directe " + directPath + "." };
        }
        return r;
      });
  }
  function askServer(fetchFn, messages, promptText) {
    return postJSON(fetchFn, "/api/omega/ask", { messages: messages })
      .then(function (res) {
        if (res.ok && res.data) {
          var ans = res.data.answer || res.data.response || res.data.text || "";
          if (typeof ans === "string" && ans.trim()) return { ok: true, answer: ans, via: "ask" };
        }
        if (res.status === 400) {
          return postJSON(fetchFn, "/api/omega/ask", { prompt: promptText }).then(function (r2) {
            if (r2.ok && r2.data) {
              var a2 = r2.data.answer || r2.data.response || r2.data.text || "";
              if (typeof a2 === "string" && a2.trim()) return { ok: true, answer: a2, via: "ask" };
            }
            return { ok: false, status: r2.status, error: (r2.data && (r2.data.error || r2.data.message)) || "ask-erreur" };
          });
        }
        return { ok: false, status: res.status, error: (res.data && (res.data.error || res.data.message)) || "ask-erreur" };
      });
  }
  /* ask() public : /generate (texte) d'abord, /ask en repli 404. */
  function ask(fetchFn, text, lang) {
    var l = lang === "en" ? "en" : "fr";
    var messages = [
      { role: "system", content: systemPrompt(l) },
      { role: "user", content: String(text || "") }
    ];
    return generateVia(fetchFn, "text", { prompt: String(text || "") }, "/api/omega/ask")
      .then(function (r) {
        if (r.ok && r.data) {
          var ans = r.data.answer || r.data.response || r.data.text || "";
          if (typeof ans === "string" && ans.trim()) return { ok: true, answer: ans, via: "generate" };
        }
        if (r.status === 404) return askServer(fetchFn, messages, String(text || ""));
        return { ok: false, status: r.status, error: (r.data && (r.data.error || r.data.message)) || "generate-erreur" };
      });
  }

  /* ---------------- Agent navigateur ---------------- */
  var agent = null;
  if (typeof window !== "undefined") {
    var state = {
      lang: "fr", generateAvailable: null, probe: {}, tasks: [], approvals: [],
      memoryNote: "", serverTasks: null, analysis: null, evolutionLogCount: null
    };
    try { state.lang = localStorage.getItem("omega-lang") || "fr"; } catch (e) {}
    try { state.tasks = storeGet(TASKS_KEY, []); } catch (e) {}
    try { state.approvals = storeGet(APPROVALS_KEY, []); } catch (e) {}

    function lang() { return state.lang === "en" ? "en" : "fr"; }
    function t(fr, en) { return lang() === "en" ? en : fr; }
    function el(id) { return document.getElementById(id); }
    function esc(s) {
      return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    }
    function saveTasks() { storeSet(TASKS_KEY, state.tasks); }
    function saveApprovals() { storeSet(APPROVALS_KEY, state.approvals); }

    function probe() {
      var f = defaultFetch();
      if (!f) return Promise.resolve(state.probe);
      var jobs = [
        getJSON(f, "/api/health").then(function (r) { state.probe.health = r.status === 200 ? "en ligne v" + (r.data && r.data.version) : "HTTP " + r.status; }).catch(function () { state.probe.health = "injoignable"; }),
        getJSON(f, "/api/omega/capabilities").then(function (r) { state.probe.capabilities = r.status === 200 ? "en ligne" : "HTTP " + r.status; }).catch(function () { state.probe.capabilities = "injoignable"; }),
        getJSON(f, "/api/omega/load").then(function (r) { state.probe.load = r.status === 200 ? ("niveau " + ((r.data && r.data.level) || "?")) : "HTTP " + r.status; }).catch(function () { state.probe.load = "injoignable"; }),
        getJSON(f, "/api/omega/drive/config").then(function (r) { state.probe.driveConfig = r.status === 200 ? "configuré" : "HTTP " + r.status; }).catch(function () { state.probe.driveConfig = "injoignable"; }),
        getJSON(f, "/api/omega/analysis/latest").then(function (r) { state.probe.analysis = r.status === 200 ? "dernière analyse lue" : "HTTP " + r.status + " (401 sans session owner/admin)"; if (r.ok) state.analysis = r.data; }).catch(function () { state.probe.analysis = "injoignable"; }),
        getJSON(f, "/api/omega/tasks").then(function (r) { state.probe.serverTasks = r.status === 200 ? "file serveur lue" : "HTTP " + r.status + " (admin seul — file locale utilisée)"; state.serverTasks = r.ok ? r.data : null; }).catch(function () { state.probe.serverTasks = "injoignable"; }),
        getJSON(f, "/api/omega/evolution/log").then(function (r) { state.probe.evolutionLog = r.status === 200 ? "journal lu" : "HTTP " + r.status; if (r.ok && r.data) state.evolutionLogCount = (r.data.entries && r.data.entries.length) || (r.data.log && r.data.log.length) || null; }).catch(function () { state.probe.evolutionLog = "injoignable"; })
      ];
      return Promise.all(jobs).then(function () { renderStatus(); return state.probe; });
    }

    /* Tâches multi-étapes : file v3 si présente, sinon file locale agent.
       Les gestionnaires appellent les vraies routes ; aucun gestionnaire
       n'exécute d'action sensible (celles-ci passent par les cartes
       d'approbation). */
    function registerQueueHandlers() {
      try {
        var q = window.OmegaTaskQueue;
        if (!q || typeof q.registerHandler !== "function") return;
        var f = defaultFetch();
        q.registerHandler("agent-ask", function (task) {
          return ask(f, (task.payload && task.payload.text) || "", lang())
            .then(function (r) { if (!r.ok) throw new Error(r.error || ("HTTP " + r.status)); return r.answer; });
        });
        q.registerHandler("agent-lyrics", function (task) {
          return ask(f, buildLyricsPrompt((task.payload && task.payload.theme) || "", lang()), lang())
            .then(function (r) { if (!r.ok) throw new Error(r.error || ("HTTP " + r.status)); return r.answer; });
        });
        q.registerHandler("agent-image", function (task) {
          return createImageReal(f, (task.payload && task.payload.prompt) || "")
            .then(function (r) { if (!r.ok) throw new Error(r.error || ("HTTP " + r.status)); return r.note || "image créée"; });
        });
        q.registerHandler("agent-analyse", function (task) {
          return getJSON(f, "/api/omega/analysis/latest").then(function (r) {
            if (!r.ok) throw new Error("analysis HTTP " + r.status);
            return (r.data && r.data.analysis && r.data.analysis.summary) || "aucune analyse enregistrée";
          });
        });
        if (typeof q.start === "function") q.start();
      } catch (e) {}
    }
    function enqueueTask(type, title, payload, priority) {
      var task = { id: "agent-" + Date.now() + "-" + Math.floor(Math.random() * 10000),
        type: type, title: title, priority: priority || "P1", status: "queued",
        attempts: 0, createdAt: new Date().toISOString(), payload: payload || {} };
      var queued = false;
      try {
        var q = window.OmegaTaskQueue;
        if (q && typeof q.enqueue === "function") {
          var r = q.enqueue({ type: type, title: title, priority: task.priority, payload: task.payload });
          queued = !!(r && r.ok);
        }
      } catch (e) {}
      task.queue = queued ? "omega-task-queue-v3" : "locale-agent (file v3 absente)";
      state.tasks.push(task);
      saveTasks();
      governanceLog("tache-creee", type + " — " + title + " — file : " + task.queue);
      try {
        if (window.OmegaMemory && typeof window.OmegaMemory.recordTask === "function") {
          window.OmegaMemory.recordTask({ title: title, type: type, at: task.createdAt, result: "queued" });
        }
      } catch (e) {}
      renderTasks();
      return task;
    }

    /* Approbations : l'action ne s'exécute JAMAIS sans clic explicite. */
    function requestApproval(kind, summary, detail, executeFn) {
      var k = String(kind || "").toLowerCase();
      if (!isSensitiveKind(k)) return Promise.resolve({ approved: true, note: "action non sensible — exécution directe" });
      var ap = { id: "appr-" + Date.now() + "-" + Math.floor(Math.random() * 10000),
        kind: k, summary: summary, detail: detail || "", status: "en-attente",
        createdAt: new Date().toISOString(), decidedAt: null };
      state.approvals.push(ap);
      saveApprovals();
      governanceLog("approbation-demandee", k + " — " + summary);
      renderApprovals();
      return new Promise(function (resolve) {
        ap._resolve = resolve;
        ap._execute = executeFn || null;
      });
    }
    function decideApproval(id, approved) {
      var ap = null;
      for (var i = 0; i < state.approvals.length; i++) if (state.approvals[i].id === id) ap = state.approvals[i];
      if (!ap || ap.status !== "en-attente") return;
      ap.status = approved ? "approuvee" : "refusee";
      ap.decidedAt = new Date().toISOString();
      saveApprovals();
      governanceLog("approbation-" + ap.status, ap.kind + " — " + ap.summary);
      renderApprovals();
      if (ap._resolve) {
        var res = { approved: approved, approval: ap };
        ap._resolve(res);
        if (approved && typeof ap._execute === "function") {
          try { ap._execute(); } catch (e) {}
        }
        ap._resolve = null; ap._execute = null;
      }
    }

    /* Créations — vraies routes seulement. */
    function createImageReal(fetchFn, prompt) {
      var p = String(prompt || "").trim();
      if (!p) return Promise.resolve({ ok: false, error: "prompt-vide" });
      return generateVia(fetchFn, "image", { prompt: p }, "/api/omega/image/generate")
        .then(function (r) {
          if (r.ok) return imageResult(fetchFn, r, p);
          if (r.status === 404) {
            return fetchFn(SERVER + "/api/omega/image/generate", { method: "POST", headers: sessionHeaders(), body: JSON.stringify({ prompt: p }) })
              .then(function (res) { return imageResponse(res, p, "image-directe"); });
          }
          return { ok: false, status: r.status, error: (r.data && (r.data.error || r.data.message)) || "image-erreur" };
        });
    }
    function imageResult(fetchFn, r, p) {
      /* /generate délègue à handleImage : JPEG brut en réponse. */
      if (r.data && typeof r.data.raw === "string") return { ok: true, via: "generate", note: "image reçue (JPEG brut)" };
      return { ok: true, via: "generate", note: "image créée : " + p };
    }
    function imageResponse(res, p, via) {
      var ct = "";
      try { ct = res.headers.get("content-type") || ""; } catch (e) {}
      if (!res.ok) {
        return res.text().then(function (tx) {
          var msg = tx;
          try { msg = (JSON.parse(tx).message || JSON.parse(tx).error || tx); } catch (e) {}
          return { ok: false, status: res.status, error: String(msg) };
        }).catch(function () { return { ok: false, status: res.status, error: "image-erreur" }; });
      }
      if (ct.indexOf("image/") === 0) {
        return res.arrayBuffer().then(function (buf) {
          var blob = new Blob([buf], { type: ct });
          var url = URL.createObjectURL(blob);
          return { ok: true, via: via, imageUrl: url, bytes: buf.byteLength, mime: ct, prompt: p };
        });
      }
      return res.json().then(function (d) {
        if (d && typeof d.image === "string") return { ok: true, via: via, imageUrl: "data:image/jpeg;base64," + d.image, prompt: p };
        if (d && typeof d.url === "string") return { ok: true, via: via, imageUrl: d.url, prompt: p };
        return { ok: false, status: res.status, error: "image-vide" };
      }).catch(function () { return { ok: false, status: res.status, error: "image-illisible" }; });
    }
    function createVoiceReal(fetchFn, text, voice) {
      var sing = wantsSinging(text);
      if (sing) return Promise.resolve({ ok: false, error: "chant-refuse", message: singingRefusalMessage(lang(), sing) });
      var body = { text: String(text || "").slice(0, 1000) };
      if (voice) body.voice = voice;
      return generateVia(fetchFn, "voice", body, "/api/omega/voice/synthesize")
        .then(function (r) {
          if (r.ok) return { ok: true, via: "generate", note: "voix parlée générée (MP3)" };
          if (r.status === 404) {
            return fetchFn(SERVER + "/api/omega/voice/synthesize", { method: "POST", headers: sessionHeaders(), body: JSON.stringify(body) })
              .then(function (res) {
                if (!res.ok) return res.text().then(function (tx) { return { ok: false, status: res.status, error: tx.slice(0, 200) }; });
                return res.arrayBuffer().then(function (buf) {
                  return { ok: true, via: "voice-directe", audioUrl: URL.createObjectURL(new Blob([buf], { type: "audio/mpeg" })), bytes: buf.byteLength };
                });
              });
          }
          return { ok: false, status: r.status, error: (r.data && (r.data.error || r.data.message)) || "voix-erreur" };
        });
    }

    /* ---------------- Rendu du panneau ---------------- */
    function renderStatus() {
      var n = el("omega-agent-status");
      if (!n) return;
      var p = state.probe;
      var rows = [
        ["Serveur (santé)", p.health || "…"],
        ["Capacités", p.capabilities || "…"],
        ["Charge", p.load || "…"],
        ["Drive config", p.driveConfig || "…"],
        ["Analyse minuit", p.analysis || "…"],
        ["File serveur /api/omega/tasks", p.serverTasks || "…"],
        ["Journal d'évolution", p.evolutionLog || "…"]
      ];
      var h = "";
      rows.forEach(function (r) { h += "<div><b>" + esc(r[0]) + " :</b> " + esc(r[1]) + "</div>"; });
      h += "<div><b>Chat :</b> /api/omega/ask live ; /api/omega/generate " +
        (state.generateAvailable === true ? "disponible" : state.generateAvailable === false ? "404 en live (repli ask)" : "à vérifier au premier appel") + ".</div>";
      h += "<div><b>Mémoire :</b> locale (OmegaMemory v3) — mémoire serveur admin seul, non synchronisée.</div>";
      h += "<div><b>Planifié :</b> cron */15 actif côté serveur ; analyse minuit « 0 5 * * * » commentée en P0 (feu vert Steve requis). Navigateur fermé = aucun cron client possible.</div>";
      n.innerHTML = h;
    }
    function renderTools() {
      var n = el("omega-agent-tools");
      if (!n) return;
      var h = "<table><thead><tr><th>Outil</th><th>État</th><th>Route réelle / manque</th></tr></thead><tbody>";
      TOOLS.forEach(function (tool) {
        h += "<tr><td>" + esc(tool.tool) + "</td><td><b>" + esc(tool.status) + "</b></td><td>" + esc(tool.detail) + "</td></tr>";
      });
      h += "</tbody></table>";
      n.innerHTML = h;
    }
    function renderTasks() {
      var n = el("omega-agent-tasks");
      if (!n) return;
      var list = state.tasks.slice(-10).reverse();
      if (!list.length) { n.innerHTML = "<p>" + esc(t("Aucune tâche agent pour l'instant.", "No agent task yet.")) + "</p>"; return; }
      var h = "<ul>";
      list.forEach(function (tk) {
        h += "<li><b>" + esc(tk.title) + "</b> — " + esc(tk.type) + " — " + esc(tk.status) + " — " + esc(tk.queue || "") + "</li>";
      });
      h += "</ul><p class=\"hint\">" + esc(t("File serveur /api/omega/tasks : admin seul (401 sans jeton admin) — la file locale v3 est utilisée, jamais présentée comme serveur.", "Server task queue /api/omega/tasks: admin only (401 without admin token) — the local v3 queue is used, never presented as server-side.")) + "</p>";
      n.innerHTML = h;
    }
    function renderApprovals() {
      var n = el("omega-agent-approvals");
      if (!n) return;
      var pending = state.approvals.filter(function (a) { return a.status === "en-attente"; });
      var done = state.approvals.slice(-5).reverse().filter(function (a) { return a.status !== "en-attente"; });
      var h = "";
      if (!pending.length) h += "<p>" + esc(t("Aucune approbation en attente.", "No pending approval.")) + "</p>";
      pending.forEach(function (a) {
        h += "<div class=\"omega-agent-card\"><b>" + esc(a.kind) + "</b> — " + esc(a.summary) +
          (a.detail ? "<br>" + esc(a.detail) : "") +
          "<br><button type=\"button\" data-approve=\"" + esc(a.id) + "\">Approuver (Steve)</button> " +
          "<button type=\"button\" data-refuse=\"" + esc(a.id) + "\">Refuser</button></div>";
      });
      if (done.length) {
        h += "<p class=\"hint\">Décidées : ";
        done.forEach(function (a) { h += esc(a.kind) + " " + esc(a.status) + " ; "; });
        h += "</p>";
      }
      h += "<p class=\"hint\">" + esc(t("Règle : paiement, suppression, envoi, publication / poussée GitHub, dépense — jamais exécutés sans ton approbation explicite.", "Rule: payment, deletion, sending, publication / GitHub push, spending — never executed without your explicit approval.")) + "</p>";
      n.innerHTML = h;
      n.querySelectorAll("[data-approve]").forEach(function (b) {
        b.addEventListener("click", function () { decideApproval(b.getAttribute("data-approve"), true); });
      });
      n.querySelectorAll("[data-refuse]").forEach(function (b) {
        b.addEventListener("click", function () { decideApproval(b.getAttribute("data-refuse"), false); });
      });
    }
    var resultObjectUrls = [];
    function renderResult(html, objectUrls) {
      var n = el("omega-agent-result");
      resultObjectUrls.forEach(function (url) {
        try { URL.revokeObjectURL(url); } catch (e) {}
      });
      resultObjectUrls = Array.isArray(objectUrls) ? objectUrls.filter(function (url) {
        return typeof url === "string" && url.indexOf("blob:") === 0;
      }) : [];
      if (n) n.innerHTML = html;
    }

    function mountPanel(container) {
      if (!container) return false;
      container.innerHTML =
        "<h2>OMEGA AI — Agent autonome</h2>" +
        "<p class=\"hint\">MAÎTRE FAME — OMEGA exécute seul ce qui est branché sur le serveur, et dit honnêtement ce qui ne l'est pas. Réel seulement, aucune simulation.</p>" +
        "<h3>État réel des routes</h3><div id=\"omega-agent-status\" role=\"status\">Vérification des routes serveur…</div>" +
        "<h3>Créer (nº 1)</h3>" +
        "<div><label for=\"omega-agent-input\">Demande</label><br>" +
        "<input id=\"omega-agent-input\" type=\"text\" placeholder=\"Ex. : une chanson sur Trois-Rivières\" style=\"width:100%\">" +
        "<div style=\"margin-top:8px\">" +
        "<button type=\"button\" id=\"omega-agent-song\">Chanson (paroles)</button> " +
        "<button type=\"button\" id=\"omega-agent-image\">Image</button> " +
        "<button type=\"button\" id=\"omega-agent-voice\">Voix parlée</button> " +
        "<button type=\"button\" id=\"omega-agent-video\">Vidéo</button> " +
        "<button type=\"button\" id=\"omega-agent-master\">Mastering</button> " +
        "<button type=\"button\" id=\"omega-agent-ask\">Demander</button>" +
        "</div></div>" +
        "<div id=\"omega-agent-result\" role=\"status\" style=\"margin-top:10px\"></div>" +
        "<h3>Tâches multi-étapes</h3><div id=\"omega-agent-tasks\"></div>" +
        "<div id=\"omega-memory-sync\"><button type=\"button\" id=\"omega-memory-sync-button\">Synchroniser la mémoire</button> <span id=\"omega-memory-sync-status\" role=\"status\" aria-live=\"polite\"></span></div>" +
        "<h3>Approbations (actions sensibles)</h3><div id=\"omega-agent-approvals\"></div>" +
        "<h3>Outils — branché ou manquant</h3><div id=\"omega-agent-tools\"></div>" +
        "<p class=\"hint\">Gouvernance : toute modification passe par Steve seul (sauf bug en staging, testé, signalé après). Auto-évolution journalisée, réversible, mesurée, retour auto si régression. Jamais de secret exposé, jamais d'argent dépensé sans approbation d'achat. Poussées GitHub via cartes d'approbation. OMEGA AI ne chante pas ; seule la voix enregistrée du client peut être mixée / masterisée / exportée ; imitation de voix = permission explicite de l'artiste seulement. Mots de passe et PIN jamais en clair.</p>";
      renderTools(); renderTasks(); renderApprovals(); renderStatus();
      registerQueueHandlers();
      probe();
      function initializeMemoryForAccount() {
        var memory = window.OmegaMemory;
        var pin = window.FamePin;
        var accountEmail = pin && typeof pin.getEmail === "function" ? pin.getEmail() : "";
        var status = el("omega-memory-sync-status");
        if (!memory || !accountEmail) {
          if (status) status.textContent = "Connectez-vous pour charger votre mémoire personnelle.";
          return;
        }
        var initialized = memory.init({ userId: accountEmail.toLowerCase() });
        if (!initialized.ok) {
          if (status) status.textContent = "Impossible d'initialiser la mémoire : " + initialized.reason + ".";
          return;
        }
        memory.restore().then(function (result) {
          if (status) status.textContent = result.source === "sync"
            ? "Mémoire synchronisée." : "Mémoire locale restaurée; synchronisation serveur indisponible.";
        }).catch(function () {
          if (status) status.textContent = "Échec de restauration de la mémoire.";
        });
        memory.startAutosave();
      }
      if (window.OmegaMemory && typeof window.OmegaMemory.init === "function") {
        try {
          initializeMemoryForAccount();
        } catch (error) {
          var memoryStatus = el("omega-memory-sync-status");
          if (memoryStatus) memoryStatus.textContent = "Erreur mémoire : " + (error.message || "initialisation impossible") + ".";
        }
      }
      document.addEventListener("fame-pin:login", initializeMemoryForAccount);
      document.addEventListener("fame-pin:logout", function () {
        if (window.OmegaMemory && typeof window.OmegaMemory.clearActiveSession === "function") {
          window.OmegaMemory.clearActiveSession();
        }
        var status = el("omega-memory-sync-status");
        if (status) status.textContent = "Mémoire locale déconnectée.";
      });
      var memorySyncButton = el("omega-memory-sync-button");
      if (memorySyncButton) memorySyncButton.addEventListener("click", function () {
        var status = el("omega-memory-sync-status");
        if (!window.OmegaMemorySync || typeof window.OmegaMemorySync.sync !== "function") {
          if (status) status.textContent = "Module de synchronisation indisponible.";
          return;
        }
        memorySyncButton.disabled = true;
        if (status) status.textContent = "Synchronisation en cours…";
        window.OmegaMemorySync.sync().then(function (result) {
          if (status) status.textContent = result.ok
            ? "Mémoire synchronisée (version " + result.version + ")."
            : "Échec de synchronisation : " + result.reason + ".";
        }).catch(function () {
          if (status) status.textContent = "Erreur inattendue pendant la synchronisation.";
        }).then(function () {
          memorySyncButton.disabled = false;
        });
      });
      window.addEventListener("omega-memory-sync", function (event) {
        var status = el("omega-memory-sync-status");
        if (status && event.detail && !event.detail.ok) {
          status.textContent = "Échec de synchronisation : " + event.detail.reason + ".";
        }
      });
      var input = el("omega-agent-input");
      function val() { return input ? input.value : ""; }
      function busy(msg) { renderResult("<p><i>" + esc(msg) + "</i></p>"); }
      el("omega-agent-ask").addEventListener("click", function () {
        var text = val();
        if (!text.trim()) { renderResult("<p>Écris d'abord ta demande.</p>"); return; }
        busy("OMEGA demande au serveur…");
        enqueueTask("agent-ask", "Demande : " + text.slice(0, 60), { text: text });
        ask(defaultFetch(), text, lang()).then(function (r) {
          if (r.ok) { state.generateAvailable = (r.via === "generate"); renderResult("<p><b>OMEGA (" + esc(r.via) + ") :</b> " + esc(r.answer) + "</p>"); }
          else renderResult("<p>OMEGA n'a pas pu répondre — " + esc(r.error || ("HTTP " + r.status)) + ". Aucune réponse simulée.</p>");
          renderStatus();
        }).catch(function () { renderResult("<p>Serveur injoignable — aucune réponse simulée.</p>"); });
      });
      el("omega-agent-song").addEventListener("click", function () {
        var theme = val();
        if (!theme.trim()) { renderResult("<p>Donne d'abord un thème pour la chanson.</p>"); return; }
        busy("OMEGA écrit les paroles (serveur)…");
        enqueueTask("agent-lyrics", "Chanson : " + theme.slice(0, 60), { theme: theme });
        ask(defaultFetch(), buildLyricsPrompt(theme, lang()), lang()).then(function (r) {
          if (r.ok) {
            state.generateAvailable = (r.via === "generate");
            var dl = "data:text/plain;charset=utf-8," + encodeURIComponent(r.answer);
            renderResult("<p><b>Paroles (" + esc(r.via) + ") :</b></p><pre>" + esc(r.answer) + "</pre>" +
              "<p><a href=\"" + dl + "\" download=\"paroles-omega.txt\">Télécharger les paroles (.txt)</a> — chant IA impossible : enregistre ta voix pour la suite.</p>");
          } else renderResult("<p>Paroles impossibles pour l'instant — " + esc(r.error || ("HTTP " + r.status)) + ".</p>");
          renderStatus();
        }).catch(function () { renderResult("<p>Serveur injoignable — aucune parole simulée.</p>"); });
      });
      el("omega-agent-image").addEventListener("click", function () {
        var p = val();
        if (!p.trim()) { renderResult("<p>Décris d'abord l'image à créer.</p>"); return; }
        busy("OMEGA génère l'image (serveur)…");
        enqueueTask("agent-image", "Image : " + p.slice(0, 60), { prompt: p });
        createImageReal(defaultFetch(), p).then(function (r) {
          if (r.ok && r.imageUrl) renderResult("<p><b>Image (" + esc(r.via) + ") :</b></p><img src=\"" + esc(r.imageUrl) + "\" alt=\"Image générée par OMEGA AI\" style=\"max-width:100%\">", [r.imageUrl]);
          else if (r.ok) renderResult("<p>" + esc(r.note || "Image créée.") + "</p>");
          else renderResult("<p>Image impossible pour l'instant — " + esc(r.error || ("HTTP " + r.status)) + ".</p>");
        }).catch(function () { renderResult("<p>Serveur injoignable — aucune image simulée.</p>"); });
      });
      el("omega-agent-voice").addEventListener("click", function () {
        var text = val();
        if (!text.trim()) { renderResult("<p>Écris d'abord le texte à lire à voix haute (parlé seulement, jamais chanté).</p>"); return; }
        var sing = wantsSinging(text);
        if (sing) { renderResult("<p>" + esc(singingRefusalMessage(lang(), sing)) + "</p>"); return; }
        busy("OMEGA génère la voix parlée (serveur)…");
        createVoiceReal(defaultFetch(), text).then(function (r) {
          if (r.ok && r.audioUrl) renderResult("<p><b>Voix parlée (" + esc(r.via) + ") :</b></p><audio controls src=\"" + esc(r.audioUrl) + "\"></audio>", [r.audioUrl]);
          else if (r.ok) renderResult("<p>" + esc(r.note || "Voix générée.") + "</p>");
          else renderResult("<p>" + esc(r.message || r.error || "Voix impossible pour l'instant.") + "</p>");
        }).catch(function () { renderResult("<p>Serveur injoignable — aucune voix simulée.</p>"); });
      });
      el("omega-agent-video").addEventListener("click", function () {
        renderResult("<p>" + esc(videoUnavailableMessage(lang())) + "</p>");
        governanceLog("video-refusee", "503 video_not_configured — D12 bloquante");
      });
      el("omega-agent-master").addEventListener("click", function () {
        renderResult("<p>" + esc(masteringUnavailableMessage(lang())) + "</p>");
        governanceLog("mastering-refuse", "503 mastering_not_configured — D12 bloquante");
      });
      return true;
    }

    agent = {
      VERSION: VERSION, DATE: DATE, SERVER: SERVER, ROUTES: ROUTES, TOOLS: TOOLS,
      mountPanel: mountPanel, probe: probe, ask: function (text, l) { return ask(defaultFetch(), text, l || lang()); },
      createSongPrompt: buildLyricsPrompt, createImage: function (p) { return createImageReal(defaultFetch(), p); },
      createVoice: function (text, voice) { return createVoiceReal(defaultFetch(), text, voice); },
      enqueueTask: enqueueTask, requestApproval: requestApproval, decideApproval: decideApproval,
      governanceLog: governanceLog, state: state
    };
    global.OmegaAgent = agent;
  }

  /* Export Node (tests) : fonctions pures + logique d'appel. */
  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      VERSION: VERSION, DATE: DATE, SERVER: SERVER, ROUTES: ROUTES, TOOLS: TOOLS,
      SENSITIVE_KINDS: SENSITIVE_KINDS, LIVE_VERSION: LIVE_VERSION, P0_VERSION: P0_VERSION,
      isSensitiveKind: isSensitiveKind, wantsSinging: wantsSinging, creationKind: creationKind,
      buildLyricsPrompt: buildLyricsPrompt, systemPrompt: systemPrompt, routeLabel: routeLabel,
      videoUnavailableMessage: videoUnavailableMessage, masteringUnavailableMessage: masteringUnavailableMessage,
      singingRefusalMessage: singingRefusalMessage, ask: ask, generateVia: generateVia,
      askServer: askServer
    };
  }
})(typeof window !== "undefined" ? window : globalThis);
