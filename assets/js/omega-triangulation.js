/* ==========================================================================
   OMEGA AI — Triangulation du stockage v1.0.0 (8 déc. 2026, Steve)
   Chantier C/3 : R2 (principal) + Google Drive (repli) + Backblaze B2
   (3e repli), avec bascule automatique. Même triangle que XchanGe
   (xchange-triangulation.js v1.0.0), adapté à la console OMEGA AI.
   - Pour chaque envoi : on essaie R2 d'abord, puis Drive, puis B2, dans
     cet ordre ; la première route qui répond gagne. Une route lente
     (> 5 s à la sonde) est sautée quand une route plus rapide est
     disponible (bascule « route-lente », journalisée).
   - Pour chaque lecture : resolveUrl() essaie les emplacements connus
     du fichier (R2, puis Drive, puis B2) avec une sonde HEAD, et rend
     la première URL joignable ; la bascule est journalisée.
   - Détection d'échec : statut HTTP non-2xx, délai dépassé, hors ligne,
     réponse invalide. Chaque bascule est journalisée en local
     (localStorage `omega-triangulation-log-v1`, 200 entrées max,
     jamais envoyée nulle part).
   - Capacités gratuites : R2 10 Go + Drive 15 Go (compte Google de
     l'utilisateur) + B2 10 Go = 35 Go bruts triangulés. L'objectif
     « 90 Go effectifs » exige un ratio de compression moyen d'environ
     2,6× (90 / 35) — à mesurer, jamais affirmé ici.
   - Compte Google Drive désigné pour OMEGA AI : famesofware@gmail.com
     (orthographe exacte de Steve). Drive v1 (navigateur) : OmegaDrive,
     jeton en mémoire seulement. Drive v2 (serveur) :
     POST /api/omega/drive/upload (jeton de rafraîchissement chiffré
     en D1, Kit1).
   - R2 et B2 passent uniquement par le Worker (routes
     /api/omega/media/* et /api/omega/media/b2/*, spec en
     docs/omega-drive/SPEC-serveur-triangulation-omega.md) : aucune clé
     R2/B2, aucun secret dans ce fichier ni dans GitHub. La génération
     réelle MP3/JPG/MP4 d'OMEGA AI reste à brancher côté serveur
     (routes /api/omega/generate en 404) : ce module stocke les fichiers
     qu'OMEGA AI produit ou reçoit, il ne les génère pas.
   - Sans serveur (routes en 404) : les routes concernées sont marquées
     indisponibles, la bascule va aux routes restantes. Rien n'est
     simulé, aucun faux succès.
   Aucun secret dans ce fichier.
   ========================================================================== */
