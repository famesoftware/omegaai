# Autogestion de l'écosystème via OMEGA AI — Spécification v2.2

**Date :** 8 décembre 2026 — **Version :** 2.2 (v2.0 autogestion, v2.1 calibration, v2.2 assistants gratuits)
**Décision de Steve (8 déc. 2026) :** « Je veux que l'écosystème complet s'autogère
via OMEGA AI et que chacun des sites soit construit comme des assistants à OMEGA AI,
ayant chacun leurs tâches propres, et que tout soit fait en background par les 16
sites eux-mêmes — exemple : recherche en ligne, créations d'images, d'audios et de
vidéos, mastering d'audios, etc. »
**Précision de Steve (8 déc. 2026) :** « toutes les tâches de toutes les options
disponibles dans l'écosystème puissent s'autogérer et se répartissent toutes les
tâches, avec une calibration parfaitement synchronisée ultimement. »
**Précision de Steve (8 déc. 2026) :** « on pousse et on met des assistants AI
gratuits disponibles sur les 16 sites en background pour les aider à accomplir
toutes les tâches des options de l'écosystème complet, mise à jour now. »

## 0. Changement de décision — à lire en premier

Le 7 déc. 2026, Steve avait décidé 15 cœurs égaux, OMEGA AI un cœur parmi 15, sans
chef et sans point de passage (`specs/15-sites-assistants-synchronises.md` §0).
Le 8 déc. 2026, Steve décide l'inverse pour l'orchestration : **OMEGA AI est le
conducteur, les 16 sites sont ses assistants**. La présente spécification applique
la décision du 8 déc. 2026, qui remplace celle du 7 déc. **pour l'orchestration
uniquement**. Ce qui ne change pas :

- chaque site garde **sa spécialité unique** (une seule par site, zéro doublon) ;
- aucun site ne dépend d'OMEGA AI pour **afficher son propre contenu** ;
- les **vétos absolus** restent (retraits NDAX, kill switch, journalisation,
  ouverture WB1 aux clients, KYC/AML, verrouillage PIN) ;
- la génération réelle reste **bloquée** tant que le backend ne livre pas les routes ;
- si une information manque, la section reste **vide** (aucune donnée inventée) ;
- organique seulement pour l'instant (aucune publicité Meta payante, aucun paiement
  ajouté sans décision explicite de Steve).

## 1. Architecture

```
                    Steve (compte créateur, décisions, vetos)
                                   │
                    ┌──────────────▼──────────────┐
                    │  OMEGA AI — CONDUCTEUR      │
                    │  reçoit · classe · route ·  │
                    │  suit · vérifie · escalade  │
                    └──────┬──────────────┬───────┘
                           │ file partagée (tâches, journal)
              ┌────────────┴───┬─────────┴────────────┐
        16 ASSISTANTS, un par site, chacun sa spécialité
   Fame Software · The Fame Corporation · R3R Production · Steve Fame
   Relay · MarketPulse · Business Ultimum · Bunkers OS Zeta · WB1
   Fame Style · Chikas · El-Padré de la Cornus · King Cognac Bear · F.T.N.
   XchanGe (16e site, réseau social)
              └────────────┬───────────┴────────────┘
        Assistants AI gratuits (6 moteurs, sans clé, sans dépense)
        OMEGA ask · LibreTranslate · Wikipédia · Wikidata · DuckDuckGo
        · résumeur local — un assistant par site, en background (60 s)
              └────────────┬───────────┴────────────┘
        Serveur Cloudflare (mesure + file D1 + génération — Kit1, à venir)
```

- **Une seule file.** Toutes les tâches vivent dans une seule file partagée
  (`file-taches.js`, localStorage en navigateur, mémoire sous Node ; demain, miroir
  D1 sur le serveur — voir `spec-serveur-autogestion.md`). Aucun site n'a sa
  propre file séparée.
- **Un seul propriétaire par tâche.** Le routeur désigne un seul site spécialiste.
  Les autres sites ne sont consultés qu'en lecture seule.
- **Le conducteur ne génère rien lui-même.** Une demande de génération devient
  une tâche `mode: serveur`, créée puis BLOQUÉE avec sa route manquante.
- **Mode dégradé sans OMEGA AI :** chaque site garde sa file locale et continue
  ses tâches propres ; à son retour, OMEGA AI se resynchronise depuis le journal.
  Sans onglet ouvert, rien ne tourne côté client (voir §5).

## 2. Les 16 sites et leurs tâches propres

Détail complet : `registre-16.json`. Résumé :

