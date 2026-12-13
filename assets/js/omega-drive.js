/* ==========================================================================
   OMEGA AI — Google Drive v1.4.1 (8 déc. 2026, Steve)
   L'utilisateur peut connecter SON compte Google Drive : ses créations
   OMEGA AI (textes, exports de conversation, fichiers joints) sont
   enregistrées dans un dossier « OMEGA AI » de son Drive, et il peut
   les relire depuis OMEGA AI. Même modèle que xchange-drive.js v1.0.0
   (XchanGe), adapté à la console OMEGA AI.
   v1.3.0 (8 déc. 2026, Steve) : NOUVELLE RÈGLE — l'original n'est
   JAMAIS envoyé, ni sur OMEGA AI ni sur Google Drive : seul le fichier
   COMPRESSÉ part vers Drive (uploadCompressed — analyse + compression
   par omega-compression.js v1.0.0, puis envoi de la version réduite
   seulement). Les exports de conversation (saveText, textes déjà
   petits) ne passent pas par la compression.
   - Compte Google Drive désigné pour OMEGA AI : famesoftwaresupport@gmail.com
     (Drive de Kit2, « Fame Software », 100 Go — limite vérifiée
     107 374 182 400 octets, usage ~3,24 Go mesuré le 9 déc. 2026 à
     03:26 UTC). L'authentification Google pré-remplit ce compte
     (login_hint) : Steve se connecte avec ce compte-là, et le dossier
     « OMEGA AI » est créé dans ce Drive-là. Aucun autre compte n'est
     proposé par défaut.
     Remplacement (ordre de Steve, 8 déc. 2026 à 22:26 EST) : l'ancien
     compte prévu famesofware@gmail.com est remplacé par celui-ci.
   - OAuth Google Identity Services (GIS), portée drive.file seulement :
     l'application ne voit que les fichiers qu'elle crée elle-même.
     Le jeton d'accès vit en mémoire seulement, jamais dans
     localStorage / sessionStorage / une URL. Il expire après 1 h :
     on le redemande au besoin. Déconnexion = révocation du jeton.
   - La configuration (clientId Google, activé ou non) vient du Worker
     (GET /api/omega/drive/config) : le clientId est public par nature,
     le secret reste côté serveur (voir docs/omega-drive/
     SPEC-serveur-omega-drive.md). Tant que la route répond 404, le
     panneau Drive est désactivé avec un message clair — rien n'est
     simulé.
   - Aucune clé, aucun secret, aucun identifiant client OAuth en dur
     dans ce fichier : sans la route de configuration du serveur
     (Kit1) + la création de l'app Google par Steve, le bouton reste
     désactivé et explique pourquoi.
   - Sauvegarde serveur (jeton de rafraîchissement chiffré en D1) :
     v2 côté Kit1, spec en docs/. En v1, l'envoi sur Drive se fait
     depuis le navigateur, quand l'utilisateur est connecté.
   - ZIP (v1.2.0, Steve, 8 déc. 2026 ; STRICT v1.1.0 de FameZip, 8 déc.
     2026) : plusieurs fichiers peuvent être regroupés en un seul ZIP
     avant l'envoi (module FameZip, assets/js/fame-zip.js, chargé avant
     celui-ci) — analyse, puis compression (FameCompression si chargé,
     sinon RIEN n'est envoyé : raison « compression-absente »), puis ZIP ;
     un fichier dont la compression échoue ou qui ne devient pas plus
     petit est EXCLU du ZIP, jamais zippé tel quel (sauf fichier déjà
     compressé MP3/JPG/WebP/MP4, dont le DEFLATE du ZIP s'applique).
     Le gain s'affiche avant l'envoi (uploadZip / prepareZipUpload) et
     le ZIP se décompresse à la récupération (downloadZip). Seul le ZIP
     compressé part sur Drive.
   ========================================================================== */
