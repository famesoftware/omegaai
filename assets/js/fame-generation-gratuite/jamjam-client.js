/* Jam Jam — client REST pour OMEGA AI (mastering gratuit).
   Sources vérifiées le 8 déc. 2026 : https://jam-jam.org/mastering/
   et https://jam-jam.org/developers/ (pages relues en direct, OpenAPI
   https://jam-jam.org/api/v1/openapi.json).
   - Base : https://jam-jam.org/api/v1 — Auth : Bearer <clé jj_live_*>
     (Settings > API keys, 5 clés max par compte, révocables, montrée
     une seule fois). Jamais de clé en dur ici : clé en secret du Worker.
   - GET  /mastering/capabilities — limites, cibles de volume, presets
     (public, sans clé).
   - GET  /mastering/presets — presets (scope mastering:read).
   - POST /mastering/presets — créer un preset (mastering:write).
   - POST /mastering/jobs — téléverser l'audio, lancer le mastering
     (scope mastering:write, quota : mastering).
   - GET  /mastering/jobs/{id} — statut du job (mastering:read).
   - GET  /mastering/jobs/{id}/result — télécharger le WAV masterisé.
   - GET  /me/usage — solde des quotas ; erreurs application/problem+json
     (RFC 9457) avec code stable : quota-exhausted, rate-limited...
   - MCP officiel : 42 outils préfixés jj_ (npx @jam-jam/convert-mcp,
     clé dans JAM_JAM_API_KEY) — jj_master_audio, jj_list_mastering_presets,
     jj_mastering_get_job. Pour les agents, pas pour le Worker.
   - Rétention : fichiers et résultats supprimés 24 h après la création
     du job ; passé ce délai, 410 Gone — le hub doit télécharger vite.

   MASTERING GRATUIT — limites exactes (pages vérifiées, 8 déc. 2026) :
   - Dans le navigateur : gratuit, sans inscription, 100 % local
     (48 kHz Float64), 15 modules, export WAV 16/24 bits avec dither.
   - Fichiers : WAV, FLAC, MP3 ou OGG, 10 minutes max, 200 Mo max (API).
   - Presets intégrés : Balanced, Warm, Bright, Punchy, Crushed.
   - Cibles de volume (LUFS, plafond vrai pic -1 dBTP) : Spotify/YouTube
     -14, Apple Music -16, Deezer -15, podcast -16, club -9.
   - Vérifié en direct le 8 déc. 2026 : GET /api/v1/health -> 200 ;
     GET /api/v1/mastering/capabilities depuis curl -> page de défi
     Cloudflare (protection anti-bot) : un appel direct peut être bloqué,
     le Worker doit donc vérifier l'accès en direct avant de promettre
     le mastering par API, et le repli navigateur reste toujours possible.
   - Ce que le gratuit NE fait PAS par API : séparation de stems
     (Premium requis, 403 api-premium-required) ; le hub bloque les stems
     avec `jamjam-stems-premium` au lieu de laisser échouer l'appel.
   - Jam Jam ne génère PAS de musique / chanson : la création reste MusicOrb.
   - Jam Jam ne fait PAS d'image ni de vidéo : l'image/vidéo reste Orshot.
*/
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.JamJamClient = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var BASE = "https://jam-jam.org/api/v1";

  var PRESETS = ["Balanced", "Warm", "Bright", "Punchy", "Crushed"];

  /* Cibles de volume publiées / observées (page Mastering, 8 déc. 2026). */
  var CIBLES_LUFS = {
    "spotify": { lufs: -14, plafondDbTP: -1, source: "publie par Spotify" },
    "youtube": { lufs: -14, plafondDbTP: -1, source: "publie par Spotify" },
    "apple-music": { lufs: -16, plafondDbTP: -1, source: "observe par des tiers" },
    "deezer": { lufs: -15, plafondDbTP: -1, source: "observe par des tiers" },
    "podcast": { lufs: -16, plafondDbTP: -1, source: "publie par Apple Podcasts" },
    "club": { lufs: -9, plafondDbTP: -1, source: "valeur propre a Jam Jam" }
  };

  var LIMITES = {
    dureeMaxSecondes: 600,        // 10 minutes
    tailleMaxOctets: 200 * 1024 * 1024, // 200 Mo (API)
    formatsEntree: ["wav", "flac", "mp3", "ogg"],
    formatsSortie: ["wav-pcm16", "wav-pcm24", "wav-f32"],
    retentionHeures: 24           // résultat supprimé après 24 h (410 Gone)
  };

  function validerFichier(nom, tailleOctets, dureeSecondes) {
    var ext = String(nom || "").split(".").pop().toLowerCase();
    if (LIMITES.formatsEntree.indexOf(ext) === -1)
      return { ok: false, code: "format-audio-inconnu", message: "Format accepté par Jam Jam : WAV, FLAC, MP3 ou OGG." };
    if (tailleOctets > LIMITES.tailleMaxOctets)
      return { ok: false, code: "fichier-trop-gros", message: "Mastering Jam Jam limité à 200 Mo." };
    if (dureeSecondes && dureeSecondes > LIMITES.dureeMaxSecondes)
      return { ok: false, code: "audio-trop-long", message: "Mastering Jam Jam limité à 10 minutes." };
    return { ok: true, ext: ext };
  }

  function validerPreset(preset) {
    if (!preset) return { ok: true, preset: "Balanced" }; // défaut documenté
    if (PRESETS.indexOf(preset) === -1)
      return { ok: false, code: "preset-inconnu", message: "Presets Jam Jam : " + PRESETS.join(", ") + "." };
    return { ok: true, preset: preset };
  }

  function validerCible(cible) {
    if (!cible) return { ok: true, cible: "spotify" };
    var c = String(cible).toLowerCase();
    if (!CIBLES_LUFS[c])
      return { ok: false, code: "cible-inconnue", message: "Cibles Jam Jam : spotify, youtube, apple-music, deezer, podcast, club." };
    return { ok: true, cible: c, lufs: CIBLES_LUFS[c].lufs };
  }

  /* Corps de requête pour POST /mastering/jobs (multipart : fichier + preset
     ou réglages). Le fichier lui-même n'est jamais dans ce module : il est
     téléversé par le Worker, qui seul possède la clé. */
  function corpsMastering(preset, cible, formatSortie) {
    var p = validerPreset(preset);
    if (!p.ok) return p;
    var c = validerCible(cible);
    if (!c.ok) return c;
    var fmt = formatSortie || "wav-pcm24";
    if (LIMITES.formatsSortie.indexOf(fmt) === -1)
      return { ok: false, code: "format-sortie-inconnu", message: "Sortie Jam Jam : wav-pcm16, wav-pcm24 ou wav-f32." };
    return { ok: true, corps: { preset: p.preset, cible: c.cible, lufs: c.lufs, formatSortie: fmt } };
  }

  /* Lecture d'une réponse de job (GET /mastering/jobs/{id}).
     Phases documentées (jobs Jam Jam) : queued / processing / done /
     failed / cancelled. */
  function lireStatut(reponse) {
    if (!reponse || typeof reponse !== "object") return { ok: false, code: "reponse-invalide" };
    var phase = reponse.phase || reponse.status || reponse.state || "unknown";
    return { ok: true, phase: phase, termine: phase === "done", echoue: phase === "failed" || phase === "cancelled", progression: reponse.percent || reponse.progress || null, id: reponse.id || null, probleme: reponse.problem || null };
  }

  /* Lecture d'une erreur application/problem+json (RFC 9457). */
  function lireErreur(reponse) {
    if (!reponse || typeof reponse !== "object") return { code: "erreur-inconnue" };
    return { code: reponse.code || reponse.type || "erreur-inconnue", message: reponse.title || reponse.detail || null, quotaEpuise: reponse.code === "quota-exhausted", premiumRequis: reponse.code === "api-premium-required" || reponse.code === "premium-required" };
  }

  /* Stems : Premium requis — bloqué avant tout appel, jamais simulé. */
  function stemsDisponibles() {
    return { ok: false, code: "jamjam-stems-premium", message: "Séparation de stems Jam Jam : compte Premium requis (403 api-premium-required). Repli : mixer les stems déjà séparées, ou mastering simple." };
  }

  return {
    BASE: BASE, PRESETS: PRESETS, CIBLES_LUFS: CIBLES_LUFS, LIMITES: LIMITES,
    validerFichier: validerFichier, validerPreset: validerPreset,
    validerCible: validerCible, corpsMastering: corpsMastering,
    lireStatut: lireStatut, lireErreur: lireErreur,
    stemsDisponibles: stemsDisponibles
  };
});
