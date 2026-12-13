/* OMEGA AI — fiche client (v1.3.64, en ligne).
 *
 * Fiche client du compte CONNECTÉ (section dédiée « Fiche client »),
 * affichée dans #sec-chat-simple, juste sous le panneau
 * « Mon compte » (#omega-code-panel). Pour Steve, les données sont
 * celles du compte créateur ; pour un autre client, ses propres
 * données — le serveur sert la fiche du compte de la session.
 * OMEGA AI n'a pas de section profil et la section #fame-pin est
 * masquée en page (display:none, décision Steve 2026-12-06
 * « TOUT passe par le chat ») : la fiche ne vit donc jamais dans
 * #fame-pin, elle y serait invisible.
 *
 * Données lues seulement via GET /api/account/me/card (endpoint
 * central, session requise, en-tête X-Login-Session, jeton
 * sessionStorage['fame-pin-login-token'], base serveur comme
 * omega-code.js : Fame.activeServer.base / Fame.SERVER, repli
 * https://fame-server.thastevefame.workers.dev).
 * Réponse 200 : { display_name: string | null, code: string,
 * badge: "diamant", handle: string | null, email: string | null,
 * version?: string | number, apps: [ { app, open: boolean,
 * plan: string | null }, ... 7 entrées ] }.
 * L'identifiant @ vient uniquement du serveur (affiché « @ » + handle) ;
 * handle null ou mal formé = « Indisponible pour le moment ». Le handle
 * n'est JAMAIS écrit en dur dans le client. Le courriel vient
 * uniquement du serveur (champ "email") ; email null ou vide =
 * « Indisponible pour le moment ». L'email n'est JAMAIS écrit en dur
 * dans le client. Les 7 libellés d'applis sont fixes (UI) ; les VALEURS
 * open/plan viennent uniquement du serveur. plan "Illimité gratuit"
 * (valeur servie par le serveur, CREATOR_PLAN) ou "creator_unlimited_free"
 * (nom interne de la règle, en défensif) = « Illimité gratuit — Activé » /
 * « Unlimited Free — Activated » (forfait créateur, instruction Steve,
 * pas un abonnement PayPal — les tables d'abonnements restent vides) ;
 * toute autre valeur de plan non nulle est affichée telle que renvoyée ;
 * plan null = « Aucun forfait » (comptes non créateurs seulement — ne
 * doit plus apparaître sur la fiche créateur, le serveur ne sert plus
 * jamais null pour Steve) — jamais de forfait inventé. Statut :
 * ouvert = « Ouvert » / « Account open », fermé = « Fermé » /
 * « Account closed ». Si une entrée est absente ou mal formée, sa ligne
 * affiche « Indisponible pour le moment ». Le badge « diamant » s'affiche
 * « Créateur — Diamant » / « Creator — Diamond » (pastille inchangée).
 * Le nom affiché vient du serveur ; repli générique « Client » si null —
 * le nom n'est JAMAIS écrit en dur dans le client. Le code à
 * 10 chiffres vient du serveur ; le client ne génère ni
 * n'attribue jamais de code. Le badge est rendu depuis
 * badge="diamant" uniquement.
 *
 * AUTO-RAFRAÎCHISSEMENT (Steve 18:42) : aucune donnée figée — la fiche
 * relit le serveur à chaque affichage (section affichée, connexion,
 * retour de visibilité), sur l'événement personnalisé
 * « fame-client-card:refresh » (tout parcours de changement de forfait
 * peut le déclencher) et toutes les 5 min tant que la section est
 * visible. Comparaison : champ "version" du serveur si présent, sinon
 * comparaison du JSON — si inchangé, pas de re-rendu ; si changement
 * détecté, re-rendu. Une relecture en cours n'est jamais doublée
 * (garde cardInFlight).
 *
 * États honnêtes : fiche masquée si déconnecté (hidden, masquée
 * sur fame-pin:logout) ; « Indisponible pour le moment » + bouton
 * Copier désactivé si l'endpoint est injoignable ou répond
 * 401 / 404 / 503 — rien d'inventé, et la section applis affiche
 * alors elle aussi « Indisponible pour le moment ». Le gate désactive déjà les
 * contrôles de #sec-chat-simple quand il verrouille : la fiche
 * suit ce comportement sans code supplémentaire.
 * FR + EN : data-fr/data-en dans le HTML, t() ici pour les textes
 * générés en JavaScript ; bascule branchée sur window.omegaSetLang
 * (même technique que l'accueil et omega-code.js), les boutons
 * FR/EN et l'attribut lang du document.
 * Ce fichier ne fait qu'ajouter : il ne touche ni à la connexion
 * (double PIN, sessions), ni au chat, ni au mode maître.
 */
