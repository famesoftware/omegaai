# OMEGA AI — Création de fichiers MP3, JPG et MP4, et Hyper-Mastering

**Date :** 7 décembre 2026 (mis à jour : ajout du bouton « Téléchargement », du Hyper-Mastering, du mode Compte créateur, du connecteur Canva et des 34 connecteurs Muse — interface OMEGA AI modifiée et poussée sur `main`)
**Décision de Steve :** les 3 formats en même temps (MP3, JPG, MP4), **plus le Hyper-Mastering** de fichiers audio existants
**État actuel vérifié :** OMEGA AI (`thefamecorporation.github.io/omega-ai`) est aujourd'hui seulement une console de chat JavaScript : boîte de message, envoi de fichiers/dossiers, historique, enregistrement vocal, connexion par compte (courriel + mot de passe, double PIN à 4 chiffres ou empreinte digitale). **Aucune génération de fichier n'existe.** Sans JavaScript, seul le squelette s'affiche.
**Prix déjà affichés sur le portail Fame Software :** OMEGA AI Pro 1,99 $/mois ; chanson 0,19 $/min (à venir) ; vidéo 0,99 $/min (à venir). Aucun prix affiché pour les images JPG.
**Serveur existant :** `fame-server.thastevefame.workers.dev` (Cloudflare Worker).
**Statut GitHub :** OAuth autorisé, mais l'installation de l'appli GitHub et le choix des dépôts ne sont **pas vérifiés**. Rien n'a été poussé, déployé ni modifié pour ce plan.

> ⚠️ **Conclusion la plus importante, à lire avant tout : le prix vidéo déjà affiché (0,99 $/min) est impossible à tenir.** Le coût fournisseur le moins cher pour une vidéo avec son est d'environ 0,05 $/seconde, soit 3,00 $/minute — trois fois le prix affiché. Avec Veo 3.1 Fast (0,12 $/s), c'est 7,20 $/minute. Il faudra relever le prix vidéo (voir § 6.3) ou vendre des clips très courts à prix fixe. La chanson à 0,19 $/min, elle, est tenable. Le JPG n'a pas de prix affiché : il faut en fixer un.

---

## 1. Vue d'ensemble : comment ça marchera

OMEGA AI reste un site statique sur GitHub Pages. Il ne peut pas générer de fichiers tout seul : la génération (et le mastering) se fait **côté serveur**, dans le Worker Cloudflare déjà existant, qui appelle les services spécialisés avec des clés secrètes. Le navigateur ne voit jamais les clés. Pour le Hyper-Mastering, l'utilisateur **téléverse** d'abord son fichier audio ; le Worker le stocke temporairement, l'envoie au service de mastering, puis stocke le fichier masterisé.

```
Utilisateur (page omega-ai)
   │  prompt + réglages + compte OMEGA AI
   ▼
Cloudflare Worker  fame-server.thastevefame.workers.dev
   │  /api/omega/generate   (vérifie le compte, le quota, le paiement)
   │  /api/omega/jobs/:id   (suivi de la génération)
   ▼
Services de génération (MP3 / JPG / MP4) — clés en secrets du Worker
   │
   ▼
Cloudflare R2 (bucket omega-generations)
   │  fichier stocké, lien de téléchargement signé, durée limitée
   ▼
Utilisateur : aperçu dans le chat + bouton Télécharger
```

**Pourquoi en asynchrone (file d'attente) :** une image prend 10 à 60 secondes, une chanson 1 à 3 minutes, une vidéo 1 à 5 minutes. Le navigateur ne peut pas attendre une réponse HTTP aussi longue. Le flux est donc : 1) l'utilisateur envoie sa demande, 2) OMEGA AI crée un « travail » (job) et affiche une progression, 3) quand c'est prêt, le fichier apparaît dans la conversation avec un bouton de téléchargement.

**Ce que le Worker doit gérer (à construire) :**
- Authentification : réutiliser le compte OMEGA AI existant (courriel + PIN / empreinte). Aucune génération ni aucun mastering sans compte connecté. Le compte de Steve a le rôle **owner (créateur)** : ses exemptions sont décrites au § 11 et vérifiées côté serveur à chaque requête — jamais depuis le navigateur.
- Quotas et crédits : chaque génération / chaque mastering débite des crédits ou est facturé à l'unité, avant de lancer l'appel payant au fournisseur.
- Journal des travaux : table des jobs (id, utilisateur, type, prompt ou fichier source, statut, coût fournisseur, URL R2, date). Base D1 Cloudflare ou KV.
- Sécurité : limites de débit par compte, taille maximale du prompt et du fichier téléversé, filtre de contenu, journal des coûts.
- Stockage : bucket R2 `omega-generations`, fichiers nommés `omega/<utilisateur>/<job-id>.<ext>`, suppression automatique après 30 jours (règle de cycle de vie R2), lien de téléchargement signé valable 24 h. Les fichiers sources téléversés pour le mastering vont dans `omega/uploads/<job-id>/` et sont supprimés après 7 jours (ils ne servent plus une fois le master livré).

**Coûts d'infrastructure (hors génération) :** R2 coûte 0,015 $/Go/mois, avec 10 Go gratuits par mois et sorties (téléchargements) gratuites. Un MP3 de 3 min ≈ 3 Mo, un JPG ≈ 0,2 Mo, une vidéo de 10 s en 720p ≈ 5 à 15 Mo : le stockage est négligeable (quelques cents par mois pour des centaines de fichiers). Le Worker (forfait payant Cloudflare, à partir de 5 $/mois) est déjà en place pour les autres applications.

---

## 2. MP3 — musique / chanson

