/* ==========================================================================
   OMEGA AI — Pipeline d'envoi v1.0.0 (8 déc. 2026, Steve)
   « Lancer now » — développement OMEGA AI à 100 % seulement.

   decideUpload() AVANT CHAQUE ENVOI sur le Drive 100 Go
   (famesoftwaresupport@gmail.com, dossier « OMEGA AI ») :

   1. DÉCISION (FameHotCold.decideUpload, manifeste hot-cold-manifest.json)
      - reuse : contenu déjà en ligne (même SHA-1 git) -> URL canonique
        réutilisée, 0 octet stocké, aucun envoi.
      - cold-drive : original / archive (WAV, FLAC, PSD, ZIP, .bak…)
        -> regroupé en ZIP (OmegaDrive.uploadZip) : analyse + compression
        maximale + ZIP strict, jamais l'original tel quel.
      - upload-hot : nouveau contenu chaud -> OmegaDrive.uploadCompressed
        (analyse + compression maximale, l'original n'est jamais envoyé).
   2. Sans FameHotCold ou sans manifeste : décision par classification
      seulement (jamais de faux « reuse ») ; l'envoi n'est jamais bloqué
      par la décision — seul un envoi impossible (Drive non connecté,
      compression absente, tous exclus) est refusé, par OmegaDrive.
   3. Le pipeline BRANCHE les envois existants (install) : il enveloppe
      OmegaDrive.uploadCompressed / uploadZip / saveText, de sorte que
      TOUT envoi Drive — panneau, export de conversation, pièces jointes
      — passe par decideUpload() d'abord. saveText (exports textuels) :
      décision consultée pour la déduplication, envoi inchangé ensuite
      (texte d'export, déjà minimal).
   4. Aucun secret, aucun identifiant : le compte Drive est celui déjà
      affiché par omega-drive.js v1.4.1.
   ========================================================================== */
