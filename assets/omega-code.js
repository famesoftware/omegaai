/* OMEGA AI — code identifiant central (v1.3.64, en ligne).
 *
 * Chaque compte possède un code à 10 chiffres (1000000000-9999999999),
 * unique et persistant, attribué par le serveur fame-server
 * (table user_codes, endpoints centraux /api/account/me/code et
 * /api/account/lookup). UN COMPTE = UN CODE : le même code sur les
 * 7 applications (Relay, MarketPulse, Business Ultimum, OMEGA AI,
 * Bunkers OS Zeta, WB1, XchanGe). Le code de Steve est 7777777777,
 * réservé côté serveur à thastevefame@gmail.com. Le code sert à
 * s'identifier entre comptes, comme un numéro de téléphone : il
 * n'expose ni courriel ni mot de passe.
 *
 * Emplacement : OMEGA AI n'a pas de section profil, et la section
 * #fame-pin est masquée en page (display:none, décision Steve
 * 2026-12-06 « TOUT passe par le chat ») — elle ne vit que dans la
 * modale de connexion, qui se referme dès la connexion. Le panneau
 * « Mon compte » vit donc dans #sec-chat-simple, la seule zone
 * visible après connexion, juste sous la rangée Copier / FR-EN :
 * affichage du code (+ bouton copier) et recherche par code
 * (carte résultat : nom + code seulement, jamais l'email).
 * OMEGA AI n'a pas de messagerie : la carte résultat suffit, aucune
 * action n'est inventée après une trouvaille.
 *
 * Ce fichier ne fait qu'ajouter : il ne touche ni à la connexion
 * (double PIN, sessions), ni au chat. Le client n'attribue JAMAIS
 * de code lui-même (serveur seul, attribution paresseuse à la
 * première lecture) et n'affiche jamais l'email d'autrui.
 * FR + EN : data-fr/data-en dans le HTML, t() ici pour les textes
 * générés en JavaScript ; bascule branchée sur window.omegaSetLang
 * (même technique que l'accueil), les boutons FR/EN et l'attribut
 * lang du document.
 */
