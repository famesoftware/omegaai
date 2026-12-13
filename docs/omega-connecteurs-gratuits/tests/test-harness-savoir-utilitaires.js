// ============================================================================
// test-harness-savoir-utilitaires.js — Tests (harnais partage) des 30 connecteurs SAVOIR & UTILITAIRES.
// Exécution : node tests/test-harness-savoir-utilitaires.js
// Zéro réseau, zéro clé : fetch simulé, harnais partagé (tests/_harness-connecteurs.js).
// Vérifie pour chaque client : chargement, construction (identifiants factices),
// chaque méthode publique (URLs dans les origines déclarées, pas d'endpoint
// inventé), erreur 429 explicite, validateurs, registre, aucune clé en dur.
// ============================================================================
'use strict';

const { executerSuite } = require('./_harness-connecteurs');

executerSuite({
  dossier: 'savoir-utilitaires',
  fichierRegistre: 'connecteurs-savoir.js',
  champRegistre: 'CONNECTEURS_SAVOIR',
  champFichier: 'fichier',
  titre: 'savoir-utilitaires (30 connecteurs)',
});
