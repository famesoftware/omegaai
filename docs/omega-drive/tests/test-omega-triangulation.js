#!/usr/bin/env node
/* OMEGA AI — Triangulation R2 + Drive + B2 : tests (8 déc. 2026, Steve).
   Chantier C/3 : R2 principal, Drive en repli, B2 en 3e repli, bascule
   automatique (détection d'échec, route la plus rapide, journal local).
   Usage : node docs/omega-drive/tests/test-omega-triangulation.js
   - aucun secret côté client, routes /api/omega/media/b2/* présentes ;
   - capacités : R2 10 Go + Drive 15 Go + B2 10 Go = 35 Go bruts ;
     90 Go effectifs exigent un ratio de compression d'environ 2,6× ;
   - compte Drive désigné : famesofware@gmail.com (orthographe de Steve) ;
   - bascule simulée par échec de route (jambes injectées, fetch simulé),
     jamais par un backend réel. */
"use strict";
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const vm = require("vm");

const ROOT = path.join(__dirname, "..", "..", "..");
const DOCS = path.join(ROOT, "docs", "omega-drive");

let n = 0;
function ok(cond, msg) { n++; assert(cond, msg); }

const triJs = fs.readFileSync(path.join(ROOT, "assets", "js", "omega-triangulation.js"), "utf8");
const driveJs = fs.readFileSync(path.join(ROOT, "assets", "js", "omega-drive.js"), "utf8");

/* --- 1. Statique : aucun secret, bonnes routes, bonnes capacités. --- */
ok(!/b2[_-]?key|B2_KEY|b2[_-]?secret|api[_-]?token|secret/i.test(triJs.replace(/aucun secret/gi, "")),
  "triangulation : un secret semble présent dans le module client");
ok(triJs.includes("/api/omega/media/b2/status"), "triangulation : route B2 status absente");
ok(triJs.includes("/api/omega/media/b2/upload"), "triangulation : route B2 upload absente");
ok(triJs.includes("/api/omega/media/status"), "triangulation : route R2 status absente");
ok(triJs.includes("/api/omega/media/upload"), "triangulation : route R2 upload absente");
ok(triJs.includes("/api/omega/drive/status"), "triangulation : route Drive status absente");
ok(triJs.includes("/api/omega/drive/upload"), "triangulation : route Drive upload absente");
ok(triJs.includes("fame-server.thastevefame.workers.dev"), "triangulation : serveur Fame absent");
ok(triJs.includes("famesofware@gmail.com"), "triangulation : compte Drive OMEGA AI absent");
ok(triJs.includes("omega-triangulation-log-v1"), "triangulation : clé du journal absente");
ok(triJs.includes("OmegaDrive"), "triangulation : ne s'appuie pas sur OmegaDrive");
ok(triJs.includes("RATIO_FOR_90_GB"), "triangulation : ratio 90 Go absent");
ok(driveJs.includes("famesofware@gmail.com"), "omega-drive : compte Drive absent");

