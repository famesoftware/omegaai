// ============================================================================
// integrer-connecteurs.js — Intégration des connecteurs gratuits dans
// l'autogestion OMEGA AI v2.2 (build écosystème complet, 8 déc. 2026).
// Usage : node scripts/integrer-connecteurs.js [--verifier]
// Lit les 4 registres de dossiers (omega-connecteurs-gratuits/*/connecteurs-*.js),
// déduplique les services présents dans 2 dossiers (openverse, musicbrainz,
// nasa, wikipedia, hacker-news, itunes), et met à jour :
//   - autogestion-omega-16/connecteurs-gratuits.json (registre unifié, créé)
//   - autogestion-omega-16/registre-16.json (v2.2, champ connecteurs par site)
//   - autogestion-omega-16/inventaire-options.json (v2.2, +1 option par service)
//   - autogestion-omega-16/routeur-v2.js (type connecteur-gratuit, par site)
// Mode : local = utilisable sans clé/compte ; serveur = clé/token/compte
// gratuit côté serveur (Kit1) requis. Rien d'inventé : chaque mode est dérivé
// du champ niveau/activationNiveau du registre du dossier.
// ============================================================================
'use strict';

const fs = require('fs');
const path = require('path');

const RACINE = path.join(__dirname, '..', '..');
const BASE = path.join(RACINE, 'omega-connecteurs-gratuits');
const AUTO = path.join(RACINE, 'autogestion-omega-16');

const DOSSIERS = [
  { dossier: 'musique-video', registre: 'connecteurs-musique-video.js', champ: 'CONNECTEURS', champFichier: 'fichier' },
  { dossier: 'images-design', registre: 'connecteurs-images-design.js', champ: 'CONNECTEURS', champFichier: 'fichier' },
  { dossier: 'savoir-utilitaires', registre: 'connecteurs-savoir.js', champ: 'CONNECTEURS_SAVOIR', champFichier: 'fichier' },
  { dossier: 'social-productivite', registre: 'connecteurs-social.js', champ: 'CONNECTEURS_SOCIAL', champFichier: 'client' },
];

// Même service, deux implémentations : un seul service dans l'inventaire.
const NORMALISER_ID = { hackernews: 'hacker-news', 'itunes-search': 'itunes' };

function modePour(dossier, entree) {
  if (dossier === 'musique-video') return entree.niveau <= 1 ? 'local' : 'serveur';
  if (dossier === 'images-design') return entree.niveau === 'sans-compte' ? 'local' : 'serveur';
  if (dossier === 'savoir-utilitaires') {
    return ['rien', 'rien-backend-recommande', 'cle-gratuite-future', 'cle-gratuite-optionnelle'].includes(entree.activationNiveau)
      ? 'local' : 'serveur';
  }
  // social-productivite : niveau 1 (sans compte/clé) et 2 (publication-organique
  // via les connecteurs Muse déjà connectés) = local ; 3+ = clé/token/compte.
  return entree.niveau <= 2 ? 'local' : 'serveur';
}

function slugSite(entree) {
  const s = entree.siteSpecialiste;
  return typeof s === 'string' ? s : (s && s.slug);
}

function tachePour(entree) {
  const s = entree.siteSpecialiste;
  if (s && typeof s === 'object') return s.tacheAidee || s.tacheSpecialiste || s.pourquoi || null;
  return entree.tacheSpecialiste || entree.siteSpecialistePourquoi || null;
}

