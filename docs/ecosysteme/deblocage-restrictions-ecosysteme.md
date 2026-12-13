# Déblocage des restrictions — écosystème complet The Fame Corporation

**Date :** 7 décembre 2026
**Demande de Steve :** débloquer toutes les restrictions inscrites dans les serveurs de l'écosystème complet.
**Portée retenue dans ce plan : déblocage UNIQUEMENT pour le compte créateur vérifié de Steve — jamais pour tout le monde, jamais pour les autres utilisateurs.**
**Méthode :** lecture seule des sites en ligne (7 déc. 2026, `curl` + analyse des pages servies) et des deux rapports locaux `analyse-15-sites-2026-12-07.md` et `omega-ai-generation-mp3-jpg-mp4.md`. Rien n'a été modifié, rien déployé, aucun dépôt GitHub touché, aucune dépense.

> ⚠️ **Lecture essentielle avant tout : la plupart des « restrictions » ne sont pas des verrous qu'on peut simplement ouvrir.**
>
> 1. **Certaines n'existent pas encore côté serveur.** La double vérification par PIN, censée authentifier le compte créateur, est écrite noir sur blanc sur toutes les pages : « La double vérification par PIN n'est pas encore activée sur le serveur. » Autrement dit, le mécanisme même qui devrait prouver que c'est Steve n'est pas encore branché côté serveur. On ne peut pas débloquer « pour le créateur seulement » tant que le serveur ne sait pas reconnaître le créateur de façon fiable.
> 2. **Certaines sont des fonctionnalités absentes, pas des restrictions.** L'exécution d'ordres MarketPulse, les dépôts WB1, le serveur OAuth de Relay, la génération OMEGA AI : rien de tout cela n'existe encore. Il n'y a rien à « débloquer » — il faut construire, puis décider des limites.
> 3. **Certaines ne peuvent pas être levées par Fame Software, même pour Steve.** Les refus des fournisseurs (Suno, OpenAI, Google Veo, RoEx, NDAX, Meta, Google, Microsoft), la loi (droit d'auteur, identité, blanchiment d'argent, activité bancaire sans agrément) et les règles des plateformes ne dépendent pas du serveur `fame-server.thastevefame.workers.dev`.
> 4. **Lever une restriction pour tout le monde serait dangereux et, pour l'argent réel, irresponsable.** C'est pourquoi ce plan ne propose le déblocage que pour le compte créateur vérifié, avec journalisation obligatoire et alertes de dépense — et liste au § 5 les restrictions qui ne doivent **jamais** être levées, même pour Steve.

Serveur concerné : `fame-server.thastevefame.workers.dev` (principal) et `fame-server-backup.thastevefame.workers.dev` (secours). La racine du Worker répond aujourd'hui `404 {"error":"not_found","message":"Route inconnue : GET /"}` — normal pour une API sans route à la racine, pas une restriction à lever.

---

## 1. Principe du déblocage « compte créateur »

Le modèle est celui déjà défini pour OMEGA AI (§ 11 du plan de génération) et étendu ici aux 6 applications :

- **Qui :** une seule personne, Steve Pronovost, compte `owner` (rôle `owner` / créateur). Les comptes « owner » (Steve) et « VIP » sont créés par l'administrateur — aucun compte ne peut se promouvoir `owner` tout seul.
- **Comment il est reconnu :** courriel + mot de passe, **double PIN à 4 chiffres (les deux PIN différents) ou empreinte digitale (WebAuthn)** enregistrée sur son appareil. C'est le système d'authentification déjà en place dans les pages.
- **Vérification côté serveur, à chaque requête :** le Worker lit le rôle dans sa propre base, à partir de la session authentifiée. Le rôle n'est **jamais** décidé par le navigateur : un drapeau, un cookie ou un paramètre d'URL ne peut pas donner le rôle créateur. Sans session `owner` vérifiée, les limites normales s'appliquent.
- **Un seul compte créateur.** Pas de deuxième `owner`, pas de délégation, pas de copie du rôle sur un autre courriel.
- **Journalisation jamais désactivée** (voir § 6) et **alertes de dépense** (voir § 6.4) : sans quota, mais avec une facture suivie.
- **Ce qui reste, même pour Steve :** les refus des fournisseurs, la loi, les coûts fournisseurs (comptabilisés), et la liste du § 5.

**Prérequis n° 1, bloquant : activer la double vérification PIN côté serveur.** Aujourd'hui, la note « La double vérification par PIN n'est pas encore activée sur le serveur » apparaît sur toutes les pages. Tant que ce n'est pas fait, le « mode créateur » ne repose que sur la session locale — insuffisant pour lever des limites d'argent réel. Voir § 7, étape 0.

---

## 2. Inventaire des restrictions inscrites côté serveur

Chaque restriction est notée avec : où elle est inscrite, à qui elle s'applique aujourd'hui, ce qui se passerait si on la levait **pour tout le monde**, et ce qui se passerait si on la levait **uniquement pour le compte créateur de Steve**.

### 2.1 OMEGA AI — chat (existe aujourd'hui)

