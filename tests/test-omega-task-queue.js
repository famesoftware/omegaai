#!/usr/bin/env node
/* OMEGA AI — File de tâches autonome : tests (9 déc. 2026, Steve).
   Lot 3/4 du travail autonome OMEGA AI (omega-task-queue.js v1.0.0).
   Usage : node tests/test-omega-task-queue.js
   Zéro réseau, zéro clé, zéro secret. Le module est chargé dans une
   vm avec une doublure de localStorage pour tester priorités, FIFO,
   tentatives, délais, escalade Kit2 puis Steve, persistance et
   exécution une par une. */
"use strict";
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const vm = require("vm");

let n = 0;
function ok(cond, msg) { n++; assert(cond, msg); }

function findFirst(cands) {
  for (const c of cands) {
    const p = path.join(__dirname, ...c);
    if (fs.existsSync(p)) return p;
  }
  return null;
}

const modPath = findFirst([
  ["..", "assets", "js", "omega-task-queue.js"],
  ["..", "..", "assets", "js", "omega-task-queue.js"]
]);
assert(modPath, "omega-task-queue.js introuvable depuis " + __dirname);
const src = fs.readFileSync(modPath, "utf8");

/* --- 1. Statique : aucun réseau direct, aucun secret, 3 tentatives. --- */
ok(!/fetch\s*\(|XMLHttpRequest|WebSocket/.test(src), "task-queue : appel réseau direct présent — refusé");
ok(!/client_secret|ghp_|github_pat|mot-de-passe-en-dur|api[_-]?key\s*[:=]\s*["'][A-Za-z0-9]/.test(src),
  "task-queue : motif de secret présent — refusé");
ok(src.includes('VERSION = "1.0.0"'), "task-queue : version 1.0.0 absente");
ok(src.includes("famesoftwaresupport@gmail.com"), "task-queue : compte Drive désigné absent");
ok(src.includes("MAX_ATTEMPTS = 3"), "task-queue : 3 tentatives max absentes");
ok(src.includes('"kit2"') && src.includes('"steve"'), "task-queue : escalade Kit2 puis Steve absente");
ok(src.includes("omega-task-queue-v1"), "task-queue : clé localStorage absente");
ok(src.includes("indexedDB"), "task-queue : IndexedDB absente");

/* --- Contexte vm : doublure localStorage. --- */
function makeStore() {
  const data = {};
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
    removeItem: (k) => { delete data[k]; }
  };
}
function makeSandbox() {
  const store = makeStore();
  const sandbox = {
    console,
    localStorage: store,
    setInterval: global.setInterval,
    clearInterval: global.clearInterval,
    module: { exports: {} },
    _store: store
  };
  sandbox.window = undefined;
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox, { filename: "omega-task-queue.js" });
  return { api: sandbox.module.exports, sandbox };
}

const { api: TQ } = makeSandbox();
ok(TQ.version === "1.0.0", "version exposée = 1.0.0");
ok(TQ.MAX_ATTEMPTS === 3, "3 tentatives max exposées");
ok(TQ.TICK_MS === 5000, "battement = 5 s");

/* --- 2. Validation des tâches (dont refus des secrets). --- */
ok(TQ.validateTask({ type: "x", title: "y", priority: "P1" }).ok, "tâche valide acceptée");
ok(!TQ.validateTask(null).ok, "tâche vide refusée");
ok(!TQ.validateTask({ title: "y", priority: "P1" }).ok, "type manquant refusé");
ok(!TQ.validateTask({ type: "x", priority: "P1" }).ok, "titre manquant refusé");
ok(!TQ.validateTask({ type: "x", title: "y", priority: "P9" }).ok, "priorité invalide refusée");
ok(!TQ.validateTask({ type: "x", title: "y", priority: "P1", payload: "texte" }).ok, "payload non objet refusé");
ok(!TQ.validateTask({ type: "x", title: "y", priority: "P1", payload: { password: "abc" } }).ok,
  "secret password dans le payload refusé");
ok(!TQ.validateTask({ type: "x", title: "y", priority: "P1", payload: { api_key: "abc" } }).ok,
  "secret api_key dans le payload refusé");
ok(!TQ.validateTask({ type: "x", title: "y", priority: "P1", payload: { nested: { token: "abc" } } }).ok,
  "secret imbriqué dans le payload refusé");
ok(TQ.validateTask({ type: "x", title: "y", priority: "P1", payload: { file: "a.json", size: 12 } }).ok,
  "payload sans secret accepté");

