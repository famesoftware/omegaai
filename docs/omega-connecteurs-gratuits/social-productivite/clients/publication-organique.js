'use strict';
/**
 * publication-organique.js — « Publication organique » (AUCUN appel direct).
 * Ce module NE POSTE RIEN. Il prépare et valide un brouillon, puis la
 * publication passe par les connecteurs DÉJÀ CONNECTÉS de Muse :
 *   - Facebook Page : connecteur Muse facebook_cli (déjà connecté)
 *   - Instagram : connecteur Muse instagram (déjà connecté)
 *   - Threads : connecteur Muse threads (déjà connecté)
 * Ne pas recréer d'app Meta / de Graph API ici : la publication directe
 * via Meta Graph API exigerait une app Meta + révision (voir registre,
 * entrée meta-graph : publication = App Review). La voie simple et déjà
 * en place, c'est Muse. Organique seulement (décision de Steve, 6 déc. 2026 :
 * aucune publicité Meta payante, aucun moyen de paiement ajouté).
 * Limites Instagram vérifiées (Meta, via recoupements déc. 2026) :
 *   légende 2 200 caractères max, 30 hashtags max, 20 mentions max.
 */
const { erreur, exigerChaine, exigerEntier } = require('./_commun');

const CANAUX = [
  { reseau: 'facebook', via: 'Connecteur Muse facebook_cli (déjà connecté)', action: 'Publier sur la Page Facebook de Steve via Muse' },
  { reseau: 'instagram', via: 'Connecteur Muse instagram (déjà connecté)', action: 'Publier sur Instagram via Muse' },
  { reseau: 'threads', via: 'Connecteur Muse threads (déjà connecté)', action: 'Publier sur Threads via Muse' },
];

function createPublicationOrganiqueClient() {
  return {
    id: 'publication-organique',
    canauxDisponibles() {
      return CANAUX.map((c) => ({ ...c }));
    },
    /** Valide un brouillon et dit par quel connecteur Muse il partira. */
    preparerPublication(params) {
      const p = params || {};
      const texte = exigerChaine(p.texte, 'texte de la publication');
      const reseaux = Array.isArray(p.reseaux) && p.reseaux.length > 0 ? p.reseaux : ['facebook', 'instagram'];
      for (const r of reseaux) {
        if (!CANAUX.some((c) => c.reseau === r)) {
          throw erreur(`Réseau inconnu : « ${r} » (choix possibles : facebook, instagram, threads).`);
        }
      }
      const hashtags = Array.isArray(p.hashtags) ? p.hashtags : [];
      for (const h of hashtags) {
        if (typeof h !== 'string' || !/^[A-Za-z0-9_]+$/.test(h.replace(/^#/, ''))) {
          throw erreur(`Hashtag invalide : « ${h} » (lettres, chiffres et _ seulement, sans espaces).`);
        }
      }
      const avertissements = [];
      if (reseaux.includes('instagram')) {
        if (texte.length > 2200) throw erreur('Publication Instagram trop longue : légende de 2 200 caractères maximum.');
        if (hashtags.length > 30) throw erreur('Publication Instagram : 30 hashtags maximum.');
        const mentions = (texte.match(/@[A-Za-z0-9._]+/g) || []).length;
        if (mentions > 20) throw erreur('Publication Instagram : 20 mentions maximum.');
      }
      if (p.lien !== undefined && !/^https?:\/\/.+/i.test(String(p.lien))) {
        throw erreur(`Lien invalide : « ${p.lien} » (http:// ou https:// requis).`);
      }
      if (hashtags.length > 30) avertissements.push('Plus de 30 hashtags : Instagram n\'en acceptera que 30.');
      return {
        texte,
        reseaux: [...reseaux],
        hashtags: hashtags.map((h) => h.replace(/^#/, '')),
        lien: p.lien ? String(p.lien) : null,
        canaux: reseaux.map((r) => CANAUX.find((c) => c.reseau === r)),
        avertissements,
        statut: 'brouillon-valide',
        publication: 'À publier via les connecteurs Muse existants (validation de Steve avant envoi).',
      };
    },
    /** Publier directement est volontairement impossible depuis ce module. */
    async publier() {
      throw erreur('Publication directe impossible depuis ce module : il prépare seulement le brouillon. Publier via les connecteurs Muse déjà connectés (facebook_cli / instagram / threads), avec validation de Steve.');
    },
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { createPublicationOrganiqueClient };
}
