#!/usr/bin/env node
/* OMEGA AI — Google Drive : tests (8 déc. 2026, Steve).
   L'utilisateur connecte SON Drive : ses créations et exports OMEGA AI
   sont enregistrés dans un dossier « OMEGA AI » de son Drive, et il peut
   les relire depuis OMEGA AI. Même modèle que xchange-drive.js.
   Compte Google Drive désigné pour OMEGA AI : famesoftwaresupport@gmail.com
   (Drive de Kit2, « Fame Software », 100 Go) — pré-rempli par
   login_hint, affiché dans le panneau. Remplacement (ordre de Steve,
   8 déc. 2026 à 22:26 EST) : l'ancien compte prévu famesofware@gmail.com
   est remplacé par celui-ci. Usage : node docs/omega-drive/tests/test-omega-drive.js
   (ou : node tests/test-omega-drive.js depuis le dossier omega-drive)
   - config serveur (clientId public) ; 404 = Drive désactivé ;
   - OAuth GIS, portée drive.file seulement, jeton en mémoire seulement
     (jamais dans localStorage, jamais dans une URL) ;
   - dossier « OMEGA AI », envoi de fichier, sauvegarde de texte,
     lecture des fichiers, export de la conversation, déconnexion =
     révocation. Zéro réseau, zéro clé.
   - v1.3.0 (8 déc. 2026, Steve) : l'original n'est JAMAIS envoyé —
     seul le fichier compressé part vers Drive (uploadCompressed :
     analyse + compression par omega-compression.js, puis envoi de la
     version réduite seulement). */
"use strict";
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const vm = require("vm");

let n = 0;
function ok(cond, msg) { n++; assert(cond, msg); }

const driveJs = fs.readFileSync(
  path.join(__dirname, "..", "..", "..", "assets", "js", "omega-drive.js"), "utf8");

/* --- 1. Statique : portée minimale, jeton jamais stocké, bonnes routes. --- */
ok(driveJs.includes("https://www.googleapis.com/auth/drive.file"), "Drive : portée drive.file absente");
ok(!driveJs.includes("auth/drive\"") && !driveJs.includes("auth/drive'"),
  "Drive : portée large (drive complet) présente — refusée");