/* --- 3. Tri : priorité puis FIFO. --- */
const sorted = TQ.sortTasks([
  { id: "c", priority: "P2", createdAt: 100 },
  { id: "a", priority: "P0", createdAt: 300 },
  { id: "b", priority: "P1", createdAt: 200 },
  { id: "d", priority: "P0", createdAt: 100 }
]);
ok(sorted.map((t) => t.id).join(",") === "d,a,b,c", "tri P0 avant P1 avant P2, FIFO à priorité égale");
const sameMs = TQ.sortTasks([
  { id: "z", priority: "P1", createdAt: 500, seq: 2 },
  { id: "y", priority: "P1", createdAt: 500, seq: 1 },
  { id: "x", priority: "P1", createdAt: 500, seq: 0 }
]);
ok(sameMs.map((t) => t.id).join(",") === "x,y,z", "FIFO déterministe même quand createdAt est identique (seq)");

/* --- 4. Délais et tentatives. --- */
ok(TQ.nextBackoffMs(0) === 1000, "délai tentative 0 = 1 s");
ok(TQ.nextBackoffMs(1) === 2000, "délai tentative 1 = 2 s");
ok(TQ.nextBackoffMs(2) === 4000, "délai tentative 2 = 4 s");
ok(TQ.nextBackoffMs(10) === 60000, "délai plafonné à 60 s");
ok(TQ.shouldRetry({ attempts: 0 }) === true, "retentative à 0 essai");
ok(TQ.shouldRetry({ attempts: 2 }) === true, "retentative à 2 essais");
ok(TQ.shouldRetry({ attempts: 3 }) === false, "plus de retentative à 3 essais");
ok(TQ.escalationTarget(0) === null, "niveau 0 : pas d'escalade");
ok(TQ.escalationTarget(1) === "kit2", "niveau 1 : escalade Kit2");
ok(TQ.escalationTarget(2) === "steve", "niveau 2 : escalade Steve");

/* --- 5. Sérialisation. --- */
const sample = [{ id: "t-1", type: "x", title: "y", priority: "P1", status: "queued", attempts: 0 }];
const round = TQ.deserialize(TQ.serialize(sample));
ok(round.length === 1 && round[0].id === "t-1", "sérialisation aller-retour");
ok(TQ.deserialize("pas-du-json").length === 0, "désérialisation invalide = file vide");
ok(TQ.deserialize("").length === 0, "désérialisation vide = file vide");

/* --- 6. Mise en file + persistance localStorage. --- */
TQ._reset();
let enq = TQ.enqueue({ type: "amelioration", title: "Mesurer le cache", priority: "P1", payload: { module: "fame-cache.js" } });
ok(enq.ok && enq.task.status === "queued", "tâche mise en file");
ok(enq.task.attempts === 0 && enq.task.maxAttempts === 3 && enq.task.escalationLevel === 0, "tâche : défauts corrects");
ok(TQ.enqueue({ type: "x", title: "y", priority: "P9" }).ok === false, "tâche invalide refusée en file");
ok(TQ.enqueue({ type: "x", title: "y", priority: "P1", payload: { pin: "1234" } }).ok === false,
  "tâche avec secret refusée en file");
