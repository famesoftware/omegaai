# Analyse des 15 sites de The Fame Corporation — 7 décembre 2026

**Date de l'analyse :** lundi 7 décembre 2026, matin (heure de Toronto)
**Méthode :** lecture en direct de chaque site en ligne (`browser.open` + `curl`), sans rien modifier. Aucun dépôt GitHub touché, aucune dépense, personne contactée.
**Résultat global : les 15 sites répondent en HTTP 200.** Les 5 portails artistes sont bien en ligne sur `r3rproduction.github.io` (ils renvoyaient 404 sur `thefamecorporation.github.io` le 6 déc. 2026 — ces anciennes adresses renvoient toujours 404, ce qui est attendu).

**Limites :** les 6 applications sont des pages JavaScript : sans JavaScript, elles n'affichent que leurs informations statiques et un message « JavaScript requis ». L'audit des liens a porté sur les 136 URL internes (GitHub Pages, GitHub raw, lepointdevente, Cloudflare Workers, Audiomack, JioSaavn) : 134 en 200. Les liens externes (Spotify, YouTube, réseaux sociaux) n'ont pas été vérifiés un par un.

---

## Tableau récapitulatif des 15 sites

| # | Site | Adresse | Statut | Contenu clé |
|---|---|---|---|---|
| 1 | Fame Software | `thefamecorporation.github.io/famesoftware/` | 200 | Portail des 6 applications, prix, avis bêta R1–R44, accès VIP, 9 portails listés |
| 2 | The Fame Corporation | `thefamecorporation.github.io/thefamecorporation/` | 200 | Société mère, 9 portails, 6 applications avec prix, feuille de route, paiements |
| 3 | R3R Production | `thefamecorporation.github.io/r3rproduction/` | 200 | Label, 6 artistes, double sortie du 4 déc., téléchargement MP3, vidéos |
| 4 | Steve Fame | `thefamecorporation.github.io/stevefame/` | 200 | Biographie très longue, discographie, booking, show du 12 déc. à Joliette |
| 5 | Relay® | `thefamecorporation.github.io/relay` | 200 | Boîte de réception unifiée, JS requis, 0 conversation, aucun compte connecté |
| 6 | OMEGA AI® | `thefamecorporation.github.io/omega-ai` | 200 | Console de chat IA, connexion par empreinte, envoi de fichiers |
| 7 | MarketPulse® | `thefamecorporation.github.io/marketpulse` | 200 | Trading NDAX, ordre test réel de 5 $ en attente, contradictions internes (voir §) |
| 8 | Business Ultimum® | `thefamecorporation.github.io/business-ultimum` | 200 | Tableau de bord d'entreprise, JS requis, sauvegarde locale |
| 9 | Bunkers OS Zeta | `thefamecorporation.github.io/bunkers-os-zeta` | 200 | Analyse de liens (Bouclier), JS requis, serveur Cloudflare |
| 10 | WB1 | `thefamecorporation.github.io/wb1` | 200 | « Pas une banque », fonds chez PayPal, aucune inscription ouverte pour l'instant |
| 11 | Fame Style | `r3rproduction.github.io/famestyle/` | 200 | 27 chansons, 1 368 auditeurs/mois Spotify, compilations Pt.1–3 |
| 12 | Chikas | `r3rproduction.github.io/chikas/` | 200 | EP FUSION PURE (5 titres), 1 auditeur/mois Spotify, lecteur 45 tours |
| 13 | El-Padré de la Cornus | `r3rproduction.github.io/elpadredelacornus/` | 200 | Album Zone du Gourou (20 titres), gabarit minimal, 4 titres repérés |
| 14 | King Cognac Bear | `r3rproduction.github.io/kingcognacbear/` | 200 | 2 singles, gabarit minimal, auditeurs « non mesurables » |
| 15 | F.T.N. | `r3rproduction.github.io/ftn/` | 200 | 3 albums, 31 titres, formation complète de 5 membres depuis le 5 déc. |

---

## Analyse par site

