/* fame-owner-device.js — Appareil de confiance « owner » (Steve, 2026-12-07).
 * Charge AVANT le gate d'acces de chaque application (Relay, OMEGA AI,
 * MarketPulse, Business Ultimum, Bunkers OS Zeta, WB1).
 *
 * HONNETETE — ce qu'un navigateur web PEUT et NE PEUT PAS faire :
 * - AUCUNE API web ne permet de lire l'IMEI, le numero de serie ou
 *   l'identifiant materiel d'un telephone. Un site web ne peut pas les
 *   demander, meme avec la permission de l'utilisateur : ces lectures
 *   sont reservees aux applications natives / au systeme. Toute page qui
 *   pretendrait lire l'IMEI inventerait une lecture impossible.
 * - Ce qui EST lisible cote web : les signaux ordinaires du navigateur
 *   (chaine userAgent — qui contient le modele de l'appareil —,
 *   plateforme, langue, ecran, fuseau horaire, nombre de coeurs, memoire,
 *   points tactiles). Ce module les combine et les passe aussitot dans
 *   SHA-256 : seuls des HASH sont compares et stockes. Les signaux bruts
 *   ne sont jamais stockes, jamais envoyes, jamais journalises.
 * - AUCUN identifiant d'appareil en clair n'apparait dans ce fichier,
 *   dans le code, dans GitHub ni dans aucun rapport : il n'y a rien a
 *   mettre en clair, le hash est calcule SUR l'appareil, au moment de
 *   l'enregistrement.
 *
 * FONCTIONNEMENT :
 * - Enregistrement : a la premiere connexion verifiee COTE SERVEUR avec
 *   le role « owner » sur une application, le gate appelle
 *   FameOwnerDevice.maybeEnroll() : le hash d'empreinte de CET appareil
 *   est enregistre (localStorage, cle par application). Un autre appareil
 *   ne s'enregistre PAS tout seul ensuite : il faut d'abord revoquer
 *   (FameOwnerDevice.revoke() dans la console, ou effacer les donnees du
 *   site), puis se reconnecter en « owner » depuis le bon appareil.
 * - Session persistante owner : sur l'appareil enregistre, le gate ne
 *   declenche plus la deconnexion automatique apres 1 h sans utilisation
 *   et ne refuse plus la session comme « 2e connexion » (voir le gate).
 *   Les autres utilisateurs gardent les regles inchangees : connexion
 *   obligatoire, deconnexion apres 1 h sans utilisation, une seule
 *   connexion par compte.
 * - Le role « owner » reste decide par le SERVEUR a chaque verification
 *   (GET /api/pin/status) : ce module ne donne jamais le role, il dit
 *   seulement si CET appareil est l'appareil enregistre.
 *
 * LIMITES HONNETES (backend, Kit1) :
 * - Sans registre des appareils cote serveur, l'enregistrement reste
 *   local a ce navigateur : effacer les donnees du site, changer de
 *   navigateur ou reinstaller fait perdre l'enregistrement (il suffit
 *   de se reconnecter en « owner » pour re-enregistrer).
 * - Les sessions serveur durent 15 MIN FIXES (expires_in_seconds:900,
 *   sans rafraichissement) : meme sur l'appareil de confiance, le
 *   serveur peut exiger une reconnexion au bout de 15 min tant qu'il
 *   n'offre pas de session glissante / d'1 h ni d'endpoint de
 *   rafraichissement. Ce module leve la deconnexion forcee COTE CLIENT ;
 *   la persistance complete exige le travail backend.
 * - Sans registre de sessions actives cote serveur, l'unicite « une
 *   seule connexion par compte » entre appareils reste un garde-fou
 *   navigateur : voir la SPEC SERVEUR dans chaque gate.
 */
