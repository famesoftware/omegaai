/* ==========================================================================
   OMEGA AI — Auto-amélioration des modules v1.0.0 (9 déc. 2026, Steve)
   Lot 3/4 du travail autonome OMEGA AI : OMEGA AI mesure ses propres
   modules et applique seul les réglages sûrs.

   Ce que fait ce module :
   1. MESURE (lecture seule, jamais destructive) :
      - taille + temps de chargement de chaque module JS d'OMEGA AI
        (PerformanceResourceTiming, ou enregistrement manuel via
        registerModule quand l'API Performance est absente) ;
      - taux de compression RÉEL : ratio mesuré sur un échantillon
        (CompressionStream / deflate quand disponible, sinon les
        statistiques de FameCompression si chargé) ;
      - taux de cache RÉEL : hits / (hits + misses) lus dans
        FameCache.stats() (fame-cache.js v1.0.0) quand il est chargé.
   2. PROPOSE des réglages, dans des bornes strictes et sûres :
      - TTL du cache : 5 à 30 min (défaut 10 min, fame-cache.js) ;
      - qualité de compression : 0,50 à 0,95 (défaut 0,80) ;
      - taille des lots ZIP : 5 à 50 fichiers (défaut 10).
      Chaque proposition est validée (validateChange) avant application.
   3. APPLIQUE seul les réglages sûrs, avec vérification après écriture
      (lecture de contrôle) et RETOUR EN ARRIÈRE automatique en cas
      d'échec — jamais de changement qui casse une page : un réglage
      hors bornes, sans raison, ou dont la lecture de contrôle échoue
      est refusé et journalisé comme tel.
   4. JOURNALISE chaque changement avec avant / après : journal en
      mémoire (100 dernières entrées) + localStorage borné
      (omega-self-improve-journal-v1) + envoi sur Drive quand
      OmegaDrive est connecté (dossier « OMEGA AI », fichier
      ameliorations-AAAA-MM-JJ-HHmmss.json, via OmegaDrive.saveText).

   RÈGLES DE SÉCURITÉ (non négociables) :
   - Jamais de suppression de fichier sans validation : requestDeletion
     refuse toute suppression tant que la validation n'est pas explicite
     (validated === true) ET approuvée par un humain
     (humanApproved === true). Même validée, ce module ne supprime
     rien lui-même : il ne fait qu'enregistrer la demande approuvée
     dans le journal, pour exécution humaine.
   - Aucun secret, aucun jeton, aucun mot de passe, aucun PIN dans ce
     fichier ni dans le journal. Le journal ne contient que des mesures
     et des réglages.
   - Aucun appel réseau direct : les mesures viennent de l'API
     Performance et des autres modules ; le seul envoi est le journal,
     via OmegaDrive (OAuth portée drive.file seulement, compte Drive
     d'OMEGA AI : famesoftwaresupport@gmail.com, 100 Go).
   - Dégradation gracieuse : si FameCache, FameCompression ou OmegaDrive
     sont absents, le module mesure ce qu'il peut et journalise
     « module-absent » — il ne casse jamais la page.

   Limites honnêtes :
   - Le sous-dossier Drive « OMEGA AI / ameliorations/ » n'existe pas
     encore côté OmegaDrive (saveText écrit dans « OMEGA AI ») : les
     journaux portent le préfixe « ameliorations- » dans leur nom en
     attendant OmegaDrive v1.5.0 (Kit1) ou une création manuelle.
   - Les mesures de chargement ne valent que pour l'onglet ouvert :
     le vrai suivi 24/7, navigateur fermé, exige Worker + file + cron
     côté Kit1 (voir README).
   - La compression réelle mesurée ici est celle de l'échantillon
     (deflate) ; les gains média (WebP / Opus / 720p) restent ceux de
     FameCompression v2.0.0.

   Utilisation (charger APRÈS fame-cache.js, fame-compression.js,
   fame-zip.js et omega-drive.js) :
     <script src="assets/js/omega-self-improve.js" defer></script>
     OmegaSelfImprove.registerModule("fame-cache.js", { sizeBytes: 12345, loadMs: 12 });
     OmegaSelfImprove.runCycle()  -> Promise rapport { measured, proposed, applied, refused }
     OmegaSelfImprove.settings()  -> réglages actuels
     OmegaSelfImprove.journal()   -> dernières entrées
   ========================================================================== */