(function () {
  'use strict';

  var CODE_RE = /^[1-9][0-9]{9}$/;
  var SERVER_FALLBACK = 'https://fame-server.thastevefame.workers.dev';

  var panel = null, codeVal = null, copyBtn = null;
  var lastLookup = null; // { user_code, display_name } — dernier résultat affiché.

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

  /* Traduit les libellés statiques du panneau (data-fr/data-en). */
  function applyLang() {
    if (!panel || typeof panel.querySelectorAll !== 'function') return;
    var lang = isEnglish() ? 'en' : 'fr';
    panel.querySelectorAll('[data-fr]').forEach(function (el) {
      var v = el.getAttribute('data-' + lang);
      if (v !== null) el.textContent = v;
    });
    if (lastLookup) renderResult(lastLookup);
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

  function displayNameOf(person) {
    var n = person && typeof person.display_name === 'string' ? person.display_name.trim() : '';
    return n || t('Utilisateur OMEGA AI', 'OMEGA AI user');
  }

  /* --- Mon code (panneau #omega-code-panel) --- */
  function showPanel() { if (panel) panel.hidden = false; }
  function hidePanel() { if (panel) panel.hidden = true; }

  function showMyCode(code) {
    showPanel();
    if (codeVal) codeVal.textContent = code;
    if (copyBtn) copyBtn.disabled = false;
  }
  function showMyCodeUnavailable() {
    showPanel();
    if (codeVal) codeVal.textContent = t('Indisponible pour le moment', 'Unavailable right now');
    if (copyBtn) copyBtn.disabled = true;
  }

  function refreshMyCode() {
    if (!loggedIn()) { hidePanel(); return; }
    var token = loginToken();
    if (!token) { hidePanel(); return; }
    showPanel();
    fetch(serverBase() + '/api/account/me/code', { headers: { 'X-Login-Session': token } })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (d) {
        if (d && typeof d.user_code === 'string' && CODE_RE.test(d.user_code)) showMyCode(d.user_code);
        else showMyCodeUnavailable();
      })
      .catch(function () { showMyCodeUnavailable(); });
  }

  function copyMyCode() {
    var code = codeVal ? codeVal.textContent.trim() : '';
    if (!code || !CODE_RE.test(code)) { toast(t('Aucun code à copier pour le moment.', 'No code to copy right now.')); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).then(function () {
        toast(t('Code OMEGA AI copié : ', 'OMEGA AI code copied: ') + code);
      }, function () {
        toast(t('Copie impossible dans ce navigateur — sélectionnez le code à la main.', 'Copy failed in this browser — select the code manually.'));
      });
    } else {
      toast(t('Copie automatique indisponible — sélectionnez le code à la main.', 'Automatic copy unavailable — select the code manually.'));
    }
  }

  /* --- Recherche par code --- */
  function renderResult(person) {
    var box = document.getElementById('omega-code-result');
    if (!box) return;
    box.replaceChildren();
    var card = document.createElement('div');
    card.className = 'omega-code-result-card';
    var name = document.createElement('b');
    name.textContent = displayNameOf(person);
    var code = document.createElement('span');
    code.textContent = t('Code : ', 'Code: ') + person.user_code;
    var note = document.createElement('span');
    note.className = 'saved-at';
    note.textContent = t('Seul le nom affiché et le code sont visibles — ni courriel, ni téléphone. Ce code identifie le compte sur les 7 applications.', 'Only the display name and code are shown — no email, no phone number. This code identifies the account across all 7 applications.');
    card.appendChild(name);
    card.appendChild(code);
    card.appendChild(note);
    box.appendChild(card);
  }

  function renderResultError(msg) {
    var box = document.getElementById('omega-code-result');
    if (!box) return;
    box.replaceChildren();
    var p = document.createElement('p');
    p.className = 'omega-code-error';
    p.textContent = msg;
    box.appendChild(p);
  }

  function doLookup() {
    var input = document.getElementById('omega-code-input');
    if (!input) return;
    var code = input.value.replace(/\D/g, '').slice(0, 10);
    input.value = code;
    if (!CODE_RE.test(code)) {
      renderResultError(t('Code invalide — entrez 10 chiffres, de 1000000000 à 9999999999.', 'Invalid code — enter 10 digits, from 1000000000 to 9999999999.'));
      return;
    }
    if (!loggedIn()) {
      renderResultError(t('Connectez-vous pour rechercher un code.', 'Sign in to search for a code.'));
      return;
    }
    var token = loginToken();
    if (!token) {
      renderResultError(t('Session introuvable — reconnectez-vous.', 'Session not found — please sign in again.'));
      return;
    }
    renderResultError(t('Recherche en cours…', 'Searching…'));
    fetch(serverBase() + '/api/account/lookup?code=' + encodeURIComponent(code), { headers: { 'X-Login-Session': token } })
      .then(function (r) {
        if (r.status === 400) throw { kind: 'bad' };
        if (r.status === 401) throw { kind: 'auth' };
        if (r.status === 404) throw { kind: 'notfound' };
        if (!r.ok) throw { kind: 'http' };
        return r.json();
      })
      .then(function (d) {
        if (!d || typeof d.user_code !== 'string') throw { kind: 'http' };
        lastLookup = { user_code: d.user_code, display_name: (typeof d.display_name === 'string' ? d.display_name : null) };
        renderResult(lastLookup);
      })
      .catch(function (err) {
        var kind = err && err.kind;
        if (kind === 'bad') renderResultError(t('Code invalide — entrez 10 chiffres, de 1000000000 à 9999999999.', 'Invalid code — enter 10 digits, from 1000000000 to 9999999999.'));
        else if (kind === 'auth') renderResultError(t('Session expirée — reconnectez-vous pour rechercher.', 'Session expired — please sign in again to search.'));
        else if (kind === 'notfound') renderResultError(t('Aucun compte avec le code ', 'No account with code ') + code + '.');
        else renderResultError(t('Serveur injoignable — réessayez plus tard.', 'Server unreachable — please try again later.'));
      });
  }

  /* --- Initialisation --- */
  function init() {
    panel = document.getElementById('omega-code-panel');
    codeVal = document.getElementById('omega-code-val');
    copyBtn = document.getElementById('omega-code-copy');
    if (copyBtn) copyBtn.addEventListener('click', copyMyCode);
    var searchBtn = document.getElementById('omega-code-search');
    if (searchBtn) searchBtn.addEventListener('click', doLookup);
    var input = document.getElementById('omega-code-input');
    if (input) input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); doLookup(); } });
    // Changement de langue FR/EN : réafficher les textes générés.
    if (window.omegaSetLang && !window.__omegaCodeLangHooked) {
      window.__omegaCodeLangHooked = true;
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
    refreshMyCode();
    document.addEventListener('fame-pin:login', function () { applyLang(); refreshMyCode(); });
    document.addEventListener('fame-pin:logout', function () { lastLookup = null; hidePanel(); });
  }

  window.OmegaCode = { version: '1.3.57', refreshMyCode: refreshMyCode, doLookup: doLookup };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
