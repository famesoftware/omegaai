/**
 * Kit2 Bridge — v1.0.0 (8 déc. 2026)
 * ---------------------------------------------------------------
 * Connecte Kit2 (l'assistant personnel de Steve, Muse — gratuit)
 * à OMEGA AI, dans les deux sens.
 *
 * Sens 1 — Kit2 → OMEGA AI (EN LIGNE, vérifié le 8 déc. 2026) :
 *   POST https://fame-server.thastevefame.workers.dev/api/omega/ask
 *   Script : ~/workspace/fame-software/kit-omega-direct/ask-omega.py
 *   Testé le 8 déc. 2026 : {"answer":"OK","model":"@cf/meta/llama-3.3-70b-instruct-fp8-fast"}
 *
 * Sens 2 — OMEGA AI → Kit2 (CE MODULE) :
 *   Kit2 est Muse : il n'écoute sur aucun port HTTP, il n'y a donc
 *   PAS d'appel direct possible depuis un navigateur. Le branchement
 *   est une BOÎTE D'ENVOI (outbox) de tâches :
 *     1. L'utilisateur clique « Demander à Kit2 (gratuit) » dans le
 *        widget OMEGA AI (omega-assistant.js v1.0.3).
 *     2. La tâche est envoyée au serveur : POST /api/kit2/tasks
 *        (backend, Kit1 — voir spec-serveur-kit2.md ; en 404 le
 *        8 déc. 2026, donc pas encore en ligne).
 *     3. En attendant le serveur, la tâche est gardée dans la boîte
 *        d'envoi locale (localStorage « kit2-outbox-v1 ») : rien
 *        n'est perdu, Kit2 la récupère dès qu'il se connecte.
 *     4. Kit2 traite la tâche (kit2-omega-tasks.py) et renvoie le
 *        résultat : POST /api/kit2/tasks/:id/result quand la route
 *        existe, sinon le résultat est remis à Steve directement.
 *   Ordre d'escalade : OMEGA AI d'abord, puis Kit2 (gratuit), puis
 *   Steve (compte créateur, bouton « Parler à un humain »).
 *
 * Gratuit : Kit2 ne facture rien, aucune clé API, aucun secret,
 * aucun compte créé, aucun paiement.
 *
 * Statuts d'une tâche Kit2 :
 *   pending → kit2 (chez Kit2) → done (fait) / escalated (vers Steve)
 *
 * Navigateur + Node (tests). Aucune dépendance.
 */
(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Kit2Bridge = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var SERVER = "https://fame-server.thastevefame.workers.dev";
  var TASKS_URL = SERVER + "/api/kit2/tasks";
  var LS_OUTBOX = "kit2-outbox-v1";

  var STATUS = {
    pending: { fr: "À faire", en: "To do" },
    kit2: { fr: "Chez Kit2 (gratuit)", en: "With Kit2 (free)" },
    done: { fr: "Fait par Kit2", en: "Done by Kit2" },
    escalated: { fr: "Escaladé vers Steve", en: "Escalated to Steve" }
  };

  function store() {
    try {
      if (typeof localStorage !== "undefined") return localStorage;
    } catch (e) {}
    return null;
  }

  function newId() {
    return "KIT2-" + Date.now().toString(36).toUpperCase() + "-" +
      Math.floor(Math.random() * 1296).toString(36).toUpperCase();
  }

  /** Crée une tâche Kit2. `context` : { app, lang, source } — jamais de secret. */
  function createTask(question, context) {
    var ctx = context || {};
    return {
      id: newId(),
      question: String(question || "").slice(0, 2000),
      app: ctx.app || "omega-ai",
      lang: ctx.lang || "fr",
      source: ctx.source || "omega-assistant",
      status: "pending",
      created: new Date().toISOString(),
      attempts: 0,
      serverSent: false,
      result: null
    };
  }

  function loadOutbox() {
    var s = store();
    if (!s) return [];
    try { return JSON.parse(s.getItem(LS_OUTBOX) || "[]"); } catch (e) { return []; }
  }

  function saveOutbox(list) {
    var s = store();
    if (!s) return false;
    try { s.setItem(LS_OUTBOX, JSON.stringify(list.slice(0, 50))); return true; }
    catch (e) { return false; }
  }

  function upsertOutbox(task) {
    var list = loadOutbox().filter(function (t) { return t.id !== task.id; });
    list.unshift(task);
    saveOutbox(list);
    return list;
  }

  /** Envoie la tâche au serveur. Résout { sent: true } ou { sent: false, reason }. */
  function sendToServer(task, fetchFn) {
    var f = fetchFn || (typeof fetch !== "undefined" ? fetch : null);
    if (!f) return Promise.resolve({ sent: false, reason: "no-fetch" });
    return f(TASKS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(task)
    }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return { sent: true };
    }).catch(function (err) {
      return { sent: false, reason: String(err && err.message || err) };
    });
  }

  /**
   * Demande à Kit2 : envoie au serveur si possible, sinon garde dans
   * la boîte d'envoi locale. Résout toujours une tâche avec son statut.
   */
  function askKit2(question, context, fetchFn) {
    var task = createTask(question, context);
    task.status = "kit2";
    task.attempts = 1;
    return sendToServer(task, fetchFn).then(function (res) {
      task.serverSent = !!res.sent;
      upsertOutbox(task);
      return { task: task, sent: res.sent, reason: res.reason || null };
    });
  }

  function setStatus(id, status, result) {
    var list = loadOutbox();
    var found = null;
    list.forEach(function (t) {
      if (t.id === id) { t.status = status; if (result !== undefined) t.result = result; found = t; }
    });
    if (found) saveOutbox(list);
    return found;
  }

  function pendingTasks() {
    return loadOutbox().filter(function (t) { return t.status === "pending" || t.status === "kit2"; });
  }

  return {
    version: "1.0.0",
    server: SERVER,
    tasksUrl: TASKS_URL,
    outboxKey: LS_OUTBOX,
    STATUS: STATUS,
    createTask: createTask,
    loadOutbox: loadOutbox,
    upsertOutbox: upsertOutbox,
    sendToServer: sendToServer,
    askKit2: askKit2,
    setStatus: setStatus,
    pendingTasks: pendingTasks
  };
});
