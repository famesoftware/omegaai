"use strict";

const assert = require("node:assert/strict");
const menu = require("../assets/omega-assistant-menu.js");

assert.equal(Object.keys(menu.ASSISTANTS).length, 7);
assert.ok(Object.values(menu.ASSISTANTS).every(subjects => subjects.length === 5));
assert.equal(menu.MODES.length, 3);
assert.deepEqual(
  menu.composePrompt("ALPHA", "Recherche", "Analyser / vérifier", "  Vérifie ce fait.  "),
  {
    ok: true,
    prompt: "[ALPHA — Recherche — Analyser / vérifier]\n" +
      "Utilise uniquement les capacités réellement disponibles. Ne prétends pas avoir effectué une action externe. " +
      "Toute dépense, publication, envoi, modification ou déploiement exige l'approbation explicite de Steve.\n\n" +
      "Vérifie ce fait."
  }
);
assert.deepEqual(menu.composePrompt("OMEGA", "Recherche", "Répondre / expliquer", "texte"), {
  ok: false,
  reason: "sujet-invalide"
});
assert.deepEqual(menu.composePrompt("OMEGA-INCONNU", "Mémoire", "Répondre / expliquer", "texte"), {
  ok: false,
  reason: "assistant-inconnu"
});
assert.deepEqual(menu.composePrompt("ALPHA", "Recherche", "invalide", "texte"), {
  ok: false,
  reason: "mode-invalide"
});
assert.deepEqual(menu.composePrompt("ALPHA", "Recherche", "Répondre / expliquer", "  "), {
  ok: false,
  reason: "demande-vide"
});

console.log("test-omega-assistant-menu.js : tests OK");