| # | Restriction | Où elle est inscrite | S'applique à qui aujourd'hui | Si levée pour tout le monde | Si levée pour le créateur seulement |
|---|---|---|---|---|---|
| O1 | **Quota quotidien du chat IA** — message d'erreur « quota quotidien épuisé, retour demain » (code serveur `ai_unavailable`, HTTP 502) et limite de débit (HTTP 429, avec délai de réessai) | Serveur Fame (Worker) + code de la page Relay/OMEGA AI qui interprète ces codes | Tous les utilisateurs, y compris Steve aujourd'hui | Le coût du modèle IA exploserait ; un seul utilisateur (ou un robot) pourrait vider le quota du mois en une journée. Risque de facture incontrôlée et de coupure pour tous. | **Levable.** Steve peut discuter sans quota quotidien ni limite de débit côté OMEGA AI. Coûts comptabilisés, alerte de dépense (§ 6.4). Les fournisseurs IA peuvent toujours refuser ou limiter (voir O4). |
| O2 | **Filtre de contenu du chat** (contenu explicite, imitation, marques — dans le plan de génération, § 7 étape 10) | Worker (à construire pour la génération ; pour le chat, filtre du fournisseur du modèle) | Tous les utilisateurs | Contenu explicite, usurpation d'identité, marques : risque de bannissement par le fournisseur IA et de responsabilité pour le label. | **Levable pour le filtre OMEGA AI seulement** (ses propres commandes passent telles quelles vers le fournisseur). **Non levable : le filtre du fournisseur** (voir O4) et la loi (§ 5). |
| O3 | **Connexion obligatoire** — aucun chat / aucune génération sans compte connecté (courriel + PIN / empreinte) | Page OMEGA AI + Worker | Tous les utilisateurs | Sans compte, impossible de facturer, de journaliser ou de limiter : abus anonyme garanti. | **Non levable, même pour Steve.** Le compte créateur est justement ce qui permet de le reconnaître. Sans connexion, il n'y a pas de « créateur ». |
| O4 | **Refus et limites des fournisseurs IA** (modèle de chat, Suno, OpenAI, Google Veo, RoEx) | Chez les fournisseurs, hors du serveur Fame | Tout le monde, y compris Steve | — | **Impossible à lever.** OMEGA AI ne peut pas forcer un fournisseur à accepter une demande que le fournisseur refuse. Le travail échoue avec le message du fournisseur ; il faut reformuler. |

### 2.2 OMEGA AI — génération MP3 / JPG / MP4 et Hyper-Mastering (à construire, plan du 7 déc. 2026)

Ces restrictions sont **proposées dans le plan, pas encore en place** : il n'y a rien à débloquer aujourd'hui, il faut les écrire dans le Worker en prévoyant dès le départ l'exemption créateur.

| # | Restriction (prévue) | Où elle sera inscrite | S'applique à qui | Si levée pour tout le monde | Si levée pour le créateur seulement |
|---|---|---|---|---|---|
| G1 | **Quotas Pro** : 5 chansons, 10 images, 1 clip vidéo 5 s par mois inclus (abonnement 1,99 $/mois) ; au-delà, paiement à l'unité | Worker, routes `/api/omega/generate`, `/api/omega/jobs/:id`, `/api/omega/credits` (à construire) | Abonnés Pro | Génération illimitée pour 1,99 $/mois : chaque abonné coûterait plus cher qu'il ne paie (une vidéo seule coûte 0,25–1,20 $). Faillite du modèle. | **Levable.** Aucun quota pour Steve. Coûts fournisseurs comptabilisés, alerte à 100 $ CA/mois proposée. |
| G2 | **Limites de taille / durée** : MP3 30 s–4 min, clip 5–10 s (720p par défaut, 1080p Pro), mastering 10 min / 200 Mo max, prompt max 1 000 caractères, 1 génération à la fois par utilisateur | Worker + fournisseurs | Tous les utilisateurs | Files d'attente saturées, fichiers énormes, coûts par génération multipliés. | **Levable pour les limites OMEGA AI** (durées et tailles plus grandes acceptées), **dans la limite de ce que le fournisseur accepte** (ex. RoEx : 10 min max par piste — impossible à dépasser côté Fame). |
| G3 | **Filtres de génération** : pas de voix d'artiste réel, pas de paroles copiées, pas de visage de personne réelle, pas de logo de marque, pas de contenu explicite | Worker (filtre OMEGA AI) + fournisseurs | Tous les utilisateurs | Risque juridique direct (droit d'auteur, droit à l'image) et bannissement fournisseur. | **Levable pour le filtre OMEGA AI seulement.** Reste : filtre fournisseur + loi (§ 5). L'avertissement sur les droits reste affiché, même pour Steve. |
| G4 | **File d'attente / 1 travail à la fois** par utilisateur ; aperçu A/B 30 s avant paiement du mastering | Worker (file de jobs) | Tous les utilisateurs | Surcharge du Worker et des fournisseurs, délais pour tous. | **Levable : file prioritaire** pour Steve, et master complet direct sans passer par l'aperçu s'il le veut. |
| G5 | **Conservation des fichiers** : générés/masterisés 30 jours, sources du mastering 7 jours, lien signé 24 h | Bucket R2 `omega-generations` (à créer) | Tous les utilisateurs | Stockage qui grandit sans fin, coût R2 et risque de diffusion prolongée de fichiers contestés. | **Ajustable pour Steve seulement** (ex. conservation 90 jours pour ses propres fichiers), jamais illimitée. Les sources du mastering restent supprimées après 7 jours (elles ne servent plus une fois le master livré). |
| G6 | **Paiement avant génération** : débit des crédits avant l'appel payant au fournisseur | Worker + PayPal/Stripe (non branchés aujourd'hui) | Tous les utilisateurs | Générations gratuites pour tous = facture fournisseur payée par Steve. | **Levable pour Steve seulement** : ses générations ne sont pas bloquées par un solde de crédits, mais **leurs coûts sont comptabilisés** (voir § 6.4). Le paiement fournisseur reste dû, par Steve. |
| G7 | **Prix affichés** : chanson 0,19 $/min (tenable), vidéo 0,99 $/min (**intenable** : coût fournisseur 3,00–7,20 $/min, perte de 2 à 6 $ par minute vendue), JPG sans prix, mastering 4,99 $ / 5,99 $ / 6,99 $ CA proposés | Portail Fame Software + plan § 6 | Clients | — | **Ce ne sont pas des restrictions à lever, ce sont des prix à corriger avant le lancement.** Le prix vidéo doit être relevé (proposition : 0,99 $ à 2,99 $ le clip selon durée/son/résolution). Le mastering ne peut pas être inclus dans Pro à 1,99 $/mois (coût fournisseur ~2,40–3,00 $ CA par piste). Décision de Steve requise. |

### 2.3 MarketPulse — trading NDAX (le plus sensible : argent réel)

C'est ici que « débloquer toutes les restrictions » est le plus dangereux si on le comprend mal. Les limites de MarketPulse ne protègent pas seulement Steve : elles protègent **chaque futur client** et l'argent réel déposé chez NDAX.

