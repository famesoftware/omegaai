'use strict';
/**
 * nostr.js — Nostr (protocole ouvert, gratuit, sans compte, sans clé API).
 * Vérifié le 8 déc. 2026 — NIP-01 (nostr-protocol/nips) :
 *   PAS D'API HTTP : Nostr parle WebSocket (wss://) aux relais publics.
 *   Pas de compte, pas d'inscription : l'identité est une paire de clés
 *   (npub = publique, nsec = privée, à ne JAMAIS partager).
 *   Lecture : relais publics gratuits (ex. wss://relay.damus.io,
 *   wss://nos.lol, wss://relay.primal.net) — REQ + filtres, réponse EOSE.
 *   Publication : événement signé (kind 1 = note texte) — signature
 *   Schnorr secp256k1, hors de portée d'un simple fetch : ce module ne
 *   signe RIEN et n'envoie RIEN ; il construit et valide seulement les
 *   messages REQ / filtres, pour un client WebSocket à brancher côté
 *   serveur (Kit1). Relais : politiques anti-spam propres à chacun
 *   (preuve de travail, paiement Lightning ou liste d'accès pour écrire).
 * Site spécialiste (autogestion v2.2) : relay — communication unifiée.
 */
const { erreur, exigerChaine, exigerEntier } = require('./_commun');

const RE_RELAIS = /^wss:\/\/[A-Za-z0-9.-]+(:[0-9]{1,5})?(\/[A-Za-z0-9._~/-]*)?$/;
const RE_PUBKEY_HEX = /^[0-9a-f]{64}$/i;

const RELAIS_PUBLICS_GRATUITS = [
  'wss://relay.damus.io',
  'wss://nos.lol',
  'wss://relay.primal.net',
];

function validerRelais(url) {
  const u = exigerChaine(url, 'URL du relais Nostr');
  if (!RE_RELAIS.test(u)) {
    throw erreur(`Relais Nostr invalide : « ${u} » (wss:// requis, ex. wss://relay.damus.io).`);
  }
  return u;
}

function createNostrClient(options) {
  const opts = options || {};
  const relais = (Array.isArray(opts.relais) && opts.relais.length > 0 ? opts.relais : RELAIS_PUBLICS_GRATUITS).map(validerRelais);

  return {
    id: 'nostr',
    relais: [...relais],
    relaisPublicsGratuits() {
      return [...RELAIS_PUBLICS_GRATUITS];
    },
    /**
     * Construit un message REQ Nostr (NIP-01) : ["REQ", "<id>", {filtres}].
     * Pur, sans réseau : à envoyer sur le WebSocket du relais.
     */
    buildReq(subscriptionId, filtres) {
      const id = exigerChaine(subscriptionId, 'id d\'abonnement Nostr');
      const f = filtres && typeof filtres === 'object' ? filtres : {};
      if (f.kinds !== undefined) {
        if (!Array.isArray(f.kinds) || f.kinds.some((k) => !Number.isInteger(k) || k < 0)) {
          throw erreur('Filtre Nostr kinds : tableau d\'entiers >= 0 (ex. [1] pour les notes texte).');
        }
      }
      if (f.limit !== undefined) f.limit = exigerEntier(f.limit, 'filtre limit', 1, 500);
      if (f.authors !== undefined) {
        if (!Array.isArray(f.authors) || f.authors.some((a) => !RE_PUBKEY_HEX.test(String(a)))) {
          throw erreur('Filtre Nostr authors : tableau de clés publiques hexadécimales (64 caractères).');
        }
      }
      return JSON.stringify(['REQ', id, f]);
    },
    /** Valide la forme d'un événement Nostr reçu (NIP-01). */
    validerEvenement(evenement) {
      if (!evenement || typeof evenement !== 'object') throw erreur('Événement Nostr invalide : objet attendu.');
      for (const champ of ['id', 'pubkey', 'created_at', 'kind', 'tags', 'content', 'sig']) {
        if (evenement[champ] === undefined) throw erreur(`Événement Nostr invalide : champ « ${champ} » manquant.`);
      }
      if (!RE_PUBKEY_HEX.test(String(evenement.pubkey))) throw erreur('Événement Nostr invalide : pubkey hexadécimale (64 caractères) attendue.');
      if (!Number.isInteger(evenement.kind) || evenement.kind < 0) throw erreur('Événement Nostr invalide : kind entier >= 0 attendu.');
      return true;
    },
    /**
     * Publication : volontairement NON implémentée ici (signature requise).
     */
    async publier() {
      throw erreur('Publication Nostr non implémentée dans ce module : elle exige une signature Schnorr avec la clé privée (nsec, à ne jamais partager ni mettre en code). À brancher côté serveur (Kit1) avec une bibliothèque Nostr, jamais dans le navigateur avec la clé privée.');
    },
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { createNostrClient, RELAIS_PUBLICS_GRATUITS };
}