### 1. Fame Software — `thefamecorporation.github.io/famesoftware/`
- **Titre :** « Fame Software — Relay®, MarketPulse®, Business Ultimum®, OMEGA AI®, Bunkers OS, WB1 ».
- **Contenu :** les 6 applications en sections détaillées (versions V2, V1, V3, V5, V9, WB1 « nouveau »), chacune avec bouton « Ouvrir » vers son adresse propre, prix en 3 paliers (1000 premiers −80 %, clients 1001–5000 −50 %, plein tarif), section « Nos portails » qui liste désormais les **9 portails** (dont les 5 artistes sur `r3rproduction.github.io`), nouveautés (dernière : 3 déc. 2026, « Mon compte »), vision, infographies (écosystème 3D, valeur estimée **2 500 000 $ US — projection**), avis des bêta-testeurs IA (R1–R44, **6/100 bêta-testeurs**, données du 4 déc. 2026), accès VIP (compte gratuit à vie, courriel enregistré sans code de vérification pour l'instant), publicités vidéo FR/EN en boucle, OMEGA AI en direct, multi-connecteurs.
- **Prix affichés :** Relay Solo 4,99 $ / Pro 9,99 $ / Team 19,50 $ par mois ; OMEGA AI Pro 1,99 $/mois, chanson 0,19 $/min (à venir), vidéo 0,99 $/min (à venir) ; MarketPulse Premium 14,50 $ / Business 39,50 $ ; Business Ultimum Executive 149 $ US / Enterprise 499 $ US par mois ; Bunkers OS licence à vie 99,79 $ US ; WB1 Personnel 4,99 $ / Entreprise 19,99 $ / Premium 24,99 $.
- **À venir / non disponible :** chansons chantées et vidéo serveur OMEGA AI ; auto-invest MarketPulse ; cartes VISA WB1 ; exécution des ordres MarketPulse « inactive pour l'instant » selon cette page (contredit par la page MarketPulse elle-même, voir § 7).
- **Note :** la devise n'est pas précisée pour la plupart des prix (sauf Business Ultimum et Bunkers OS en $ US) ; les totaux annuels affichés ne correspondent pas toujours à 12 × le mensuel (ex. Relay Solo 4,99 $/mois → 47,88 $/an, soit 9,58 $ × 5 ? en fait 47,88 $ = 4,99 $ × 12 − 20 % environ ; les annuels semblent calculés avec 2 mois offerts, sans l'expliquer).

### 2. The Fame Corporation — `thefamecorporation.github.io/thefamecorporation/`
- **Titre :** « The Fame Corporation — Musique. Logiciel. Un seul empire. »
- **Contenu :** vision, à propos (fondée en août 2017 par Steve Pronovost), « Nos portails » (9 portails avec liens vers `r3rproduction.github.io` pour les 5 artistes), fiches des 6 artistes, les 6 applications avec prix, nouveautés (dernière : 3 déc. 2026), sorties, spectacle de Joliette (12 déc. 2026, billets `lepointdevente.com/billets/shownoeljoliette`), **paiements : « Abonnements : par PayPal ou par paiement de facture : KOHO FINANCIAL. Achats uniques (ex. : licence à vie) : PayPal seulement. »**, avis bêta-testeurs (identiques à Fame Software), feuille de route stratégique, vidéos et réseaux, le futur et la vision, OMEGA AI, multi-connecteurs.
- **Incohérence :** la mention KOHO FINANCIAL comme moyen de paiement des abonnements contredit la page WB1 (« aucun paiement n'est accepté pour l'instant ») et le fait que le paiement PayPal des MP3 n'est branché nulle part.
- **Chiffres artistes repris ici :** Steve Fame 70 auditeurs/mois (vérifié 28 nov. 2026), Fame Style 1 428 auditeurs/mois, Faith to Black 17 719, King Cognac Bear 1 auditeur/mois — chiffres de novembre, non mis à jour avec les relevés du 5 déc. (voir constats).

### 3. R3R Production — `thefamecorporation.github.io/r3rproduction/`
- **Titre :** « R3R Production — Le label de The Fame Corporation ».
- **Contenu :** 6 artistes, double sortie du 4 déc. 2026 (EP FUSION PURE de Chikas + album Zone du Gourou d'El-Padré), à propos (siège : 734 rue de Tonnancour, Trois-Rivières, Québec, G9A 4P6 ; studio : 2418, avenue Saint-Marc, Shawinigan), Instagram @officialr3rproduction — 9 abonnés (vérifié 24 nov. 2026), X @R3RProduction — 47 abonnés (vérifié 30 nov. 2026), logos, fiches des 6 artistes avec pochettes, téléchargement MP3 (504 chansons Steve Fame : 27 albums complets, 439 singles ; 268 MP3 disponibles, 1 en cours de production, 235 à venir), vidéos en boucle (47 vidéos en français, 199 en anglais), nouveautés, liens, « Nos portails », OMEGA AI, multi-connecteurs.
- **Show :** Steve Fame en spectacle le 12 déc. 2026, Bar Hôtel Victoria, Joliette, en première partie de L'Gros et Timal Garnier, avec compte à rebours.
- **Manques :** la section « Nos portails » ne liste que **3 portails** (Fame Software, The Fame Corporation, Steve Fame) — les 5 portails artistes n'y figurent pas, contrairement aux pages Fame Software et The Fame Corporation. La section « Liens » affiche « Portail : vérification… » (texte d'attente JavaScript).
- **Prix MP3 :** grille simple — chanson 0,50 $ CA ; album 1 titre 0,50 $ ; 2–5 titres 1,79 $ ; 6+ titres 4,20 $ ; forfaits 5 chansons 1,79 $, 25 chansons 7,90 $. Paiement PayPal non branché (« Paiement bientôt disponible »).

