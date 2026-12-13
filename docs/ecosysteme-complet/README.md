# Écosystème complet — Manifeste du build (8 déc. 2026)

**Décision de Steve : « maintenant on build l'écosystème complet ».**
Un seul chantier cohérent : **OMEGA AI conduit, les 16 sites exécutent, les
connecteurs gratuits servent les tâches propres de chaque site spécialiste.**

## Ce qui est assemblé

| Module | Version | État |
|---|---|---|
| Autogestion OMEGA AI v2.2 | 2.2 | Prêt (local) |
| Génération gratuite optimisée (MusicOrb, Jam Jam) | 1.0 | Prêt local ; génération réelle = serveur Kit1 |
| Orshot | 1.0 | Prêt local ; clé Orshot = serveur Kit1 |
| Connecteur Canva | 1.0 | Prêt local ; Canva Connect = serveur Kit1 |
| Kit2 comme assistant gratuit (bridge v1.0.3) | 1.0.3 | Prêt local ; route `/api/kit2/tasks` = serveur Kit1 |
| Connecteurs gratuits (97 clients, 91 services) | 1.0.0 | Prêt local ; 28 clés gratuites = serveur Kit1 |

## Chiffres du build

- **16 sites** (registre `registre-unifie-16-connecteurs.json`), conducteur OMEGA AI.
- **180 options inventoriées** (89 d'origine + 91 connecteurs), couverture 100 %,
  0 trou, 0 doublon (calibration v2.2, 38/38).
- **97 clients connecteurs gratuits** : musique-video 21, images-design 24,
  savoir-utilitaires 30, social-productivite 22.
- **91 services uniques** (6 en double implémentation : openverse, musicbrainz,
  nasa, wikipedia, hacker-news, itunes) — **63 utilisables sans clé**,
  **28 avec clé/token gratuit côté serveur**, **2 bloqués pour une nouvelle
  activation** (Last.fm : clé réservée Pro depuis le 1er déc. 2026 ;
  Pexels : nouvelles clés en pause).
- **14/16 sites spécialistes** de connecteurs (wb1 en secondaire seulement —
  frankfurter, coingecko ; omega-ai : aucun, nasa rattaché à Bunkers).
- **Tests : 12 suites, 0 réseau, 0 clé.** Voir `BUILD.md` pour les totaux exacts
  et `test-global.sh` pour tout relancer.

## Fichiers

- `README.md` — ce manifeste.
- `BUILD.md` — journal du build : fichiers, commits, tests, vérifications en direct, blocages.
- `registre-unifie-16-connecteurs.json` — registre unifié (16 sites + connecteurs
  + modules + dépendances backend). Généré par `scripts/generer-registre-unifie.js`
  (ne pas éditer à la main).
- `test-global.sh` — lance les 12 suites de tests.
- `scripts/integrer-connecteurs.js` — intègre les connecteurs dans l'autogestion
  (registre-16.json, inventaire-options.json, routeur-v2.js, connecteurs-gratuits.json).
- `scripts/generer-registre-unifie.js` — régénère le registre unifié.
- `push-ready-r3r/` — ce qui est bloqué en 403 sur `r3rproduction` + ce qui dépend
  du backend (Kit1), avec les specs exactes. Rien de simulé, rien d'inventé.

## Règles (décisions de Steve, inchangées)

- Aucune information manquante inventée (section vide).
- Aucun compte créé, rien dépensé, aucune clé en clair.
- Organique seulement pour l'instant : pas de publicité Meta payante, pas de
  moyen de paiement ajouté.
- Les vetos absolus restent : retraits NDAX, kill switch, journalisation,
  ouverture de WB1 aux clients, KYC/AML, verrouillage PIN.
- La génération réelle (MP3/JPG/MP4, hyper-mastering) reste bloquée tant que le
  backend (Kit1) ne livre pas les routes `/api/omega/*`.

## Vérification

```sh
sh test-global.sh        # 12 suites, zéro réseau, zéro clé
node scripts/integrer-connecteurs.js --verifier   # contrôle sans rien modifier
```