(function () {
  "use strict";

  var VERSION = "1.0.0";
  var SERVER = "https://fame-server.thastevefame.workers.dev";
  var R2_STATUS_URL = SERVER + "/api/omega/media/status";
  var R2_UPLOAD_URL = SERVER + "/api/omega/media/upload";
  var R2_READ_BASE = SERVER + "/api/omega/media";
  var DRIVE_STATUS_URL = SERVER + "/api/omega/drive/status";
  var DRIVE_UPLOAD_URL = SERVER + "/api/omega/drive/upload";
  var B2_STATUS_URL = SERVER + "/api/omega/media/b2/status";
  var B2_UPLOAD_URL = SERVER + "/api/omega/media/b2/upload";
  var B2_READ_BASE = SERVER + "/api/omega/media/b2";
  var LOG_KEY = "omega-triangulation-log-v1";
  var LOG_MAX = 200;
  var HEALTH_TTL_MS = 60 * 1000;
  var PROBE_TIMEOUT_MS = 5000;
  var UPLOAD_TIMEOUT_MS = 120000;
  var SLOW_MS = 5000; /* au-delà, la route est « lente » et sautée si une
                         route plus rapide est disponible */
  var MAX_FILE_BYTES = 100 * 1024 * 1024;
  var GB = 1024 * 1024 * 1024;
  var CAPACITY = { r2Bytes: 10 * GB, driveBytes: 15 * GB, b2Bytes: 10 * GB };
  CAPACITY.totalBytes = CAPACITY.r2Bytes + CAPACITY.driveBytes + CAPACITY.b2Bytes;
  var RATIO_FOR_90_GB = 90 / 35; /* 90 Go effectifs / 35 Go bruts ≈ 2,57 */
  var DRIVE_ACCOUNT = "famesofware@gmail.com";

  var _health = null;
  var _healthAt = 0;
  var _healthPromise = null;
  var _legs = null;      /* jambes injectées (tests) : { r2, drive, b2 } */
  var _fetchFn = null;   /* fetch injecté (tests) */
  var _logMemory = [];   /* journal quand localStorage est absent (Node) */

  function lang() {
    return (typeof document !== "undefined" && document.documentElement.lang === "en") ? "en" : "fr";
  }
  function t(fr, en) { return lang() === "en" ? en : fr; }
  function fetchFn() {
    if (_fetchFn) return _fetchFn;
    if (typeof fetch !== "undefined") return fetch;
    if (typeof window !== "undefined" && window.fetch) return window.fetch;
    return null;
  }
  function authHeaders() {
    try {
      if (typeof window !== "undefined" && window.FamePin && FamePin.authHeaders) {
        return FamePin.authHeaders() || {};
      }
    } catch (e) {}
    return {};
  }
  function myHandle() {
    try {
      if (typeof window !== "undefined" && window.FamePin && FamePin.getEmail) {
        var email = FamePin.getEmail() || "";
        if (email) return email.split("@")[0];
      }
    } catch (e) {}
    return "vous";
  }
  function store() {
    try {
      if (typeof window !== "undefined" && window.localStorage) return window.localStorage;
    } catch (e) {}
    return null;
  }
  function withTimeout(promise, ms, fallback) {
    var timer = null;
    var timeoutPromise = new Promise(function (resolve) {
      timer = setTimeout(function () { resolve(fallback); }, ms);
    });
    return Promise.race([promise, timeoutPromise]).then(function (v) {
      if (timer) clearTimeout(timer);
      return v;
    });
  }
  function formatBytes(n) {
    n = Number(n) || 0;
    if (n < 1024) return n + " o";
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + " Ko";
    if (n < 1024 * 1024 * 1024) return (n / (1024 * 1024)).toFixed(1) + " Mo";
    return (n / (1024 * 1024 * 1024)).toFixed(2) + " Go";
  }
  function sanitizeSegment(s) {
    return String(s || "").replace(/[^A-Za-z0-9._-]/g, "_").replace(/_+/g, "_")
      .replace(/^[._-]+|[._-]+$/g, "").slice(0, 64) || "fichier";
  }
  function objectKey(kind, handle, id, name) {
    var k = sanitizeSegment(kind || "fichier");
    var h = sanitizeSegment(handle || "vous");
    var i = sanitizeSegment(id || ("m" + Date.now().toString(36)));
    var n = sanitizeSegment(name || "media");
    if (!/\.[A-Za-z0-9]{2,5}$/.test(n)) n += ".bin";
    return k + "/" + h + "/" + i + "-" + n;
  }
  function newMediaId() {
    return "m" + Date.now().toString(36) +
      Math.floor(Math.random() * 1296).toString(36);
  }

  /* --- Journal local des bascules (jamais envoyé nulle part). --- */
  function logFailover(entry) {
    var e = entry || {};
    e.date = e.date || new Date().toISOString();
    var list = listFailovers();
    list.push(e);
    while (list.length > LOG_MAX) list.shift();
    var st = store();
    if (st) {
      try { st.setItem(LOG_KEY, JSON.stringify(list)); } catch (err) { _logMemory = list; }
    } else {
      _logMemory = list;
    }
    return e;
  }
  function listFailovers() {
    var st = store();
    if (st) {
      try {
        var raw = st.getItem(LOG_KEY);
        var list = raw ? JSON.parse(raw) : [];
        if (Array.isArray(list)) return list;
      } catch (e) {}
    }
    return _logMemory.slice();
  }
  function clearFailovers() {
    _logMemory = [];
    var st = store();
    if (st) { try { st.removeItem(LOG_KEY); } catch (e) {} }
    return true;
  }

  /* --- Capacités. --- */
  function capacityTable() {
    return { r2Bytes: CAPACITY.r2Bytes, driveBytes: CAPACITY.driveBytes,
      b2Bytes: CAPACITY.b2Bytes, totalBytes: CAPACITY.totalBytes,
      r2Label: formatBytes(CAPACITY.r2Bytes),
      driveLabel: formatBytes(CAPACITY.driveBytes),
      b2Label: formatBytes(CAPACITY.b2Bytes),
      totalLabel: formatBytes(CAPACITY.totalBytes) };
  }
  function effectiveCapacityGB(compressionRatio) {
    var r = Number(compressionRatio) || 1;
    return (CAPACITY.totalBytes * r) / GB;
  }

  /* --- Sonde générique d'un statut serveur (R2 / B2). --- */
  function probeStatusUrl(url) {
    var f = fetchFn();
    if (!f) return Promise.resolve({ available: false, reason: "sans-fetch", latencyMs: 0 });
    var t0 = Date.now();
    return withTimeout(
      f(url, { method: "GET", headers: authHeaders() })
        .then(function (res) {
          if (!res.ok) return { available: false, reason: "serveur-" + res.status, latencyMs: Date.now() - t0 };
          return res.json();
        })
        .then(function (data) {
          if (!data || typeof data !== "object") return { available: false, reason: "reponse-invalide", latencyMs: Date.now() - t0 };
          return { available: !!data.enabled, reason: data.enabled ? "ok" : "desactive",
            latencyMs: Date.now() - t0,
            quotaUsedBytes: data.quotaUsedBytes || 0, quotaBytes: data.quotaBytes || 0 };
        })
        .catch(function () { return { available: false, reason: "hors-ligne", latencyMs: Date.now() - t0 }; }),
      PROBE_TIMEOUT_MS, { available: false, reason: "delai-depasse", latencyMs: PROBE_TIMEOUT_MS });
  }
  /* --- Envoi générique FormData vers le Worker (R2 / B2). --- */
  function uploadToWorker(url, blob, filename, kind, storageName) {
    var f = fetchFn();
    if (!f) return Promise.resolve({ ok: false, reason: "sans-fetch" });
    var fd;
    try {
      fd = new FormData();
      fd.append("file", blob, filename || "media");
      fd.append("kind", kind || "fichier");
      fd.append("handle", myHandle());
      fd.append("key", objectKey(kind, myHandle(), newMediaId(), filename));
    } catch (e) {
      return Promise.resolve({ ok: false, reason: "formdata-indisponible" });
    }
    return withTimeout(
      f(url, { method: "POST", headers: authHeaders(), body: fd })
        .then(function (res) {
          if (!res.ok) return { ok: false, reason: "serveur-" + res.status };
          return res.json();
        })
        .then(function (data) {
          if (!data || !data.url) return { ok: false, reason: "reponse-invalide" };
          return { ok: true, url: data.url, key: data.key || "",
            size: data.size || 0, storage: storageName };
        })
        .catch(function () { return { ok: false, reason: "hors-ligne" }; }),
      UPLOAD_TIMEOUT_MS, { ok: false, reason: "delai-depasse" });
  }

  /* --- Jambes par défaut (une par route). --- */
  function r2Leg() {
    if (_legs && _legs.r2) return _legs.r2;
    return {
      probe: function () { return probeStatusUrl(R2_STATUS_URL); },
      upload: function (blob, filename, kind) {
        return uploadToWorker(R2_UPLOAD_URL, blob, filename, kind, "r2");
      }
    };
  }
  function driveLeg() {
    if (_legs && _legs.drive) return _legs.drive;
    return {
      probe: function () {
        var f = fetchFn();
        var browser = null;
        try {
          if (typeof window !== "undefined" && window.OmegaDrive) browser = window.OmegaDrive;
        } catch (e) {}
        var browserProbe = function () {
          if (!browser || !browser.getConfig) {
            return Promise.resolve({ available: false, reason: "drive-non-charge", latencyMs: 0, mode: "aucun" });
          }
          return browser.getConfig().then(function (cfg) {
            if (!cfg || !cfg.enabled) return { available: false, reason: "drive-non-active", latencyMs: 0, mode: "navigateur" };
            if (browser.isConnected && browser.isConnected()) {
              return { available: true, reason: "ok", latencyMs: 0, mode: "navigateur" };
            }
            return { available: false, reason: "drive-non-connecte", latencyMs: 0, mode: "navigateur" };
          }).catch(function () {
            return { available: false, reason: "drive-erreur", latencyMs: 0, mode: "navigateur" };
          });
        };
        if (!f) return browserProbe();
        var t0 = Date.now();
        return withTimeout(
          f(DRIVE_STATUS_URL, { method: "GET", headers: authHeaders() })
            .then(function (res) {
              if (!res.ok) return null; /* route v2 absente : on essaie le navigateur */
              return res.json();
            })
            .then(function (data) {
              if (!data || typeof data !== "object") return null;
              if (data.connected) {
                return { available: true, reason: "ok", latencyMs: Date.now() - t0, mode: "serveur" };
              }
              return null; /* serveur joignable mais non connecté : navigateur */
            })
            .catch(function () { return null; }),
          PROBE_TIMEOUT_MS, null
        ).then(function (server) {
          if (server) return server;
          return browserProbe().then(function (b) {
            b.latencyMs = Date.now() - t0;
            return b;
          });
        });
      },
      upload: function (blob, filename, kind) {
        var f = fetchFn();
        var browser = null;
        try {
          if (typeof window !== "undefined" && window.OmegaDrive) browser = window.OmegaDrive;
        } catch (e) {}
        var browserUpload = function () {
          if (!browser || !browser.uploadFile) {
            return Promise.resolve({ ok: false, reason: "drive-non-charge" });
          }
          if (!browser.isConnected || !browser.isConnected()) {
            return Promise.resolve({ ok: false, reason: "drive-non-connecte" });
          }
          var file = blob;
          try {
            if (typeof File !== "undefined") file = new File([blob], filename || "media", { type: blob.type || "application/octet-stream" });
            else file.name = filename || file.name || "media";
          } catch (e) {}
          return browser.uploadFile(file, { kind: kind || "fichier" }).then(function (r) {
            if (!r || !r.ok) return { ok: false, reason: (r && r.reason) || "drive-erreur" };
            return { ok: true, url: r.link || "", id: r.id || "", size: blob.size || 0, storage: "drive" };
          });
        };
        if (!f) return browserUpload();
        var fd;
        try {
          fd = new FormData();
          fd.append("file", blob, filename || "media");
          fd.append("kind", kind || "fichier");
          fd.append("handle", myHandle());
        } catch (e) {
          return browserUpload();
        }
        return withTimeout(
          f(DRIVE_UPLOAD_URL, { method: "POST", headers: authHeaders(), body: fd })
            .then(function (res) {
              if (res.ok) return res.json();
              /* Route v2 absente (404), session morte (401), serveur en
                 erreur (5xx) : on essaie le navigateur (GIS). Les refus
                 de validation (400/403/413/415) ne sont pas contournés. */
              if (res.status === 404 || res.status === 401 || res.status >= 500) {
                return { __fallback: true };
              }
              return { ok: false, reason: "serveur-" + res.status };
            })
            .then(function (data) {
              if (data && data.__fallback) return browserUpload();
              if (data && data.ok === false) return data;
              if (!data || !data.id) return { ok: false, reason: "reponse-invalide" };
              return { ok: true, url: data.link || "", id: data.id, size: blob.size || 0, storage: "drive" };
            })
            .catch(function () { return browserUpload(); }),
          UPLOAD_TIMEOUT_MS, { ok: false, reason: "delai-depasse" });
      }
    };
  }
  function b2Leg() {
    if (_legs && _legs.b2) return _legs.b2;
    return {
      probe: function () { return probeStatusUrl(B2_STATUS_URL); },
      upload: function (blob, filename, kind) {
        return uploadToWorker(B2_UPLOAD_URL, blob, filename, kind, "b2");
      }
    };
  }

  /* --- Santé des 3 routes (sonde mise en cache 60 s). --- */
  function probeRoutes(force) {
    var now = Date.now();
    if (!force && _health && now - _healthAt < HEALTH_TTL_MS) {
      return Promise.resolve(_health);
    }
    if (_healthPromise) return _healthPromise;
    _healthPromise = Promise.all([
      r2Leg().probe().catch(function () { return { available: false, reason: "sonde-erreur", latencyMs: 0 }; }),
      driveLeg().probe().catch(function () { return { available: false, reason: "sonde-erreur", latencyMs: 0 }; }),
      b2Leg().probe().catch(function () { return { available: false, reason: "sonde-erreur", latencyMs: 0 }; })
    ]).then(function (parts) {
      _health = { date: new Date().toISOString(),
        r2: parts[0], drive: parts[1], b2: parts[2] };
      _healthAt = Date.now();
      _healthPromise = null;
      return _health;
    });
    return _healthPromise;
  }
  function anyAvailable(health) {
    var h = health || _health;
    return !!(h && ((h.r2 && h.r2.available) || (h.drive && h.drive.available) || (h.b2 && h.b2.available)));
  }

  /* --- Ordre des routes : R2, puis Drive, puis B2. Une route lente
     (> SLOW_MS) est sautée quand une route plus rapide est disponible. --- */
  function orderRoutes(health) {
    var h = health || _health || { r2: {}, drive: {}, b2: {} };
    var order = ["r2", "drive", "b2"];
    var out = [];
    order.forEach(function (name) {
      var part = h[name] || {};
      if (!part.available) {
        out.push({ route: name, usable: false, reason: part.reason || "indisponible" });
        return;
      }
      if (part.latencyMs > SLOW_MS) {
        var faster = order.some(function (other) {
          if (other === name) return false;
          var o = h[other] || {};
          return o.available && (o.latencyMs || 0) < part.latencyMs;
        });
        if (faster) {
          out.push({ route: name, usable: false, reason: "route-lente", latencyMs: part.latencyMs });
          return;
        }
      }
      out.push({ route: name, usable: true, reason: "ok", latencyMs: part.latencyMs || 0 });
    });
    return out;
  }
  function pickRoute(health) {
    var ordered = orderRoutes(health);
    for (var i = 0; i < ordered.length; i++) {
      if (ordered[i].usable) return ordered[i];
    }
    return { route: null, usable: false, reason: "aucune-route" };
  }

  /* --- Envoi triangulé : première route qui répond gagne ; chaque
     échec est journalisé comme bascule. --- */
  function upload(blob, filename, kind, opts) {
    if (!blob) return Promise.resolve({ ok: false, reason: "fichier-vide", attempts: [] });
    var o = opts || {};
    var legs = { r2: r2Leg(), drive: driveLeg(), b2: b2Leg() };
    var attempts = [];
    var failovers = [];
    var probe = o.health ? Promise.resolve(o.health) : probeRoutes(o.forceProbe);
    return probe.then(function (health) {
      var ordered = orderRoutes(health).filter(function (c) { return c.usable; });
      if (!ordered.length) {
        return { ok: false, reason: "aucune-route", attempts: attempts, failovers: failovers };
      }
      var chain = Promise.resolve(null);
      ordered.forEach(function (cand, idx) {
        chain = chain.then(function (done) {
          if (done) return done;
          return legs[cand.route].upload(blob, filename, kind).then(function (r) {
            attempts.push({ route: cand.route, ok: !!(r && r.ok),
              reason: (r && r.reason) || "" });
            if (r && r.ok) {
              var out = { ok: true, url: r.url, key: r.key || "", id: r.id || "",
                size: r.size || 0, storage: cand.route, route: cand.route,
                attempts: attempts, failovers: failovers };
              if (failovers.length) out.failover = failovers[failovers.length - 1];
              return out;
            }
            var next = ordered[idx + 1];
            logFailover({ op: "upload", from: cand.route, to: next ? next.route : "aucune",
              reason: (r && r.reason) || "echec", kind: kind || "fichier",
              size: blob.size || 0 });
            failovers.push({ from: cand.route, to: next ? next.route : null,
              reason: (r && r.reason) || "echec" });
            return null;
          });
        });
      });
      return chain.then(function (done) {
        if (done) return done;
        return { ok: false, reason: "toutes-routes-indisponibles",
          attempts: attempts, failovers: failovers };
      });
    });
  }

  /* --- Lecture triangulée : essaie les emplacements connus du fichier
     (sonde HEAD), rend la première URL joignable. --- */
  function recordLocations(record) {
    var r = record || {};
    if (Array.isArray(r.locations) && r.locations.length) return r.locations.slice();
    var locs = [];
    if (r.url) locs.push({ storage: r.storage || "r2", url: r.url });
    if (r.driveLink && (!r.url || r.driveLink !== r.url)) locs.push({ storage: "drive", url: r.driveLink });
    if (r.driveId) locs.push({ storage: "drive", url: "https://drive.google.com/file/d/" + r.driveId + "/view" });
    if (r.b2Url && (!r.url || r.b2Url !== r.url)) locs.push({ storage: "b2", url: r.b2Url });
    return locs;
  }
  function headOk(url) {
    var f = fetchFn();
    if (!f) return Promise.resolve(true); /* sans fetch : pas de sonde, on fait confiance */
    return withTimeout(
      f(url, { method: "HEAD" })
        .then(function (res) { return !!res.ok; })
        .catch(function () { return false; }),
      PROBE_TIMEOUT_MS, false);
  }
  function resolveUrl(record, opts) {
    var locs = recordLocations(record);
    if (!locs.length) return Promise.resolve({ ok: false, reason: "aucun-emplacement" });
    var failovers = [];
    var chain = Promise.resolve(null);
    locs.forEach(function (loc, idx) {
      chain = chain.then(function (done) {
        if (done) return done;
        return headOk(loc.url).then(function (ok) {
          if (ok) return { ok: true, url: loc.url, storage: loc.storage, failovers: failovers };
          var next = locs[idx + 1];
          logFailover({ op: "read", from: loc.storage, to: next ? next.storage : "aucune",
            reason: "lecture-impossible", url: loc.url });
          failovers.push({ from: loc.storage, to: next ? next.storage : null, reason: "lecture-impossible" });
          return null;
        });
      });
    });
    return chain.then(function (done) {
      if (done) return done;
      return { ok: false, reason: "lecture-impossible", failovers: failovers };
    });
  }

  /* --- Copie miroir (optionnelle, arrière-plan, jamais bloquante). --- */
  function mirror(blob, filename, kind, excludeStorage, opts) {
    if (!blob) return Promise.resolve({ ok: false, reason: "fichier-vide" });
    var probe = (opts && opts.health) ? Promise.resolve(opts.health) : probeRoutes();
    return probe.then(function (health) {
      var ordered = orderRoutes(health).filter(function (c) {
        return c.usable && c.route !== excludeStorage;
      });
      if (!ordered.length) return { ok: false, reason: "aucune-route-miroir" };
      var legs = { r2: r2Leg(), drive: driveLeg(), b2: b2Leg() };
      return legs[ordered[0].route].upload(blob, filename, kind).then(function (r) {
        if (!r || !r.ok) return { ok: false, reason: (r && r.reason) || "miroir-erreur" };
        return { ok: true, url: r.url, key: r.key || "", id: r.id || "",
          size: r.size || 0, storage: ordered[0].route };
      });
    }).catch(function () { return { ok: false, reason: "miroir-erreur" }; });
  }

  /* --- Lignes d'état. --- */
  function isEnabled() {
    return anyAvailable();
  }
  function statusLine() {
    if (!_health) return t("Triangulation R2 + Drive + B2 : vérification…",
      "Triangulation R2 + Drive + B2: checking…");
    var cap = capacityTable();
    var parts = ["r2", "drive", "b2"].map(function (name) {
      var p = _health[name] || {};
      var label = name === "r2" ? "R2" : (name === "drive" ? "Drive" : "B2");
      if (p.available) return label + " ✓ (" + (p.latencyMs || 0) + " ms)";
      return label + " ✗ (" + (p.reason || "indisponible") + ")";
    });
    var active = ["r2", "drive", "b2"].filter(function (n) {
      return _health[n] && _health[n].available;
    }).length;
    return t("Triangulation R2 + Drive + B2 — " + parts.join(", ") +
      " — " + active + "/3 route(s) active(s), " + cap.totalLabel + " bruts.",
      "Triangulation R2 + Drive + B2 — " + parts.join(", ") +
      " — " + active + "/3 route(s) up, " + cap.totalLabel + " raw.");
  }
  function probeStatus(force) {
    return probeRoutes(force).then(function (health) {
      var used = (health.r2.quotaUsedBytes || 0) + (health.b2.quotaUsedBytes || 0);
      var total = CAPACITY.totalBytes;
      return { enabled: anyAvailable(health), quotaUsedBytes: used,
        quotaBytes: total, maxFileBytes: MAX_FILE_BYTES,
        publicBase: R2_READ_BASE, triangulation: health };
    });
  }

  /* --- Configuration (tests). --- */
  function configure(opts) {
    var o = opts || {};
    if (o.fetch) _fetchFn = o.fetch;
    if (o.legs) _legs = o.legs;
    if (typeof o.slowMs === "number") SLOW_MS = o.slowMs;
    if (o.resetHealth) { _health = null; _healthAt = 0; _healthPromise = null; }
    return true;
  }

  var api = {
    VERSION: VERSION,
    SERVER: SERVER,
    R2_STATUS_URL: R2_STATUS_URL,
    R2_UPLOAD_URL: R2_UPLOAD_URL,
    R2_READ_BASE: R2_READ_BASE,
    DRIVE_STATUS_URL: DRIVE_STATUS_URL,
    DRIVE_UPLOAD_URL: DRIVE_UPLOAD_URL,
    B2_STATUS_URL: B2_STATUS_URL,
    B2_UPLOAD_URL: B2_UPLOAD_URL,
    B2_READ_BASE: B2_READ_BASE,
    DRIVE_ACCOUNT: DRIVE_ACCOUNT,
    LOG_KEY: LOG_KEY,
    LOG_MAX: LOG_MAX,
    SLOW_MS: SLOW_MS,
    MAX_FILE_BYTES: MAX_FILE_BYTES,
    CAPACITY: CAPACITY,
    RATIO_FOR_90_GB: RATIO_FOR_90_GB,
    probeRoutes: probeRoutes,
    orderRoutes: orderRoutes,
    pickRoute: pickRoute,
    anyAvailable: anyAvailable,
    upload: upload,
    resolveUrl: resolveUrl,
    recordLocations: recordLocations,
    mirror: mirror,
    probeStatus: probeStatus,
    isEnabled: isEnabled,
    statusLine: statusLine,
    logFailover: logFailover,
    listFailovers: listFailovers,
    clearFailovers: clearFailovers,
    capacityTable: capacityTable,
    effectiveCapacityGB: effectiveCapacityGB,
    objectKey: objectKey,
    formatBytes: formatBytes,
    newMediaId: newMediaId,
    configure: configure
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.OmegaTriangulation = api;
})();