### 2.1 Ce que l'utilisateur saisit
| Champ | Détail |
|---|---|
| Prompt / description | Texte libre, ex. « rap québécois énergique, années 90, refrain accrocheur » (max 1 000 caractères) |
| Paroles (facultatif) | Paroles fournies par l'utilisateur, ou « paroles automatiques » |
| Mode | Chanson avec voix / Instrumental seul |
| Style / genre | Liste : rap, hip-hop, rock, pop, électro, R&B, métal, folk, autre (champ libre) |
| Durée | 30 s (extrait), 1 min, 2 min, 3 min (défaut), 4 min (maximum v1) |
| Langue des paroles | Français / anglais |
| Nombre de versions | 1 ou 2 prises (le service en génère souvent 2 ; l'utilisateur choisit sa préférée) |
| Titre | Nom du fichier et de la piste |

### 2.2 Services de génération — 2 options réalistes
| | Option A (recommandée) : Suno via API tierce | Option B : ElevenLabs Music |
|---|---|---|
| Accès | Suno ne publie pas d'API grand public avec tarif officiel ; passer par un agrégateur (ex. BeatAPI, Apiframe). À vérifier au moment de signer : disponibilité, SLA, droits. | API officielle ElevenLabs, bien documentée, SLA clair. |
| Coût approximatif (déc. 2026, à revérifier) | Environ **0,06 à 0,10 $ US par génération** (2 prises incluses). Soit ~0,03 à 0,05 $ par piste. | Environ **0,38 à 0,75 $ US par chanson** selon la durée et le plan. |
| Qualité | Très bonne pour les chansons avec voix, n° 1 des classements d'écoute en 2026 (Suno v6). | Très bonne, surtout pour les voix et les instrumentaux ; intégration simple. |
| Limites | Pas de SLA officiel Suno ; droits commerciaux à confirmer par écrit avec l'agrégateur. Durée par génération limitée (souvent ~2 à 4 min, extension possible). | Plus cher : une chanson de 3 min peut coûter plus cher que le prix de vente affiché si on facture 0,19 $/min (0,57 $) — marge faible ou négative. |
| Droits | Droits commerciaux sur les plans payants ; **à confirmer** pour l'usage en revente aux clients OMEGA AI. | Droits commerciaux inclus sur les plans payants. |

**Choix recommandé :** Option A (Suno via API tierce) pour le lancement, grâce à son coût très bas ; garder ElevenLabs en plan B si l'agrégateur Suno devient indisponible ou si les droits ne sont pas clairs. **Ne pas utiliser un abonnement grand public Suno Pro (10 $/mois) pour servir des clients :** il limite les téléchargements à 20 chansons/mois, soit 0,50 $ par chanson exportée, et il n'offre pas d'API serveur.

### 2.3 Stockage et livraison
- Format : MP3, 192 kbps, 44,1 kHz (environ 1 Mo par minute).
- Nommage : `omega/<utilisateur>/<job-id>-<titre>.mp3`.
- Aperçu : lecteur audio intégré dans le chat OMEGA AI.
- Téléchargement : lien signé R2 valable 24 h, fichier conservé 30 jours, puis supprimé automatiquement. L'utilisateur peut aussi le renvoyer vers son catalogue R3R (à décider : oui/non, voir § 7).
- Métadonnées : titre, prompt, date, durée, coût — enregistrées dans le journal des jobs.

### 2.4 Limites (v1)
- Durée : 30 s à 4 min. Au-delà, découper en plusieurs générations.
- Pas de reprise d'une voix d'artiste réel, pas d'imitation d'un artiste existant, pas de paroles copiées d'une chanson existante (filtre + avertissement).
- 1 génération à la fois par utilisateur (file d'attente), 2 prises maximum.
- Délai : 1 à 3 minutes en général.

---

## 3. JPG — image

### 3.1 Ce que l'utilisateur saisit
| Champ | Détail |
|---|---|
| Prompt / description | Texte libre, ex. « pochette d'album, rappeur en silhouette dorée, fond noir, style néon » (max 1 000 caractères) |
| Format | Carré 1024×1024 (pochette, défaut), portrait 1024×1536, paysage 1536×1024 |
| Qualité | Standard (rapide, moins cher) / HD |
| Style | Photo, illustration, pochette d'album, logo, affiche, bande dessinée |
| Image de référence (facultatif) | Une image envoyée par l'utilisateur, à transformer (ex. : sa photo en pochette) |

### 3.2 Services de génération — 2 options réalistes
| | Option A (recommandée) : OpenAI GPT Image 1 | Option B : Google Gemini (Imagen / Gemini Image) |
|---|---|---|
| Accès | API officielle OpenAI, bien documentée. Attention : GPT Image 1 est un modèle précédent ; les modèles plus récents (GPT Image 2 / 2.5) sont facturés au jeton — revérifier le modèle à utiliser au moment de brancher. | API officielle Google (Gemini API / Vertex AI), bien documentée. |
| Coût approximatif (déc. 2026, à revérifier) | **0,011 $ (basse) / 0,042 $ (moyenne) / 0,167 $ (haute)** par image 1024×1024. | Environ **0,034 à 0,067 $** par image selon le modèle (Flash Lite ~0,034 $, Flash ~0,067 $). |
| Qualité | Excellente, surtout pour le texte dans l'image (titres, pochettes) et le respect du prompt. | Très bonne, rapide, bon rapport qualité/prix en qualité standard. |
| Limites | Le prix varie fortement avec la qualité (15× entre basse et haute) : bien choisir la qualité par défaut (moyenne). | Moins bon que GPT Image pour le texte précis dans l'image. |
| Droits | L'utilisateur possède les images générées selon les conditions OpenAI (à confirmer au moment de signer). | Conditions Google : l'utilisateur possède les images générées. |

**Choix recommandé :** Option A (OpenAI) pour la qualité, notamment pour les pochettes d'album avec du texte ; Option B en plan B / pour les images standard à bas prix.

**Option C (design, pas génération brute) : Canva — voir § 12.** Pour un design éditable (pochette, affiche, post, logo) plutôt qu'une image brute : OMEGA AI crée le design dans le compte Canva de Steve via Canva Connect API, puis l'exporte en JPG. Le design reste modifiable dans Canva ; le JPG exporté est une image figée. Prix client : prix JPG (0,49 $ / 0,99 $) + crédits IA Canva selon son abonnement.

### 3.3 Stockage et livraison
- Format : JPG, qualité 85, 1024×1024 par défaut (environ 150 à 300 Ko).
- Nommage : `omega/<utilisateur>/<job-id>-<titre>.jpg`.
- Aperçu : miniature dans le chat, clic pour agrandir.
- Téléchargement : lien signé R2 valable 24 h, fichier conservé 30 jours.
- Option utile : « Utiliser comme pochette » — proposer ensuite d'associer l'image à une chanson générée (v2).

### 3.4 Limites (v1)
- 1 image par génération (pas de galerie de 4 en v1, pour maîtriser le coût).
- Pas de visage de personne réelle, pas de logo de marque existante, pas de contenu explicite.
- Délai : 10 à 60 secondes.

---

## 4. MP4 — vidéo

### 4.1 Ce que l'utilisateur saisit
| Champ | Détail |
|---|---|
| Prompt / description | Texte libre, ex. « clip : rappeur sur un toit à Trois-Rivières au coucher du soleil, caméra lente » (max 1 000 caractères) |
| Image de départ (recommandé) | Une image (idéalement un JPG généré par OMEGA AI) qui devient la première image de la vidéo — la qualité est bien meilleure qu'avec du texte seul |
| Durée du clip | 5 s (défaut), 8 s, 10 s (maximum par clip en v1) ; les vidéos plus longues se font en enchaînant plusieurs clips |
| Résolution | 720p (défaut, moins cher) / 1080p (Pro) |
| Son | Avec son / muet (selon le modèle) |
| Format | 16:9 (paysage, défaut), 9:16 (vertical, réseaux sociaux), 1:1 |

### 4.2 Services de génération — 2 options réalistes
| | Option A (recommandée) : Google Veo 3.1 Fast | Option B : Runway Gen-4.5 (ou Gen-4 Turbo) |
|---|---|---|
| Accès | API Gemini / Vertex AI de Google, officielle. | API officielle Runway, bien documentée ; revend aussi Veo et Kling. |
| Coût approximatif (déc. 2026, à revérifier) | **Veo 3.1 Fast : 0,10 $/s (720p) / 0,12 $/s (1080p)** avec son. Veo 3.1 standard : 0,40 $/s. Veo 3.1 Lite : 0,05 $/s (720p) / 0,08 $/s (1080p). | **Gen-4.5 : 0,12 $/s** ; Gen-4 Turbo : 0,05 $/s (image seulement, sans son natif). |
| Qualité | La meilleure qualité d'image et de son synchronisé du marché en 2026 ; clips de 8 s maximum, extensibles. | Très bonne, excellent contrôle créatif, clips de 10 s ; le son natif est moins intégré que Veo. |
| Limites | 8 s par clip ; une vidéo de 30 s demande 4 clips enchaînés (et donc 4 fois le coût). | Gen-4 Turbo n'a pas de son natif : il faut ajouter la musique ensuite (par exemple une chanson MP3 générée par OMEGA AI). |
| Droits | Conditions Google : l'utilisateur possède les vidéos générées. | Conditions Runway : l'utilisateur possède les vidéos générées. |

**Choix recommandé :** Option A (Veo 3.1 Fast) pour les vidéos avec son ; Option B (Runway Gen-4 Turbo, 0,05 $/s) pour les clips muets bon marché, avec une chanson MP3 OMEGA AI ajoutée ensuite comme bande-son — c'est la combinaison la plus intéressante pour R3R Production (clip + chanson du label).

### 4.3 Stockage et livraison
- Format : MP4 (H.264), 720p par défaut, environ 5 à 15 Mo pour 10 s.
- Nommage : `omega/<utilisateur>/<job-id>-<titre>.mp4`.
- Aperçu : lecteur vidéo intégré dans le chat.
- Téléchargement : lien signé R2 valable 24 h, fichier conservé 30 jours.
- Enchaînement de clips (v2) : assembler plusieurs clips de 5 à 10 s en une seule vidéo (montage simple, sans transition complexe).

### 4.4 Limites (v1)
- 5 à 10 s par clip, 720p par défaut, 1080p pour les comptes Pro.
- Pas de visage de personne réelle identifiable sans consentement, pas de marque existante.
- Délai : 1 à 5 minutes par clip.
- Une seule génération vidéo à la fois par utilisateur.

---

## 5. Hyper-Mastering — masteriser un fichier audio existant

**Principe (ajout de Steve, 7 déc. 2026) :** l'utilisateur téléverse un fichier audio qu'il possède déjà (un mix, une chanson générée par OMEGA AI, un enregistrement du label R3R Production…), OMEGA AI le masterise, puis l'utilisateur télécharge le fichier masterisé avec le bouton « Téléchargement » (voir § 9). Ce n'est pas de la génération : c'est du **traitement** d'un fichier existant.

### 5.1 Ce que l'utilisateur fait et saisit
| Étape / champ | Détail |
|---|---|
| Téléversement | Glisser-déposer ou bouton « Choisir un fichier audio » ; le fichier part vers le Worker (URL d'envoi signée R2, jamais directement vers le fournisseur) |
| Titre | Nom du fichier masterisé (défaut : nom du fichier d'origine + « -master ») |
| Genre / style | Rap, hip-hop, rock, pop, électro, R&B, métal, folk — le mastering s'adapte au genre |
| Intensité | Doux (dynamique préservée) / Équilibré (défaut) / Fort (le plus fort possible, style streaming/club) |
| Cible de volume (loudness) | Streaming −14 LUFS (défaut, Spotify/YouTube/Apple Music) / Fort −9 LUFS / Podcast et voix −16 LUFS |
| Format de sortie | MP3 320 kbps (défaut) / WAV 16-bit 44,1 kHz / WAV 24-bit 48 kHz (HD) |
| Aperçu gratuit | Écoute A/B de 30 secondes du master **avant** de payer/télécharger (quand le fournisseur le permet) |

### 5.2 Ce que fait le mastering, étape par étape
1. **Analyse** du fichier : volume intégré (LUFS), crête réelle (true peak), plage dynamique (LRA), spectre des fréquences, détection des problèmes (saturation, volume trop faible, graves excessifs).
2. **Égalisation (EQ)** : correction des fréquences — enlever le superflu, clarifier les voix, équilibrer graves/aigus selon le genre.
3. **Compression** : resserrer la dynamique pour que le morceau sonne plus dense et plus régulier, sans l'écraser (surtout en mode Doux).
4. **Limiteur** : plafond de crête réelle à −1 dBTP pour empêcher toute saturation, y compris après conversion en MP3.
5. **Normalisation loudness** : volume final ajusté à la cible choisie (−14, −9 ou −16 LUFS), en deux passes pour la précision (mesure, puis gain linéaire).
6. **Finition** : dithering si la sortie est en 16-bit, métadonnées conservées (titre, artiste), rapport de mastering affiché (LUFS avant → après, crête, gain appliqué).

### 5.3 Services / outils — 2 options réalistes
| | Option A (recommandée) : RoEx Tonn API | Option B : chaîne maison FFmpeg |
|---|---|---|
| Accès | API officielle (REST, `tonn.roexaudio.com`), bien documentée, client Python fourni. Compte approuvé requis, crédits prépayés. | Logiciel libre FFmpeg, installé sur un petit serveur/conteneur (un Worker Cloudflare ne peut pas faire tourner FFmpeg : il faut un conteneur Cloudflare Containers, un VPS ou un service type Fly.io). |
| Ce que ça fait | Mastering IA complet (volume, tonalité, largeur stéréo) en un appel ; aperçu gratuit de 30 s ; aussi le mixage multipiste et la séparation de pistes si besoin plus tard. | Chaîne construite à la main : `loudnorm` (EBU R128, deux passes) + compresseur (`compand`) + limiteur (`alimiter`) + égaliseur (`equalizer`). Qualité correcte et prévisible, mais pas d'« intelligence » par genre. |
| Coût approximatif (déc. 2026, à revérifier) | **1,76 $ US par piste** (gros paquet de crédits : 10 000 crédits pour 80 $) à **2,20 $ US** (petit paquet : 1 000 crédits pour 10 $). 220 crédits par mastering complet, jusqu'à 10 min par piste. Aperçu 30 s gratuit (avec un solde positif). | **Quasi nul par piste** : seulement le coût du serveur (~5 à 20 $ US/mois pour un petit conteneur) + quelques secondes de CPU par piste (~0,01 à 0,05 $). |
| Qualité | La meilleure des options automatiques en 2026 ; utilisée par UnitedMasters ; plus de 10 millions de pistes traitées depuis 2023. | Bonne pour la normalisation et un mastering simple ; inférieure à RoEx sur l'EQ et la compression par genre ; demande des réglages et des tests par Steve. |
| Délai | Moins de 60 secondes par mastering en moyenne. | Quelques secondes à 1 minute selon la durée du fichier et la puissance du serveur. |
| Limites | Durée max 10 min par piste ; crédits prépayés valables 12 mois ; droits d'usage à confirmer au moment de signer. | Il faut construire, héberger et entretenir le service soi-même ; pas d'API clé en main ; qualité à valider piste par piste au début. |

**Choix recommandé :** Option A (RoEx Tonn API) pour le lancement — c'est une vraie API, avec aperçu gratuit et un coût par piste connu. Option B (FFmpeg maison) en plan B / en v2, par exemple pour offrir une version « de base » gratuite ou moins chère, ou si le coût RoEx devient trop lourd à volume élevé. À noter : LANDR propose aussi une API, mais réservée aux partenaires entreprises (prix sur demande) — à réévaluer seulement si RoEx ne convient pas.

### 5.4 Formats d'entrée et de sortie
| | Formats acceptés |
|---|---|
| **Entrée** | **MP3** (jusqu'à 320 kbps), **WAV** (16 ou 24-bit, 44,1 / 48 kHz), FLAC, AIFF. Durée max : **10 min** (limite RoEx). Taille max : **200 Mo** par fichier. Un seul fichier par mastering en v1. |
| **Sortie** | **MP3 320 kbps** (défaut), **WAV 16-bit 44,1 kHz**, **WAV 24-bit 48 kHz** (HD). Le format de sortie ne dépend pas du format d'entrée : on peut téléverser un MP3 et récupérer un WAV HD, et inversement. |
| **Non accepté en v1** | Vidéo (MP4 avec piste audio), fichiers de plus de 10 min, multipiste / stems (prévu en v2 avec RoEx). |

### 5.5 Stockage et livraison
- Fichier source : `omega/uploads/<utilisateur>/<job-id>-source.<ext>`, supprimé automatiquement après **7 jours**.
- Fichier masterisé : `omega/<utilisateur>/<job-id>-<titre>-master.<ext>`, conservé **30 jours** comme les autres créations, lien signé 24 h.
- Téléchargement : **bouton « Téléchargement »** (voir § 9). Nom proposé : `omega-master-<titre>-<AAAA-MM-JJ>-<job-id court>.mp3` (ou `.wav`).
- Aperçu : lecteur audio A/B dans le chat (avant / après, 30 s) avant le téléchargement final.
- Rapport affiché avec le fichier : LUFS avant → après, crête réelle, gain appliqué, durée.

### 5.6 Limites (v1)
- 10 min maximum par piste, 200 Mo maximum.
- L'utilisateur doit posséder les droits du fichier téléversé (ses propres chansons, celles du label R3R Production, ou une chanson générée par OMEGA AI). Aucun fichier manifestement piraté ; avertissement affiché avant l'envoi.
- Le mastering automatique ne remplace pas un ingénieur du son humain pour un album commercial important — c'est un master « prêt à diffuser » (streaming, réseaux sociaux, démo).
- 1 mastering à la fois par utilisateur ; file d'attente au-delà.
- Délai : moins de 60 s (RoEx) en général.

### 5.7 Tarification du Hyper-Mastering
Le coût fournisseur (RoEx) est d'environ **1,76 à 2,20 $ US par piste, soit environ 2,40 à 3,00 $ CA**. C'est plus cher que l'abonnement Pro (1,99 $/mois) : **le mastering ne peut donc pas être inclus dans l'abonnement Pro** sans perdre de l'argent.

| | Prix client proposé | Coût fournisseur (estimé) | Marge |
|---|---|---|---|
| Master MP3 320 kbps | **4,99 $ CA** par piste | ~2,40–3,00 $ CA | ~2,00–2,60 $ |
| Master WAV 16-bit | **5,99 $ CA** par piste | ~2,40–3,00 $ CA | ~3,00–3,60 $ |
| Master WAV 24-bit HD | **6,99 $ CA** par piste | ~2,40–3,00 $ CA | ~4,00–4,60 $ |
| Aperçu 30 s (avant/après) | **Gratuit** | 0 $ (RoEx, avec solde positif) | — |

Si Steve choisit l'option B (FFmpeg maison) plus tard, le coût par piste tombe à quelques cents et le prix client pourra baisser (par exemple 1,99 $ le master de base).

---

## 6. Tarification — cohérence avec les prix déjà affichés

Devise : les prix affichés sur le portail ne précisent pas la devise. **Décision à prendre : afficher $ CA partout** (clients québécois d'abord), et convertir les coûts fournisseurs (en $ US) avec une marge de change. Les chiffres ci-dessous sont en $ CA, arrondis.

### 6.1 MP3 — le prix affiché est tenable
| | Prix client affiché | Coût fournisseur (estimé) | Marge |
|---|---|---|---|
| Chanson 1 min | 0,19 $ | ~0,10 $ | correcte |
| Chanson 3 min | 0,57 $ | ~0,10 $ (forfait par génération, pas par minute) | bonne |
| Chanson 4 min | 0,76 $ | ~0,10 $ (+ extension éventuelle) | bonne |

Le coût ne dépend presque pas de la durée : facturer à la minute est donc favorable à OMEGA AI pour les chansons longues. **Garder 0,19 $/min.** Prévoir un supplément pour les options payantes : extension au-delà de 4 min (+0,19 $/min), séparation en pistes (stems, ~0,42 $ US) — à facturer en supplément, pas inclus.

### 6.2 JPG — aucun prix affiché : proposition
| | Prix client proposé | Coût fournisseur (estimé) | Marge |
|---|---|---|---|
| Image standard 1024×1024 | **0,49 $** | ~0,04 $ | très bonne |
| Image HD / grand format | **0,99 $** | ~0,17 $ | bonne |
| Image de référence (transformation) | 0,99 $ | ~0,04–0,10 $ + coût de l'image d'entrée | bonne |

Alternative : inclure 10 images standard par mois dans l'abonnement Pro (1,99 $/mois), puis 0,49 $ l'image supplémentaire. À choisir par Steve (voir § 8).

### 6.3 MP4 — le prix affiché est intenable, il faut le relever
| | Prix client affiché | Coût fournisseur (estimé) | Résultat |
|---|---|---|---|
| Vidéo 1 min (0,99 $/min) | 0,99 $ | 3,00 $ (Lite 720p) à 7,20 $ (Fast 1080p) | **perte de 2 à 6 $ par minute** |
| Clip 5 s | 0,08 $ au tarif affiché | 0,25 $ (Turbo) à 0,60 $ (Fast 1080p) | perte |
| Clip 10 s | 0,17 $ au tarif affiché | 0,50 $ (Turbo) à 1,20 $ (Fast 1080p) | perte |

**Proposition de remplacement (à valider par Steve) :**
| | Prix client proposé | Coût fournisseur | Marge |
|---|---|---|---|
| Clip 5 s, 720p, muet (Turbo) | **0,99 $** | ~0,25 $ | bonne |
| Clip 5 s, 720p, avec son (Veo Fast) | **1,49 $** | ~0,50 $ | bonne |
| Clip 10 s, 720p, avec son | **2,49 $** | ~1,00 $ | bonne |
| Clip 10 s, 1080p, avec son | **2,99 $** | ~1,20 $ | bonne |
| Vidéo 30 s (3 clips enchaînés) | **6,99 $** | ~3,00 $ | bonne |

Soit environ **0,25 à 0,30 $/seconde** au lieu de 0,0165 $/seconde affichés aujourd'hui. Le prix affiché sur le portail Fame Software (0,99 $/min) devra être corrigé avant le lancement, sinon chaque vidéo vendue fait perdre de l'argent.

### 6.4 Abonnement Pro (1,99 $/mois) — ce qu'il peut inclure sans perdre d'argent
Avec 1,99 $/mois, on ne peut pas offrir de génération illimitée. Proposition :
- 5 chansons MP3 par mois incluses (coût ~0,50 $), puis 0,19 $/min.
- 10 images JPG standard par mois incluses (coût ~0,40 $), puis 0,49 $.
- 1 clip vidéo 5 s par mois inclus (coût ~0,50 $), puis prix à l'unité.
- Coût total des inclusions : ~1,40 $ par abonné actif — il reste une petite marge, et les générations supplémentaires sont bénéficiaires.
- **Hyper-Mastering : non inclus dans Pro.** Un master coûte environ 2,40 à 3,00 $ CA au fournisseur (RoEx), soit plus que l'abonnement de 1,99 $/mois. Le mastering est vendu à l'unité seulement : 4,99 $ (MP3), 5,99 $ (WAV 16-bit), 6,99 $ (WAV 24-bit HD) — voir § 5.7. L'aperçu de 30 s, lui, est gratuit.
- **Gratuit (sans abonnement) :** 1 image + 1 extrait MP3 de 30 s à l'inscription, pour essayer. Aucune vidéo gratuite (trop chère).

### 6.5 Paiement
Aujourd'hui, aucun paiement n'est branché nulle part dans l'écosystème (PayPal MP3 « bientôt disponible », WB1 « aucun paiement accepté »). Pour vendre des générations, il faut brancher un paiement **avant** le lancement : PayPal (déjà prévu pour les MP3) ou Stripe. Sans paiement, la seule option est de vendre des crédits manuellement (Steve vend des crédits, les ajoute au compte — lent, mais possible pour un lancement test avec quelques utilisateurs).

---

## 7. Étapes de mise en place, dans l'ordre

| Étape | Quoi | Qui / quoi est nécessaire |
|---|---|---|
| **0. Décisions de Steve** | Valider les prix vidéo (§ 6.3) et mastering (§ 5.7), le contenu de l'abonnement Pro (§ 6.4), le choix des fournisseurs (§ 2–5), la durée de conservation des fichiers (30 jours proposés). | Steve (voir § 8) |
| **1. Comptes fournisseurs** | Créer les comptes : OpenAI (JPG), Google Cloud / Gemini (vidéo Veo), agrégateur Suno (MP3) ou ElevenLabs, RoEx Tonn (mastering). Ajouter un moyen de paiement chez chaque fournisseur, avec une limite de dépense mensuelle. | Steve (paiement) + Kit/Kit1 (création des comptes) |
| **2. Backend Worker** | Étendre `fame-server.thastevefame.workers.dev` : routes `/api/omega/generate`, `/api/omega/jobs/:id`, `/api/omega/credits`, `/api/omega/master` (téléversement + mastering). Secrets du Worker pour les clés API (jamais dans le code ni dans GitHub). File d'attente des jobs, journal D1, quotas par compte, **rôle owner (créateur) + journal d'audit (voir § 11)**. | Kit1 (backend Cloudflare) — à confirmer |
| **3. Stockage R2** | Créer le bucket `omega-generations`, règle de suppression après 30 jours (fichiers générés/masterisés) et 7 jours (fichiers sources du mastering), liens signés 24 h. | Kit1 (Cloudflare) |
| **4. JPG d'abord** | Brancher la génération d'images : c'est la plus rapide à tester (10 à 60 s), la moins chère et la plus simple (une seule requête, pas de file longue). Tester avec 10 prompts. | Kit1 |
| **5. MP3 ensuite** | Brancher la génération de chansons (appel asynchrone, 2 prises, lecteur audio). Tester avec 10 chansons, vérifier les droits commerciaux par écrit. | Kit1 |
| **6. Hyper-Mastering ensuite** | Brancher le mastering RoEx (téléversement, aperçu 30 s gratuit, master complet, rapport LUFS). Tester avec 10 pistes du label (dont des chansons R3R existantes). | Kit1 |
| **7. MP4 ensuite** | Brancher la génération vidéo (Veo Fast + Runway Turbo). Tester avec 10 clips, vérifier la qualité et les délais. | Kit1 |
| **8. Interface omega-ai** | Ajouter les 4 modes dans la page `omega-ai` (onglets MP3 / JPG / MP4 / Hyper-Mastering, formulaire de prompt, téléversement audio, réglages, progression, aperçu, bouton « Téléchargement » entre « Copier » et « FR » — voir § 9). Prototype local prêt : voir `omega-ai-prototype/`. | Kit / Kit1 (page GitHub Pages) |
| **8b. Connecteurs Muse** | Ajouter le panneau « Connecteurs Muse dans OMEGA AI » dans la page (34 connecteurs listés, Canva en tête pour le design JPG — voir § 12 et § 13) et la source « Canva » dans le mode JPG. Statuts honnêtes : aucun connecteur n'agit encore côté serveur. | Kit (page GitHub Pages — fait le 7 déc. 2026, voir § 9 et § 13) |
| **9. Crédits et paiement** | Brancher le paiement (PayPal ou Stripe) et le débit des crédits avant chaque génération / mastering. Plafond de dépense par jour et par compte. | Steve (compte de paiement) + Kit1 |
| **10. Modération et droits** | Filtre de prompt (contenu explicite, imitation, marques), avertissement sur les droits du fichier téléversé (mastering), journal des générations, bouton de signalement. **Exemptions du compte créateur journalisées (voir § 11).** | Kit1 |
| **11. Test bêta** | 6 bêta-testeurs actuels (R1–R44) + Steve : 2 semaines, chaque testeur génère au moins 1 fichier de chaque type et masterise 1 piste. Corriger les prix affichés sur le portail avant d'ouvrir au public. | Steve + bêta-testeurs |
| **12. Lancement** | Mettre à jour la page Fame Software (« à venir » → disponible), annoncer sur Facebook / Instagram / Threads. | Steve + Kit (publications) |

**Ordre recommandé : JPG → MP3 → Hyper-Mastering → MP4**, même si l'annonce parle des 4 fonctions en même temps. Le JPG valide toute la chaîne (compte → Worker → fournisseur → R2 → téléchargement) en quelques jours ; le MP3 et le mastering réutilisent ensuite la même chaîne audio ; le MP4, le plus cher et le plus lent, vient en dernier.

---

## 8. Ce qui bloque encore la mise en ligne réelle

1. **GitHub — réglé le 7 déc. 2026.** OAuth autorisé, dépôts choisis dans l'installation, accès vérifié en lecture sur `thefamecorporation/omega-ai`, et interface de création poussée sur `main` (voir § 9 et § 13).
2. **Clés API à fournir par Steve.** Aucun compte fournisseur n'est créé : OpenAI, Google Cloud (Veo), agrégateur Suno ou ElevenLabs, **RoEx Tonn (mastering)**, **application Canva Connect (voir § 12)**. Il faut un moyen de paiement chez chaque fournisseur et une limite de dépense mensuelle. Les clés ne doivent jamais passer par le chat : elles vont directement dans les secrets du Worker Cloudflare. **La connexion Canva de Muse ne peut pas être réutilisée par le Worker** : il faut une application Canva Connect séparée, avec ses propres identifiants OAuth.
3. **Prix vidéo à corriger.** Le prix affiché (0,99 $/min) fait perdre de l'argent à chaque vidéo. Steve doit valider les nouveaux prix proposés au § 6.3 avant le lancement.
4. **Paiement non branché.** Aucun paiement n'est branché dans l'écosystème aujourd'hui. Sans PayPal ou Stripe, on ne peut vendre que des crédits ajoutés à la main par Steve.
5. **Backend à construire.** Le Worker existe, mais les routes de génération, la file de jobs, les quotas et le bucket R2 n'existent pas encore. C'est le plus gros morceau de travail (backend Cloudflare, normalement Kit1).
6. **Droits commerciaux à confirmer par écrit.** Surtout pour la musique (Suno via agrégateur) : il faut une confirmation écrite que les chansons générées peuvent être vendues / utilisées commercialement par les clients OMEGA AI.
7. **Décisions qui restent à Steve :**
   - Valider les prix vidéo proposés (§ 6.3) — ou proposer d'autres prix.
   - Valider le contenu de l'abonnement Pro (§ 6.4) et les inclusions gratuites.
   - Choisir les fournisseurs : Suno (option A) ou ElevenLabs (option B) pour le MP3 ; OpenAI (A) ou Google (B) pour le JPG ; Veo Fast (A) ou Runway (B) pour le MP4 ; **RoEx Tonn (A) ou chaîne FFmpeg maison (B) pour le Hyper-Mastering**. Le plan recommande A partout, avec B en secours.
   - Valider les prix du Hyper-Mastering (§ 5.7) : 4,99 $ (MP3) / 5,99 $ (WAV 16-bit) / 6,99 $ (WAV 24-bit HD) par piste, aperçu 30 s gratuit.
   - Valider la cible de volume par défaut du mastering : −14 LUFS (streaming) proposée.
   - Durée de conservation des fichiers : 30 jours proposés (7, 30 ou 90 jours ?) ; fichiers sources du mastering supprimés après 7 jours.
   - Les fichiers générés peuvent-ils être ajoutés au catalogue R3R Production (vente de MP3) ? Oui / non.
   - Valider le mode Compte créateur (§ 11) : confirmer le courriel du compte owner et fixer un seuil d'alerte de dépense mensuelle (les coûts fournisseurs de ses commandes sont comptabilisés même sans quota).
   - Confirmer qui construit le backend : Kit1 (comme pour les 10 sites actifs) ou Kit.

---

## 9. Bouton « Téléchargement » (ajout de Steve, 7 déc. 2026)

### 9.1 Ordre réel vérifié sur la page OMEGA AI en ligne
Page `thefamecorporation.github.io/omega-ai`, code HTML lu le 7 déc. 2026 (ligne 121 du fichier servi) :

```html
<div class="copy-last-row">
  <button type="button" class="btn small" id="omegaSimpleCopyLast">Copier</button>
  <span class="lang-group">
    <button type="button" class="btn small lang active" id="omegaLangFR" aria-pressed="true">FR</button>
    <button type="button" class="btn small lang" id="omegaLangEN" aria-pressed="false">EN</button>
  </span>
</div>
```

La rangée `.copy-last-row` (commentaire dans le code : « Copier (Steve, 2026-12-06 23:39) : petit bouton HORS de la boîte de lecture, entre la zone d'écriture et la boîte de lecture ») affiche aujourd'hui, de gauche à droite : **Copier**, puis le groupe de langue **FR / EN**. Les libellés FR/EN sont gérés par un dictionnaire `fr` / `en` dans le code (`fr:{copy:"Copier",…}`, `en:{copy:"Copy",…}`).

**Il n'existe aujourd'hui aucun bouton de téléchargement** sur la page (recherche « télécharg / download » dans le HTML, le CSS et les 3 fichiers JS : 0 résultat).

### 9.2 Placement exact demandé par Steve
Le nouveau bouton s'insère **exactement entre « Copier » et « FR »**, c'est-à-dire après le bouton Copier et avant le groupe de langue :

```html
<div class="copy-last-row">
  <button type="button" class="btn small" id="omegaSimpleCopyLast">Copier</button>
  <button type="button" class="btn small" id="omegaDownloadLast" disabled>Téléchargement</button>
  <span class="lang-group">
    <button type="button" class="btn small lang active" id="omegaLangFR" aria-pressed="true">FR</button>
    <button type="button" class="btn small lang" id="omegaLangEN" aria-pressed="false">EN</button>
  </span>
</div>
```

Ordre final, de gauche à droite : **Copier | Téléchargement | FR | EN**. Même style que Copier (`btn small`, même police Georgia, même taille) pour que la rangée reste cohérente ; le bouton s'appelle `omegaDownloadLast`, par symétrie avec `omegaSimpleCopyLast` (« télécharger la dernière création », comme « Copier » copie le dernier message).

Libellés bilingues (à ajouter au dictionnaire existant) : FR `Téléchargement`, EN `Download` — le bouton change de libellé avec FR/EN, comme Copier.

### 9.3 Comportement — règles communes aux 4 modes
- **Désactivé tant qu'aucune création n'est prête.** État initial : `disabled`, grisé (opacité ~45 %), curseur « interdit », infobulle « Aucune création prête — génère d'abord un fichier » (EN : « No creation ready yet — generate a file first »). Cliquer dessus ne fait rien.
- **Il télécharge toujours la dernière création prête du mode actif.** Comme « Copier » copie le dernier message, « Téléchargement » télécharge le dernier fichier prêt (MP3, JPG, MP4 ou master). Changer de mode change le fichier proposé, si ce mode a déjà une création prête ; sinon le bouton se désactive.
- **Désactivé aussi pendant une génération / un mastering en cours**, en cas d'échec, et quand le lien a expiré (lien signé valable 24 h, fichier supprimé après 30 jours — le bouton repasse désactivé avec le message « Lien expiré — régénère le fichier »).
- **Un seul fichier par clic.** Les créations plus anciennes restent accessibles depuis l'historique de la conversation (v2 : liste « Mes créations » avec un bouton de téléchargement par fichier).
- **Le téléchargement passe par le lien signé R2** (jamais par une URL publique permanente) : le Worker vérifie le compte, le job et la validité du lien avant de servir le fichier.
- **Nom de fichier proposé** (voir § 9.4) : le navigateur propose ce nom dans la boîte de dialogue d'enregistrement ; l'utilisateur peut le modifier.

### 9.4 Comportement par type de fichier
| Type | Ce qui est téléchargé | Nom de fichier proposé | Notes |
|---|---|---|---|
| **MP3** (chanson générée) | La chanson choisie (1 des 2 prises), MP3 192 kbps, 44,1 kHz | `omega-chanson-<titre>-<AAAA-MM-JJ>-<job>.mp3` — ex. `omega-chanson-rap-quebecois-2026-12-07-a1b2c3.mp3` | Si l'utilisateur n'a pas choisi entre les 2 prises, le bouton télécharge la prise 1 et propose la prise 2 dans l'historique. |
| **JPG** (image générée) | L'image, JPG qualité 85, 1024×1024 par défaut | `omega-image-<titre>-<AAAA-MM-JJ>-<job>.jpg` — ex. `omega-image-pochette-or-2026-12-07-d4e5f6.jpg` | Le format (carré/portrait/paysage) et la qualité (standard/HD) sont ceux choisis à la génération. |
| **MP4** (vidéo générée) | Le clip vidéo, MP4 H.264, 720p par défaut (1080p si Pro) | `omega-video-<titre>-<AAAA-MM-JJ>-<job>.mp4` — ex. `omega-video-clip-toit-2026-12-07-g7h8i9.mp4` | Un clip = un fichier. Pour une vidéo de 30 s en 3 clips, le bouton télécharge le dernier clip ; les autres sont dans l'historique (v2 : téléchargement de la vidéo assemblée). |
| **Hyper-Mastering** | Le fichier masterisé, dans le format de sortie choisi (MP3 320 kbps, WAV 16-bit ou WAV 24-bit HD) | `omega-master-<titre>-<AAAA-MM-JJ>-<job>.mp3` ou `.wav` — ex. `omega-master-fusion-pure-2026-12-07-j0k1l2.wav` | Le nom reprend le titre du fichier d'origine + « -master » si l'utilisateur n'a pas saisi de titre. L'aperçu A/B de 30 s reste écoutable dans le chat sans télécharger. |

Règles de nommage (communes) : le `<titre>` est transformé en « slug » (minuscules, sans accents, tirets à la place des espaces, 60 caractères max) ; si aucun titre n'est saisi, on utilise `sans-titre` ; `<job>` est un identifiant court du travail (6 caractères) ; la date est celle de la création.

### 9.5 Ce qu'il reste à brancher (réel, pas le prototype)
1. Ajouter le bouton dans le HTML de la page `omega-ai` (et la clé `download` dans les dictionnaires FR/EN) — **bloqué tant que le choix des dépôts GitHub n'est pas confirmé** (voir § 8, point 1).
2. Ajouter le JavaScript : activer/désactiver le bouton selon l'état du dernier job du mode actif, récupérer le lien signé auprès du Worker, déclencher le téléchargement avec le nom proposé.
3. Ajouter le CSS de l'état désactivé (opacité, curseur) dans le style de la rangée `.copy-last-row`.
4. Tester les 4 cas (MP3, JPG, MP4, master) + les états désactivés (rien de prêt, en cours, échec, lien expiré) avant de mettre en ligne.

---

## 10. Prototype local

Dossier : `~/workspace/fame-software/omega-ai-prototype/` — `index.html`, `style.css`, `app.js`. Créé le 7 déc. 2026 avec ce plan.

Il montre les **4 modes MP3 / JPG / MP4 / Hyper-Mastering**, un champ de prompt (ou le téléversement d'un fichier audio pour le mastering), les réglages de base (durée, style, format, qualité, cible de volume), une estimation du prix client et du coût fournisseur en direct, et une « génération simulée » avec barre de progression. Il reproduit la rangée réelle **Copier | Téléchargement | FR | EN** (ordre vérifié sur la page en ligne, voir § 9) : le bouton « Téléchargement » est désactivé tant qu'aucune création n'est prête, puis télécharge un **fichier d'exemple créé localement dans le navigateur** (ton de test pour l'audio, image dessinée pour le JPG, animation enregistrée pour la vidéo, audio traité localement — compression + gain — pour le mastering), clairement étiqueté « SIMULATION — pas un vrai fichier généré par OMEGA AI ». Il comprend aussi l'interrupteur **« Activer le mode Compte créateur »** (voir § 11) : quand le mode est actif, l'indicateur visible **« 👑 Compte créateur »** apparaît en haut de la page et un journal des actions du compte créateur s'affiche.

Le prototype ne fait **aucun appel réseau** et ne prétend générer aucun vrai fichier. Il sert à valider l'interface avec Steve avant de brancher les vrais services.

---

## 11. Compte créateur — aucune restriction ne bloque les commandes de Steve

**Principe (ajout de Steve, 7 déc. 2026) :** Steve utilise OMEGA AI avec son **compte créateur** (rôle `owner`). Aucune restriction d'OMEGA AI ne doit bloquer ses propres commandes : il peut générer et masteriser sans être arrêté par un quota, une limite de débit ou un filtre. Cette liberté vaut **uniquement pour son compte créateur vérifié** — jamais pour les autres utilisateurs, qui gardent toutes les limites normales.

### 11.1 Authentification du créateur
- **Qui :** une seule personne — Steve Pronovost, compte `owner` déjà prévu par le système actuel (« les comptes "owner" (Steve) et "VIP" sont créés par l'administrateur » sur la page OMEGA AI). Aucun autre compte ne peut devenir `owner` tout seul.
- **Comment il est reconnu :** connexion avec son courriel + mot de passe, **double PIN à 4 chiffres** (les deux PIN différents) **ou empreinte digitale (WebAuthn)** enregistrée sur son appareil — le système d'authentification déjà en place sur la page OMEGA AI. Les trois doivent correspondre au compte `owner` enregistré côté serveur.
- **Vérification côté serveur, à chaque requête :** le Worker lit le rôle dans sa propre base (D1), à partir de la session authentifiée. Le rôle n'est **jamais** décidé par le navigateur : un drapeau, un cookie ou un paramètre d'URL ne peut pas donner le rôle créateur. Si la session n'est pas celle du compte `owner`, les limites normales s'appliquent, même si l'interface a été modifiée.
- **Sessions :** si Steve se connecte sur un nouvel appareil, il doit refaire la double vérification (PIN ou empreinte) avant que le mode créateur soit actif. En cas de doute (mot de passe changé, appareil inconnu), le Worker peut exiger une nouvelle vérification complète.
- **Révocation :** le rôle `owner` ne peut être retiré que par Steve lui-même (ou par un administrateur désigné par lui) ; la perte d'un appareil se règle en révoquant l'empreinte de cet appareil, sans toucher au compte.

### 11.2 Exemptions — ce qui est levé pour ses propres commandes
| Restriction OMEGA AI | Utilisateur normal | Compte créateur (Steve) |
|---|---|---|
| Quota mensuel (ex. 5 chansons, 10 images, 1 clip dans Pro — § 6.4) | Appliqué, génération refusée au-delà | **Aucun quota** : autant de générations que nécessaire |
| Limite de débit (ex. 1 génération à la fois, X requêtes par heure) | Appliquée | **Aucune limite de débit côté OMEGA AI** : plusieurs générations en file, sans attente imposée |
| Filtres de génération OMEGA AI (prompt, contenu explicite, imitation d'artiste, marques — § 7, étape 10) | Appliqués : demande bloquée ou modifiée | **Levées pour ses propres commandes** : sa demande passe telle quelle vers le fournisseur |
| Taille / durée des fichiers | MP3 max 4 min, clip max 10 s, mastering max 10 min / 200 Mo (§ 2–5) | **Limites OMEGA AI levées** : durées et tailles plus grandes acceptées, dans la limite de ce que le fournisseur accepte |
| File d'attente | Ordre d'arrivée, 1 travail à la fois par utilisateur | **Prioritaire** : ses travaux passent devant la file normale |
| Aperçu avant paiement (mastering 30 s) | Gratuit, puis paiement du master complet | **Master complet direct** : il peut passer l'étape d'aperçu s'il le veut |

### 11.3 Ce qui n'est PAS levé (limites qui restent, même pour Steve)
- **Les filtres et refus des fournisseurs** (Suno, OpenAI, Google Veo, RoEx) : OMEGA AI ne peut pas forcer un fournisseur à accepter une demande que le fournisseur refuse. Si le fournisseur bloque, le travail échoue avec le message du fournisseur — il faut alors reformuler la demande.
- **La loi** : aucune exemption ne couvre un contenu illégal (par exemple une œuvre protégée copiée, ou l'image/la voix d'une personne réelle sans consentement). L'avertissement sur les droits reste affiché, même pour le compte créateur.
- **Les coûts fournisseurs** : chaque génération et chaque mastering de Steve coûte le même prix au fournisseur que pour n'importe qui. Il n'y a pas de quota, mais **la facture, elle, n'a pas de plafond automatique** — d'où l'alerte de dépense au § 11.4.
- **La journalisation** : elle n'est jamais désactivée (voir § 11.4).

### 11.4 Journalisation de ses actions
Chaque action du compte créateur est enregistrée côté serveur (table d'audit D1, séparée du journal des jobs), **sans exception** :
- date et heure, action (génération MP3/JPG/MP4, mastering, téléchargement), prompt ou nom du fichier source, réglages, fournisseur appelé, coût fournisseur, résultat (réussi / refusé par le fournisseur / échoué).
- Le journal est conservé **au moins 12 mois** et ne peut pas être effacé depuis le navigateur ni par une commande de l'interface.
- Steve peut le consulter (page « Journal » dans OMEGA AI, réservée au compte `owner`).
- Le journal sert à trois choses : retrouver ce qui a été généré et à quel coût, prouver l'origine d'un fichier en cas de contestation, et repérer une utilisation anormale si son compte était compromis (alerte si beaucoup de générations en peu de temps depuis un appareil inhabituel).

**Alerte de dépense (à fixer par Steve) :** même sans quota, un seuil d'alerte mensuel est recommandé — par exemple 100 $ CA de coûts fournisseurs par mois : à ce seuil, Steve reçoit une alerte (pas un blocage), et peut décider de continuer ou de faire une pause. Sans seuil fixé, le premier mois est plafonné à titre de prudence à 100 $ CA d'alerte (modifiable).

### 11.5 Portée — uniquement son compte créateur vérifié
- Les exemptions s'appliquent **uniquement** au compte `owner` de Steve, vérifié comme au § 11.1. Les comptes VIP, les bêta-testeurs (R1–R44) et les comptes clients gardent toutes les limites normales, sans exception.
- **Un seul compte créateur.** Il n'y a pas de deuxième compte `owner`, et le rôle ne se partage pas, ne se délègue pas et ne se copie pas sur un autre courriel.
- Si quelqu'un d'autre utilise l'appareil de Steve alors que sa session est ouverte, c'est sa session — et ses actions sont journalisées comme les siennes. D'où l'importance de fermer la session (ou de verrouiller l'appareil) quand il ne l'utilise pas.
- En cas de compromission suspectée (générations qu'il n'a pas demandées dans le journal), la marche à suivre est : changer le mot de passe, révoquer les empreintes, vérifier le journal — puis seulement rouvrir le mode créateur.

### 11.6 Indicateur dans l'interface
- Quand le mode créateur est actif, la page affiche un indicateur visible **« 👑 Compte créateur »** (badge doré, en haut de la page, à côté de l'interrupteur du mode) — Steve voit d'un coup d'œil qu'aucune restriction ne s'applique à ses commandes.
- Quand le mode n'est pas actif (session normale, ou session expirée), le badge disparaît et les limites normales s'appliquent.
- Le prototype (`omega-ai-prototype/`) reproduit cet indicateur avec un interrupteur « Activer le mode Compte créateur » et un journal visible des actions simulées. **Dans le prototype, ce n'est qu'une simulation d'interface** : en production, l'activation réelle dépend de l'authentification serveur décrite au § 11.1, pas d'un bouton.

---

## 12. Connecteur Canva.com (ajout de Steve, 7 déc. 2026)

**État vérifié le 7 déc. 2026 :** Canva est déjà connecté dans Muse — MCP officiel `https://mcp.canva.com/mcp`, statut `connected`. Capacités du connecteur (d'après sa documentation) : création de designs (`create-design` : post, infographie, affiche, flyer, présentation, document), génération d'images (`generate-image`, image seule avec `media_id`), suppression d'arrière-plan, séparation des calques, export de design (`export-design`, après vérification des formats), copie/redimensionnement, lecture et modification de design. Certaines fonctions exigent Canva Pro / Entreprise ou des crédits IA.

### 12.1 Ce que Canva permet dans OMEGA AI
- **Mode JPG, source « Canva — design éditable » :** l'utilisateur saisit son prompt + un type de design (pochette d'album, affiche, post réseaux sociaux, logo, flyer, présentation). OMEGA AI crée le design dans le compte Canva de Steve, puis l'exporte en JPG.
- **Aperçu et téléchargement :** le JPG exporté s'affiche dans le panneau de création et se télécharge via le bouton « Téléchargement » (entre « Copier » et « FR »), comme les autres créations. Un lien « Ouvrir dans Canva » permet de retoucher le design éditable ensuite.
- **Différence avec la génération OMEGA AI :** le design Canva reste modifiable (textes, calques) dans Canva ; le JPG exporté est une image figée. Idéal pour pochettes et affiches avec du texte précis.

### 12.2 Branchement côté serveur (Worker, secrets, jamais de clé dans le code)
- **La connexion Canva de Muse ne sert pas au Worker.** Il faut créer une **application Canva Connect** (OAuth) dans le compte développeur Canva de Steve : `client_id` et `client_secret` vont dans les **secrets du Worker Cloudflare**, jamais dans le code ni dans GitHub.
- **Autorisation une fois :** Steve autorise l'application Canva Connect pour son compte Canva (scopes : lecture/écriture des designs et des assets — à confirmer au moment de créer l'application). Les jetons d'accès sont chiffrés et stockés côté serveur (KV/D1), avec rafraîchissement automatique ; ils ne transitent jamais par le navigateur.
- **Flux :** navigateur → `POST /api/omega/generate { type: "jpg", provider: "canva", prompt, designType, title }` → Worker (vérifie le compte, le quota, le paiement) → Canva Connect API (création du design, asynchrone : suivi par `job_id`) → export JPG → stockage R2 → lien signé 24 h → aperçu + bouton Téléchargement.
- **Coûts :** la génération d'image Canva consomme des crédits IA Canva selon l'abonnement de Steve. Prix client : prix JPG (0,49 $ standard / 0,99 $ HD) + mention des crédits Canva. À confirmer au moment de signer.
- **Ce qui n'est pas fait :** aucune application Canva Connect n'a été créée par Kit, aucune clé Canva n'existe dans le Worker. Statut dans l'interface : « À brancher côté serveur ».

---

## 13. Tous les connecteurs Muse dans OMEGA AI (ajout de Steve, 7 déc. 2026)

**Principe :** chaque connecteur ci-dessous est listé dans l'interface OMEGA AI (panneau « Connecteurs Muse dans OMEGA AI », Canva en tête) avec son nom, ce qu'il permet de faire, et son statut. **Aucun de ces connecteurs n'agit encore dans OMEGA AI** : le branchement se fait côté serveur (Worker, OAuth / secrets), un par un. **Les connecteurs qui demandent une autorisation de l'utilisateur restent en attente de connexion — aucune nouvelle connexion n'a été créée par Kit, rien n'a été dépensé.**

**Statut « dans Muse » :** « Connecté » = connecté dans cette instance Muse (vérifié pour Canva le 7 déc. 2026 ; les autres d'après les connecteurs de l'instance). « À connecter » = l'autorisation de Steve sera demandée au moment du branchement.

| Connecteur | Ce qu'il permet dans OMEGA AI | Statut dans Muse | Branchement serveur |
|---|---|---|---|
| **Canva** | Design JPG éditable + export JPG (voir § 12) | Connecté | Application Canva Connect (OAuth), secrets Worker |
| **Gmail** | Lire et envoyer tes courriels depuis OMEGA AI | Connecté | Google OAuth, jetons en secrets Worker |
| **Google Calendar** | Lire tes agendas, créer des événements | Connecté | Google OAuth, jetons en secrets Worker |
| **Google Drive** | Retrouver et ranger tes fichiers | Connecté | Google OAuth, jetons en secrets Worker |
| **Google Docs** | Lire et rédiger tes documents | Connecté | Google OAuth, jetons en secrets Worker |
| **Google Sheets** | Lire et modifier tes feuilles de calcul | Connecté | Google OAuth, jetons en secrets Worker |
| **Google Slides** | Lire et préparer tes présentations | Connecté | Google OAuth, jetons en secrets Worker |
| **Google Tasks** | Gérer tes listes de tâches | Connecté | Google OAuth, jetons en secrets Worker |
| **Google Contacts** | Retrouver tes contacts | Connecté | Google OAuth, jetons en secrets Worker |
| **Instagram** | Lire tes publications et statistiques, publier | Connecté | Meta Accounts Center OAuth |
| **Instagram Messages** | Lire et envoyer tes messages Instagram | Connecté | Meta Accounts Center OAuth |
| **Facebook** | Lire et publier sur ta Page et ton profil | Connecté | Meta Accounts Center OAuth |
| **Threads** | Lire et publier sur Threads | Connecté | Meta Accounts Center OAuth |
| **Messenger** | Lire et envoyer tes messages Messenger | Connecté | Compte Messenger personnel, OAuth |
| **Spotify** | Chercher ta musique, gérer tes playlists, lancer la lecture | Connecté | Spotify OAuth |
| **Zoom** | Planifier tes réunions, lire leurs résumés | Connecté | Zoom OAuth (MCP officiel) |
| **Outlook Mail** | Lire et envoyer tes courriels Outlook / Microsoft 365 | Connecté | Microsoft OAuth |
| **GitHub** | Lire tes dépôts et fichiers (thefamecorporation, r3rproduction) | Connecté | Jeton lecture seule déjà en secret Worker (`GITHUB_READ_TOKEN`) — partiellement branché |
| **Apple Health** | Lire tes données santé iPhone (avec ton autorisation) | À connecter | Autorisation explicite, lecture seule, jamais partagées |
| **Google Health Connect** | Lire tes données santé Android (avec ton autorisation) | À connecter | Autorisation explicite, lecture seule, jamais partagées |
| **Duffel** | Chercher et réserver vols, hôtels, voitures | À connecter | Clé API Duffel en secret Worker |
| **FlightAware** | Suivre tes vols en direct | À connecter | Service géré, clé côté Worker |
| **Meta Ads** | Lire tes campagnes Facebook / Instagram, préparer tes pubs | À connecter | Meta OAuth, jeton jamais sur la machine |
| **Meta Catalog** | Chercher des produits et leurs prix | À connecter | Aucune connexion requise |
| **Muse Mail** | Boîte courriel de Muse elle-même | À connecter | Boîte de Muse, pas de compte utilisateur |
| **1Password** | Retrouver tes identifiants enregistrés pour te connecter | À connecter | Coffre utilisateur, connexion navigateur |
| **Places** | Trouver adresses, horaires et avis des lieux | À connecter | Aucune connexion requise |
| **Shop Pay** | Payer avec ton portefeuille Shop Pay | À connecter | Autorisation à chaque achat |
| **Shopify** | Gérer ta boutique (produits, commandes, clients) | À connecter | Shopify MCP officiel, OAuth marchand |
| **Stripe** | Gérer tes paiements, abonnements, factures | À connecter | Stripe MCP officiel, clés en secrets Worker |
| **Tailscale** | Relier OMEGA AI à ton réseau privé | À connecter | Client intégré, ton tailnet |
| **Ticketmaster** | Trouver des billets de spectacles | À connecter | Aucune connexion requise, achat via lien navigateur |
| **Uber Courier** | Envoyer des colis par coursier | À connecter | Compte Uber OAuth |
| **UCP** | Acheter des produits du catalogue Meta | À connecter | Portefeuille, autorisation à chaque achat |

**Règles communes :** aucune clé ni aucun jeton dans le code ou dans GitHub — tout passe par les secrets du Worker ; chaque connecteur est branché une fois, puis hyper-relié aux applications qui l'utilisent (voir le plan de calibration des 300 connecteurs, catégorie 14) ; les données de santé ne quittent jamais le périmètre autorisé par Steve ; un connecteur sans autorisation explicite reste « À connecter » et n'agit pas.

**Catalogue étendu (hors des 300, ajoutables plus tard via App Connect) :** Slack, Discord, Notion, Evernote, Dropbox, OneDrive, Google Ads, Mailchimp, Calendly, et les autres connecteurs référencés dans le catalogue Muse — ils ne font pas partie des 300 pour l'instant.


---

*Plan établi le 7 décembre 2026, en local seulement. Aucun dépôt GitHub touché, rien déployé. Prix fournisseurs : recherches web du 7 déc. 2026, montants approximatifs en $ US, à revérifier au moment de signer chez chaque fournisseur.*
