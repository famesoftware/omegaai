# Session persistante owner — appareil de confiance de Steve (2026-12-07)

## Demande de Steve (compte créateur / owner seulement)

Son téléphone personnel doit être reconnu par les 6 applications (Relay, OMEGA AI,
MarketPulse, Business Ultimum, Bunkers OS Zeta, WB1) et, une fois reconnu, les
6 applications doivent **toujours rester connectées à lui via son téléphone** :
pas de déconnexion automatique après 1 h, pas de déconnexion à la fermeture de
l'onglet, pas de bouton Déconnexion qui le déconnecte sur son téléphone.

Cette exception ne s'applique qu'à Steve, sur son téléphone personnel reconnu,
vérifié côté serveur (compte owner + appareil enregistré). Les autres utilisateurs
et les autres appareils gardent les règles normales : connexion obligatoire,
déconnexion après 1 h sans utilisation, une seule connexion par compte.

## Ce qui est en place côté client (2026-12-07, `assets/fame-trusted-device.js` v1.0.0)

Fichier partagé, identique dans les 6 dépôts, chargé avant le gate de chaque
application.

1. **Enregistrement du téléphone (une fois, par Steve)** : quand le serveur a
   vérifié que la session en cours est celle du compte owner
   (`GET /api/pin/status` -> `role === "owner"`), un bloc « Appareil de
   confiance — Steve » apparaît dans la section `#fame-pin` avec le bouton
   « Enregistrer ce téléphone comme appareil de confiance ». Steve clique :
   un identifiant d'appareil est généré **sur le téléphone lui-même**
   (`crypto.randomUUID`) et enregistré en `localStorage` avec le courriel owner
   vérifié. Une seule fiche, partagée par les 6 applications (même origine
   `thefamecorporation.github.io` -> même `localStorage`) : enregistrer le
   téléphone sur une application l'enregistre pour les 6.
2. **Sur le téléphone enregistré, compte owner vérifié** :
   - pas de déconnexion automatique après 1 h sans utilisation
     (`sessionKeptExpired()` retourne faux pour lui dans les 6 gates) ;
   - pas de déconnexion à la fermeture de l'onglet : le jeton serveur est
     recopié en `localStorage` (miroir, un par application) à chaque vérification
     réussie et remis en place à l'ouverture si `sessionStorage` est vide —
     **dans la limite de la session serveur de 15 min** ;
   - pas de bouton Déconnexion : `#fame-pin-logout-btn` masqué par CSS, clics
     interceptés, et si une déconnexion survient quand même, le gate restaure
     le jeton depuis le miroir et revérifie au lieu de verrouiller ;
   - rafraîchissement anticipé : quand le jeton expire dans moins de 2 min,
     une tentative `POST /api/accounts/refresh` (une seule par chargement de
     page, échec silencieux sur 404).
3. **Sécurité** : la fiche « appareil de confiance » ne donne **aucun accès**
   à elle seule — sans jeton de session valable côté serveur, l'accès reste
   bloqué. Le module ne déverrouille jamais une application ; seul le gate
   déverrouille, après vérification serveur. Aucun mot de passe ni PIN n'est
   stocké ; seul le jeton serveur (15 min) est recopié. Le miroir est effacé
   dès que le serveur rejette la session (401/404).

## Ce que Steve doit faire sur son téléphone (étapes exactes)

1. Ouvrir **une** des 6 applications sur son téléphone (par exemple OMEGA AI).
2. Se connecter avec **son compte owner** (courriel + mot de passe), comme
   d'habitude. Si la session a expiré, se reconnecter normalement.
3. Dans la section du compte (« Connecté : … »), trouver le bloc
   **« Appareil de confiance — Steve »** et cliquer sur
   **« Enregistrer ce téléphone comme appareil de confiance »**.
4. Le message « Téléphone enregistré comme appareil de confiance » confirme
   l'enregistrement. C'est tout : les 6 applications reconnaissent ensuite
   ce téléphone (une seule fiche partagée). Il n'a **rien d'autre à faire**,
   aucun code à recopier, aucun identifiant à noter.
5. Pour retirer un téléphone (perdu, vendu, remplacé) : sur ce téléphone,
   ouvrir une application, se connecter, cliquer sur
   « Retirer cet appareil de confiance » dans le même bloc.

