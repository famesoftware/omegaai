# Amélioration totale de l'écosystème The Fame Corporation

**Date :** 7 décembre 2026
**Demande de Steve :** améliorer l'écosystème complet, totalement.
**Méthode :** lecture seule des trois rapports existants et des sites en ligne tels qu'analysés le 7 déc. 2026. Rien n'a été modifié, rien déployé, aucun dépôt GitHub touché, aucune dépense.
**Rapports sources :**
- `analyse-15-sites-2026-12-07.md` — analyse des 15 sites, 12 recommandations concrètes
- `omega-ai-generation-mp3-jpg-mp4.md` — plan de génération OMEGA AI (MP3 / JPG / MP4 / Hyper-Mastering)
- `deblocage-restrictions-ecosysteme.md` — plan de déblocage, compte créateur seulement
- Le plan de calibration des 300 connecteurs est préparé en parallèle par un autre agent — il n'est pas refait ici, ce plan s'y articule (voir § 8).

---

## 0. État des lieux au 7 décembre 2026 (point de départ vérifié)

Ce qui fonctionne déjà :
- **Les 15 sites répondent en HTTP 200.** Les 5 portails artistes sont en ligne sur `r3rproduction.github.io` (CSS/JS en 200), les 6 applications ont chacune leur adresse propre.
- Audit des liens internes : **134 URL sur 136 en 200** (seules exceptions : `lepointdevente.com`, 403 en `curl` mais accessible en navigateur, et la racine du Worker Cloudflare, 404 normale pour une API).
- OMEGA AI est présenté partout comme le cœur de l'écosystème ; la navigation « Nos portails » est cohérente sur la plupart des pages.
- Serveur Cloudflare principal en ligne (v1.3.41) ; capacités OMEGA AI : 5 / 7 en direct.
- Publications organiques quotidiennes en alternance FR/EN en place (concept 1 « Les 6 artistes » lancé en organique le 6 déc. ; décision de Steve : rester en organique seulement pour l'instant, pas de publicité Meta payante).
- Spectacle confirmé : samedi 12 déc. 2026, Bar Hôtel Victoria, Joliette, 20 h 30 – 23 h 00.

Ce qui ne fonctionne pas encore, ou se contredit :
- **Connecteurs : 6 en place vérifiés** sur la page Fame Software, section Multi-connecteurs (6 entrées en ligne, sans nom affiché — seulement « ? »), soit **6 / 57** (51 manquants pour 57) et **294 manquants pour l'objectif de 300**. Les totaux 57 et 300 n'apparaissent nulle part sur la page ; l'hyper-liaison entre connecteurs n'y est pas démontrée.
- **Prix et chiffres contradictoires** entre pages (grille MP3 à deux versions, auditeurs Fame Style en trois chiffres, F.T.N. 40 singles contre 3 albums / 31 titres, MarketPulse « branchée » et « non branchée » sur la même page).
- **Aucun paiement branché nulle part** : PayPal MP3 « bientôt disponible », WB1 « aucun paiement accepté », abonnements Business Ultimum et Bunkers OS non ouverts.
- **OMEGA AI ne génère rien aujourd'hui** : console de chat seulement ; chansons et vidéo annoncées « à venir ». Prix vidéo affiché (0,99 $/min) intenable : coût fournisseur 3,00–7,20 $/min.
- **Sections vides** sur El-Padré, King Cognac Bear, F.T.N. ; deux gabarits d'artistes coexistent (riche ~108–137 Ko, minimal ~10 Ko).
- **Sans JavaScript, les 6 applications n'affichent quasiment rien** ; la double vérification PIN n'est pas encore activée côté serveur ; App Connect est absent de toutes les pages alors qu'il figurait dans l'infographie du 5 déc.

---

## 1. Vision cible

**Un écosystème où chaque page dit la même chose, chaque bouton fait ce qu'il promet, et chaque fonction annoncée existe vraiment.**

Concrètement, à l'arrivée :
1. **Une seule vérité par chiffre et par prix**, avec une date de relevé, affichée partout de la même façon.
2. **Aucune section vide, aucun bouton mort** : ce qui est annoncé est disponible, ce qui ne l'est pas est retiré ou daté.
3. **OMEGA AI génère vraiment** MP3, JPG et MP4, masterise l'audio, et le bouton Téléchargement (entre Copier et FR) livre le fichier.
4. **On peut payer** : MP3, générations OMEGA AI, abonnements — un seul parcours de paiement, le même partout.
5. **300 connecteurs, nommés, hyper-reliés et calibrés**, avec un état en direct qui affiche des noms, pas des « ? ».
6. **Le compte créateur de Steve est sans restriction** (quotas, débit, filtres OMEGA AI levés), **journalisé**, avec alertes de dépense — et rien de ce qui touche à l'argent des autres, à la loi ou à la sécurité n'est jamais levé, même pour lui.
7. **Une présence quotidienne** en organique, en alternance FR/EN, qui amène du trafic vers les 5 nouveaux portails.

**Principes qui ne changent pas :**
- Si une information est manquante, la section reste vide, sans texte de remplissage (règle de Steve).
- Aucune affirmation non sourcée reprise en publicité (DJ Khaled, iHeartRadio, SXSW, Atlantic Records, formation F.T.N. avec Jason Newsted et Dave Grohl : à confirmer avant toute communication externe).
- Kit s'occupe des 5 portails artistes ; Kit1 s'occupe des 10 sites actifs, de l'accueil et du backend (dont OMEGA AI et le Worker Cloudflare), sauf décision contraire de Steve.
- Le déblocage des restrictions vaut uniquement pour le compte créateur vérifié — jamais pour tout le monde (voir le plan de déblocage, § 5 : retraits NDAX, kill switch, journalisation, ouverture de WB1 aux clients, KYC/AML, verrouillage PIN).

---

## 2. Feuille de route en 4 phases

| Phase | Contenu | Horizon suggéré |
|---|---|---|
| **Phase 0 — Fondations** | Activer la double vérification PIN côté serveur ; clarifier MarketPulse en une seule version ; corriger le prix vidéo OMEGA AI ; harmoniser la grille MP3 ; préciser les devises | Avant tout lancement payant |
| **Phase 1 — Confiance** | Une seule source de vérité par chiffre ; compléter ou retirer les sections vides ; contenu statique sans JavaScript ; noms des connecteurs affichés ; « Nouveautés » à jour | Semaines suivantes |
| **Phase 2 — Revenus** | Brancher le paiement MP3 ; brancher la génération OMEGA AI dans l'ordre JPG → MP3 → Hyper-Mastering → MP4 ; paiement des générations ; bouton Téléchargement | Après la Phase 0, dans cet ordre |
| **Phase 3 — Croissance** | Calibration 6 → 57 → 300 connecteurs hyper-reliés ; publications organiques quotidiennes ; bêta-testeurs 6/100 → recrutement ; spectacle du 12 déc. exploité | En continu |
| **Phase 4 — Échelle** | Relay (serveur OAuth), Business Ultimum multi-utilisateurs, Bunkers OS vente, WB1 dossier d'agrément — uniquement quand les prérequis légaux et techniques sont remplis | Plus tard, jamais en contournant les blocages légaux |

> **Règle d'ordre :** on ne lance rien de payant tant que la Phase 0 n'est pas faite. Vendre une vidéo à 0,99 $/min qui coûte 3,00–7,20 $/min, ou un MP3 dont le paiement n'est pas branché, fait perdre de l'argent ou de la confiance à chaque vente.

---

## 3. Améliorations par thème

### 3.1 Cohérence des prix et des chiffres

#### A1 — Une seule grille tarifaire MP3 partout — **P1**
- **Problème :** deux versions coexistent. Fame Style et F.T.N. affichent une grille détaillée (album 2 titres 0,79 $, 3 titres 1,19 $, 4 titres 1,59 $, 5 titres 1,79 $), alors que R3R Production, El-Padré et King Cognac Bear affichent « album 2–5 titres : 1,79 $ ». Un album de 2 titres coûte donc 0,79 $ sur un portail et 1,79 $ sur un autre.
- **Solution :** Steve choisit une seule grille et l'applique aux 6 artistes + à la page R3R Production, avec la devise ($ CA) sur chaque prix.
- **Impact :** fin des plaintes de clients qui comparent deux portails ; prix crédibles.
- **Effort :** faible (texte seulement, 7 pages).
- **Responsable suggéré :** Steve (choix) + Kit (5 portails) + Kit1 (R3R Production, The Fame Corporation).
- **Indicateur :** 0 écart de prix pour un même panier entre deux portails ; grille identique sur 7 pages.

#### A2 — Devises et totaux annuels expliqués partout — **P1**
- **Problème :** la plupart des prix des applications sont en « $ » sans préciser $ CA ou $ US (seuls Business Ultimum et Bunkers OS indiquent $ US ; WB1 indique $ CA sur sa propre page seulement). Les totaux annuels ne correspondent pas à 12 × le mensuel (ex. Relay Solo 4,99 $/mois → 47,88 $/an) sans explication.
- **Solution :** « $ CA » ou « $ US » sur chaque prix des 6 applications, et une ligne qui explique les annuels (2 mois offerts, ou autre règle — à confirmer par Steve).
- **Impact :** un visiteur sait ce qu'il paie, dans quelle devise, sans surprise.
- **Effort :** faible.
- **Responsable suggéré :** Kit1 (portails + applications).
- **Indicateur :** 100 % des prix affichés portent une devise ; chaque total annuel est expliqué ou recalculé.

#### A3 — Une seule source de vérité par chiffre d'artiste, avec date de relevé — **P1**
- **Problème :** Fame Style : 1 428 / 1 368 / 1 502 auditeurs mensuels ; « Faith to Black » 17 719 contre 17 122 écoutes ; YouTube 1 710 contre 1 733 vues. Steve Fame : 70 contre 68 auditeurs. King Cognac Bear : 1 auditeur contre « non mesurables ». F.T.N. : 40 singles, aucun album (R3R) contre 3 albums, 31 titres (portail) ; 44 contre 45 vidéos ; 31 titres contre « 32 titres en écoute gratuite sur 34 titres du lecteur » (même page). Steve Fame : 504 chansons, puis « 312 des 499 titres » (même page).
- **Solution :** une fiche de référence par mesure (auditeurs Spotify, écoutes, vues YouTube, nombre de titres), avec la date du relevé et la source ; les relevés les plus récents font foi (ceux du 5 déc. 2026 pour Fame Style). Corriger les pages R3R Production et The Fame Corporation en conséquence. Ne pas inventer les données manquantes (16 titres de Zone du Gourou sur 20, titres complets des albums/singles de Fame Style).
- **Impact :** l'écosystème cesse de se contredire ; les chiffres deviennent citables en publicité.
- **Effort :** moyen (relevés + corrections sur plusieurs pages).
- **Responsable suggéré :** Steve (fournit / valide les relevés) + Kit (5 portails) + Kit1 (R3R, TFC, Steve Fame).
- **Indicateur :** 0 chiffre divergent pour une même mesure entre deux pages ; chaque chiffre porte sa date de relevé.

#### A4 — MarketPulse : une seule version de l'état NDAX — **P1**
- **Problème :** la même page dit que la connexion NDAX est « branchée (test) » avec un ordre test réel de 5 $ en attente, et que la connexion est « non branchée », qu'« aucune connexion technique active » n'existe et que « l'exécution est bloquée pour tous les clients ».
- **Solution :** établir l'état réel, l'écrire en une seule version sur la page, retirer les mentions contradictoires ; ne pas communiquer sur l'ordre test de 5 $ tant que l'état n'est pas établi.
- **Impact :** condition de confiance minimale avant tout déblocage de trading ; évite une communication client fausse.
- **Effort :** faible (vérification + texte), mais bloquant pour tout le reste de MarketPulse.
- **Responsable suggéré :** Steve (confirme l'état réel) + Kit1.
- **Indicateur :** 1 seule version de l'état sur la page ; ordre test de 5 $ confirmé en attente ou retiré.

#### A5 — Aligner les messages sur les paiements WB1 — **P1**
- **Problème :** trois versions coexistent : tarifs WB1 présentés comme une offre sur les portails, page The Fame Corporation qui parle de paiements « par PayPal ou par facture KOHO FINANCIAL », page WB1 qui affirme qu'aucune inscription n'est ouverte et qu'aucun paiement n'est accepté pour l'instant.
- **Solution :** choisir une version et l'appliquer partout : aujourd'hui, la version vraie est celle de la page WB1 (aucun paiement accepté pour l'instant). Retirer ou dater les deux autres.
- **Impact :** aucun visiteur ne tente de payer pour un service fermé.
- **Effort :** faible.
- **Responsable suggéré :** Kit1.
- **Indicateur :** 1 seul message sur les paiements WB1 sur toutes les pages.

#### A6 — Corriger les prix OMEGA AI avant le lancement — **P1**
- **Problème :** vidéo affichée à 0,99 $/min alors que le coût fournisseur est de 3,00 $ (Lite 720p) à 7,20 $ (Fast 1080p) par minute — perte de 2 à 6 $ par minute vendue. Aucun prix affiché pour les images JPG. Le mastering (coût fournisseur ~2,40–3,00 $ CA par piste) ne peut pas être inclus dans Pro à 1,99 $/mois.
- **Solution :** valider les prix proposés dans le plan OMEGA AI : clips vidéo 0,99 $ à 2,99 $ selon durée/son/résolution (5 s 720p muet 0,99 $, 5 s avec son 1,49 $, 10 s avec son 2,49 $, 10 s 1080p 2,99 $, 30 s 6,99 $) ; JPG standard 0,49 $, HD 0,99 $ ; mastering 4,99 $ (MP3) / 5,99 $ (WAV 16-bit) / 6,99 $ (WAV 24-bit HD) par piste, aperçu 30 s gratuit ; Pro 1,99 $/mois avec 5 chansons, 10 images et 1 clip 5 s inclus. Corriger le portail Fame Software en conséquence avant d'ouvrir au public.
- **Impact :** chaque vente devient bénéficiaire au lieu de déficitaire.
- **Effort :** faible (décision + texte), mais décision bloquante.
- **Responsable suggéré :** Steve (valide les prix) + Kit1 (portail).
- **Indicateur :** marge positive sur chaque type de génération vendu ; prix du portail = prix du plan.

#### A7 — Bunkers OS : un seul nom, une seule adresse — **P2**
- **Problème :** `/bunkers-os` renvoie 404 ; la bonne adresse est `/bunkers-os-zeta`. Le nom varie entre « Bunkers OS » et « Bunkers OS Zeta ».
- **Solution :** nommer partout « Bunkers OS Zeta », éviter toute référence à `/bunkers-os`, et (si possible côté GitHub Pages) rediriger l'adresse courte vers la bonne.
- **Impact :** plus aucun visiteur perdu sur une 404 en devinant l'adresse.
- **Effort :** faible.
- **Responsable suggéré :** Kit1.
- **Indicateur :** 0 référence à `/bunkers-os` ; 0 page 404 pour une adresse devinée.

#### A8 — Clarifier App Connect — **P2**
- **Problème :** App Connect figure dans l'infographie de l'écosystème du 5 déc. 2026 mais est absent de toutes les pages (aucune occurrence du terme). Personne ne sait si c'est une application, une couche de connexion, ou un projet abandonné.
- **Solution :** Steve tranche : soit App Connect devient une section expliquée (ce qu'il relie, son état), soit il est retiré de l'infographie.
- **Impact :** l'écosystème annoncé correspond à l'écosystème réel.
- **Effort :** faible (décision + texte / image).
- **Responsable suggéré :** Steve (tranche) + Kit1.
- **Indicateur :** App Connect est expliqué quelque part, ou absent partout y compris de l'infographie.

### 3.2 Contenu : sections vides et gabarits inégaux

#### B1 — Un seul gabarit d'artiste, complet ou assumé vide — **P1**
- **Problème :** deux gabarits coexistent : Chikas et F.T.N. (riche, 108–137 Ko, lecteur 45 tours, compteurs), Fame Style (moyen, 34 Ko), El-Padré et King Cognac Bear (minimal, ~10 Ko, sections vides). L'expérience visiteur est très inégale d'un artiste à l'autre.
- **Solution :** aligner El-Padré et King Cognac Bear sur le gabarit riche quand les données existent, sinon retirer les titres de sections sans contenu (plutôt que de laisser des titres vides). Ne remplir que si Steve fournit les données manquantes : 16 titres de Zone du Gourou sur 20, photo de King Cognac Bear, liens Spotify/YouTube cliquables, biographie de Fame Style.
- **Impact :** chaque portail donne la même impression de finition, quel que soit l'artiste.
- **Effort :** moyen (Kit, 5 portails — son périmètre).
- **Responsable suggéré :** Kit (5 portails) + Steve (fournit les données manquantes).
- **Indicateur :** 0 titre de section sans contenu sur les 5 portails ; les 5 portails ont le même niveau de gabarit.

#### B2 — R3R Production : « Nos portails » complet — **P1**
- **Problème :** la section « Nos portails » de R3R Production ne liste que 3 portails (Fame Software, The Fame Corporation, Steve Fame) — les 5 portails artistes n'y figurent pas, contrairement aux pages Fame Software et The Fame Corporation. La section « Liens » affiche « Portail : vérification… » (texte d'attente JavaScript figé sans JS).
- **Solution :** lister les 9 portails partout, avec les liens vers `r3rproduction.github.io` pour les 5 artistes ; retirer le texte « vérification… » ou le remplacer par le statut réel.
- **Impact :** le label renvoie vers tous ses artistes, pas seulement trois portails.
- **Effort :** faible.
- **Responsable suggéré :** Kit1 (R3R Production).
- **Indicateur :** 9 portails listés sur les 3 pages (Fame Software, TFC, R3R) ; 0 texte d'attente figé.

#### B3 — « Nouveautés » à jour sur toutes les pages — **P2**
- **Problème :** dernière entrée le 3 déc. 2026 (« Mon compte ») sur toutes les pages. La mise en ligne des 5 portails sur `r3rproduction.github.io` (6 déc.) et les nouveautés du 5 déc. (formation F.T.N., compilations Fame Style Pt.1–3) n'y figurent pas.
- **Solution :** ajouter ces entrées, puis tenir la rubrique à jour à chaque lancement (nouveau connecteur, nouvelle fonction OMEGA AI, nouveau prix).
- **Impact :** un visiteur qui revient voit que l'écosystème bouge.
- **Effort :** faible.
- **Responsable suggéré :** Kit (5 portails) + Kit1 (10 sites).
- **Indicateur :** la rubrique « Nouveautés » mentionne le dernier lancement en date, sur chaque page.

#### B4 — Vérifier les affirmations spectaculaires avant de les communiquer — **P1**
- **Problème :** la page Steve Fame présente sans source nommée un concours DJ Khaled « Are You The One » (gagnant #1), des nominations DJ Khaled, une nomination Atlantic Records, une tête d'affiche à l'iHeartRadio Music Festival 2025 et au SXSW, « Monster ft Nicki Minaj » viral. La formation complète de F.T.N. annoncée le 5 déc. inclut Jason Newsted et Dave Grohl, avec pour seule source « annoncée par Steve ».
- **Solution :** ne pas reprendre ces affirmations en publicité ni dans les nouvelles publications tant qu'elles ne sont pas confirmées par une source indépendante ; les laisser sur la page avec leurs sources actuelles, sans les amplifier.
- **Impact :** évite une publicité mensongère et un risque de réputation.
- **Effort :** faible (discipline éditoriale), mais décision de Steve.
- **Responsable suggéré :** Steve (confirme ou retire) + Kit (publications).
- **Indicateur :** 0 affirmation non sourcée reprise dans une publication ou une publicité.

#### B5 — Contenus manquants : une liste, pas du remplissage — **P2**
- **Problème :** contenus manquants connus : 16 titres de Zone du Gourou sur 20, titres complets des albums/singles de Fame Style, URLs exactes Spotify/YouTube/Instagram/X des artistes, photos, logos et pochettes absents du build local, paroles des 5 titres de Chikas, booking des artistes.
- **Solution :** tenir une liste unique des données manquantes (par artiste, par champ), que Steve complète quand il le peut ; en attendant, les sections restent vides, sans texte de remplissage.
- **Impact :** on sait ce qu'il manque, on ne l'invente pas, on le complète dès qu'il arrive.
- **Effort :** faible.
- **Responsable suggéré :** Steve (fournit) + Kit (tient la liste, complète les portails).
- **Indicateur :** une liste à jour des données manquantes ; 0 information inventée sur les 5 portails.

### 3.3 Paiements et revenus

#### C1 — Brancher le paiement des MP3 — **P1**
- **Problème :** PayPal non branché sur les 6 artistes — aucun achat MP3 n'est possible aujourd'hui, sur aucun portail. Tous les boutons affichent « Paiement bientôt disponible ». 268 MP3 sont pourtant disponibles (Steve Fame), 20/20 pour El-Padré, 31 pour F.T.N.
- **Solution :** brancher PayPal (déjà prévu) ou Stripe sur le parcours d'achat MP3, avec la grille harmonisée (A1) et la devise précisée. Tester l'achat complet avec le compte de Steve avant d'ouvrir.
- **Impact :** premier revenu possible de l'écosystème, sur un catalogue déjà en ligne.
- **Effort :** moyen (branchement paiement + tests).
- **Responsable suggéré :** Steve (compte PayPal/Stripe) + Kit1 (branchement).
- **Indicateur :** 1 achat MP3 test réussi de bout en bout ; 0 bouton « Paiement bientôt disponible » restant une fois branché.

#### C2 — Brancher le paiement des générations OMEGA AI — **P1**
- **Problème :** aucun paiement branché nulle part ; sans paiement, on ne peut vendre que des crédits ajoutés à la main par Steve.
- **Solution :** brancher PayPal ou Stripe, débiter les crédits avant chaque génération / mastering (routes `/api/omega/generate`, `/api/omega/credits`), avec un plafond de dépense par jour et par compte. Voir le plan OMEGA AI, § 6.5 et § 7 étape 9.
- **Impact :** les générations deviennent vendables, sans travail manuel de Steve à chaque vente.
- **Effort :** moyen à élevé (backend + paiement).
- **Responsable suggéré :** Steve (compte de paiement) + Kit1 (backend).
- **Indicateur :** 1 génération payée de bout en bout (commande → débit → fichier → téléchargement).

#### C3 — WB1 : ne pas ouvrir, préparer le dossier — **P3**
- **Problème :** WB1 n'est pas une banque agréée ; aucun dépôt accepté ; fonds chez PayPal, vérification manuelle par Steve ; aucun partenariat bancaire signé ; cartes VISA, intérêts, virements et auto-invest à venir.
- **Solution :** ne rien ouvrir aux clients. Travail autorisé : test du parcours sur le propre dossier de Steve, et préparation du dossier d'agrément (hors de ce plan, avec des conseillers juridiques/bancaires). Ne jamais présenter les tarifs WB1 comme une offre en cours tant que ce n'est pas ouvert (voir A5).
- **Impact :** aucun risque pénal ou financier pour Steve ; WB1 reste un projet, pas une fausse banque.
- **Effort :** élevé (dossier d'agrément, hors Kit/Kit1).
- **Responsable suggéré :** Steve + conseillers (hors Kit).
- **Indicateur :** 0 dépôt client accepté tant que l'agrément n'est pas obtenu ; dossier d'agrément en cours ou planifié.

#### C4 — Business Ultimum et Bunkers OS : ne pas vendre ce qui n'est pas branché — **P2**
- **Problème :** abonnements Executive/Enterprise non ouverts, paiement manuel, comptes multi-utilisateurs non ouverts (Business Ultimum) ; vente non ouverte, aucun achat possible (Bunkers OS).
- **Solution :** ne pas ouvrir la vente tant que le paiement et (pour Business Ultimum) l'isolation des données entre entreprises ne sont pas prouvés. Tester les parcours sur le compte de Steve seulement.
- **Impact :** aucune vente impossible à honorer.
- **Effort :** moyen à élevé (selon le branchement).
- **Responsable suggéré :** Kit1.
- **Indicateur :** 0 abonnement vendu sans encaissement possible ; parcours testés sur le compte de Steve.

### 3.4 OMEGA AI : de la console de chat à la création de fichiers

Le détail est dans le plan OMEGA AI (`omega-ai-generation-mp3-jpg-mp4.md`) — il n'est pas refait ici, il est intégré à ce plan global.

#### D1 — Génération MP3 / JPG / MP4 + Hyper-Mastering, dans l'ordre JPG → MP3 → Hyper-Mastering → MP4 — **P1**
- **Problème :** OMEGA AI est aujourd'hui seulement une console de chat : boîte de message, envoi de fichiers, historique, enregistrement vocal. Aucune génération de fichier n'existe. Chansons et vidéo sont annoncées « à venir ».
- **Solution :** construire le backend dans le Worker Cloudflare existant (`fame-server.thastevefame.workers.dev`) : routes `/api/omega/generate`, `/api/omega/jobs/:id`, `/api/omega/credits`, `/api/omega/master`, bucket R2 `omega-generations`, journal D1, file d'attente. Fournisseurs recommandés : Suno via API tierce (MP3), OpenAI (JPG), Veo 3.1 Fast (MP4), RoEx Tonn (mastering). Ordre : JPG d'abord (valide toute la chaîne en quelques jours), puis MP3, puis Hyper-Mastering, puis MP4 (le plus cher et le plus lent). Prototype local déjà prêt dans `omega-ai-prototype/` (plan et prototype déjà poussés sur GitHub, dépôt `thefamecorporation/omega-ai`, commit `9f40aae`).
- **Impact :** la fonction phare annoncée devient réelle ; OMEGA AI passe de « console » à « studio ».
- **Effort :** élevé (backend + comptes fournisseurs + tests).
- **Responsable suggéré :** Kit1 (backend Cloudflare) + Steve (comptes fournisseurs, moyens de paiement, clés dans les secrets du Worker — jamais par le chat).
- **Indicateur :** 1 fichier de chaque type généré et téléchargé de bout en bout en bêta ; 10 tests par type avant lancement.

#### D2 — Bouton « Téléchargement » entre « Copier » et « FR » — **P1**
- **Problème :** aucun bouton de téléchargement n'existe sur la page OMEGA AI (0 résultat pour « télécharg / download » dans le HTML, le CSS et les 3 JS). La rangée actuelle est : Copier, puis FR / EN.
- **Solution :** insérer le bouton exactement entre « Copier » et « FR » (ordre final : Copier | Téléchargement | FR | EN), même style (`btn small`), libellés FR « Téléchargement » / EN « Download », désactivé tant qu'aucune création n'est prête, et qui télécharge la dernière création prête du mode actif via lien signé R2 (24 h). Noms proposés : `omega-chanson-…`, `omega-image-…`, `omega-video-…`, `omega-master-…`.
- **Impact :** l'utilisateur repart avec son fichier, sans copier-coller ni lien externe.
- **Effort :** faible (HTML + JS + CSS), bloqué tant que le choix des dépôts GitHub n'est pas confirmé pour `omega-ai`.
- **Responsable suggéré :** Kit / Kit1 (page GitHub Pages).
- **Indicateur :** le bouton télécharge 1 MP3, 1 JPG, 1 MP4 et 1 master en test ; désactivé quand rien n'est prêt, en cours, en échec ou expiré.

#### D3 — Compte créateur sans restriction, mais prouvé côté serveur — **P1**
- **Problème :** Steve veut qu'aucune restriction ne bloque ses commandes via son compte créateur. Aujourd'hui, la double vérification PIN n'est pas encore activée côté serveur : le serveur ne peut pas prouver que c'est Steve, donc aucun déblocage « créateur seulement » n'est fiable.
- **Solution :** activer d'abord la double vérification PIN côté serveur (prérequis bloquant n° 1 du plan de déblocage), puis appliquer les exemptions uniquement au compte `owner` vérifié côté serveur à chaque requête : aucun quota, aucune limite de débit côté OMEGA AI, filtres OMEGA AI levés, file prioritaire, limites de taille/durée levées dans la limite des fournisseurs. Journalisation obligatoire (≥ 12 mois, non effaçable), badge visible « 👑 Compte créateur », alerte de dépense mensuelle (100 $ CA proposés). Jamais levé, même pour Steve : retraits NDAX, kill switch, journalisation, ouverture de WB1 aux clients, KYC/AML, verrouillage PIN, refus des fournisseurs et loi.
- **Impact :** Steve travaille sans friction, sans ouvrir la porte à qui que ce soit d'autre.
- **Effort :** moyen (authentification serveur + table des rôles + journal d'audit).
- **Responsable suggéré :** Kit1 (backend) + Steve (confirme le courriel du compte `owner` et le seuil d'alerte).
- **Indicateur :** le badge « 👑 Compte créateur » apparaît pour Steve et disparaît en session normale ; une action interdite (ex. tentative de retrait NDAX) est bloquée et journalisée même pour lui.

### 3.5 Sécurité et fiabilité

#### E1 — Activer la double vérification PIN côté serveur — **P1 (bloquant)**
- **Problème :** la note « La double vérification par PIN n'est pas encore activée sur le serveur » apparaît sur toutes les pages. Sans elle, le mode créateur ne repose que sur la session locale.
- **Solution :** brancher la vérification des deux PIN (et de l'empreinte WebAuthn) dans le Worker ; retirer la note seulement quand c'est réellement actif ; tester (5 échecs → verrouillage 5 min, re-vérification pour les actions sensibles).
- **Impact :** condition de tout déblocage créateur et de toute action sensible.
- **Effort :** moyen.
- **Responsable suggéré :** Kit1.
- **Indicateur :** la note a disparu des pages parce que la vérification est active, pas parce qu'on l'a effacée ; test de verrouillage réussi.

#### E2 — Journal d'audit unique et alertes de dépense — **P1**
- **Problème :** sans journal, impossible de prouver ce qui a été fait, de retrouver un coût, ou de détecter un compte compromis. Sans quota, la facture OMEGA AI n'a pas de plafond automatique.
- **Solution :** une seule table d'audit côté serveur (D1) pour les 6 applications, conservée ≥ 12 mois, non effaçable depuis le navigateur, consultable par Steve seul ; alertes de dépense (100 $ CA/mois proposés pour OMEGA AI ; seuils MarketPulse à fixer par Steve).
- **Impact :** chaque action du créateur est retrouvable et chaque dépense est suivie.
- **Effort :** moyen.
- **Responsable suggéré :** Kit1.
- **Indicateur :** chaque action de Steve apparaît dans le journal ; alerte envoyée au seuil fixé.

#### E3 — Secrets API et CSP : ne jamais assouplir — **P1 (permanent)**
- **Problème :** les clés API exposées publiquement permettraient à n'importe qui d'utiliser les comptes fournisseurs de Steve et de vider ses crédits. Une CSP assouplie ouvrirait la porte aux injections.
- **Solution :** clés uniquement dans les secrets du Worker, jamais dans le code, jamais dans GitHub, jamais dans le chat ni dans le navigateur. CSP (`connect-src` limité au Worker principal + secours) inchangée, sauf ajout d'une origine précise exigée par un fournisseur, après vérification.
- **Impact :** les comptes fournisseurs de Steve restent à lui.
- **Effort :** faible (discipline permanente).
- **Responsable suggéré :** Kit1 + Steve.
- **Indicateur :** 0 secret dans un dépôt GitHub ; 0 clé passée par le chat.

#### E4 — Isolation des données entre clients — **P1 (permanent)**
- **Problème :** si les comptes multi-utilisateurs (Business Ultimum) ou les messages (Relay) ne sont pas isolés, les données d'une entreprise ou d'un client peuvent fuiter vers un autre.
- **Solution :** prouver l'isolation avant d'ouvrir les comptes multi-utilisateurs ; Steve ne lit jamais les messages, les comptes NDAX, les dossiers WB1 ou les données d'entreprise d'autrui — le compte créateur donne des droits sur ses propres données et sur l'administration, pas un accès aux données privées des autres.
- **Impact :** la confiance des clients est préservée.
- **Effort :** moyen (tests d'isolation avant ouverture).
- **Responsable suggéré :** Kit1.
- **Indicateur :** tests d'isolation réussis avant chaque ouverture ; 0 accès aux données privées d'autrui.

### 3.6 Performance et accessibilité

#### F1 — Contenu statique sans JavaScript sur les 6 applications — **P2**
- **Problème :** sans JavaScript, Relay, OMEGA AI, Business Ultimum, Bunkers OS et WB1 n'affichent quasiment rien ; MarketPulse affiche seulement ses informations statiques. Les statuts « Vérification… » restent figés sur ce texte d'attente.
- **Solution :** afficher au minimum en contenu statique, sur chaque page d'application : les prix, les tarifs, les contacts, et ce que fait l'application. Le contenu dynamique reste en JavaScript, mais la page n'est plus vide sans lui.
- **Impact :** un visiteur sans JavaScript (ou un moteur de recherche) comprend l'offre ; les pages deviennent référençables.
- **Effort :** moyen (6 pages).
- **Responsable suggéré :** Kit1.
- **Indicateur :** chaque page d'application affiche prix + description + contact sans JavaScript ; 0 texte « Vérification… » figé.

#### F2 — Alléger la page Steve Fame — **P2**
- **Problème :** page la plus lourde de l'écosystème (~908 Ko), biographie très longue, tables bêta et discographie complètes.
- **Solution :** optimiser les images, paginer ou replier les longues tables (bêta R1–R44, discographie), sans retirer de contenu.
- **Impact :** chargement plus rapide, surtout sur mobile.
- **Effort :** moyen.
- **Responsable suggéré :** Kit1 (Steve Fame fait partie des 10 sites actifs).
- **Indicateur :** poids de la page réduit sans contenu retiré ; temps de chargement mesuré en baisse.

#### F3 — Corriger les pièges d'adresse et les liens morts — **P2**
- **Problème :** `/bunkers-os` renvoie 404 (voir A7) ; les anciennes adresses `thefamecorporation.github.io/<artiste>/` renvoient 404 (attendu, les sites ont déménagé) ; la section « Liens » de R3R affiche « vérification… ».
- **Solution :** rediriger les adresses devinées vers les bonnes quand c'est possible ; vérifier les 136 URL internes à chaque lancement (audit déjà fait le 7 déc. : 134/136 en 200).
- **Impact :** plus de visiteur perdu sur une erreur.
- **Effort :** faible.
- **Responsable suggéré :** Kit1.
- **Indicateur :** audit des liens internes ≥ 99 % en 200 après chaque lancement.

#### F4 — Multi-connecteurs : des noms, pas des « ? » — **P1**
- **Problème :** la section Multi-connecteurs affiche 6 entrées en ligne sans nom (« ? »), sans lien, sans total (ni 57, ni 300). L'hyper-liaison n'y est pas démontrée.
- **Solution :** afficher le nom de chaque connecteur, son statut, sa latence et un lien vers sa cible ; afficher les totaux (en place / 57 / objectif 300). Le détail de la calibration est dans le plan de calibration des 300 connecteurs (en préparation par un autre agent) — ce point-ci ne concerne que l'affichage.
- **Impact :** la section devient lisible et vérifiable par un visiteur.
- **Effort :** faible à moyen (affichage + données du Worker).
- **Responsable suggéré :** Kit1.
- **Indicateur :** 0 entrée « ? » ; chaque entrée a un nom, un statut et un lien ; totaux affichés.

### 3.7 Expérience utilisateur et navigation

#### G1 — Navigation « Nos portails » identique partout — **P2**
- **Problème :** 9 portails listés sur Fame Software et The Fame Corporation, 3 seulement sur R3R Production (voir B2). Les liens relatifs entre portails artistes (`../chikas/`, etc.) fonctionnent mais supposent la structure actuelle.
- **Solution :** un même bloc de navigation sur les 15 sites, avec les 9 portails et les 6 applications, testé après chaque lancement.
- **Impact :** on ne se perd plus en naviguant entre les sites.
- **Effort :** faible à moyen.
- **Responsable suggéré :** Kit (5 portails) + Kit1 (10 sites).
- **Indicateur :** le bloc de navigation est identique sur les 15 sites ; 0 lien cassé après un lancement.

#### G2 — « Mon compte » unifié — **P2**
- **Problème :** « Mon compte » a été ajouté le 3 déc. 2026 en tête de chaque application, mais chaque application a son propre espace client ; le courriel est enregistré sans code de vérification pour l'instant.
- **Solution :** un seul compte Fame (courriel + double PIN / empreinte) qui donne accès aux 6 applications, avec vérification par code quand elle sera branchée. Ne pas promettre l'accès unifié tant qu'il n'est pas branché.
- **Impact :** un seul identifiant pour tout l'écosystème, comme annoncé par l'accès VIP.
- **Effort :** moyen à élevé (authentification unifiée, dépend de E1).
- **Responsable suggéré :** Kit1.
- **Indicateur :** 1 compte donne accès aux 6 applications ; vérification par code branchée ou datée.

#### G3 — Langue FR/EN cohérente — **P3**
- **Problème :** les pages sont bilingues (FR/EN) avec bascule, mais certains contenus (prix, nouveautés, sections vides) ne sont pas toujours traduits de la même façon ; les publicités, elles, sont en français et en anglais séparément.
- **Solution :** chaque nouveau texte est rédigé en français et en anglais séparément, jamais mélangé ; la bascule FR/EN couvre les nouveaux éléments (dont le bouton Téléchargement : FR « Téléchargement » / EN « Download »).
- **Impact :** l'audience anglophone (90,9 % des abonnés Instagram, majoritairement hors Canada) comprend l'offre aussi bien que l'audience francophone du Québec.
- **Effort :** faible (discipline éditoriale).
- **Responsable suggéré :** Kit + Kit1.
- **Indicateur :** 0 texte nouveau publié dans une seule langue.

### 3.8 Connecteurs : de 6 à 300, hyper-reliés

Le plan de calibration des 300 connecteurs est préparé en parallèle par un autre agent — ce qui suit en est l'articulation avec ce plan global, pas un doublon.

#### H1 — Afficher et nommer ce qui existe déjà — **P1**
- **Problème :** 6 entrées en ligne, sans nom (« ? »), sans lien (voir F4).
- **Solution :** voir F4. Sans noms ni liens, on ne peut ni calibrer ni hyper-relier.
- **Responsable suggéré :** Kit1.
- **Indicateur :** voir F4.

#### H2 — Hyper-relier les connecteurs entre eux — **P2**
- **Problème :** aujourd'hui, les liens sous la section Multi-connecteurs sont des liens distincts vers chaque application et chaque portail, mais la page ne les associe pas aux lignes d'état et ne prouve pas qu'ils sont reliés entre eux.
- **Solution :** définir ce qu'est une hyper-liaison entre deux connecteurs (lien direct, échange de données, statut partagé — à définir dans le plan de calibration), puis la construire connecteur par connecteur, en commençant par les 6 applications entre elles et avec OMEGA AI au centre.
- **Impact :** l'écosystème devient un réseau, pas une liste de liens.
- **Effort :** élevé (dépend du backend et du plan de calibration).
- **Responsable suggéré :** Kit1.
- **Indicateur :** chaque connecteur affiche ses liaisons ; un visiteur peut suivre une liaison d'un connecteur à l'autre.

#### H3 — Passer de 6 à 57, puis de 57 à 300 — **P2/P3**
- **Problème :** 6 en place, 51 manquants pour 57, 243 manquants pour 300 (de 57 à 300). On ne sait pas aujourd'hui ce que sont les 51 ni les 243.
- **Solution :** le plan de calibration liste les 300 connecteurs par catégorie et les manquants à créer / brancher. Ce plan global retient l'ordre : d'abord calibrer et nommer les 6 existants, puis atteindre 57, puis 300 — sans annoncer 300 tant que 57 ne sont pas en place.
- **Impact :** l'objectif devient un plan, pas un chiffre affiché sans contenu.
- **Effort :** élevé (création et branchement de connecteurs).
- **Responsable suggéré :** Kit1 + Steve (priorités par catégorie).
- **Indicateur :** nombre de connecteurs en place, nommés et calibrés, publié à chaque étape (6 → 57 → 300).

### 3.9 Croissance : publications, audience, bêta-testeurs

#### I1 — Publications organiques quotidiennes en alternance — **P1 (en cours)**
- **Problème :** l'audience est majoritairement anglophone et hors Canada (Instagram @thastevefame : 1 439 abonnés, 90,9 % anglais, 46,0 % États-Unis, 32,0 % Inde, 2,8 % Canada), alors que le contenu est souvent français et ancré à Trois-Rivières.
- **Solution :** continuer la publication automatique quotidienne en alternance (une publication par jour, une langue par jour, entre 9 h et 15 h heure de Toronto, Facebook Page Steve Fame + Instagram @thastevefame, Threads secondaire), en français et en anglais séparément, avec rotation des concepts (1 « Les 6 artistes », 2 « 30 ans de rap », 3 « Un écosystème : musique et logiciels », puis vedettes par artiste). Ne pas publier tard le soir ou la nuit pour les publications planifiées.
- **Impact :** présence quotidienne, sans dépense ; chaque publication amène du trafic vers les portails.
- **Effort :** en cours (cron quotidien 10 h).
- **Responsable suggéré :** Kit (textes, suivi, optimisation) + Steve (valide concepts et budgets).
- **Indicateur :** 1 publication par jour, en alternance FR/EN, sans jour manqué ; clics vers les portails suivis par concept et par langue.

#### I2 — Publicité Meta : rester en organique, préparer la Découverte — **P2**
- **Problème :** Steve a choisi de rester en organique seulement pour l'instant (6 déc. au soir) : pas de moyen de paiement ajouté, pas de publicité Meta payante lancée. Le concept 1 « Les 6 artistes, un seul label » en Découverte (5 $/jour × 7 jours par langue) est préparé mais non lancé ; l'écriture est désactivée sur le compte publicitaire actif (1244937403148336), la création doit se faire manuellement dans Ads Manager.
- **Solution :** rester en organique tant que Steve ne décide pas autrement. Quand il décidera de lancer, suivre le guide de montage manuel déjà livré (campagne Trafic, ensembles FR et EN séparés, 5 $/jour, 7 jours), mesurer les clics vers les portails, puis décider pour les concepts 2 et 3. Ne rien lancer, ne rien dépenser sans sa décision.
- **Impact :** la publicité, quand elle viendra, partira d'un organique déjà mesuré.
- **Effort :** faible (préparation déjà faite).
- **Responsable suggéré :** Steve (confirme le compte, ajoute le moyen de paiement, monte la campagne) + Kit (vérification et suivi).
- **Indicateur :** 0 $ dépensé tant que Steve n'a pas décidé ; si lancement : clics vers les portails par langue et par concept.

#### I3 — Bêta-testeurs : de 6/100 à un vrai panel — **P2**
- **Problème :** 6/100 bêta-testeurs, données du 4 déc. 2026, rondes R1–R44 ; les notes affichées suivent une règle du cliquet (elles ne baissent jamais) et les moyennes par ronde (R44 : 7,2–7,8) sont inférieures aux meilleures notes individuelles mises en avant.
- **Solution :** recruter des bêta-testeurs réels (pas seulement des IA) pour les 6 applications et pour la génération OMEGA AI (2 semaines de test bêta, chaque testeur génère au moins 1 fichier de chaque type et masterise 1 piste — voir le plan OMEGA AI, étape 11). Publier les moyennes par ronde à côté des meilleures notes, sans les confondre.
- **Impact :** des retours d'utilisateurs réels avant chaque lancement ; des notes crédibles.
- **Effort :** moyen (recrutement + suivi).
- **Responsable suggéré :** Steve (recrutement) + Kit1 (tests).
- **Indicateur :** nombre de bêta-testeurs réels ; retours par application et par fonction.

#### I4 — Exploiter le spectacle du 12 décembre — **P1 (immédiat)**
- **Problème :** le spectacle du samedi 12 déc. 2026 (Bar Hôtel Victoria, Joliette, 20 h 30 – 23 h 00, en première partie de L'Gros et Timal Garnier, billets sur lepointdevente.com) est confirmé sur les pages, mais la publication du samedi 12 déc. à 11 h prévoit le concept 3 en anglais — sans mention du spectacle.
- **Solution :** relayer le spectacle dans les publications de la semaine (concept 2 « 30 ans de rap » mercredi/jeudi, et samedi), et l'ajouter à l'agenda de Steve si il le confirme. Ne pas prétendre qu'il est dans son agenda tant qu'il ne l'a pas confirmé.
- **Impact :** le spectacle, déjà confirmé, amène du public et du contenu.
- **Effort :** faible.
- **Responsable suggéré :** Steve (confirme le relais et l'ajout à l'agenda) + Kit (publications).
- **Indicateur :** le spectacle est relayé dans au moins 2 publications avant le 12 déc. ; billets suivis.

---

## 4. Tableau récapitulatif des priorités

| Priorité | Améliorations | Ce que ça débloque |
|---|---|---|
| **P1 — urgent, avant tout lancement payant** | A1 grille MP3, A2 devises, A3 chiffres artistes, A4 MarketPulse une version, A5 WB1 paiements, A6 prix OMEGA AI, B1 gabarit artistes, B2 R3R Nos portails, B4 affirmations vérifiées, C1 paiement MP3, C2 paiement OMEGA AI, D1 génération OMEGA AI, D2 bouton Téléchargement, D3 compte créateur, E1 double PIN serveur, E2 journal + alertes, E3 secrets/CSP, E4 isolation, F4 noms des connecteurs, H1 noms des connecteurs, I1 publications quotidiennes, I4 spectacle du 12 déc. | La confiance (on ne se contredit plus), le premier revenu possible, la fonction phare d'OMEGA AI |
| **P2 — ensuite, pour grandir** | A7 Bunkers OS, A8 App Connect, B3 Nouveautés, B5 liste des données manquantes, C4 Business Ultimum / Bunkers OS, F1 contenu sans JavaScript, F2 page Steve Fame, F3 liens, G1 navigation, G2 Mon compte unifié, H2 hyper-liaison, H3 6 → 57 → 300, I2 publicité Meta préparée, I3 bêta-testeurs | L'expérience (pages complètes, rapides, navigables) et la croissance (connecteurs, audience) |
| **P3 — plus tard, quand les prérequis sont remplis** | C3 WB1 agrément, G3 langue FR/EN | L'échelle réglementaire et l'ouverture de nouveaux marchés |

---

## 5. Ce qui ne doit pas changer (garde-fous)

- **Kit ne s'occupe que des 5 portails artistes** ; Kit1 s'occupe des 10 sites actifs, de l'accueil et du backend — sauf décision contraire de Steve.
- **Le déblocage des restrictions vaut uniquement pour le compte créateur vérifié**, jamais pour tout le monde. Jamais levé, même pour Steve : retraits NDAX, kill switch, journalisation, ouverture de WB1 aux clients, KYC/AML, verrouillage PIN, promotion `owner` par soi-même, secrets API hors du Worker, accès aux données privées d'autrui, séparation simulation/réel.
- **WB1 n'est pas une banque agréée** : aucun dépôt accepté, aucun compte ouvert aux clients, tant que l'agrément, la protection des dépôts, les audits et le KYC ne sont pas en place.
- **MarketPulse : retraits interdits**, kill switch toujours en place, journal toujours actif, montants confirmés avant tout ordre.
- **Aucune dépense, aucune campagne, aucune modification** sans décision de Steve quand elle est prévue (publicité Meta, prix, fournisseurs, plafonds MarketPulse).
- **Si une information est manquante, la section reste vide**, sans texte de remplissage.

---

## 6. Indicateurs de réussite globaux (à revoir à chaque étape)

| Indicateur | Aujourd'hui (7 déc. 2026) | Cible |
|---|---|---|
| Sites en ligne (HTTP 200) | 15 / 15 | 15 / 15, maintenu |
| Liens internes en 200 | 134 / 136 | ≥ 99 % après chaque lancement |
| Chiffres divergents entre pages | Au moins 8 mesures divergentes | 0 |
| Prix divergents (même panier, deux portails) | Grille MP3 à deux versions | 0 |
| Paiement MP3 branché | Non | Oui, 1 achat test réussi |
| Génération OMEGA AI disponible | Non (chat seulement) | Oui : JPG, MP3, mastering, puis MP4 |
| Bouton Téléchargement (Copier \| Téléchargement \| FR \| EN) | Absent | Présent et testé sur les 4 types |
| Double vérification PIN côté serveur | Non activée | Activée et testée |
| Connecteurs en place, nommés et calibrés | 6, sans nom (« ? ») | 57, puis 300, tous nommés et hyper-reliés |
| Capacités OMEGA AI en direct | 5 / 7 | 7 / 7, précisées |
| Bêta-testeurs | 6 / 100 | Panel réel en croissance, retours par fonction |
| Publications organiques | 1 par jour, en alternance FR/EN | 1 par jour, sans jour manqué |
| Sections vides (titres sans contenu) | El-Padré, F.T.N., King Cognac Bear, R3R | 0 titre sans contenu |

---

## 7. Décisions qui restent à Steve

1. **Grille MP3 unique** : paliers détaillés (0,79 $ / 1,19 $ / 1,59 $) ou forfait 2–5 titres à 1,79 $ ?
2. **Règle des totaux annuels** : 2 mois offerts, ou autre ?
3. **Prix vidéo OMEGA AI** : valider les clips à 0,99 $–2,99 $ (ou proposer d'autres prix) — le prix affiché de 0,99 $/min fait perdre de l'argent.
4. **Prix du mastering** : valider 4,99 $ (MP3) / 5,99 $ (WAV 16-bit) / 6,99 $ (WAV 24-bit HD) par piste, aperçu 30 s gratuit ; cible de volume par défaut (−14 LUFS proposée).
5. **Contenu de l'abonnement Pro** (1,99 $/mois) : valider 5 chansons, 10 images, 1 clip 5 s inclus ; le mastering n'y est pas inclus.
6. **Fournisseurs OMEGA AI** : Suno (A) ou ElevenLabs (B) pour le MP3 ; OpenAI (A) ou Google (B) pour le JPG ; Veo Fast (A) ou Runway (B) pour le MP4 ; RoEx Tonn (A) ou chaîne FFmpeg maison (B) pour le mastering. Le plan recommande A partout, avec B en secours.
7. **Compte créateur** : confirmer le courriel du compte `owner` et le seuil d'alerte de dépense mensuelle (100 $ CA proposés) ; confirmer qu'il a compris la liste des restrictions jamais levées (§ 5 du plan de déblocage).
8. **MarketPulse — ses propres plafonds** : montant maximal par ordre (10 $ aujourd'hui en test — relever à combien ?), perte maximale totale et par profil (5 $ aujourd'hui), nombre d'ordres par jour (5 aujourd'hui) ; clarifier l'état réel de la connexion NDAX (l'ordre test de 5 $ est-il réellement en attente ?).
9. **App Connect** : application, couche de connexion, ou à retirer de l'infographie ?
10. **Conservation des fichiers générés** : 30 jours proposés (7, 30 ou 90 jours ?) ; 90 jours maximum pour ses propres fichiers.
11. **Les fichiers générés peuvent-ils être ajoutés au catalogue R3R Production** (vente de MP3) ? Oui / non.
12. **Spectacle du 12 déc.** : relayer dans les publications de la semaine et l'ajouter à son agenda ? Oui / non.
13. **Publicité Meta** : rester en organique seulement, ou lancer le concept 1 en Découverte cette semaine (compte à confirmer, moyen de paiement à ajouter, campagne à monter manuellement dans Ads Manager) ?
14. **Qui construit le backend** : Kit1 (comme pour les 10 sites actifs) ou Kit ? (Répartition actuelle : Kit1.)
15. **Données manquantes des artistes** : Steve fournit-il les 16 titres restants de Zone du Gourou, la biographie de Fame Style, les photos et les liens exacts — et quand ?

---

## 8. Ce qui bloque encore (récapitulatif)

1. **Double vérification PIN non activée sur le serveur** — prérequis bloquant de tout déblocage créateur.
2. **MarketPulse contradictoire** — impossible de débloquer un état qu'on ne connaît pas.
3. **Prix vidéo OMEGA AI intenable** (0,99 $/min) et grille MP3 à deux versions — à corriger avant tout lancement payant.
4. **Aucun paiement branché nulle part** — PayPal MP3, PayPal/Stripe OMEGA AI, abonnements.
5. **Aucune clé API fournisseur créée** — OpenAI, Google (Veo), agrégateur Suno ou ElevenLabs, RoEx Tonn ; clés dans les secrets du Worker, jamais par le chat.
6. **Backend à construire** — routes de génération OMEGA AI, file de jobs, quotas, bucket R2, journal D1, table des rôles, table d'audit.
7. **Choix des dépôts GitHub** — OAuth autorisé, mais l'installation de l'appli et le choix des dépôts ne sont pas vérifiés pour tous les dépôts concernés ; sans cela, aucune modification de site ne peut être déployée (le plan et le prototype OMEGA AI ont déjà été poussés dans `thefamecorporation/omega-ai`, commit `9f40aae`).
8. **Serveur OAuth Relay inexistant** — aucune autorisation Meta/Google/Microsoft tant qu'il n'est pas construit.
9. **WB1 : agrément bancaire, protection des dépôts, audits, KYC** — conditions légales, hors de portée d'un déblocage technique.
10. **Données manquantes** — 16 titres de Zone du Gourou, titres de Fame Style, URLs exactes des artistes, photos : sans elles, les sections restent vides.

---

*Plan établi le 7 décembre 2026, en lecture seule, sans modification, sans déploiement, sans toucher à GitHub. Sources : analyse des 15 sites du 7 déc. 2026, plan OMEGA AI MP3/JPG/MP4 du 7 déc. 2026, plan de déblocage des restrictions du 7 déc. 2026, vérification des connecteurs du 7 déc. 2026 à 06:57 (6 en place, sans nom, sur 57 ; objectif 300). Montants fournisseurs en $ US approximatifs, à revérifier au moment de signer.*
