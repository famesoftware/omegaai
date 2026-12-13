'use strict';
/**
 * telegram.js — Telegram Bot API (gratuit, token gratuit via @BotFather).
 * Vérifié le 8 déc. 2026 — core.telegram.org/bots/api ; FAQ Telegram.
 *   Création : @BotFather → /newbot → nom + username finissant par « bot »
 *   → token gratuit, sans carte, sans approbation. AUCUN bot créé ici.
 *   Base : https://api.telegram.org/bot<TOKEN>/METHODE
 *   Limites (FAQ, valeurs « environ ») : ~30 messages/s par bot au total,
 *   ~1 message/s vers un même chat, 20 messages/min vers un même groupe.
 *   Au-delà : HTTP 429 avec retry_after (secondes) — à respecter.
 *   Fichiers : envoi jusqu'à 50 Mo, téléchargement 20 Mo (Bot API).
 *   Un bot ne peut PAS écrire à un utilisateur qui ne lui a jamais parlé.
 *   Le token est un mot de passe : jamais en dur, jamais commité.
 */
const { erreur, exigerChaine, exigerEntier, construireUrl, appelerJson } = require('./_commun');

const BASE = 'https://api.telegram.org';

function createTelegramClient(options) {
  const opts = options || {};
  const fetchImpl = opts.fetchImpl || null;
  const token = opts.token ? String(opts.token).trim() : null;
  if (!token) {
    throw erreur('Telegram bloqué : token de bot obligatoire. Le créer gratuitement avec @BotFather (/newbot) puis le fournir en option token — jamais en dur dans le code.');
  }
  if (!/^\d+:[A-Za-z0-9_-]{30,}$/.test(token)) {
    throw erreur('Token Telegram invalide : format attendu <id numérique>:<secret> (ex. 123456789:AAE...). Vérifier le token copié depuis @BotFather.');
  }
  const base = `${BASE}/bot${token}`;

  async function post(methode, corps) {
    const donnees = await appelerJson(fetchImpl, construireUrl(base, `/${methode}`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corps),
    }, 'Telegram Bot API');
    if (!donnees || donnees.ok !== true) {
      throw erreur(`Telegram Bot API : ${donnees && donnees.description ? donnees.description : 'réponse « ok » absente.'}`);
    }
    return donnees.result;
  }

  return {
    id: 'telegram',
    /** GET /getMe — vérifie que le token est valide. */
    async getMe() {
      const donnees = await appelerJson(fetchImpl, construireUrl(base, '/getMe'), {}, 'Telegram Bot API');
      if (!donnees || donnees.ok !== true) {
        throw erreur(`Telegram Bot API : ${donnees && donnees.description ? donnees.description : 'réponse « ok » absente.'}`);
      }
      return donnees.result;
    },
    /** POST /sendMessage — chat_id : id numérique ou @username du canal. */
    async sendMessage(chatId, texte, params) {
      const chat = chatId === undefined || chatId === null ? '' : String(chatId).trim();
      if (chat === '') throw erreur('chat_id Telegram obligatoire (id numérique, @canal ou id de groupe).');
      const message = exigerChaine(texte, 'texte du message Telegram');
      if (message.length > 4096) {
        throw erreur('Message Telegram trop long : 4 096 caractères maximum (limite Bot API).');
      }
      const p = params || {};
      const corps = { chat_id: /^-?\d+$/.test(chat) ? Number(chat) : chat, text: message };
      if (p.parse_mode !== undefined) {
        const mode = exigerChaine(p.parse_mode, 'parse_mode');
        if (!['Markdown', 'MarkdownV2', 'HTML'].includes(mode)) {
          throw erreur('parse_mode doit être « Markdown », « MarkdownV2 » ou « HTML ».');
        }
        corps.parse_mode = mode;
      }
      if (p.disable_web_page_preview !== undefined) corps.disable_web_page_preview = Boolean(p.disable_web_page_preview);
      return post('/sendMessage', corps);
    },
    /** GET /getUpdates — messages reçus par le bot (polling). */
    async getUpdates(params) {
      const p = params || {};
      const query = {};
      if (p.offset !== undefined) query.offset = exigerEntier(p.offset, 'offset', 0, Number.MAX_SAFE_INTEGER);
      if (p.timeout !== undefined) query.timeout = exigerEntier(p.timeout, 'timeout', 0, 50);
      const donnees = await appelerJson(fetchImpl, construireUrl(base, '/getUpdates', query), {}, 'Telegram Bot API');
      if (!donnees || donnees.ok !== true) {
        throw erreur(`Telegram Bot API : ${donnees && donnees.description ? donnees.description : 'réponse « ok » absente.'}`);
      }
      return donnees.result;
    },
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { createTelegramClient };
}
