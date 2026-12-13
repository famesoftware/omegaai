/**
 * open-notify.js — Connecteur Station spatiale ISS (Open Notify) pour OMEGA AI.
 * Gratuit, sans clé, sans compte. Données NASA, projet communautaire.
 * Limites vérifiées le 8 déc. 2026 : aucune limite publiée ; la position
 * n'est recalculée qu'une fois par seconde — interroger au plus toutes
 * les 5 secondes.
 * CONTRAINTE : le service ne répond qu'en HTTP (pas de HTTPS) — impossible
 * à appeler directement depuis une page HTTPS (contenu mixte bloqué).
 * Activation : passer par le backend (Kit1) ou un proxy same-origin.
 * Endpoints vérifiés :
 *   - http://api.open-notify.org/iss-now.json
 *   - http://api.open-notify.org/astros.json
 * Docs : http://open-notify.org/Open-Notify-API/
 */

'use strict';

const {
  ErreurConnecteur,
  appelerJson,
} = require('./_http.js');

const ID = 'open-notify';
const BASE = 'http://api.open-notify.org';

function creerClientOpenNotify(options) {
  const fetchImpl = (options && options.fetchImpl) || globalThis.fetch;

  /** Position actuelle de l'ISS (latitude, longitude, horodatage). */
  async function positionIss() {
    const d = await appelerJson(fetchImpl, `${BASE}/iss-now.json`, ID);
    if (!d || d.message !== 'success' || !d.iss_position) {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La position de l’ISS est indisponible.', ID);
    }
    return {
      latitude: Number(d.iss_position.latitude),
      longitude: Number(d.iss_position.longitude),
      horodatage: d.timestamp ? new Date(d.timestamp * 1000).toISOString() : null,
    };
  }

  /** Personnes actuellement dans l'espace (ISS + Tiangong). */
  async function personnesDansEspace() {
    const d = await appelerJson(fetchImpl, `${BASE}/astros.json`, ID);
    if (!d || d.message !== 'success' || !Array.isArray(d.people)) {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La liste des personnes dans l’espace est indisponible.', ID);
    }
    return {
      nombre: d.number ?? d.people.length,
      personnes: d.people.map((p) => ({ nom: p.name, vaisseau: p.craft })),
    };
  }

  return { id: ID, positionIss, personnesDansEspace };
}

module.exports = { creerClientOpenNotify };