## LIMITE HONNÊTE — ce que le client seul ne peut pas faire (serveur v1.3.41)

Vérifié en direct le 2026-12-07 : les sessions serveur durent **15 minutes fixes**
(`expires_in_seconds: 900`, jeton émis à la connexion, pas d'expiration glissante
constatée) et **aucun endpoint de rafraîchissement n'existe**
(`POST /api/accounts/refresh`, `/api/pin/refresh`, `/api/auth/refresh`,
`/api/sessions/refresh` -> 404). Il n'existe pas non plus de registre
d'appareils côté serveur (`POST /api/devices/register` -> 404).

Conséquence : passé 15 min, Steve doit se reconnecter (courriel + mot de passe)
même sur son téléphone de confiance. Le miroir ne fait que survivre à la
fermeture de l'onglet **dans** ces 15 min. La promesse « toujours connecté, sans
aucune déconnexion » exige le travail backend ci-dessous.

## Spécification backend (Kit1) — ce qu'il reste à livrer côté serveur

### 1. Rafraîchissement de session (minimum pour tenir la promesse dans un onglet ouvert)

- `POST /api/accounts/refresh` + en-tête `X-Login-Session`
  -> `200 { token, expires_at, expires_in_seconds }` (nouveau jeton, 15 min),
  `401` si la session est expirée ou révoquée.
- Variante acceptée : sessions **glissantes** (chaque appel authentifié prolonge
  `expires_at` de 15 min) — alors le client n'a plus besoin d'appeler refresh,
  la vérification périodique du gate (60 s) suffit.
- Le client (`fame-trusted-device.js` `maybeRefresh()`) appelle déjà cet
  endpoint dès qu'il existe : aucune mise à jour du client ne sera nécessaire.

### 2. Sessions persistantes owner liées à l'appareil (pour survivre à la fermeture de l'onglet au-delà de 15 min)

- `POST /api/devices/register` + `X-Login-Session` (rôle `owner` seulement),
  corps `{ device_id, label }` -> `201 { device_id, label, created_at }`.
  Refuser `403` pour tout autre rôle. Le `device_id` est celui que le client
  génère à l'enregistrement (UUID) — le serveur ne l'invente pas, il
  l'enregistre.
- `GET /api/devices` + `X-Login-Session` -> liste des appareils du compte
  (`device_id`, `label`, `created_at`, `last_seen_at`).
- `DELETE /api/devices/:device_id` + `X-Login-Session` -> révocation (le
  client appelle déjà `revoke()` côté local ; le serveur doit révoquer aussi).
- `GET /api/pin/status` -> ajouter `device_trusted: true | false`
  (vrai quand le `device_id` présenté — en-tête `X-Device-Id`, envoyé par le
  client quand la fiche existe — est enregistré pour ce compte).
- Pour un compte `owner` **et** un appareil enregistré : émettre à la connexion
  un **jeton de rafraîchissement longue durée** (ex. 30 jours, rotation à chaque
  usage, révocable par `DELETE /api/devices/:id`), qui permet de délivrer une
  nouvelle session de 15 min sans mot de passe. Sans cela, la fermeture de
  l'onglet après 15 min déconnecte toujours Steve.

### 3. Règles à ne PAS changer pour les autres utilisateurs

- Rôles `client` / `vip` : sessions 15 min, déconnexion après 1 h sans
  utilisation, une seule connexion par compte — inchangé.
- Aucun jeton longue durée pour un autre rôle ou un appareil non enregistré.
- La double vérification par PIN (PIN 1 + PIN 2) reste exigée pour les actions
  sensibles, y compris pour le owner.

### 4. Vérification attendue (par Kit1, avant de dire « c'est en ligne »)

1. `POST /api/accounts/refresh` avec un jeton owner valable -> 200 + nouveau
   jeton ; avec un jeton expiré -> 401.
2. `POST /api/devices/register` (owner) -> 201 ; (client) -> 403 ;
   `GET /api/devices` -> contient l'appareil ; `DELETE` -> l'appareil disparaît
   et le rafraîchissement cesse de fonctionner.
3. Sur le téléphone de Steve, après enregistrement : fermer l'onglet, rouvrir
   20 min plus tard -> l'application est toujours connectée, sans mot de passe.
4. Sur un autre appareil, même compte owner : la boîte de connexion s'affiche
   normalement (l'appareil n'est pas enregistré).