### 4. Steve Fame — `thefamecorporation.github.io/stevefame/`
- **Titre :** « Steve Fame — All About Steve Fame | Tout sur Steve Fame ». Page la plus lourde de l'écosystème (~908 Ko).
- **Contenu :** biographie très longue (rap depuis le 30 juin 1996, 30 ans de rap), booking (prestation live ~60 min ; tarifs **750 $ / 1 500 $ / 2 500 $ / 5 000 $ CA**, acompte 50 %, tarifs de base au Québec seulement), musique, en chiffres (Viberate : **68 auditeurs mensuels** Spotify / 314 abonnés ; YouTube 3,29 K abonnés ; TikTok 1 abonné ; SoundCloud 2 abonnés ; Deezer 26 fans), Top 25, réalisations, discographie (13 albums, 504 chansons et 101 albums annoncés sur une page artiste, relevé 3 déc. 2026), textes, lecteur, instrumentaux, prochain album **Stronger (2028)**, vidéos, photos, label, liens, OMEGA AI, multi-connecteurs.
- **Show :** « Prochain show : samedi 12 décembre 2026, Bar Hôtel Victoria, Joliette. »
- **Affirmations à vérifier avant toute reprise en publicité :** la page présente sans source nommée un concours DJ Khaled « Are You The One » — gagnant #1, des nominations DJ Khaled, une nomination Atlantic Records pour « Finish Hit » (« en examen final »), une tête d'affiche annoncée à l'iHeartRadio Music Festival 2025, une tête d'affiche annoncée au SXSW (scène Timberland), et « Monster ft Nicki Minaj » — « viral » selon une carte d'actualité. Les sources citées sont vagues (« aperçu d'artiste », « carte d'actualité », « extraits d'articles envoyés par Steve Fame »).
- **Incohérence interne :** la page parle de 504 chansons, puis de « 312 des 499 titres » pour les MP3 remasterisés ; 70 auditeurs/mois (28 nov.) contre 68 (Viberate) sur la même page.

### 5. Relay® — `thefamecorporation.github.io/relay`
- **Adresse exacte vérifiée :** `/relay` (sans barre oblique finale), 200.
- **Contenu :** application JavaScript. Sans JavaScript : « aucun compte connecté, aucune conversation, aucun message », 0 conversation. Avec JavaScript : boîte de réception unifiée (WhatsApp, Messenger, Instagram, Telegram, courriels, SMS), chaque client connecte ses propres comptes, « Mon compte » en tête de page.
- **Prix :** aucun prix affiché sur la page de l'application elle-même (les prix sont sur le portail Fame Software : Solo 4,99 $ / Pro 9,99 $ / Team 19,50 $ par mois, essai 14 jours).

### 6. OMEGA AI® — `thefamecorporation.github.io/omega-ai`
- **Adresse exacte vérifiée :** `/omega-ai`, 200.
- **Contenu :** console de chat (boîte de message, envoi de fichiers/dossiers, historique, enregistrement vocal), connexion par empreinte digitale (« elle ne quitte jamais votre appareil »). Page presque entièrement JavaScript : sans JavaScript, seul le squelette s'affiche.
- **Prix :** aucun prix sur la page elle-même (portail Fame Software : Pro 1,99 $/mois ; chanson 0,19 $/min et vidéo 0,99 $/min à venir).

### 7. MarketPulse® — `thefamecorporation.github.io/marketpulse`
- **Adresse exacte vérifiée :** `/marketpulse`, 200.
- **Contenu :** « Réel seulement, connexion NDAX pour chaque client ». « Mon compte » en tête. Exemple Steve : solde **25,58 $ CA** (0,00000777 BTC), instantané du 3 déc. 2026, total investi 92,62 $ CA, retiré 76,57 $ CA, profit total −15,38 $ CA (−16,60 %). Profil Risqué, objectif +20 %. **Ordres réels envoyés : 0.** Cours en direct via serveur Cloudflare (rafraîchis toutes les 60 s), référence historique du 2 déc. 2026, boîte de simulation (1 000 $ fictifs, séparée du réel), auto-action désactivée par défaut (boucle toutes les 15 min), kill switch lu sur le serveur à chaque chargement, courtier actions (AAPL, NVDA, MSFT, SHOP) non choisi.
- **Changement majeur depuis le 6 déc. 2026 :** la page affirme désormais que le serveur existe (« il lit le solde réel, passe les ordres et applique les limites côté serveur »), que la connexion NDAX est « branchée », que l'exécution d'ordres est « branchée (test) », et qu'un **ordre test réel de 5 $ (BTC/CAD)** est en attente de la session de Steve (limites : max 10 $ par ordre, perte max 5 $ au total, 5 ordres/jour, retraits interdits).
- **Contradiction interne grave (même page) :** la section « Connecteurs » dit « NDAX — connexion réelle non branchée » ; plus bas : « Aucune connexion technique active : seul l'instantané de Steve […] est affiché en exemple. Exécution bloquée pour tous les clients » et « Exécution automatique : non branchée ». La page dit donc à la fois « branchée (test) » et « non branchée / bloquée ». À clarifier d'urgence avant toute communication client.
- **Prix :** aucun prix d'abonnement sur la page elle-même (portail : Premium 14,50 $ / Business 39,50 $ par mois).