(function () {
  "use strict";

  var VERSION = "1.4.1";
  var SERVER = "https://fame-server.thastevefame.workers.dev";
  var CONFIG_URL = SERVER + "/api/omega/drive/config";
  var GIS_URL = "https://accounts.google.com/gsi/client";
  var DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
  var FOLDER_NAME = "OMEGA AI";
  /* Compte Google Drive d'OMEGA AI : le Drive de Kit2, désigné par
     Steve le 8 déc. 2026 à 22:26 EST (remplace l'ancien compte prévu
     famesofware@gmail.com). Limite 100 Go = 107 374 182 400 octets,
     usage ~3,24 Go mesuré le 9 déc. 2026 à 03:26 UTC.
     Ce n'est pas un secret : c'est l'adresse pré-remplie (login_hint)
     dans l'authentification Google. La connexion OAuth elle-même doit
     être faite par Steve, dans le navigateur, avec ce compte. */
  var DRIVE_ACCOUNT = "famesoftwaresupport@gmail.com";
  var DRIVE_QUOTA_BYTES = 107374182400; /* 100 Go */
  var DRIVE_QUOTA_LABEL = "100 Go";
  var SAVED_KEY = "omega-drive-saved-v1";
  var CONFIG_TTL_MS = 5 * 60 * 1000;

  var _config = null;
  var _configAt = 0;
  var _configPromise = null;
  var _token = null;        /* mémoire seulement, jamais stocké */
  var _tokenExpiresAt = 0;
  var _folderId = null;     /* mémoire seulement */
  var _gisLoading = null;

  function lang() {
    return (typeof document !== "undefined" && document.documentElement.lang === "en") ? "en" : "fr";
  }
  function t(fr, en) { return lang() === "en" ? en : fr; }
  function fetchFn() {
    if (typeof fetch !== "undefined") return fetch;
    if (typeof window !== "undefined" && window.fetch) return window.fetch;
    return null;
  }
  function storeGet(key) {
    try { return (typeof window !== "undefined" && window.localStorage) ? window.localStorage.getItem(key) : null; } catch (e) { return null; }
  }
  function storeSet(key, value) {
    try { if (typeof window !== "undefined" && window.localStorage) window.localStorage.setItem(key, value); return true; } catch (e) { return false; }
  }
  function nowStamp() {
    var d = new Date();
    function p(n) { return (n < 10 ? "0" : "") + n; }
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) +
      "-" + p(d.getHours()) + p(d.getMinutes());
  }

  /* --- Helpers purs (testables). --- */
  function folderQuery(name) {
    return "mimeType = 'application/vnd.google-apps.folder' and name = '" +
      String(name || FOLDER_NAME).replace(/'/g, "\\'") + "' and trashed = false";
  }
  function driveFileMetadata(name, mimeType, folderId) {
    return { name: name, mimeType: mimeType || "application/octet-stream",
      parents: folderId ? [folderId] : [] };
  }
  function isDriveId(v) {
    return /^[A-Za-z0-9_-]{10,}$/.test(String(v || ""));
  }
  function driveViewLink(id) {
    return "https://drive.google.com/file/d/" + id + "/view";
  }
  function filesInFolderQuery(folderId) {
    return "'" + String(folderId).replace(/'/g, "\\'") + "' in parents and trashed = false";
  }
  function formatConversation(entries) {
    var lines = [];
    (entries || []).forEach(function (e) {
      var who = (e && e.who) ? String(e.who) : "OMEGA";
      var text = (e && e.text) ? String(e.text) : "";
      lines.push("[" + who + "]");
      lines.push(text);
      lines.push("");
    });
    return lines.join("\n");
  }
  function conversationFileName() {
    return "omega-conversation-" + nowStamp() + ".txt";
  }

  /* --- Configuration serveur (clientId public, activé ou non). --- */
  function getConfig(force) {
    var now = Date.now();
    if (!force && _config && now - _configAt < CONFIG_TTL_MS) return Promise.resolve(_config);
    if (_configPromise) return _configPromise;
    var f = fetchFn();
    if (!f) {
      _config = { enabled: false, reason: "sans-fetch" };
      _configAt = now;
      return Promise.resolve(_config);
    }
    _configPromise = f(CONFIG_URL, { method: "GET" })
      .then(function (res) {
        if (!res.ok) return { enabled: false, reason: "serveur-" + res.status };
        return res.json();
      })
      .then(function (data) {
        /* P0 v1.3.51 (serveur) : GET /api/omega/drive/config renvoie
           {configured:true, mode:"service_account", service_account_email,
           scope} — compte de service côté serveur, PAS de clientId OAuth.
           L'ancien modèle {enabled, clientId} (GIS navigateur) reste
           accepté si un jour le serveur le renvoie. Sans clientId et sans
           configured, la config est invalide. */
        if (!data || typeof data !== "object") {
          return { enabled: false, reason: "config-invalide" };
        }
        if (data.configured === true || data.mode === "service_account") {
          return { enabled: true, mode: "service_account", serviceAccount: true,
            serviceAccountEmail: data.service_account_email || null,
            folderName: data.folderName || FOLDER_NAME };
        }
        if (!data.clientId) {
          return { enabled: false, reason: "config-invalide" };
        }
        return { enabled: !!data.enabled, clientId: data.clientId,
          folderName: data.folderName || FOLDER_NAME };
      })
      .catch(function () { return { enabled: false, reason: "hors-ligne" }; })
      .then(function (cfg) {
        _config = cfg;
        _configAt = Date.now();
        _configPromise = null;
        return cfg;
      });
    return _configPromise;
  }

  /* --- GIS : chargement à la demande, jeton en mémoire seulement. --- */
  function loadGis() {
    if (typeof window !== "undefined" && window.google &&
        window.google.accounts && window.google.accounts.oauth2) {
      return Promise.resolve(true);
    }
    if (_gisLoading) return _gisLoading;
    _gisLoading = new Promise(function (resolve) {
      if (typeof document === "undefined") { resolve(false); return; }
      var s = document.createElement("script");
      s.src = GIS_URL;
      s.async = true;
      s.onload = function () { resolve(true); };
      s.onerror = function () { resolve(false); };
      document.head.appendChild(s);
    });
    return _gisLoading;
  }
  function isConnected() {
    return !!(_token && Date.now() < _tokenExpiresAt - 60000);
  }
  function connect() {
    return getConfig().then(function (cfg) {
      /* Compte de service P0 : le Drive est côté serveur, il n'y a plus
         de flux OAuth navigateur (GIS) à lancer ici. La lecture passe par
         les routes serveur /api/omega/drive/list|search|file, session
         requise (401 sans session). On ne lance jamais GIS sans clientId. */
      if (cfg.serviceAccount) {
        return Promise.reject(new Error(t("Drive configuré côté serveur (compte de service) — lecture via les routes serveur, connexion au compte requise. Aucune connexion Google navigateur à lancer.",
          "Drive is configured server-side (service account) — read via the server routes, account login required. No browser Google sign-in to start.")));
      }
      if (!cfg.enabled || !cfg.clientId) {
        return Promise.reject(new Error(t("Google Drive n'est pas encore activé sur OMEGA AI.",
          "Google Drive is not enabled on OMEGA AI yet.")));
      }
      return loadGis().then(function (ok) {
        if (!ok || !window.google || !window.google.accounts) {
          return Promise.reject(new Error(t("Google ne répond pas — réessayez.",
            "Google is not responding — try again.")));
        }
        return new Promise(function (resolve, reject) {
          var client;
          try {
            client = window.google.accounts.oauth2.initTokenClient({
              client_id: cfg.clientId,
              scope: DRIVE_SCOPE,
              /* Pré-remplit le compte Google Drive d'OMEGA AI désigné
                 par Steve : famesoftwaresupport@gmail.com (Drive de Kit2, 100 Go). */
              login_hint: DRIVE_ACCOUNT,
              callback: function (resp) {
                if (resp && resp.access_token) {
                  /* Jeton en mémoire seulement : jamais stocké. */
                  _token = resp.access_token;
                  _tokenExpiresAt = Date.now() +
                    (Number(resp.expires_in || 3600) * 1000);
                  resolve({ connected: true });
                } else {
                  reject(new Error(t("Connexion Google refusée.",
                    "Google connection refused.")));
                }
              }
            });
          } catch (e) {
            reject(new Error(t("Connexion Google impossible.",
              "Google connection impossible.")));
            return;
          }
          client.requestAccessToken({ prompt: "consent" });
        });
      });
    });
  }
  function disconnect() {
    var token = _token;
    _token = null;
    _tokenExpiresAt = 0;
    _folderId = null;
    if (token && typeof fetch !== "undefined") {
      fetch("https://oauth2.googleapis.com/revoke?token=" +
        encodeURIComponent(token), { method: "POST" }).catch(function () {});
    }
    return Promise.resolve({ connected: false });
  }
  function driveFetch(url, options) {
    if (!isConnected()) return Promise.reject(new Error("drive-non-connecte"));
    var opts = options || {};
    opts.headers = opts.headers || {};
    opts.headers.Authorization = "Bearer " + _token;
    return fetch(url, opts);
  }

  /* --- Dossier « OMEGA AI » dans le Drive de l'utilisateur. --- */
  function ensureFolder() {
    if (_folderId) return Promise.resolve(_folderId);
    var q = encodeURIComponent(folderQuery(FOLDER_NAME));
    return driveFetch("https://www.googleapis.com/drive/v3/files?q=" + q +
      "&fields=files(id,name)&pageSize=1")
      .then(function (res) { if (!res.ok) throw new Error("drive-" + res.status); return res.json(); })
      .then(function (data) {
        if (data && data.files && data.files.length) {
          _folderId = data.files[0].id;
          return _folderId;
        }
        return driveFetch("https://www.googleapis.com/drive/v3/files", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: FOLDER_NAME,
            mimeType: "application/vnd.google-apps.folder" })
        }).then(function (res) { if (!res.ok) throw new Error("drive-" + res.status); return res.json(); })
          .then(function (created) {
            _folderId = created.id;
            return _folderId;
          });
      });
  }

  /* --- Envoi d'un fichier dans le dossier « OMEGA AI ». --- */
  function uploadFile(file, meta) {
    if (!file) return Promise.resolve({ ok: false, reason: "fichier-vide" });
    if (!isConnected()) return Promise.resolve({ ok: false, reason: "drive-non-connecte" });
    return ensureFolder().then(function (folderId) {
      var metadata = driveFileMetadata(file.name || "omega-fichier",
        file.type || "application/octet-stream", folderId);
      var boundary = "omega-" + Date.now().toString(36);
      var metaPart = "--" + boundary + "\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n" +
        JSON.stringify(metadata) + "\r\n";
      if (typeof file.arrayBuffer === "function") {
        return file.arrayBuffer().then(function (buf) {
          return sendMultipart(boundary, metaPart, file.type, buf, meta);
        });
      }
      return Promise.resolve({ ok: false, reason: "lecture-impossible" });
    }).catch(function () { return { ok: false, reason: "drive-erreur" }; });
  }
  function sendMultipart(boundary, metaPart, mimeType, buf, meta) {
    var tail = "\r\n--" + boundary + "--";
    var body;
    if (typeof Blob !== "undefined") {
      body = new Blob([metaPart, new Blob([buf], { type: mimeType || "application/octet-stream" }), tail],
        { type: "multipart/related; boundary=" + boundary });
    } else {
      return Promise.resolve({ ok: false, reason: "blob-indisponible" });
    }
    return driveFetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink", {
      method: "POST",
      headers: { "Content-Type": "multipart/related; boundary=" + boundary },
      body: body
    }).then(function (res) { if (!res.ok) throw new Error("drive-" + res.status); return res.json(); })
      .then(function (data) {
        recordSaved({ id: data.id, name: data.name, link: data.webViewLink,
          kind: (meta && meta.kind) || "fichier", date: Date.now(),
          compressed: !!(meta && meta.compressed) });
        return { ok: true, id: data.id, name: data.name, link: data.webViewLink };
      })
      .catch(function () { return { ok: false, reason: "drive-erreur" }; });
  }
  /* Enregistre un texte (création, export) comme fichier sur Drive. */
  function saveText(name, text, mimeType, meta) {
    if (typeof Blob === "undefined") return Promise.resolve({ ok: false, reason: "blob-indisponible" });
    var blob = new Blob([String(text == null ? "" : text)],
      { type: mimeType || "text/plain;charset=utf-8" });
    blob.name = name || ("omega-" + nowStamp() + ".txt");
    return uploadFile(blob, meta);
  }
  /* --- Envoi de la VERSION COMPRESSÉE seulement (v1.3.0, Steve) :
     analyse + compression (omega-compression.js), puis envoi de la
     version réduite — l'original n'est jamais envoyé, ni sur OMEGA AI
     ni sur Drive. Sans le module de compression : rien n'est envoyé
     (raison « compression-absente »). Si la compression ne réduit pas
     le fichier, rien n'est envoyé non plus (raison « pas-plus-petit »)
     — on ne stocke jamais l'original. --- */
  function compressionApi() {
    if (typeof window !== "undefined" && window.OmegaCompression) return window.OmegaCompression;
    if (typeof window !== "undefined" && window.FameCompression) return window.FameCompression;
    if (typeof globalThis !== "undefined" && globalThis.OmegaCompression) return globalThis.OmegaCompression;
    if (typeof globalThis !== "undefined" && globalThis.FameCompression) return globalThis.FameCompression;
    return null;
  }
  function uploadCompressed(file, meta) {
    if (!file) return Promise.resolve({ ok: false, reason: "fichier-vide" });
    if (!isConnected()) return Promise.resolve({ ok: false, reason: "drive-non-connecte" });
    var comp = compressionApi();
    if (!comp || !comp.compress) {
      return Promise.resolve({ ok: false, reason: "compression-absente" });
    }
    return comp.compress(file, (meta && meta.kind) || "creation").then(function (c) {
      if (!c || !c.compressed) {
        return { ok: false, reason: (c && c.reason) || "pas-plus-petit",
          analysis: c && c.analysis, originalBytes: c ? c.originalBytes : (file.size || 0),
          compressedBytes: c ? c.compressedBytes : (file.size || 0), savedPct: 0 };
      }
      var up = c.blob;
      try { up.name = c.name; } catch (e) {}
      var m = meta || {};
      m.compressed = true;
      return uploadFile(up, m).then(function (res) {
        if (res.ok) {
          res.analysis = c.analysis;
          res.originalBytes = c.originalBytes;
          res.compressedBytes = c.compressedBytes;
          res.savedPct = c.savedPct;
          res.gain = c.gain;
        }
        return res;
      });
    }).catch(function () { return { ok: false, reason: "compression-erreur" }; });
  }
  function recordSaved(rec) {
    var list = listSaved();
    list.unshift(rec);
    storeSet(SAVED_KEY, JSON.stringify(list.slice(0, 200)));
  }
  function listSaved() {
    try {
      var raw = storeGet(SAVED_KEY);
      var list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
  }

  /* --- Lecture : fichiers du dossier « OMEGA AI » (portée drive.file :
     seuls les fichiers créés par OMEGA AI sont visibles). --- */
  function listFiles() {
    if (!isConnected()) return Promise.resolve({ ok: false, reason: "drive-non-connecte" });
    return ensureFolder().then(function (folderId) {
      var q = encodeURIComponent(filesInFolderQuery(folderId));
      return driveFetch("https://www.googleapis.com/drive/v3/files?q=" + q +
        "&fields=files(id,name,mimeType,modifiedTime,size,webViewLink)" +
        "&orderBy=modifiedTime desc&pageSize=100");
    }).then(function (res) { if (!res.ok) throw new Error("drive-" + res.status); return res.json(); })
      .then(function (data) { return { ok: true, files: (data && data.files) || [] }; })
      .catch(function () { return { ok: false, reason: "drive-erreur" }; });
  }
  function downloadText(id) {
    if (!isDriveId(id)) return Promise.resolve({ ok: false, reason: "id-invalide" });
    if (!isConnected()) return Promise.resolve({ ok: false, reason: "drive-non-connecte" });
    return driveFetch("https://www.googleapis.com/drive/v3/files/" +
      encodeURIComponent(id) + "?alt=media")
      .then(function (res) { if (!res.ok) throw new Error("drive-" + res.status); return res.text(); })
      .then(function (text) { return { ok: true, id: id, text: text }; })
      .catch(function () { return { ok: false, reason: "drive-erreur" }; });
  }
  function downloadBlob(id) {
    if (!isDriveId(id)) return Promise.resolve({ ok: false, reason: "id-invalide" });
    if (!isConnected()) return Promise.resolve({ ok: false, reason: "drive-non-connecte" });
    return driveFetch("https://www.googleapis.com/drive/v3/files/" +
      encodeURIComponent(id) + "?alt=media")
      .then(function (res) { if (!res.ok) throw new Error("drive-" + res.status); return res.arrayBuffer(); })
      .then(function (buf) { return { ok: true, id: id, buffer: buf }; })
      .catch(function () { return { ok: false, reason: "drive-erreur" }; });
  }

  /* --- ZIP : regrouper plusieurs fichiers en un seul ZIP avant l'envoi
     (FameZip, assets/js/fame-zip.js). Pipeline : analyse, puis
     compression (FameCompression si chargé), puis ZIP — seul le ZIP
     compressé part sur Drive, jamais les originaux. Le gain s'affiche
     avant l'envoi (prepareZipUpload) ; downloadZip décompresse à la
     récupération. Sans FameZip : raison « zip-non-disponible », rien
     n'est envoyé. --- */
  function zipApi() {
    if (typeof window !== "undefined" && window.FameZip) return window.FameZip;
    if (typeof globalThis !== "undefined" && globalThis.FameZip) return globalThis.FameZip;
    return null;
  }
  function emptyZipReport(zipName) {
    return { ok: false, reason: "zip-non-disponible", zipBlob: null,
      zipName: zipName || "", files: [], originalBytes: 0, compressedBytes: 0,
      zipBytes: 0, compressionSavedPct: 0, zipSavedPct: 0, savedPct: 0 };
  }
  /* Prépare le ZIP (analyse + compression + ZIP) et rend le rapport de
     gain, sans rien envoyer : c'est ce qui s'affiche avant l'envoi. */
  function prepareZipUpload(files, opts) {
    var zip = zipApi();
    var o = opts || {};
    if (!zip || !zip.prepareZip) return Promise.resolve(emptyZipReport(o.zipName || ""));
    var compressor = null;
    if (typeof window !== "undefined" && window.FameCompression) compressor = window.FameCompression;
    else if (typeof globalThis !== "undefined" && globalThis.FameCompression) compressor = globalThis.FameCompression;
    return zip.prepareZip(files, { zipName: o.zipName,
      zipPrefix: o.zipPrefix || "omega-fichiers", kind: o.kind || "attachment",
      compressor: compressor, deflate: o.deflate });
  }
  /* Envoie plusieurs fichiers regroupés en un seul ZIP sur Drive.
     STRICT v1.4.1 : si le ZIP n'a pu être préparé (compression absente,
     tous les fichiers exclus), rien n'est envoyé ; les fichiers exclus
     sont signalés dans le résultat, jamais envoyés tels quels. */
  function uploadZip(files, meta) {
    var m = meta || {};
    return prepareZipUpload(files, m.zipOptions).then(function (prep) {
      if (!prep.ok) return { ok: false, reason: prep.reason || "zip-impossible",
        excluded: prep.excluded || [] };
      if (!prep.files || !prep.files.length) {
        return { ok: false, reason: "tous-exclus", excluded: prep.excluded || [] };
      }
      var zipFile = prep.zipBlob;
      if (typeof File !== "undefined") {
        try { zipFile = new File([prep.zipBlob], prep.zipName, { type: "application/zip" }); } catch (e) {}
      } else if (prep.zipBlob) {
        try { prep.zipBlob.name = prep.zipName; } catch (e) {}
      }
      return uploadFile(zipFile, { kind: "zip" }).then(function (res) {
        if (res.ok) { res.report = prep; res.zipName = prep.zipName;
          res.excluded = prep.excluded || []; }
        return res;
      });
    });
  }
  /* Récupère un ZIP depuis Drive et le décompresse (fichiers d'origine). */
  function downloadZip(id) {
    var zip = zipApi();
    if (!zip || !zip.unzip) return Promise.resolve({ ok: false, reason: "zip-non-disponible" });
    return downloadBlob(id).then(function (res) {
      if (!res.ok) return res;
      return zip.unzip(res.buffer).then(function (files) {
        return { ok: true, id: id, files: files };
      }).catch(function (err) {
        return { ok: false, reason: (err && err.message) || "zip-invalide" };
      });
    });
  }

  /* --- Export de la conversation affichée dans la boîte de chat. --- */
  function readConversationFromDom() {
    if (typeof document === "undefined") return [];
    var log = document.getElementById("omegaSimpleLog");
    if (!log) return [];
    var bubbles = log.querySelectorAll ? log.querySelectorAll(".bubble") : [];
    var entries = [];
    for (var i = 0; i < bubbles.length; i++) {
      var b = bubbles[i];
      var whoEl = b.querySelector ? b.querySelector(".who") : null;
      var bodyEl = b.querySelector ? b.querySelector(".body") : null;
      entries.push({
        who: whoEl ? whoEl.textContent : "OMEGA",
        text: bodyEl ? bodyEl.textContent : (b.textContent || "")
      });
    }
    return entries;
  }
  function exportConversation() {
    var entries = readConversationFromDom();
    if (!entries.length) return Promise.resolve({ ok: false, reason: "conversation-vide" });
    return saveText(conversationFileName(), formatConversation(entries),
      "text/plain;charset=utf-8", { kind: "conversation" });
  }

  /* --- Panneau dans la console OMEGA AI (conteneur #omega-drive-panel). --- */
  function mountPanel(container) {
    if (typeof document === "undefined" || !container) return false;
    function render() {
      container.innerHTML = "";
      var title = document.createElement("h3");
      title.textContent = t("Google Drive — mes créations OMEGA AI",
        "Google Drive — my OMEGA AI creations");
      container.appendChild(title);
      var note = document.createElement("p");
      note.className = "sub";
      note.textContent = t("Compte Google Drive d'OMEGA AI : famesoftwaresupport@gmail.com (Drive de Kit2, 100 Go) — connectez-vous avec ce compte Google : vos créations et vos exports OMEGA AI sont enregistrés dans un dossier « OMEGA AI » de ce Drive — ils restent à vous, OMEGA AI ne garde que le lien. Seule la version compressée de vos fichiers est envoyée sur Drive — l'original n'est jamais stocké, ni sur OMEGA AI ni sur Drive.",
        "OMEGA AI Google Drive account: famesoftwaresupport@gmail.com (Kit2 Drive, 100 GB) — sign in with this Google account: your OMEGA AI creations and exports are saved in an « OMEGA AI » folder in this Drive — they stay yours, OMEGA AI only keeps the link. Only the compressed version of your files is sent to Drive — the original is never stored, neither on OMEGA AI nor on Drive.");
      container.appendChild(note);
      var zipNote = document.createElement("p");
      zipNote.className = "sub";
      zipNote.textContent = t("ZIP : plusieurs fichiers peuvent être regroupés en un seul ZIP avant l'envoi — analyse, puis compression, puis ZIP ; le gain s'affiche avant l'envoi, et le ZIP se décompresse à la récupération.",
        "ZIP: several files can be grouped into a single ZIP before upload — analysis, then compression, then ZIP; the gain is shown before sending, and the ZIP can be unzipped when retrieved.");
      container.appendChild(zipNote);
      var status = document.createElement("p");
      status.className = "drive-status";
      status.setAttribute("role", "status");
      container.appendChild(status);
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn small drive-btn";
      container.appendChild(btn);
      var exportBtn = document.createElement("button");
      exportBtn.type = "button";
      exportBtn.className = "btn small drive-export-btn";
      exportBtn.textContent = t("Exporter la conversation sur Drive",
        "Export conversation to Drive");
      container.appendChild(exportBtn);
      /* Envoi d'un fichier (compressé) sur Drive : analyse affichée
         avant l'envoi, puis gain avant/après (v1.3.0, Steve). */
      var fileLabel = document.createElement("label");
      fileLabel.className = "sub drive-upload-label";
      fileLabel.textContent = t("Enregistrer un fichier sur Drive (compressé) :",
        "Save a file to Drive (compressed):");
      container.appendChild(fileLabel);
      var fileInput = document.createElement("input");
      fileInput.type = "file";
      fileInput.className = "drive-upload-input";
      container.appendChild(fileInput);
      var fileInfo = document.createElement("p");
      fileInfo.className = "sub drive-upload-info";
      fileInfo.setAttribute("role", "status");
      container.appendChild(fileInfo);
      var saved = document.createElement("p");
      saved.className = "sub drive-saved";
      container.appendChild(saved);
      var refresh = function () {
        var list = listSaved();
        saved.textContent = list.length
          ? t(list.length + " fichier(s) enregistré(s) dans votre Google Drive.",
            list.length + " file(s) saved to your Google Drive.")
          : "";
        getConfig().then(function (cfg) {
          if (!cfg.enabled) {
            status.textContent = t("Google Drive pas encore activé sur OMEGA AI (configuration serveur à venir — création de l'app Google + route /api/omega/drive/config).",
              "Google Drive not enabled on OMEGA AI yet (server setup pending — Google app creation + /api/omega/drive/config route).");
            btn.disabled = true;
            exportBtn.disabled = true;
            btn.textContent = t("Connecter Google Drive", "Connect Google Drive");
            return;
          }
          btn.disabled = false;
          exportBtn.disabled = !isConnected();
          fileInput.disabled = !isConnected();
          if (cfg.serviceAccount) {
            /* P0 : Drive côté serveur (compte de service). La connexion
               Google navigateur (GIS) ne s'applique plus ; la lecture
               passe par les routes serveur, session requise. */
            status.textContent = t("Drive configuré côté serveur (compte de service" + (cfg.serviceAccountEmail ? " : " + cfg.serviceAccountEmail : "") + ") — lecture via les routes serveur /api/omega/drive/list, connexion au compte requise. Aucune connexion Google navigateur à lancer.",
              "Drive configured server-side (service account" + (cfg.serviceAccountEmail ? ": " + cfg.serviceAccountEmail : "") + ") — read via the server routes /api/omega/drive/list, account login required. No browser Google sign-in to start.");
            btn.textContent = t("Connecter Google Drive", "Connect Google Drive");
          } else if (isConnected()) {
            status.textContent = t("Connecté au Google Drive de famesoftwaresupport@gmail.com (100 Go) — vos créations et exports OMEGA AI y seront enregistrés, dossier « OMEGA AI ». Seule la version compressée de vos fichiers y est envoyée.",
              "Connected to the famesoftwaresupport@gmail.com Google Drive (100 GB) — your OMEGA AI creations and exports will be saved there, in the « OMEGA AI » folder. Only the compressed version of your files is sent there.");
            btn.textContent = t("Déconnecter Google Drive", "Disconnect Google Drive");
          } else {
            status.textContent = t("Non connecté — connectez-vous avec le compte famesoftwaresupport@gmail.com (Drive de Kit2, 100 Go).",
              "Not connected — sign in with the famesoftwaresupport@gmail.com account (Kit2 Drive, 100 GB).");
            btn.textContent = t("Connecter Google Drive", "Connect Google Drive");
          }
        });
      };
      btn.addEventListener("click", function () {
        if (isConnected()) {
          disconnect().then(refresh);
        } else {
          status.textContent = t("Connexion à Google…", "Connecting to Google…");
          connect().then(refresh).catch(function (err) {
            status.textContent = err && err.message ? err.message :
              t("Connexion impossible.", "Connection impossible.");
          });
        }
      });
      exportBtn.addEventListener("click", function () {
        status.textContent = t("Export vers Google Drive…", "Exporting to Google Drive…");
        exportConversation().then(function (res) {
          if (res.ok) {
            status.textContent = t("Conversation enregistrée sur votre Google Drive.",
              "Conversation saved to your Google Drive.");
          } else {
            status.textContent = t("Export impossible : " + res.reason + ".",
              "Export failed: " + res.reason + ".");
          }
          refresh();
        });
      });
      fileInput.addEventListener("change", function () {
        var file = fileInput.files && fileInput.files[0];
        if (!file) return;
        var comp = compressionApi();
        if (comp && comp.analyzeFile) {
          comp.analyzeFile(file).then(function (a) {
            if (a && comp.analysisLine) fileInfo.textContent = comp.analysisLine(a);
          }).catch(function () {});
        }
        fileInfo.textContent = t("Analyse et compression…", "Analyzing and compressing…");
        uploadCompressed(file, { kind: "creation" }).then(function (res) {
          if (res.ok) {
            fileInfo.textContent = t("Version réduite enregistrée sur Drive : " +
              (res.gain || "") + ". L'original n'est jamais stocké.",
              "Reduced version saved to Drive: " +
              (res.gain || "") + ". The original is never stored.");
          } else {
            fileInfo.textContent = t("Envoi impossible : " + res.reason +
              ". L'original n'a pas été envoyé.",
              "Upload failed: " + res.reason + ". The original was not sent.");
          }
          refresh();
        });
      });
      refresh();
      return true;
    }
    render();
    return true;
  }

  var api = {
    VERSION: VERSION,
    SERVER: SERVER,
    DRIVE_SCOPE: DRIVE_SCOPE,
    DRIVE_ACCOUNT: DRIVE_ACCOUNT,
    DRIVE_QUOTA_BYTES: DRIVE_QUOTA_BYTES,
    DRIVE_QUOTA_LABEL: DRIVE_QUOTA_LABEL,
    FOLDER_NAME: FOLDER_NAME,
    getConfig: getConfig,
    connect: connect,
    disconnect: disconnect,
    isConnected: isConnected,
    ensureFolder: ensureFolder,
    uploadFile: uploadFile,
    uploadCompressed: uploadCompressed,
    saveText: saveText,
    prepareZipUpload: prepareZipUpload,
    uploadZip: uploadZip,
    downloadBlob: downloadBlob,
    downloadZip: downloadZip,
    listFiles: listFiles,
    downloadText: downloadText,
    exportConversation: exportConversation,
    listSaved: listSaved,
    mountPanel: mountPanel,
    folderQuery: folderQuery,
    filesInFolderQuery: filesInFolderQuery,
    driveFileMetadata: driveFileMetadata,
    isDriveId: isDriveId,
    driveViewLink: driveViewLink,
    formatConversation: formatConversation,
    conversationFileName: conversationFileName
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.OmegaDrive = api;
})();