(function () {
  "use strict";

  /* ---- SHA-256 synchrone (petite implementation autonome, sans dependance) ---- */
  var K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];
  function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }
  function sha256Hex(str) {
    var bytes = [], i, j;
    for (i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c < 0x80) bytes.push(c);
      else if (c < 0x800) { bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f)); }
      else if (c < 0xd800 || c >= 0xe000) { bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f)); }
      else {
        i++;
        var c2 = str.charCodeAt(i);
        var cp = 0x10000 + (((c & 0x3ff) << 10) | (c2 & 0x3ff));
        bytes.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
      }
    }
    var bitLen = bytes.length * 8;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    for (i = 7; i >= 0; i--) bytes.push((bitLen / Math.pow(2, i * 8)) & 0xff);
    var h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    var h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    var w = new Array(64);
    for (i = 0; i < bytes.length; i += 64) {
      for (j = 0; j < 16; j++) w[j] = ((bytes[i + j * 4] << 24) | (bytes[i + j * 4 + 1] << 16) | (bytes[i + j * 4 + 2] << 8) | bytes[i + j * 4 + 3]);
      for (j = 16; j < 64; j++) {
        var s0 = rotr(w[j - 15], 7) ^ rotr(w[j - 15], 18) ^ (w[j - 15] >>> 3);
        var s1 = rotr(w[j - 2], 17) ^ rotr(w[j - 2], 19) ^ (w[j - 2] >>> 10);
        w[j] = (w[j - 16] + s0 + w[j - 7] + s1) | 0;
      }
      var a = h0, b = h1, c2b = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (j = 0; j < 64; j++) {
        var S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        var ch = (e & f) ^ (~e & g);
        var t1 = (h + S1 + ch + K[j] + w[j]) | 0;
        var S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        var maj = (a & b) ^ (a & c2b) ^ (b & c2b);
        var t2 = (S0 + maj) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c2b; c2b = b; b = a; a = (t1 + t2) | 0;
      }
      h0 = (h0 + a) | 0; h1 = (h1 + b) | 0; h2 = (h2 + c2b) | 0; h3 = (h3 + d) | 0;
      h4 = (h4 + e) | 0; h5 = (h5 + f) | 0; h6 = (h6 + g) | 0; h7 = (h7 + h) | 0;
    }
    function hex(n) { return ("00000000" + (n >>> 0).toString(16)).slice(-8); }
    return hex(h0) + hex(h1) + hex(h2) + hex(h3) + hex(h4) + hex(h5) + hex(h6) + hex(h7);
  }

  /* ---- identification de l'application (attribut data-app de la balise) ---- */
  function detectApp() {
    try {
      var scripts = document.getElementsByTagName("script");
      for (var i = scripts.length - 1; i >= 0; i--) {
        var src = scripts[i].getAttribute("src") || "";
        if (src.indexOf("fame-owner-device.js") !== -1) {
          var app = scripts[i].getAttribute("data-app");
          if (app) return app;
        }
      }
    } catch (e) {}
    try {
      var m = window.location.pathname.match(/\/(relay|omega-ai|marketpulse|business-ultimum|bunkers-os-zeta|wb1)\//);
      if (m) return m[1];
    } catch (e) {}
    return "fame-app";
  }
  var APP = detectApp();
  var LS_HASH = "fame-owner-device-" + APP + "-v1"; // hash SHA-256 seulement, jamais un identifiant brut
  var LS_OWNER = "fame-owner-session-" + APP + "-v1"; // "1" si la derniere session verifiee ici etait owner

  function lsGet(k) { try { return window.localStorage.getItem(k) || ""; } catch (e) { return ""; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) {} }
  function lsDel(k) { try { window.localStorage.removeItem(k); } catch (e) {} }

  /* ---- empreinte : signaux navigateur stables, hashes aussitot ---- */
  function fingerprintSource() {
    var nav = window.navigator || {};
    var scr = window.screen || {};
    var parts = [
      "app=" + APP,
      "ua=" + (nav.userAgent || ""),
      "platform=" + (nav.platform || ""),
      "lang=" + (nav.language || "") + "|" + ((nav.languages || []).join(",")),
      "screen=" + (scr.width || 0) + "x" + (scr.height || 0) + "x" + (scr.colorDepth || 0),
      "tz=" + (new Date().getTimezoneOffset()),
      "cores=" + (nav.hardwareConcurrency || 0),
      "mem=" + (nav.deviceMemory || 0),
      "touch=" + (nav.maxTouchPoints || 0)
    ];
    return parts.join("\n");
  }
  var currentHash = "";
  try { currentHash = sha256Hex(fingerprintSource()); } catch (e) { currentHash = ""; }

  function storedHash() { return lsGet(LS_HASH); }
  function isTrustedDevice() {
    var s = storedHash();
    return !!(currentHash && s && s === currentHash);
  }
  function ownerSessionHere() { return lsGet(LS_OWNER) === "1"; }
  /* Vrai seulement si : appareil enregistre (hash) ET derniere session
     verifiee ici = owner. Utilise par le gate pour lever la deconnexion
     1 h et le refus « 2e connexion » pour Steve seul. */
  function isOwnerDevice() { return isTrustedDevice() && ownerSessionHere(); }

  /* Enregistre CET appareil, seulement s'il n'y en a pas deja un pour
     cette application. Appele par le gate apres verification serveur
     du role « owner ». Ne fait rien si un appareil est deja enregistre. */
  function maybeEnroll() {
    if (!currentHash) return false;
    if (storedHash()) return false;
    lsSet(LS_HASH, currentHash);
    return true;
  }
  /* Le gate appelle ceci a chaque verification serveur reussie : le
     marqueur suit le role reel, jamais une valeur decidee ici. */
  function setOwnerSession(isOwner) { if (isOwner) lsSet(LS_OWNER, "1"); else lsDel(LS_OWNER); }
  /* Revoquer CET appareil : il perd le statut d'appareil de confiance.
     Pour enregistrer un autre appareil ensuite, se reconnecter en
     « owner » depuis cet autre appareil. */
  function revoke() { lsDel(LS_HASH); lsDel(LS_OWNER); return true; }
  function status() {
    var s = storedHash();
    return { app: APP, enrolled: !!s, trusted: isOwnerDevice(), hashPrefix: s ? s.slice(0, 12) : "" };
  }

  /* Une deconnexion efface le marqueur de session owner (le hash
     d'appareil, lui, reste : il ne redevient actif qu'apres une
     nouvelle connexion owner verifiee). */
  try {
    document.addEventListener("fame-pin:logout", function () { lsDel(LS_OWNER); });
  } catch (e) {}

  window.FameOwnerDevice = {
    app: APP,
    currentHash: currentHash,
    isTrustedDevice: isTrustedDevice,
    isOwnerDevice: isOwnerDevice,
    ownerSessionHere: ownerSessionHere,
    maybeEnroll: maybeEnroll,
    setOwnerSession: setOwnerSession,
    revoke: revoke,
    status: status
  };
})();