ok(TQ.counts().queued === 1 && TQ.counts().total === 1, "compteurs : 1 en attente");
(async () => {
  const { api: Q, sandbox } = makeSandbox();
  Q._reset();
  Q.enqueue({ type: "ok", title: "Tache A", priority: "P2" });
  const raw = sandbox._store.data["omega-task-queue-v1"];
  ok(typeof raw === "string" && raw.includes("Tache A"), "file persistée dans localStorage");
  ok(Q.counts().queued === 1 && Q.counts().total === 1, "compteurs : 1 en attente");

  /* --- 7. Exécution : succès, échec, gestionnaire manquant, file vide. --- */
  Q.registerHandler("ok", () => Promise.resolve("fait"));
  Q.registerHandler("ko", () => Promise.reject(new Error("panne")));
  const r1 = await Q.runNext();
  ok(r1.ok && r1.task.status === "done", "tâche réussie -> done");
  ok(Q.counts().done === 1, "compteur done = 1");
  const rEmpty = await Q.runNext();
  ok(!rEmpty.ok && rEmpty.reason === "file-vide", "file vide signalée");
  Q.enqueue({ type: "sans-gestionnaire", title: "Orpheline", priority: "P1" });
  const rNoHandler = await Q.runNext();
  ok(!rNoHandler.ok && rNoHandler.reason === "gestionnaire-manquant", "gestionnaire manquant signalé");
  ok(rNoHandler.task.status === "failed", "tâche sans gestionnaire -> failed");

  /* --- 8. Une seule tâche à la fois. --- */
  Q._reset();
  Q.registerHandler("lent", () => new Promise((res) => setTimeout(res, 50)));
  Q.enqueue({ type: "lent", title: "Lente 1", priority: "P1" });
  Q.enqueue({ type: "lent", title: "Lente 2", priority: "P1" });
  const p1 = Q.runNext();
  const p2 = await Q.runNext();
  ok(p2.ok === false && p2.reason === "deja-en-cours", "deuxième exécution refusée pendant la première");
  const done1 = await p1;
  ok(done1.ok, "première tâche lente terminée");
  const done2 = await Q.runNext();
  ok(done2.ok && done2.task.title === "Lente 2", "deuxième tâche exécutée après la première");

  /* --- 9. 3 échecs -> escalade Kit2, puis remise en file -> escalade Steve. --- */
  Q._reset();
  let escalations = [];
  Q.setOnEscalate((d) => escalations.push(d));
  Q.registerHandler("ko", () => Promise.reject(new Error("panne")));
  Q.enqueue({ type: "ko", title: "Toujours en panne", priority: "P0" });
  let last;
  for (let i = 0; i < 3; i++) {
    last = await Q.runNext();
    if (i < 2) {
      ok(!last.ok && last.reason === "echec-tentative-" + (i + 1), "échec tentative " + (i + 1) + " -> remise en file");
      const t = Q.getTask(last.task.id);
      t.nextAttemptAt = Date.now() - 1; /* simule l'écoulement du délai */
    }
  }
  ok(!last.ok && last.reason === "escalade-kit2", "3e échec -> escalade Kit2");
  ok(last.task.status === "escalated" && last.task.escalationLevel === 1, "tâche escaladée niveau 1");
  ok(escalations.length === 1 && escalations[0].target === "kit2", "rappel d'escalade Kit2 appelé");
  ok(Q.counts().escalated === 1, "compteur escalated = 1");

  const rq = Q.requeue(last.task.id);
  ok(rq.ok && rq.task.status === "queued" && rq.task.attempts === 0, "remise en file après escalade");
  ok(rq.task.escalationLevel === 1, "niveau d'escalade conservé après remise en file");
  for (let i = 0; i < 3; i++) {
    last = await Q.runNext();
    if (i < 2) {
      const t = Q.getTask(last.task.id);
      t.nextAttemptAt = Date.now() - 1;
    }
  }
  ok(!last.ok && last.reason === "escalade-steve", "3 nouveaux échecs -> escalade Steve");
  ok(last.task.escalationLevel === 2, "tâche escaladée niveau 2");
  ok(escalations.length === 2 && escalations[1].target === "steve", "rappel d'escalade Steve appelé");
  ok(Q.requeue("id-inexistant").ok === false, "remise en file d'une tâche inconnue refusée");
  ok(Q.removeTask(last.task.id).ok === true, "suppression manuelle d'une tâche escaladée possible");
  ok(Q.removeTask("id-inexistant").ok === false, "suppression d'une tâche inconnue refusée");

  /* --- 10. nextTask respecte le délai de nouvelle tentative. --- */
  Q._reset();
  Q.enqueue({ type: "x", title: "Plus tard", priority: "P0" });
  const only = Q.list()[0];
  only.nextAttemptAt = Date.now() + 60000;
  ok(Q.nextTask(Q.list()) === null, "tâche en délai d'attente non choisie");
  only.nextAttemptAt = Date.now() - 1;
  ok(Q.nextTask(Q.list()) !== null, "tâche dont le délai est écoulé choisie");

  /* --- 11. Purge : les tâches terminées partent au-delà de 200, jamais les en attente. --- */
  Q._reset();
  Q.registerHandler("ok", () => Promise.resolve());
  Q.enqueue({ type: "ok", title: "A terminer", priority: "P1" });
  await Q.runNext();
  ok(Q.counts().done === 1, "1 tâche terminée avant purge");
  for (let i = 0; i < 201; i++) Q.enqueue({ type: "ok", title: "File " + i, priority: "P2" });
  ok(Q.counts().done === 0, "la tâche terminée a été purgée");
  ok(Q.counts().queued === 201 && Q.counts().total === 201,
    "aucune tâche en attente purgée : 201 en file (la terminée retirée, les 201 gardées)");

  /* --- 12. start / stop / tick / sauvegarde Drive sans connexion. --- */
  Q._reset();
  const started = Q.start();
  ok(started.ok && Q.isStarted(), "démarrage du battement");
  ok(Q.start().alreadyRunning === true, "double démarrage signalé");
  const stopped = Q.stop();
  ok(stopped.ok && !Q.isStarted(), "arrêt du battement");
  const tickEmpty = await Q.tick();
  ok(!tickEmpty.ok && tickEmpty.reason === "file-vide", "tick sur file vide");
  const backup = await Q.backupToDrive();
  ok(backup.ok === false && backup.reason === "omega-drive-absent", "sauvegarde Drive sans OmegaDrive = échec silencieux documenté");
  ok(Q.stats().counts.total === 0, "statistiques exposées");

  console.log("test-omega-task-queue.js : " + n + "/" + n + " tests OK");
})().catch((err) => { console.error("ECHEC :", err); process.exit(1); });
