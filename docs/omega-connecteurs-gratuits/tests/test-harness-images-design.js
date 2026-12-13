// ============================================================================
// test-harness-images-design.js — Tests (harnais partage) des 24 connecteurs IMAGES, DESIGN & VIDÉO.
// Exécution : node tests/test-harness-images-design.js
// Zéro réseau, zéro clé : fetch simulé, harnais partagé (tests/_harness-connecteurs.js).
// Vérifie pour chaque client : chargement, construction (identifiants factices),
// chaque méthode publique (URLs dans les origines déclarées, pas d'endpoint
// inventé), erreur 429 explicite, validateurs, registre, aucune clé en dur.
// ============================================================================
'use strict';

const { executerSuite } = require('./_harness-connecteurs');

executerSuite({
  dossier: 'images-design',
  fichierRegistre: 'connecteurs-images-design.js',
  champRegistre: 'CONNECTEURS',
  champFichier: 'fichier',
  titre: 'images-design (24 connecteurs)',
});
