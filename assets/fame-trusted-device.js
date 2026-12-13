/* fame-trusted-device.js — Appareil de confiance de Steve (owner) : v1.0.0 (Steve, 2026-12-07).
 * Module PARTAGÉ des 6 applications (Relay, OMEGA AI, MarketPulse, Business Ultimum,
 * Bunkers OS Zeta, WB1) : le même fichier, à l'identique, dans les 6 dépôts.
 *
 * BUT (demande de Steve, compte créateur / owner SEULEMENT, jamais pour les autres
 * utilisateurs) : le téléphone personnel de Steve est reconnu par les 6 applications
 * et, une fois reconnu, les 6 applications restent connectées à lui via son téléphone :
 * pas de déconnexion automatique après 1 h, pas de déconnexion à la fermeture de
 * l'onglet, pas de bouton Déconnexion qui le déconnecte sur son téléphone.
 *
 * COMMENT ÇA MARCHE
 * 1. ENREGISTREMENT (une seule fois, par Steve, sur son téléphone) : quand le serveur
 *    a vérifié que la session en cours est bien celle du compte owner
 *    (GET /api/pin/status -> role === "owner"), le gate affiche dans la section
 *    #fame-pin un bloc « Appareil de confiance — Steve » avec le bouton
 *    « Enregistrer ce téléphone comme appareil de confiance ». Steve clique :
 *    le module crée ALORS un identifiant d'appareil (crypto.randomUUID, généré
 *    sur le téléphone lui-même — jamais inventé ici, jamais écrit en dur) et
 *    l'enregistre en localStorage avec le courriel owner vérifié. Une seule fiche,
 *    partagée par les 6 applications : elles tournent sur la même origine
 *    (thefamecorporation.github.io), donc le même localStorage. Enregistrer le
 *    téléphone sur une application l'enregistre pour les 6.
 * 2. RECONNAISSANCE : à chaque ouverture, le module lit la fiche. Si elle existe
 *    ET que la session vérifiée côté serveur est celle du owner (même courriel,
 *    role "owner"), l'appareil est « de confiance » et les règles ci-dessous
 *    s'appliquent. Sinon, RIEN ne change : règles normales pour tout le monde.
 * 3. RÈGLES « DE CONFIANCE » (owner vérifié, sur son téléphone enregistré) :
 *    a. Pas de déconnexion automatique après 1 h sans utilisation : le gate
 *       consulte isOwnerTrusted() dans sessionKeptExpired() — faux pour lui.
 *    b. Pas de déconnexion à la fermeture de l'onglet : le jeton de session
 *       émis par le serveur est recopié en localStorage (miroir, par application)
 *       à chaque vérification réussie ; à l'ouverture, si sessionStorage est vide
 *       mais que le miroir est encore valable, le jeton est remis en place AVANT
 *       la vérification. Le miroir ne contient QUE le jeton serveur (15 min) —
 *       jamais un mot de passe ni un PIN — et il est effacé dès que le serveur
 *       rejette la session (401/404).
 *    c. Pas de bouton Déconnexion : le bouton « Se déconnecter » de FamePin
 *       (#fame-pin-logout-btn) est masqué par CSS tant que l'appareil est de
 *       confiance, les clics dessus sont interceptés, et si une déconnexion
 *       survient quand même (autre chemin de code), le gate restaure le jeton
 *       depuis le miroir et revérifie au lieu de verrouiller.
 *    d. Rafraîchissement anticipé (prêt pour le backend) : quand le jeton expire
 *       dans moins de 2 min, le module tente UNE fois par chargement de page
 *       POST /api/accounts/refresh. Aujourd'hui le serveur répond 404 (vérifié
 *       2026-12-07) : échec silencieux, le module n'insiste pas. Le jour où
 *       Kit1 met l'endpoint en ligne, les sessions se prolongent sans mise à
 *       jour du client.
 * 4. SÉCURITÉ — CE QUE CE MODULE NE FAIT PAS :
 *    - Il ne déverrouille JAMAIS une application à lui seul : seul le gate
 *      déverrouille, après vérification serveur (GET /api/pin/status).
 *    - La fiche « appareil de confiance » ne donne AUCUN accès : sans jeton
 *      de session valable côté serveur, l'accès reste bloqué comme pour tous.
 *    - Aucun identifiant d'appareil n'est envoyé au serveur aujourd'hui : il
 *      n'existe pas d'endpoint d'enregistrement (POST /api/devices/register
 *      -> 404, vérifié 2026-12-07). La reconnaissance est donc locale
 *      (localStorage) tant que le backend n'offre pas de registre d'appareils —
 *      voir docs/session-persistante-owner.md (spécification Kit1).
 *    - Les autres utilisateurs et les autres appareils gardent les règles
 *      normales : connexion obligatoire, déconnexion après 1 h sans utilisation,
 *      une seule connexion par compte. L'exception ne s'applique qu'au compte
 *      owner, vérifié côté serveur, sur l'appareil enregistré.
 *
 * LIMITE HONNÊTE (serveur v1.3.41, vérifié 2026-12-07) : les sessions serveur
 * durent 15 MIN FIXES (expires_in_seconds: 900) et il n'existe AUCUN endpoint
 * de rafraîchissement. Le miroir ne fait que survivre à la fermeture de
 * l'onglet DANS ces 15 min ; passé ce délai, Steve doit se reconnecter
 * (courriel + mot de passe) même sur son téléphone de confiance. La promesse
 * « toujours connecté, sans aucune déconnexion » exige le travail backend
 * décrit dans docs/session-persistante-owner.md : sessions persistantes owner
 * (ou rafraîchissement glissant) + registre d'appareils côté serveur.
 */