(function () {
  'use strict';

  var CODE_RE = /^[1-9][0-9]{9}$/;
  var HANDLE_RE = /^[A-Za-z0-9._-]{1,64}$/;
  var SERVER_FALLBACK = 'https://fame-server.thastevefame.workers.dev';
  var CARD_ENDPOINT = '/api/account/me/card';
  var POLL_MS = 300000; // relecture toutes les 5 min tant que visible.
  var PROFILE_URL = 'https://thefamecorporation.github.io/xchange/profils.html';

  var panel = null, card = null, nameEl = null, badgeEl = null, badgeLineEl = null;
  var handleLineEl = null, handleEl = null;
  var emailLineEl = null, emailEl = null;
  var codeEl = null, copyBtn = null, profileLink = null, noteEl = null;
  var appsEl = null;
  var lastHandle = null; // dernier handle reçu (string | null).
  var lastEmail = null; // dernier courriel reçu (string | null).
  var creatorLoaded = false; // vrai dès qu'une fiche valide a été affichée.
  var lastApps = null; // dernier tableau apps reçu (ou null si jamais reçu).
  var appsLoaded = false; // vrai dès qu'un état applis a été rendu.
  var creatorUnavailable = false;
  var lastCard = null; // dernière fiche valide reçue (ou null).
  var lastCardKey = null; // clé de comparaison (version ou JSON).
  var cardInFlight = false; // une relecture est en cours.
  var renderCount = 0; // nombre de rendus (exposé pour les tests).
  var pollTimer = null;

  /* Libellés fixes des 7 applications (UI seulement — les valeurs
   * open/plan viennent du serveur, jamais d'ici). */
  var APPS = [
    { slug: 'relay', label: 'Relay' },
    { slug: 'marketpulse', label: 'MarketPulse' },
    { slug: 'business-ultimum', label: 'Business Ultimum' },
    { slug: 'omega-ai', label: 'OMEGA AI' },
    { slug: 'bunkers-os-zeta', label: 'Bunkers OS Zeta' },
    { slug: 'wb1', label: 'WB1' },
    { slug: 'xchange', label: 'XchanGe' }
  ];

  function isEnglish() {
    var enBtn = document.getElementById('omegaLangEN');
    if (enBtn && enBtn.getAttribute('aria-pressed') === 'true') return true;
    var l = (document.documentElement.lang || '').toLowerCase();
    if (l.indexOf('en') === 0) return true;
    try {
      var saved = window.localStorage.getItem('omega-lang') || '';
      if (saved.toLowerCase().indexOf('en') === 0) return true;
    } catch (e) { /* stockage local indisponible */ }
    return false;
  }
  function t(fr, en) { return isEnglish() ? en : fr; }

  /* Traduit les libellés statiques de la fiche (data-fr/data-en)
   * et re-rend la section applis (libellés + valeurs serveur). */
  function applyLang() {
    if (!panel || typeof panel.querySelectorAll !== 'function') return;
    var lang = isEnglish() ? 'en' : 'fr';
    panel.querySelectorAll('[data-fr]').forEach(function (el) {
      var v = el.getAttribute('data-' + lang);
      if (v !== null) el.textContent = v;
    });
    if (appsLoaded) {
      if (creatorUnavailable) renderAppsUnavailable();
      else renderApps(lastApps);
    }
    if (creatorLoaded) { renderHandle(lastHandle); renderEmail(lastEmail); }
  }

  /* Identifiant @ : « @ » + handle servi par le serveur uniquement.
   * Handle null, vide ou mal formé -> « Indisponible pour le moment »,
   * jamais de handle inventé. */
  function renderHandle(handle) {
    if (!handleEl) return;
    var h = (typeof handle === 'string') ? handle.trim() : '';
    if (HANDLE_RE.test(h)) handleEl.textContent = '@' + h;
    else handleEl.textContent = t('Indisponible pour le moment', 'Unavailable right now');
  }

  /* Courriel : valeur du champ "email" servi par le serveur uniquement.
   * Email null ou vide -> « Indisponible pour le moment »,
   * jamais d'adresse inventée. */
  function renderEmail(email) {
    if (!emailEl) return;
    var e = (typeof email === 'string') ? email.trim() : '';
    emailEl.textContent = e ? e : t('Indisponible pour le moment', 'Unavailable right now');
  }

  /* Forfait : la valeur servie "Illimité gratuit" (CREATOR_PLAN côté
   * serveur) et la clé interne "creator_unlimited_free" (en défensif)
   * sont le forfait créateur « Illimité gratuit — Activé » /
   * « Unlimited Free — Activated » (instruction Steve, pas un abonnement
   * PayPal) ; toute autre valeur non nulle est affichée telle que
   * renvoyée ; null = « Aucun forfait ». */
  function planLabel(plan) {
    if (typeof plan === 'string' && plan.trim()) {
      var p = plan.trim();
      if (p === 'Illimité gratuit' || p === 'creator_unlimited_free') return t('Illimité gratuit — Activé', 'Unlimited Free — Activated');
      return p;
    }
    return t('Aucun forfait', 'No plan');
  }

  function appEntry(apps, slug) {
    if (!apps || !Array.isArray(apps)) return null;
    for (var i = 0; i < apps.length; i++) {
      if (apps[i] && apps[i].app === slug) return apps[i];
    }
    return null;
  }

  /* Une ligne par appli : libellé fixe + (ouvert/fermé · forfait).
   * Entrée absente ou mal formée -> « Indisponible pour le moment »
   * sur cette ligne seulement, jamais de valeur inventée. */
  function renderApps(apps) {
    if (!appsEl) return;
    appsEl.replaceChildren();
    APPS.forEach(function (a) {
      var li = document.createElement('li');
      var label = document.createElement('b');
      label.textContent = a.label;
      var status = document.createElement('span');
      var e = appEntry(apps, a.slug);
      if (e && typeof e.open === 'boolean' && (e.plan === null || typeof e.plan === 'string')) {
        status.textContent = (e.open ? t('Ouvert', 'Account open') : t('Fermé', 'Account closed')) + ' · ' + planLabel(e.plan);
      } else {
        status.textContent = t('Indisponible pour le moment', 'Unavailable right now');
      }
      li.appendChild(label);
      li.appendChild(status);
      appsEl.appendChild(li);
    });
  }

  function renderAppsUnavailable() {
    if (!appsEl) return;
    appsEl.replaceChildren();
    var li = document.createElement('li');
    li.textContent = t('Indisponible pour le moment', 'Unavailable right now');
    appsEl.appendChild(li);
  }

  function toast(msg) {
    if (window.Fame && typeof Fame.toast === 'function') { Fame.toast(msg); return; }
    var m = document.getElementById('omegaSimpleMsg');
    if (m) m.textContent = msg;
  }

  function serverBase() {
    if (window.Fame && Fame.activeServer && Fame.activeServer.base) return Fame.activeServer.base;
    if (window.Fame && Fame.SERVER) return Fame.SERVER;
    return SERVER_FALLBACK;
  }

  function loginToken() {
    try { return window.sessionStorage.getItem('fame-pin-login-token') || ''; } catch (e) { return ''; }
  }

  function loggedIn() {
    try { return !!(window.FamePin && typeof FamePin.isLoggedIn === 'function' && FamePin.isLoggedIn()); } catch (e) { return false; }
  }

  function showPanel() { if (panel) panel.hidden = false; }
  function hidePanel() { if (panel) panel.hidden = true; }

  function showCreator(d) {
    showPanel();
    renderCount++;
    var name = (d && typeof d.display_name === 'string' && d.display_name.trim())
      ? d.display_name.trim()
      : t('Client', 'Client');
    if (nameEl) { nameEl.textContent = name; nameEl.hidden = false; }
    if (badgeEl) badgeEl.hidden = !(d && d.badge === 'diamant');
    if (badgeLineEl) badgeLineEl.hidden = !(d && d.badge === 'diamant');
    if (handleLineEl) handleLineEl.hidden = false;
    lastHandle = (d && typeof d.handle === 'string') ? d.handle : null;
    creatorLoaded = true;
    renderHandle(lastHandle);
    if (codeEl) codeEl.textContent = d.code;
    if (copyBtn) copyBtn.disabled = false;
    if (emailLineEl) emailLineEl.hidden = false;
    lastEmail = (d && typeof d.email === 'string') ? d.email : null;
    renderEmail(lastEmail);
    if (profileLink) profileLink.hidden = false;
    if (noteEl) noteEl.hidden = false;
    lastApps = (d && Array.isArray(d.apps)) ? d.apps : null;
    creatorUnavailable = false;
    appsLoaded = true;
    renderApps(lastApps);
  }

  function showCreatorUnavailable() {
    showPanel();
    renderCount++;
    if (nameEl) nameEl.hidden = true;
    if (badgeEl) badgeEl.hidden = true;
    if (badgeLineEl) badgeLineEl.hidden = true;
    if (handleLineEl) handleLineEl.hidden = true;
    lastHandle = null;
    if (emailLineEl) emailLineEl.hidden = true;
    lastEmail = null;
    creatorLoaded = false;
    if (codeEl) codeEl.textContent = t('Indisponible pour le moment', 'Unavailable right now');
    if (copyBtn) copyBtn.disabled = true;
    if (profileLink) profileLink.hidden = true;
    if (noteEl) noteEl.hidden = true;
    lastApps = null;
    creatorUnavailable = true;
    lastCardKey = null; // forcer le re-rendu à la prochaine fiche valide.
    lastCard = null;
    appsLoaded = true;
    renderAppsUnavailable();
  }

  /* Clé de comparaison d'une fiche : champ "version" du serveur si
   * présent (prioritaire), sinon comparaison du JSON complet. */
  function cardKey(d) {
    if (d && (typeof d.version === 'string' || typeof d.version === 'number')) return 'v:' + String(d.version);
    try { return 'j:' + JSON.stringify(d); } catch (e) { return null; }
  }

  /* Relit la fiche du client connecté. Si la réponse est identique à
   * la dernière (même version ou même JSON), pas de re-rendu. Une
   * relecture en cours n'est jamais doublée. */
  function refreshCreator() {
    if (!loggedIn()) { hidePanel(); return; }
    var token = loginToken();
    if (!token) { hidePanel(); return; }
    if (cardInFlight) return;
    cardInFlight = true;
    showPanel();
    fetch(serverBase() + CARD_ENDPOINT, { headers: { 'X-Login-Session': token } })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (d) {
        if (d && typeof d.code === 'string' && CODE_RE.test(d.code)) {
          var k = cardKey(d);
          if (k !== null && k === lastCardKey && (creatorLoaded || creatorUnavailable)) return; // inchangé : pas de re-rendu.
          lastCardKey = k;
          lastCard = d;
          showCreator(d);
        } else showCreatorUnavailable();
      })
      .catch(function () { showCreatorUnavailable(); })
      .then(function () { cardInFlight = false; });
  }

  /* Relecture périodique : seulement tant que la section est visible. */
  function pollTick() {
    if (!panel || panel.hidden) return;
    try { if (document.visibilityState === 'hidden') return; } catch (e) { /* état inconnu : on relit */ }
    refreshCreator();
  }
  function startPoll() {
    if (pollTimer !== null) return;
    if (typeof setInterval !== 'function') return;
    pollTimer = setInterval(pollTick, POLL_MS);
  }

  function copyCreatorCode() {
    var code = codeEl ? codeEl.textContent.trim() : '';
    if (!code || !CODE_RE.test(code)) { toast(t('Aucun code à copier pour le moment.', 'No code to copy right now.')); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).then(function () {
        toast(t('Code créateur copié : ', 'Creator code copied: ') + code);
      }, function () {
        toast(t('Copie impossible dans ce navigateur — sélectionnez le code à la main.', 'Copy failed in this browser — select the code manually.'));
      });
    } else {
      toast(t('Copie automatique indisponible — sélectionnez le code à la main.', 'Automatic copy unavailable — select the code manually.'));
    }
  }

  /* --- Initialisation --- */
  function init() {
    panel = document.getElementById('omega-creator-panel');
    card = document.getElementById('omega-creator-card');
    nameEl = document.getElementById('omega-creator-name');
    badgeEl = document.getElementById('omega-creator-badge');
    badgeLineEl = document.getElementById('omega-creator-badge-line');
    handleLineEl = document.getElementById('omega-creator-handle-line');
    handleEl = document.getElementById('omega-creator-handle');
    emailLineEl = document.getElementById('omega-creator-email-line');
    emailEl = document.getElementById('omega-creator-email');
    codeEl = document.getElementById('omega-creator-code');
    copyBtn = document.getElementById('omega-creator-copy');
    profileLink = document.getElementById('omega-creator-profile');
    noteEl = document.getElementById('omega-creator-note');
    appsEl = document.getElementById('omega-creator-apps');
    if (profileLink && profileLink.getAttribute('href') !== PROFILE_URL) {
      profileLink.setAttribute('href', PROFILE_URL);
    }
    if (copyBtn) copyBtn.addEventListener('click', copyCreatorCode);
    // Changement de langue FR/EN : réafficher les textes générés.
    if (window.omegaSetLang && !window.__omegaCreatorLangHooked) {
      window.__omegaCreatorLangHooked = true;
      var prevSetLang = window.omegaSetLang;
      window.omegaSetLang = function (l) { prevSetLang(l); applyLang(); };
    }
    ['omegaLangFR', 'omegaLangEN'].forEach(function (id) {
      var b = document.getElementById(id);
      if (b) b.addEventListener('click', function () { setTimeout(applyLang, 0); });
    });
    if (typeof MutationObserver === 'function' && document.documentElement) {
      new MutationObserver(function (muts) {
        for (var i = 0; i < muts.length; i++) {
          if (muts[i].attributeName === 'lang') { applyLang(); break; }
        }
      }).observe(document.documentElement, { attributes: true });
    }
    applyLang();
    refreshCreator();
    startPoll();
    document.addEventListener('fame-pin:login', function () { applyLang(); refreshCreator(); });
    document.addEventListener('fame-pin:logout', function () { hidePanel(); });
    // Changement de forfait (ou autre) : tout parcours peut déclencher
    // une relecture immédiate de la fiche.
    document.addEventListener('fame-client-card:refresh', function () { refreshCreator(); });
    // Retour de visibilité : relire le serveur (données jamais figées).
    document.addEventListener('visibilitychange', function () {
      try { if (document.visibilityState === 'visible') refreshCreator(); } catch (e) { /* état inconnu */ }
    });
    // Affichage de la section : relire quand le panneau entre dans le
    // champ visible (garde cardInFlight : jamais de double relecture).
    if (typeof IntersectionObserver === 'function' && panel) {
      new IntersectionObserver(function (entries) {
        for (var i = 0; i < entries.length; i++) {
          if (entries[i].isIntersecting) { refreshCreator(); break; }
        }
      }).observe(panel);
    }
    // Affichage du panneau (hidden retiré) : relire aussi.
    if (typeof MutationObserver === 'function' && panel) {
      new MutationObserver(function (muts) {
        for (var i = 0; i < muts.length; i++) {
          if (muts[i].attributeName === 'hidden' && muts[i].oldValue !== null && !panel.hidden) { refreshCreator(); break; }
        }
      }).observe(panel, { attributes: true, attributeOldValue: true, attributeFilter: ['hidden'] });
    }
  }

  window.OmegaCreator = {
    version: '1.3.57',
    refreshCreator: refreshCreator,
    profileUrl: PROFILE_URL,
    cardEndpoint: CARD_ENDPOINT,
    pollMs: POLL_MS,
    pollTick: pollTick,
    get renderCount() { return renderCount; },
    get lastCardKey() { return lastCardKey; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