| # | Site | Spécialité unique | Tâches propres (exemples) |
|---:|---|---|---|
| 1 | Fame Software | Catalogue des 6 applications | Prix, versions, connecteurs (300), version auto, auto-sync |
| 2 | The Fame Corporation | Vitrine du groupe | Vision, feuille de route, arbitrage cohérence prix/chiffres |
| 3 | R3R Production | Label, 6 artistes ensemble | Sorties, catalogue MP3, photos des 6 artistes |
| 4 | Steve Fame | Artiste fondateur | Booking, discographie 504 chansons, spectacles, pochettes |
| 5 | Relay | Communication unifiée | Messages tous canaux, diffusion des publications organiques |
| 6 | **OMEGA AI (conducteur)** | **Dialogue, raisonnement, orchestration** | Classer, router, suivre, synthétiser, escalader |
| 7 | MarketPulse | Marchés et trading | Cours 60 s, simulation, encadrement des ordres |
| 8 | Business Ultimum | Gestion d'entreprise | Devis, factures, clients, projets, abonnements |
| 9 | Bunkers OS Zeta | Sécurité + **recherche en ligne** | Bouclier, sources vérifiées, surveillance des 16 sites |
| 10 | WB1 | Finances côté client | Comptes, dépôts en attente, cartes à venir |
| 11 | Fame Style | Artiste Fame Style | Discographie 27 chansons, chiffres Spotify, remixes |
| 12 | Chikas | Artiste Chikas (IA) | EP FUSION PURE, paroles, lecteur 45 tours |
| 13 | El-Padré de la Cornus | Artiste El-Padré | Album Zone du Gourou, 16 titres à retrouver |
| 14 | King Cognac Bear | Artiste King Cognac Bear | 2 singles, chiffres YouTube |
| 15 | F.T.N. | Groupe rock/métal | 3 albums, 31 titres, formation |
| 16 | XchanGe | Réseau social | Badges (6), identifiants bloqués/vérifiés, fil par badge, traduction FR/EN |

## 3. Tâches demandées par Steve — routage et mode

| Demande de Steve | Type | Spécialiste | Mode | État |
|---|---|---|---|---|
| Recherche en ligne | `recherche-en-ligne` | Bunkers OS Zeta | local | Exécutable en background (Wikipédia, DuckDuckGo, Wikidata gratuits) |
| Création d'images (JPG) | `creation-image` | OMEGA AI | serveur | **BLOQUÉ** — `/api/omega/generate` 404 (aperçu BETA seul en direct, sans stockage) |
| Création d'audios (MP3) | `creation-audio` | OMEGA AI | serveur | **BLOQUÉ** — `/api/omega/generate` 404 |
| Création de vidéos (MP4) | `creation-video` | OMEGA AI | serveur | **BLOQUÉ** — `/api/omega/generate` 404 |
| MP3 + JPG + MP4 en même temps | `creation-combinee` | OMEGA AI | serveur | **BLOQUÉ** — 3 sous-tâches créées, toutes bloquées |
| Hyper-mastering d'audios | `mastering-audio` | OMEGA AI | serveur | **BLOQUÉ** — `/api/omega/master` 404 |
| Publications | `publication-sociale` | Relay (+ R3R) | local | Préparation en background, diffusion organique 10 h |
| Vérifications (liens, sites) | `analyse-lien`, `surveillance-sites` | Bunkers OS Zeta | local | Background quotidien 09 h |
| Mises à jour de contenu | `contenu-site` | Site concerné | local | Background |
| Badges et identifiants XchanGe | `badge-verification`, `compte-xchange` | XchanGe | local | Background (vérification par le compte créateur) |
| Traduction FR/EN | `traduction-xchange` | XchanGe | local | LibreTranslate gratuit, original toujours affiché |

## 4. Calibration ultime (v2.1) — chiffres vérifiés par `tests/test-calibration.js`

- **89 options** inventoriées (`inventaire-options.json`), **89/89 couvertes = 100 %**,
  0 trou, 0 doublon, 0 fréquence invalide → système déclaré **synchronisé**.
- **16/16 sites** couverts ; **50+ types** de tâches ; un seul spécialiste par type.
- Fréquences : 60 s (cours, PIN) · 1 min (pubs XchanGe) · 15 min (sessions serveur)
  · 1 h (déconnexion sans utilisation) · 09 h (balayage quotidien) · 10 h
  (publication organique) · à chaque chargement (visiteurs, version, auto-sync, fil).
- Ordre de balayage quotidien : Bunkers (sécurité) → MarketPulse (argent) → WB1
  → Fame Software → The Fame Corporation → R3R → Relay → OMEGA AI →
  Business Ultimum → Steve Fame → 5 portails artistes → XchanGe.