**État actuel vérifié le 7 déc. 2026 — contradiction interne grave à régler d'abord :** la page affirme à la fois que la connexion NDAX est « branchée (test) », que l'exécution est « branchée (test) » avec un ordre test réel de 5 $ en attente de la session de Steve, **et** que la connexion est « non branchée », qu'« aucune connexion technique active » n'existe et que « l'exécution est bloquée pour tous les clients ». Les deux versions ne peuvent pas coexister. **Aucun déblocage de trading ne doit avoir lieu tant que l'état réel de la connexion n'est pas établi et écrit en une seule version sur la page.**

| # | Restriction | Où elle est inscrite | S'applique à qui aujourd'hui | Si levée pour tout le monde | Si levée pour le créateur seulement |
|---|---|---|---|---|---|
| M1 | **Max 10 $ par ordre** (test : premier ordre 5 $) ; limites serveur affichées « 5 $ par ordre / perte max 5 $ au total » | Page MarketPulse + Worker (limites de test approuvées par Steve le 3 déc. 2026) | Steve (test) et, demain, chaque client | Un client pourrait passer un ordre de tout son solde en un clic, par erreur ou par panique. Perte potentiellement totale en une opération. | **Relevable, pas supprimable.** Pour Steve seulement, le plafond par ordre peut être relevé (montant à fixer par Steve, ex. 25 $ ou 50 $ en test), avec confirmation explicite avant chaque ordre au-delà du plafond pré-approuvé. Jamais d'ordre sans plafond. |
| M2 | **Perte max 5 $ au total** (test) ; perte max par profil : Prudent 17,5 % du solde, Équilibré 25 %, Agressif 37,5 % ; réserve non investie 75 % / 50 % / 25 % ; plafond par actif 35 % du portefeuille | Page MarketPulse + Worker | Steve (test) ; profils proposés à chaque client | Un client en profil Prudent pourrait perdre 100 % de son solde. La réserve et le plafond par actif sont les seuls garde-fous contre une concentration totale sur un actif. | **Relevable avec un nouveau plafond explicite, pas supprimable.** Steve peut choisir un profil plus agressif pour son propre compte et fixer sa propre perte max (en $ et en %), confirmée par écrit dans le Worker. Le plafond par actif (35 %) et la réserve minimale restent, même pour lui. |
| M3 | **5 ordres par jour maximum** | Page MarketPulse + Worker | Steve (test) et chaque client | Trading frénétique, frais multipliés, décisions impulsives en boucle. | **Relevable pour Steve seulement** (ex. 10 ou 20 ordres/jour en test), avec journal complet. Jamais illimité : un nombre fini, écrit dans le Worker. |
| M4 | **Retraits interdits** — « ordres autorisés, retraits interdits », « aucun droit de retrait ne doit être accordé à la connexion, quelle que soit la route d'exécution choisie », pour Steve comme pour chaque futur client ; la clé API NDAX ne doit jamais avoir le droit de retrait | Page MarketPulse (répété plusieurs fois) + configuration de la clé NDAX côté serveur | Tout le monde, y compris Steve | **Catastrophique.** Si une clé avec droit de retrait fuit (ou si un compte est compromis), les fonds de tous les clients peuvent être vidés vers un portefeuille externe. Irréversible en crypto. | **JAMAIS levée, même pour Steve.** Voir § 5. Steve retire ses fonds directement dans NDAX, jamais via MarketPulse. |
| M5 | **Kill switch** — lu sur le serveur à chaque chargement ; si armé, aucun ordre ne part ; arrêt d'urgence permanent en un geste | Worker + page MarketPulse | Tout le monde | Sans kill switch, aucune façon d'arrêter un moteur qui s'emballe (bug, mauvaise analyse, compte compromis). | **JAMAIS levé, même pour Steve.** Voir § 5. Le kill switch reste armé par défaut et doit être désarmé explicitement pour la session. Steve peut le désarmer pour sa session — c'est son usage normal, pas sa suppression. |
| M6 | **Auto-action désactivée par défaut** (boucle toutes les 15 min) ; exécution automatique « non branchée » | Page MarketPulse + Worker | Tout le monde | Des ordres automatiques partiraient sans que personne ne les ait vus, sur la base d'une analyse non validée. | **Activable par Steve pour son propre compte seulement**, après confirmation explicite, avec les plafonds M1–M3 et le kill switch M5 en place. Jamais activée par défaut pour les clients. |
| M7 | **Montant maximal et perte maximale « non confirmés »** — l'exécution est bloquée tant qu'ils ne sont pas fixés | Page MarketPulse | Tout le monde | — | **Ce n'est pas une restriction à lever, c'est une condition à remplir.** Steve doit confirmer ses propres montants (en $) avant toute activation, même pour lui. |
| M8 | **Minimum NDAX 0,00001 BTC ≈ 0,75 $ CA** par ordre ; vérification des fonds avant envoi | Règles NDAX + Worker | Tout le monde | — | **Impossible à lever** : c'est une règle de la plateforme NDAX, pas de Fame Software. |
| M9 | **Cours rafraîchis toutes les 60 s** ; simulation séparée (1 000 $ fictifs) du réel | Worker + page MarketPulse | Tout le monde | — | **Non concerné par le déblocage.** La simulation reste fictive et séparée du réel, même pour Steve : on ne mélange jamais argent fictif et argent réel. |
| M10 | **Journal des transactions** — chaque exécution, refus ou blocage réel consigné, horodaté (cours, courtier, réponse) | Worker (journal) | Tout le monde | Sans journal, impossible de prouver ce qui a été fait, ni de détecter une anomalie. | **JAMAIS désactivé, même pour Steve.** Voir § 5 et § 6. |

### 2.4 WB1 — « banque » sans agrément (argent de clients : ne pas débloquer)