function main() {
  const verifier = process.argv.includes('--verifier');
  const services = new Map(); // id normalisé -> service unifié
  const parDossier = {};
  let totalClients = 0;

  for (const { dossier, registre, champ, champFichier } of DOSSIERS) {
    const mod = require(path.join(BASE, dossier, registre));
    const liste = mod[champ];
    parDossier[dossier] = { total: 0, locaux: 0, serveur: 0 };
    for (const entree of liste) {
      const fichier = entree[champFichier];
      if (!fichier) continue; // entrée sans client (bloqué/payant/à vérifier)
      totalClients += 1;
      const idBrut = entree.id;
      const id = NORMALISER_ID[idBrut] || idBrut;
      const mode = modePour(dossier, entree);
      parDossier[dossier].total += 1;
      parDossier[dossier][mode === 'local' ? 'locaux' : 'serveur'] += 1;
      const impl = {
        dossier, fichier, siteSpecialiste: slugSite(entree),
        sitesSecondaires: entree.sitesSecondaires || [],
        mode, statut: entree.statut || null, gratuit: entree.gratuit !== false,
        tache: tachePour(entree),
      };
      if (!services.has(id)) {
        services.set(id, {
          id, nom: entree.nom, mode, gratuit: entree.gratuit !== false,
          siteSpecialiste: slugSite(entree),
          sitesSecondaires: [...(entree.sitesSecondaires || [])],
          statut: entree.statut || null,
          bloque: /bloque/i.test(entree.statut || '') || entree.gratuit === false,
          apporte: entree.apporte || null,
          implementations: [impl],
        });
      } else {
        const s = services.get(id);
        s.implementations.push(impl);
        for (const sec of impl.sitesSecondaires) {
          if (!s.sitesSecondaires.includes(sec)) s.sitesSecondaires.push(sec);
        }
        // Le mode le plus ouvert gagne pour l'inventaire (un service utilisable
        // sans clé dans un dossier reste utilisable sans clé).
        if (impl.mode === 'local') s.mode = 'local';
        if (!s.bloque && (/bloque/i.test(entree.statut || '') || entree.gratuit === false)) s.bloque = true;
      }
    }
  }

  const listeServices = [...services.values()].sort((a, b) => a.id.localeCompare(b.id));
  const parSite = {};
  for (const s of listeServices) {
    parSite[s.siteSpecialiste] = (parSite[s.siteSpecialiste] || 0) + 1;
  }
  const locaux = listeServices.filter((s) => s.mode === 'local').length;
  const serveur = listeServices.length - locaux;
  const bloques = listeServices.filter((s) => s.bloque);

  const unifie = {
    version: '1.0.0',
    date: '2026-12-08',
    architecture: 'autogestion-omega-16',
    principe: 'Chaque connecteur gratuit est rattaché à son site spécialiste (un seul). Les services présents dans deux dossiers (openverse, musicbrainz, nasa, wikipedia, hacker-news, itunes) comptent une seule fois dans l’inventaire, avec leurs deux implémentations listées. Mode local = utilisable sans clé ni compte ; mode serveur = clé/token/compte gratuit côté serveur (Kit1), jamais en dur, jamais dans le navigateur.',
    totalClients,
    servicesUniques: listeServices.length,
    activablesSansCle: locaux,
    avecCleGratuiteServeur: serveur,
    bloquesNouvelleActivation: bloques.map((s) => ({ id: s.id, nom: s.nom, statut: s.statut })),
    parSite,
    parDossier,
    services: listeServices,
  };

  if (!verifier) {
    fs.writeFileSync(path.join(AUTO, 'connecteurs-gratuits.json'), JSON.stringify(unifie, null, 2) + '\n');
  }

  // ---- registre-16.json ---------------------------------------------------
  const registrePath = path.join(AUTO, 'registre-16.json');
  const registre = JSON.parse(fs.readFileSync(registrePath, 'utf8'));
  const connecteursParSite = {};
  for (const s of listeServices) {
    (connecteursParSite[s.siteSpecialiste] = connecteursParSite[s.siteSpecialiste] || []).push(s.id);
  }
  for (const site of registre.sites) {
    site.connecteurs = (connecteursParSite[site.slug] || []).sort();
    const secondaires = listeServices
      .filter((s) => s.sitesSecondaires.includes(site.slug))
      .map((s) => s.id).sort();
    site.connecteursSecondaires = secondaires;
  }
  registre.version = '2.2';
  registre.connecteursGratuits = {
    version: '1.0.0',
    date: '2026-12-08',
    totalClients,
    servicesUniques: listeServices.length,
    activablesSansCle: locaux,
    avecCleGratuiteServeur: serveur,
    bloquesNouvelleActivation: bloques.map((s) => s.id),
    parSite,
    registre: 'connecteurs-gratuits.json',
  };
  if (!verifier) fs.writeFileSync(registrePath, JSON.stringify(registre, null, 2) + '\n');

  // ---- inventaire-options.json -------------------------------------------
  const invPath = path.join(AUTO, 'inventaire-options.json');
  const inv = JSON.parse(fs.readFileSync(invPath, 'utf8'));
  inv.options = inv.options.filter((o) => o.type !== 'connecteur-gratuit');
  for (const s of listeServices) {
    const blocage = s.bloque ? ` (BLOQUÉ nouvelle activation : ${s.statut})` : '';
    const doubleImpl = s.implementations.length > 1
      ? ` — aussi en ${s.implementations.slice(1).map((i) => i.dossier).join(' + ')}`
      : '';
    inv.options.push({
      id: `connecteur-${s.id}`,
      site: s.siteSpecialiste,
      option: `${s.nom} (gratuit${s.mode === 'serveur' ? ', clé/token côté serveur' : ', sans clé'}) — ${(s.apporte || '').split('.')[0] || 'connecteur gratuit'}${blocage}${doubleImpl}`,
      type: 'connecteur-gratuit',
      mode: s.mode,
      frequence: 'a-la-demande',
    });
  }
  inv.version = '2.2';
  if (!verifier) fs.writeFileSync(invPath, JSON.stringify(inv, null, 2) + '\n');

  // ---- routeur-v2.js ------------------------------------------------------
  const routeurPath = path.join(AUTO, 'routeur-v2.js');
  let routeur = fs.readFileSync(routeurPath, 'utf8');
  if (!routeur.includes('"connecteur-gratuit"')) {
    routeur = routeur.replace(
      '  var TYPES_PAR_SITE = {\n',
      '  var TYPES_PAR_SITE = {\n    "connecteur-gratuit": "Utiliser un connecteur gratuit (API publique, sans clé ou clé gratuite côté serveur) pour la tâche du site spécialiste",\n',
    );
    routeur = routeur.replace(
      '/* Fame Software — Routeur d\'autogestion OMEGA AI, 16 sites (v2.0, 8 déc. 2026)',
      '/* Fame Software — Routeur d\'autogestion OMEGA AI, 16 sites (v2.2, 8 déc. 2026)\n   Ajout v2.2 (build écosystème complet) : type "connecteur-gratuit" (par site) —\n   91 services gratuits rattachés à leur site spécialiste (connecteurs-gratuits.json).',
    );
    if (!verifier) fs.writeFileSync(routeurPath, routeur);
  }

  console.log(`clients: ${totalClients} | services uniques: ${listeServices.length} | local: ${locaux} | serveur: ${serveur} | bloqués: ${bloques.map((s) => s.id).join(', ') || 'aucun'}`);
  console.log(`par site: ${JSON.stringify(parSite)}`);
  console.log(`options inventaire: ${inv.options.length} (dont ${listeServices.length} connecteurs-gratuits)`);
  if (verifier) console.log('Mode --verifier : aucun fichier modifié.');
}

main();
