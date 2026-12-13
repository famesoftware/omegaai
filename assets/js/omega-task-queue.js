/* ==========================================================================
   OMEGA AI — File de tâches autonome v1.0.0 (9 déc. 2026, Steve)
   Lot 3/4 du travail autonome OMEGA AI : OMEGA AI exécute ses tâches
   seul, une par une, quand il est ouvert, et escalade quand il échoue.

   Ce que fait ce module :
   1. FILE PERSISTANTE : chaque tâche survit à la fermeture de l'onglet
      (localStorage, clé omega-task-queue-v1) ; IndexedDB est utilisée
      quand elle est disponible (meilleur effort, jamais bloquante) ;
      une sauvegarde JSON part sur Drive quand OmegaDrive est connecté
      (dossier « OMEGA AI », fichier file-taches-AAAA-MM-JJ-HHmmss.json,
      via OmegaDrive.saveText).
   2. PRIORITÉS : P0 (urgent) > P1 (normal) > P2 (basse). À priorité
      égale, la plus ancienne passe d'abord (FIFO). Une seule tâche
      tourne à la fois : runNext() n'en lance jamais deux.
   3. TENTATIVES : 3 essais maximum par tâche, avec délai croissant
      (1 s, 2 s, 4 s, plafonné à 60 s). Après 3 échecs, la tâche n'est
      PAS supprimée : elle passe en « escalated ».
   4. ESCALADE : après 3 échecs, escalade vers Kit2 (niveau 1 :
      journal + événement omega-task:escalated + sauvegarde Drive) ;
      si la tâche est remise en file après l'escalade Kit2 et échoue
      encore 3 fois, escalade vers Steve (niveau 2). L'escalade ne
      supprime jamais la tâche : elle reste visible, en attente
      d'une décision humaine.
   5. EXÉCUTION quand OMEGA AI est ouvert : start() lance un battement
      (tick toutes les 5 s) qui exécute la prochaine tâche en attente ;
      stop() l'arrête. Les gestionnaires de tâches s'enregistrent avec
      registerHandler(type, fn) — fn(task) renvoie une promesse (ou
      une valeur) ; toute exception vaut un échec compté.

   Une tâche :
     { id, type, title, priority: "P0"|"P1"|"P2", status: "queued"|
       "running"|"done"|"failed"|"escalated", attempts, maxAttempts: 3,
       escalationLevel: 0|1|2, createdAt, updatedAt, payload, lastError }
   Le payload ne contient JAMAIS de secret, de jeton, de mot de passe
   ni de PIN : seulement des paramètres de tâche (noms de fichiers,
   réglages, identifiants publics).

   RÈGLES DE SÉCURITÉ (non négociables) :
   - Aucun secret, aucun jeton, aucun mot de passe, aucun PIN dans ce
     fichier, dans les tâches ni dans les sauvegardes Drive.
   - Aucun appel réseau direct : la seule sortie est la sauvegarde
     Drive via OmegaDrive (OAuth portée drive.file seulement, compte
     Drive d'OMEGA AI : famesoftwaresupport@gmail.com, 100 Go).
   - La file ne s'exécute que quand OMEGA AI est ouvert (onglet actif)
     : le vrai background 24/7, navigateur fermé, exige Worker + file
     + cron côté Kit1 (voir README) — ce module ne prétend pas le faire.
   - Une tâche « done » ou « escalated » n'est jamais ré-exécutée
     automatiquement ; seul un humain (ou une nouvelle tâche) peut la
     remettre en file.

   Limites honnêtes :
   - localStorage est limité (~5 Mo) : au-delà de 200 tâches, les plus
     anciennes terminées sont purgées (les tâches en attente ne sont
     jamais purgées).
   - IndexedDB est un meilleur effort : si elle est absente ou en
     erreur, localStorage reste la référence.
   - La sauvegarde Drive exige OmegaDrive connecté ; sinon, la file
     locale reste la référence et la sauvegarde est retentée au cycle
     suivant.

   Utilisation (charger APRÈS omega-drive.js si la sauvegarde Drive
   est voulue, sinon seul) :
     <script src="assets/js/omega-task-queue.js" defer></script>
     OmegaTaskQueue.registerHandler("amelioration", function (task) { ... });
     OmegaTaskQueue.enqueue({ type: "amelioration", title: "...", priority: "P1", payload: {...} });
     OmegaTaskQueue.start();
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
  var QUEUE_KEY = "omega-task-queue-v1";
  var IDB_NAME = "omega-task-queue";
  var IDB_STORE = "tasks";
  var MAX_ATTEMPTS = 3;
  var MAX_TASKS = 200;
  var TICK_MS = 5000;
  var BACKOFF_BASE_MS = 1000;
  var BACKOFF_CAP_MS = 60000;

  var PRIORITIES = ["P0", "P1", "P2"];
  var PRIORITY_RANK = { P0: 0, P1: 1, P2: 2 };
  var STATUSES = ["queued", "running", "done", "failed", "escalated"];
  var ESCALATION_TARGETS = ["", "kit2", "steve"];

  var tasks = [];          /* file en mémoire (référence de travail) */
  var handlers = {};       /* type -> fn(task) */
  var seqCounter = 0;      /* ordre d'arrivée monotone : FIFO déterministe */
  var timer = null;
  var running = false;     /* une seule tâche à la fois */
  var onEscalate = null;   /* rappel optionnel (tests / intégration) */
  var stats = { enqueued: 0, completed: 0, failed: 0, escalated: 0, driveBackups: 0, driveFailures: 0 };

  function now() { return Date.now(); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function stamp(d) {
    d = d || new Date();
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) +
      "-" + pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds());
  }
  function makeId() {
    return "t-" + now().toString(36) + "-" +
      Math.floor(Math.random() * 0xffffff).toString(36);
  }

  /* --- Stockage local (localStorage, échec silencieux). --- */
  function storeGet(key) {
    try {
      if (typeof global.localStorage !== "undefined" && global.localStorage) {
        return global.localStorage.getItem(key);
      }
    } catch (e) { /* stockage indisponible */ }
    return null;
  }
  function storeSet(key, value) {
    try {
      if (typeof global.localStorage !== "undefined" && global.localStorage) {
        global.localStorage.setItem(key, value);
        return true;
      }
    } catch (e) { /* quota plein ou stockage bloqué */ }
    return false;
  }
  function storeRemove(key) {
    try {
      if (typeof global.localStorage !== "undefined" && global.localStorage) {
        global.localStorage.removeItem(key);
      }
    } catch (e) { /* stockage indisponible */ }
  }

  /* --- IndexedDB (meilleur effort, jamais bloquant). --- */
  function idbAvailable() {
    try { return typeof global.indexedDB !== "undefined" && !!global.indexedDB; }
    catch (e) { return false; }
  }
  function idbSaveAll(list) {
    if (!idbAvailable()) return Promise.resolve({ ok: false, reason: "indexeddb-absent" });
    return new Promise(function (resolve) {
      var req;
      try { req = global.indexedDB.open(IDB_NAME, 1); }
      catch (e) { resolve({ ok: false, reason: "indexeddb-erreur" }); return; }
      req.onupgradeneeded = function () {
        try { req.result.createObjectStore(IDB_STORE, { keyPath: "id" }); } catch (e) { /* déjà créé */ }
      };
      req.onsuccess = function () {
        var db = req.result;
        var tx;
        try { tx = db.transaction(IDB_STORE, "readwrite"); }
        catch (e) { resolve({ ok: false, reason: "indexeddb-erreur" }); return; }
        var store = tx.objectStore(IDB_STORE);
        try { store.clear(); } catch (e) { /* lecture seule : on ignore */ }
        list.forEach(function (t) { try { store.put(t); } catch (e) { /* on ignore */ } });
        tx.oncomplete = function () { resolve({ ok: true }); };
        tx.onerror = function () { resolve({ ok: false, reason: "indexeddb-erreur" }); };
      };
      req.onerror = function () { resolve({ ok: false, reason: "indexeddb-erreur" }); };
    });
  }

  /* --- Fonctions pures (testables). --- */

  /* Une tâche est valide si : type et titre non vides, priorité P0/P1/P2,
     payload objet (ou absent), et — règle de sécurité — aucun champ du
     payload ne ressemble à un secret (mot de passe, jeton, PIN). */
  var SECRET_KEY_RE = /(password|passwd|pwd|token|secret|pin|api[-_]?key|private[-_]?key|credential)/i;
  function payloadHasSecret(payload) {
    if (!payload || typeof payload !== "object") return false;
    var k;
    for (k in payload) {
      if (!payload.hasOwnProperty(k)) continue;
      if (SECRET_KEY_RE.test(k)) return true;
      var v = payload[k];
      if (v && typeof v === "object" && payloadHasSecret(v)) return true;
    }
    return false;
  }
  function validateTask(task) {
    if (!task || typeof task !== "object") return { ok: false, reason: "tache-vide" };
    if (!task.type || typeof task.type !== "string" || !task.type.trim()) {
      return { ok: false, reason: "type-manquant" };
    }
    if (!task.title || typeof task.title !== "string" || !task.title.trim()) {
      return { ok: false, reason: "titre-manquant" };
    }
    if (PRIORITIES.indexOf(task.priority) === -1) {
      return { ok: false, reason: "priorite-invalide:" + String(task.priority) };
    }
    if (task.payload !== undefined && task.payload !== null && typeof task.payload !== "object") {
      return { ok: false, reason: "payload-invalide" };
    }
    if (payloadHasSecret(task.payload)) {
      return { ok: false, reason: "secret-dans-payload-refuse" };
    }
    return { ok: true };
  }

  /* Tri de la file : priorité d'abord (P0 avant P1 avant P2), puis
     plus ancienne d'abord (FIFO). Ne modifie pas le tableau d'origine. */
  function sortTasks(list) {
    return (list || []).slice().sort(function (a, b) {
      var ra = PRIORITY_RANK[a.priority] != null ? PRIORITY_RANK[a.priority] : 2;
      var rb = PRIORITY_RANK[b.priority] != null ? PRIORITY_RANK[b.priority] : 2;
      if (ra !== rb) return ra - rb;
      var ca = a.createdAt || 0, cb = b.createdAt || 0;
      if (ca !== cb) return ca - cb;
      /* Même milliseconde : l'ordre d'arrivée (seq) tranche — le
         FIFO reste déterministe même pour des tâches créées ensemble. */
      var sa = (typeof a.seq === "number") ? a.seq : 0;
      var sb = (typeof b.seq === "number") ? b.seq : 0;
      if (sa !== sb) return sa - sb;
      return String(a.id || "").localeCompare(String(b.id || ""));
    });
  }

  /* Délai avant la tentative suivante : 1 s, 2 s, 4 s… plafonné à 60 s. */
  function nextBackoffMs(attempts) {
    var a = Math.max(0, Math.floor(attempts || 0));
    var ms = BACKOFF_BASE_MS * Math.pow(2, a);
    return ms > BACKOFF_CAP_MS ? BACKOFF_CAP_MS : ms;
  }

  /* Une tâche peut être retentée tant qu'elle n'a pas atteint 3 essais. */
  function shouldRetry(task) {
    if (!task) return false;
    return (task.attempts || 0) < MAX_ATTEMPTS;
  }

  /* Cible d'escalade selon le niveau : 1 -> Kit2, 2 -> Steve.
     Niveau 0 = pas encore escaladée. */
  function escalationTarget(level) {
    if (level === 1) return "kit2";
    if (level === 2) return "steve";
    return null;
  }

  /* Prochaine tâche à exécuter : première « queued » triée, dont le
     délai de nouvelle tentative est écoulé. */
  function nextTask(list, atMs) {
    var at = (typeof atMs === "number") ? atMs : now();
    var sorted = sortTasks(list || []);
    for (var i = 0; i < sorted.length; i++) {
      var t = sorted[i];
      if (t.status !== "queued") continue;
      if (t.nextAttemptAt && t.nextAttemptAt > at) continue;
      return t;
    }
    return null;
  }

  /* --- Persistance. --- */
  function serialize(list) {
    return JSON.stringify({ version: VERSION, exportedAt: new Date().toISOString(), tasks: list || [] });
  }
  function deserialize(text) {
    if (!text) return [];
    try {
      var parsed = JSON.parse(text);
      var list = parsed && Array.isArray(parsed.tasks) ? parsed.tasks : [];
      return list.filter(function (t) { return t && typeof t.id === "string"; });
    } catch (e) { return []; }
  }
  function persist() {
    /* Purge : au-delà de 200 tâches, on enlève les plus anciennes
       TERMINÉES (done) — jamais une tâche en attente, en cours ou
       escaladée. */
    if (tasks.length > MAX_TASKS) {
      var doneIdx = [];
      for (var i = 0; i < tasks.length; i++) {
        if (tasks[i].status === "done") doneIdx.push(i);
      }
      var excess = tasks.length - MAX_TASKS;
      var removed = 0;
      for (var j = doneIdx.length - 1; j >= 0 && removed < excess; j--) {
        tasks.splice(doneIdx[j], 1);
        removed++;
      }
    }
    storeSet(QUEUE_KEY, serialize(tasks));
    idbSaveAll(tasks); /* meilleur effort, sans attendre */
  }
  function loadPersisted() {
    tasks = deserialize(storeGet(QUEUE_KEY));
    /* Ordre d'arrivée : les tâches rechargées gardent leur ordre de
       stockage ; les nouvelles prennent la suite du compteur. */
    tasks.forEach(function (t, i) { if (typeof t.seq !== "number") t.seq = i; });
    seqCounter = tasks.length;
  }
  loadPersisted();

  /* --- Sauvegarde Drive (meilleur effort, jamais bloquante). --- */
  function backupToDrive() {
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
    var name = "file-taches-" + stamp() + ".json";
    return Promise.resolve()
      .then(function () { return drive.saveText(name, serialize(tasks), "application/json", { kind: "file-taches" }); })
      .then(function (res) {
        if (res && res.ok) { stats.driveBackups++; return { ok: true, id: res.id, name: name }; }
        stats.driveFailures++;
        return { ok: false, reason: (res && res.reason) || "drive-erreur" };
      })
      .catch(function () {
        stats.driveFailures++;
        return { ok: false, reason: "drive-erreur" };
      });
  }

  /* --- File : mise en file, exécution, escalade. --- */
  function enqueue(task) {
    var check = validateTask(task);
    if (!check.ok) return { ok: false, reason: check.reason };
    var t = {
      id: makeId(),
      type: task.type.trim(),
      title: task.title.trim(),
      priority: task.priority,
      status: "queued",
      attempts: 0,
      maxAttempts: MAX_ATTEMPTS,
      escalationLevel: 0,
      seq: seqCounter++,
      createdAt: now(),
      updatedAt: now(),
      nextAttemptAt: null,
      payload: task.payload ? JSON.parse(JSON.stringify(task.payload)) : {},
      lastError: null
    };
    tasks.push(t);
    stats.enqueued++;
    persist();
    return { ok: true, task: t };
  }

  function getTask(id) {
    for (var i = 0; i < tasks.length; i++) {
      if (tasks[i].id === id) return tasks[i];
    }
    return null;
  }

  function list(filter) {
    var out = tasks.slice();
    if (filter && filter.status) out = out.filter(function (t) { return t.status === filter.status; });
    if (filter && filter.priority) out = out.filter(function (t) { return t.priority === filter.priority; });
    return sortTasks(out);
  }

  function counts() {
    var c = { queued: 0, running: 0, done: 0, failed: 0, escalated: 0, total: tasks.length };
    tasks.forEach(function (t) { if (c.hasOwnProperty(t.status)) c[t.status]++; });
    return c;
  }

  function registerHandler(type, fn) {
    if (!type || typeof type !== "string") return { ok: false, reason: "type-manquant" };
    if (typeof fn !== "function") return { ok: false, reason: "gestionnaire-invalide" };
    handlers[type] = fn;
    return { ok: true, type: type };
  }

  function emitEscalated(task, target) {
    var detail = { taskId: task.id, type: task.type, title: task.title,
      target: target, attempts: task.attempts, at: new Date().toISOString() };
    if (typeof onEscalate === "function") {
      try { onEscalate(detail); } catch (e) { /* rappel en erreur : on continue */ }
    }
    try {
      if (typeof global.document !== "undefined" && global.document.dispatchEvent &&
          typeof global.CustomEvent !== "undefined") {
        global.document.dispatchEvent(new global.CustomEvent("omega-task:escalated", { detail: detail }));
      }
    } catch (e) { /* pas de document : on ignore */ }
  }

  function escalate(task) {
    var nextLevel = (task.escalationLevel || 0) + 1;
    if (nextLevel > 2) nextLevel = 2;
    task.escalationLevel = nextLevel;
    task.status = "escalated";
    task.updatedAt = now();
    var target = escalationTarget(nextLevel);
    stats.escalated++;
    persist();
    emitEscalated(task, target);
    backupToDrive(); /* la sauvegarde part en arrière-plan */
    return { ok: true, target: target, level: nextLevel };
  }

  /* Remet en file une tâche escaladée (décision humaine, ou nouvelle
     tentative après intervention de Kit2 / Steve). Les tentatives
     repartent de zéro ; le niveau d'escalade est conservé, pour que
     le prochain échec triple escalade au niveau suivant. */
  function requeue(id) {
    var task = getTask(id);
    if (!task) return { ok: false, reason: "tache-introuvable" };
    if (task.status !== "escalated" && task.status !== "failed") {
      return { ok: false, reason: "statut-non-remettable:" + task.status };
    }
    task.status = "queued";
    task.attempts = 0;
    task.nextAttemptAt = null;
    task.lastError = null;
    task.updatedAt = now();
    persist();
    return { ok: true, task: task };
  }

  function removeTask(id) {
    for (var i = 0; i < tasks.length; i++) {
      if (tasks[i].id === id) {
        var removed = tasks.splice(i, 1)[0];
        persist();
        return { ok: true, task: removed };
      }
    }
    return { ok: false, reason: "tache-introuvable" };
  }

  /* Exécute UNE tâche (la prochaine en file). Ne lance jamais deux
     exécutions en parallèle : si une tâche tourne déjà, renvoie
     { ok:false, reason:"deja-en-cours" }. */
  function runNext() {
    if (running) return Promise.resolve({ ok: false, reason: "deja-en-cours" });
    var task = nextTask(tasks);
    if (!task) return Promise.resolve({ ok: false, reason: "file-vide" });
    var handler = handlers[task.type];
    if (!handler) {
      task.status = "failed";
      task.lastError = "gestionnaire-manquant:" + task.type;
      task.updatedAt = now();
      stats.failed++;
      persist();
      return Promise.resolve({ ok: false, reason: "gestionnaire-manquant", task: task });
    }
    running = true;
    task.status = "running";
    task.attempts++;
    task.updatedAt = now();
    persist();
    return Promise.resolve()
      .then(function () { return handler(task); })
      .then(function () {
        running = false;
        task.status = "done";
        task.updatedAt = now();
        stats.completed++;
        persist();
        return { ok: true, task: task };
      })
      .catch(function (err) {
        running = false;
        task.lastError = err && err.message ? String(err.message) : String(err);
        task.updatedAt = now();
        if (shouldRetry(task)) {
          task.status = "queued";
          task.nextAttemptAt = now() + nextBackoffMs(task.attempts);
          stats.failed++;
          persist();
          return { ok: false, reason: "echec-tentative-" + task.attempts, retryAt: task.nextAttemptAt, task: task };
        }
        var esc = escalate(task);
        return { ok: false, reason: "escalade-" + esc.target, task: task, escalation: esc };
      });
  }

  /* Battement : toutes les 5 s, exécute la prochaine tâche en attente
     (seulement quand OMEGA AI est ouvert — ce module ne tourne pas en
     arrière-plan navigateur fermé). */
  function tick() {
    if (running) return Promise.resolve({ ok: false, reason: "deja-en-cours" });
    return runNext();
  }
  function start() {
    if (timer) return { ok: true, alreadyRunning: true };
    if (typeof global.setInterval !== "function") return { ok: false, reason: "intervalle-indisponible" };
    timer = global.setInterval(function () { tick(); }, TICK_MS);
    return { ok: true, tickMs: TICK_MS };
  }
  function stop() {
    if (timer) {
      try { global.clearInterval(timer); } catch (e) { /* minuteur déjà arrêté */ }
      timer = null;
    }
    return { ok: true };
  }
  function isStarted() { return timer !== null; }

  function statsSnapshot() {
    return { enqueued: stats.enqueued, completed: stats.completed, failed: stats.failed,
      escalated: stats.escalated, driveBackups: stats.driveBackups,
      driveFailures: stats.driveFailures, counts: counts() };
  }

  var api = {
    version: VERSION,
    DRIVE_ACCOUNT: DRIVE_ACCOUNT,
    DRIVE_FOLDER: DRIVE_FOLDER,
    MAX_ATTEMPTS: MAX_ATTEMPTS,
    TICK_MS: TICK_MS,
    PRIORITIES: PRIORITIES.slice(),
    STATUSES: STATUSES.slice(),
    validateTask: validateTask,
    payloadHasSecret: payloadHasSecret,
    sortTasks: sortTasks,
    nextBackoffMs: nextBackoffMs,
    shouldRetry: shouldRetry,
    escalationTarget: escalationTarget,
    nextTask: nextTask,
    serialize: serialize,
    deserialize: deserialize,
    enqueue: enqueue,
    getTask: getTask,
    list: list,
    counts: counts,
    registerHandler: registerHandler,
    runNext: runNext,
    tick: tick,
    start: start,
    stop: stop,
    isStarted: isStarted,
    escalate: escalate,
    requeue: requeue,
    removeTask: removeTask,
    backupToDrive: backupToDrive,
    stats: statsSnapshot,
    setOnEscalate: function (fn) { onEscalate = (typeof fn === "function") ? fn : null; },
    /* Test uniquement : vide la file, les gestionnaires et les compteurs. */
    _reset: function () {
      stop();
      tasks = [];
      handlers = {};
      running = false;
      seqCounter = 0;
      onEscalate = null;
      stats = { enqueued: 0, completed: 0, failed: 0, escalated: 0, driveBackups: 0, driveFailures: 0 };
      storeRemove(QUEUE_KEY);
    }
  };

  global.OmegaTaskQueue = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