ok(driveJs.includes("/api/omega/drive/config"), "Drive : route config absente");
ok(driveJs.includes("accounts.google.com/gsi/client"), "Drive : GIS absent");
ok(driveJs.includes("mémoire seulement"), "Drive : le jeton en mémoire seulement n'est pas documenté");
ok(driveJs.includes("oauth2.googleapis.com/revoke"), "Drive : révocation absente");
ok(driveJs.includes("OMEGA AI"), "Drive : nom du dossier absent");
ok(driveJs.includes("famesoftwaresupport@gmail.com"), "Drive : compte désigné famesoftwaresupport@gmail.com absent");
ok(driveJs.includes("DRIVE_QUOTA_BYTES = 107374182400"), "Drive : quota 100 Go (107374182400 o) absent");
ok(driveJs.includes('DRIVE_QUOTA_LABEL = "100 Go"'), "Drive : libellé quota 100 Go absent");
ok(!driveJs.includes("famesoftware@gmail.com"), "Drive : orthographe famesoftware (avec t) présente — refusée");
ok(driveJs.includes("login_hint"), "Drive : login_hint (compte pré-rempli) absent");
ok(!/localStorage\.setItem\([^)]*_token/.test(driveJs), "Drive : le jeton est stocké");
ok(!/clientId\s*[:=]\s*["'][A-Za-z0-9]/.test(driveJs),
  "Drive : identifiant client OAuth en dur dans le code — refusé");
ok(driveJs.includes("uploadCompressed"), "Drive : uploadCompressed absent");
ok(driveJs.includes("l'original n'est jamais stocké") ||
   driveJs.includes("l'original n'est jamais envoyé"),
  "Drive : la règle « original jamais envoyé » n'est pas documentée");

/* --- 2. Faux DOM minimal (juste assez pour mountPanel + exportConversation). --- */
class FakeStorage {
  constructor() { this._store = {}; }
  getItem(k) { return Object.prototype.hasOwnProperty.call(this._store, k) ? this._store[k] : null; }
  setItem(k, v) { this._store[k] = String(v); }
}
function matchSimple(el, sel) {
  if (sel[0] === ".") return el._classes.indexOf(sel.slice(1)) !== -1;
  if (sel[0] === "#") return el.getAttribute("id") === sel.slice(1);
  return el.tagName.toLowerCase() === sel.toLowerCase();
}
class FakeEl {
  constructor(tag, doc) {
    this.tagName = tag.toUpperCase();
    this._doc = doc;
    this.children = [];
    this.parentNode = null;
    this._attrs = {};
    this._classes = [];
    this._text = "";
    this._listeners = {};
    this.disabled = false;
    this.type = "";
    this.classList = {
      add: (c) => { if (this._classes.indexOf(c) === -1) this._classes.push(c); },
      contains: (c) => this._classes.indexOf(c) !== -1
    };
  }
  get className() { return this._classes.join(" "); }
  set className(v) { this._classes = String(v || "").split(/\s+/).filter(Boolean); }
  get textContent() {
    if (this.children.length) return this.children.map((c) => c.textContent).join("");
    return this._text;
  }
  set textContent(v) { this.children = []; this._text = String(v == null ? "" : v); }
  get innerHTML() { return this.children.map((c) => c.textContent).join(""); }
  set innerHTML(v) { if (v === "") this.children = []; }
  setAttribute(k, v) {
    this._attrs[k] = String(v);
    if (k === "id" && this._doc) this._doc._byId[String(v)] = this;
  }
  getAttribute(k) { return Object.prototype.hasOwnProperty.call(this._attrs, k) ? this._attrs[k] : null; }
  appendChild(child) { child.parentNode = this; this.children.push(child); return child; }
  addEventListener(type, fn) { (this._listeners[type] = this._listeners[type] || []).push(fn); }
  click() { (this._listeners.click || []).forEach((fn) => fn.call(this)); }
  querySelector(sel) {
    const all = this.querySelectorAll(sel);
    return all.length ? all[0] : null;
  }
  querySelectorAll(sel) {
    const out = [];
    (function walk(el) {
      el.children.forEach((c) => {
        if (matchSimple(c, sel)) out.push(c);
        walk(c);
      });
    })(this);
    return out;
  }
}
class FakeDocument {
  constructor() {
    this.documentElement = { lang: "fr" };
    this._byId = {};
    this.head = new FakeEl("head", this);
    this.body = new FakeEl("body", this);
  }
  createElement(tag) { return new FakeEl(tag, this); }
  getElementById(id) { return this._byId[id] || null; }
}

/* --- 3. Module en machine virtuelle. --- */
function loadDrive(fetchStub, withGoogle) {
  const storage = new FakeStorage();
  const doc = new FakeDocument();
  const sandbox = {
    console: console, setTimeout: setTimeout, Date: Date, Promise: Promise,
    JSON: JSON, Math: Math, Blob: Blob, URL: URL,
    module: { exports: {} }, document: doc, fetch: fetchStub,
    localStorage: storage
  };
  sandbox.window = sandbox;
  sandbox.window.localStorage = storage;
  sandbox.window.google = withGoogle || undefined;
  vm.createContext(sandbox);
  vm.runInContext(driveJs, sandbox, { filename: "omega-drive.js" });
  return { api: sandbox.module.exports, sandbox: sandbox, storage: storage, doc: doc };
}
function jsonResponse(obj, status) {
  return Promise.resolve({ ok: (status || 200) < 300, status: status || 200,
    json: function () { return Promise.resolve(obj); },
    text: function () { return Promise.resolve(typeof obj === "string" ? obj : JSON.stringify(obj)); } });
}

(async function () {
  const { api: D } = loadDrive(function () { return Promise.reject(new Error("pas de réseau")); });
  ok(D.VERSION === "1.4.1", "version ≠ 1.4.1");
  ok(typeof D.uploadCompressed === "function", "uploadCompressed absent");
  ok(D.DRIVE_ACCOUNT === "famesoftwaresupport@gmail.com", "compte Drive désigné ≠ famesoftwaresupport@gmail.com");
  ok(D.DRIVE_QUOTA_BYTES === 107374182400, "quota Drive ≠ 100 Go (107374182400 o)");
  ok(D.DRIVE_QUOTA_LABEL === "100 Go", "libellé quota Drive ≠ 100 Go");
  ok(D.DRIVE_SCOPE === "https://www.googleapis.com/auth/drive.file", "portée ≠ drive.file");
  ok(D.FOLDER_NAME === "OMEGA AI", "dossier ≠ « OMEGA AI »");
  ok(D.folderQuery("OMEGA AI").indexOf("application/vnd.google-apps.folder") !== -1,
    "folderQuery : filtre dossier absent");
  ok(D.folderQuery("OMEGA AI").indexOf("trashed = false") !== -1, "folderQuery : corbeille non exclue");
  ok(D.filesInFolderQuery("folder123").indexOf("'folder123' in parents") !== -1,
    "filesInFolderQuery : filtre parents absent");
  const meta = D.driveFileMetadata("creation.txt", "text/plain", "folder123");
  ok(meta.name === "creation.txt" && meta.parents[0] === "folder123", "driveFileMetadata");
  ok(D.isDriveId("1AbCdefGhIjKlMnOpQrStUv"), "isDriveId valide rejeté");
  ok(!D.isDriveId("court"), "isDriveId court accepté");
  ok(D.driveViewLink("ABC123").indexOf("drive.google.com/file/d/ABC123/view") !== -1, "driveViewLink");
  ok(D.listSaved().length === 0, "listSaved non vide au départ");
  ok(D.isConnected() === false, "isConnected sans jeton");
  ok(D.formatConversation([{ who: "Vous", text: "Bonjour" }, { who: "OMEGA", text: "Salut" }])
    .indexOf("[Vous]\nBonjour") !== -1, "formatConversation");
  ok(D.conversationFileName().indexOf("omega-conversation-") === 0, "conversationFileName");

  /* Config : 404 = désactivé ; valide = activé. */
  const c404 = loadDrive(function () { return jsonResponse({}, 404); });
  const cfg404 = await c404.api.getConfig();
  ok(cfg404.enabled === false, "config 404 : Drive déclaré activé");
  const cOk = loadDrive(function (url) {
    ok(url.indexOf("/api/omega/drive/config") !== -1, "config : mauvaise URL");
    return jsonResponse({ enabled: true, clientId: "123-abc.apps.googleusercontent.com", folderName: "OMEGA AI" });
  });
  const cfgOk = await cOk.api.getConfig();
  ok(cfgOk.enabled === true && cfgOk.clientId.indexOf("apps.googleusercontent.com") !== -1,
    "config valide rejetée");

  /* Connexion GIS : jeton en mémoire, jamais dans localStorage. */
  let tokenClient = null;
  const googleStub = { accounts: { oauth2: { initTokenClient: function (opts) {
    tokenClient = opts;
    return { requestAccessToken: function () {
      opts.callback({ access_token: "ya29.test-token-secret", expires_in: 3600 });
    } };
  } } } };
  const conn = loadDrive(function (url) {
    if (url.indexOf("oauth2.googleapis.com/revoke") !== -1) return jsonResponse({});
    return jsonResponse({ enabled: true, clientId: "123-abc.apps.googleusercontent.com" });
  }, googleStub);
  ok(tokenClient === null, "GIS initialisé avant la connexion");
  await conn.api.connect();
  ok(conn.api.isConnected() === true, "connect : non connecté après callback");
  ok(tokenClient.scope === "https://www.googleapis.com/auth/drive.file",
    "connect : mauvaise portée OAuth : " + tokenClient.scope);
  ok(tokenClient.login_hint === "famesoftwaresupport@gmail.com",
    "connect : login_hint ≠ famesoftwaresupport@gmail.com : " + tokenClient.login_hint);
  const stored = JSON.stringify(conn.storage._store || {});
  ok(stored.indexOf("ya29.test-token-secret") === -1,
    "connect : le jeton a fuité dans localStorage");
  await conn.api.disconnect();
  ok(conn.api.isConnected() === false, "disconnect : toujours connecté");

  /* Envoi de fichier : dossier créé si absent, fichier envoyé, lien gardé. */
  let driveCalls = [];
  const up = loadDrive(function (url, opts) {
    driveCalls.push(url);
    if (url.indexOf("/api/omega/drive/config") !== -1) {
      return jsonResponse({ enabled: true, clientId: "123-abc.apps.googleusercontent.com" });
    }
    if (url.indexOf("drive/v3/files?q=") !== -1) {
      return jsonResponse({ files: [] }); /* dossier absent : il sera créé */
    }
    if (url === "https://www.googleapis.com/drive/v3/files" && opts.method === "POST") {
      return jsonResponse({ id: "folderXYZ" });
    }
    if (url.indexOf("upload/drive/v3/files") !== -1) {
      return jsonResponse({ id: "fileABC", name: "creation.txt",
        webViewLink: "https://drive.google.com/file/d/fileABC/view" });
    }
    return jsonResponse({}, 404);
  }, googleStub);
  await up.api.connect();
  const file = new Blob(["creation-omega"], { type: "text/plain" });
  file.name = "creation.txt";
  const res = await up.api.uploadFile(file, { kind: "creation" });
  ok(res.ok === true && res.id === "fileABC", "uploadFile : échec");
  ok(res.link.indexOf("drive.google.com/file/d/fileABC/view") !== -1, "uploadFile : lien absent");
  const saved = up.api.listSaved();
  ok(saved.length === 1 && saved[0].id === "fileABC", "uploadFile : fichier non enregistré");
  ok(JSON.stringify(saved).indexOf("ya29.") === -1, "sauvegarde : jeton présent");
  ok(driveCalls.some(function (u) { return u.indexOf("drive/v3/files?q=") !== -1; }),
    "uploadFile : recherche du dossier absente");

  /* Sauvegarde de texte + lecture des fichiers du dossier. */
  const resTxt = await up.api.saveText("note.txt", "Bonjour OMEGA", "text/plain;charset=utf-8", { kind: "note" });
  ok(resTxt.ok === true && resTxt.id === "fileABC", "saveText : échec");
  ok(up.api.listSaved().length === 2, "saveText : fichier non enregistré");

  /* Envoi COMPRESSÉ (v1.3.0) : analyse + compression, puis envoi de la
     version réduite seulement — l'original n'est jamais envoyé. */
  const noComp = await up.api.uploadCompressed(file, { kind: "creation" });
  ok(noComp.ok === false && noComp.reason === "compression-absente",
    "uploadCompressed sans module : devrait refuser, pas envoyer l'original");
  const uploadsBefore = driveCalls.filter(function (u) { return u.indexOf("upload/drive") !== -1; }).length;
  up.sandbox.OmegaCompression = {
    analyzeFile: function (f) { return Promise.resolve({ name: f.name, kind: "image", size: f.size }); },
    analysisLine: function (a) { return a.name + " (" + a.kind + ")"; },
    compress: function (f) {
      const blob = new Blob(["reduite"], { type: "image/webp" });
      return Promise.resolve({ blob: blob, name: "photo.webp", type: "image",
        mime: "image/webp", originalBytes: f.size, compressedBytes: 7,
        savedPct: 99, compressed: true, reason: "ok",
        analysis: { kind: "image", size: f.size }, gain: "gros → petit" });
    }
  };
  const imgFile = new Blob(["x".repeat(5000)], { type: "image/jpeg" });
  imgFile.name = "photo.jpg";
  const resC = await up.api.uploadCompressed(imgFile, { kind: "creation" });
  ok(resC.ok === true && resC.id === "fileABC", "uploadCompressed : échec");
  ok(resC.gain === "gros → petit" && resC.compressedBytes === 7,
    "uploadCompressed : gain / taille réduite absents");
  ok(resC.originalBytes === 5000, "uploadCompressed : taille d'origine absente");
  ok(up.api.listSaved().length === 3, "uploadCompressed : fichier non enregistré");
  ok(up.api.listSaved()[0].compressed === true,
    "uploadCompressed : l'enregistrement ne porte pas compressed:true");
  /* Fichier déjà optimal : rien n'est envoyé (pas d'original sur Drive). */
  up.sandbox.OmegaCompression.compress = function (f) {
    return Promise.resolve({ blob: f, name: f.name, type: "image",
      originalBytes: f.size, compressedBytes: f.size, savedPct: 0,
      compressed: false, reason: "pas-plus-petit", analysis: { kind: "image" } });
  };
  const resP = await up.api.uploadCompressed(imgFile, { kind: "creation" });
  ok(resP.ok === false && resP.reason === "pas-plus-petit",
    "uploadCompressed déjà optimal : devrait refuser");
  const uploadsAfter = driveCalls.filter(function (u) { return u.indexOf("upload/drive") !== -1; }).length;
  ok(uploadsAfter === uploadsBefore + 1,
    "uploadCompressed déjà optimal : un envoi a eu lieu quand même");
  const list = loadDrive(function (url, opts) {
    if (url.indexOf("/api/omega/drive/config") !== -1) {
      return jsonResponse({ enabled: true, clientId: "123-abc.apps.googleusercontent.com" });
    }
    if (url.indexOf("drive/v3/files?q=") !== -1 && url.indexOf("in%20parents") !== -1) {
      return jsonResponse({ files: [{ id: "1AbCdefGhIjKlMnOpQrStUv", name: "creation.txt",
        mimeType: "text/plain", modifiedTime: "2026-12-08T20:00:00Z", size: "13",
        webViewLink: "https://drive.google.com/file/d/fileABC/view" }] });
    }
    if (url.indexOf("drive/v3/files/1AbCdefGhIjKlMnOpQrStUv?alt=media") !== -1) {
      return jsonResponse("Bonjour OMEGA");
    }
    if (url.indexOf("drive/v3/files?q=") !== -1) return jsonResponse({ files: [{ id: "folderXYZ" }] });
    return jsonResponse({}, 404);
  }, googleStub);
  await list.api.connect();
  const listed = await list.api.listFiles();
  ok(listed.ok === true && listed.files.length === 1 && listed.files[0].name === "creation.txt",
    "listFiles : fichier absent");
  const down = await list.api.downloadText("1AbCdefGhIjKlMnOpQrStUv");
  ok(down.ok === true && down.text === "Bonjour OMEGA", "downloadText : contenu absent");
  const downBad = await list.api.downloadText("court");
  ok(downBad.ok === false && downBad.reason === "id-invalide", "downloadText : id invalide accepté");

  /* Export de la conversation depuis le DOM de la boîte de chat. */
  const exp = loadDrive(function (url) {
    if (url.indexOf("/api/omega/drive/config") !== -1) {
      return jsonResponse({ enabled: true, clientId: "123-abc.apps.googleusercontent.com" });
    }
    if (url.indexOf("drive/v3/files?q=") !== -1) return jsonResponse({ files: [{ id: "folderXYZ" }] });
    if (url === "https://www.googleapis.com/drive/v3/files" && url.indexOf("upload") === -1) {
      return jsonResponse({ id: "folderXYZ" });
    }
    if (url.indexOf("upload/drive/v3/files") !== -1) {
      return jsonResponse({ id: "fileConv", name: "omega-conversation-2026-12-08-2000.txt",
        webViewLink: "https://drive.google.com/file/d/fileConv/view" });
    }
    return jsonResponse({}, 404);
  }, googleStub);
  const log = exp.doc.createElement("div");
  log.setAttribute("id", "omegaSimpleLog");
  const b1 = exp.doc.createElement("div"); b1.className = "bubble";
  const w1 = exp.doc.createElement("span"); w1.className = "who"; w1.textContent = "Vous";
  const bd1 = exp.doc.createElement("div"); bd1.className = "body"; bd1.textContent = "Bonjour OMEGA";
  b1.appendChild(w1); b1.appendChild(bd1); log.appendChild(b1);
  exp.doc.body.appendChild(log);
  await exp.api.connect();
  const expRes = await exp.api.exportConversation();
  ok(expRes.ok === true && expRes.id === "fileConv", "exportConversation : échec");

  /* Panneau : Drive désactivé = bouton désactivé + message clair. */
  const panel = loadDrive(function () { return jsonResponse({}, 404); });
  const container = panel.doc.createElement("div");
  panel.doc.body.appendChild(container);
  ok(panel.api.mountPanel(container) === true, "mountPanel : échec");
  await new Promise(function (r) { setTimeout(r, 50); });
  ok(container.innerHTML.indexOf("Connecter Google Drive") !== -1,
    "panneau : bouton Connecter absent");
  ok(container.innerHTML.indexOf("famesoftwaresupport@gmail.com") !== -1,
    "panneau : compte désigné famesoftwaresupport@gmail.com absent");
  ok(container.innerHTML.indexOf("Exporter la conversation sur Drive") !== -1,
    "panneau : bouton Exporter absent");
  const btn = container.querySelector("button");
  ok(btn && btn.disabled === true, "panneau : bouton actif alors que Drive est désactivé");
  ok(container.innerHTML.indexOf("pas encore activé") !== -1,
    "panneau : message « pas encore activé » absent");
  ok(container.innerHTML.indexOf("compressée") !== -1,
    "panneau : la règle « version compressée seulement » n'est pas affichée");
  ok(container.querySelector("input") !== null,
    "panneau : sélecteur de fichier (envoi compressé) absent");

  console.log("test-omega-drive : " + n + "/" + n + " OK");
})().catch(function (err) { console.error(err); process.exit(1); });
