/**
 * worldtimeapi.js — Connecteur heure mondiale WorldTimeAPI pour OMEGA AI.
 * Gratuit, sans clé, sans compte.
 * Limite vérifiée le 8 déc. 2026 : 1 requête / seconde.
 * Endpoints vérifiés :
 *   - https://worldtimeapi.org/api/timezone/{Zone}/{Ville} (ex. America/Toronto)
 *   - https://worldtimeapi.org/api/timezone (liste des zones IANA)
 *   - https://worldtimeapi.org/api/ip (heure selon l'IP appelante)
 * Docs : http://worldtimeapi.org/
 */

'use strict';

const {
  ErreurConnecteur,
  exiger,
  appelerJson,
} = require('./_http.js');

const ID = 'worldtimeapi';
const BASE = 'https://worldtimeapi.org/api';

function normaliserHeure(d) {
  return {
    fuseau: d.timezone || null,
    dateHeure: d.datetime || null,
    heureUtc: d.utc_datetime || null,
    decalageUtc: d.utc_offset || null,
    abreviation: d.abbreviation || null,
    heureEte: d.dst === true,
    jourSemaine: d.day_of_week ?? null,
    jourAnnee: d.day_of_year ?? null,
    semaine: d.week_number ?? null,
    unix: d.unixtime ?? null,
  };
}

function creerClientWorldTimeApi(options) {
  const fetchImpl = (options && options.fetchImpl) || globalThis.fetch;

  /** Heure actuelle d'un fuseau IANA (ex. « America/Toronto », « Europe/Paris »). */
  async function heure(fuseau) {
    exiger(fuseau, 'fuseau', ID);
    const propre = String(fuseau).trim();
    if (!/^[A-Za-z_]+\/[A-Za-z_+\-]+$/.test(propre)) {
      throw new ErreurConnecteur('PARAMETRE_INVALIDE', `Fuseau invalide : « ${fuseau} ». Attendu : un nom IANA comme « America/Toronto » ou « Europe/Paris ».`, ID);
    }
    let donnees;
    try {
      donnees = await appelerJson(fetchImpl, `${BASE}/timezone/${propre}`, ID);
    } catch (err) {
      if (err && err.code === 'HTTP_404') {
        throw new ErreurConnecteur('INTROUVABLE', `Fuseau inconnu : « ${propre} ». Utilisez listeFuseaux() pour les noms valides.`, ID);
      }
      throw err;
    }
    if (!donnees || !donnees.datetime) {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La réponse WorldTimeAPI est incompréhensible.', ID);
    }
    return normaliserHeure(donnees);
  }

  /** Heure selon l'adresse IP appelante. */
  async function heureIp() {
    const donnees = await appelerJson(fetchImpl, `${BASE}/ip`, ID);
    if (!donnees || !donnees.datetime) {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La réponse WorldTimeAPI est incompréhensible.', ID);
    }
    return normaliserHeure(donnees);
  }

  /** Liste de tous les fuseaux IANA connus. */
  async function listeFuseaux() {
    const donnees = await appelerJson(fetchImpl, `${BASE}/timezone`, ID);
    if (!Array.isArray(donnees)) {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La réponse WorldTimeAPI est incompréhensible.', ID);
    }
    return donnees;
  }

  return { id: ID, heure, heureIp, listeFuseaux };
}

module.exports = { creerClientWorldTimeApi };
