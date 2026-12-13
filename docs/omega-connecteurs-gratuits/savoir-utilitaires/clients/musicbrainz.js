/**
 * musicbrainz.js — Connecteur métadonnées musicales MusicBrainz pour OMEGA AI.
 * Gratuit, sans clé, sans compte (lecture). Base ouverte de la musique,
 * identifiants MBID utilisés par toute l'industrie. Non commercial gratuit ;
 * usage commercial = contacter MusicBrainz.
 * RÈGLES STRICTES vérifiées le 8 déc. 2026 :
 *   - maximum 1 requête / seconde (dépassement = blocage IP) ;
 *   - User-Agent descriptif OBLIGATOIRE (sans lui : HTTP 403).
 *   Le navigateur ne peut pas définir User-Agent : passer par le backend
 *   (Kit1). Ce client applique 1 req/s par construction (file d'attente).
 *   L'écriture de données exige OAuth (non couverte ici — lecture seule).
 * Endpoints vérifiés (Web Service v2, fmt=json) :
 *   - https://musicbrainz.org/ws/2/artist?query=..&limit=..&fmt=json
 *   - https://musicbrainz.org/ws/2/recording?query=..&limit=..&fmt=json
 *   - https://musicbrainz.org/ws/2/release?query=..&limit=..&fmt=json
 *   - https://musicbrainz.org/ws/2/recording/{mbid}?inc=isrcs&fmt=json
 * Docs : https://musicbrainz.org/doc/MusicBrainz_API
 */

'use strict';

const {
  ErreurConnecteur,
  exiger,
  exigerEntier,
  construireUrl,
  appelerJson,
  USER_AGENT_OMEGA,
} = require('./_http.js');

const ID = 'musicbrainz';
const BASE = 'https://musicbrainz.org/ws/2';
/** 1 100 ms : marge au-dessus du maximum de 1 req/s. */
const INTERVALLE_DEFAUT_MS = 1100;

const ENTITES = ['artist', 'recording', 'release', 'release-group', 'work', 'label'];

function creerClientMusicBrainz(options) {
  const o = options || {};
  const fetchImpl = o.fetchImpl || globalThis.fetch;
  const intervalleMs = o.intervalleMs === undefined ? INTERVALLE_DEFAUT_MS : o.intervalleMs;
  let derniereRequete = 0;
  let file = Promise.resolve();

  function attendreSonTour() {
    const tour = file.then(async () => {
      const attente = intervalleMs - (Date.now() - derniereRequete);
      if (attente > 0) await new Promise((res) => setTimeout(res, attente));
      derniereRequete = Date.now();
    });
    file = tour.catch(() => {});
    return tour;
  }

  async function appeler(url) {
    await attendreSonTour();
    return appelerJson(fetchImpl, url, ID, {
      headers: { 'User-Agent': USER_AGENT_OMEGA, Accept: 'application/json' },
    });
  }

  /** Recherche générique (entité : artist, recording, release, release-group, work, label). */
  async function rechercher(entite, requete, opts) {
    exiger(entite, 'entite', ID);
    const e = String(entite).trim().toLowerCase();
    if (!ENTITES.includes(e)) {
      throw new ErreurConnecteur('PARAMETRE_INVALIDE', `Entité invalide : « ${entite} ». Attendu : ${ENTITES.join(', ')}.`, ID);
    }
    exiger(requete, 'requete', ID);
    const limite = (opts && opts.limite) === undefined ? 10 : exigerEntier(opts.limite, 1, 100, 'limite', ID);
    const url = construireUrl(`${BASE}/${e}`, { query: String(requete).trim(), limit: limite, fmt: 'json' });
    const d = await appeler(url);
    const cle = { artist: 'artists', recording: 'recordings', release: 'releases', 'release-group': 'release-groups', work: 'works', label: 'labels' }[e];
    if (!d || !Array.isArray(d[cle])) {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La réponse MusicBrainz est incompréhensible.', ID);
    }
    return { total: d.count ?? d[cle].length, resultats: d[cle] };
  }

  /** Recherche d'artistes par nom. */
  async function artistes(nom, opts) {
    const r = await rechercher('artist', nom, opts);
    return {
      total: r.total,
      artistes: r.resultats.map((a) => ({
        mbid: a.id,
        nom: a.name,
        type: a.type || null,
        pays: a.country || null,
        score: a.score ?? null,
        debut: (a['life-span'] && a['life-span'].begin) || null,
        fin: (a['life-span'] && a['life-span'].end) || null,
      })),
    };
  }

  /** Recherche d'enregistrements (titres) — ex. « Yellow AND artist:Coldplay ». */
  async function enregistrements(requete, opts) {
    const r = await rechercher('recording', requete, opts);
    return {
      total: r.total,
      enregistrements: r.resultats.map((t) => ({
        mbid: t.id,
        titre: t.title,
        artiste: (t['artist-credit'] || []).map((c) => c.name).join(', ') || null,
        dureeMs: t.length ?? null,
        score: t.score ?? null,
        sorties: (t.releases || []).slice(0, 3).map((s) => s.title),
      })),
    };
  }

  /** Un enregistrement par son MBID (avec ISRC). */
  async function enregistrementParMbid(mbid) {
    exiger(mbid, 'mbid', ID);
    const propre = String(mbid).trim();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(propre)) {
      throw new ErreurConnecteur('PARAMETRE_INVALIDE', `MBID invalide : « ${mbid} ». Attendu : un UUID (ex. ab197732-20e5-4e4b-8f20-02d5b589defb).`, ID);
    }
    const d = await appeler(`${BASE}/recording/${propre}?inc=isrcs&fmt=json`);
    if (!d || !d.id) {
      throw new ErreurConnecteur('INTROUVABLE', `Aucun enregistrement MusicBrainz pour le MBID « ${propre} ».`, ID);
    }
    return {
      mbid: d.id,
      titre: d.title,
      artiste: (d['artist-credit'] || []).map((c) => c.name).join(', ') || null,
      dureeMs: d.length ?? null,
      isrc: (d.isrcs || []),
    };
  }

  return { id: ID, rechercher, artistes, enregistrements, enregistrementParMbid, INTERVALLE_DEFAUT_MS };
}

module.exports = { creerClientMusicBrainz, INTERVALLE_DEFAUT_MS };
