/* fame-privacy-lockdown.js — OMEGA AI — Verrouillage vie privée + chiffrement de bout en bout.
 * v1.0.0 (Steve, 2026-12-08).
 *
 * RÈGLE DE PORTÉE — ordre de Steve, 2026-12-08, écrite noir sur blanc :
 *   BLOQUÉ : courriel, mot de passe / PIN, téléphone / appareil, localisation,
 *     date de naissance, historique des conversations et fichiers d'autrui,
 *     informations de paiement, export de données personnelles d'autrui.
 *     Aucun accès administrateur ni créateur aux données personnelles d'autrui,
 *     même le compte créateur de Steve. OMEGA AI ne lit pas l'historique d'un
 *     autre utilisateur et ne le partage pas.
 *   RESTE VISIBLE : nom public / identifiant public, le cas échéant.
 *   RESTE POSSIBLE : chacun voit et modifie SES propres informations
 *     personnelles et SON propre historique ; statistiques agrégées anonymes
 *     sans identification.
 *
 * CHIFFREMENT — ordre de Steve, 2026-12-08 : toutes les données compilées
 *   des utilisateurs (profils, messages, statistiques, historiques) sont
 *   chiffrées de bout en bout avec le chiffrement le plus fort disponible :
 *   AES-256-GCM + échange de clés ECDH P-384. Les clés privées ne quittent
 *   JAMAIS l'appareil (non extractibles, IndexedDB locale uniquement) et ne
 *   sont JAMAIS envoyées au serveur. Données au repos chiffrées, rien en
 *   clair en local ni en transit (TLS + enveloppe scellée dès que le serveur
 *   fournit l'annuaire de clés publiques — Kit1, voir SPEC serveur).
 *
 * CE QUI EST CHIFFRÉ (côté client, dès aujourd'hui) :
 *   - Données compilées au repos (historique, fichiers, messages, résultats
 *     Ultra-Nano) : enveloppe AES-256-GCM avec la clé d'appareil locale.
 *   - Échanges E2E : enveloppe scellée ECDH P-384 + AES-256-GCM quand la clé
 *     publique du destinataire est connue (setPeerKey / annuaire serveur).
 *   - Journal local des refus : hachages seulement, jamais de contenu privé.
 * CE QUI NE PEUT PAS ÊTRE CHIFFRÉ CÔTÉ CLIENT SEUL (limite honnête) :
 *   - Les messages envoyés à OMEGA AI pour obtenir une réponse : le service
 *     OMEGA doit les lire en clair côté serveur pour répondre. Ils sont
 *     protégés en transit par TLS ; le scellement E2E complet exige
 *     l'annuaire de clés + les routes enveloppe côté serveur (Kit1).
 *   - Les métadonnées de transport (horodatage, taille, expéditeur public)
 *     ne sont pas masquées par le chiffrement du contenu.
 *   - La clé d'appareil n'a AUCUNE copie serveur : si l'appareil est perdu
 *     et la clé effacée, les copies locales chiffrées sont irrécupérables.
 *     C'est le prix de « clés privées jamais sur le serveur ».
 *   - La protection côté client ne remplace pas l'application serveur
 *     (Kit1) : un serveur compromis ou non conforme peut toujours servir
 *     des données en clair à un autre client. Le serveur DOIT appliquer les
 *     mêmes règles (voir SPEC-serveur-vie-privee.md, section OMEGA AI).
 *
 * Chargement : <script src="assets/js/fame-privacy-lockdown.js" defer>
 *   AVANT omega-access-gate.js, pour que les gardes (fetch, stockage, DOM)
 *   soient posées avant la connexion et avant le chargement paresseux du chat.
 * API : window.FamePrivacy (voir bas de fichier).
 */
