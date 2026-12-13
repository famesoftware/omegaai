# Génération gratuite OMEGA AI — optimisation complète (v1.0)

**Date :** 8 décembre 2026 — **Décision de Steve :** « Oui, optimise tout. »
**Objectif :** brancher la génération gratuite à OMEGA AI (Orshot, MusicOrb,
Jam Jam) avec quotas, cache, file et replis — et optimiser l'autogestion
des 16 sites (calibration synchronisée).

## Fichiers

| Fichier | Rôle |
|---|---|
| `musicorb-client.js` | Client MusicOrb : chansons, concepts, clips, paroles synchronisées. Gratuit : 10 req/min, 100 req/jour, 3 clips vidéo. |
| `jamjam-client.js` | Client Jam Jam : hyper-mastering (5 presets, cibles LUFS), validation fichiers, erreurs RFC 9457. Gratuit : 10 min / 200 Mo, résultat 24 h. |
| `hub-gratuit.js` | Hub unifié : quotas par jour/mois, cache (dédup, 200 entrées), file par priorité, chaînes de repli, disjoncteur (3 échecs -> 10 min), réserve créateur Orshot (10 crédits). |
| `optimiseur-calibration.js` | Optimiseur de l'autogestion : routage par charge (seuil 5), routage par quota (report lendemain 09 h), intervalles adaptatifs (x2 par échec, plancher 30 s, plafond 24 h), balayage paresseux (24 h), rapport de calibration. |
| `spec-serveur-generation-gratuite.md` | Spec serveur consolidée pour Kit1 : 3 clés, 6 routes, tables D1, R2, risques vérifiés, critères d'acceptation. |
| `tests/test-hub-gratuit.js` | **22/22** — clients + hub (cache, repli, quotas, disjoncteur, réserve). |
| `tests/test-optimiseur.js` | **14/14** — vétos, routage, quotas, intervalles, balayage, rapport. |

## Ce qui a été optimisé

1. **Quotas avant appel** : aucun appel ne part si le quota est épuisé —
   refus propre avec la raison exacte, pas d'erreur fournisseur gaspillée.
2. **Cache** : une même demande (même type + prompt + réglages) ne dépense
   jamais deux fois. 200 entrées, FIFO.
3. **File** : créateur d'abord, puis utilisateurs, FIFO. 1 appel à la fois
   par fournisseur (débit respecté).
4. **Replis** : image Orshot -> Workers AI BETA ; vidéo MusicOrb -> Orshot
   modèle ; mastering Jam Jam API -> Jam Jam navigateur (lien fourni).
   Échec honnête si tout échoue — jamais simulé.
5. **Disjoncteur** : 3 échecs d'affilée -> circuit ouvert 10 min.
6. **Réserve créateur** : 10 crédits Orshot/mois gardés pour Steve.
7. **Calibration** : routage par charge, report au lendemain 09 h si quota
   épuisé, intervalles x2 par échec, balayage paresseux (sites OK < 24 h
   sautés — le balayage ne refait que ce qui a changé ou échoué).

## Limites des plans gratuits (vérifiées en direct le 8 déc. 2026)

| Fournisseur | Gratuit | Ne fait pas (gratuit) |
|---|---|---|
| Orshot | 100 rendus/mois, 50 crédits IA une seule fois, vidéo modèle max 30 s | Vidéo IA, voix parlée, musique, mastering |
| MusicOrb | 10 req/min, 100 req/jour, chansons illimitées, 3 clips | 4e clip et +, mastering, image seule |
| Jam Jam | Mastering navigateur gratuit sans compte ; API avec clé gratuite ; 10 min / 200 Mo ; résultat 24 h | Stems (Premium), création de musique |
| Workers AI BETA | Image déjà en direct sur OMEGA AI | Sans stockage, sans téléchargement |

## Ce qui reste à faire (activation de la génération réelle)

1. **Steve** : créer 3 comptes gratuits (Orshot, MusicOrb, Jam Jam) — sans
   carte — et transmettre les clés à Kit1 (jamais en clair dans GitHub).
2. **Kit1 (backend)** : secrets `ORSHOT_API_KEY`, `MUSICORB_API_KEY`,
   `JAMJAM_API_KEY` dans le Worker ; 6 routes
   (`/api/omega/generation/*`, `/api/omega/generate`, `/api/omega/master`,
   `/api/omega/jobs/:id`) ; tables D1 ; R2 `omega-generations`.
   Spec complète : `spec-serveur-generation-gratuite.md`.
3. **Risque à vérifier côté Worker** : Jam Jam renvoie une page de défi
   Cloudflare aux appels curl directs — vérifier l'accès depuis le Worker.
4. **Interface OMEGA AI** : le panneau de création MP3/JPG/MP4 a été retiré
   le 7 déc. 2026 à la demande de Steve — sa réintroduction (avec le bouton
   Téléchargement) n'a lieu que sur nouvelle consigne de Steve.

## Tests

```bash
cd ~/workspace/fame-software/omega-generation-gratuite
node tests/test-hub-gratuit.js      # 22/22
node tests/test-optimiseur.js       # 14/14
# Suites existantes re-vérifiées sans régression :
cd ../autogestion-omega-16 && node tests/test-autogestion.js      # 43/43
node tests/test-calibration.js     # 30/30
node tests/test-assistants-gratuits.js  # 22/22
cd ../omega-orshot && node tests/test-orshot-connector.js         # 28/28
# Total : 159/159
```

## Poussé / bloqué

- **Poussé et vérifié :** `thefamecorporation/omega-ai`, commit
  `ebd1e611722a5c5e543f6b55de9e8d51cf7d0ea9` (8 déc. 2026) :
  `docs/omega-generation-gratuite/` (README + spec serveur) et
  `assets/js/fame-generation-gratuite/` (hub, musicorb-client,
  jamjam-client, optimiseur-calibration). Base distante vérifiée avant
  push (tête `903b98e`) ; contenu distant revérifié après push
  (hub-gratuit.js présent, tête = `ebd1e61`) ; site OMEGA AI en 200.
- **Bloqué 403 (`r3rproduction`) :** rien à pousser là — la génération vit
  sur OMEGA AI (`thefamecorporation`), pas sur les portails artistes.
- **Backend (Kit1) :** voir `spec-serveur-generation-gratuite.md`.