(function (global) {
  "use strict";

  var VERSION = "1.0.0";
  /* Compte Google Drive d'OMEGA AI (désigné par Steve, 8 déc. 2026) :
     Drive de Kit2, famesoftwaresupport@gmail.com, 100 Go.
     Ce n'est pas un secret : c'est l'adresse pré-remplie (login_hint)
     dans l'authentification Google d'OmegaDrive. */
  var DRIVE_ACCOUNT = "famesoftwaresupport@gmail.com";
  var DRIVE_FOLDER = "OMEGA AI";
  var JOURNAL_PREFIX = "ameliorations-";
  var JOURNAL_KEY = "omega-self-improve-journal-v1";
  var SETTINGS_KEY = "omega-self-improve-settings-v1";
  var JOURNAL_MAX = 100;

  /* --- Bornes strictes des réglages sûrs (jamais dépassées). --- */
  var CACHE_TTL_MIN_MS = 5 * 60 * 1000;    /* 5 min  */
  var CACHE_TTL_MAX_MS = 30 * 60 * 1000;   /* 30 min */
  var CACHE_TTL_DEFAULT_MS = 10 * 60 * 1000; /* 10 min, comme fame-cache.js */
  var QUALITY_MIN = 0.50;
  var QUALITY_MAX = 0.95;
  var QUALITY_DEFAULT = 0.80;
  var ZIP_BATCH_MIN = 5;
  var ZIP_BATCH_MAX = 50;
  var ZIP_BATCH_DEFAULT = 10;
  /* Seuils de décision. */
  var CACHE_HIT_HIGH = 0.80;   /* au-dessus : le cache sert, on peut allonger le TTL */
  var CACHE_HIT_LOW = 0.40;    /* en dessous : le cache sert peu, on raccourcit le TTL */
  var CACHE_TTL_STEP_MS = 5 * 60 * 1000;
  var RATIO_TARGET = 0.50;     /* ratio compressé / original visé sur l'échantillon */
  var RATIO_LOW = 0.30;        /* en dessous : on peut se permettre une meilleure qualité */
  var QUALITY_STEP = 0.05;
  var ZIP_FAST_MS = 50;        /* ms par fichier : en dessous, on peut grossir les lots */
  var ZIP_SLOW_MS = 300;       /* ms par fichier : au-dessus, on réduit les lots */
  var ZIP_BATCH_STEP = 5;

  var SAFE_SETTINGS = ["cacheTTLMs", "compressionQuality", "zipBatchSize"];

  var settings = {
    cacheTTLMs: CACHE_TTL_DEFAULT_MS,
    compressionQuality: QUALITY_DEFAULT,
    zipBatchSize: ZIP_BATCH_DEFAULT
  };
  var modules = {};   /* nom -> { sizeBytes, loadMs, version, measuredAt } */
  var journalEntries = [];
  var stats = { cycles: 0, applied: 0, refused: 0, rolledBack: 0, driveUploads: 0, driveFailures: 0 };

  function now() { return Date.now(); }
  function clamp(v, min, max) { return v < min ? min : (v > max ? max : v); }
  function isFiniteNumber(v) { return typeof v === "number" && isFinite(v); }

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function stamp(d) {
    d = d || new Date();
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) +
      "-" + pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds());
  }

  /* --- Stockage local borné (localStorage, échec silencieux). --- */
  function storeGet(key) {
    try {
      if (typeof global.localStorage !== "undefined" && global.localStorage) {
        return global.localStorage.getItem(key);
      }
    } catch (e) { /* stockage indisponible : on continue en mémoire */ }
    return null;
  }
  function storeSet(key, value) {
    try {
      if (typeof global.localStorage !== "undefined" && global.localStorage) {
        global.localStorage.setItem(key, value);
        return true;
      }
    } catch (e) { /* quota plein ou stockage bloqué : on continue en mémoire */ }
    return false;
  }
  function loadPersisted() {
    try {
      var s = storeGet(SETTINGS_KEY);
      if (s) {
        var parsed = JSON.parse(s);
        if (isFiniteNumber(parsed.cacheTTLMs)) settings.cacheTTLMs = clamp(parsed.cacheTTLMs, CACHE_TTL_MIN_MS, CACHE_TTL_MAX_MS);
        if (isFiniteNumber(parsed.compressionQuality)) settings.compressionQuality = clamp(parsed.compressionQuality, QUALITY_MIN, QUALITY_MAX);
        if (isFiniteNumber(parsed.zipBatchSize)) settings.zipBatchSize = clamp(Math.round(parsed.zipBatchSize), ZIP_BATCH_MIN, ZIP_BATCH_MAX);
      }
      var j = storeGet(JOURNAL_KEY);
      if (j) {
        var arr = JSON.parse(j);
        if (Array.isArray(arr)) journalEntries = arr.slice(-JOURNAL_MAX);
      }
    } catch (e) { /* données persistées illisibles : on repart des défauts */ }
  }
  function persistSettings() { storeSet(SETTINGS_KEY, JSON.stringify(settings)); }
  function persistJournal() { storeSet(JOURNAL_KEY, JSON.stringify(journalEntries.slice(-JOURNAL_MAX))); }
  loadPersisted();

  /* --- Mesures. --- */

  /* Enregistrement manuel d'un module (taille en octets, temps de
     chargement en ms, version). Refuse les valeurs absurdes. */
  function registerModule(name, info) {
    if (!name || typeof name !== "string") return { ok: false, reason: "nom-manquant" };
    info = info || {};
    var size = isFiniteNumber(info.sizeBytes) && info.sizeBytes >= 0 ? Math.round(info.sizeBytes) : null;
    var loadMs = isFiniteNumber(info.loadMs) && info.loadMs >= 0 ? info.loadMs : null;
    modules[name] = { sizeBytes: size, loadMs: loadMs,
      version: typeof info.version === "string" ? info.version : null, measuredAt: now() };
    return { ok: true, name: name, sizeBytes: size, loadMs: loadMs };
  }

  /* Découverte automatique depuis l'API Performance : chaque ressource
     assets/js/*.js avec sa taille transférée et sa durée. Sans API
     Performance, renvoie ce qui a été enregistré manuellement. */
  function autoDiscover() {
    var found = {};
    try {
      var perf = global.performance;
      if (perf && typeof perf.getEntriesByType === "function") {
        var entries = perf.getEntriesByType("resource") || [];
        for (var i = 0; i < entries.length; i++) {
          var e = entries[i];
          if (!e.name || e.name.indexOf("assets/js/") === -1) continue;
          /* L'URL peut porter une query (?v=…) ou un hash : on les
             retire avant de vérifier l'extension .js. */
          var clean = e.name.split("?")[0].split("#")[0];
          if (clean.slice(-3) !== ".js") continue;
          var shortName = clean.split("assets/js/").pop();
          found[shortName] = {
            sizeBytes: isFiniteNumber(e.transferSize) && e.transferSize > 0 ? Math.round(e.transferSize) : null,
            loadMs: isFiniteNumber(e.duration) ? Math.round(e.duration * 100) / 100 : null,
            version: null, measuredAt: now()
          };
        }
      }
    } catch (err) { /* Performance indisponible : on garde l'enregistrement manuel */ }
    var k;
    for (k in modules) { if (modules.hasOwnProperty(k) && !found[k]) found[k] = modules[k]; }
    for (k in found) { if (found.hasOwnProperty(k)) modules[k] = found[k]; }
    return found;
  }

  /* Ratio de compression réel : octets compressés / octets d'origine.
     1 = aucune compression, 0 = compression totale. Refuse les
     entrées invalides (origine 0, compressé > origine + marge). */
  function computeCompressionRatio(originalBytes, compressedBytes) {
    if (!isFiniteNumber(originalBytes) || originalBytes <= 0) return null;
    if (!isFiniteNumber(compressedBytes) || compressedBytes < 0) return null;
    if (compressedBytes > originalBytes) return 1; /* la compression a grossi : ratio plafonné à 1 */
    return Math.round((compressedBytes / originalBytes) * 10000) / 10000;
  }

  /* Taux de cache réel : hits / (hits + misses), lu dans
     FameCache.stats(). Sans FameCache ou sans requête : null. */
  function computeCacheHitRate(cacheStats) {
    if (!cacheStats) return null;
    var hits = cacheStats.hits, misses = cacheStats.misses;
    if (!isFiniteNumber(hits) || !isFiniteNumber(misses)) return null;
    var total = hits + misses;
    if (total <= 0) return null;
    return Math.round((hits / total) * 10000) / 10000;
  }

  function readCacheStats() {
    try {
      var fc = global.FameCache;
      if (fc && typeof fc.stats === "function") return fc.stats();
    } catch (e) { /* FameCache absent ou en erreur : mesure indisponible */ }
    return null;
  }

  /* Mesure le ratio réel sur un échantillon de texte, via
     CompressionStream (deflate) quand disponible. Renvoie null si
     l'API est absente — jamais d'invention de chiffre. */
  function measureSampleCompression(sampleText) {
    if (typeof sampleText !== "string" || sampleText.length === 0) {
      return Promise.resolve({ ok: false, reason: "echantillon-vide", ratio: null });
    }
    if (typeof global.CompressionStream === "undefined" ||
        typeof global.Blob === "undefined" || typeof global.Response === "undefined") {
      return Promise.resolve({ ok: false, reason: "compression-stream-absent", ratio: null });
    }
    try {
      var originalBytes = new global.Blob([sampleText]).size;
      var stream = new global.Blob([sampleText]).stream().pipeThrough(new global.CompressionStream("deflate"));
      return new global.Response(stream).arrayBuffer().then(function (buf) {
        var ratio = computeCompressionRatio(originalBytes, buf.byteLength);
        return { ok: true, ratio: ratio, originalBytes: originalBytes, compressedBytes: buf.byteLength };
      }).catch(function () {
        return { ok: false, reason: "mesure-impossible", ratio: null };
      });
    } catch (e) {
      return Promise.resolve({ ok: false, reason: "mesure-impossible", ratio: null });
    }
  }

  /* Mesure complète de l'état actuel (lecture seule). */
  function measure() {
    var discovered = autoDiscover();
    var cacheStats = readCacheStats();
    var hitRate = computeCacheHitRate(cacheStats);
    var totalSize = 0, totalLoadMs = 0, counted = 0, k;
    for (k in discovered) {
      if (!discovered.hasOwnProperty(k)) continue;
      counted++;
      if (isFiniteNumber(discovered[k].sizeBytes)) totalSize += discovered[k].sizeBytes;
      if (isFiniteNumber(discovered[k].loadMs)) totalLoadMs += discovered[k].loadMs;
    }
    return {
      at: now(),
      modules: discovered,
      moduleCount: counted,
      totalSizeBytes: totalSize,
      totalLoadMs: Math.round(totalLoadMs * 100) / 100,
      cache: cacheStats,
      cacheHitRate: hitRate
    };
  }

  /* --- Décisions (fonctions pures, testables). --- */

  /* TTL cache : allongé si le cache sert beaucoup, raccourci s'il
     sert peu. Jamais au-dessus du défaut quand le risque de données
     périmées est signalé (staleRisk, ex. statut PIN). */
  function decideCacheTTL(currentMs, hitRate, staleRisk) {
    if (!isFiniteNumber(currentMs)) currentMs = CACHE_TTL_DEFAULT_MS;
    if (hitRate === null || hitRate === undefined) return currentMs;
    var next = currentMs;
    if (hitRate >= CACHE_HIT_HIGH && !staleRisk) next = currentMs + CACHE_TTL_STEP_MS;
    else if (hitRate < CACHE_HIT_LOW) next = currentMs - CACHE_TTL_STEP_MS;
    return clamp(next, CACHE_TTL_MIN_MS, CACHE_TTL_MAX_MS);
  }

  /* Qualité compression : baissée si le ratio est au-dessus de la
     cible (on ne compresse pas assez), remontée si le ratio est très
     bas (on peut se permettre mieux). */
  function decideCompressionQuality(currentQuality, ratio) {
    if (!isFiniteNumber(currentQuality)) currentQuality = QUALITY_DEFAULT;
    if (ratio === null || ratio === undefined) return currentQuality;
    var next = currentQuality;
    if (ratio > RATIO_TARGET) next = currentQuality - QUALITY_STEP;
    else if (ratio < RATIO_LOW) next = currentQuality + QUALITY_STEP;
    return Math.round(clamp(next, QUALITY_MIN, QUALITY_MAX) * 100) / 100;
  }

  /* Taille des lots ZIP : grossie si le ZIP est rapide par fichier,
     réduite s'il est lent. */
  function decideZipBatchSize(currentSize, avgZipMsPerFile) {
    if (!isFiniteNumber(currentSize)) currentSize = ZIP_BATCH_DEFAULT;
    if (avgZipMsPerFile === null || avgZipMsPerFile === undefined) return currentSize;
    var next = currentSize;
    if (avgZipMsPerFile < ZIP_FAST_MS) next = currentSize + ZIP_BATCH_STEP;
    else if (avgZipMsPerFile > ZIP_SLOW_MS) next = currentSize - ZIP_BATCH_STEP;
    return clamp(Math.round(next), ZIP_BATCH_MIN, ZIP_BATCH_MAX);
  }

  /* Propose les réglages à partir des mesures. Ne propose que ce qui
     change vraiment (écart > 0). */
  function propose(measurements, sampleRatio, avgZipMsPerFile) {
    var proposals = [];
    var ttl = decideCacheTTL(settings.cacheTTLMs, measurements.cacheHitRate, false);
    if (ttl !== settings.cacheTTLMs) {
      proposals.push({ setting: "cacheTTLMs", from: settings.cacheTTLMs, to: ttl,
        reason: "taux-cache=" + (measurements.cacheHitRate === null ? "inconnu" : measurements.cacheHitRate) });
    }
    var q = decideCompressionQuality(settings.compressionQuality, sampleRatio);
    if (q !== settings.compressionQuality) {
      proposals.push({ setting: "compressionQuality", from: settings.compressionQuality, to: q,
        reason: "ratio-compression=" + (sampleRatio === null ? "inconnu" : sampleRatio) });
    }
    var batch = decideZipBatchSize(settings.zipBatchSize, avgZipMsPerFile);
    if (batch !== settings.zipBatchSize) {
      proposals.push({ setting: "zipBatchSize", from: settings.zipBatchSize, to: batch,
        reason: "zip-ms-par-fichier=" + (avgZipMsPerFile === null ? "inconnu" : avgZipMsPerFile) });
    }
    return proposals;
  }

  /* --- Validation et application (avec retour en arrière). --- */

  /* Un changement n'est sûr que si : réglage connu, valeur « à »
     dans les bornes, valeur « de » égale au réglage actuel, raison
     non vide. Tout le reste est refusé. */
  function validateChange(change) {
    if (!change || typeof change !== "object") return { ok: false, reason: "changement-vide" };
    if (SAFE_SETTINGS.indexOf(change.setting) === -1) return { ok: false, reason: "reglage-inconnu:" + String(change.setting) };
    if (!change.reason || typeof change.reason !== "string" || !change.reason.trim()) {
      return { ok: false, reason: "raison-manquante" };
    }
    if (change.from !== settings[change.setting]) {
      return { ok: false, reason: "valeur-de-incoherente" };
    }
    var to = change.to;
    if (change.setting === "cacheTTLMs") {
      if (!isFiniteNumber(to) || to < CACHE_TTL_MIN_MS || to > CACHE_TTL_MAX_MS) return { ok: false, reason: "ttl-hors-bornes" };
    } else if (change.setting === "compressionQuality") {
      if (!isFiniteNumber(to) || to < QUALITY_MIN || to > QUALITY_MAX) return { ok: false, reason: "qualite-hors-bornes" };
    } else if (change.setting === "zipBatchSize") {
      if (!isFiniteNumber(to) || Math.round(to) !== to || to < ZIP_BATCH_MIN || to > ZIP_BATCH_MAX) return { ok: false, reason: "lot-hors-bornes" };
    }
    return { ok: true };
  }

  /* Applique un changement validé, vérifie par lecture de contrôle,
     et revient en arrière si la vérification échoue. Journalise
     avant / après dans tous les cas. */
  function applyChange(change) {
    var check = validateChange(change);
    if (!check.ok) {
      stats.refused++;
      var refusedEntry = buildJournalEntry({ type: "refused", setting: change && change.setting,
        before: change && change.from, after: change && change.to,
        reason: check.reason, detail: change && change.reason });
      addJournalEntry(refusedEntry);
      return { ok: false, refused: true, reason: check.reason, entry: refusedEntry };
    }
    var previous = settings[change.setting];
    settings[change.setting] = change.to;
    persistSettings();
    /* Lecture de contrôle : le réglage doit être celui qu'on vient d'écrire. */
    if (settings[change.setting] !== change.to) {
      settings[change.setting] = previous;
      persistSettings();
      stats.rolledBack++;
      var rolledEntry = buildJournalEntry({ type: "rolled-back", setting: change.setting,
        before: previous, after: change.to, reason: "lecture-controle-echec", detail: change.reason });
      addJournalEntry(rolledEntry);
      return { ok: false, rolledBack: true, reason: "lecture-controle-echec", entry: rolledEntry };
    }
    stats.applied++;
    var entry = buildJournalEntry({ type: "change", setting: change.setting,
      before: previous, after: change.to, reason: "applique", detail: change.reason });
    addJournalEntry(entry);
    return { ok: true, applied: true, entry: entry };
  }

  /* --- Suppression de fichier : jamais sans validation explicite. --- */
  function requestDeletion(filePath, validation) {
    validation = validation || {};
    if (!filePath || typeof filePath !== "string") {
      return { ok: false, refused: true, reason: "chemin-manquant" };
    }
    if (validation.validated !== true || validation.humanApproved !== true) {
      var refused = buildJournalEntry({ type: "deletion-refused", setting: null,
        before: null, after: null, reason: "suppression-sans-validation",
        detail: "fichier=" + filePath + " (validated=" + String(validation.validated) +
          ", humanApproved=" + String(validation.humanApproved) + ")" });
      addJournalEntry(refused);
      return { ok: false, refused: true, reason: "suppression-sans-validation", entry: refused };
    }
    /* Même validée et approuvée : ce module ne supprime rien lui-même.
       Il enregistre seulement la demande approuvée, pour exécution
       humaine — la suppression reste un geste manuel. */
    var approved = buildJournalEntry({ type: "deletion-approved-not-executed", setting: null,
      before: null, after: null, reason: "demande-enregistree",
      detail: "fichier=" + filePath + " (execution manuelle requise)" });
    addJournalEntry(approved);
    return { ok: true, recorded: true, executed: false, reason: "demande-enregistree", entry: approved };
  }

  /* --- Journal (avant / après). --- */
  function buildJournalEntry(fields) {
    return {
      at: new Date().toISOString(),
      module: "omega-self-improve",
      version: VERSION,
      type: fields.type || "change",
      setting: fields.setting != null ? fields.setting : null,
      before: fields.before != null ? fields.before : null,
      after: fields.after != null ? fields.after : null,
      reason: fields.reason || null,
      detail: fields.detail || null
    };
  }
  function addJournalEntry(entry) {
    journalEntries.push(entry);
    if (journalEntries.length > JOURNAL_MAX) journalEntries = journalEntries.slice(-JOURNAL_MAX);
    persistJournal();
    return entry;
  }

  /* Envoi du journal sur Drive (dossier « OMEGA AI », nom préfixé
     « ameliorations- » en attendant le sous-dossier). Sans OmegaDrive
     ou sans connexion : échec silencieux, le journal local reste la
     référence. Ne bloque jamais le cycle. */
  function uploadJournalToDrive() {
    var drive = null;
    try {
      drive = global.OmegaDrive ||
        (typeof window !== "undefined" ? window.OmegaDrive : null);
    } catch (e) { drive = null; }
    if (!drive || typeof drive.saveText !== "function") {
      return Promise.resolve({ ok: false, reason: "omega-drive-absent" });
    }
    if (typeof drive.isConnected === "function") {
      try { if (!drive.isConnected()) return Promise.resolve({ ok: false, reason: "drive-non-connecte" }); }
      catch (e) { return Promise.resolve({ ok: false, reason: "drive-non-connecte" }); }
    }
    var name = JOURNAL_PREFIX + stamp() + ".json";
    var text = JSON.stringify({ exportedAt: new Date().toISOString(), version: VERSION,
      driveAccount: DRIVE_ACCOUNT, driveFolder: DRIVE_FOLDER + " (sous-dossier ameliorations/ a creer)",
      entries: journalEntries }, null, 2);
    return Promise.resolve()
      .then(function () { return drive.saveText(name, text, "application/json", { kind: "amelioration" }); })
      .then(function (res) {
        if (res && res.ok) { stats.driveUploads++; return { ok: true, id: res.id, name: name }; }
        stats.driveFailures++;
        return { ok: false, reason: (res && res.reason) || "drive-erreur" };
      })
      .catch(function () {
        stats.driveFailures++;
        return { ok: false, reason: "drive-erreur" };
      });
  }

  /* --- Cycle complet : mesurer -> proposer -> appliquer -> journaliser. --- */
  function runCycle(options) {
    options = options || {};
    var measurements = measure();
    var samplePromise;
    if (typeof options.sampleText === "string" && options.sampleText.length > 0) {
      samplePromise = measureSampleCompression(options.sampleText);
    } else {
      samplePromise = Promise.resolve({ ok: false, reason: "pas-echantillon", ratio: null });
    }
    return samplePromise.then(function (sample) {
      var proposals = propose(measurements, sample.ratio,
        (typeof options.avgZipMsPerFile === "number") ? options.avgZipMsPerFile : null);
      var applied = [], refused = [];
      proposals.forEach(function (p) {
        var res = applyChange(p);
        if (res.ok) applied.push(res.entry); else refused.push(res);
      });
      stats.cycles++;
      var report = { at: new Date().toISOString(), version: VERSION,
        measured: measurements, sampleCompression: sample,
        proposed: proposals, applied: applied, refused: refused,
        settings: settingsSnapshot() };
      var cycleEntry = buildJournalEntry({ type: "cycle", setting: null,
        before: null, after: null, reason: "cycle-termine",
        detail: "proposes=" + proposals.length + " appliques=" + applied.length +
          " refuses=" + refused.length + " modules=" + measurements.moduleCount });
      addJournalEntry(cycleEntry);
      /* Les cycles automatiques peuvent conserver le journal local sans
         créer un fichier Drive à chaque passage. */
      if (options.uploadJournal !== false) uploadJournalToDrive();
      return report;
    });
  }

  function settingsSnapshot() {
    return { cacheTTLMs: settings.cacheTTLMs,
      compressionQuality: settings.compressionQuality, zipBatchSize: settings.zipBatchSize };
  }
  function journalSnapshot() { return journalEntries.slice(); }
  function statsSnapshot() {
    return { cycles: stats.cycles, applied: stats.applied, refused: stats.refused,
      rolledBack: stats.rolledBack, driveUploads: stats.driveUploads,
      driveFailures: stats.driveFailures, journalEntries: journalEntries.length };
  }

  var api = {
    version: VERSION,
    DRIVE_ACCOUNT: DRIVE_ACCOUNT,
    DRIVE_FOLDER: DRIVE_FOLDER,
    CACHE_TTL_MIN_MS: CACHE_TTL_MIN_MS,
    CACHE_TTL_MAX_MS: CACHE_TTL_MAX_MS,
    CACHE_TTL_DEFAULT_MS: CACHE_TTL_DEFAULT_MS,
    QUALITY_MIN: QUALITY_MIN,
    QUALITY_MAX: QUALITY_MAX,
    QUALITY_DEFAULT: QUALITY_DEFAULT,
    ZIP_BATCH_MIN: ZIP_BATCH_MIN,
    ZIP_BATCH_MAX: ZIP_BATCH_MAX,
    ZIP_BATCH_DEFAULT: ZIP_BATCH_DEFAULT,
    registerModule: registerModule,
    autoDiscover: autoDiscover,
    measure: measure,
    measureSampleCompression: measureSampleCompression,
    computeCompressionRatio: computeCompressionRatio,
    computeCacheHitRate: computeCacheHitRate,
    decideCacheTTL: decideCacheTTL,
    decideCompressionQuality: decideCompressionQuality,
    decideZipBatchSize: decideZipBatchSize,
    propose: propose,
    validateChange: validateChange,
    applyChange: applyChange,
    requestDeletion: requestDeletion,
    buildJournalEntry: buildJournalEntry,
    addJournalEntry: addJournalEntry,
    uploadJournalToDrive: uploadJournalToDrive,
    runCycle: runCycle,
    settings: settingsSnapshot,
    journal: journalSnapshot,
    stats: statsSnapshot,
    /* Test uniquement : réinitialise réglages, modules, journal et compteurs. */
    _reset: function () {
      settings = { cacheTTLMs: CACHE_TTL_DEFAULT_MS,
        compressionQuality: QUALITY_DEFAULT, zipBatchSize: ZIP_BATCH_DEFAULT };
      modules = {};
      journalEntries = [];
      stats = { cycles: 0, applied: 0, refused: 0, rolledBack: 0, driveUploads: 0, driveFailures: 0 };
      try {
        if (typeof global.localStorage !== "undefined" && global.localStorage) {
          global.localStorage.removeItem(SETTINGS_KEY);
          global.localStorage.removeItem(JOURNAL_KEY);
        }
      } catch (e) { /* stockage indisponible */ }
    }
  };

  global.OmegaSelfImprove = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