(function (global) {
  "use strict";
  var SERVER = "https://fame-server.thastevefame.workers.dev";
  var LS_DEVICE = "fame-trusted-device-v1"; // fiche unique, partagée par les 6 apps (même origine)
  var LS_MIRROR_PREFIX = "fame-owner-session-v1:"; // miroir du jeton serveur, un par application
  var LOGIN_KEY = "fame-pin-login-token";
  var LOGIN_EMAIL_KEY = "fame-pin-login-email";
  var LOGIN_EXP_KEY = "fame-pin-login-expires";
  var REFRESH_URL = SERVER + "/api/accounts/refresh"; // 404 aujourd'hui — sondé une fois par page, owner de confiance seulement
  var REFRESH_WINDOW_MS = 120000; // tenter le rafraîchissement quand le jeton expire dans moins de 2 min
  var BLOCK_ID = "fame-trusted-device-block";
  var STYLE_ID = "fame-trusted-device-style";
  var app = "";
  var verifiedEmail = "";
  var verifiedRole = "";
  var refreshTried = false;
  var refreshUnsupported = false;
  var blockEl = null;
  var styleDone = false;
  var clickGuardDone = false;
  var observer = null;
  var blockTries = 0;

  function normEmail(e) { return String(e || "").trim().toLowerCase(); }
  function lang() { return (document.documentElement.lang || "fr").slice(0, 2) === "en" ? "en" : "fr"; }
  var STR = {
    fr: {
      offerTitle: "Appareil de confiance — Steve",
      offerText: "Ce téléphone est-il le téléphone personnel de Steve ? Enregistrez-le une seule fois : les 6 applications resteront ensuite connectées sur ce téléphone, sans déconnexion automatique et sans bouton de déconnexion.",
      enroll: "Enregistrer ce téléphone comme appareil de confiance",
      trustedTitle: "Téléphone de confiance de Steve — actif",
      trustedText: "Ce téléphone est enregistré comme appareil de confiance de Steve. Les 6 applications restent connectées ici : pas de déconnexion après 1 h sans utilisation, pas de déconnexion à la fermeture de l'onglet (dans la limite de la session serveur de 15 min), pas de bouton de déconnexion.",
      revoke: "Retirer cet appareil de confiance",
      enrolled: "Téléphone enregistré comme appareil de confiance. Les 6 applications restent connectées sur ce téléphone.",
      revoked: "Appareil de confiance retiré. Les règles normales s'appliquent de nouveau sur ce téléphone.",
      enrollFailed: "Enregistrement impossible : connectez-vous d'abord avec le compte owner de Steve, vérifié par le serveur.",
      logoutBlocked: "La déconnexion est désactivée sur l'appareil de confiance de Steve."
    },
    en: {
      offerTitle: "Trusted device — Steve",
      offerText: "Is this phone Steve's personal phone? Register it once: the 6 applications will then stay signed in on this phone, with no automatic sign-out and no sign-out button.",
      enroll: "Register this phone as a trusted device",
      trustedTitle: "Steve's trusted phone — active",
      trustedText: "This phone is registered as Steve's trusted device. The 6 applications stay signed in here: no sign-out after 1 hour without use, no sign-out when the tab closes (within the 15-minute server session), no sign-out button.",
      revoke: "Remove this trusted device",
      enrolled: "Phone registered as a trusted device. The 6 applications stay signed in on this phone.",
      revoked: "Trusted device removed. The normal rules apply again on this phone.",
      enrollFailed: "Registration impossible: first sign in with Steve's owner account, verified by the server.",
      logoutBlocked: "Sign-out is disabled on Steve's trusted device."
    }
  };
  function t(k) { return STR[lang()][k] || STR.fr[k]; }

  function lsGet(k) { try { return window.localStorage.getItem(k) || ""; } catch (e) { return ""; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) {} }
  function lsDel(k) { try { window.localStorage.removeItem(k); } catch (e) {} }
  function ssGet(k) { try { return window.sessionStorage.getItem(k) || ""; } catch (e) { return ""; } }
  function ssSet(k, v) { try { if (v) window.sessionStorage.setItem(k, v); else window.sessionStorage.removeItem(k); } catch (e) {} }

  function uuid() {
    try {
      if (window.crypto && typeof window.crypto.randomUUID === "function") return window.crypto.randomUUID();
      if (window.crypto && window.crypto.getRandomValues) {
        var b = new Uint8Array(16); window.crypto.getRandomValues(b);
        b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
        var h = []; for (var i = 0; i < 16; i++) h.push(("0" + b[i].toString(16)).slice(-2));
        return h[0] + h[1] + h[2] + h[3] + "-" + h[4] + h[5] + "-" + h[6] + h[7] + "-" + h[8] + h[9] + "-" + h[10] + h[11] + h[12] + h[13] + h[14] + h[15];
      }
    } catch (e) {}
    return "td-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 12);
  }

  function readDevice() {
    try { var raw = lsGet(LS_DEVICE); if (!raw) return null; var d = JSON.parse(raw); return (d && d.v === 1 && d.deviceId && d.email) ? d : null; }
    catch (e) { return null; }
  }
  function isTrustedDevice() { return !!readDevice(); }
  function isOwnerTrusted() {
    var d = readDevice();
    return !!(d && verifiedRole === "owner" && verifiedEmail && normEmail(verifiedEmail) === normEmail(d.email));
  }

  function applyBodyClass() {
    try { document.body.classList.toggle("fame-owner-trusted", isOwnerTrusted()); } catch (e) {}
  }

  function injectStyle() {
    if (styleDone || !document.head) return;
    styleDone = true;
    var s = document.createElement("style");
    s.id = STYLE_ID;
    s.textContent =
      "body.fame-owner-trusted #fame-pin-logout-btn{display:none!important}" +
      "body.fame-owner-trusted [data-fame-logout]{display:none!important}" +
      "#" + BLOCK_ID + "{margin:12px 0 0;padding:12px;border:1px solid #0c6b5a;border-radius:12px;background:#f4faf8;color:#111;font-family:system-ui,-apple-system,'Segoe UI',sans-serif}" +
      "#" + BLOCK_ID + "[hidden]{display:none!important}" +
      "#" + BLOCK_ID + " .fame-td-title{margin:0 0 6px;font-size:.95rem;font-weight:700}" +
      "#" + BLOCK_ID + " .fame-td-text{margin:0 0 10px;font-size:.88rem;color:#333}" +
      "#" + BLOCK_ID + " .fame-td-status{margin:8px 0 0;font-size:.88rem;color:#0c6b5a;min-height:1.1em}" +
      "#" + BLOCK_ID + " .fame-td-btn{display:inline-block;margin:2px 6px 2px 0;padding:8px 12px;border:1px solid #0c6b5a;border-radius:8px;background:#0c6b5a;color:#fff;font:inherit;font-size:.9rem;cursor:pointer}" +
      "#" + BLOCK_ID + " .fame-td-btn-secondary{background:#fff;color:#0c6b5a}" +
      "#" + BLOCK_ID + " .fame-td-btn[hidden]{display:none!important}";
    document.head.appendChild(s);
  }

  function setStatus(msg) {
    var el = blockEl && blockEl.querySelector(".fame-td-status");
    if (el) el.textContent = msg || "";
  }

  function renderBlock() {
    if (!blockEl) return;
    var enrollBtn = blockEl.querySelector(".fame-td-enroll");
    var revokeBtn = blockEl.querySelector(".fame-td-revoke");
    var titleEl = blockEl.querySelector(".fame-td-title");
    var textEl = blockEl.querySelector(".fame-td-text");
    if (verifiedRole !== "owner" || !verifiedEmail) { blockEl.hidden = true; return; }
    blockEl.hidden = false;
    if (isOwnerTrusted()) {
      if (titleEl) titleEl.textContent = t("trustedTitle");
      if (textEl) textEl.textContent = t("trustedText");
      if (enrollBtn) enrollBtn.hidden = true;
      if (revokeBtn) revokeBtn.hidden = false;
    } else {
      if (titleEl) titleEl.textContent = t("offerTitle");
      if (textEl) textEl.textContent = t("offerText");
      if (enrollBtn) enrollBtn.hidden = false;
      if (revokeBtn) revokeBtn.hidden = true;
    }
  }

  function buildBlock() {
    if (blockEl) return blockEl;
    var pin = document.getElementById("fame-pin");
    if (!pin) return null;
    var div = document.createElement("div");
    div.id = BLOCK_ID;
    div.hidden = true;
    div.innerHTML =
      '<p class="fame-td-title"></p>' +
      '<p class="fame-td-text"></p>' +
      '<button type="button" class="fame-td-btn fame-td-enroll"></button>' +
      '<button type="button" class="fame-td-btn fame-td-btn-secondary fame-td-revoke"></button>' +
      '<p class="fame-td-status" role="status" aria-live="polite"></p>';
    div.querySelector(".fame-td-enroll").textContent = t("enroll");
    div.querySelector(".fame-td-revoke").textContent = t("revoke");
    div.querySelector(".fame-td-enroll").addEventListener("click", function () {
      if (enroll()) setStatus(t("enrolled")); else setStatus(t("enrollFailed"));
    });
    div.querySelector(".fame-td-revoke").addEventListener("click", function () {
      revoke(); setStatus(t("revoked"));
    });
    pin.appendChild(div);
    blockEl = div;
    renderBlock();
    return div;
  }

  function ensureBlock() {
    if (buildBlock()) return;
    // #fame-pin pas encore présent : on réessaie brièvement, puis on surveille le DOM.
    if (blockTries < 20) {
      blockTries++;
      setTimeout(ensureBlock, 500);
    }
    if (!observer && "MutationObserver" in window && document.body) {
      try {
        observer = new MutationObserver(function () {
          if (blockEl) { if (!document.getElementById(BLOCK_ID)) { blockEl = null; buildBlock(); } return; }
          buildBlock();
        });
        observer.observe(document.body, { childList: true, subtree: true });
      } catch (e) { observer = null; }
    }
  }

  /* Le bouton « Se déconnecter » de FamePin est masqué par CSS quand
     l'appareil est de confiance ; ce garde-fou intercepte aussi le clic
     (et l'activation clavier, qui produit un clic) si le bouton réapparaît. */
  function guardLogoutClicks() {
    if (clickGuardDone) return;
    clickGuardDone = true;
    document.addEventListener("click", function (ev) {
      if (!isOwnerTrusted()) return;
      var el = ev.target;
      while (el && el !== document) {
        if (el.id === "fame-pin-logout-btn" || (el.getAttribute && el.getAttribute("data-fame-logout") !== null)) {
          ev.preventDefault();
          ev.stopPropagation();
          setStatus(t("logoutBlocked"));
          return;
        }
        el = el.parentNode;
      }
    }, true);
  }

  function mirrorKey() { return LS_MIRROR_PREFIX + (app || "app"); }

  function mirrorSession() {
    if (!isOwnerTrusted()) return false;
    var token = ssGet(LOGIN_KEY), email = ssGet(LOGIN_EMAIL_KEY), exp = ssGet(LOGIN_EXP_KEY);
    if (!token || !email) return false;
    var expMs = parseInt(exp, 10);
    if (!expMs || expMs <= Date.now()) return false;
    lsSet(mirrorKey(), JSON.stringify({ v: 1, token: token, email: email, exp: expMs, at: Date.now() }));
    return true;
  }

  function clearMirror() { lsDel(mirrorKey()); }

  function restoreSessionIfMirrored() {
    // Un jeton vivant en sessionStorage prime toujours sur le miroir.
    var live = ssGet(LOGIN_KEY), liveExp = parseInt(ssGet(LOGIN_EXP_KEY), 10);
    if (live && (!liveExp || liveExp > Date.now())) return false;
    var raw = lsGet(mirrorKey());
    if (!raw) return false;
    var m = null;
    try { m = JSON.parse(raw); } catch (e) { m = null; }
    if (!m || m.v !== 1 || !m.token || !m.email || !m.exp) { lsDel(mirrorKey()); return false; }
    if (m.exp <= Date.now() + 5000) { lsDel(mirrorKey()); return false; } // miroir expiré : la session serveur est morte
    ssSet(LOGIN_KEY, m.token);
    ssSet(LOGIN_EMAIL_KEY, m.email);
    ssSet(LOGIN_EXP_KEY, String(m.exp));
    return true;
  }

  /* Déconnexion survenue malgré les protections (autre chemin de code) :
     si l'appareil est de confiance et que le miroir est encore valable,
     on remet le jeton en place — le gate revérifie ensuite côté serveur.
     Retourne faux sinon : le gate suit alors son chemin normal (verrouillage). */
  function handleLogoutEvent() {
    if (!isOwnerTrusted()) return false;
    return restoreSessionIfMirrored();
  }

  /* Rafraîchissement anticipé, prêt pour le backend : une seule tentative
     par chargement de page, owner de confiance seulement, quand le jeton
     expire dans moins de 2 min. 404 aujourd'hui -> on n'insiste plus. */
  function maybeRefresh() {
    if (!isOwnerTrusted() || refreshTried || refreshUnsupported) return;
    var exp = parseInt(ssGet(LOGIN_EXP_KEY), 10);
    var token = ssGet(LOGIN_KEY);
    if (!token || !exp || exp - Date.now() > REFRESH_WINDOW_MS) return;
    refreshTried = true;
    var headers = { "Content-Type": "application/json", "X-Login-Session": token };
    fetch(REFRESH_URL, { method: "POST", headers: headers, body: "{}" })
      .then(function (r) {
        if (r.status === 404) { refreshUnsupported = true; return null; }
        return r.json().catch(function () { return null; }).then(function (d) { return { ok: r.ok, data: d }; });
      })
      .then(function (res) {
        if (!res || !res.ok || !res.data) return;
        var nt = res.data.token || "";
        if (!nt) return;
        var nexp = res.data.expires_at ? new Date(res.data.expires_at).getTime() : Date.now() + 15 * 60 * 1000;
        ssSet(LOGIN_KEY, nt);
        ssSet(LOGIN_EXP_KEY, String(nexp));
        // On ne réessaie que si le nouveau jeton vit nettement plus longtemps
        // (sinon on attendrait en boucle un endpoint qui renvoie du 15 min).
        if (nexp - Date.now() > 300000) refreshTried = false;
        mirrorSession();
      })
      .catch(function () { /* serveur injoignable : la vérification périodique du gate gère la suite */ });
  }

  function enroll() {
    if (verifiedRole !== "owner" || !verifiedEmail) return false;
    var rec = { v: 1, deviceId: uuid(), email: normEmail(verifiedEmail), enrolledAt: Date.now(), label: "Téléphone de Steve" };
    lsSet(LS_DEVICE, JSON.stringify(rec));
    applyBodyClass();
    renderBlock();
    mirrorSession();
    return true;
  }

  function revoke() {
    lsDel(LS_DEVICE);
    clearMirror();
    applyBodyClass();
    renderBlock();
  }

  /* Appelée par le gate après chaque vérification serveur réussie
     (GET /api/pin/status -> role). C'est LA source de vérité du rôle. */
  function noteVerified(email, role) {
    verifiedEmail = email || "";
    verifiedRole = role || "";
    applyBodyClass();
    renderBlock();
    mirrorSession();
  }

  /* Session rejetée côté serveur (401/404) : on n'est plus « vérifié owner ». */
  function noteLocked() {
    verifiedEmail = "";
    verifiedRole = "";
    applyBodyClass();
    renderBlock();
  }

  function init(opts) {
    app = (opts && opts.app) || app || "app";
    injectStyle();
    ensureBlock();
    guardLogoutClicks();
    restoreSessionIfMirrored();
    applyBodyClass();
    renderBlock();
  }

  global.FameTrustedDevice = {
    version: "1.0.0",
    init: init,
    isTrustedDevice: isTrustedDevice,
    isOwnerTrusted: isOwnerTrusted,
    noteVerified: noteVerified,
    noteLocked: noteLocked,
    enroll: enroll,
    revoke: revoke,
    mirrorSession: mirrorSession,
    clearMirror: clearMirror,
    restoreSessionIfMirrored: restoreSessionIfMirrored,
    handleLogoutEvent: handleLogoutEvent,
    maybeRefresh: maybeRefresh
  };
})(window);