/* --- 2. Chargement en machine virtuelle (fetch simulé). --- */
function loadTri(fetchStub, extraGlobals) {
  const sandbox = {
    console: console, setTimeout: setTimeout, clearTimeout: clearTimeout,
    Date: Date, Promise: Promise, JSON: JSON, Math: Math,
    FormData: FormData, Blob: Blob, File: (typeof File !== "undefined" ? File : undefined),
    module: { exports: {} }, window: undefined, document: undefined,
    fetch: fetchStub, atob: function (s) { return Buffer.from(s, "base64").toString("binary"); }
  };
  sandbox.window = sandbox;
  Object.assign(sandbox, extraGlobals || {});
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(triJs, sandbox, { filename: "omega-triangulation.js" });
  return { api: sandbox.module.exports, sandbox: sandbox };
}
function jsonResponse(obj, status) {
  return Promise.resolve({ ok: (status || 200) < 300, status: status || 200,
    json: function () { return Promise.resolve(obj); } });
}
function healthAllUp() {
  return { r2: { available: true, reason: "ok", latencyMs: 120 },
    drive: { available: true, reason: "ok", latencyMs: 300, mode: "serveur" },
    b2: { available: true, reason: "ok", latencyMs: 250 } };
}
function legsOk(fail) {
  const f = fail || {};
  return {
    r2: { probe: function () { return Promise.resolve({ available: true, latencyMs: 10 }); },
      upload: function () {
        return f.r2 ? Promise.resolve({ ok: false, reason: f.r2 })
          : Promise.resolve({ ok: true, url: "https://r2.example/fichier/vous/m1-a.jpg", key: "fichier/vous/m1-a.jpg", size: 100, storage: "r2" });
      } },
    drive: { probe: function () { return Promise.resolve({ available: true, latencyMs: 20 }); },
      upload: function () {
        return f.drive ? Promise.resolve({ ok: false, reason: f.drive })
          : Promise.resolve({ ok: true, url: "https://drive.google.com/file/d/ABC1234567/view", id: "ABC1234567", size: 100, storage: "drive" });
      } },
    b2: { probe: function () { return Promise.resolve({ available: true, latencyMs: 30 }); },
      upload: function () {
        return f.b2 ? Promise.resolve({ ok: false, reason: f.b2 })
          : Promise.resolve({ ok: true, url: "https://b2.example/fichier/vous/m1-a.jpg", key: "fichier/vous/m1-a.jpg", size: 100, storage: "b2" });
      } }
  };
}

