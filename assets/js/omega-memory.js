/* ==========================================================================
   OMEGA AI — Mémoire persistante v1.0.0 (9 déc. 2026, Steve)
   Lot 1/4 du travail autonome OMEGA AI : la mémoire d'OMEGA AI, stockée
   sur Google Drive (dossier « OMEGA AI »), pour que l'assistant se
   souvienne d'une session à l'autre — sans jamais garder le texte privé
   brut.

   Ce que la mémoire contient :
   - conversations : RÉSUMÉS seulement (nombre d'échanges, sujets
     dominants sous forme de mots-clés, actions demandées, résultat).
     Le texte brut des messages n'est JAMAIS enregistré, ni en local,
     ni sur Drive. summarizeConversation() ne rend que le résumé.
   - preferences : préférences de l'utilisateur (langue, style, sujets).
     Une valeur marquée personnelle est CHIFFRÉE avant tout stockage
     (AES-256-GCM, clé en mémoire seulement) ; sans clé, elle est
     refusée — jamais écrite en clair.
   - tasks : tâches accomplies par OMEGA AI (titre, date, résultat).
   - analyses : analyses passées (minuit, visiteurs, écoutes…).
   - lessons : leçons apprises (erreur, correction, nombre de fois
     appliquée).

   Règles de confidentialité (rappel, 8 déc. 2026) : l'accès aux données
   personnelles est bloqué même pour le compte créateur — chacun ne voit
   que les siennes. La mémoire est donc cloisonnée par utilisateur :
   un identifiant local opaque (userId, fourni à init) sépare les
   snapshots ; la clé de chiffrement vit en mémoire seulement, jamais
   dans localStorage, jamais dans une URL, jamais dans le code.

   Stockage :
   - local : snapshot JSON + index JSON en localStorage
     (clés omega-memory-v1 / omega-memory-index-v1), sauvegarde
     périodique (startAutosave, 60 s par défaut), restauration au
     démarrage (restore() : local d'abord, puis Drive si connecté).
   - Drive : lecture/écriture via omega-drive.js v1.4.0 (OmegaDrive).
     Avant l'envoi : compression + ZIP (FameZip via
     OmegaDrive.uploadZip) — seul le ZIP compressé part sur Drive,
     jamais le JSON brut. Repli : compression seule (uploadCompressed),
     puis texte brut (saveText) avec compressed:false signalé dans le
     résultat. L'index (memoire-index.json, sans aucune donnée
     personnelle : comptes, dates, noms de fichiers seulement) part en
     texte brut.
   - Sous-dossier « memoire/ » : omega-drive.js v1.4.0 n'expose pas de
     création de sous-dossier ; le module utilise donc le dossier
     « OMEGA AI » avec le préfixe de nom « memoire- » et essaie
     drive.ensureSubfolder("memoire") si une version future d'OmegaDrive
     l'expose. Voir README.md, section Limites.

   Dépendances (chargées avant celui-ci sur la page) :
   - assets/js/omega-drive.js v1.4.0 (obligatoire pour Drive)
   - assets/js/fame-zip.js (ZIP, via OmegaDrive.uploadZip)
   - assets/js/omega-compression.js (repli compression)
   Sans OmegaDrive, tout le reste fonctionne en local seulement et
   saveToDrive() rend { ok:false, reason:"drive-non-connecte" }.
   Aucun secret, aucune clé, aucun identifiant client en dur dans ce
   fichier. La configuration Drive (clientId) vient du serveur
   (GET /api/omega/drive/config) via omega-drive.js.
   ========================================================================== */
