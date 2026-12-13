'use strict';
/**
 * slack.js — Slack incoming webhook (gratuit, compte Slack gratuit + app).
 * Vérifié le 8 déc. 2026 — docs.slack.dev (Incoming webhooks) :
 *   Créer une app sur api.slack.com/apps (From scratch) → activer
 *   « Incoming Webhooks » → « Add New Webhook to Workspace » → choisir
 *   le canal → copier l'URL https://hooks.slack.com/services/T.../B.../...
 *   POST JSON {text} → 200 + corps « ok ». Un webhook = un canal, envoi
 *   seulement (aucune lecture). ~1 message/s par canal (usage constaté).
 *   L'URL EST le secret : jamais en dur, jamais commitée.
 * Site spécialiste (autogestion v2.2) : relay — communication unifiée.
 */
const { erreur, exigerChaine, appelerTexte } = require('./_commun');

const RE_WEBHOOK = /^https:\/\/hooks\.slack\.com\/services\/[A-Za-z0-9]+\/[A-Za-z0-9]+\/[A-Za-z0-9]+$/;

function createSlackClient(options) {
  const opts = options || {};
  const fetchImpl = opts.fetchImpl || null;
  const webhookUrl = opts.webhookUrl ? String(opts.webhookUrl).trim() : null;
  if (!webhookUrl) {
    throw erreur('Slack bloqué : URL de webhook obligatoire. Créer gratuitement une app Slack (api.slack.com/apps) + activer Incoming Webhooks, puis fournir webhookUrl — jamais en dur.');
  }
  if (!RE_WEBHOOK.test(webhookUrl)) {
    throw erreur('URL de webhook Slack invalide : format attendu https://hooks.slack.com/services/T.../B.../...');
  }

  return {
    id: 'slack',
    /** POST {text} (+ blocks optionnels) sur le webhook. Réponse : « ok ». */
    async sendMessage(params) {
      const p = params || {};
      const texte = exigerChaine(p.text, 'text du message Slack');
      const corps = { text: texte };
      if (p.blocks !== undefined) {
        if (!Array.isArray(p.blocks) || p.blocks.length === 0 || p.blocks.length > 50) {
          throw erreur('blocks Slack : tableau de 1 à 50 blocs maximum.');
        }
        corps.blocks = p.blocks;
      }
      const fetchFn = fetchImpl || globalThis.fetch;
      if (typeof fetchFn !== 'function') throw erreur('Aucune fonction fetch disponible.');
      let reponse;
      try {
        reponse = await fetchFn(webhookUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
      } catch (e) {
        throw erreur(`Slack : requête impossible (${e.message}).`);
      }
      const corpsTexte = await reponse.text().catch(() => '');
      if (!reponse.ok) throw erreur(`Slack : erreur HTTP ${reponse.status} (${corpsTexte || 'sans détail'}).`);
      if (corpsTexte.trim() !== 'ok') throw erreur(`Slack : réponse inattendue « ${corpsTexte} » (attendu « ok »).`);
      return { ok: true, envoye: true };
    },
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { createSlackClient };
}
