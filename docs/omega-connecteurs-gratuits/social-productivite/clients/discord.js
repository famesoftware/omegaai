'use strict';
/**
 * discord.js — Discord webhook entrant (gratuit, compte Discord gratuit).
 * Vérifié le 8 déc. 2026 — docs.discord.com/developers/resources/webhook :
 *   « Webhooks are a low-effort way to post messages to channels in Discord.
 *   They do not require a bot user or authentication to use. »
 *   Création : Paramètres du serveur > Intégrations > Webhooks > Nouveau
 *   webhook (permission Gérer les webhooks) → Copier l'URL.
 *   URL : https://discord.com/api/webhooks/{id}/{token} (épingler /api/v10/).
 *   POST JSON {content} → 204 No Content (ou 200 + message avec ?wait=true).
 *   Limites : contenu 2 000 caractères max ; un webhook = un canal, envoi
 *   seulement (aucune lecture, aucune réaction, aucune commande).
 *   L'URL EST le secret : quiconque l'a peut poster (et supprimer) — jamais
 *   en dur, jamais commitée.
 */
const { erreur, exigerChaine, exigerEntier, appelerJson } = require('./_commun');

const RE_WEBHOOK = /^https:\/\/(?:discord\.com|discordapp\.com)\/api(?:\/v\d+)?\/webhooks\/\d+\/[A-Za-z0-9_-]+$/;

function createDiscordClient(options) {
  const opts = options || {};
  const fetchImpl = opts.fetchImpl || null;
  const webhookUrl = opts.webhookUrl ? String(opts.webhookUrl).trim() : null;
  if (!webhookUrl) {
    throw erreur('Discord bloqué : URL de webhook obligatoire. La créer gratuitement dans Discord (Paramètres du serveur > Intégrations > Webhooks) puis la fournir en option webhookUrl — jamais en dur.');
  }
  if (!RE_WEBHOOK.test(webhookUrl)) {
    throw erreur(`URL de webhook Discord invalide : format attendu https://discord.com/api/webhooks/{id}/{token} (éventuellement /api/v10/webhooks/...).`);
  }

  return {
    id: 'discord',
    /** POST sur l'URL du webhook. Au moins content ou embeds. */
    async sendMessage(params) {
      const p = params || {};
      const corps = {};
      if (p.content !== undefined) {
        const contenu = exigerChaine(p.content, 'content');
        if (contenu.length > 2000) throw erreur('Message Discord trop long : 2 000 caractères maximum (limite webhook).');
        corps.content = contenu;
      }
      if (p.username !== undefined) corps.username = exigerChaine(p.username, 'username');
      if (p.avatar_url !== undefined) corps.avatar_url = exigerChaine(p.avatar_url, 'avatar_url');
      if (p.embeds !== undefined) {
        if (!Array.isArray(p.embeds) || p.embeds.length === 0 || p.embeds.length > 10) {
          throw erreur('embeds Discord : tableau de 1 à 10 embeds maximum.');
        }
        corps.embeds = p.embeds;
      }
      if (!corps.content && !corps.embeds) {
        throw erreur('Message Discord vide : fournir content ou embeds (Discord refuse les messages vides, erreur 50006).');
      }
      const url = p.wait === true ? `${webhookUrl}?wait=true` : webhookUrl;
      // Discord répond 204 sans corps en cas de succès : appelerJson échouerait
      // sur le parse JSON — on gère ici directement.
      const fetchFn = fetchImpl || globalThis.fetch;
      if (typeof fetchFn !== 'function') throw erreur('Aucune fonction fetch disponible.');
      let reponse;
      try {
        reponse = await fetchFn(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
      } catch (e) {
        throw erreur(`Discord : requête impossible (${e.message}).`);
      }
      if (reponse.status === 204) return { ok: true, envoye: true };
      if (reponse.status === 429) throw erreur('Discord : limite de débit atteinte (HTTP 429). Attendre avant de réessayer.');
      if (!reponse.ok) throw erreur(`Discord : erreur HTTP ${reponse.status}.`);
      try { return await reponse.json(); } catch (e) { return { ok: true, envoye: true }; }
    },
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { createDiscordClient };
}
