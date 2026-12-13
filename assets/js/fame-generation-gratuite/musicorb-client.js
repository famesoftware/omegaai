/* MusicOrb — client REST pour OMEGA AI (plan gratuit).
   Sources vérifiées le 8 déc. 2026 : https://www.musicorb.ai/developers
   (page relue en direct) et https://mozartai.com/learn/free-ai-song-makers.
   - Base : https://www.musicorb.ai/api/v1 — Auth : Bearer <clé API>
     (Developer Dashboard). Jamais de clé en dur ici : la clé vient des
     options, de process.env.MUSICORB_API_KEY, ou des secrets du Worker.
   - POST /api/v1/songs/generate — chanson complète depuis un prompt
   - POST /api/v1/songs/concept — titre, genre, humeur, BPM
   - GET  /api/v1/songs/{id} — statut, URL audio, métadonnées
   - POST /api/v1/videos/generate — clip musical (cinématographique ou
     bande dessinée, images de référence acceptées)
   - GET  /api/v1/videos/{id} — statut et URL de la vidéo
   - POST /api/v1/lyrics/sync — paroles synchronisées (horodatages)
   - GET  /api/v1/usage — usage courant et limites du plan
   - Webhooks signés HMAC-SHA256 : song.completed, video.completed.
   - Génération asynchrone : créer, puis interroger (poll) jusqu'à done.

   PLAN GRATUIT — limites exactes (page Developers, 8 déc. 2026) :
   - 0 $, 10 requêtes / minute, 100 requêtes / jour.
   - FAQ du même site : chansons illimitées + 3 clips vidéo gratuits.
     La limite qui compte pour OMEGA AI est le débit : 100 requêtes/jour.
     Le hub-gratuit.js applique ce plafond et refuse proprement au-delà.
   - Vérifié en direct le 8 déc. 2026 : GET /api/v1/usage sans clé -> 404
     (la route est documentée ; sans clé, pas de compteur lisible).
   - Ce que le gratuit NE fait PAS : au-delà de 3 vidéos, le clip musical
     est payant (dès 4,99 $/mois) ; le hub bloque la 4e vidéo du compte
     avec `musicorb-video-free-exhausted` au lieu de laisser échouer l'appel.
   - MusicOrb ne fait PAS de mastering audio : le mastering reste Jam Jam.
   - MusicOrb ne fait PAS d'image JPG seule : l'image reste Orshot /
     Workers AI BETA (déjà en direct sur /api/omega/image/generate).
*/
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.MusicOrbClient = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var BASE = "https://www.musicorb.ai/api/v1";

  /* Limites du plan gratuit, recopiées de https://www.musicorb.ai/developers. */
  var FREE_PLAN = {
    name: "free",
    priceCad: 0,
    requestsPerMinute: 10,
    requestsPerDay: 100,
    freeMusicVideos: 3,          // au-delà : payant
    songsUnlimited: true,        // FAQ : chansons illimitées (dans le débit)
    videoMinutesTypical: "2-5",  // minutes par clip musical
    genres: ["pop", "hip-hop", "rock", "edm", "r&b", "country", "jazz", "lo-fi", "metal", "reggae", "latin", "k-pop", "afrobeats", "classical", "indie", "punk", "gospel", "blues", "soul", "funk", "trap", "drill", "house", "techno", "ambient", "folk", "disco", "synthwave", "phonk"]
  };

  /* Coût en requêtes : chaque appel compte 1 requête du quota journalier. */
  var COST = { generateSong: 1, concept: 1, getSong: 0, generateVideo: 1, getVideo: 0, syncLyrics: 1, usage: 0 };

  function cout(operation) { return COST[operation] || 1; }

  function validerPrompt(prompt) {
    if (!prompt || typeof prompt !== "string" || prompt.trim().length < 3)
      return { ok: false, code: "prompt-trop-court", message: "Décris la chanson en au moins 3 caractères." };
    if (prompt.length > 1000)
      return { ok: false, code: "prompt-trop-long", message: "Prompt limité à 1000 caractères." };
    return { ok: true };
  }

  function validerGenre(genre) {
    if (!genre) return { ok: true, genre: null };
    var g = String(genre).toLowerCase();
    if (FREE_PLAN.genres.indexOf(g) === -1)
      return { ok: false, code: "genre-inconnu", message: "Genre non supporté par MusicOrb : " + genre };
    return { ok: true, genre: g };
  }

  /* Corps de requête pour POST /api/v1/songs/generate.
     Champs documentés : prompt (+ genre/mood facultatifs, transmis tels quels ;
     le serveur ignore les champs inconnus — ne rien inventer d'autre). */
  function corpsChanson(prompt, opts) {
    opts = opts || {};
    var v = validerPrompt(prompt);
    if (!v.ok) return v;
    var g = validerGenre(opts.genre);
    if (!g.ok) return g;
    var corps = { prompt: prompt.trim() };
    if (g.genre) corps.genre = g.genre;
    if (opts.mood) corps.mood = String(opts.mood);
    if (opts.title) corps.title = String(opts.title);
    if (opts.language) corps.language = String(opts.language);
    return { ok: true, corps: corps, cout: 1 };
  }

  /* Corps de requête pour POST /api/v1/videos/generate. */
  function corpsVideo(prompt, opts) {
    opts = opts || {};
    var v = validerPrompt(prompt);
    if (!v.ok) return v;
    var style = opts.style || "cinematic";
    if (style !== "cinematic" && style !== "comic")
      return { ok: false, code: "style-video-inconnu", message: "Style vidéo MusicOrb : cinematic ou comic." };
    var corps = { prompt: prompt.trim(), style: style };
    if (opts.songId) corps.songId = String(opts.songId);
    if (opts.referenceImage) corps.referenceImage = String(opts.referenceImage);
    return { ok: true, corps: corps, cout: 1 };
  }

  /* Lecture d'une réponse de statut (GET /api/v1/songs/{id} ou videos/{id}).
     Statuts attendus : queued / processing / completed / failed. */
  function lireStatut(reponse) {
    if (!reponse || typeof reponse !== "object") return { ok: false, code: "reponse-invalide" };
    var statut = reponse.status || reponse.state || reponse.phase || "unknown";
    var url = reponse.audioUrl || reponse.audio_url || reponse.videoUrl || reponse.video_url || reponse.url || null;
    return { ok: true, statut: statut, termine: statut === "completed", echoue: statut === "failed", url: url, id: reponse.id || null, meta: reponse.metadata || reponse.meta || null };
  }

  /* Le plan gratuit est-il suffisant pour cette demande ? (avant tout appel) */
  function planSuffisant(operation, usageJour, videosGratuitesUtilisees) {
    if (operation === "generateVideo" && videosGratuitesUtilisees >= FREE_PLAN.freeMusicVideos)
      return { ok: false, code: "musicorb-video-free-exhausted", message: "Les 3 clips vidéo gratuits sont épuisés — plan payant dès 4,99 $/mois, ou chanson seule." };
    if ((usageJour || 0) + cout(operation) > FREE_PLAN.requestsPerDay)
      return { ok: false, code: "musicorb-quota-jour-epuise", message: "Quota MusicOrb gratuit atteint : 100 requêtes/jour. Réessaie demain." };
    return { ok: true };
  }

  return {
    BASE: BASE, FREE_PLAN: FREE_PLAN, COST: COST,
    cout: cout, validerPrompt: validerPrompt, validerGenre: validerGenre,
    corpsChanson: corpsChanson, corpsVideo: corpsVideo,
    lireStatut: lireStatut, planSuffisant: planSuffisant
  };
});
