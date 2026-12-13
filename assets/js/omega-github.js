/*
 * omega-github.js — Connexion GitHub complète pour OMEGA AI (13 déc. 2026).
 *
 * Principe : le navigateur ne voit JAMAIS de jeton GitHub. La connexion au
 * compte de Steve se fait côté serveur (Worker fame-server, géré par Steve) :
 *   GET  /api/omega/github/status     -> état connecté / non connecté
 *   GET  /api/omega/github/connect    -> redirection vers l'autorisation GitHub
 *   POST /api/omega/github/disconnect -> révocation côté serveur
 *   GET  /api/omega/github/repos|issues|commits -> lecture via le serveur
 * En attendant que le serveur réponde, repli lecture publique api.github.com
 * sans jeton (dépôts publics seulement, organisations de la corporation).
 * Aucun champ pour coller un jeton. Aucun secret côté navigateur.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.OmegaGithub = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var SERVER = "https://fame-server.thastevefame.workers.dev";
  var ORGS = ["thefamecorporation", "r3rproduction"];

  var TEXTES = {
    fr: {
      titre: "GitHub",
      connecte: "GitHub : connecté",
      nonConnecte: "GitHub : non connecté",
      nonConfigure: "GitHub : serveur pas encore configuré par Steve (secrets Worker à poser). Lecture publique seulement pour l'instant.",
      connecter: "Connecter GitHub",
      deconnecter: "Déconnecter GitHub",
      confirmerDeconnexion: "Déconnecter GitHub d'OMEGA AI ?",
      depots: "Dépôts",
      chargement: "Chargement…",
      erreur: "GitHub n'a pas répondu. Réessaie plus tard.",
      lecturePublique: "Lecture publique (sans connexion au compte)",
      sessionCreateur: "Connecte-toi d'abord à ton compte créateur OMEGA, puis clique Connecter GitHub.",
      redirection: "Redirection vers GitHub… entre ton identifiant et ton mot de passe sur github.com seulement. OMEGA ne les voit ni ne les garde jamais."
    },
    en: {
      titre: "GitHub",
      connecte: "GitHub: connected",
      nonConnecte: "GitHub: not connected",
      nonConfigure: "GitHub: server not configured by Steve yet (Worker secrets to set). Public read only for now.",
      connecter: "Connect GitHub",
      deconnecter: "Disconnect GitHub",
      confirmerDeconnexion: "Disconnect GitHub from OMEGA AI?",
      depots: "Repositories",
      chargement: "Loading…",
      erreur: "GitHub did not respond. Try again later.",
      lecturePublique: "Public read (no account connection)",
      sessionCreateur: "Sign in to your OMEGA creator account first, then click Connect GitHub.",
      redirection: "Redirecting to GitHub… enter your username and password on github.com only. OMEGA never sees or stores them."
    }
  };

  function sessionToken() {
    /* fame-pin.js range le jeton de session en sessionStorage seulement
       (store/readStored) ; fame-creator-direct.js le recopie en
       localStorage apres authentification appareil. Lire les deux,
       sessionStorage d'abord, sinon le bouton reste bloque alors que
       le compte createur est connecte (bug 13 dec. 2026). */
    var cles = ["fame-pin-login-token", "fame-login-session"];
    var magasins = [];
    try { magasins.push(sessionStorage); } catch (e) {}
    try { magasins.push(localStorage); } catch (e) {}
    for (var i = 0; i < magasins.length; i++) {
      for (var j = 0; j < cles.length; j++) {
        try {
          var v = magasins[i].getItem(cles[j]);
          if (v) return v;
        } catch (e) { /* magasin indisponible : essayer le suivant */ }
      }
    }
    return "";
  }

  function createClient(options) {
    options = options || {};
    var fetchImpl = options.fetchImpl || (typeof fetch !== "undefined" ? fetch : null);
    var server = options.server || SERVER;
    var getToken = options.getToken || sessionToken;

    function headers() {
      var h = { "content-type": "application/json" };
      var t = getToken();
      if (t) h["x-login-session"] = t;
      return h;
    }

    function getJson(url, opts) {
      return fetchImpl(url, opts || {}).then(function (r) {
        if (!r.ok) { var e = new Error("HTTP " + r.status); e.status = r.status; throw e; }
        return r.json();
      });
    }

    /* Normalise les formes de réponse serveur connues :
       {connected:bool,...} ou {github:{connected:bool,mode:...}} */
    function normaliserStatut(data) {
      var g = (data && data.github) || data || {};
      var o = (data && data.oauth) || {};
      var connected = o.connected === true || g.connected === true;
      return {
        connected: connected,
        configured: o.configured === true,
        mode: connected ? "connected" : (o.configured === false ? "not_configured" : (g.mode || "not_connected")),
        login: o.login || g.login || g.account || null,
        orgs: g.owners || g.orgs || ORGS.slice()
      };
    }

    function status() {
      return getJson(server + "/api/omega/github/status", { headers: headers() })
        .then(normaliserStatut);
    }

    function connectUrl() { return server + "/api/omega/github/connect"; }

    /* OAuth direct : session créateur -> authorize_url -> github.com.
       L'identifiant et le mot de passe GitHub sont entrés sur github.com
       seulement ; aucun champ mot de passe ici, rien n'est stocké. */
    function connect() {
      if (!getToken()) { var e0 = new Error("creator_session_required"); e0.code = "creator_session_required"; return Promise.reject(e0); }
      return getJson(connectUrl(), { headers: headers() }).then(function (data) {
        var url = data && data.authorize_url;
        var u;
        try { u = new URL(url); } catch (e) { throw new Error("authorize_url invalide"); }
        if (u.protocol !== "https:" || u.hostname !== "github.com" ||
            u.pathname !== "/login/oauth/authorize") throw new Error("authorize_url refusée");
        return url;
      });
    }

    function disconnect() {
      return getJson(server + "/api/omega/github/disconnect", {
        method: "POST", headers: headers(), body: "{}"
      });
    }

    function orgAutorisee(owner) { return ORGS.indexOf(owner) !== -1; }

    /* Lecture : serveur d'abord, repli public sans jeton si le serveur
       ne répond pas encore (404/501) ou n'est pas configuré. */
    function lectureServeurOuPublic(cheminServeur, urlPublique) {
      return getJson(server + cheminServeur, { headers: headers() })
        .catch(function (e) {
          if (e && (e.status === 404 || e.status === 501)) return getJson(urlPublique);
          throw e;
        });
    }

    function listRepos(owner) {
      if (!orgAutorisee(owner)) return Promise.reject(new Error("organisation non autorisée"));
      return lectureServeurOuPublic(
        "/api/omega/github/repos?owner=" + encodeURIComponent(owner),
        "https://api.github.com/orgs/" + owner + "/repos?per_page=100&sort=pushed"
      );
    }

    function listIssues(owner, repo) {
      if (!orgAutorisee(owner)) return Promise.reject(new Error("organisation non autorisée"));
      return lectureServeurOuPublic(
        "/api/omega/github/issues?owner=" + encodeURIComponent(owner) + "&repo=" + encodeURIComponent(repo),
        "https://api.github.com/repos/" + owner + "/" + repo + "/issues?state=open&per_page=30"
      );
    }

    function listCommits(owner, repo) {
      if (!orgAutorisee(owner)) return Promise.reject(new Error("organisation non autorisée"));
      return lectureServeurOuPublic(
        "/api/omega/github/commits?owner=" + encodeURIComponent(owner) + "&repo=" + encodeURIComponent(repo),
        "https://api.github.com/repos/" + owner + "/" + repo + "/commits?per_page=30"
      );
    }

    return {
      status: status,
      connectUrl: connectUrl,
      connect: connect,
      hasSession: function () { return !!getToken(); },
      disconnect: disconnect,
      listRepos: listRepos,
      listIssues: listIssues,
      listCommits: listCommits,
      normaliserStatut: normaliserStatut,
      ORGS: ORGS.slice(),
      SERVER: server
    };
  }

  function mountPanel(el, options) {
    if (!el || typeof document === "undefined") return;
    options = options || {};
    var lang = options.lang ||
      ((document.documentElement.lang || "fr").slice(0, 2) === "en" ? "en" : "fr");
    var t = TEXTES[lang] || TEXTES.fr;
    var client = options.client || createClient(options);

    el.innerHTML = "";
    var titre = document.createElement("h3");
    titre.textContent = t.titre;
    var etat = document.createElement("p");
    etat.className = "omega-github-etat";
    etat.setAttribute("aria-live", "polite");
    etat.textContent = t.chargement;
    var actions = document.createElement("div");
    var liste = document.createElement("ul");
    liste.className = "omega-github-depots";
    el.appendChild(titre);
    el.appendChild(etat);
    el.appendChild(actions);
    el.appendChild(liste);

    function boutonConnecter() {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "btn small";
      b.textContent = t.connecter;
      b.addEventListener("click", function () {
        if (!client.hasSession()) { etat.textContent = t.sessionCreateur; return; }
        b.disabled = true;
        etat.textContent = t.redirection;
        client.connect().then(function (url) {
          (options.navigate || function (u) { window.location.assign(u); })(url);
        }).catch(function (e) {
          b.disabled = false;
          etat.textContent = (e && e.status === 503) ? t.nonConfigure :
            (e && e.code === "creator_session_required") ? t.sessionCreateur : t.erreur;
        });
      });
      return b;
    }

    function boutonDeconnecter() {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "btn small";
      b.textContent = t.deconnecter;
      b.addEventListener("click", function () {
        if (typeof confirm === "function" && !confirm(t.confirmerDeconnexion)) return;
        client.disconnect().then(rafraichir, rafraichir);
      });
      return b;
    }

    function afficherDepots() {
      liste.innerHTML = "";
      client.listRepos(ORGS[0]).then(function (repos) {
        (Array.isArray(repos) ? repos : []).slice(0, 16).forEach(function (r) {
          var li = document.createElement("li");
          var a = document.createElement("a");
          a.href = r.html_url || ("https://github.com/" + (r.full_name || ""));
          a.target = "_blank";
          a.rel = "noopener";
          a.textContent = r.full_name || r.name || "";
          li.appendChild(a);
          liste.appendChild(li);
        });
      }).catch(function () { /* section laissée vide si info manquante */ });
    }

    function rafraichir() {
      actions.innerHTML = "";
      client.status().then(function (s) {
        if (s.connected) {
          etat.textContent = t.connecte + (s.login ? " (" + s.login + ")" : "");
          actions.appendChild(boutonDeconnecter());
        } else if (s.mode === "not_configured") {
          etat.textContent = t.nonConfigure;
          actions.appendChild(boutonConnecter());
        } else {
          etat.textContent = t.nonConnecte;
          actions.appendChild(boutonConnecter());
        }
        afficherDepots();
      }).catch(function () {
        etat.textContent = t.nonConnecte + " — " + t.lecturePublique;
        actions.appendChild(boutonConnecter());
        afficherDepots();
      });
    }

    rafraichir();
    return { refresh: rafraichir, client: client };
  }

  return { createClient: createClient, mountPanel: mountPanel, TEXTES: TEXTES, ORGS: ORGS.slice(), SERVER: SERVER };
});
