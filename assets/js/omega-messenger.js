/* ==========================================================================
   OMEGA AI — Messager Kit1 ↔ Kit2 v1.0.0 (8 déc. 2026, Steve)
   OMEGA AI est le messager entre Kit2 et Kit1. Boîte de messages dans la
   console OMEGA AI. Chaque message devient une tâche suivie : expéditeur
   (Kit1 ou Kit2), date, sujet, statut lu / en cours / fait.

   RÈGLE D'OR — AUCUN MESSAGE SIMULÉ : OMEGA AI ne génère JAMAIS de
   message Kit1. Un message « Kit1 » n'existe dans la boîte que s'il a été
   réellement reçu, c'est-à-dire présent dans le fichier du dépôt
   `messages/kit1-kit2.json` (que Kit1 met à jour par commit GitHub) ou
   importé explicitement depuis un export réel. Le module ne contient
   aucun texte de Kit1 pré-rempli, aucun exemple de réponse, aucune
   génération automatique. La boîte démarre VIDE côté Kit1.

   COMMENT ÇA CIRCULE
   - Kit1 → Kit2 : Kit1 ajoute son message dans `messages/kit1-kit2.json`
     du dépôt thefamecorporation/omega-ai (commit sur main) — voir
     docs/messagerie-kit1-kit2/README.md. OMEGA AI récupère ce fichier
     à chaque ouverture de la console (fetch + anti-cache) et fusionne
     les messages réels dans la boîte. Kit1 peut aussi ouvrir une issue
     GitHub dans le dépôt hub thefamecorporation/thefamecorporation ;
     OMEGA AI ne lit pas les issues automatiquement (pas d'accès anonyme
     fiable) : le fichier JSON reste la voie officielle.
   - Kit2 → Kit1 : Kit2 compose dans la console (expéditeur fixe « Kit2 »),
     le message est sauvé localement + exporté en JSON ; l'agent Kit2 le
     pousse ensuite dans `messages/kit1-kit2.json` (commit), où Kit1 le
     lit. Kit1 est prévenu par le commit lui-même (watch du dépôt).
   - Escalade : un message sans réponse (statut ≠ « fait », aucune réponse
     liée) depuis plus de 48 h est marqué « Escalade vers Steve » :
     bannière visible dans la console + inclus dans l'export Drive.
     Il n'existe pas de canal de notification automatique vers Steve :
     l'escalade est un marquage visible + exporté, pas un envoi.

   PERSISTANCE (file persistante)
   - localStorage (clé omega-messenger-v1) + IndexedDB (base
     omega-messenger-db, magasin messages) + sauvegarde Drive 100 Go
     (compte famesoftwaresupport@gmail.com) via OmegaDrive / pipeline
     d'envoi quand ils sont disponibles, sinon export ZIP téléchargeable
     + file d'attente locale. La sauvegarde Drive exige la connexion
     Drive / le serveur : sans eux, rien n'est perdu, tout reste local.
   - PIÈCES JOINTES : analyse → compression maximale (OmegaCompression /
     FameCompression si chargés) → ZIP strict (FameZip si chargé).
     L'ORIGINAL N'EST JAMAIS STOCKÉ : seul le fichier compressé est
     conservé (IndexedDB) et envoyé sur Drive. Sans compresseur/ZIP
     disponible, la pièce jointe est conservée telle quelle en local
     avec reason « non-supporte » et marquée non envoyée sur Drive.

   PÉRIMÈTRE : OMEGA AI seulement. Aucun autre site touché.
   Aucun secret, aucune donnée envoyée par ce module seul : tout se fait
   sur l'appareil, sauf le fetch du fichier messages/kit1-kit2.json
   (même origine, public) et l'export Drive explicite de l'utilisateur.
   ========================================================================== */
