/* fame-creator-direct.js — v1.3.87 STAGING (Createur 8 applications, ordre Steve 2026-12-12)
   Meme asset sur Relay, MarketPulse, Business Ultimum, OMEGA AI, Zeta,
   WB1, XchanGe et portail Fame Software (Protocol Bunker v4). Meme
   origine thefamecorporation.github.io : cle A07, marqueurs et session
   compte unique partages entre les 8. Activation une fois sur OMEGA AI,
   ensuite entree directe partout, aucun geste. Ailleurs : connexion
   normale password + double PIN.
   Acces direct appareil createur : Protocol Bunker v4 = 17e element
   de l'ecosysteme (16 sites + Bunker v4). Master creator supreme,
   gratuit, appareil reconnu, sans password / double PIN / identifiant
   apres l'enrolement unique du cellulaire de Steve.

   Aucun code stocke cote client, aucun secret : seul un marqueur
   local "appareil createur enrole ici" (pas une preuve) declenche la
   tentative ; la preuve est l'assertion WebAuthn signee par
   l'appareil, verifiee par le serveur. Sans marqueur ou en cas
   d'echec : rien ne change, la boite de connexion V5 normale reste. */
(function () {
  'use strict';
  var API = 'https://fame-server.thastevefame.workers.dev';
  var MARK = 'fame-creator-device-enrolled';
  var FP_MARK = 'fame-creator-fingerprint-enrolled'; // empreinte WebAuthn seulement, distinct de la cle d'acces direct
  var SESSION_KEY = 'fame-pin-login-token'; // cle reelle fame-pin/gate
  var LEGACY_SESSION_KEY = 'fame-login-session';
  function readSession() {
    try { return localStorage.getItem(SESSION_KEY) || localStorage.getItem(LEGACY_SESSION_KEY); } catch (e) { return null; }
  }
  var APPS8 = ['relay', 'marketpulse', 'business-ultimum', 'omega-ai', 'bunkers-os-zeta', 'wb1', 'xchange', 'famesoftware'];
  function writeSession(token, data) {
    try {
      localStorage.setItem(SESSION_KEY, token);
      localStorage.setItem(LEGACY_SESSION_KEY, token);
      localStorage.setItem(MARK, '1');
      /* Porte fame-pin des 8 applis : expiration + courriel obligatoires,
         sinon isLoggedIn() deconnecte une session maitre valide. */
      var exp = data && data.expires_at ? new Date(data.expires_at).getTime() : Date.now() + 30 * 24 * 3600 * 1000;
      localStorage.setItem('fame-pin-login-expires', String(exp));
      if (data && data.email) localStorage.setItem('fame-pin-login-email', data.email);
    } catch (e) {}
  }
  function sessionAlive() {
    var token = readSession();
    if (!token) return false;
    try {
      var exp = Number(localStorage.getItem('fame-pin-login-expires') || 0);
      if (exp && Date.now() >= exp) {
        localStorage.removeItem(SESSION_KEY);
        localStorage.removeItem(LEGACY_SESSION_KEY);
        return false;
      }
    } catch (e) {}
    return true;
  }

  function b64urlToBuf(s) {
    s = s.replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    var bin = atob(s), buf = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    return buf.buffer;
  }
  function bufToB64url(buf) {
    var bytes = new Uint8Array(buf), bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function post(path, body, headers) {
    return fetch(API + path, {
      method: 'POST',
      headers: Object.assign({ 'content-type': 'application/json' }, headers || {}),
      body: JSON.stringify(body || {}),
    }).then(function (r) { return r.json().then(function (d) { return { status: r.status, data: d }; }); });
  }
  function appSlug() {
    var p = location.pathname.replace(/^\/+|\/+$/g, '').split('/')[0];
    return p || 'web';
  }

  /* Cle d'appareil signee en arriere-plan (ordre Steve 2026-12-12) :
     aucun password, aucun PIN, aucune empreinte, aucun geste.
     Paire ECDSA P-256 non extractible dans IndexedDB ; seule la cle
     publique part au serveur a l'enrolement (session createur). */
  var KEY_MARK = 'fame-creator-device-key';
  function idb() {
    return new Promise(function (resolve, reject) {
      var rq = indexedDB.open('fame-creator-device', 1);
      rq.onupgradeneeded = function () { rq.result.createObjectStore('keys'); };
      rq.onsuccess = function () { resolve(rq.result); };
      rq.onerror = function () { reject(rq.error); };
    });
  }
  function idbGet() {
    return idb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var rq = db.transaction('keys').objectStore('keys').get('creator');
        rq.onsuccess = function () { resolve(rq.result || null); };
        rq.onerror = function () { reject(rq.error); };
      });
    });
  }
  function idbPut(value) {
    return idb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var rq = db.transaction('keys', 'readwrite').objectStore('keys').put(value, 'creator');
        rq.onsuccess = function () { resolve(); };
        rq.onerror = function () { reject(rq.error); };
      });
    });
  }
  function idbDelete() {
    return idb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var rq = db.transaction('keys', 'readwrite').objectStore('keys').delete('creator');
        rq.onsuccess = function () { resolve(); };
        rq.onerror = function () { reject(rq.error); };
      });
    });
  }

  /* Enrolement unique : a appeler depuis une session createur deja
     connectee (premiere fois seulement, sur le cellulaire de Steve). */
  window.FameCreatorDirect = {
    apps: APPS8,
    enroll: function (loginToken) {
      if (!window.PublicKeyCredential) return Promise.reject(new Error('WebAuthn non disponible sur cet appareil.'));
      return post('/api/creator/device/register/begin', {}, { 'x-login-session': loginToken }).then(function (r) {
        if (r.status !== 200) throw new Error(r.data.message || 'Enrolement refuse.');
        var o = r.data;
        return navigator.credentials.create({ publicKey: {
          challenge: b64urlToBuf(o.challenge),
          rp: o.rp,
          user: { id: b64urlToBuf(o.user.id), name: o.user.name, displayName: o.user.displayName },
          pubKeyCredParams: o.pubKeyCredParams,
          authenticatorSelection: o.authenticatorSelection,
          timeout: o.timeout,
          attestation: o.attestation,
          excludeCredentials: (o.excludeCredentials || []).map(function (c) {
            return { type: c.type, id: b64urlToBuf(c.id), transports: c.transports };
          }),
        } });
      }).then(function (cred) {
        return post('/api/creator/device/register/finish', {
          label: 'Cellulaire createur',
          credential: {
            id: cred.id, rawId: bufToB64url(cred.rawId), type: cred.type,
            response: {
              attestationObject: bufToB64url(cred.response.attestationObject),
              clientDataJSON: bufToB64url(cred.response.clientDataJSON),
              transports: cred.response.getTransports ? cred.response.getTransports() : ['internal'],
            },
          },
        }, { 'x-login-session': loginToken });
      }).then(function (r) {
        if (r.status !== 201) throw new Error(r.data.message || 'Enrolement refuse.');
        try { localStorage.setItem(MARK, '1'); localStorage.setItem(FP_MARK, '1'); } catch (e) {}
        return r.data;
      });
    },

    /* Enrolement unique de la cle d'appareil : session createur
       deja connectee requise (une seule fois). */
    enrollKey: function (loginToken) {
      if (!window.crypto || !crypto.subtle || !window.indexedDB) return Promise.reject(new Error('Cle d appareil non disponible sur ce navigateur.'));
      return idbGet().then(function (existing) {
        if (existing && existing.keyId) return existing;
        return crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']).then(function (pair) {
          return crypto.subtle.exportKey('jwk', pair.publicKey).then(function (jwk) {
            return post('/api/creator/device/key/register', {
              label: 'Cellulaire createur',
              public_key: { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y },
            }, { 'x-login-session': loginToken }).then(function (r) {
              if (r.status !== 200 && r.status !== 201) throw new Error(r.data.message || 'Enrolement refuse.');
              var record = { keyId: r.data.key_id, privateKey: pair.privateKey, publicKey: pair.publicKey };
              return idbPut(record).then(function () {
                try { localStorage.setItem(KEY_MARK, '1'); localStorage.setItem(MARK, '1'); } catch (e) {}
                return record;
              });
            });
          });
        });
      });
    },

    /* Acces direct arriere-plan : signature du challenge, aucun geste. */
    loginKey: function () {
      if (!window.indexedDB || !window.crypto || !crypto.subtle) return Promise.resolve(null);
      return idbGet().then(function (record) {
        if (!record || !record.privateKey || !record.keyId) return null;
        return post('/api/creator/device/key/login/begin', { app: appSlug() }).then(function (r) {
          if (r.status !== 200) return null; // non enrole/revoque : connexion normale
          var challenge = r.data.challenge;
          return crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, record.privateKey,
            new TextEncoder().encode(challenge)).then(function (sig) {
            return post('/api/creator/device/key/login/finish', {
              app: appSlug(), key_id: record.keyId, challenge: challenge,
              signature: bufToB64url(sig),
              device_id: (function () { try { return localStorage.getItem('fame-device-id') || ''; } catch (e) { return ''; } })(),
            });
          }).then(function (r2) {
            if (!r2 || r2.status !== 200 || !r2.data.token) return null;
            writeSession(r2.data.token, r2.data);
            document.dispatchEvent(new CustomEvent('fame-creator-direct', { detail: r2.data }));
            try {
              if (!sessionStorage.getItem('fame-creator-direct-reloaded')) {
                sessionStorage.setItem('fame-creator-direct-reloaded', '1');
                location.reload();
              }
            } catch (e) {}
            return r2.data;
          });
        });
      }).catch(function () { return null; });
    },

    /* Revocation par Steve : serveur + cle locale effacee. */
    revokeKey: function (loginToken) {
      return idbGet().then(function (record) {
        return fetch(API + '/api/creator/device/key', {
          method: 'DELETE',
          headers: { 'content-type': 'application/json', 'x-login-session': loginToken },
          body: JSON.stringify(record && record.keyId ? { key_id: record.keyId } : {}),
        }).then(function (r) {
          return r.json().then(function (d) {
            if (r.status !== 200) throw new Error(d.message || 'Revocation refusee.');
            return idbDelete().then(function () {
              try { localStorage.removeItem(KEY_MARK); } catch (e) {}
              return d;
            });
          });
        });
      });
    },

    /* Cle d'appareil presente ici ? (IndexedDB + marqueur local)
       Sert a cacher le bouton Activer une fois enclenche (Steve). */
    hasKey: function () {
      var marked = false;
      try { marked = localStorage.getItem(KEY_MARK) === '1'; } catch (e) {}
      if (!window.indexedDB) return Promise.resolve(marked);
      return idbGet().then(function (record) {
        return !!(record && record.keyId && record.privateKey);
      }).catch(function () { return marked; });
    },

    /* Empreinte deja enrolee sur cet appareil ? (marqueur local)
       Sert a cacher le bouton empreinte une fois enclenche (Steve). */
    hasFingerprint: function () {
      try { return localStorage.getItem(FP_MARK) === '1'; } catch (e) { return false; }
    },

    /* Etat honnete : enrole ici ? enrole cote serveur ? (aucun id expose) */
    status: function () {
      var local = false, fpLocal = false;
      try { local = localStorage.getItem(MARK) === '1'; fpLocal = localStorage.getItem(FP_MARK) === '1'; } catch (e) {}
      return window.FameCreatorDirect.hasKey().then(function (keyLocal) {
        return fetch(API + '/api/creator/device/status').then(function (r) {
          return r.json().then(function (d) { return { status: r.status, local_enrolled: local, fingerprint_local: fpLocal, key_local: keyLocal, server_enrolled: !!(d && d.enrolled), fingerprint_enrolled: !!(d && (d.fingerprint_enrolled || d.enrolled)), key_enrolled: !!(d && d.key_enrolled), element: d && d.element }; });
        }).catch(function () { return { status: 0, local_enrolled: local, fingerprint_local: fpLocal, key_local: keyLocal, server_enrolled: false, fingerprint_enrolled: false, key_enrolled: false, element: null }; });
      });
    },

    /* Deconnexion demandee par Steve : session effacee, enrolement
       conserve pour re-entree empreinte en un toucher. */
    logout: function () {
      try {
        localStorage.removeItem(SESSION_KEY);
        localStorage.removeItem(LEGACY_SESSION_KEY);
      } catch (e) {}
    },

    /* Connexion directe : empreinte de l'appareil seulement. Apres
       succes, rechargement unique pour que gate/PIN voient la session
       (garde sessionStorage anti-boucle). */
    login: function () {
      if (!window.PublicKeyCredential) return Promise.resolve(null);
      return post('/api/creator/device/login/begin', { app: appSlug() }).then(function (r) {
        if (r.status !== 200) return null; // non enrole : boite V5 normale
        var o = r.data;
        return navigator.credentials.get({ publicKey: {
          challenge: b64urlToBuf(o.challenge),
          rpId: o.rpId,
          timeout: o.timeout,
          userVerification: o.userVerification,
          allowCredentials: (o.allowCredentials || []).map(function (c) {
            return { type: c.type, id: b64urlToBuf(c.id), transports: c.transports };
          }),
        } }).then(function (cred) {
          return post('/api/creator/device/login/finish', {
            app: appSlug(),
            device_id: (function () { try { return localStorage.getItem('fame-device-id') || ''; } catch (e) { return ''; } })(),
            assertion: {
              id: cred.id, rawId: bufToB64url(cred.rawId), type: cred.type,
              response: {
                authenticatorData: bufToB64url(cred.response.authenticatorData),
                clientDataJSON: bufToB64url(cred.response.clientDataJSON),
                signature: bufToB64url(cred.response.signature),
              },
            },
          });
        }).then(function (r2) {
          if (!r2 || r2.status !== 200 || !r2.data.token) return null;
          writeSession(r2.data.token, r2.data);
          document.dispatchEvent(new CustomEvent('fame-creator-direct', { detail: r2.data }));
          try {
            if (!sessionStorage.getItem('fame-creator-direct-reloaded')) {
              sessionStorage.setItem('fame-creator-direct-reloaded', '1');
              location.reload();
            }
          } catch (e) {}
          return r2.data;
        });
      }).catch(function () { return null; });
    },
  };

  /* Au chargement : seulement si cet appareil a deja ete enrole ici
     et qu'aucune session n'est active. Sinon, rien ne change. */
  document.addEventListener('DOMContentLoaded', function () {
    var enrolled = false, session = null;
    try { enrolled = localStorage.getItem(KEY_MARK) === '1'; } catch (e) {}
    if (enrolled && !sessionAlive()) window.FameCreatorDirect.loginKey();
  });
})();