### 8. Business Ultimum® — `thefamecorporation.github.io/business-ultimum`
- **Adresse exacte vérifiée :** `/business-ultimum`, 200.
- **Contenu :** application JavaScript : tableau de bord, clients, devis et factures, projets, abonnements et paiements mensuels, OMEGA AI, « Espace clients réels ». Sauvegarde locale immédiate dans le navigateur ; synchronisation serveur tentée quand les endpoints (`/api/bu/…`) répondent ; « les comptes clients multi-utilisateurs ne sont pas encore ouverts ».
- **Prix :** aucun prix sur la page elle-même (portail : Executive 149 $ US / Enterprise 499 $ US par mois, essai 14 jours).

### 9. Bunkers OS Zeta — `thefamecorporation.github.io/bunkers-os-zeta`
- **Adresse exacte vérifiée :** `/bunkers-os-zeta`, 200. **Attention :** `/bunkers-os` (sans « -zeta ») renvoie **404**.
- **Contenu :** « JavaScript requis » — sans JavaScript, rien ne s'affiche. Analyse de liens par le « Bouclier » (faite dans la page, sur l'appareil), onglets, marchés en direct, réponses OMEGA AI. Accès directs : Qwant, DuckDuckGo, Wikipédia, OpenStreetMap, Ecosia, Archive.org. Serveur : `fame-server.thastevefame.workers.dev`.
- **Prix :** licence à vie 99,79 $ US mentionnée sur la page (portail : mêmes paliers −80 % / −50 %).

