// ============================================================================
// generer-registre-unifie.js — Génère registre-unifie-16-connecteurs.json
// (build écosystème complet, 8 déc. 2026).
// Usage : node scripts/generer-registre-unifie.js
// Fusionne : registre-16.json (16 sites + connecteurs par site),
// connecteurs-gratuits.json (91 services), et l'état des modules
// (autogestion v2.2, génération gratuite, Orshot, Canva, Kit2).
// Sortie : ../registre-unifie-16-connecteurs.json (régénéré, ne pas éditer à la main).
// ============================================================================
'use strict';

const fs = require('fs');
const path = require('path');

const RACINE = path.join(__dirname, '..', '..');
const AUTO = path.join(RACINE, 'autogestion-omega-16');
const GEN = path.join(RACINE, 'omega-generation-gratuite');
const ORS = path.join(RACINE, 'omega-orshot');
const CAN = path.join(RACINE, 'omega-canva');
const KIT2 = path.join(RACINE, 'kit2-omega-bridge');
const CONN = path.join(RACINE, 'omega-connecteurs-gratuits');

function chargerJson(p) { return JSON.parse(fs.readFileSync(p, 'utf8')); }

function compterTests(dossierTests) {
  // Compte les lignes "N/N tests réussis" en exécutant les suites ? Non :
  // on lit les totaux déclarés dans les fichiers de test (ligne finale).
  // Les totaux exacts sont vérifiés par test-global.sh ; ici on recense.
  const fichiers = fs.readdirSync(dossierTests).filter((f) => f.endsWith('.js') && !f.startsWith('_'));
  return fichiers;
}

function main() {
  const registre = chargerJson(path.join(AUTO, 'registre-16.json'));
  const inventaire = chargerJson(path.join(AUTO, 'inventaire-options.json'));
  const connecteurs = chargerJson(path.join(AUTO, 'connecteurs-gratuits.json'));

  const sites = registre.sites.map((s) => ({
    slug: s.slug,
    nom: s.nom,
    url_live: s.url_live,
    categorie: s.categorie,
    specialite: s.specialite,
    taches_propres: s.taches_propres,
    connecteurs: s.connecteurs || [],
    connecteursSecondaires: s.connecteursSecondaires || [],
    responsable: s.responsable,
  }));

  const modules = [
    { id: 'autogestion-omega-16', version: '2.2', dossier: 'autogestion-omega-16/', etat: 'pret-local', tests: ['tests/test-autogestion.js (43)', 'tests/test-calibration.js (38)', 'tests/test-assistants-gratuits.js (22)'], description: 'OMEGA AI conducteur, 16 sites assistants, routeur v2, file de tâches, calibration 180 options.' },
    { id: 'generation-gratuite', version: '1.0', dossier: 'omega-generation-gratuite/', etat: 'pret-local (generation reelle : serveur Kit1)', tests: ['tests/test-hub-gratuit.js (22)', 'tests/test-optimiseur.js (14)'], description: 'Hub gratuit : MusicOrb, Jam Jam, optimiseur de calibration. Génération réelle en 404 côté serveur.' },
    { id: 'orshot', version: '1.0', dossier: 'omega-orshot/', etat: 'pret-local (cle Orshot : serveur Kit1)', tests: ['tests/test-orshot-connector.js (28)'], description: 'Orshot : images/vidéos/audios, budget créateur, pont OMEGA AI.' },
    { id: 'canva', version: '1.0', dossier: 'omega-canva/', etat: 'pret-local (Canva Connect : serveur Kit1)', tests: ['tests/test-canva-connector.js (28)'], description: 'Connecteur Canva : export MP4/JPG, pont OMEGA AI. La connexion Canva de Muse n’est pas réutilisable par OMEGA AI.' },
    { id: 'kit2-bridge', version: '1.0.3', dossier: 'kit2-omega-bridge/', etat: 'pret-local (route /api/kit2/tasks : serveur Kit1)', tests: ['tests/test-kit2-bridge.js (8)'], description: 'Kit2 comme assistant gratuit d’OMEGA AI : tâches déléguées, file, statuts.' },
    { id: 'connecteurs-gratuits', version: '1.0.0', dossier: 'omega-connecteurs-gratuits/', etat: 'pret-local (28 cles gratuites : serveur Kit1)', tests: ['tests/test-musique-video.js', 'tests/test-social.js', 'tests/test-images-design.js (125)', 'tests/test-savoir-utilitaires.js (155)'], description: '97 clients, 91 services uniques, 63 sans clé, 28 avec clé gratuite côté serveur, 2 bloqués (lastfm, pexels).' },
  ];

  const sortie = {
    build: 'ecosysteme-complet',
    version: '1.0.0',
    date: '2026-12-08',
    principe: 'Un seul chantier cohérent : OMEGA AI conduit, les 16 sites exécutent, les connecteurs gratuits servent les tâches propres de chaque site spécialiste. Rien de simulé, rien d’inventé, aucun compte créé, rien dépensé, aucune clé en clair.',
    conducteur: 'omega-ai',
    sites,
    connecteursGratuits: {
      totalClients: connecteurs.totalClients,
      servicesUniques: connecteurs.servicesUniques,
      activablesSansCle: connecteurs.activablesSansCle,
      avecCleGratuiteServeur: connecteurs.avecCleGratuiteServeur,
      bloquesNouvelleActivation: connecteurs.bloquesNouvelleActivation,
      parSite: connecteurs.parSite,
      parDossier: connecteurs.parDossier,
    },
    inventaire: { version: inventaire.version, totalOptions: inventaire.options.length, dontConnecteurs: inventaire.options.filter((o) => o.type === 'connecteur-gratuit').length },
    modules,
    dependancesBackendKit1: [
      'POST /api/omega/generate (image/song/video) et /api/omega/master — génération réelle + hyper-mastering (404 aujourd’hui)',
      'GET /api/kit2/tasks, POST /api/kit2/tasks — file de tâches Kit2',
      'POST /api/accounts/refresh — sessions 15 min -> 1 h (404 aujourd’hui)',
      'POST /api/devices/register — appareils de confiance (404 aujourd’hui)',
      'GET /api/accounts/role — rôle owner de Steve (renvoie client aujourd’hui)',
      'Clés API côté serveur (jamais en dur) : Orshot, MusicOrb, Jam Jam, Canva Connect, Spotify, YouTube, Genius, Jamendo, Freesound, Musixmatch, Pixabay, Unsplash, Giphy, Coverr, Cloudflare Workers AI',
    ],
    blocagesConnus: [
      'GitHub 403 (r3rproduction) : chikas, ftn, stevefame, famestyle, elpadredelacornus, kingcognacbear — paquets prêts dans push-ready-r3r/ (téléversement navigateur)',
      'Last.fm : nouvelle clé réservée Pro (4,99 €/mois) depuis le 1er déc. 2026 — remplaçant gratuit : ListenBrainz',
      'Pexels : nouvelles clés en pause — utilisable avec une clé existante seulement',
    ],
  };

  const cible = path.join(__dirname, '..', 'registre-unifie-16-connecteurs.json');
  fs.writeFileSync(cible, JSON.stringify(sortie, null, 2) + '\n');
  console.log(`Registre unifié généré : ${cible}`);
  console.log(`sites: ${sites.length} | services: ${connecteurs.servicesUniques} | options: ${inventaire.options.length}`);
}

main();