| # | Restriction | Où elle est inscrite | S'applique à qui aujourd'hui | Si levée pour tout le monde | Si levée pour le créateur seulement |
|---|---|---|---|---|---|
| W1 | **Aucune inscription ouverte, aucun paiement accepté pour l'instant** ; aucune inscription, ni liste d'attente, ni bouton de dépôt | Page WB1 | Tout le monde | Ouvrir des comptes et accepter des dépôts sans agrément bancaire, sans ségrégation des fonds et sans protection des dépôts : **illégal au Canada** (activité bancaire sans permis) et dangereux pour les clients. | **JAMAIS levée pour les clients, même par Steve.** Voir § 5. Steve peut tester son propre dossier (voir W6), pas ouvrir WB1 au public. |
| W2 | **Agrément bancaire, protection des dépôts et audits indépendants requis avant tout dépôt** ; inscription seulement après l'agrément, dans l'application officielle, jamais via un lien reçu par courriel ou message | Page WB1 | Tout le monde | — | **Impossible à lever côté serveur.** Ce sont des conditions légales et réglementaires, pas des réglages. |
| W3 | **KYC : identité vérifiée (pièce d'identité) et adresse avant ouverture de compte** ; plafonds, pays autorisés et gel du compte réglables depuis l'app | Page WB1 (prévu) | Futurs clients | Ouvrir des comptes anonymes : violation des règles anti-blanchiment (AML). | **JAMAIS levée, même pour Steve.** Voir § 5. Steve peut vérifier son propre dossier, pas dispenser des clients de KYC. |
| W4 | **Dépôts sur le PayPal personnel de Steve, confirmation manuelle par Steve, fonds « en attente de confirmation »** ; PayPal.me/thastevefame « non actif pour l'instant, les dépôts étant fermés » ; le secours n'a pas les secrets PayPal et ne peut ni confirmer ni traiter un dépôt | Page WB1 + Worker (principal seulement) | Tout le monde | Dépôts automatiques sans vérification : fonds attribués au mauvais profil, ou inventés. | **Partiellement assouplissable pour le compte de Steve lui-même** (il peut tester le parcours de confirmation sur son propre dépôt), **jamais automatisée pour les clients** tant que le branchement automatique n'est pas construit et testé. La confirmation manuelle par Steve reste la règle pour les dépôts clients. |
| W5 | **Cartes VISA, intérêts automatiques, virements entre comptes, auto-investissement via MarketPulse : à venir / inactifs** ; aucun partenariat bancaire signé | Page WB1 | Tout le monde | Promettre des cartes et des intérêts qu'on ne peut pas fournir : fausse représentation. | **Non levable** : ce sont des fonctionnalités absentes, pas des restrictions. Il faut des partenariats et des branchements, pas un interrupteur. |
| W6 | **WB1 ne détient aucun argent ; fonds chez PayPal ; « WB1 n'est pas un établissement bancaire agréé »** (avertissement répété) | Page WB1 | Tout le monde | — | **Non levable.** C'est un fait juridique, pas un réglage. |
| W7 | **Attribution manuelle des numéros de compte WB1 par Steve** ; suivi des dépôts par numéro ; mise à jour des profils à la main | Page WB1 | Steve (opérateur) | — | **Assouplissable pour Steve seulement** dans un but de test (génération automatique du numéro pour son propre compte test), mais l'automatisation pour les clients attend le branchement serveur (v1.3.35 ne le branche pas encore). |

### 2.5 Relay — messagerie unifiée (serveur OAuth inexistant)

| # | Restriction | Où elle est inscrite | S'applique à qui aujourd'hui | Si levée pour tout le monde | Si levée pour le créateur seulement |
|---|---|---|---|---|---|
| R1 | **Serveur Relay sécurisé (OAuth) inexistant** — « une page statique ne peut pas recevoir ni protéger les jetons » ; chaque canal est bloqué : WhatsApp, Messenger, Instagram, Telegram, courriel, SMS | Page Relay | Tout le monde | — | **Non levable.** Il faut construire le serveur OAuth. Aucun interrupteur ne remplace l'autorisation officielle de Meta, Google ou Microsoft. |
| R2 | **Aucun compte connecté, aucun message reçu, lu ou conservé par Relay** aujourd'hui | Page Relay | Tout le monde | — | **Non levable** tant que le serveur n'existe pas. Et même après : Steve ne peut pas lire les messages des autres clients — voir § 5. |
| R3 | **Inscription avec courriel + vérification en deux étapes ; chaque client connecte ses propres comptes** | Page Relay | Chaque client | Comptes sans vérification : usurpation d'identité, envoi de messages au nom d'autrui. | **Non levable, même pour Steve.** La vérification en deux étapes protège aussi son compte. Le compte créateur ne dispense pas de s'authentifier. |
| R4 | **Quota quotidien OMEGA AI dans Relay** (même moteur que O1 : « quota quotidien épuisé, retour demain », HTTP 429) | Worker + code Relay | Tous les utilisateurs | Voir O1. | **Levable pour Steve seulement**, comme O1. |

### 2.6 Business Ultimum — gestion d'entreprise

| # | Restriction | Où elle est inscrite | S'applique à qui aujourd'hui | Si levée pour tout le monde | Si levée pour le créateur seulement |
|---|---|---|---|---|---|
| B1 | **Comptes clients multi-utilisateurs non ouverts** ; synchronisation serveur tentée seulement quand les endpoints `/api/bu/…` répondent ; sauvegarde locale immédiate, abonnements et paiements saisis à la main limités à la session | Page Business Ultimum + Worker | Tout le monde | Des clients partageraient des données d'entreprise sans isolation des comptes : fuite de données entre entreprises. | **Testable par Steve sur son propre dossier seulement** (compte test multi-utilisateurs), pas ouvert aux clients tant que l'isolation des données n'est pas prouvée. |
| B2 | **Inscriptions Executive (149 $ US/mois) et Enterprise (499 $ US/mois) non ouvertes : aucun abonnement ne peut être souscrit ni payé** ; paiement manuel (document + coordonnées), aucun encaissement automatique branché | Page Business Ultimum | Tout le monde | Vendre un abonnement qu'on ne peut pas encaisser ni fournir : fausse représentation. | **Non levable pour les clients.** Steve peut tester le parcours d'inscription sur son propre compte, sans encaisser qui que ce soit. |
| B3 | **Aucun paiement exécuté ni envoyé par la page** — elle calcule et suit seulement | Page Business Ultimum | Tout le monde | — | **Non levable** : fonctionnalité absente, pas restriction. |

### 2.7 Bunkers OS Zeta — navigateur sécurisé

| # | Restriction | Où elle est inscrite | S'applique à qui aujourd'hui | Si levée pour tout le monde | Si levée pour le créateur seulement |
|---|---|---|---|---|---|
| K1 | **Vente non ouverte : aucun achat possible, aucun paiement accepté** (licence à vie 99,79 $ US affichée) | Page Bunkers OS Zeta | Tout le monde | Vendre sans pouvoir encaisser ni livrer. | **Non levable pour les clients.** Steve peut tester le parcours d'achat sur son propre compte. |
| K2 | **Bouclier par session** : HTTPS forcé, traqueurs retirés, liens risqués bloqués avant ouverture ; historique limité à la session | Page Bunkers OS Zeta | Chaque utilisateur | Lever le Bouclier pour tous, c'est retirer la protection qui est le produit lui-même. | **Réglable par Steve pour sa propre session seulement** (il peut désactiver le Bouclier sur son navigateur, pour un test), jamais imposé aux autres utilisateurs. |
| K3 | **Vérification d'accès par courriel — rôle et droits vérifiés** | Page Bunkers OS Zeta + Worker | Chaque utilisateur | Accès sans vérification : n'importe qui utiliserait les services payants. | **Non levable.** La vérification du rôle est ce qui distingue le créateur des autres. |

### 2.8 R3R Production et les 5 portails artistes — MP3 et contenus

| # | Restriction | Où elle est inscrite | S'applique à qui aujourd'hui | Si levée pour tout le monde | Si levée pour le créateur seulement |
|---|---|---|---|---|---|
| P1 | **Paiement PayPal des MP3 non branché** (« Paiement bientôt disponible ») — aucun achat MP3 possible, sur aucun des 6 artistes | Pages R3R + 5 portails | Tout le monde | — | **Non levable par un interrupteur** : il faut brancher PayPal (ou Stripe). Steve peut tester le parcours avec son propre compte PayPal, sans vendre à des clients tant que le paiement n'est pas branché. |
| P2 | **Compteur d'écoutes du portail non branché** (Chikas : route `/api/listens/total` absente, serveur v1.3.39) | Page Chikas + Worker | Tout le monde | — | **Non levable** : route absente, à construire. |
| P3 | **Sections vides / « à venir »** : booking, paroles, vidéos, Deezer/Audiomack/Spotify, photos | Pages artistes | Tout le monde | — | **Non levable** : ce sont des contenus manquants, pas des restrictions. La règle de Steve s'applique : si l'information est manquante, la section reste vide, sans texte de remplissage. |
| P4 | **Grille de prix MP3 à deux versions** (album 2 titres : 0,79 $ sur Fame Style/F.T.N., 1,79 $ ailleurs) | Pages R3R + portails | Clients | — | **Non levable** : c'est une incohérence à harmoniser (une seule grille), pas une restriction. |

### 2.9 Compte Fame (PIN) — l'authentification elle-même

| # | Restriction | Où elle est inscrite | S'applique à qui aujourd'hui | Si levée pour tout le monde | Si levée pour le créateur seulement |
|---|---|---|---|---|---|
| A1 | **Double vérification par PIN non activée sur le serveur** (note sur toutes les pages) | Pages des 6 applications + Worker | Tout le monde | — | **À activer, pas à lever.** C'est le prérequis n° 1 (§ 1, § 7 étape 0). Sans elle, le « compte créateur » n'est pas prouvé côté serveur. |
| A2 | **Après 5 échecs de PIN, compte verrouillé 5 minutes** ; les actions sensibles (confirmer un dépôt, révoquer une clé, révéler un jeton) exigent une re-vérification | Pages des 6 applications + Worker | Chaque utilisateur | Sans verrouillage, un attaquant peut essayer tous les codes PIN (10 000 combinaisons pour 4 chiffres, bien moins en pratique). Sans re-vérification, une session volée suffit pour les actions sensibles. | **JAMAIS levé, même pour Steve.** Voir § 5. Le verrouillage et la re-vérification protègent son propre compte. En cas de PIN oubliés, Steve (en tant qu'opérateur) réinitialise les PIN — c'est la procédure prévue, pas un contournement. |
| A3 | **Comptes « owner » et « VIP » créés par l'administrateur seulement** ; inscription client libre, mais jamais `owner` | Pages des 6 applications | Tout le monde | N'importe qui pourrait se créer un compte `owner` et lever toutes les restrictions pour lui-même. | **JAMAIS levé.** Voir § 5. C'est la clé de voûte de tout le plan : si n'importe qui peut devenir créateur, le « déblocage créateur » devient un déblocage pour tout le monde. |
| A4 | **Empreinte digitale liée à l'appareil** ; sur un nouvel appareil, nouvelle vérification complète | Pages des 6 applications + WebAuthn | Chaque utilisateur | — | **Non levable, même pour Steve.** C'est ce qui empêche qu'une session volée sur un autre appareil donne le rôle créateur. |

### 2.10 Serveur et infrastructure

| # | Restriction | Où elle est inscrite | S'applique à qui | Si levée pour tout le monde | Si levée pour le créateur seulement |
|---|---|---|---|---|---|
| S1 | **Limites de débit et quotas du Worker Cloudflare** (plan payant à partir de 5 $/mois) et des fournisseurs | Cloudflare + fournisseurs | Tout le trafic | Le Worker serait saturé ou la facture Cloudflare exploserait. | **Partiellement relevable pour Steve** (file prioritaire, voir G4), **jamais supprimable** : les limites de la plateforme restent. |
| S2 | **Politique de sécurité du contenu (CSP)** : `connect-src` limité à `fame-server.thastevefame.workers.dev` et au secours ; `object-src 'none'` ; `frame-ancestors 'none'` (page OMEGA AI) | En-têtes / balise meta des pages | Tout le monde | Autoriser n'importe quelle origine, c'est ouvrir la porte aux attaques par injection (vol de session, exfiltration de clés). | **Non levable en général.** Une origine supplémentaire ne s'ajoute que si un fournisseur précis l'exige, après vérification, et pour tout le monde de la même façon — jamais « pour le créateur seulement », car la CSP est une protection du navigateur, pas un quota. |
| S3 | **Secrets API uniquement dans les secrets du Worker, jamais dans le code ni dans GitHub** | Plan OMEGA AI § 7–8 | Développeurs (Kit/Kit1) | Clés exposées publiquement : n'importe qui utiliserait les comptes fournisseurs de Steve et viderait ses crédits. | **JAMAIS levé, même pour Steve.** Voir § 5. Les clés ne passent jamais par le chat ni par le navigateur. |

---

## 3. Ce qui est débloqué pour le compte créateur (récapitulatif)

| Application | Débloqué pour Steve seulement | Reste en place, même pour Steve |
|---|---|---|
| **OMEGA AI — chat** | Quota quotidien, limite de débit, filtre OMEGA AI | Connexion obligatoire, filtre fournisseur, loi, journalisation, coûts comptabilisés |
| **OMEGA AI — génération** | Quotas Pro, limites OMEGA AI de taille/durée, filtre OMEGA AI, file prioritaire, aperçu mastering facultatif, conservation prolongée (90 jours max) de ses propres fichiers | Limites fournisseurs (RoEx 10 min, Veo 8 s/clip…), loi, journalisation, coûts comptabilisés, paiement fournisseur dû |
| **MarketPulse** | Plafond par ordre relevé (montant à fixer), perte max relevée (montant à fixer, confirmé par écrit), ordres/jour relevés (nombre fini à fixer), auto-action activable pour son compte, kill switch désarmable pour sa session | Retraits interdits, kill switch (jamais supprimé), journal, profils avec réserve et plafond par actif, confirmation des montants avant activation, minimum NDAX |
| **WB1** | Test de son propre dossier et du parcours de confirmation sur son propre dépôt | Aucune ouverture aux clients, aucun dépôt client accepté, KYC, agrément, cartes, intérêts, virements, auto-invest — tant que les conditions légales ne sont pas remplies |
| **Relay** | Quota OMEGA AI (comme O1) ; test de ses propres comptes connectés quand le serveur existera | Serveur OAuth à construire, autorisations Meta/Google/Microsoft, vérification en deux étapes, aucune lecture des messages d'autrui |
| **Business Ultimum** | Test multi-utilisateurs sur son propre dossier | Ouverture aux clients, abonnements payants, encaissement automatique — tant que l'isolation des données et le paiement ne sont pas branchés |
| **Bunkers OS Zeta** | Bouclier désactivable pour sa propre session (test) ; test du parcours d'achat sur son propre compte | Vente aux clients, vérification d'accès par courriel, rôle vérifié côté serveur |
| **R3R / portails artistes** | Test du parcours d'achat MP3 sur son propre compte quand PayPal sera branché | Paiement à brancher d'abord ; sections vides (contenus manquants, pas des restrictions) ; grille de prix à harmoniser |

---

## 4. Synthèse en une phrase

**Pour Steve seulement, on lève les quotas, les limites de débit, les filtres propres à OMEGA AI et les plafonds de test — on ne lève jamais ce qui touche à l'argent des autres, à la loi, à la sécurité des comptes et à la journalisation.** Le tableau du § 3 est la référence ligne par ligne ; le § 5 est la liste des interdictions absolues.

---

## 5. Restrictions qui ne doivent JAMAIS être levées, même pour le créateur

| # | Restriction | Raison |
|---|---|---|
| N1 | **Retraits NDAX interdits** (M4) — la clé API ne doit jamais avoir le droit de retrait, pour Steve comme pour chaque client | Argent réel, irréversible en crypto. Une clé avec droit de retrait qui fuit vide les comptes. Steve retire ses fonds directement dans NDAX. |
| N2 | **Kill switch MarketPulse** (M5) — jamais supprimé ; armé par défaut, désarmé explicitement pour la session | Seul moyen d'arrêter un moteur qui s'emballe. Le désarmer pour une session est normal ; le supprimer ne l'est pas. |
| N3 | **Journalisation** (M10, OMEGA AI § 11.4, et toutes les applications) — journal d'audit côté serveur, conservé au moins 12 mois, non effaçable depuis le navigateur | Sans journal, impossible de prouver ce qui a été fait, de retrouver un coût, ou de détecter un compte compromis. C'est aussi la protection de Steve en cas de contestation. |
| N4 | **Ouverture de WB1 aux clients et acceptation de dépôts clients** (W1–W3) avant agrément bancaire, protection des dépôts, audits et KYC | Activité bancaire sans permis au Canada ; fonds de clients sans ségrégation ni protection. Risque pénal et financier majeur pour Steve personnellement. |
| N5 | **KYC / anti-blanchiment** (W3) — identité vérifiée avant ouverture de compte | Obligation légale (AML). Aucun serveur ne peut dispenser qui que ce soit de la loi. |
| N6 | **Verrouillage après 5 échecs de PIN et re-vérification pour les actions sensibles** (A2) | Protège le compte de Steve lui-même contre les attaques par force brute et les sessions volées. |
| N7 | **Création du rôle `owner` par l'administrateur seulement** (A3) — personne ne peut se promouvoir créateur | Si n'importe qui peut devenir `owner`, tout le plan s'effondre : le déblocage « créateur seulement » devient un déblocage pour tout le monde. |
| N8 | **Refus des fournisseurs et loi** (O4, G3) — Suno, OpenAI, Google, RoEx, NDAX, Meta, Google, Microsoft ; droit d'auteur, droit à l'image, contenu illégal | Hors du contrôle de Fame Software. Aucune exemption côté Fame ne peut forcer un fournisseur à accepter, ni rendre légal un contenu illégal. |
| N9 | **Secrets API dans les secrets du Worker seulement** (S3) — jamais dans le code, jamais dans GitHub, jamais dans le chat ni dans le navigateur | Clés exposées = crédits vidés par n'importe qui, et comptes fournisseurs compromis. |
| N10 | **Isolation des données entre clients** (B1, R2) — Steve ne peut pas lire les messages, les comptes NDAX, les dossiers WB1 ou les données d'entreprise d'autrui | Confidentialité des clients et responsabilité du label. Le compte créateur donne des droits sur ses propres données et sur l'administration, pas un accès aux données privées des autres. |
| N11 | **Séparation simulation / réel** (M9) — l'argent fictif (1 000 $ simulés) ne se mélange jamais avec l'argent réel | Mélanger les deux, c'est fausser les comptes et risquer d'envoyer un ordre réel en croyant simuler (ou l'inverse). |
| N12 | **Aucun ordre, aucun dépôt, aucun retrait sans confirmation des montants et sans journal** (M7, M10) | Chaque mouvement d'argent réel doit être décidé à l'avance (montant maximal, perte maximale) et tracé. « Débloquer » ne veut jamais dire « envoyer de l'argent sans trace ». |

---

## 6. Journalisation et alertes (obligatoires, non négociables)

### 6.1 Journal d'audit du compte créateur
- **Une seule table d'audit côté serveur** (D1), séparée du journal des jobs, pour les 6 applications : date et heure, application, action, paramètres (prompt, fichier, ordre, montant), fournisseur appelé, coût fournisseur, résultat (réussi / refusé par le fournisseur / échoué / bloqué par une règle du § 5).
- **Conservée au moins 12 mois**, non effaçable depuis le navigateur ni par une commande de l'interface. Consultable par Steve seul (page « Journal », réservée au compte `owner`).
- **Détection d'anomalie :** alerte si beaucoup d'actions en peu de temps depuis un appareil inhabituel, ou si une action du § 5 est tentée (ex. tentative de retrait NDAX, tentative de promotion `owner`) — ces tentatives sont journalisées et bloquées, pas silencieusement ignorées.

### 6.2 Ce qui est journalisé, par application
| Application | Événements journalisés |
|---|---|
| OMEGA AI (chat + génération) | Chaque génération/mastering/téléchargement, prompt ou fichier source, réglages, fournisseur, coût, résultat |
| MarketPulse | Chaque ordre (montant, cours, courtier, réponse), chaque refus/blocage, chaque armement/désarmement du kill switch, chaque changement de plafond |
| WB1 | Chaque confirmation de dépôt (manuelle, par Steve), chaque attribution de numéro de compte, chaque tentative d'inscription |
| Relay | Chaque connexion de compte (canal, date), chaque envoi — jamais le contenu des messages d'autrui |
| Business Ultimum | Chaque synchronisation serveur, chaque changement d'abonnement, chaque paiement saisi |
| Bunkers OS Zeta | Chaque changement de réglage du Bouclier, chaque achat testé |

### 6.3 Badge visible
Quand le mode créateur est actif, chaque application affiche l'indicateur **« 👑 Compte créateur »** (déjà prévu pour OMEGA AI). Quand il n'est pas actif, le badge disparaît et les limites normales s'appliquent. Steve voit d'un coup d'œil si ses commandes passent sans restriction — et si le badge n'est pas là, il sait qu'il est en mode normal.

### 6.4 Alertes de dépense (seuils à fixer par Steve)
Sans quota, la facture n'a pas de plafond automatique. Les seuils proposés sont des **alertes, pas des blocages** (sauf décision contraire de Steve) :

| Poste | Seuil d'alerte mensuel proposé | Ce qui se passe au seuil |
|---|---|---|
| Coûts fournisseurs OMEGA AI (chat + génération + mastering) | **100 $ CA / mois** (déjà proposé dans le plan OMEGA AI) | Alerte à Steve ; il décide de continuer ou de faire une pause |
| MarketPulse — perte totale (compte de Steve) | Perte max fixée par Steve (en $ et en %), confirmée par écrit avant activation | Arrêt des ordres automatiques ; alerte immédiate ; reprise seulement après confirmation explicite de Steve |
| MarketPulse — montant total des ordres | Plafond mensuel à fixer par Steve | Alerte ; au-delà, chaque ordre demande une confirmation explicite |
| Cloudflare Worker + R2 | 20 $ US / mois (au-delà du forfait de base) | Alerte ; vérification des volumes avant de continuer |

**Premier mois :** en l'absence de seuil fixé par Steve, appliquer par prudence l'alerte à 100 $ CA pour OMEGA AI et ne pas activer l'auto-action MarketPulse tant que les montants ne sont pas confirmés.

---

## 7. Étapes de mise en place, dans l'ordre

| Étape | Quoi | Qui / quoi est nécessaire |
|---|---|---|
| **0. Activer la double vérification PIN côté serveur** (prérequis bloquant, § 1) | Brancher la vérification des deux PIN (et de l'empreinte WebAuthn) dans le Worker ; retirer la note « non encore activée sur le serveur » seulement quand c'est réellement actif ; tester avec le compte de Steve (5 échecs → verrouillage 5 min, re-vérification pour les actions sensibles) | Kit1 (backend Cloudflare) — à confirmer |
| **1. Clarifier MarketPulse** (prérequis bloquant) | Écrire une seule version de l'état de la connexion NDAX sur la page : « branchée (test) » ou « non branchée » — et retirer les mentions contradictoires ; confirmer si l'ordre test de 5 $ est réellement en attente ou non ; ne rien débloquer tant que ce n'est pas clair | Steve + Kit1 |
| **2. Rôle `owner` côté serveur** | Table des rôles dans le Worker (D1) : un seul `owner` (Steve, courriel confirmé par Steve), vérifié à chaque requête, jamais depuis le navigateur ; révocation possible (perte d'appareil : révoquer l'empreinte de cet appareil) | Kit1 |
| **3. Table d'audit + alertes** | Créer la table d'audit (§ 6.1), la page « Journal » réservée au `owner`, et les seuils d'alerte (§ 6.4) ; tester avec une action de Steve et vérifier qu'elle apparaît dans le journal | Kit1 |
| **4. OMEGA AI d'abord** | Appliquer les exemptions du § 11 du plan OMEGA AI (quotas, débit, filtre OMEGA AI, file prioritaire) — c'est le périmètre déjà décidé par Steve ; tester avec 10 générations de chaque type | Kit / Kit1 (selon la répartition déjà en place) |
| **5. MarketPulse ensuite, en test seulement** | Relever les plafonds de Steve (M1–M3) avec les nouveaux montants confirmés par écrit par Steve ; garder retraits interdits, kill switch et journal ; tester avec le premier ordre de 5 $, puis relever par paliers seulement si le test est concluant | Steve (montants) + Kit1 |
| **6. Relay, Business Ultimum, Bunkers OS** | Pour chaque application, appliquer le tableau du § 3 (tests sur le compte de Steve seulement) ; ne rien ouvrir aux clients tant que le serveur / le paiement / l'isolation des données ne sont pas branchés | Kit1 |
| **7. WB1 : ne rien ouvrir** | Aucune étape d'ouverture aux clients. Seul travail autorisé : test du parcours de confirmation sur le propre dépôt de Steve, et préparation du dossier d'agrément (hors de ce plan) | Steve + conseillers juridiques / bancaires (hors Kit) |
| **8. Vérification finale** | Pour chaque application : vérifier que le badge « 👑 Compte créateur » apparaît pour Steve et disparaît en session normale ; vérifier qu'une action du § 5 est bien bloquée même pour Steve (ex. tentative de retrait NDAX, tentative de promotion `owner`) et journalisée ; vérifier les alertes de dépense | Kit1 + Steve |
| **9. Mise à jour des pages** | Corriger les mentions contradictoires (MarketPulse, prix vidéo OMEGA AI 0,99 $/min, grille MP3 à deux versions, tarifs WB1 présentés comme une offre) avant toute communication client | Kit / Kit1 |

---

## 8. Ce qui bloque encore la mise en place réelle

1. **Double vérification PIN non activée sur le serveur** — le mécanisme d'authentification du créateur lui-même n'est pas branché. Sans lui, aucun déblocage « créateur seulement » n'est fiable.
2. **MarketPulse contradictoire** — la page dit à la fois « branchée (test) » et « non branchée / bloquée ». Impossible de débloquer un état qu'on ne connaît pas.
3. **Backend à construire** — routes de génération OMEGA AI, file de jobs, quotas, bucket R2, journal D1, table des rôles, table d'audit : rien de tout cela n'existe encore côté Worker. Le Worker existe, mais il ne fait aujourd'hui que servir les cours, le kill switch et les statuts.
4. **Aucun paiement branché nulle part** — PayPal MP3 « bientôt disponible », WB1 « aucun paiement accepté », Business Ultimum et Bunkers OS « inscriptions/vente non ouvertes ». Sans paiement, on ne peut ni vendre ni facturer les générations.
5. **Aucune clé API fournisseur créée** — OpenAI, Google (Veo), agrégateur Suno ou ElevenLabs, RoEx Tonn, NDAX (clés `owner` déjà configurées côté serveur selon la page MarketPulse — à vérifier), Meta/Google/Microsoft pour Relay. Les clés vont directement dans les secrets du Worker, jamais par le chat.
6. **Serveur OAuth Relay inexistant** — aucune autorisation Meta/Google/Microsoft ne peut être obtenue tant qu'il n'est pas construit.
7. **WB1 : agrément bancaire, protection des dépôts, audits, KYC** — conditions légales, hors de portée d'un déblocage technique. Aucun calendrier dans ce plan.
8. **Prix à corriger avant tout lancement** — vidéo OMEGA AI 0,99 $/min (perte de 2 à 6 $ par minute), grille MP3 à deux versions, devises non précisées sur la plupart des prix.
9. **Qui construit le backend** — normalement Kit1 (10 sites actifs + backend Cloudflare), à confirmer par Steve. Kit s'occupe des 5 portails artistes ; ce plan ne change pas cette répartition, il la documente.

---

## 9. Décisions qui restent à Steve

- **Confirmer le courriel du compte `owner`** (le seul compte créateur) et le seuil d'alerte de dépense mensuelle OMEGA AI (100 $ CA proposés).
- **MarketPulse — ses propres plafonds :** montant maximal par ordre (10 $ aujourd'hui en test — relever à combien ?), perte maximale totale et par profil (5 $ aujourd'hui en test), nombre d'ordres par jour (5 aujourd'hui — relever à combien ?), plafond par actif (35 % aujourd'hui — garder ?). Chaque montant doit être confirmé par écrit avant activation.
- **MarketPulse — clarifier l'état réel** de la connexion NDAX : l'ordre test de 5 $ est-il réellement en attente ? La connexion est-elle branchée ou non ?
- **Prix vidéo OMEGA AI** : valider les nouveaux prix proposés (0,99 $ à 2,99 $ le clip) ou en proposer d'autres — le prix affiché de 0,99 $/min fait perdre de l'argent.
- **Prix du mastering** : valider 4,99 $ (MP3) / 5,99 $ (WAV 16-bit) / 6,99 $ (WAV 24-bit HD) par piste, aperçu 30 s gratuit.
- **Conservation des fichiers générés** : 30 jours proposés (7, 30 ou 90 jours ?) ; 90 jours maximum pour ses propres fichiers.
- **Seuils d'alerte MarketPulse** : perte totale et montant total des ordres par mois (en $).
- **Confirmer qui construit le backend** : Kit1 (comme pour les 10 sites actifs) ou Kit.
- **Confirmer qu'il a bien compris le § 5** : retraits NDAX, ouverture de WB1 aux clients, KYC, kill switch, journalisation et promotion `owner` ne seront jamais levés, même pour lui — ce sont des protections, pas des obstacles.

---

*Plan établi le 7 décembre 2026, en lecture seule, sans modification, sans déploiement, sans toucher à GitHub. Sources : pages en ligne des 15 sites relues le 7 déc. 2026 (MarketPulse, WB1, Relay, Business Ultimum, Bunkers OS Zeta, OMEGA AI, racine du Worker), analyse des 15 sites du 7 déc. 2026 et plan OMEGA AI MP3/JPG/MP4 du 7 déc. 2026. Montants fournisseurs en $ US approximatifs, à revérifier au moment de signer.*
