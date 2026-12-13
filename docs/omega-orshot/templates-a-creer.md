# Modèles Orshot à créer dans Studio (Steve)

Orshot ne génère pas à partir de rien : il **rend un modèle** que Steve dessine une fois
dans Orshot Studio (éditeur visuel, style Figma — import possible depuis Canva ou Figma).
Chaque modèle devient un endpoint : `POST /v1/studio/render` avec `templateId` + `modifications`.
**Aucun `templateId` n'est inventé dans le code** — le pont bloque sans templateId.

## Modèles minimum (plan gratuit, 0 $)

| # | Modèle | Format | Champs dynamiques (`modifications`) | Usage OMEGA AI |
|---|---|---|---|---|
| 1 | Pochette album | Carré 1024×1024, JPG | `titre`, `artiste`, `hero_image` (+ `hero_image.prompt` pour l'image IA) | Pochettes R3R, posts artistes |
| 2 | Post réseaux sociaux | Carré 1080×1080, JPG | `titre`, `texte`, `hero_image`, `logo` | Facebook / Instagram / XchanGe |
| 3 | Affiche / story | Portrait 1080×1920, JPG | `titre`, `texte`, `hero_image` | Stories, affiches de spectacle |
| 4 | Certificat / document | A4, PDF | `nom`, `titre`, `date` | Certificats, documents du label |
| 5 | Clip vidéo modèle | Paysage 16:9 + vertical 9:16, MP4 ≤ 30 s | `titre`, `hero_image`, `texte`, `audio` (piste du modèle) | Clips assemblés (pas de vidéo IA) |

## Règles de nommage des champs

- Une couche texte s'appelle par son id, ex. `titre` ; une image : `hero_image`.
- Image IA sur une couche : `hero_image.prompt` = prompt, `hero_image` = image de repli
  (utilisée si la génération échoue) — 2 crédits IA par image IA.
- Page 2+ d'un modèle multi-pages : préfixe `page2@`, ex. `page2@titre`.

## Étapes (Steve, dans Orshot Studio)

1. Créer un compte gratuit sur https://orshot.com/signup (sans carte).
2. Créer les 5 modèles ci-dessus (ou moins pour commencer : la pochette d'abord).
3. Noter chaque `templateId` (visible dans Studio, panneau Automate > API).
4. Donner les `templateId` à Kit1 pour la configuration du Worker
   (route `GET /api/omega/orshot/templates`).
5. Tester chaque modèle avec un rendu manuel dans Studio avant de brancher OMEGA AI.

## Coût d'un test complet (plan gratuit)

- 5 modèles × 1 rendu image = 5 crédits de rendu ; 1 image IA = 2 crédits IA ;
  1 clip modèle de 10 s = 10 crédits de rendu. Total ≈ 15 crédits de rendu + 2 IA.
