# push-ready-r3r — SPEC : ce qui est bloqué en 403 (r3rproduction)

**Date : 8 déc. 2026. Contexte :** l'application GitHub ne peut pas écrire dans
l'organisation `r3rproduction` (HTTP 403). Les fichiers ci-dessous sont prêts en
local ; ils doivent être téléversés **par navigateur** (github.com, un dépôt à la
fois) ou par la session GitHub de Kit, comme les chantiers précédents.
**Ne rien pousser par un autre moyen sans décision de Steve.**

## 1. Paquets déjà prêts (chantier autogestion v2.2)

Dans `../autogestion-omega-16/push-ready-r3r/` (un dossier par site) :

| Dossier local | Dépôt cible | Contenu |
|---|---|---|
| `push-ready-r3r/stevefame/` | `r3rproduction/stevefame` | module assistant + note d'intégration |
| `push-ready-r3r/famestyle/` | `r3rproduction/famestyle` | module assistant + note d'intégration |
| `push-ready-r3r/chikas/` | `r3rproduction/chikas` | module assistant + note d'intégration |
| `push-ready-r3r/elpadredelacornus/` | `r3rproduction/elpadredelacornus` | module assistant + note d'intégration |
| `push-ready-r3r/kingcognacbear/` | `r3rproduction/kingcognacbear` | module assistant + note d'intégration |
| `push-ready-r3r/ftn/` | `r3rproduction/ftn` | module assistant + note d'intégration |

**Vérification après chaque téléversement :** site en 200
(`https://r3rproduction.github.io/<site>/`) + contenu distant vérifié
(`assets/js/fame-assistant-gratuit.js` en 200). Les portails Chikas et F.T.N.
ont aussi des correctifs (retrait boîtes de connexion, doublons) prêts en local,
toujours bloqués en 403 — voir `../autogestion-omega-16/push-ready-r3r/` et les
dossiers `../15-sites/`.

## 2. Nouveau (build écosystème complet, 8 déc. 2026)

Les connecteurs gratuits rattachés aux sites `r3rproduction` ne sont **pas**
déployés sur les sites : ce sont des modules OMEGA AI côté conducteur
(`thefamecorporation/omega-ai`). Aucun fichier à téléverser sur les dépôts
`r3rproduction` pour les connecteurs eux-mêmes. Le registre unifié
(`../ecosysteme-complet/registre-unifie-16-connecteurs.json`) et
`../autogestion-omega-16/connecteurs-gratuits.json` sont poussés via
`thefamecorporation/omega-ai` (écriture OK).

## 3. Nettoyage restant (après vérification du nouveau XchanGe)

- Effacer l'ancien site XchanGe sur `r3rproduction.github.io/xchange` une fois
  le nouveau XchanGe vérifié en 200 sur `thefamecorporation.github.io/xchange/`
  (déjà en ligne — à re-vérifier dans BUILD.md).
- Ne pas effacer l'ancien portail Steve Fame sur `thefamecorporation.github.io`
  (déjà effacé le 8 déc. 2026, adresse en 404 — vérifié).

## 4. Pour débloquer l'écriture GitHub (action Steve / Kit1)

(Re)sélectionner `chikas` et `ftn` — et vérifier `stevefame`, `famestyle`,
`elpadredelacornus`, `kingcognacbear` — en écriture dans l'installation de
l'application GitHub pour l'organisation `r3rproduction`. Tant que ce n'est pas
fait, tout push sur ces dépôts reste en 403.