(function (global) {
  "use strict";

  var VERSION = "1.0.0";
  var DATE = "2026-12-08";
  var MANIFEST_URL = "assets/hot-cold-manifest.json";
  var DRIVE_ACCOUNT = "famesoftwaresupport@gmail.com";
  var DRIVE_TOTAL_OCTETS = 107374182400; /* 100 Go */

  var _registryPromise = null;

  function hotColdApi() {
    if (typeof global !== "undefined" && global.FameHotCold) return global.FameHotCold;
    if (typeof window !== "undefined" && window.FameHotCold) return window.FameHotCold;
    return null;
  }
  function driveApi() {
    if (typeof global !== "undefined" && global.OmegaDrive) return global.OmegaDrive;
    if (typeof window !== "undefined" && window.OmegaDrive) return window.OmegaDrive;
    return null;
  }
  function fetchFn() {
    if (typeof global !== "undefined" && global.fetch) return global.fetch;
    if (typeof window !== "undefined" && window.fetch) return window.fetch;
    return null;
  }

  /* Manifeste chaud/froid : chargé une fois, mis en cache. En échec
     (404, hors ligne, JSON invalide) : null — la décision se fait alors
     par classification seulement, jamais de faux « reuse ». */
  function loadRegistry(url) {
    if (_registryPromise) return _registryPromise;
    var hc = hotColdApi();
    var f = fetchFn();
    if (!hc || !hc.Registry || !f) {
      _registryPromise = Promise.resolve(null);
      return _registryPromise;
    }
    _registryPromise = f(url || MANIFEST_URL, { cache: "no-store" })
      .then(function (res) { if (!res.ok) throw new Error("manifeste-" + res.status); return res.json(); })
      .then(function (m) { return new hc.Registry(m); })
      .catch(function () { return null; });
    return _registryPromise;
  }
  function resetRegistryCache() { _registryPromise = null; return { ok: true }; }

  /* SHA-1 git du contenu (« blob <taille>\0 » + contenu), même valeur que
     le manifeste. Sans crypto.subtle ou sans lecture du fichier : null,
     la décision se fait sans SHA (jamais de faux « reuse »). */
  function sha1Of(file) {
    var hc = hotColdApi();
    if (!hc || typeof hc.sha1Hex !== "function") return Promise.resolve(null);
    if (!file || typeof file.arrayBuffer !== "function") return Promise.resolve(null);
    return file.arrayBuffer().then(function (buf) {
      return hc.sha1Hex(new Uint8Array(buf));
    }).catch(function () { return null; });
  }

  /* Décision avant envoi d'un fichier. Retourne toujours une décision :
     { decision: 'reuse'|'upload-hot'|'cold-drive', url?, reason }. */
  function decide(file) {
    var hc = hotColdApi();
    if (!hc || typeof hc.decideUpload !== "function") {
      return Promise.resolve({ decision: "upload-hot", reason: "hot-cold-absent" });
    }
    return Promise.all([loadRegistry(), sha1Of(file)]).then(function (parts) {
      var registry = parts[0];
      var sha = parts[1];
      return hc.decideUpload({ name: (file && file.name) || "", size: (file && file.size) || 0, sha1: sha }, registry);
    });
  }

  function reusedResult(decision, file) {
    return { ok: true, reused: true, decision: "reuse", url: decision.url || null,
      name: (file && file.name) || "", reason: decision.reason || "Contenu déjà en ligne : URL canonique réutilisée, 0 octet stocké." };
  }

  /* Envoi d'UN fichier par la décision : reuse / ZIP froid / compressé chaud. */
  function upload(file, meta) {
    if (!file) return Promise.resolve({ ok: false, reason: "fichier-vide" });
    var d = driveApi();
    if (!d || typeof d.uploadCompressed !== "function") {
      return Promise.resolve({ ok: false, reason: "drive-non-disponible" });
    }
    return decide(file).then(function (dec) {
      if (dec.decision === "reuse") return reusedResult(dec, file);
      if (dec.decision === "cold-drive") {
        if (typeof d.uploadZip !== "function") return { ok: false, reason: "zip-non-disponible" };
        return d.uploadZip([file], meta).then(function (res) { res.decision = "cold-drive"; return res; });
      }
      return d.uploadCompressed(file, meta).then(function (res) { res.decision = "upload-hot"; return res; });
    });
  }

  /* Envoi de PLUSIEURS fichiers : les réutilisés sont retirés du ZIP,
     les autres sont regroupés en un seul ZIP (compression + ZIP strict). */
  function uploadMany(files, meta) {
    var list = Array.prototype.slice.call(files || []);
    if (!list.length) return Promise.resolve({ ok: false, reason: "fichier-vide" });
    var d = driveApi();
    if (!d || typeof d.uploadZip !== "function") {
      return Promise.resolve({ ok: false, reason: "drive-non-disponible" });
    }
    return Promise.all(list.map(function (f) {
      return decide(f).then(function (dec) { return { file: f, decision: dec }; });
    })).then(function (pairs) {
      var reused = [];
      var rest = [];
      pairs.forEach(function (p) {
        if (p.decision.decision === "reuse") reused.push(reusedResult(p.decision, p.file));
        else rest.push(p.file);
      });
      if (!rest.length) {
        return { ok: true, reused: reused, files: [], decision: "reuse",
          reason: "Tous les fichiers sont déjà en ligne (déduplication) : 0 octet envoyé." };
      }
      return d.uploadZip(rest, meta).then(function (res) {
        res.reused = reused;
        res.decision = res.decision || "upload-zip";
        return res;
      });
    });
  }

  /* --- Branchement des envois existants d'OmegaDrive ----------------------
     Enveloppe uploadCompressed / uploadZip / saveText : chaque envoi passe
     par decide() d'abord. Idempotent : une seconde installation ne
     ré-enveloppe pas. Les originaux sont conservés sur l'API et
     restaurables via uninstall(). */
  var _orig = null;
  function install() {
    var d = driveApi();
    if (!d) return { ok: false, reason: "drive-absent" };
    if (d.__omegaPipelineWrapped) return { ok: true, raison: "deja-branche" };
    _orig = {
      uploadCompressed: d.uploadCompressed,
      uploadZip: d.uploadZip,
      saveText: d.saveText
    };
    if (typeof _orig.uploadCompressed === "function") {
      d.uploadCompressed = function (file, meta) {
        return decide(file).then(function (dec) {
          if (dec.decision === "reuse") return reusedResult(dec, file);
          if (dec.decision === "cold-drive") {
            if (typeof _orig.uploadZip !== "function") return { ok: false, reason: "zip-non-disponible" };
            return _orig.uploadZip([file], meta).then(function (res) { res.decision = "cold-drive"; return res; });
          }
          return _orig.uploadCompressed(file, meta).then(function (res) { res.decision = "upload-hot"; return res; });
        });
      };
    }
    if (typeof _orig.uploadZip === "function") {
      d.uploadZip = function (files, meta) {
        var list = Array.prototype.slice.call(files || []);
        return Promise.all(list.map(function (f) {
          return decide(f).then(function (dec) { return { file: f, decision: dec }; });
        })).then(function (pairs) {
          var reused = [];
          var rest = [];
          pairs.forEach(function (p) {
            if (p.decision.decision === "reuse") reused.push(reusedResult(p.decision, p.file));
            else rest.push(p.file);
          });
          if (!rest.length) {
            return { ok: true, reused: reused, files: [], decision: "reuse",
              reason: "Tous les fichiers sont déjà en ligne (déduplication) : 0 octet envoyé." };
          }
          return _orig.uploadZip(rest, meta).then(function (res) { res.reused = reused; return res; });
        });
      };
    }
    if (typeof _orig.saveText === "function") {
      d.saveText = function (name, text, mimeType, meta) {
        var blob = null;
        try {
          blob = new Blob([String(text == null ? "" : text)], { type: mimeType || "text/plain;charset=utf-8" });
          blob.name = name || ("omega-export-" + Date.now() + ".txt");
        } catch (e) { return _orig.saveText(name, text, mimeType, meta); }
        return decide(blob).then(function (dec) {
          if (dec.decision === "reuse") return reusedResult(dec, blob);
          return _orig.saveText(name, text, mimeType, meta);
        });
      };
    }
    try { d.__omegaPipelineWrapped = true; } catch (e) {}
    return { ok: true, raison: "branche", envois: ["uploadCompressed", "uploadZip", "saveText"] };
  }
  function uninstall() {
    var d = driveApi();
    if (!d || !_orig) return { ok: false, reason: "non-branche" };
    if (_orig.uploadCompressed) d.uploadCompressed = _orig.uploadCompressed;
    if (_orig.uploadZip) d.uploadZip = _orig.uploadZip;
    if (_orig.saveText) d.saveText = _orig.saveText;
    try { d.__omegaPipelineWrapped = false; } catch (e) {}
    _orig = null;
    return { ok: true };
  }
  function isInstalled() {
    var d = driveApi();
    return !!(d && d.__omegaPipelineWrapped);
  }

  var api = {
    VERSION: VERSION, DATE: DATE,
    MANIFEST_URL: MANIFEST_URL,
    DRIVE_ACCOUNT: DRIVE_ACCOUNT, DRIVE_TOTAL_OCTETS: DRIVE_TOTAL_OCTETS,
    decide: decide, loadRegistry: loadRegistry, resetRegistryCache: resetRegistryCache,
    sha1Of: sha1Of, upload: upload, uploadMany: uploadMany,
    install: install, uninstall: uninstall, isInstalled: isInstalled
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof global !== "undefined") global.OmegaUploadPipeline = api;

  /* Branchement automatique dans le navigateur (script chargé après
     omega-drive.js dans index.html). Si OmegaDrive n'est pas encore là,
     on réessaie au DOMContentLoaded — jamais bloquant. */
  (function autoInstall() {
    function go() { try { install(); } catch (e) {} }
    if (typeof document !== "undefined") {
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go);
      else go();
    }
    go();
  })();
})(typeof globalThis !== "undefined" ? globalThis : this);