- Modes : 65 options exécutables en local, 24 options serveur (comptées, pas cachées).

## 5. Background — ce qui tourne vraiment, et ce qui ne tourne pas

- **Tourne dès maintenant (onglet ouvert) :** minuteur 60 s par site
  (`assistants-gratuits.js`, `demarrer(site, file, routeur)`) — le site prend sa
  prochaine tâche, l'enrichit avec les moteurs gratuits, l'exécute, la marque
  `fait` (à vérifier en direct ensuite).
- **Ne tourne pas quand le navigateur est fermé.** Les pages GitHub Pages sont
  statiques : aucun worker ne tourne sans onglet ouvert. Le vrai background 24/7
  exige le Worker Cloudflare + file D1 + cron (Kit1) — voir
  `spec-serveur-autogestion.md`. Cette limite est dite ici, pas cachée.
- **Escalade :** après 3 échecs, ou quand OMEGA AI ne peut pas aider, ou quand
  l'utilisateur clique « Parler à un humain », la tâche passe en `escalade`
  vers Steve (compte créateur).

## 6. Assistants AI gratuits (v2.2)

6 moteurs, 0 $ dépensé, 0 clé, 0 compte : OMEGA ask (Workers AI, déjà en direct),
LibreTranslate (public, repli sur 3 serveurs), Wikipédia (REST API), Wikidata
(SPARQL), DuckDuckGo (Instant Answer), résumeur local (hors ligne). Un assistant
par site (`assistants-gratuits.js`, `assistantPourSite(slug)`), même moteurs,
spécialité propre. Aucune donnée privée envoyée : seuls le texte de la tâche et
la question sont envoyés aux services publics. Tests : 22/22 (fetch simulé,
aucun appel réseau réel).

## 7. Push (8 déc. 2026, v2.2 — vérifié en direct)

- `thefamecorporation/omega-ai`, commit `fcef8cd0` : `docs/autogestion-omega-16/` (système
  complet) + `assets/js/fame-autogestion/` (routeur-v2, file-taches, omega-conducteur,
  calibration, assistants-gratuits) ; commit `903b98e` : `assets/js/fame-assistant-gratuit.js`.
  Interface OMEGA AI non touchée (console de chat simple conservée).
- `thefamecorporation/xchange`, commits `1d8a8f5` (modules JS) et `8118fb9` (index.html
  branché : assistants gratuits démarrés en background, minuteur 60 s, après
  `omega-assistant.js`). Vérifié en direct : site en 200, module en 200 sur Pages.
- `assets/js/fame-assistant-gratuit.js` dans les 10 dépôts `thefamecorporation`
  (vérifié par l'API GitHub, 200 sur les 10). Branché (démarré) seulement sur
  XchanGe : sur les 9 autres sites, le module est présent mais pas encore branché
  (une ligne `<script>` à ajouter — Kit1/Steve).
- Bloqué 403 (`r3rproduction`) : paquets prêts dans `push-ready-r3r/` (module
  assistant + note d'intégration, un dossier par site) — à téléverser par navigateur.
- Backend (Kit1) : `spec-serveur-autogestion.md` — 14 routes, dont `/api/tasks`,
  `/api/omega/generate`, `/api/omega/master`, `/api/accounts/refresh`,
  `/api/devices/register`, `/api/accounts/role`, `/api/visitors/*`, `/api/xchange/*`.

## 8. Tests

`node tests/test-autogestion.js` — 43/43 · `node tests/test-calibration.js` — 38/38 ·
`node tests/test-assistants-gratuits.js` — 22/22. **Total : 103/103.**
Un bug réel trouvé et corrigé pendant les tests : la classification d'une demande
combinée (« MP3, JPG et MP4 en même temps ») choisissait « image » au lieu de
« création combinée » — la détection combinée passe désormais avant les formats
seuls (`routeur-v2.js`, `classerDemande`).

## 9. v2.2 — Connecteurs gratuits (8 déc. 2026, build écosystème complet)

91 services gratuits (97 clients) intégrés comme assistants des tâches propres
des 16 sites : `connecteurs-gratuits.json`, champ `connecteurs` par site dans
`registre-16.json`, 91 options `connecteur-gratuit` dans l'inventaire (180 au
total), type `connecteur-gratuit` (par site) dans `routeur-v2.js`. Génération :
`../ecosysteme-complet/scripts/integrer-connecteurs.js`. Tests des clients :
`../omega-connecteurs-gratuits/tests/` (441 tests au total sur les 4 dossiers).