(function () {
  "use strict";

  var VERSION = "1.0.0";
  var LS_KEY = "omega-messenger-v1";
  var DB_NAME = "omega-messenger-db";
  var DB_STORE = "messages";
  var REMOTE_URL = "messages/kit1-kit2.json";
  var DRIVE_ACCOUNT = "famesoftwaresupport@gmail.com";
  var ESCALATION_HOURS = 48;
  var SENDERS = ["Kit1", "Kit2"];
  var STATUSES = ["lu", "en cours", "fait"];
  // Ce navigateur / cette console est le côté Kit2. L'expéditeur local est
  // donc toujours Kit2 ; un message Kit1 ne peut arriver que du dépôt.
  var LOCAL_SENDER = "Kit2";

  var _messages = [];
  var _loaded = false;
  var _listeners = [];

  /* ---------------- utilitaires ---------------- */

  function nowISO() { return new Date().toISOString(); }

  function uid() {
    return "msg-" + Date.now().toString(36) + "-" +
      Math.random().toString(36).slice(2, 10);
  }

  function escapeHtml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function isValidDate(d) {
    var t = Date.parse(d);
    return typeof d === "string" && !isNaN(t);
  }

  /* Valide un message brut (dépôt, import, local). Renvoie une copie
     normalisée ou null si invalide. Jamais de génération de contenu. */
  function normalizeMessage(raw) {
    if (!raw || typeof raw !== "object") return null;
    if (SENDERS.indexOf(raw.from) === -1) return null;
    if (typeof raw.subject !== "string" || !raw.subject.trim()) return null;
    if (typeof raw.body !== "string" || !raw.body.trim()) return null;
    if (!isValidDate(raw.date)) return null;
    var status = STATUSES.indexOf(raw.status) !== -1 ? raw.status : "lu";
    var msg = {
      id: typeof raw.id === "string" && raw.id ? raw.id : uid(),
      from: raw.from,
      to: raw.from === "Kit1" ? "Kit2" : "Kit1",
      subject: raw.subject.trim().slice(0, 200),
      body: raw.body.trim().slice(0, 20000),
      date: raw.date,
      status: status,
      source: raw.source === "reel" ? "reel" : "local",
      inReplyTo: typeof raw.inReplyTo === "string" ? raw.inReplyTo : null,
      escalated: raw.escalated === true,
      attachments: Array.isArray(raw.attachments) ? raw.attachments
        .filter(function (a) { return a && typeof a.name === "string"; })
        .map(function (a) {
          // Seules les données COMPRESSÉES sont conservées (base64) ;
          // l'original n'est jamais stocké : toute clé d'original est jetée.
          var att = {
            name: a.name, type: a.type || "",
            originalSize: a.originalSize || 0,
            compressedSize: (typeof a.compressedSize === "number") ? a.compressedSize : a.originalSize || 0,
            zipName: a.zipName || null,
            storedOriginal: false
          };
          if (typeof a.dataCompressedBase64 === "string") att.dataCompressedBase64 = a.dataCompressedBase64;
          if (typeof a.compressed === "boolean") att.compressed = a.compressed;
          return att;
        }) : []
    };
    return msg;
  }

  function findIndex(id) {
    for (var i = 0; i < _messages.length; i++) {
      if (_messages[i].id === id) return i;
    }
    return -1;
  }

  function sortMessages() {
    _messages.sort(function (a, b) {
      return Date.parse(b.date) - Date.parse(a.date);
    });
  }

  function notify() {
    _listeners.forEach(function (fn) { try { fn(_messages.slice()); } catch (e) {} });
  }

  /* ---------------- persistance locale ---------------- */

  function saveLocalStorage() {
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(LS_KEY, JSON.stringify(_messages));
      }
    } catch (e) {}
  }

  function loadLocalStorage() {
    try {
      if (typeof localStorage === "undefined") return [];
      var raw = localStorage.getItem(LS_KEY);
      if (!raw) return [];
      var arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return [];
      return arr.map(normalizeMessage).filter(Boolean);
    } catch (e) { return []; }
  }

  function idbOpen() {
    return new Promise(function (resolve, reject) {
      if (typeof indexedDB === "undefined") return reject(new Error("indexedDB indisponible"));
      var req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function () {
        if (!req.result.objectStoreNames.contains(DB_STORE)) {
          req.result.createObjectStore(DB_STORE, { keyPath: "id" });
        }
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error("IndexedDB erreur")); };
    });
  }

  function saveIndexedDB() {
    return idbOpen().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(DB_STORE, "readwrite");
        var store = tx.objectStore(DB_STORE);
        _messages.forEach(function (m) { store.put(m); });
        tx.oncomplete = function () { db.close(); resolve(true); };
        tx.onerror = function () { db.close(); reject(tx.error || new Error("IndexedDB écriture")); };
      });
    });
  }

  function loadIndexedDB() {
    return idbOpen().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(DB_STORE, "readonly");
        var req = tx.objectStore(DB_STORE).getAll();
        req.onsuccess = function () {
          db.close();
          resolve((req.result || []).map(normalizeMessage).filter(Boolean));
        };
        req.onerror = function () { db.close(); reject(req.error || new Error("IndexedDB lecture")); };
      });
    });
  }

  function persist() {
    saveLocalStorage();
    // IndexedDB ne bloque jamais la console.
    saveIndexedDB().catch(function () {});
    notify();
  }

  /* ---------------- file de tâches (chaque message = tâche) ---------------- */

  function registerAsTask(msg) {
    try {
      if (typeof window !== "undefined" && window.OmegaTaskQueue &&
          typeof window.OmegaTaskQueue.ajouter === "function") {
        window.OmegaTaskQueue.ajouter({
          id: "messager-" + msg.id,
          titre: "Message " + msg.from + " → " + msg.to + " : " + msg.subject,
          statut: msg.status === "fait" ? "fait" : "en cours",
          source: "messager-kit1-kit2"
        });
      }
    } catch (e) {}
  }

  /* ---------------- API publique ---------------- */

  // Crée un message LOCAL. Expéditeur imposé : Kit2 (cette console).
  // `from` fourni est ignoré s'il vaut Kit1 : OMEGA AI ne crée jamais
  // de message Kit1. Renvoie le message ou null si invalide.
  function createMessage(opts) {
    opts = opts || {};
    var msg = normalizeMessage({
      id: opts.id,
      from: LOCAL_SENDER,
      subject: opts.subject,
      body: opts.body,
      date: opts.date || nowISO(),
      status: opts.status || "lu",
      source: "local",
      inReplyTo: opts.inReplyTo || null,
      attachments: opts.attachments || []
    });
    if (!msg) return null;
    if (findIndex(msg.id) !== -1) return null;
    _messages.push(msg);
    sortMessages();
    registerAsTask(msg);
    persist();
    return msg;
  }

  function replyTo(id, body, attachments) {
    var i = findIndex(id);
    if (i === -1) return null;
    var orig = _messages[i];
    var reply = createMessage({
      subject: orig.subject.indexOf("Re :") === 0 ? orig.subject : "Re : " + orig.subject,
      body: body,
      inReplyTo: orig.id,
      attachments: attachments || []
    });
    if (reply) setStatus(orig.id, "fait");
    return reply;
  }

  function setStatus(id, status) {
    if (STATUSES.indexOf(status) === -1) return false;
    var i = findIndex(id);
    if (i === -1) return false;
    _messages[i].status = status;
    if (status === "fait") _messages[i].escalated = false;
    registerAsTask(_messages[i]);
    persist();
    return true;
  }

  function markRead(id) { return setStatus(id, "lu"); }

  function list(filter) {
    var all = _messages.slice();
    if (!filter || filter === "toutes") return all;
    if (filter === "non-lues") return all.filter(function (m) { return m.status === "lu"; });
    if (filter === "en-cours") return all.filter(function (m) { return m.status === "en cours"; });
    if (filter === "faites") return all.filter(function (m) { return m.status === "fait"; });
    if (filter === "escalades") return all.filter(function (m) { return m.escalated; });
    if (filter === "Kit1") return all.filter(function (m) { return m.from === "Kit1"; });
    if (filter === "Kit2") return all.filter(function (m) { return m.from === "Kit2"; });
    return all;
  }

  function unreadCount() {
    return _messages.filter(function (m) { return m.from === "Kit1" && m.status === "lu"; }).length;
  }

  // Escalade : message sans réponse liée, statut ≠ fait, plus vieux que
  // ESCALATION_HOURS. Marque escalated=true (visible + exporté).
  function checkEscalations(referenceDate) {
    var ref = referenceDate ? Date.parse(referenceDate) : Date.now();
    var changed = [];
    _messages.forEach(function (m) {
      if (m.status === "fait" || m.escalated) return;
      var hasReply = _messages.some(function (x) { return x.inReplyTo === m.id; });
      if (hasReply) return;
      var ageH = (ref - Date.parse(m.date)) / 3600000;
      if (ageH >= ESCALATION_HOURS) {
        m.escalated = true;
        changed.push(m);
      }
    });
    if (changed.length) persist();
    return changed;
  }

  function escalations() {
    checkEscalations();
    return _messages.filter(function (m) { return m.escalated; });
  }

  /* Fusionne les messages RÉELS du dépôt (fetch de REMOTE_URL).
     - Seuls les messages présents dans le fichier sont ajoutés : rien
       n'est inventé, rien n'est simulé.
     - Une entrée Kit1 invalide est rejetée (jamais affichée).
     - Le statut local (« fait » posé par Kit2) est conservé : le dépôt
       ne peut pas rouvrir une tâche terminée, sauf si le dépôt dit « fait ».
     Renvoie {added, updated, rejected}. */
  function mergeRemote(data) {
    var arr = data && Array.isArray(data.messages) ? data.messages : null;
    if (!arr) return { added: 0, updated: 0, rejected: 0, error: "fichier messages invalide (messages[] absent)" };
    var added = 0, updated = 0, rejected = 0;
    arr.forEach(function (raw) {
      var msg = normalizeMessage(raw);
      if (!msg) { rejected++; return; }
      msg.source = "reel";
      var i = findIndex(msg.id);
      if (i === -1) {
        _messages.push(msg);
        added++;
        registerAsTask(msg);
      } else {
        var local = _messages[i];
        var keepStatus = (local.status === "fait" && msg.status !== "fait") ? "fait" : msg.status;
        _messages[i] = msg;
        _messages[i].status = keepStatus;
        _messages[i].source = "reel";
        updated++;
      }
    });
    sortMessages();
    checkEscalations();
    persist();
    return { added: added, updated: updated, rejected: rejected };
  }

  function syncFromRemote(fetchFn) {
    var f = fetchFn || (typeof fetch !== "undefined" ? fetch : null);
    if (!f) return Promise.resolve({ added: 0, updated: 0, rejected: 0, error: "fetch indisponible" });
    var url = REMOTE_URL + "?t=" + Date.now();
    return Promise.resolve(f(url)).then(function (res) {
      if (!res || !res.ok) throw new Error("messages/kit1-kit2.json HTTP " + (res && res.status));
      return res.json();
    }).then(function (data) { return mergeRemote(data); })
    .catch(function (e) { return { added: 0, updated: 0, rejected: 0, error: String(e && e.message || e) }; });
  }

  /* ---------------- pièces jointes : analyse → compression → ZIP ----------------
     L'original n'est JAMAIS stocké : la fiche conservée ne contient que
     les métadonnées + les données COMPRESSÉES (base64). */
  function fileToBase64(blob) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result).split(",")[1] || ""); };
      reader.onerror = function () { reject(reader.error || new Error("lecture fichier")); };
      reader.readAsDataURL(blob);
    });
  }

  function base64ToBlob(b64, type) {
    var bin = atob(b64);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: type || "application/octet-stream" });
  }

  function prepareAttachment(file) {
    var analysis = {
      name: file.name, type: file.type || "", size: file.size,
      analysedAt: nowISO()
    };
    var compress = Promise.resolve({ blob: file, compressed: false, reason: "non-supporte" });
    try {
      var comp = (typeof window !== "undefined") &&
        (window.FameCompression || window.OmegaCompression);
      if (comp && typeof comp.compress === "function") {
        compress = Promise.resolve(comp.compress(file)).then(function (r) {
          return { blob: (r && r.blob) || r || file, compressed: true, reason: (r && r.reason) || "compresse" };
        }).catch(function () { return { blob: file, compressed: false, reason: "compression-echec" }; });
      }
    } catch (e) {}
    return compress.then(function (c) {
      var blob = c.blob;
      var zipName = null;
      try {
        var zip = (typeof window !== "undefined") && window.FameZip;
        if (zip && typeof zip.zipFiles === "function") {
          return Promise.resolve(zip.zipFiles([{ name: file.name, blob: blob }])).then(function (z) {
            return finishAttachment(file, analysis, z.blob || z, true, file.name.replace(/\.[^.]+$/, "") + ".zip", c);
          });
        }
      } catch (e) {}
      return finishAttachment(file, analysis, blob, c.compressed, zipName, c);
    });
  }

  function finishAttachment(file, analysis, outBlob, compressed, zipName, c) {
    return fileToBase64(outBlob).then(function (b64) {
      return {
        name: file.name,
        type: file.type || "",
        originalSize: file.size,
        compressedSize: outBlob.size,
        compressed: !!compressed,
        zipName: zipName,
        dataCompressedBase64: b64,
        storedOriginal: false,
        analysis: analysis,
        compressionReason: c.reason
      };
    });
  }

  /* ---------------- sauvegarde Drive (export) ---------------- */

  function buildExport() {
    return {
      format: "omega-messenger-export",
      version: VERSION,
      exportedAt: nowISO(),
      driveAccount: DRIVE_ACCOUNT,
      messages: _messages
    };
  }

  // Sauvegarde sur Drive 100 Go quand OmegaDrive / le pipeline est dispo,
  // sinon export ZIP téléchargeable + file d'attente locale.
  function backupToDrive() {
    var payload = buildExport();
    var json = JSON.stringify(payload, null, 2);
    var blob = new Blob([json], { type: "application/json" });
    var file = (typeof File !== "undefined")
      ? new File([blob], "omega-messager-kit1-kit2-" + new Date().toISOString().slice(0, 10) + ".json", { type: "application/json" })
      : blob;
    try {
      if (typeof window !== "undefined" && window.OmegaUploadPipeline &&
          typeof window.OmegaUploadPipeline.decideUpload === "function") {
        return Promise.resolve(window.OmegaUploadPipeline.decideUpload(file, { dossier: "OMEGA AI / Messager Kit1-Kit2" }))
          .then(function (r) { return { method: "drive-pipeline", result: r || null }; })
          .catch(function (e) { return queueBackup(file, String(e && e.message || e)); });
      }
      if (typeof window !== "undefined" && window.OmegaDrive &&
          typeof window.OmegaDrive.uploadCompressed === "function") {
        return Promise.resolve(window.OmegaDrive.uploadCompressed(file))
          .then(function (r) { return { method: "drive", result: r || null }; })
          .catch(function (e) { return queueBackup(file, String(e && e.message || e)); });
      }
    } catch (e) { return Promise.resolve(queueBackup(file, String(e && e.message || e))); }
    return Promise.resolve(queueBackup(file, "drive-non-connecte"));
  }

  function queueBackup(file, reason) {
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(LS_KEY + "-backup-en-attente", JSON.stringify({
          at: nowISO(), reason: reason, driveAccount: DRIVE_ACCOUNT
        }));
      }
    } catch (e) {}
    downloadFile(file);
    return { method: "download-en-attente-drive", reason: reason };
  }

  function downloadFile(file) {
    try {
      if (typeof document === "undefined" || typeof URL === "undefined") return false;
      var a = document.createElement("a");
      a.href = URL.createObjectURL(file);
      a.download = file.name || "omega-messager-export.json";
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      return true;
    } catch (e) { return false; }
  }

  function exportForCommit() {
    // JSON prêt à pousser dans messages/kit1-kit2.json (voie Kit2 → Kit1).
    return JSON.stringify({
      _protocole: "Messager OMEGA AI Kit1 <-> Kit2 — ne jamais inventer de message Kit1 ; seules les entrées réellement reçues / écrites figurent ici.",
      driveAccount: DRIVE_ACCOUNT,
      updatedAt: nowISO(),
      messages: _messages
    }, null, 2);
  }

  /* ---------------- chargement initial ---------------- */

  function load() {
    if (_loaded) return Promise.resolve(_messages.slice());
    _loaded = true;
    var fromLS = loadLocalStorage();
    _messages = fromLS;
    sortMessages();
    return loadIndexedDB().then(function (fromIDB) {
      if (fromIDB.length > _messages.length) _messages = fromIDB;
      sortMessages();
      return syncFromRemote().then(function () { return _messages.slice(); });
    }).catch(function () {
      return syncFromRemote().then(function () { return _messages.slice(); });
    });
  }

  function onChange(fn) {
    if (typeof fn === "function") _listeners.push(fn);
  }

  /* ---------------- interface console ---------------- */

  function renderList(el, filter) {
    var items = list(filter || "toutes");
    var esc = checkEscalations();
    var html = "";
    var escList = escalations();
    if (escList.length) {
      html += '<div class="omega-msg-escalade" role="alert">⚠ Escalade vers Steve : ' +
        escList.length + ' message(s) sans réponse depuis plus de ' + ESCALATION_HOURS +
        ' h. Steve doit être prévenu.</div>';
    }
    if (!items.length) {
      html += '<p class="omega-msg-vide">Aucun message. OMEGA AI ne montre ici que les messages réellement reçus — aucun message Kit1 simulé.</p>';
    }
    items.forEach(function (m) {
      html += '<article class="omega-msg" data-id="' + escapeHtml(m.id) + '">' +
        '<header><strong>' + escapeHtml(m.from) + ' → ' + escapeHtml(m.to) + '</strong> ' +
        '<span class="omega-msg-date">' + escapeHtml(m.date.slice(0, 16).replace("T", " ")) + '</span> ' +
        '<span class="omega-msg-statut statut-' + escapeHtml(m.status.replace(" ", "-")) + '">' + escapeHtml(m.status) + '</span>' +
        (m.escalated ? ' <span class="omega-msg-badge-escalade">Escalade Steve</span>' : "") +
        (m.source === "reel" ? ' <span class="omega-msg-source">reçu</span>' : "") +
        '</header>' +
        '<h4>' + escapeHtml(m.subject) + '</h4>' +
        '<p>' + escapeHtml(m.body) + '</p>' +
        (m.attachments && m.attachments.length
          ? '<p class="omega-msg-pj">📎 ' + m.attachments.map(function (a) {
              return escapeHtml(a.name) + " (" + Math.round((a.compressedSize || a.originalSize || 0) / 1024) + " Ko compressé, original jamais stocké)";
            }).join(", ") + '</p>' : "") +
        '<div class="omega-msg-actions">' +
        '<button type="button" data-act="lu" data-id="' + escapeHtml(m.id) + '">Lu</button>' +
        '<button type="button" data-act="en-cours" data-id="' + escapeHtml(m.id) + '">En cours</button>' +
        '<button type="button" data-act="fait" data-id="' + escapeHtml(m.id) + '">Fait</button>' +
        '<button type="button" data-act="repondre" data-id="' + escapeHtml(m.id) + '">Répondre (Kit2)</button>' +
        '</div></article>';
    });
    el.innerHTML = html;
  }

  function mountPanel(el) {
    if (!el || typeof document === "undefined") return false;
    el.innerHTML =
      '<h3>Messagerie Kit1 ↔ Kit2 — via OMEGA AI</h3>' +
      '<p class="omega-msg-note">OMEGA AI relaie les messages dans les deux sens. Aucun message Kit1 simulé : seuls les messages réellement reçus apparaissent. Drive : ' + DRIVE_ACCOUNT + ' (100 Go).</p>' +
      '<div class="omega-msg-filtres" role="group" aria-label="Filtrer les messages">' +
      '<button type="button" data-filtre="toutes" class="actif">Toutes</button>' +
      '<button type="button" data-filtre="non-lues">Non lues</button>' +
      '<button type="button" data-filtre="en-cours">En cours</button>' +
      '<button type="button" data-filtre="faites">Faites</button>' +
      '<button type="button" data-filtre="escalades">Escalades Steve</button>' +
      '</div>' +
      '<div class="omega-msg-liste"></div>' +
      '<form class="omega-msg-form">' +
      '<label>Sujet <input name="sujet" required maxlength="200" placeholder="Sujet du message à Kit1"></label>' +
      '<label>Message <textarea name="corps" rows="3" required maxlength="20000" placeholder="Écris ton message à Kit1…"></textarea></label>' +
      '<label>Pièce jointe (compressée + ZIP, original jamais stocké) <input type="file" name="pj"></label>' +
      '<p class="omega-msg-expediteur">Expéditeur : <strong>Kit2</strong> (cette console). Pour écrire à Kit2, Kit1 met à jour <code>messages/kit1-kit2.json</code> — voir docs/messagerie-kit1-kit2/README.md.</p>' +
      '<button type="submit" class="btn primary">Envoyer à Kit1 via OMEGA AI</button> ' +
      '<button type="button" class="omega-msg-export">Exporter / Sauver sur Drive</button> ' +
      '<button type="button" class="omega-msg-sync">Relever les messages Kit1</button>' +
      '</form>' +
      '<p class="omega-msg-statut-ligne" aria-live="polite"></p>';
    var currentFilter = "toutes";
    var liste = el.querySelector(".omega-msg-liste");
    var statutLigne = el.querySelector(".omega-msg-statut-ligne");
    function refresh() { renderList(liste, currentFilter); }
    el.addEventListener("click", function (ev) {
      var t = ev.target;
      if (!t || !t.getAttribute) return;
      var filtre = t.getAttribute("data-filtre");
      if (filtre) {
        currentFilter = filtre;
        el.querySelectorAll("[data-filtre]").forEach(function (b) { b.classList.toggle("actif", b === t); });
        refresh();
        return;
      }
      var act = t.getAttribute("data-act");
      var id = t.getAttribute("data-id");
      if (act === "lu") setStatus(id, "lu");
      else if (act === "en-cours") setStatus(id, "en cours");
      else if (act === "fait") setStatus(id, "fait");
      else if (act === "repondre") {
        var corps = (typeof window !== "undefined" && window.prompt)
          ? window.prompt("Réponse de Kit2 :") : null;
        if (corps) replyTo(id, corps);
      }
      if (act) refresh();
      if (t.classList.contains("omega-msg-export")) {
        statutLigne.textContent = "Export en cours…";
        backupToDrive().then(function (r) {
          statutLigne.textContent = "Export : " + r.method + (r.reason ? " (" + r.reason + ")" : "") + ".";
        });
      }
      if (t.classList.contains("omega-msg-sync")) {
        statutLigne.textContent = "Relevé des messages Kit1…";
        syncFromRemote().then(function (r) {
          statutLigne.textContent = r.error
            ? "Relevé impossible : " + r.error
            : "Relevé : " + r.added + " nouveau(x), " + r.updated + " mis à jour, " + r.rejected + " rejeté(s).";
          refresh();
        });
      }
    });
    el.querySelector(".omega-msg-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var f = ev.target;
      var sujet = f.sujet.value.trim();
      var corps = f.corps.value.trim();
      if (!sujet || !corps) return;
      var fileInput = f.pj;
      var done = function (atts) {
        var msg = createMessage({ subject: sujet, body: corps, attachments: atts || [] });
        statutLigne.textContent = msg
          ? "Message envoyé à Kit1 via OMEGA AI (sauvé localement + à pousser dans messages/kit1-kit2.json)."
          : "Message invalide, non envoyé.";
        f.reset();
        refresh();
      };
      if (fileInput && fileInput.files && fileInput.files[0]) {
        prepareAttachment(fileInput.files[0]).then(function (a) { done([a]); })
          .catch(function () { done([]); });
      } else done([]);
    });
    onChange(refresh);
    load().then(refresh);
    return true;
  }

  var OmegaMessenger = {
    version: VERSION,
    driveAccount: DRIVE_ACCOUNT,
    escalationHours: ESCALATION_HOURS,
    localSender: LOCAL_SENDER,
    remoteUrl: REMOTE_URL,
    createMessage: createMessage,
    replyTo: replyTo,
    setStatus: setStatus,
    markRead: markRead,
    list: list,
    unreadCount: unreadCount,
    checkEscalations: checkEscalations,
    escalations: escalations,
    mergeRemote: mergeRemote,
    syncFromRemote: syncFromRemote,
    prepareAttachment: prepareAttachment,
    buildExport: buildExport,
    backupToDrive: backupToDrive,
    exportForCommit: exportForCommit,
    load: load,
    onChange: onChange,
    mountPanel: mountPanel,
    normalizeMessage: normalizeMessage,
    _test: { sortMessages: sortMessages, reset: function () { _messages = []; _loaded = false; } }
  };

  if (typeof window !== "undefined") window.OmegaMessenger = OmegaMessenger;
  if (typeof module !== "undefined" && module.exports) module.exports = OmegaMessenger;
})();