(function () {
  "use strict";

  var VERSION = "1.0.0";
  var DRIVE_ACCOUNT = "famesoftwaresupport@gmail.com";
  var DRIVE_QUOTA_BYTES = 107374182400; /* 100 Go */
  var DRIVE_FOLDER_NAME = "OMEGA AI";
  var MEMORY_SUBFOLDER = "memoire";
  var MEMORY_PREFIX = "memoire-";
  var INDEX_FILE = "memoire-index.json";
  var SNAPSHOT_KEY = "omega-memory-v1";
  var INDEX_KEY = "omega-memory-index-v1";
  var AUTOSAVE_DEFAULT_MS = 60000;
  var MAX_CONVERSATIONS = 200;
  var MAX_TASKS = 500;
  var MAX_ANALYSES = 200;
  var MAX_LESSONS = 200;
  var MAX_PREFERENCES = 200;
  var MAX_KEYWORDS = 5;
  var ENCRYPT_PREFIX = "omg1.";

  var _userId = "local";
  var _drive = null;      /* OmegaDrive, injecté ou window.OmegaDrive */
  var _storage = null;    /* adaptateur {get,set,remove}, défaut localStorage */
  var _keyB64 = null;     /* clé AES-256-GCM (base64, 32 octets), mémoire seulement */
  var _memory = null;     /* snapshot courant */
  var _dirty = false;
  var _syncDirty = false;
  var _autosaveTimer = null;
  var _lastDriveFile = null; /* { id, name, date } du dernier ZIP envoyé */

  /* --- Stopwords FR/EN pour l'extraction de mots-clés (résumé). --- */
  var STOPWORDS = ("le la les de des du un une et ou mais donc car pour dans sur avec sans " +
    "est sont suis es ai as a avons avez ont ce cet cette ces il elle ils elles nous vous " +
    "je tu on que qui quoi quand comment pourquoi parce plus moins tres aussi aux au en " +
    "par au ce ca cest jaimerais voudrais peux peut pouvez faire etre avoir comme tout " +
    "the a an and or but so for in on with without is are am was were be been have has " +
    "had this that these those it its you we they he she i me my your our their what " +
    "when how why because can could will would should please like want need get make " +
    "do does did not no yes if then than there here all any some more most very just " +
    "about from into over under after before between through during each other which " +
    "who whom whose").split(" ");

  function isObject(v) { return v !== null && typeof v === "object" && !Array.isArray(v); }
  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function nowIso() { return new Date().toISOString(); }
  function nowStamp() {
    var d = new Date();
    function p(n) { return (n < 10 ? "0" : "") + n; }
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) +
      "-" + p(d.getHours()) + p(d.getMinutes());
  }
  function uid(prefix) {
    return (prefix || "m") + "-" + Date.now().toString(36) + "-" +
      Math.floor(Math.random() * 0xffffff).toString(16);
  }
  function emptyMemory() {
    return {
      version: VERSION,
      userId: _userId,
      createdAt: nowIso(),
      updatedAt: nowIso(),
      conversations: [],
      preferences: {},
      tasks: [],
      analyses: [],
      lessons: []
    };
  }
  function storageApi() {
    if (_storage) return _storage;
    if (typeof window !== "undefined" && window.localStorage) {
      return {
        get: function (k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } },
        set: function (k, v) { try { window.localStorage.setItem(k, v); return true; } catch (e) { return false; } },
        remove: function (k) { try { window.localStorage.removeItem(k); } catch (e) {} }
      };
    }
    return null;
  }
  function driveApi() {
    if (_drive) return _drive;
    if (typeof window !== "undefined" && window.OmegaDrive) return window.OmegaDrive;
    if (typeof globalThis !== "undefined" && globalThis.OmegaDrive) return globalThis.OmegaDrive;
    return null;
  }
  function subtleCrypto() {
    if (typeof globalThis !== "undefined" && globalThis.crypto && globalThis.crypto.subtle) {
      return globalThis.crypto.subtle;
    }
    if (typeof window !== "undefined" && window.crypto && window.crypto.subtle) {
      return window.crypto.subtle;
    }
    return null;
  }
  function b64encode(u8) {
    var bin = "";
    for (var i = 0; i < u8.length; i++) bin += String.fromCharCode(u8[i]);
    if (typeof btoa !== "undefined") return btoa(bin);
    return Buffer.from(bin, "binary").toString("base64");
  }
  function b64decode(str) {
    try {
      var bin;
      if (typeof atob !== "undefined") bin = atob(str);
      else bin = Buffer.from(str, "base64").toString("binary");
      var u8 = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      return u8;
    } catch (e) {
      return null;
    }
  }
  function utf8encode(str) {
    if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(str);
    return new Uint8Array(Buffer.from(str, "utf8"));
  }
  function utf8decode(u8) {
    if (typeof TextDecoder !== "undefined") return new TextDecoder().decode(u8);
    return Buffer.from(u8).toString("utf8");
  }

  /* --- Chiffrement local des données personnelles (AES-256-GCM).
     La clé (32 octets, base64) est fournie par l'appelant et gardée en
     mémoire seulement. Format : omg1.<iv base64>.<chiffré+tag base64>.
     Sans clé, recordPreference(personal:true) refuse d'enregistrer. --- */
  function generateKey() {
    var bytes = new Uint8Array(32);
    if (typeof globalThis !== "undefined" && globalThis.crypto && globalThis.crypto.getRandomValues) {
      globalThis.crypto.getRandomValues(bytes);
    } else if (typeof window !== "undefined" && window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(bytes);
    } else {
      throw new Error("crypto-indisponible");
    }
    return b64encode(bytes);
  }
  function setEncryptionKey(keyB64) {
    if (typeof keyB64 !== "string") return { ok: false, reason: "cle-invalide" };
    var raw = b64decode(keyB64);
    if (!raw || raw.length !== 32) {
      return { ok: false, reason: "cle-invalide" };
    }
    _keyB64 = keyB64;
    return { ok: true };
  }
  function clearEncryptionKey() { _keyB64 = null; return { ok: true }; }
  function hasEncryptionKey() { return !!_keyB64; }
  function importKey(keyB64) {
    var subtle = subtleCrypto();
    if (!subtle) return Promise.reject(new Error("crypto-indisponible"));
    return subtle.importKey("raw", b64decode(keyB64), { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }
  function encryptPersonal(text, keyB64) {
    var key = keyB64 || _keyB64;
    if (!key) return Promise.resolve({ ok: false, reason: "cle-absente" });
    var subtle = subtleCrypto();
    if (!subtle) return Promise.resolve({ ok: false, reason: "crypto-indisponible" });
    var iv = new Uint8Array(12);
    if (typeof globalThis !== "undefined" && globalThis.crypto && globalThis.crypto.getRandomValues) {
      globalThis.crypto.getRandomValues(iv);
    } else {
      return Promise.resolve({ ok: false, reason: "crypto-indisponible" });
    }
    return importKey(key).then(function (cryptoKey) {
      return subtle.encrypt({ name: "AES-GCM", iv: iv }, cryptoKey, utf8encode(String(text)));
    }).then(function (ct) {
      return { ok: true, value: ENCRYPT_PREFIX + b64encode(iv) + "." + b64encode(new Uint8Array(ct)) };
    }).catch(function () { return { ok: false, reason: "chiffrement-erreur" }; });
  }
  function decryptPersonal(payload, keyB64) {
    var key = keyB64 || _keyB64;
    if (!key) return Promise.resolve({ ok: false, reason: "cle-absente" });
    if (typeof payload !== "string" || payload.indexOf(ENCRYPT_PREFIX) !== 0) {
      return Promise.resolve({ ok: false, reason: "format-invalide" });
    }
    var parts = payload.slice(ENCRYPT_PREFIX.length).split(".");
    if (parts.length !== 2) return Promise.resolve({ ok: false, reason: "format-invalide" });
    var subtle = subtleCrypto();
    if (!subtle) return Promise.resolve({ ok: false, reason: "crypto-indisponible" });
    return importKey(key).then(function (cryptoKey) {
      return subtle.decrypt({ name: "AES-GCM", iv: b64decode(parts[0]) }, cryptoKey, b64decode(parts[1]));
    }).then(function (pt) {
      return { ok: true, value: utf8decode(new Uint8Array(pt)) };
    }).catch(function () { return { ok: false, reason: "dechiffrement-erreur" }; });
  }
  function isEncryptedValue(v) {
    return typeof v === "string" && v.indexOf(ENCRYPT_PREFIX) === 0;
  }

  /* --- Résumé de conversation : JAMAIS le texte brut.
     Entrées : [{ who, text }] — le texte est lu ici, en local, puis
     jeté. Sortie : échanges, durée, mots-clés dominants (max 5),
     actions demandées (comptées, pas citées), résultat si fourni. --- */
  function extractKeywords(text) {
    var words = String(text || "").toLowerCase()
      .replace(/[^a-zàâäéèêëîïôöùûüç0-9\s-]/g, " ")
      .split(/\s+/);
    var counts = {};
    words.forEach(function (w) {
      if (w.length < 4) return;
      if (STOPWORDS.indexOf(w) !== -1) return;
      counts[w] = (counts[w] || 0) + 1;
    });
    return Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; })
      .slice(0, MAX_KEYWORDS);
  }
  function summarizeConversation(entries, meta) {
    var list = Array.isArray(entries) ? entries : [];
    var userTurns = 0, omegaTurns = 0;
    var userText = "";
    var firstAt = null, lastAt = null;
    list.forEach(function (e) {
      var who = (e && e.who) ? String(e.who).toLowerCase() : "";
      var text = (e && e.text) ? String(e.text) : "";
      if (who.indexOf("user") !== -1 || who.indexOf("utilisateur") !== -1 || who === "steve") {
        userTurns++;
        userText += " " + text;
      } else {
        omegaTurns++;
      }
      if (e && e.at) {
        if (!firstAt) firstAt = e.at;
        lastAt = e.at;
      }
    });
    var m = meta || {};
    return {
      id: m.id || uid("conv"),
      date: m.date || nowIso(),
      turns: list.length,
      userTurns: userTurns,
      omegaTurns: omegaTurns,
      durationMs: (firstAt && lastAt) ? (new Date(lastAt) - new Date(firstAt)) : null,
      topics: extractKeywords(userText),
      outcome: m.outcome || null,
      site: m.site || null
    };
  }

  /* --- Enregistrement (mémoire courante, marquée sale). --- */
  function ensureMemory() {
    if (!_memory) _memory = emptyMemory();
    return _memory;
  }
  function touch() {
    ensureMemory().updatedAt = nowIso();
    _dirty = true;
    _syncDirty = true;
  }
  function prune(list, max) {
    if (list.length > max) list.splice(0, list.length - max);
  }
  function recordConversation(summaryOrEntries, meta) {
    var summary = Array.isArray(summaryOrEntries)
      ? summarizeConversation(summaryOrEntries, meta)
      : summaryOrEntries;
    if (!isObject(summary)) return { ok: false, reason: "resume-invalide" };
    if (summary.text || summary.messages || summary.entries) {
      return { ok: false, reason: "texte-brut-refuse" };
    }
    var mem = ensureMemory();
    summary.id = summary.id || uid("conv");
    summary.date = summary.date || nowIso();
    mem.conversations.push(clone(summary));
    prune(mem.conversations, MAX_CONVERSATIONS);
    touch();
    return { ok: true, id: summary.id };
  }
  function recordPreference(key, value, opts) {
    var o = opts || {};
    if (typeof key !== "string" || !key) return Promise.resolve({ ok: false, reason: "cle-invalide" });
    var mem = ensureMemory();
    if (Object.keys(mem.preferences).length >= MAX_PREFERENCES && !(key in mem.preferences)) {
      return Promise.resolve({ ok: false, reason: "trop-de-preferences" });
    }
    if (o.personal) {
      /* Donnée personnelle : chiffrée, ou refusée — jamais en clair. */
      return encryptPersonal(String(value)).then(function (enc) {
        if (!enc.ok) return enc;
        mem.preferences[key] = { value: enc.value, personal: true, encrypted: true, updatedAt: nowIso() };
        touch();
        return { ok: true, key: key, encrypted: true };
      });
    }
    mem.preferences[key] = { value: value, personal: false, encrypted: false, updatedAt: nowIso() };
    touch();
    return Promise.resolve({ ok: true, key: key, encrypted: false });
  }
  function getPreference(key) {
    var mem = ensureMemory();
    var entry = mem.preferences[key];
    if (!entry) return Promise.resolve({ ok: false, reason: "introuvable" });
    if (entry.encrypted) {
      return decryptPersonal(entry.value).then(function (dec) {
        if (!dec.ok) return dec;
        return { ok: true, key: key, value: dec.value, encrypted: true };
      });
    }
    return Promise.resolve({ ok: true, key: key, value: entry.value, encrypted: false });
  }
  function recordTask(task) {
    if (!isObject(task) || !task.title) return { ok: false, reason: "tache-invalide" };
    var mem = ensureMemory();
    var t = { id: task.id || uid("task"), title: String(task.title).slice(0, 200),
      date: task.date || nowIso(), status: task.status || "terminee",
      result: task.result ? String(task.result).slice(0, 500) : null,
      site: task.site || null };
    mem.tasks.push(t);
    prune(mem.tasks, MAX_TASKS);
    touch();
    return { ok: true, id: t.id };
  }
  function recordAnalysis(analysis) {
    if (!isObject(analysis) || !analysis.kind) return { ok: false, reason: "analyse-invalide" };
    var mem = ensureMemory();
    var a = { id: analysis.id || uid("ana"), kind: String(analysis.kind).slice(0, 100),
      date: analysis.date || nowIso(),
      summary: analysis.summary ? String(analysis.summary).slice(0, 1000) : null,
      figures: isObject(analysis.figures) ? analysis.figures : null,
      site: analysis.site || null };
    mem.analyses.push(a);
    prune(mem.analyses, MAX_ANALYSES);
    touch();
    return { ok: true, id: a.id };
  }
  function recordLesson(lesson) {
    if (!isObject(lesson) || !lesson.lesson) return { ok: false, reason: "lecon-invalide" };
    var mem = ensureMemory();
    var existing = null;
    mem.lessons.forEach(function (l) {
      if (l.lesson === lesson.lesson) existing = l;
    });
    if (existing) {
      existing.appliedCount = (existing.appliedCount || 1) + 1;
      existing.lastAppliedAt = nowIso();
      touch();
      return { ok: true, id: existing.id, appliedCount: existing.appliedCount };
    }
    var l = { id: lesson.id || uid("lesson"), lesson: String(lesson.lesson).slice(0, 500),
      context: lesson.context ? String(lesson.context).slice(0, 300) : null,
      date: lesson.date || nowIso(), appliedCount: 1, lastAppliedAt: nowIso() };
    mem.lessons.push(l);
    prune(mem.lessons, MAX_LESSONS);
    touch();
    return { ok: true, id: l.id, appliedCount: 1 };
  }
  function getMemory() { return clone(ensureMemory()); }
  function getSection(name) {
    var mem = ensureMemory();
    if (!(name in mem)) return null;
    return clone(mem[name]);
  }

  /* --- Index JSON : sans aucune donnée personnelle — comptes, dates,
     noms de fichiers seulement. C'est ce qui part en clair sur Drive. --- */
  function buildIndex(mem) {
    var m = mem || ensureMemory();
    return {
      version: VERSION,
      userId: m.userId,
      updatedAt: m.updatedAt,
      counts: {
        conversations: m.conversations.length,
        preferences: Object.keys(m.preferences).length,
        tasks: m.tasks.length,
        analyses: m.analyses.length,
        lessons: m.lessons.length
      },
      lastConversationAt: m.conversations.length ? m.conversations[m.conversations.length - 1].date : null,
      lastTaskAt: m.tasks.length ? m.tasks[m.tasks.length - 1].date : null,
      lastDriveFile: _lastDriveFile,
      bytes: JSON.stringify(m).length
    };
  }
  function memoryZipName() { return MEMORY_PREFIX + nowStamp() + ".zip"; }

  /* --- Sauvegarde locale (snapshot + index). --- */
  function saveLocal() {
    var store = storageApi();
    if (!store) return { ok: false, reason: "stockage-indisponible" };
    var mem = ensureMemory();
    var ok1 = store.set(SNAPSHOT_KEY + "-" + _userId, JSON.stringify(mem));
    var ok2 = store.set(INDEX_KEY + "-" + _userId, JSON.stringify(buildIndex(mem)));
    _dirty = !(ok1 && ok2) ? true : false;
    return { ok: !!(ok1 && ok2), bytes: JSON.stringify(mem).length };
  }
  function loadLocal() {
    var store = storageApi();
    if (!store) return { ok: false, reason: "stockage-indisponible" };
    var raw = store.get(SNAPSHOT_KEY + "-" + _userId);
    if (!raw) return { ok: false, reason: "memoire-locale-absente" };
    try {
      var parsed = JSON.parse(raw);
      if (!isObject(parsed) || !Array.isArray(parsed.conversations)) {
        return { ok: false, reason: "memoire-locale-invalide" };
      }
      _memory = parsed;
      _memory.userId = _userId;
      return { ok: true, updatedAt: parsed.updatedAt || null };
    } catch (e) {
      return { ok: false, reason: "memoire-locale-invalide" };
    }
  }

  /* --- Fusion : deux snapshots, le plus récent gagne par section,
     union par id, tri par date. Le local ne contient jamais de texte
     brut ; la fusion ne réintroduit rien d'autre. --- */
  function mergeMemories(local, remote) {
    if (!isObject(remote)) return clone(local);
    if (!isObject(local)) return clone(remote);
    var out = clone(local);
    function mergeList(key) {
      var byId = {};
      (out[key] || []).forEach(function (e) { byId[e.id] = e; });
      (remote[key] || []).forEach(function (e) { if (e && e.id) byId[e.id] = e; });
      out[key] = Object.keys(byId).map(function (k) { return byId[k]; })
        .sort(function (a, b) { return String(a.date || "") < String(b.date || "") ? -1 : 1; });
    }
    ["conversations", "tasks", "analyses", "lessons"].forEach(mergeList);
    var prefs = clone(out.preferences || {});
    Object.keys(remote.preferences || {}).forEach(function (k) {
      if (!prefs[k] || String((remote.preferences[k] || {}).updatedAt || "") >
          String((prefs[k] || {}).updatedAt || "")) {
        prefs[k] = remote.preferences[k];
      }
    });
    out.preferences = prefs;
    out.updatedAt = String(remote.updatedAt || "") > String(local.updatedAt || "")
      ? remote.updatedAt : local.updatedAt;
    prune(out.conversations, MAX_CONVERSATIONS);
    prune(out.tasks, MAX_TASKS);
    prune(out.analyses, MAX_ANALYSES);
    prune(out.lessons, MAX_LESSONS);
    return out;
  }

  /* --- Drive : envoi du snapshot (ZIP compressé d'abord). --- */
  function snapshotBlob() {
    var json = JSON.stringify(ensureMemory());
    if (typeof Blob !== "undefined") {
      var blob = new Blob([json], { type: "application/json;charset=utf-8" });
      try { blob.name = "memoire.json"; } catch (e) {}
      return blob;
    }
    return null;
  }
  function saveToDrive() {
    var drive = driveApi();
    if (!drive) return Promise.resolve({ ok: false, reason: "drive-non-disponible" });
    if (typeof drive.isConnected !== "function" || !drive.isConnected()) {
      return Promise.resolve({ ok: false, reason: "drive-non-connecte" });
    }
    var zipName = memoryZipName();
    var indexJson = JSON.stringify(buildIndex(ensureMemory()));
    /* Index en clair (aucune donnée personnelle) — toujours envoyé. */
    var indexPromise = (typeof drive.saveText === "function")
      ? drive.saveText(INDEX_FILE, indexJson, "application/json;charset=utf-8", { kind: "memoire-index" })
      : Promise.resolve({ ok: false, reason: "saveText-absent" });
    var snapshotPromise;
    if (typeof drive.uploadZip === "function") {
      var blob = snapshotBlob();
      if (!blob) return Promise.resolve({ ok: false, reason: "blob-indisponible" });
      snapshotPromise = drive.uploadZip([blob], { kind: "memoire", zipOptions: { zipName: zipName } });
    } else if (typeof drive.uploadCompressed === "function") {
      var b2 = snapshotBlob();
      if (!b2) return Promise.resolve({ ok: false, reason: "blob-indisponible" });
      snapshotPromise = drive.uploadCompressed(b2, { kind: "memoire" });
    } else if (typeof drive.saveText === "function") {
      snapshotPromise = drive.saveText(zipName.replace(/\.zip$/, ".json"),
        JSON.stringify(ensureMemory()), "application/json;charset=utf-8",
        { kind: "memoire" }).then(function (res) {
          res.compressed = false;
          return res;
        });
    } else {
      return Promise.resolve({ ok: false, reason: "drive-envoi-impossible" });
    }
    return Promise.all([indexPromise, snapshotPromise]).then(function (results) {
      var snap = results[1];
      if (snap && snap.ok) {
        _lastDriveFile = { id: snap.id || null, name: snap.zipName || snap.name || zipName, date: nowIso() };
        _dirty = false;
        _syncDirty = false;
        saveLocal();
        return { ok: true, id: snap.id || null, name: _lastDriveFile.name,
          compressed: snap.compressed !== false, indexOk: !!(results[0] && results[0].ok),
          bytes: JSON.stringify(ensureMemory()).length };
      }
      return { ok: false, reason: (snap && snap.reason) || "drive-erreur",
        indexOk: !!(results[0] && results[0].ok) };
    }).catch(function () { return { ok: false, reason: "drive-erreur" }; });
  }

  /* --- Drive : restauration du snapshot le plus récent. --- */
  function latestMemoryFile(files) {
    var best = null;
    (files || []).forEach(function (f) {
      if (!f || typeof f.name !== "string") return;
      if (f.name.indexOf(MEMORY_PREFIX) !== 0) return;
      if (f.name === INDEX_FILE) return;
      if (!best || String(f.modifiedTime || "") > String(best.modifiedTime || "")) best = f;
    });
    return best;
  }
  function readBlobText(blob) {
    if (blob && typeof blob.text === "function") return blob.text();
    if (blob instanceof Uint8Array) return Promise.resolve(utf8decode(blob));
    if (typeof Buffer !== "undefined" && Buffer.isBuffer(blob)) {
      return Promise.resolve(blob.toString("utf8"));
    }
    return Promise.reject(new Error("lecture-impossible"));
  }
  function restoreFromDrive() {
    var drive = driveApi();
    if (!drive) return Promise.resolve({ ok: false, reason: "drive-non-disponible" });
    if (typeof drive.isConnected !== "function" || !drive.isConnected()) {
      return Promise.resolve({ ok: false, reason: "drive-non-connecte" });
    }
    if (typeof drive.listFiles !== "function") {
      return Promise.resolve({ ok: false, reason: "listFiles-absent" });
    }
    return drive.listFiles().then(function (list) {
      if (!list || !list.ok) return { ok: false, reason: (list && list.reason) || "drive-erreur" };
      var file = latestMemoryFile(list.files);
      if (!file) return { ok: false, reason: "memoire-drive-absente" };
      var isZip = /\.zip$/i.test(file.name);
      if (isZip && typeof drive.downloadZip === "function") {
        return drive.downloadZip(file.id).then(function (res) {
          if (!res || !res.ok) return { ok: false, reason: (res && res.reason) || "drive-erreur" };
          var entry = null;
          (res.files || []).forEach(function (f) { if (f && f.name === "memoire.json") entry = f; });
          if (!entry) return { ok: false, reason: "memoire-json-absent-du-zip" };
          return readBlobText(entry.blob).then(function (text) {
            return applyRemoteSnapshot(text, file);
          }).catch(function () { return { ok: false, reason: "lecture-impossible" }; });
        });
      }
      if (typeof drive.downloadText === "function") {
        return drive.downloadText(file.id).then(function (res) {
          if (!res || !res.ok) return { ok: false, reason: (res && res.reason) || "drive-erreur" };
          return applyRemoteSnapshot(res.text, file);
        });
      }
      return { ok: false, reason: "telechargement-impossible" };
    }).catch(function () { return { ok: false, reason: "drive-erreur" }; });
  }
  function applyRemoteSnapshot(text, file) {
    var parsed;
    try {
      parsed = JSON.parse(text);
    } catch (e) {
      return { ok: false, reason: "memoire-drive-invalide" };
    }
    if (!isObject(parsed) || !Array.isArray(parsed.conversations)) {
      return { ok: false, reason: "memoire-drive-invalide" };
    }
    /* Refus : un snapshot distant contenant du texte brut n'est jamais
       fusionné — la mémoire ne stocke que des résumés. */
    var hasRaw = false;
    parsed.conversations.forEach(function (c) {
      if (c && (c.text || c.messages || c.entries)) hasRaw = true;
    });
    if (hasRaw) return { ok: false, reason: "texte-brut-refuse" };
    _memory = mergeMemories(ensureMemory(), parsed);
    _lastDriveFile = { id: file ? file.id : null, name: file ? file.name : null, date: nowIso() };
    _dirty = true;
    _syncDirty = true;
    saveLocal();
    return { ok: true, name: file ? file.name : null, updatedAt: parsed.updatedAt || null };
  }

  function applySyncedSnapshot(parsed) {
    if (!isObject(parsed) || !Array.isArray(parsed.conversations)) {
      return { ok: false, reason: "memoire-distante-invalide" };
    }
    var invalid = false;
    parsed.conversations.forEach(function (conversation) {
      if (!isObject(conversation) || "text" in conversation ||
          "messages" in conversation || "entries" in conversation) {
        invalid = true;
      }
    });
    if (invalid) return { ok: false, reason: "texte-brut-refuse" };
    Object.keys(parsed.preferences || {}).forEach(function (key) {
      var preference = parsed.preferences[key];
      if (preference && preference.personal === true &&
          (preference.encrypted !== true || !isEncryptedValue(preference.value))) invalid = true;
    });
    if (invalid) return { ok: false, reason: "preference-personnelle-non-chiffree" };
    _memory = mergeMemories(ensureMemory(), parsed);
    _memory.userId = _userId;
    _dirty = true;
    _syncDirty = true;
    var saved = saveLocal();
    return saved.ok ? { ok: true, updatedAt: parsed.updatedAt || null } :
      { ok: false, reason: "stockage-local-impossible" };
  }

  /* --- Restauration au démarrage : local d'abord, puis Drive. --- */
  function restore() {
    var local = loadLocal();
    var memorySync = typeof globalThis !== "undefined" ? globalThis.OmegaMemorySync : null;
    if (memorySync && typeof memorySync.isConfigured === "function" &&
        memorySync.isConfigured() && typeof memorySync.sync === "function") {
      return memorySync.sync().then(function (remote) {
        if (remote.ok) {
          return { ok: true, source: "sync", local: local, remote: remote };
        }
        return {
          ok: !!local.ok,
          source: "local",
          local: local,
          remote: remote
        };
      });
    }
    var drive = driveApi();
    if (!drive || typeof drive.isConnected !== "function" || !drive.isConnected()) {
      return Promise.resolve({ ok: local.ok, source: "local", local: local });
    }
    return restoreFromDrive().then(function (remote) {
      return { ok: local.ok || remote.ok, source: remote.ok ? "drive" : "local",
        local: local, remote: remote };
    });
  }

  /* --- Sauvegarde périodique : locale à chaque fois, Drive si
     connecté et modifié depuis la dernière sauvegarde. --- */
  function startAutosave(intervalMs) {
    stopAutosave();
    var ms = Number(intervalMs) > 0 ? Number(intervalMs) : AUTOSAVE_DEFAULT_MS;
    _autosaveTimer = setInterval(function () {
      saveLocal();
      var memorySync = typeof globalThis !== "undefined" ? globalThis.OmegaMemorySync : null;
      if (_syncDirty && memorySync && typeof memorySync.isConfigured === "function" &&
          memorySync.isConfigured() && typeof memorySync.sync === "function") {
        memorySync.sync().then(function (result) {
          if (!result.ok && typeof globalThis.dispatchEvent === "function" &&
              typeof globalThis.CustomEvent === "function") {
            globalThis.dispatchEvent(new CustomEvent("omega-memory-sync", { detail: result }));
          }
        }).catch(function () {
          if (typeof globalThis.dispatchEvent === "function" &&
              typeof globalThis.CustomEvent === "function") {
            globalThis.dispatchEvent(new CustomEvent("omega-memory-sync", {
              detail: { ok: false, reason: "sync-unexpected-error" }
            }));
          }
        });
        return;
      }
      var drive = driveApi();
      if (_syncDirty && drive && typeof drive.isConnected === "function" && drive.isConnected()) {
        saveToDrive().then(function (result) {
          if (!result.ok && typeof globalThis.dispatchEvent === "function" &&
              typeof globalThis.CustomEvent === "function") {
            globalThis.dispatchEvent(new CustomEvent("omega-memory-sync", { detail: result }));
          }
        });
      }
    }, ms);
    if (_autosaveTimer && typeof _autosaveTimer.unref === "function") _autosaveTimer.unref();
    return { ok: true, intervalMs: ms };
  }
  function stopAutosave() {
    if (_autosaveTimer) { clearInterval(_autosaveTimer); _autosaveTimer = null; }
    return { ok: true };
  }
  function clearActiveSession() {
    stopAutosave();
    _userId = "local";
    _keyB64 = null;
    _memory = null;
    _dirty = false;
    _syncDirty = false;
    _lastDriveFile = null;
    return { ok: true };
  }

  /* --- Quota Drive 100 Go : usage local connu, usage Drive inconnu
     côté client (OmegaDrive ne l'expose pas) — signalé tel quel. --- */
  function quotaStatus() {
    var bytes = JSON.stringify(ensureMemory()).length;
    return {
      quotaBytes: DRIVE_QUOTA_BYTES,
      localBytes: bytes,
      driveBytes: null,
      driveBytesKnown: false,
      pct: bytes / DRIVE_QUOTA_BYTES
    };
  }

  function init(opts) {
    var o = opts || {};
    if (typeof o.userId === "string" && o.userId) _userId = o.userId;
    if (o.drive) _drive = o.drive;
    if (o.storage) _storage = o.storage;
    if (typeof o.encryptionKey === "string" && o.encryptionKey) {
      var r = setEncryptionKey(o.encryptionKey);
      if (!r.ok) return { ok: false, reason: r.reason };
    }
    _memory = null;
    _dirty = false;
    _syncDirty = false;
    loadLocal();
    return { ok: true, userId: _userId, restoredLocal: !!(_memory && _memory.conversations) };
  }
  function resetForTests() {
    _userId = "local";
    _drive = null;
    _storage = null;
    _keyB64 = null;
    _memory = null;
    _dirty = false;
    _syncDirty = false;
    _lastDriveFile = null;
    stopAutosave();
  }

  var api = {
    VERSION: VERSION,
    DRIVE_ACCOUNT: DRIVE_ACCOUNT,
    DRIVE_QUOTA_BYTES: DRIVE_QUOTA_BYTES,
    DRIVE_FOLDER_NAME: DRIVE_FOLDER_NAME,
    MEMORY_SUBFOLDER: MEMORY_SUBFOLDER,
    MEMORY_PREFIX: MEMORY_PREFIX,
    INDEX_FILE: INDEX_FILE,
    SNAPSHOT_KEY: SNAPSHOT_KEY,
    INDEX_KEY: INDEX_KEY,
    AUTOSAVE_DEFAULT_MS: AUTOSAVE_DEFAULT_MS,
    init: init,
    summarizeConversation: summarizeConversation,
    recordConversation: recordConversation,
    recordPreference: recordPreference,
    getPreference: getPreference,
    recordTask: recordTask,
    recordAnalysis: recordAnalysis,
    recordLesson: recordLesson,
    getMemory: getMemory,
    applySyncedSnapshot: applySyncedSnapshot,
    getSection: getSection,
    buildIndex: buildIndex,
    mergeMemories: mergeMemories,
    saveLocal: saveLocal,
    loadLocal: loadLocal,
    saveToDrive: saveToDrive,
    restoreFromDrive: restoreFromDrive,
    restore: restore,
    startAutosave: startAutosave,
    stopAutosave: stopAutosave,
    clearActiveSession: clearActiveSession,
    quotaStatus: quotaStatus,
    generateKey: generateKey,
    setEncryptionKey: setEncryptionKey,
    clearEncryptionKey: clearEncryptionKey,
    hasEncryptionKey: hasEncryptionKey,
    encryptPersonal: encryptPersonal,
    decryptPersonal: decryptPersonal,
    isEncryptedValue: isEncryptedValue,
    latestMemoryFile: latestMemoryFile,
    memoryZipName: memoryZipName,
    isDirty: function () { return _dirty; },
    isSyncDirty: function () { return _syncDirty; },
    markSynced: function () { _syncDirty = false; return { ok: true }; },
    resetForTests: resetForTests
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.OmegaMemory = api;
  if (typeof globalThis !== "undefined") globalThis.OmegaMemory = api;
})();