### 10. WB1 — `thefamecorporation.github.io/wb1`
- **Adresse exacte vérifiée :** `/wb1`, 200.
- **Contenu :** « WB1 — Pas une banque : vos fonds restent chez PayPal ». Avertissement répété : « WB1 n'est pas un établissement bancaire agréé et ne détient aucun argent ». Dépôts des clients sur le PayPal de Steve (l'opérateur), via `PayPal.me/thastevefame` — **« servira au lancement, non actif pour l'instant »**. Chaque dépôt reste « en attente de confirmation » jusqu'à vérification manuelle par Steve dans son PayPal ; attribution des numéros de compte, suivi et mise à jour des profils faits à la main par Steve. **« Aucune inscription n'est ouverte et aucun paiement n'est accepté pour l'instant. »** Cartes à venir (aucun partenariat bancaire signé), intérêts automatiques à venir, virements entre comptes à venir, auto-investissement via MarketPulse inactif.
- **Prix :** Personnel 4,99 $ CA / Entreprise 19,99 $ CA / Premium 24,99 $ CA par mois (tarifs affichés sur la page, mais non encaissables pour l'instant). Exemple affiché : 72,80 € « en attente ».
- **Incohérence :** le portail Fame Software présente ces tarifs comme une offre en cours, et la page The Fame Corporation parle de paiements par PayPal/KOHO, alors que la page WB1 dit qu'aucun paiement n'est accepté.

### 11. Fame Style — `r3rproduction.github.io/famestyle/`
- **Titre :** « Fame Style — Tout sur Fame Style | R3R Production ». Gabarit moyen (~34 Ko).
- **Contenu :** biographie courte (« Aucune biographie rédigée de Fame Style n'est connue à ce jour : cette page ne présente que des faits vérifiés »), en chiffres, sorties, discographie complète (27 chansons : album « Fame » 27 mars 2026, « Le Blues d'la Métropole » 20 mars 2026, compilations finales Pt.1, Pt.2 et Pt.3 — 24 chansons, aucun doublon, décidées par Steve le 5 déc. 2026), vidéos, téléchargement MP3 (13 MP3 vérifiés en ligne, HEAD 200, 5 déc. 2026), label, liens officiels (Spotify, YouTube @fame3394, chaîne Topic, Audiomack), nos portails, écosystème.
- **Chiffres mis à jour le 5 déc. 2026 :** **1 368 auditeurs mensuels** Spotify, « Faith to Black » **17 122 écoutes**, « Knocking on Heavens Door » 1 080, YouTube Topic 13 vidéos / **1 733 vues**. Distributeur (30 derniers jours, données au 1er déc. 2026) : **4 481 écoutes, 6,30 M vues UGC, 144,13 € de revenus**.
- **Prix MP3 :** grille détaillée par palier — 1 titre 0,50 $, 2 titres 0,79 $, 3 titres 1,19 $, 4 titres 1,59 $, 5 titres 1,79 $, 6+ titres 4,20 $ ; forfaits 5 chansons 1,79 $, 25 chansons 7,90 $. Paiement PayPal non branché.

### 12. Chikas — `r3rproduction.github.io/chikas/`
- **Titre :** « Chikas — FUSION PURE | R3R Production ». Gabarit riche (~108 Ko), le plus complet des 5 portails avec F.T.N.
- **Contenu :** EP FUSION PURE (5 titres, 13 min 19 s, sorti le 4 déc. 2026, © ℗ 2026 R3R Production), single « Fusion Pure » (29 nov. 2026), biographie (artiste IA, personnage inspiré de la vie d'une amie de Steve, instrumentaux IA par Steve, paroles inspirées par sa colocataire, 50 % des redevances réservées à celle-ci, aucune entrevue possible), musique (Spotify + YouTube), en chiffres, Top 5, réalisations, discographie, tarifs MP3, lecteur 45 tours (5 titres en écoute gratuite), vidéos (1 vidéo vérifiée), photos, label, liens, OMEGA AI, multi-connecteurs.
- **Chiffres :** **1 auditeur mensuel Spotify** (relevé 6 déc. 2026 — nouveau), « Fusion Pure » 8 écoutes sur 7 jours (distributeur), ~0 écoute / 0 € sur 30 jours (l'EP est sorti après la période du relevé). Compteur d'écoutes du portail en direct : 0, route serveur `/api/listens/total` absente (serveur v1.3.39, vérifié 6 déc. 2026) — non branché.
- **À venir :** booking (« Bientôt disponible »), paroles des 5 titres (traduction incluse), autres vidéos, Deezer et Audiomack (aucun lien vérifié).
- **Prix :** chanson 0,50 $ CA, EP complet 1,79 $ CA. Paiement PayPal non branché.

### 13. El-Padré de la Cornus — `r3rproduction.github.io/elpadredelacornus/`
- **Titre :** « El-Padré de la Cornus — Tout sur El-Padré de la Cornus | R3R Production ». Gabarit minimal (~10 Ko) — le plus léger des 5 portails.
- **Contenu :** biographie (vrai nom Keven F Gelinas, hip-hop/rap sans contenu explicite), sorties (album **Zone du Gourou**, 20 titres, sorti le 4 déc. 2026, produit par Steve Pronovost, durée **57:07**, **20/20 MP3 vérifiés**), discographie, titres repérés, téléchargement MP3, nos portails.
- **Nouveau depuis le 6 déc. :** pochette de l'album affichée, durée précise (57:07), **4 titres repérés** sur YouTube (vidéos « Release - Topic », 3 déc. 2026) : « Onde indomptable », « Le gouroux du bonheur », « Abondance indomptable », « Mystura da imagan » — liste partielle, 4 sur 20. Les 16 autres titres restent inconnus.
- **Sections vides :** les titres « Vidéos », « Liens officiels » et « OMEGA AI » existent dans le code mais n'affichent aucun contenu. Pas encore sur Spotify. Pas de lien Spotify/YouTube cliquable.
- **Prix MP3 :** grille simple (0,50 $ / 1,79 $ / 4,20 $ / forfaits 1,79 $ / 7,90 $). Paiement PayPal non branché.

### 14. King Cognac Bear — `r3rproduction.github.io/kingcognacbear/`
- **Titre :** « King Cognac Bear — All About King Cognac Bear | Tout sur King Cognac Bear ». Gabarit minimal (~9,6 Ko) — le plus léger des 5 portails.
- **Contenu :** biographie d'une phrase (Olivier Genest), sorties (singles « King Cognac » 2:02, 31 juill. 2026 ; « C'qui se passe dehors » 2:35, 12 juin 2026), discographie (2 singles, 2/2 MP3 vérifiés), vidéos (chaîne YouTube Topic : 15 vues, 2 vidéos — vérifié le 4 déc. 2026), téléchargement MP3, liens officiels, nos portails.
- **Changement :** « Auditeurs mensuels Spotify : **non mesurables** » — alors que les pages R3R Production et The Fame Corporation affichent encore « 1 auditeur mensuel (nov. 2026) ».
- **Manques :** aucune photo, aucun lien Spotify/YouTube cliquable (texte seulement : « Spotify : King Cognac Bear — auditeurs mensuels non mesurables »), aucune section OMEGA AI ni multi-connecteurs.
- **Prix MP3 :** grille simple (0,50 $ / 1,79 $ / 4,20 $ / forfaits 1,79 $ / 7,90 $). Paiement PayPal non branché.

### 15. F.T.N. — `r3rproduction.github.io/ftn/`
- **Titre :** « F.T.N. — Groupe rock/métal | R3R Production ». Gabarit riche (~137 Ko), le plus lourd des 5 portails.
- **Contenu :** groupe rock/métal, 6e artiste du label, formé en 1993 sous le nom Delirium Tremens (DT), cofondé avec Steve Pronovost. **3 albums, 31 titres, 31 MP3 masterisés.** Albums : « Holes » (DT, 2021, 12 titres), « F.T.N. » (2024), « Nirvana & Fame » (reprises Nirvana, 2019). Membres, musique (YouTube @officialftn en priorité, JioSaavn pour « Holez »), en chiffres, discographie complète avec lecteurs intégrés, tarifs MP3, lecteur 45 tours, vidéos, photos, label, liens, OMEGA AI, multi-connecteurs.
- **Changement majeur depuis le 6 déc. 2026 :** la page ne parle plus de « 40 singles, aucun album » (c'est encore ce qu'affiche la page R3R Production) mais de **3 albums et 31 titres**. **Formation complète de 5 membres depuis le 5 déc. 2026, « annoncée par Steve » :** Steve Fame (chant), Daniel Roy (guitare lead), Yvan Magny (batterie), **Jason Newsted (basse) et Dave Grohl (guitare rythmique)**. YouTube : 12 abonnés, **45 vidéos** (relevé 5 déc. 2026 ; 44 vidéos sur la page R3R, vérifié 4 déc.), 783 vues.
- **Incohérences internes :** « 31 titres » contre « 32 titres en écoute gratuite sur 34 titres du lecteur » ; « 1 titre supplémentaire à venir » pour l'album « Holez » sur JioSaavn.
- **Sections vides :** « Vidéos », « Photos » (sauf la mention de la photo de profil à venir), « Le label », « Liens » — titres sans contenu. Booking : « Bientôt disponible — aucune information de booking vérifiée ». Spotify : aucun lien vérifié — à venir. Audiomack : aucun lien vérifié — à venir.
- **Prix MP3 :** grille détaillée par palier (comme Fame Style : 0,50 $ / 0,79 $ / 1,19 $ / 1,59 $ / 1,79 $ / 4,20 $ ; forfaits 1,79 $ / 7,90 $). Paiement PayPal non branché.

---

## Ce qui a changé depuis le 6 décembre 2026

1. **Les 5 portails artistes sont en ligne sur `r3rproduction.github.io`** (200, CSS et JS en 200 pour les 5). Le 6 déc., leurs anciennes adresses `thefamecorporation.github.io/...` renvoyaient 404 ; elles renvoient toujours 404, ce qui est normal — les sites ont déménagé.
2. **Les pages Fame Software et The Fame Corporation listent désormais les 9 portails** avec liens vers `r3rproduction.github.io`. La page R3R Production, elle, ne liste toujours que 3 portails dans sa section « Nos portails ».
3. **Chikas et F.T.N. sont passés au gabarit riche** (lecteur 45 tours, compteurs, Top 5, réalisations) ; Fame Style a été enrichi (compilations Pt.1–3 décidées le 5 déc., chiffres du distributeur au 1er déc.). El-Padré a gagné sa pochette, sa durée (57:07) et 4 titres repérés. King Cognac Bear est resté au gabarit minimal.
4. **F.T.N. a changé de discographie :** de « 40 singles, aucun album » à « 3 albums, 31 titres », et de 3 membres connus à une formation complète de 5 membres depuis le 5 déc. 2026 (Jason Newsted à la basse, Dave Grohl à la guitare rythmique, selon la page).
5. **Chiffres Spotify/YouTube mis à jour au 5 déc. :** Fame Style 1 368 auditeurs/mois (contre 1 428 en nov.), « Faith to Black » 17 122 écoutes (contre 17 719), YouTube 1 733 vues (contre 1 710). Chikas : 1 auditeur mensuel Spotify (relevé 6 déc.). F.T.N. : 45 vidéos YouTube (contre 44).
6. **MarketPulse a basculé :** le 6 déc., l'exécution des ordres était inactive ; le 7 déc., la page affirme un serveur Cloudflare existant, une connexion NDAX « branchée (test) » et un ordre test réel de 5 $ en attente — tout en se contredisant elle-même (voir § 7).
7. **Rien de nouveau côté nouveautés :** dernière entrée le 3 déc. 2026 (« Mon compte ») sur toutes les pages ; bêta-testeurs toujours à 6/100, données du 4 déc. 2026, rondes R1–R44.
8. **Le spectacle du 12 déc. 2026 est confirmé en ligne :** Bar Hôtel Victoria, Joliette, 20 h 30 – 23 h 00 (entrée 20 h 00), MaximumEvent, billets sur `lepointdevente.com/billets/shownoeljoliette` (page accessible via navigateur ; le lien renvoie 403 en `curl`, probablement une protection anti-robot).

---

## Constats globaux

### Cohérence de l'écosystème
- **Bonne nouvelle :** les 15 sites sont en ligne, reliés entre eux, avec une navigation « Nos portails » / « Écosystème » cohérente sur la plupart des pages. Les 6 applications ont chacune leur adresse propre et fonctionnelle. OMEGA AI est bien présenté partout comme le cœur de l'écosystème.
- **App Connect :** toujours absent de toutes les pages (aucune occurrence du terme), alors qu'il figurait dans l'infographie de l'écosystème du 5 déc. 2026.
- **Deux gabarits d'artistes coexistent :** Chikas et F.T.N. (gabarit riche, 108–137 Ko, lecteur, compteurs), Fame Style (gabarit moyen, 34 Ko), El-Padré et King Cognac Bear (gabarit minimal, ~10 Ko, sections vides). L'expérience visiteur est très inégale d'un artiste à l'autre.

### Liens
- Audit ciblé des 136 URL internes : **134 en 200**. Seules exceptions : `lepointdevente.com/billets/shownoeljoliette` (403 en `curl`, mais page réelle et accessible via navigateur — protection anti-robot probable) et la racine `fame-server.thastevefame.workers.dev` (404, normal pour une racine d'API sans endpoint).
- **Piège d'adresse :** `thefamecorporation.github.io/bunkers-os` renvoie 404 ; la bonne adresse est `thefamecorporation.github.io/bunkers-os-zeta`. Quiconque devine l'adresse courte tombe sur une erreur.
- **Liens relatifs entre portails artistes** (`../chikas/`, etc.) : fonctionnels, mais ils supposent la structure actuelle ; les anciennes adresses `thefamecorporation.github.io/<artiste>/` sont bien en 404.
- Les statuts « Vérification… » / « Vérification de l'état… » des sections multi-connecteurs dépendent de JavaScript : sans JavaScript, ils restent figés sur ce texte d'attente. Il en va de même pour l'essentiel du contenu des 6 applications.

### Prix incohérents
- **Grille MP3 à deux versions :** Fame Style et F.T.N. affichent une grille détaillée (album 2 titres 0,79 $, 3 titres 1,19 $, 4 titres 1,59 $, 5 titres 1,79 $), alors que R3R Production, El-Padré et King Cognac Bear affichent « album 2–5 titres : 1,79 $ ». Un album de 2 titres coûte donc 0,79 $ sur un portail et 1,79 $ sur un autre. **À harmoniser d'urgence.**
- **Devises non précisées :** la plupart des prix des applications sont affichés en « $ » sans préciser $ CA ou $ US (seuls Business Ultimum et Bunkers OS indiquent $ US ; WB1 indique $ CA sur sa propre page seulement). Les prix annuels des applications ne correspondent pas à 12 × le mensuel (ex. Relay Solo 4,99 $/mois → 47,88 $/an) sans explication (2 mois offerts ? non indiqué).
- **WB1 / paiements :** les tarifs WB1 sont présentés comme une offre sur les portails, la page The Fame Corporation parle de paiements « par PayPal ou par facture KOHO FINANCIAL », mais la page WB1 affirme qu'aucune inscription n'est ouverte et qu'aucun paiement n'est accepté pour l'instant. Ces trois versions ne peuvent pas coexister.
- **Paiement MP3 :** PayPal non branché sur les 6 artistes — aucun achat MP3 n'est possible aujourd'hui, sur aucun portail.

### Chiffres contradictoires entre pages
- **Fame Style, auditeurs mensuels Spotify :** 1 428 (R3R Production et The Fame Corporation, nov. 2026) / **1 368** (portail Fame Style, relevé 5 déc. 2026) / **1 502** (section Téléchargement de la page R3R Production). Trois chiffres différents pour la même mesure.
- **Fame Style, « Faith to Black » :** 17 719 écoutes (R3R, TFC) contre **17 122** (portail, 5 déc.). **YouTube :** 1 710 vues (R3R, 4 déc.) contre **1 733** (portail, 5 déc.).
- **Steve Fame, auditeurs mensuels :** 70 (R3R, TFC, 28 nov.) contre 68 (Viberate, portail Steve Fame).
- **King Cognac Bear :** 1 auditeur/mois (R3R, TFC, nov.) contre « non mesurables » (portail).
- **F.T.N. :** 40 singles, aucun album (R3R) contre 3 albums, 31 titres (portail) ; 44 vidéos YouTube (R3R, 4 déc.) contre 45 (portail, 5 déc.) ; 31 titres contre « 32 titres en écoute gratuite sur 34 titres du lecteur » (même page).
- **Steve Fame :** 504 chansons, puis « 312 des 499 titres » (même page).
- **MarketPulse :** « branchée (test) » contre « non branchée / bloquée » (même page) ; solde de l'exemple daté du 3 déc. 2026, non revérifié depuis.

### Sections vides ou « à venir »
- **El-Padré :** « Vidéos », « Liens officiels », « OMEGA AI » — titres sans contenu. 16 titres de l'album sur 20 toujours inconnus.
- **King Cognac Bear :** aucune photo, aucun lien Spotify/YouTube cliquable, pas de section OMEGA AI ni multi-connecteurs.
- **F.T.N. :** « Vidéos », « Photos », « Le label », « Liens » — titres sans contenu. Booking à venir, Spotify et Audiomack à venir.
- **Chikas :** paroles à venir, booking à venir, Deezer/Audiomack à venir, autres vidéos à venir, compteur d'écoutes du portail non branché (route serveur absente).
- **Fame Style :** aucune biographie rédigée (« cette page ne présente que des faits vérifiés »).
- **R3R Production :** section « Nos portails » incomplète (3 au lieu de 9), section « Liens » avec texte « vérification… ».
- **Applications :** sans JavaScript, Relay, OMEGA AI, Business Ultimum, Bunkers OS et WB1 n'affichent quasiment rien ; MarketPulse affiche ses informations statiques seulement.
- **Fonctionnalités annoncées « à venir » partout :** chansons/vidéo serveur OMEGA AI, auto-invest MarketPulse, cartes VISA WB1, intérêts et virements WB1, paiement PayPal des MP3, album Stronger (2028).

### Vigilances (déjà connues, toujours valables)
- WB1 n'est pas une banque agréée ; aucun dépôt accepté ; fonds chez PayPal, vérification manuelle par Steve.
- Valeur de 2 500 000 $ US = projection (image « Estimated market value »).
- Notes bêta = notes individuelles d'IA (Steve, Gemini, ChatGPT, Perplexity, Copilot, Muse), 6/100 bêta-testeurs ; la « note affichée » suit une règle du cliquet (elle ne baisse jamais) et les moyennes par ronde (R44 : 7,2–7,8) sont inférieures aux meilleures notes individuelles mises en avant.
- Les affirmations spectaculaires de la page Steve Fame (DJ Khaled, iHeartRadio 2025, SXSW, Atlantic Records) ne sont pas sourcées sur la page : ne pas les reprendre en publicité sans vérification.
- La formation complète de F.T.N. annoncée le 5 déc. 2026 inclut deux noms très célèbres (Jason Newsted, Dave Grohl) : la page dit « annoncée par Steve », sans autre source — à confirmer avant toute communication externe.

---

## Recommandations concrètes

1. **Harmoniser la grille tarifaire MP3 (priorité 1) :** choisir une seule grille (paliers détaillés 0,79 $ / 1,19 $ / 1,59 $ ou forfait 2–5 titres à 1,79 $) et l'appliquer aux 6 artistes + à la page R3R Production.
2. **Clarifier MarketPulse (priorité 1) :** une seule version de l'état de la connexion NDAX sur la page — « branchée (test) » ou « non branchée » — et retirer les mentions contradictoires ; ne pas communiquer sur l'ordre test de 5 $ tant que l'état n'est pas établi.
3. **Synchroniser les chiffres Fame Style (priorité 2) :** une seule source de vérité par mesure, avec date de relevé (les relevés du 5 déc. 2026 du portail sont les plus récents) ; corriger les pages R3R Production et The Fame Corporation (1 428 → 1 368, 17 719 → 17 122, 1 710 → 1 733, et le « 1 502 » de la section Téléchargement).
4. **Corriger les autres chiffres divergents :** Steve Fame 70 vs 68 auditeurs ; King Cognac Bear 1 auditeur vs « non mesurables » ; F.T.N. 40 singles vs 31 titres, 31 vs 34 titres dans le lecteur, 44 vs 45 vidéos.
5. **Compléter ou retirer les sections vides :** El-Padré (Vidéos, Liens officiels), King Cognac Bear (photo, liens cliquables), F.T.N. (Vidéos, Photos, Le label, Liens), R3R Production (« Nos portails » : ajouter les 5 portails artistes ; « Liens » : retirer le texte « vérification… »).
6. **Préciser les devises partout :** « $ CA » ou « $ US » sur chaque prix des 6 applications, et expliquer les totaux annuels (2 mois offerts ou autre).
7. **Aligner les messages sur les paiements :** WB1 (aucun paiement accepté pour l'instant) contre les portails (tarifs présentés comme une offre) et la page The Fame Corporation (PayPal / KOHO FINANCIAL) — choisir une version et l'appliquer partout.
8. **Bunkers OS :** nommer partout « Bunkers OS Zeta » et éviter toute référence à l'adresse `/bunkers-os` (404).
9. **Mettre à jour « Nouveautés » :** dernière entrée le 3 déc. 2026 sur toutes les pages — ajouter la mise en ligne des 5 portails sur `r3rproduction.github.io` et les nouveautés du 5 déc. (formation F.T.N., compilations Fame Style).
10. **Vérifier avant de communiquer :** la formation complète de F.T.N. (Newsted, Grohl) et les réalisations DJ Khaled / iHeartRadio / SXSW / Atlantic Records de Steve Fame — ne pas les utiliser en publicité tant qu'elles ne sont pas confirmées par une source indépendante.
11. **Accessibilité sans JavaScript :** les 6 applications n'affichent quasiment rien sans JavaScript ; au minimum, afficher les prix, les tarifs et les contacts en contenu statique sur chaque page d'application.
12. **Brancher le paiement MP3 ou retirer les boutons « Télécharger » payants :** aujourd'hui, tous les boutons affichent « Paiement bientôt disponible » — aucun revenu possible.

---

*Rapport établi le 7 décembre 2026 à partir des sites en ligne, sans modification. Méthode : lecture directe (`browser.open`, `curl`) des 15 adresses ; audit ciblé de 136 URL internes (134 en 200).*