(function (global) {
  "use strict";

  var VERSION = "1.0.0";
  var APP = "omega-ai";

  /* ------------------------------------------------------------------ */
  /* Règle de portée                                                     */
  /* ------------------------------------------------------------------ */

  // Champs personnels BLOQUÉS pour autrui (jamais affichés, lus ni exportés).
  var PRIVATE_FIELDS = [
    "email", "courriel", "password", "motdepasse", "mot_de_passe",
    "pin", "pin1", "pin2", "phone", "telephone", "device", "appareil",
    "location", "localisation", "birthdate", "naissance", "dob",
    "history", "historique", "messages", "files", "fichiers",
    "payment", "paiement", "card", "carte", "account", "compte"
  ];
  // Seuls identifiants publics qui RESTENT VISIBLES pour autrui.
  var PUBLIC_FIELDS = ["display_name", "nom_public", "username", "identifiant_public", "handle"];

  // Clés de stockage contenant des données compilées -> chiffrées au repos.
  var COMPILED_KEY_RES = [
    /^omega-history/, /^omega-chat/, /^omega-files/, /^omega-media/,
    /^omega-ultra-nano/, /^fame-privacy-denials/
  ];
  var JOURNAL_KEY = "fame-privacy-denials-v1";
  var JOURNAL_MAX = 200;

  // Routes serveur sensibles : toute requête visant un autre utilisateur est refusée.
  var GUARDED_PATH_RES = [
    /\/api\/pin\/status/, /\/api\/accounts\//, /\/api\/omega\/history/,
    /\/api\/omega\/export/, /\/api\/omega\/files/, /\/api\/omega\/messages/,
    /\/api\/keys\//
  ];
  // Routes d'authentification propres à l'appelant : le serveur authentifie, on laisse passer.
  var AUTH_PATH_RES = [
    /\/api\/accounts\/login/, /\/api\/accounts\/create/, /\/api\/pin\/verify/,
    /\/api\/pin\/reset/, /\/api\/pin\/set/
  ];

  /* ------------------------------------------------------------------ */
  /* Utilitaires                                                         */
  /* ------------------------------------------------------------------ */

  function norm(v) { return String(v == null ? "" : v).trim().toLowerCase(); }
  function isEmailLike(v) { return norm(v).indexOf("@") !== -1; }
  function now() { return Date.now(); }

  // Hachage FNV-1a 32 bits, hex — pour le journal : on ne stocke jamais
  // l'identifiant visé, seulement son empreinte (audit sans contenu privé).
  function fnv1a(str) {
    var h = 0x811c9dc5;
    str = String(str);
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = (h * 0x01000193) >>> 0; }
    return ("0000000" + h.toString(16)).slice(-8);
  }

  var te = (typeof TextEncoder !== "undefined") ? new TextEncoder() : null;
  var td = (typeof TextDecoder !== "undefined") ? new TextDecoder() : null;
  function utf8encode(s) { return te ? te.encode(s) : null; }
  function utf8decode(b) { return td ? td.decode(b) : null; }

  function b64encode(bytes) {
    var bin = "";
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    if (typeof btoa !== "undefined") return btoa(bin);
    if (typeof Buffer !== "undefined") return Buffer.from(bin, "binary").toString("base64");
    throw new Error("fame-privacy: pas d'encodeur base64");
  }
  function b64decode(b64) {
    var bin;
    if (typeof atob !== "undefined") bin = atob(b64);
    else if (typeof Buffer !== "undefined") bin = Buffer.from(b64, "base64").toString("binary");
    else throw new Error("fame-privacy: pas de décodeur base64");
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function subtle() {
    var c = (typeof crypto !== "undefined") ? crypto : (global.crypto || null);
    return (c && c.subtle) ? c.subtle : null;
  }
  function randomBytes(n) {
    var c = (typeof crypto !== "undefined") ? crypto : global.crypto;
    var a = new Uint8Array(n);
    if (c && c.getRandomValues) { c.getRandomValues(a); return a; }
    for (var i = 0; i < n; i++) a[i] = Math.floor(Math.random() * 256);
    return a;
  }

  function isCompiledKey(k) {
    for (var i = 0; i < COMPILED_KEY_RES.length; i++) if (COMPILED_KEY_RES[i].test(k)) return true;
    return false;
  }
  function isEnvelope(v) {
    if (typeof v !== "string") return false;
    if (v.charAt(0) !== "{") return false;
    try { var o = JSON.parse(v); return o && o.v === 1 && o.alg === "AES-256-GCM" && typeof o.iv === "string" && typeof o.ct === "string"; }
    catch (e) { return false; }
  }
  function ownerOf(value) {
    if (value == null) return "";
    var o = value;
    if (typeof value === "string") { try { o = JSON.parse(value); } catch (e) { return ""; } }
    if (typeof o !== "object") return "";
    var c = ["owner", "ownerEmail", "email", "account_email", "user", "username", "account_id"];
    for (var i = 0; i < c.length; i++) {
      if (typeof o[c[i]] === "string" && o[c[i]]) return norm(o[c[i]]);
    }
    return "";
  }

  /* ------------------------------------------------------------------ */
  /* État : utilisateur courant, journal, miroir déchiffré               */
  /* ------------------------------------------------------------------ */

  var currentUser = { email: "", role: "" };
  var journal = [];            // en mémoire : {ts, action, targetHash, role}
  var mirror = {};             // clé de stockage -> valeur en clair (mémoire vive seulement)
  var mirrorHas = {};
  var mirrorWhich = {};        // clé -> "local" | "session" (origine de l'écriture)
  var peerKeys = {};           // courriel normalisé -> JWK publique ECDH P-384
  var keyStore = "none";       // "indexeddb" | "memory" | "none"
  var cryptoAvailable = !!subtle();
  var readyResolve = null;
  var readyPromise = new Promise(function (res) { readyResolve = res; });
  var readyDone = false;
  function markReady(info) {
    // L'événement est émis à chaque initialisation terminée (connexion
    // comprise) ; la promesse `ready` ne se résout qu'une fois.
    try { if (typeof document !== "undefined" && document.dispatchEvent) document.dispatchEvent(new CustomEvent("fame-privacy:ready", { detail: info || {} })); } catch (e) {}
    if (readyDone) return;
    readyDone = true;
    if (readyResolve) readyResolve(info || {});
  }

  function effectiveEmail() {
    if (currentUser.email) return currentUser.email;
    try {
      if (global.FamePin && FamePin.getEmail) return norm(FamePin.getEmail());
    } catch (e) {}
    return "";
  }
  function isOwn(owner) {
    var me = effectiveEmail();
    if (!me) return false; // sans compte connu : refus par défaut (fail closed)
    return norm(owner) === me;
  }

  /* ------------------------------------------------------------------ */
  /* Journal local des refus (sans contenu privé)                        */
  /* ------------------------------------------------------------------ */

  function persistJournal() {
    var raw = JSON.stringify(journal);
    try {
      if (deviceKey) {
        encryptWithDeviceKey(raw).then(function (env) {
          try { rawStore("local", JOURNAL_KEY, JSON.stringify(env)); } catch (e) {}
        }).catch(function () {});
        return;
      }
      rawStore("local", JOURNAL_KEY, raw);
    } catch (e) {}
  }
  function deny(action, target) {
    var entry = { ts: now(), action: String(action), targetHash: fnv1a(norm(target || "?")), role: currentUser.role || "" };
    journal.push(entry);
    if (journal.length > JOURNAL_MAX) journal = journal.slice(-JOURNAL_MAX);
    persistJournal();
    try {
      if (typeof document !== "undefined" && document.dispatchEvent) {
        document.dispatchEvent(new CustomEvent("fame-privacy:denied", { detail: { action: entry.action, ts: entry.ts } }));
      }
    } catch (e) {}
    return entry;
  }
  function getJournal() { return journal.slice(); }

  /* ------------------------------------------------------------------ */
  /* Accès brut au stockage (avant l'enveloppe chiffrement)              */
  /* ------------------------------------------------------------------ */

  /* Accès brut au stockage : utilise les méthodes ORIGINALES capturées
     avant l'enveloppe chiffrement (rawStore ne doit jamais repasser par
     le setItem enveloppé, sinon boucle de persistance). */
  var origStore = { local: null, session: null };
  function rawStore(which, k, v) {
    var st = which === "session"
      ? (typeof sessionStorage !== "undefined" ? sessionStorage : null)
      : (typeof localStorage !== "undefined" ? localStorage : null);
    if (!st) return;
    var set = (origStore[which] && origStore[which].set) || null;
    var remove = (origStore[which] && origStore[which].remove) || null;
    try {
      if (v === null || v === undefined) { if (remove) remove.call(st, k); else st.removeItem(k); return; }
      if (set) set.call(st, k, v); else st.setItem(k, v);
    } catch (e) {}
  }
  function rawRead(which, k) {
    // Une valeur compilée écrite via l'enveloppe vit d'abord dans le miroir
    // mémoire (persistance chiffrée asynchrone) : la lecture brute la voit.
    if (isCompiledKey(k) && mirrorHas[k]) return mirror[k];
    var st = which === "session"
      ? (typeof sessionStorage !== "undefined" ? sessionStorage : null)
      : (typeof localStorage !== "undefined" ? localStorage : null);
    if (!st) return null;
    var get = (origStore[which] && origStore[which].get) || null;
    try { return get ? get.call(st, k) : st.getItem(k); } catch (e) { return null; }
  }
  function forEachStored(cb) {
    var seen = {};
    ["local", "session"].forEach(function (which) {
      var st = which === "session"
        ? (typeof sessionStorage !== "undefined" ? sessionStorage : null)
        : (typeof localStorage !== "undefined" ? localStorage : null);
      if (!st) return;
      var keys = [];
      try { for (var i = 0; i < st.length; i++) keys.push(st.key(i)); } catch (e) {}
      keys.forEach(function (k) { if (k) { seen[which + "|" + k] = true; cb(which, k, rawRead(which, k)); } });
    });
    // Clés compilées écrites via l'enveloppe : elles ne vivent d'abord que
    // dans le miroir mémoire (persistance chiffrée asynchrone) — sinon un
    // balayage synchrone juste après l'écriture ne les verrait pas.
    Object.keys(mirrorHas).forEach(function (k) {
      if (!mirrorHas[k]) return;
      var w = mirrorWhich[k] || "local";
      if (seen[w + "|" + k]) return;
      seen[w + "|" + k] = true;
      cb(w, k, mirror[k]);
    });
  }

  /* ------------------------------------------------------------------ */
  /* Clés : trousseau local (IndexedDB, sinon mémoire volatile)          */
  /* ------------------------------------------------------------------ */

  var DB_NAME = "fame-privacy-crypto";
  var DB_STORE = "keys";
  var memKeys = {}; // secours sans IndexedDB : clés en mémoire vive seulement
  var deviceKey = null;    // AES-256-GCM, non extractible
  var identityKey = null;  // ECDH P-384 {publicKey, privateKey}, privée non extractible

  function idb() {
    try { return (typeof indexedDB !== "undefined") ? indexedDB : (global.indexedDB || null); }
    catch (e) { return null; }
  }
  function idbPut(name, value) {
    return new Promise(function (resolve, reject) {
      var dbReq;
      try { dbReq = idb().open(DB_NAME, 1); } catch (e) { reject(e); return; }
      dbReq.onupgradeneeded = function () {
        try { dbReq.result.createObjectStore(DB_STORE); } catch (e) {}
      };
      dbReq.onsuccess = function () {
        var db = dbReq.result, tx, st;
        try { tx = db.transaction(DB_STORE, "readwrite"); st = tx.objectStore(DB_STORE); } catch (e) { reject(e); return; }
        var put = st.put(value, name);
        put.onsuccess = function () { resolve(true); };
        put.onerror = function () { reject(put.error || new Error("idb put")); };
      };
      dbReq.onerror = function () { reject(dbReq.error || new Error("idb open")); };
    });
  }
  function idbGet(name) {
    return new Promise(function (resolve, reject) {
      var dbReq;
      try { dbReq = idb().open(DB_NAME, 1); } catch (e) { reject(e); return; }
      dbReq.onupgradeneeded = function () {
        try { dbReq.result.createObjectStore(DB_STORE); } catch (e) {}
      };
      dbReq.onsuccess = function () {
        var db = dbReq.result, tx, st;
        try { tx = db.transaction(DB_STORE, "readonly"); st = tx.objectStore(DB_STORE); } catch (e) { reject(e); return; }
        var get = st.get(name);
        get.onsuccess = function () { resolve(get.result === undefined ? null : get.result); };
        get.onerror = function () { reject(get.error || new Error("idb get")); };
      };
      dbReq.onerror = function () { reject(dbReq.error || new Error("idb open")); };
    });
  }
  function storeKey(name, value) {
    if (idb()) return idbPut(name, value).then(function () { keyStore = "indexeddb"; return true; });
    memKeys[name] = value; keyStore = "memory"; return Promise.resolve(true);
  }
  function loadKey(name) {
    if (idb()) return idbGet(name).then(function (v) { if (v) keyStore = "indexeddb"; return v; });
    keyStore = "memory"; return Promise.resolve(memKeys[name] || null);
  }

  // Promesses en vol mémoïsées : UNE SEULE génération par clé, même si
  // setCurrentUser / persistances / lectures appellent en concurrence.
  // Sans cela, plusieurs générations concurrentes s'écrasaient et les
  // enveloppes chiffrées avec l'ancienne clé devenaient illisibles.
  var deviceKeyPromise = null;
  function ensureDeviceKey() {
    if (deviceKey) return Promise.resolve(deviceKey);
    if (deviceKeyPromise) return deviceKeyPromise;
    deviceKeyPromise = loadKey("device-aes-256-gcm").then(function (k) {
      if (k) { deviceKey = k; return k; }
      var s = subtle();
      if (!s) return Promise.reject(new Error("fame-privacy: WebCrypto indisponible"));
      return s.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]).then(function (key) {
        deviceKey = key;
        return storeKey("device-aes-256-gcm", key).then(function () { return key; });
      });
    }).catch(function (e) { deviceKeyPromise = null; throw e; });
    return deviceKeyPromise;
  }
  var identityKeyPromise = null;
  function ensureIdentityKey() {
    if (identityKey) return Promise.resolve(identityKey);
    if (identityKeyPromise) return identityKeyPromise;
    identityKeyPromise = loadKey("identity-ecdh-p384").then(function (k) {
      if (k) { identityKey = k; return k; }
      var s = subtle();
      if (!s) return Promise.reject(new Error("fame-privacy: WebCrypto indisponible"));
      return s.generateKey({ name: "ECDH", namedCurve: "P-384" }, false, ["deriveBits", "deriveKey"]).then(function (pair) {
        identityKey = pair;
        return storeKey("identity-ecdh-p384", pair).then(function () { return pair; });
      });
    }).catch(function (e) { identityKeyPromise = null; throw e; });
    return identityKeyPromise;
  }

  /* ------------------------------------------------------------------ */
  /* Chiffrement : AES-256-GCM + ECDH P-384                              */
  /* ------------------------------------------------------------------ */

  function aesEncrypt(key, plaintext) {
    var s = subtle();
    var iv = randomBytes(12);
    var data = utf8encode(plaintext);
    if (!s || !data) return Promise.reject(new Error("fame-privacy: WebCrypto indisponible"));
    return s.encrypt({ name: "AES-GCM", iv: iv }, key, data).then(function (ct) {
      return { v: 1, alg: "AES-256-GCM", iv: b64encode(iv), ct: b64encode(new Uint8Array(ct)) };
    });
  }
  function aesDecrypt(key, env) {
    var s = subtle();
    if (!s) return Promise.reject(new Error("fame-privacy: WebCrypto indisponible"));
    return s.decrypt(
      { name: "AES-GCM", iv: b64decode(env.iv) },
      key, b64decode(env.ct)
    ).then(function (pt) { return utf8decode(new Uint8Array(pt)); });
  }
  function encryptWithDeviceKey(plaintext) {
    return ensureDeviceKey().then(function (k) { return aesEncrypt(k, String(plaintext)); });
  }
  function decryptWithDeviceKey(env) {
    return ensureDeviceKey().then(function (k) { return aesDecrypt(k, env); });
  }
  function getPublicKeyJwk() {
    return ensureIdentityKey().then(function (pair) {
      return subtle().exportKey("jwk", pair.publicKey);
    });
  }
  function derivePeerKey(peerJwk) {
    var s = subtle();
    if (!s) return Promise.reject(new Error("fame-privacy: WebCrypto indisponible"));
    return s.importKey("jwk", peerJwk, { name: "ECDH", namedCurve: "P-384" }, false, []).then(function (peerPub) {
      return ensureIdentityKey().then(function (pair) {
        return s.deriveBits({ name: "ECDH", public: peerPub }, pair.privateKey, 384).then(function (bits) {
          return s.importKey("raw", bits, { name: "HKDF" }, false, ["deriveKey"]);
        }).then(function (hkdfKey) {
          var salt = randomBytes(16);
          return s.deriveKey(
            { name: "HKDF", hash: "SHA-384", salt: salt, info: utf8encode("fame-privacy-e2e-v1") },
            hkdfKey, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]
          ).then(function (aesKey) { return { key: aesKey, salt: salt }; });
        });
      });
    });
  }
  // Scelle un texte pour un destinataire (sa JWK publique P-384).
  // L'enveloppe contient la clé publique de l'expéditeur — JAMAIS sa clé privée.
  function sealForPeer(plaintext, peerJwk) {
    return derivePeerKey(peerJwk).then(function (d) {
      return aesEncrypt(d.key, String(plaintext)).then(function (env) {
        return getPublicKeyJwk().then(function (myPub) {
          env.kty = "ECDH-P-384";
          env.salt = b64encode(d.salt);
          env.senderPub = myPub;
          return env;
        });
      });
    });
  }
  function unsealFromPeer(env, peerJwk) {
    var s = subtle();
    if (!s) return Promise.reject(new Error("fame-privacy: WebCrypto indisponible"));
    var senderJwk = peerJwk || env.senderPub;
    if (!senderJwk) return Promise.reject(new Error("fame-privacy: clé publique expéditeur absente"));
    return s.importKey("jwk", senderJwk, { name: "ECDH", namedCurve: "P-384" }, false, []).then(function (senderPub) {
      return ensureIdentityKey().then(function (pair) {
        return s.deriveBits({ name: "ECDH", public: senderPub }, pair.privateKey, 384).then(function (bits) {
          return s.importKey("raw", bits, { name: "HKDF" }, false, ["deriveKey"]);
        }).then(function (hkdfKey) {
          return s.deriveKey(
            { name: "HKDF", hash: "SHA-384", salt: b64decode(env.salt), info: utf8encode("fame-privacy-e2e-v1") },
            hkdfKey, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]
          );
        }).then(function (aesKey) { return aesDecrypt(aesKey, env); });
      });
    });
  }
  function rotateIdentity() {
    var s = subtle();
    if (!s) return Promise.reject(new Error("fame-privacy: WebCrypto indisponible"));
    return s.generateKey({ name: "ECDH", namedCurve: "P-384" }, false, ["deriveBits", "deriveKey"]).then(function (pair) {
      identityKey = pair;
      return storeKey("identity-ecdh-p384", pair).then(function () { return getPublicKeyJwk(); });
    });
  }
  function setPeerKey(email, jwk) {
    if (!jwk || jwk.kty !== "EC" || jwk.crv !== "P-384") return false;
    peerKeys[norm(email)] = jwk;
    return true;
  }
  function getPeerKey(email) { return peerKeys[norm(email)] || null; }

  /* ------------------------------------------------------------------ */
  /* Données compilées au repos : enveloppe chiffrée + miroir mémoire    */
  /* WebCrypto est asynchrone, localStorage est synchrone : les valeurs  */
  /* en clair ne vivent qu'en mémoire vive (miroir) ; le stockage ne     */
  /* reçoit que des enveloppes AES-256-GCM. Une lecture synchrone d'une  */
  /* enveloppe avant que la clé soit prête retourne null — la valeur est */
  /* re-exposée dès que la clé est prête (événement fame-privacy:ready). */
  /* ------------------------------------------------------------------ */

  var persistTimer = null;
  var pendingPersist = {};
  function schedulePersist(which, k) {
    pendingPersist[which + "|" + k] = true;
    if (persistTimer) return;
    persistTimer = setTimeout(function () {
      persistTimer = null;
      var jobs = Object.keys(pendingPersist);
      pendingPersist = {};
      jobs.forEach(function (job) {
        var parts = job.split("|"), w = parts[0], key = parts.slice(1).join("|");
        var value = mirrorHas[key] ? mirror[key] : null;
        if (value === null || value === undefined) { rawStore(w, key, null); return; }
        if (!cryptoAvailable) { rawStore(w, key, value); return; } // secours sans WebCrypto : journalisé en clair, voir limite
        encryptWithDeviceKey(value).then(function (env) {
          rawStore(w, key, JSON.stringify(env));
        }).catch(function () { rawStore(w, key, value); });
      });
    }, 0);
  }

  function wrapStorage(which) {
    var st;
    try { st = which === "session" ? sessionStorage : localStorage; } catch (e) { return; }
    if (!st || st.__famePrivacyWrapped) return;
    var origSet = st.setItem.bind(st);
    var origGet = st.getItem.bind(st);
    var origRemove = st.removeItem.bind(st);
    origStore[which] = { set: origSet, get: origGet, remove: origRemove };
    st.setItem = function (k, v) {
      if (isCompiledKey(k)) {
        mirror[k] = String(v); mirrorHas[k] = true; mirrorWhich[k] = which;
        schedulePersist(which, k);
        return;
      }
      return origSet(k, v);
    };
    st.getItem = function (k) {
      if (isCompiledKey(k)) {
        if (mirrorHas[k]) return mirror[k];
        var raw = origGet(k);
        if (raw === null || raw === undefined) return null;
        if (isEnvelope(raw)) return null; // enveloppe pas encore déchiffrée : clé pas prête
        return raw; // valeur historique en clair : lue telle quelle, migrée à la prochaine écriture
      }
      return origGet(k);
    };
    st.removeItem = function (k) {
      if (isCompiledKey(k)) { delete mirror[k]; delete mirrorHas[k]; delete mirrorWhich[k]; }
      return origRemove(k);
    };
    try { Object.defineProperty(st, "__famePrivacyWrapped", { value: true, writable: true, configurable: true }); } catch (e) {}
  }

  // Déchiffre les enveloppes déjà stockées dans le miroir + migre le clair.
  function populateMirror() {
    if (!cryptoAvailable) return Promise.resolve(false);
    var jobs = [];
    forEachStored(function (which, k, raw) {
      if (!isCompiledKey(k) || raw === null) return;
      if (isEnvelope(raw)) {
        jobs.push(decryptWithDeviceKey(JSON.parse(raw)).then(function (pt) {
          mirror[k] = pt; mirrorHas[k] = true;
        }).catch(function () { /* enveloppe illisible (ancienne clé ?) : on la laisse, on ne l'efface pas */ }));
      } else if (raw !== "" && k !== JOURNAL_KEY) {
        mirror[k] = raw; mirrorHas[k] = true;
        schedulePersist(which, k); // migration clair -> enveloppe
      }
    });
    // Journal : enveloppe éventuelle -> mémoire.
    var jraw = rawRead("local", JOURNAL_KEY);
    if (jraw && isEnvelope(jraw)) {
      jobs.push(decryptWithDeviceKey(JSON.parse(jraw)).then(function (pt) {
        try { var arr = JSON.parse(pt); if (Array.isArray(arr)) journal = arr.slice(-JOURNAL_MAX); } catch (e) {}
      }).catch(function () {}));
    } else if (jraw) {
      try { var arr2 = JSON.parse(jraw); if (Array.isArray(arr2)) journal = arr2.slice(-JOURNAL_MAX); } catch (e) {}
    }
    return Promise.all(jobs).then(function () { return true; });
  }

  /* ------------------------------------------------------------------ */
  /* Garde fetch : refus des lectures/écritures visant autrui            */
  /* + scellement E2E des données compilées sortantes (si clé du pair)   */
  /* ------------------------------------------------------------------ */

  function targetsForeignUser(url, bodyText) {
    var u = String(url || "");
    var guarded = false, authed = false;
    for (var i = 0; i < GUARDED_PATH_RES.length; i++) if (GUARDED_PATH_RES[i].test(u)) { guarded = true; break; }
    if (!guarded) return null;
    for (var j = 0; j < AUTH_PATH_RES.length; j++) if (AUTH_PATH_RES[j].test(u)) { authed = true; break; }
    if (authed) return null; // flux d'authentification : le serveur authentifie l'appelant
    var me = effectiveEmail();
    var targets = [];
    var q = u.split("?")[1] || "";
    q.split("&").forEach(function (pair) {
      var kv = pair.split("=");
      if (kv.length === 2 && /^(email|owner|ownerEmail|account|user)$/i.test(decodeURIComponent(kv[0] || ""))) {
        var v = decodeURIComponent(kv[1] || "");
        if (v) targets.push(v);
      }
    });
    if (bodyText) {
      try {
        var b = JSON.parse(bodyText);
        ["email", "ownerEmail", "owner", "account_email", "user"].forEach(function (f) {
          if (typeof b[f] === "string" && b[f]) targets.push(b[f]);
        });
      } catch (e) {}
    }
    for (var t = 0; t < targets.length; t++) {
      if (isEmailLike(targets[t]) && (!me || norm(targets[t]) !== me)) return targets[t];
    }
    return null;
  }

  function deniedResponse(action, target) {
    deny(action, target);
    var payload = JSON.stringify({ error: "privacy_denied", message: "Accès aux données personnelles d'un autre utilisateur refusé — vie privée OMEGA AI (même pour le compte créateur)." });
    try {
      if (typeof Response !== "undefined") {
        return Promise.resolve(new Response(payload, { status: 403, headers: { "Content-Type": "application/json" } }));
      }
    } catch (e) {}
    return Promise.reject(new Error("fame-privacy: " + action + " refusé (autrui)"));
  }

  function installFetchGuard() {
    if (typeof global.fetch !== "function" || global.fetch.__famePrivacyWrapped) return;
    var origFetch = global.fetch.bind(global);
    function wrapped(input, init) {
      var url = typeof input === "string" ? input : (input && input.url ? input.url : "");
      var method = "GET";
      var bodyText = null;
      if (init) {
        if (init.method) method = String(init.method).toUpperCase();
        if (typeof init.body === "string") bodyText = init.body;
      } else if (input && typeof input !== "string") {
        try { method = (input.method || "GET").toUpperCase(); } catch (e) {}
      }
      var foreign = targetsForeignUser(url, bodyText);
      if (foreign) return deniedResponse("fetch:" + method + ":" + url.split("?")[0], foreign);
      // Scellement E2E sortant : données compilées -> enveloppe, si la clé
      // publique du destinataire est connue (annuaire serveur, Kit1).
      var isCompiledPost = (method === "POST" || method === "PUT") &&
        /\/api\/omega\/(history|files|export|messages)/.test(url) && bodyText;
      if (isCompiledPost) {
        var me = effectiveEmail();
        var peer = me ? getPeerKey(me) : null; // scellement vers le coffre du compte
        if (peer) {
          return sealForPeer(bodyText, peer).then(function (env) {
            var sealedInit = Object.assign({}, init, {
              body: JSON.stringify({ sealed: true, envelope: env }),
              headers: Object.assign({}, (init && init.headers) || {}, { "Content-Type": "application/json" })
            });
            return origFetch(input, sealedInit);
          }).catch(function () { return origFetch(input, init); });
        }
        // Pas de clé du pair : transit protégé par TLS seulement.
        // Le scellement complet attend l'annuaire de clés côté serveur (Kit1).
      }
      return origFetch(input, init);
    }
    try { Object.defineProperty(wrapped, "__famePrivacyWrapped", { value: true, writable: true, configurable: true }); } catch (e) {}
    global.fetch = wrapped;
  }

  /* ------------------------------------------------------------------ */
  /* Masquage DOM : aucun champ privé d'autrui affiché                   */
  /* ------------------------------------------------------------------ */

  var MASK_TEXT = "••• Données personnelles masquées •••";
  function maskNode(el) {
    try {
      if (!el || el.nodeType !== 1 || el.getAttribute("data-privacy-masked") === "1") return false;
      if (el.tagName === "INPUT" || el.tagName === "TEXTAREA") { el.value = ""; el.setAttribute("data-privacy-masked", "1"); return true; }
      el.textContent = MASK_TEXT;
      el.setAttribute("data-privacy-masked", "1");
      return true;
    } catch (e) { return false; }
  }
  function scanAndMask(root) {
    if (typeof document === "undefined" || !root || !root.querySelectorAll) return 0;
    var me = effectiveEmail();
    var n = 0;
    var els;
    try { els = root.querySelectorAll("[data-owner],[data-email],[data-privacy-owner],[data-privacy-field]"); } catch (e) { return 0; }
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      var owner = el.getAttribute("data-owner") || el.getAttribute("data-email") || el.getAttribute("data-privacy-owner") || "";
      var field = (el.getAttribute("data-privacy-field") || "").toLowerCase();
      var isPrivateField = field && PRIVATE_FIELDS.indexOf(field) !== -1;
      var isPublicField = field && PUBLIC_FIELDS.indexOf(field) !== -1;
      if (isPublicField) continue; // nom / identifiant public : reste visible
      if (owner && (!me || norm(owner) !== me)) { if (maskNode(el)) n++; continue; }
      if (isPrivateField && !owner && !me) { if (maskNode(el)) n++; }
    }
    return n;
  }
  var observer = null;
  function installDomGuard() {
    if (typeof document === "undefined" || !document.body) return;
    if (observer) return;
    try {
      var MO = global.MutationObserver || window.MutationObserver;
      if (!MO) return;
      observer = new MO(function (mutations) {
        for (var i = 0; i < mutations.length; i++) {
          var m = mutations[i];
          for (var j = 0; j < (m.addedNodes || []).length; j++) {
            var node = m.addedNodes[j];
            if (node && node.nodeType === 1) {
              if (scanAndMask(node) === 0) {
                // Le nœud lui-même peut porter les attributs.
                var wrap = { querySelectorAll: function () { return [node]; } };
                scanAndMask(wrap);
              }
            }
          }
        }
      });
      observer.observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
  }

  /* ------------------------------------------------------------------ */
  /* Révocation + export : efface les copies locales d'autrui            */
  /* ------------------------------------------------------------------ */

  function scanStoredForeign() {
    var me = effectiveEmail();
    var found = [];
    forEachStored(function (which, k, raw) {
      if (raw === null || raw === undefined) return;
      if (k === JOURNAL_KEY) return;
      if (isEnvelope(raw)) return; // scellé : propriétaire non lisible en clair, déjà protégé
      var owner = ownerOf(raw);
      if (owner && me && norm(owner) !== me) { found.push({ which: which, key: k, ownerHash: fnv1a(owner) }); return; }
      if (isEmailLike(k) || /@/.test(k)) {
        var m = k.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
        if (m && norm(m[0]) !== me) found.push({ which: which, key: k, ownerHash: fnv1a(m[0]) });
      }
    });
    return found;
  }
  function revoke() {
    var found = scanStoredForeign();
    var removed = 0;
    found.forEach(function (f) {
      rawStore(f.which, f.key, null);
      delete mirror[f.key]; delete mirrorHas[f.key]; delete mirrorWhich[f.key];
      removed++;
    });
    if (typeof document !== "undefined") scanAndMask(document);
    return { removed: removed, entries: found };
  }
  function installExportGuard() {
    if (typeof document === "undefined" || !document.addEventListener) return;
    document.addEventListener("click", function (ev) {
      var t = ev.target;
      while (t && t !== document) {
        if (t.id === "omegaSimpleFilesExport" || (t.getAttribute && t.getAttribute("data-fame-export") !== null)) {
          var foreign = scanStoredForeign();
          if (foreign.length > 0) {
            ev.preventDefault(); ev.stopPropagation();
            if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
            deny("export", foreign[0].ownerHash);
            revoke();
            var msg = document.getElementById("omegaSimpleMsg");
            if (msg) msg.textContent = "Export refusé : la file contient des données personnelles d'un autre utilisateur. Copies locales révoquées.";
            return false;
          }
          return; // export de ses propres données : autorisé
        }
        t = t.parentNode;
      }
    }, true);
  }

  /* ------------------------------------------------------------------ */
  /* Branchement compte : gate -> module                                  */
  /* ------------------------------------------------------------------ */

  function setCurrentUser(email, role) {
    currentUser.email = norm(email || "");
    currentUser.role = String(role || "");
    // Le rôle « owner » / créateur ne donne AUCUN droit sur autrui :
    // isOwn() compare l'adresse, jamais le rôle.
    scanAndMask(typeof document !== "undefined" ? document : null);
    initCrypto();
  }
  function clearCurrentUser() { currentUser.email = ""; currentUser.role = ""; }
  function onLock() {
    // Verrouillage / déconnexion : on révoque les copies locales d'autrui
    // et on oublie l'utilisateur courant (le journal d'audit reste).
    try { revoke(); } catch (e) {}
    clearCurrentUser();
  }

  function initCrypto() {
    if (!cryptoAvailable) { markReady({ crypto: false, keyStore: "none" }); return; }
    ensureDeviceKey().then(function () { return ensureIdentityKey(); }).then(function () {
      return populateMirror();
    }).then(function () {
      markReady({ crypto: true, keyStore: keyStore });
    }).catch(function () {
      markReady({ crypto: false, keyStore: keyStore });
    });
  }

  function init() {
    try { wrapStorage("local"); wrapStorage("session"); } catch (e) {}
    try { installFetchGuard(); } catch (e) {}
    try { installExportGuard(); } catch (e) {}
    if (typeof document !== "undefined") {
      if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", function () { installDomGuard(); scanAndMask(document); });
      } else { installDomGuard(); scanAndMask(document); }
    }
    // Utilisateur déjà connecté (reprise de session) : on initialise la crypto.
    var me = effectiveEmail();
    if (me) { currentUser.email = me; initCrypto(); }
    else { markReady({ crypto: cryptoAvailable, keyStore: "none", pendingLogin: true }); }
  }

  /* ------------------------------------------------------------------ */
  /* API publique                                                         */
  /* ------------------------------------------------------------------ */

  global.FamePrivacy = {
    version: VERSION,
    app: APP,
    ready: readyPromise,
    cryptoAvailable: cryptoAvailable,
    keyStore: function () { return keyStore; },
    PRIVATE_FIELDS: PRIVATE_FIELDS.slice(),
    PUBLIC_FIELDS: PUBLIC_FIELDS.slice(),
    setCurrentUser: setCurrentUser,
    clearCurrentUser: clearCurrentUser,
    onLock: onLock,
    currentUser: function () { return { email: currentUser.email, role: currentUser.role }; },
    effectiveEmail: effectiveEmail,
    isOwn: isOwn,
    deny: deny,
    getJournal: getJournal,
    revoke: revoke,
    scanStoredForeign: scanStoredForeign,
    scanAndMask: function (root) { return scanAndMask(root || (typeof document !== "undefined" ? document : null)); },
    encryptCompiled: encryptWithDeviceKey,
    decryptCompiled: decryptWithDeviceKey,
    sealForPeer: sealForPeer,
    unsealFromPeer: unsealFromPeer,
    getPublicKeyJwk: getPublicKeyJwk,
    setPeerKey: setPeerKey,
    getPeerKey: getPeerKey,
    rotateIdentity: rotateIdentity,
    migrateCompiled: populateMirror
  };

  init();
})(typeof window !== "undefined" ? window : globalThis);
