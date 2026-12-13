#!/bin/sh
# test-global.sh — Lance TOUTES les suites de tests de l'écosystème complet.
# Usage : sh test-global.sh  (depuis ~/workspace/fame-software/ecosysteme-complet/)
# Zéro réseau, zéro clé. Sortie 0 si tout passe, 1 sinon.
set -u
RACINE="$(cd "$(dirname "$0")/.." && pwd)"
OK=0
ECHECS=0
run() {
  desc="$1"; shift
  echo "== $desc"
  tmp="$(mktemp)"
  node "$@" >"$tmp" 2>&1
  code=$?
  tail -3 "$tmp"
  rm -f "$tmp"
  if [ "$code" -ne 0 ]; then
    echo "ECHEC : $desc (code $code)"
    ECHECS=$((ECHECS + 1))
  else
    OK=$((OK + 1))
  fi
  echo ""
}
run "autogestion OMEGA AI v2.2" "$RACINE/autogestion-omega-16/tests/test-autogestion.js"
run "calibration v2.2 (180 options)" "$RACINE/autogestion-omega-16/tests/test-calibration.js"
run "assistants gratuits v2.2" "$RACINE/autogestion-omega-16/tests/test-assistants-gratuits.js"
run "Kit2 bridge v1.0.3" "$RACINE/kit2-omega-bridge/tests/test-kit2-bridge.js"
run "connecteur Canva" "$RACINE/omega-canva/tests/test-canva-connector.js"
run "hub generation gratuite" "$RACINE/omega-generation-gratuite/tests/test-hub-gratuit.js"
run "optimiseur calibration" "$RACINE/omega-generation-gratuite/tests/test-optimiseur.js"
run "connecteur Orshot" "$RACINE/omega-orshot/tests/test-orshot-connector.js"
run "connecteurs musique-video (21)" "$RACINE/omega-connecteurs-gratuits/musique-video/tests/test-musique-video.js"
run "connecteurs social-productivite (22)" "$RACINE/omega-connecteurs-gratuits/social-productivite/tests/test-social.js"
run "connecteurs images-design (24)" "$RACINE/omega-connecteurs-gratuits/tests/test-images-design.js"
run "connecteurs savoir-utilitaires (30)" "$RACINE/omega-connecteurs-gratuits/tests/test-savoir-utilitaires.js"
echo "----------------------------------------"
echo "Suites reussies : $OK | Suites en echec : $ECHECS"
if [ "$ECHECS" -ne 0 ]; then exit 1; fi
echo "TOUT PASSE - ecosysteme complet."