(async function () {
  /* Capacités et ratio 90 Go. */
  const T0 = loadTri(function () { return Promise.reject(new Error("pas de réseau")); }).api;
  ok(T0.VERSION === "1.0.0", "version ≠ 1.0.0");
  ok(T0.DRIVE_ACCOUNT === "famesofware@gmail.com", "compte Drive ≠ famesofware@gmail.com");
  const cap = T0.capacityTable();
  ok(cap.r2Bytes === 10 * 1024 * 1024 * 1024, "capacité R2 ≠ 10 Go");
  ok(cap.driveBytes === 15 * 1024 * 1024 * 1024, "capacité Drive ≠ 15 Go");
  ok(cap.b2Bytes === 10 * 1024 * 1024 * 1024, "capacité B2 ≠ 10 Go");
  ok(cap.totalBytes === 35 * 1024 * 1024 * 1024, "total triangulé ≠ 35 Go");
  ok(cap.totalLabel === "35.00 Go", "total labellisé ≠ 35.00 Go : " + cap.totalLabel);
  ok(Math.abs(T0.RATIO_FOR_90_GB - 90 / 35) < 0.001, "ratio 90 Go ≠ 90/35");
  ok(T0.effectiveCapacityGB(2.6) > 90, "capacité effective ratio 2,6 < 90 Go");
  ok(T0.effectiveCapacityGB(2.57) < 90, "capacité effective ratio 2,57 ≥ 90 Go");
  ok(T0.objectKey("fichier", "../evil", "m1", "../../x.jpg").indexOf("..") === -1,
    "objectKey : traversée de chemin possible");

  /* Sonde des 3 routes : R2 + B2 serveur, Drive via navigateur (v2 en 404). */
  const T1 = loadTri(function (url, opts) {
    if (url.indexOf("/api/omega/media/status") !== -1) {
      return jsonResponse({ enabled: true, quotaUsedBytes: 1024, quotaBytes: 10737418240 });
    }
    if (url.indexOf("/api/omega/drive/status") !== -1) return jsonResponse({}, 404);
    if (url.indexOf("/api/omega/media/b2/status") !== -1) {
      return jsonResponse({ enabled: true, quotaUsedBytes: 0, quotaBytes: 10737418240 });
    }
    return jsonResponse({}, 404);
  }, {
    OmegaDrive: {
      getConfig: function () { return Promise.resolve({ enabled: true, clientId: "test.apps.googleusercontent.com" }); },
      isConnected: function () { return true; }
    }
  }).api;
  const h1 = await T1.probeRoutes();
  ok(h1.r2.available === true, "sonde : R2 non détecté activé");
  ok(h1.drive.available === true && h1.drive.mode === "navigateur",
    "sonde : Drive navigateur non détecté (mode : " + (h1.drive && h1.drive.mode) + ")");
  ok(h1.b2.available === true, "sonde : B2 non détecté activé");
  ok(T1.anyAvailable(h1) === true, "anyAvailable : faux avec 3 routes");
  ok(T1.statusLine().indexOf("3/3") !== -1, "statusLine sans 3/3 : " + T1.statusLine());

  /* Sonde : Drive serveur connecté (v2) -> mode serveur. */
  const T1b = loadTri(function (url, opts) {
    if (url.indexOf("/api/omega/media/status") !== -1) return jsonResponse({ enabled: true });
    if (url.indexOf("/api/omega/drive/status") !== -1) return jsonResponse({ connected: true });
    if (url.indexOf("/api/omega/media/b2/status") !== -1) return jsonResponse({ enabled: false });
    return jsonResponse({}, 404);
  }, {
    OmegaDrive: {
      getConfig: function () { return Promise.resolve({ enabled: true, clientId: "x" }); },
      isConnected: function () { return false; }
    }
  }).api;
  const h1b = await T1b.probeRoutes();
  ok(h1b.drive.available === true && h1b.drive.mode === "serveur",
    "sonde : Drive serveur non détecté (mode : " + (h1b.drive && h1b.drive.mode) + ")");
  ok(h1b.b2.available === false, "sonde : B2 désactivé déclaré actif");

  /* Choix de la route : ordre R2 > Drive > B2, route lente sautée. */
  const T3 = loadTri(function () { return Promise.reject(new Error("pas de réseau")); }).api;
  ok(T3.pickRoute(healthAllUp()).route === "r2", "pickRoute : R2 non choisi en premier");
  const hNoR2 = healthAllUp(); hNoR2.r2 = { available: false, reason: "serveur-500", latencyMs: 0 };
  ok(T3.pickRoute(hNoR2).route === "drive", "pickRoute : Drive non choisi quand R2 tombe");
  const hOnlyB2 = healthAllUp();
  hOnlyB2.r2 = { available: false, reason: "serveur-500", latencyMs: 0 };
  hOnlyB2.drive = { available: false, reason: "drive-non-connecte", latencyMs: 0 };
  ok(T3.pickRoute(hOnlyB2).route === "b2", "pickRoute : B2 non choisi en dernier recours");
  const hSlowR2 = healthAllUp(); hSlowR2.r2.latencyMs = 6000; hSlowR2.drive.latencyMs = 300;
  ok(T3.pickRoute(hSlowR2).route === "drive", "route lente : Drive rapide non choisi");
  ok(T3.pickRoute({ r2: { available: false }, drive: { available: false }, b2: { available: false } }).route === null,
    "pickRoute : route choisie avec 0 route");

  /* Envoi : R2 gagne, aucune bascule. */
  const T4 = loadTri(function () { return Promise.reject(new Error("pas de réseau")); }).api;
  T4.configure({ legs: legsOk() });
  T4.clearFailovers();
  const up1 = await T4.upload(new Blob(["abc"], { type: "text/plain" }), "note.txt", "fichier", { health: healthAllUp() });
  ok(up1.ok === true && up1.storage === "r2" && up1.route === "r2", "upload : R2 non choisi");
  ok(up1.attempts.length === 1 && up1.failovers.length === 0, "upload R2 : bascule journalisée à tort");
  ok(T4.listFailovers().length === 0, "journal : entrée parasite après succès R2");

  /* Envoi : R2 tombe (500) -> Drive, 1 bascule journalisée. */
  const T5 = loadTri(function () { return Promise.reject(new Error("pas de réseau")); }).api;
  T5.configure({ legs: legsOk({ r2: "serveur-500" }) });
  T5.clearFailovers();
  const up2 = await T5.upload(new Blob(["abc"], { type: "text/plain" }), "note.txt", "fichier", { health: healthAllUp() });
  ok(up2.ok === true && up2.storage === "drive", "upload : bascule R2 -> Drive ratée");
  ok(up2.failovers.length === 1 && up2.failovers[0].from === "r2" && up2.failovers[0].to === "drive",
    "upload : bascule non tracée");
  const log5 = T5.listFailovers();
  ok(log5.length === 1 && log5[0].op === "upload" && log5[0].reason === "serveur-500" && !!log5[0].date,
    "journal : bascule R2 -> Drive mal journalisée");

  /* Envoi : R2 + Drive tombent -> B2, 2 bascules. */
  const T6 = loadTri(function () { return Promise.reject(new Error("pas de réseau")); }).api;
  T6.configure({ legs: legsOk({ r2: "serveur-500", drive: "drive-erreur" }) });
  T6.clearFailovers();
  const up3 = await T6.upload(new Blob(["abc"], { type: "text/plain" }), "note.txt", "fichier", { health: healthAllUp() });
  ok(up3.ok === true && up3.storage === "b2", "upload : bascule R2 -> Drive -> B2 ratée");
  ok(up3.attempts.length === 3 && up3.failovers.length === 2, "upload : bascules non tracées (2 attendues)");

  /* Envoi : tout tombe -> échec honnête, 3 tentatives. */
  const T7 = loadTri(function () { return Promise.reject(new Error("pas de réseau")); }).api;
  T7.configure({ legs: legsOk({ r2: "serveur-500", drive: "drive-erreur", b2: "serveur-503" }) });
  T7.clearFailovers();
  const up4 = await T7.upload(new Blob(["abc"], { type: "text/plain" }), "note.txt", "fichier", { health: healthAllUp() });
  ok(up4.ok === false && up4.reason === "toutes-routes-indisponibles",
    "upload : échec total déclaré réussi");
  ok(up4.attempts.length === 3, "upload : 3 tentatives attendues");
  ok(T7.listFailovers().length === 3, "journal : 3 bascules attendues");

  /* Envoi : B2 seule route, puis aucune route. */
  const T8 = loadTri(function () { return Promise.reject(new Error("pas de réseau")); }).api;
  T8.configure({ legs: legsOk() });
  const up5 = await T8.upload(new Blob(["abc"], { type: "text/plain" }), "note.txt", "fichier", { health: hOnlyB2 });
  ok(up5.ok === true && up5.storage === "b2", "upload : B2 seule route, non utilisée");
  const hNone = { r2: { available: false, reason: "serveur-500", latencyMs: 0 },
    drive: { available: false, reason: "drive-non-connecte", latencyMs: 0 },
    b2: { available: false, reason: "serveur-503", latencyMs: 0 } };
  const up6 = await T8.upload(new Blob(["abc"], { type: "text/plain" }), "note.txt", "fichier", { health: hNone });
  ok(up6.ok === false && up6.reason === "aucune-route" && up6.attempts.length === 0,
    "upload : aucune route, tentative quand même");

  /* Jambe B2 réelle (fetch simulé) : POST FormData, URL en retour, 404 = échec. */
  let b2Posted = null;
  const T10 = loadTri(function (url, opts) {
    if (url.indexOf("/api/omega/media/b2/upload") !== -1) {
      b2Posted = { url: url, method: opts.method, hasBody: !!opts.body };
      return jsonResponse({ url: "https://b2.example/fichier/vous/m1-a.jpg", key: "fichier/vous/m1-a.jpg", size: 42 });
    }
    return jsonResponse({}, 404);
  }).api;
  T10.configure({ legs: { r2: legsOk({ r2: "serveur-500" }).r2,
    drive: legsOk({ drive: "drive-erreur" }).drive } });
  const upB2 = await T10.upload(new Blob(["abc"], { type: "text/plain" }), "a.txt", "fichier", { health: healthAllUp() });
  ok(upB2.ok === true && upB2.storage === "b2", "upload B2 réel : échec");
  ok(b2Posted && b2Posted.method === "POST" && b2Posted.url.indexOf("/api/omega/media/b2/upload") !== -1,
    "upload B2 : pas un POST vers la route B2");

  /* Jambe R2 réelle (fetch simulé) : POST FormData vers /api/omega/media/upload. */
  let r2Posted = null;
  const T10r = loadTri(function (url, opts) {
    if (url.indexOf("/api/omega/media/upload") !== -1) {
      r2Posted = { url: url, method: opts.method, hasBody: !!opts.body };
      return jsonResponse({ url: "https://r2.example/fichier/vous/m1-a.jpg", key: "fichier/vous/m1-a.jpg", size: 42 });
    }
    return jsonResponse({}, 404);
  }).api;
  const upR2 = await T10r.upload(new Blob(["abc"], { type: "text/plain" }), "a.txt", "fichier", { health: healthAllUp() });
  ok(upR2.ok === true && upR2.storage === "r2", "upload R2 réel : échec");
  ok(r2Posted && r2Posted.method === "POST", "upload R2 : pas un POST");

  /* Lecture : R2 injoignable (HEAD 404) -> B2, bascule journalisée. */
  const T11 = loadTri(function (url, opts) {
    if ((opts && opts.method) === "HEAD") {
      if (url.indexOf("r2.example") !== -1) return Promise.resolve({ ok: false, status: 404 });
      return Promise.resolve({ ok: true, status: 200 });
    }
    return jsonResponse({}, 404);
  }).api;
  T11.clearFailovers();
  const read1 = await T11.resolveUrl({ locations: [
    { storage: "r2", url: "https://r2.example/fichier/vous/m1-a.jpg" },
    { storage: "b2", url: "https://b2.example/fichier/vous/m1-a.jpg" }
  ] });
  ok(read1.ok === true && read1.storage === "b2", "resolveUrl : bascule lecture R2 -> B2 ratée");
  ok(read1.failovers.length === 1 && T11.listFailovers().length === 1, "resolveUrl : bascule non journalisée");
  const read2 = await T11.resolveUrl({});
  ok(read2.ok === false && read2.reason === "aucun-emplacement", "resolveUrl : sans emplacement non rejeté");

  /* Journal : plafond 200, effacement. */
  const T12 = loadTri(function () { return Promise.reject(new Error("pas de réseau")); }).api;
  T12.clearFailovers();
  for (let i = 0; i < 250; i++) T12.logFailover({ op: "upload", from: "r2", to: "drive", reason: "x" });
  ok(T12.listFailovers().length === 200, "journal : plafond 200 non respecté");
  ok(T12.clearFailovers() === true && T12.listFailovers().length === 0, "journal : effacement raté");

  /* Miroir : recopie vers la prochaine route disponible (Drive ici). */
  const T13 = loadTri(function () { return Promise.reject(new Error("pas de réseau")); }).api;
  T13.configure({ legs: legsOk() });
  const mir = await T13.mirror(new Blob(["abc"], { type: "text/plain" }), "a.txt", "fichier", "r2", { health: healthAllUp() });
  ok(mir.ok === true && mir.storage === "drive", "mirror : copie vers Drive ratée");
  const mirNone = await T13.mirror(new Blob(["abc"], { type: "text/plain" }), "a.txt", "fichier", "r2", { health: hNone });
  ok(mirNone.ok === false && mirNone.reason === "aucune-route-miroir", "mirror : sans route non rejeté");

  console.log("test-omega-triangulation : " + n + "/" + n + " OK");
})().catch(function (err) { console.error(err); process.exit(1); });
