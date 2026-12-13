/* omega-access-gate.js — Acces OMEGA AI reserve aux comptes inscrits (Steve, 2026-12-07).
 * v1.12 (2026-12-09, staging-correction, REBASE sur la v1.10 live) :
 *   Base = v1.10 live (SHA 9253e6c6…) ; corrections de la passe staging
 *   v1.11 (construite sur la v1.9) réappliquées dessus, SANS perdre le
 *   correctif v1.10 (auto-ouverture). Double PIN obligatoire pour le
 *   compte créateur (Steve 22:26) : la gate n'ouvre pas tant que
 *   isElevated() n'est pas vrai (double PIN vérifié, ou empreinte
 *   WebAuthn sur OMEGA AI seulement) ; statut créateur via
 *   GET /api/account/me/card derrière session (badge 'diamant'),
 *   jamais en dur. Lien d'aide OMEGA AI sans « / » final (règle
 *   adresses sites). NOTE DE VERSION : la passe staging appelait ses
 *   corrections « v1.10 » ; la v1.10 LIVE est le correctif diagnostic
 *   ci-dessous — les deux lignées sont fusionnées ici.
 * v1.11 (2026-12-09, staging-correction) — bouton assistant OMEGA AI (Steve 19:35/19:39) :
 *   bouton statique SOUS la boîte (dans l'overlay, après la boîte, centré ;
 *   jamais dans la boîte, jamais flottant bas-gauche) : « Besoin d'aide ?
 *   OMEGA AI » (FR/EN), blanc ; au clic, panneau d'aide intégré sous le
 *   bouton (refermable) : 5 sujets réels (connexion, création de compte,
 *   mot de passe oublié, PIN oublié, double PIN) + lien réel vers OMEGA AI.
 *   Overlay en colonne pour empiler boîte, bouton et panneau.
 * v1.10 (2026-12-09, staging-correction) — corrections BETA + Steve 19:31/19:32 :
 *   bouclier « Fame Software » rouge EN HAUT de la boîte (comme la référence
 *   Bunkers), logo OMEGA AI conservé sous le bouclier ; icônes personne /
 *   cadenas en blanc (couleur de l'appli) ; champ empreinte sombre dans la
 *   modale (règle gate, plus de dépendance au CSS inline) ; accroche
 *   « OMEGA AI is the 🔑 » en mode reconnexion (session expirée). Contour
 *   blanc, fond noir total, options XchanGe et sécurité inchangés.
 * v1.10 (2026-12-09, LIVE, correctif urgent Steve 22:07 « ma boîte ne s'affiche pas ») :
 *   ouverture AUTOMATIQUE de la boîte à l'arrivée quand l'utilisateur n'est pas
 *   connecté (lock() appelle requestLogin() si la boîte n'est pas injectée) ;
 *   le bouton « Se connecter » reste disponible en repli. Logo : onerror retire
 *   l'img si assets/omega-ai.png est absent (404 en ligne) — pas d'icône brisée.
 * v1.9 (2026-12-09, staging) — boîte nouvelle génération (Steve 19:04/19:10/19:13) :
 *   contour blanc #FFFFFF (bordure lumineuse + lueur douce, coins en biseau
 *   inchangés), logo OMEGA AI seul en en-tête (assets/omega-ai.png, 72×72 ;
 *   bouclier « Fame Software » retiré), bouton « Se connecter » blanc à
 *   lettrage noir (design OMEGA AI), courriel pré-rempli quand le compte est
 *   connu (FamePin.getEmail()). Fond noir total, ordre des boutons, panneau
 *   agent et sécurité inchangés ; connexion OBLIGATOIRE, sans « Passer ».
 * v1.8 (2026-12-09, staging) — alignement modèle XchanGe (spec §2/§3/§9) :
 *   slogan OMEGA AI dans la modale, ligne de statut ambre #ffb000,
 *   bouton « Se déconnecter » dans la modale, ligne produit et mention
 *   compte unique traduites par le gate, aria-pressed sur l'œil
 *   (réinitialisé à la connexion). Style OMEGA AI inchangé (340 px,
 *   rouge #e53238, serif) ; connexion OBLIGATOIRE, sans « Passer » ;
 *   sécurité inchangée.
 * v1.7 (Steve, 2026-12-08) — vie privée : branchement de
 *   assets/js/fame-privacy-lockdown.js v1.0.0 — setCurrentUser() après
 *   vérification serveur (le rôle owner/créateur ne donne aucun droit sur
 *   autrui), onLock() à chaque verrouillage (révocation des copies
 *   locales d'autrui). Aucun autre changement de flux.
 * v1.5 (Steve, 2026-12-07) — ordre de la boîte de connexion : le formulaire
 *   de connexion (courriel, mot de passe, double PIN, « Se connecter ») est
 *   désormais EN HAUT, la création de compte EN DESSOUS (index.html,
 *   panneaux #fame-pin-login / #fame-pin-create-account inversés). Le focus
 *   à l'ouverture de la boîte va donc sur le champ courriel de connexion.
 * v1.6 (Steve, 2026-12-07) — boîte SIMPLE et COMPACTE, style Zeta
 *   (image de référence : Zeta Browser / Bunkers OS Zeta Secure Login) :
 *   modale 340 px, fond noir, bordure fine rouge Fame (#e53238), coins
 *   coupés en biseau (clip-path, pas d'arrondi), en-tête bouclier
 *   « Fame Software » + OMEGA AI + « Connexion requise », champs sombres
 *   avec icônes (personne / cadenas + œil), PIN 1 + PIN 2 côte à côte
 *   (panneau de vérification, dans la même boîte après la connexion),
 *   case « Rester connecté », bouton « Se connecter » rouge pleine
 *   largeur, inscription repliée par défaut (« Créer un compte »),
 *   liens « Mot de passe oublié / PIN oublié / Se reconnecter »,
 *   ligne de sécurité en bas. Aucun changement de flux : la case
 *   « Rester connecté » ne contourne jamais la règle d'1 h (décochée,
 *   l'activité ne prolonge plus la session — plus strict, jamais plus
 *   lâche). L'habillage de la boîte vit désormais ici (index.html ne
 *   porte plus de surcharge pour la modale).
 * v1.4 (Steve, 2026-12-07) — v1.3 + correctif B (debug acces createur) :
 *   session rejetee 401/404 -> jeton local efface avant lock(), sinon
 *   la modale n'affiche plus le formulaire de connexion.
 * v1.3 (Steve, 2026-12-07) — v1.2 + correctif formulaire invisible (voir v1.3 ci-bas).
 * v1.2 (Steve, 2026-12-07) — gate remis sur l'interface chat simple, SANS
 *   panneau de creation MP3/JPG/MP4/Hyper-Mastering, SANS bouton
 *   Telechargement, SANS panneau des connecteurs, SANS barre Compte createur.
 * - La boite de connexion flottante s'ouvre AUTOMATIQUEMENT a l'ouverture
 *   de la page quand l'utilisateur n'est pas connecte / compte non verifie.
 * - Connexion OBLIGATOIRE, SANS CONTOURNEMENT : aucun bouton de
 *   contournement. Fermer la boite la rouvre avec « Connexion requise ».
 * - DECONNEXION AUTOMATIQUE apres 1 HEURE SANS UTILISATION (aucune
 *   activite : clic, touche, envoi). Tant qu'il y a utilisation, la
 *   session reste active sans limite cote client (l'horodatage de
 *   derniere activite est mis a jour a chaque activite). Apres 1 h sans
 *   utilisation : vraie deconnexion (FamePin.logout) + boite de
 *   RECONNEXION MANUELLE a la prochaine ouverture / activite. Aucune
 *   reconnexion automatique silencieuse n'est tentee.
 * - UNE SEULE CONNEXION par compte et par application : si le meme
 *   compte essaie de se connecter une deuxieme fois, la 2e connexion est
 *   REFUSEE avec « Ce compte est déjà connecté sur cette application ».
 *   Option choisie : REFUS de la 2e connexion (la plus sure : elle ne
 *   deconnecte jamais une session active legitime ; la plus simple a
 *   verifier cote serveur : un 2e login retourne 409 avec ce message).
 *   Garde-fou cote client UNIQUEMENT entre onglets du meme navigateur
 *   (verrou localStorage + battement de coeur) : il ne peut pas voir un
 *   autre appareil / navigateur. La vraie unicite doit etre appliquee
 *   COTE SERVEUR (travail backend, Kit1) — voir « SPEC SERVEUR » ci-bas.
 * - Chat bloque tant qu'aucun compte actif n'est VERIFIE COTE SERVEUR
 *   (GET /api/pin/status avec X-Login-Session). Si le serveur ne peut
 *   pas verifier, l'acces reste bloque avec un message clair.
 * v1.3 (Steve, 2026-12-07) — CORRECTIF BUG FORMULAIRE INVISIBLE :
 *   la modale s'affichait (titre + « Revérifier ma connexion » + « Fermer »)
 *   mais AUCUN formulaire de connexion n'était visible : la section
 *   #fame-pin, déplacée dans la modale par mountPinSection(), restait
 *   masquée par la règle assets/omega.css:497
 *   « body.omega-simple-only section:not(#sec-chat-simple):not(#fame-connexion)
 *     { display: none !important; } » (spécificité 0,3,2 : les deux :not()
 *   comptent comme des ID), qui BATTAIT la règle du gate
 *   « #fame-login-modal-overlay #fame-pin » (0,2,0). Correctif en défense
 *   en profondeur : (a) sélecteur renforcé 0,4,2 dans le CSS injecté,
 *   (b) style en ligne !important posé sur la section au montage et
 *   retiré au démontage, (c) exception :not(#fame-pin) ajoutée dans
 *   omega.css:497 (la section reste masquée en page par
 *   index.html « #fame-pin{display:none!important} »).
 * - Aucun identifiant ni PIN n'est lu, stocke ou envoye ici : la connexion
 *   et les PIN passent par FamePin (assets/fame-pin.js), deja en place.
 *   Ce fichier ne fait que verifier la session et verrouiller l'interface.
 *   Le verrou de session unique ne contient que courriel + horodatage.
 *
 * SPEC SERVEUR — unicite de session (Kit1, backend) :
 *   - Registre des sessions actives (KV ou D1) : cle
 *     session:{app}:{account_id} -> {token_id, created_at, expires_at}.
 *     KV dispose d'un TTL : faire expirer l'entree avec la session.
 *   - POST /api/accounts/login : si une session active non expiree existe
 *     pour ce compte + cette application -> 409
 *     {error:"already_connected",
 *      message:"Ce compte est déjà connecté sur cette application"}.
 *     Ne jamais creer de 2e session, ne jamais deconnecter la 1re.
 *   - Supprimer l'entree a la deconnexion et a l'expiration (TTL) ; la
 *     deconnexion auto apres 1 h sans utilisation doit aussi la liberer.
 *   - FamePin devrait emettre un evenement « fame-pin:login-failed »
 *     {code:"already_connected"} quand le login est refuse : ce gate
 *     l'ecoute deja et affiche la boite « Compte déjà connecté ».
 *
 * LIMITE HONNETE (serveur actuel, v1.3.41) : les jetons FamePin vivent
 *   en sessionStorage et les sessions serveur durent 15 MIN FIXES
 *   (expires_in_seconds:900, sans rafraichissement dans le contrat
 *   documente). Consequences : (1) fermer l'onglet efface le jeton, donc
 *   la reconnexion complete (compte + PIN) reste necessaire apres une
 *   fermeture d'onglet ; (2) meme un utilisateur ACTIF devra se
 *   reconnecter au bout de 15 min maximum, tant que le serveur n'offre
 *   pas de session glissante / d'1 h ni d'endpoint de rafraichissement.
 *   La regle « sans limite tant qu'il y a utilisation » exige donc un
 *   travail backend : sessions glissantes (prolongees a chaque appel
 *   authentifie) ou POST /api/accounts/refresh + sessions serveur d'1 h.
 *   (3) Sans registre de sessions actives cote serveur, l'unicite « une
 *   seule connexion par compte » n'est pas garantie entre appareils /
 *   navigateurs : seul le garde-fou meme navigateur de ce fichier
 *   s'applique en attendant le backend.
 *   Ce fichier ne garde que des horodatages / un marqueur (jamais un
 *   jeton ni un secret) et n'invente jamais un compte actif : seul le
 *   serveur (GET /api/pin/status avec X-Login-Session) valide l'acces.
 */
(function () {
  "use strict";
  /* Accueil sans connexion (Safe Browsing, 2026-12-08) : la boite de
     connexion (fame-pin + empreinte) n'est plus dans le HTML servi. Elle
     est injectee seulement au clic sur « Se connecter » (requestLogin).
     Tant que l'utilisateur n'a pas clique, l'arrivee montre l'accueil
     neutre (showLanding) et l'application reste verrouillee. Regles
     inchangees : connexion obligatoire, comptes unifies, double PIN,
     deconnexion auto apres 1 h sans utilisation, une seule session par
     compte et par application. */
  var SERVER = "https://fame-server.thastevefame.workers.dev";
  var APP = "omega-ai";
  /* Appareil de confiance de Steve (owner) — voir assets/fame-trusted-device.js. */
  function trusted() { return window.FameTrustedDevice || null; }
  var SESSION_KEEP_MS = 3600000; // 1 heure apres la derniere utilisation
  var LS_LAST_ACTIVITY = "omega-last-activity"; // horodatage (ms) — jamais un jeton
  var LS_HAD_SESSION = "omega-had-session"; // "1" si une session a deja ete ouverte ici
  var ACTIVITY_THROTTLE_MS = 30000;
  var lastActivityWrite = 0;
  var locked = true, verifiedOnce = false, overlay = null, pinSection = null, pinPlaceholder = null, reconnectMode = false;
  var loginBoxInjected = false, loginBoxLoading = false, loginBoxQueue = [];
  var LOGIN_TEMPLATE_SRC = "assets/omega-login-template.js";

  /* Phase 0.1 (2026-12-08) — sondage PIN allege : plus de minuteur fixe
     a 60 s vers le Worker (GET /api/pin/status). Onglet visible : la
     verification serveur part sur activite seulement (au plus 1x / 5 min).
     Onglet masque : 1 verification / 5 min. Trafic Worker divise par 5.
     Le battement du verrou local (localStorage, 0 requete Worker) garde
     son rythme : il ne depend pas du sondage. */
  var VERIFY_IDLE_MS = 5 * 60 * 1000;       // 5 min : onglet inactif
  var VERIFY_ACTIVE_MIN_MS = 5 * 60 * 1000; // 5 min : delai minimal entre 2 verifications sur activite
  var lastServerVerifyAt = 0;               // horodatage de la derniere verification serveur

  function periodicServerCheck() {
    if (!verifiedOnce) return;
    if (locked && reconnectMode) return; // boite manuelle : on attend le clic « Se reconnecter »
    if (!locked && sessionKeptExpired()) { autoLogoutIdle(); return; }
    if (window.FameTrustedDevice) FameTrustedDevice.maybeRefresh(); // appareil de confiance : rafraîchissement anticipé (404 tant que le backend ne l'offre pas)
    lastServerVerifyAt = Date.now();
    verify(false);
  }

  function serverCheckOnActivity() {
    if (document.hidden || !verifiedOnce) return;
    var now = Date.now();
    if (now - lastServerVerifyAt < VERIFY_ACTIVE_MIN_MS) return;
    periodicServerCheck();
  }
  var idleAutoLogout = false; // deconnexion auto 1 h sans utilisation en cours
  var creatorPinPending = false; // v1.12 : compte créateur en attente de son double PIN (Steve 22:26)
  var webauthnLoginSeen = false; // v1.12 : empreinte vérifiée sur CETTE page (événement fame-webauthn:login)
  var conflictEmail = ""; // 2e connexion refusee : courriel en conflit

  /* ---- session unique : verrou meme navigateur (garde-fou seulement) ---- */
  var LOCK_KEY = "omega-session-lock-v1";
  var LOCK_STALE_MS = 180000; // verrou perime apres 3 min sans battement (onglet ferme / plante)
  var LOCK_HB_MS = 30000;
  var tabId = "tab-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
  var lockOwner = false;
  function readLock() { try { var raw = window.localStorage.getItem(LOCK_KEY); return raw ? JSON.parse(raw) : null; } catch (e) { return null; } }
  function lockFresh(l) { return !!(l && l.app === APP && l.hb && (Date.now() - l.hb) < LOCK_STALE_MS); }
  function claimLock(email) {
    try { window.localStorage.setItem(LOCK_KEY, JSON.stringify({ app: APP, email: email, tab: tabId, hb: Date.now() })); } catch (e) {}
    lockOwner = true;
  }
  function heartbeatLock() {
    if (!lockOwner) return;
    var l = readLock();
    if (l && l.tab === tabId) { l.hb = Date.now(); try { window.localStorage.setItem(LOCK_KEY, JSON.stringify(l)); } catch (e) {} }
  }
  function releaseLock() {
    if (!lockOwner) return;
    var l = readLock();
    if (l && l.tab === tabId) { try { window.localStorage.removeItem(LOCK_KEY); } catch (e) {} }
    lockOwner = false;
  }
  function otherTabHoldsLock(email) {
    if (!email) return false;
    var l = readLock();
    return !!(l && lockFresh(l) && l.tab !== tabId && l.email === email && l.app === APP);
  }

  var STR = {
    fr: {
      title: "Connexion requise",
      notLoggedIn: "Vous n'êtes pas connecté. Connectez-vous ou créez un compte ci-dessous.",
      sessionInvalid: "Votre session n'est plus valable côté serveur. Reconnectez-vous.",
      serverDown: "Vérification impossible : le serveur ne répond pas. Accès bloqué — réessayez dans un instant, aucune connexion n'est accordée sans vérification.",
      closeBlocked: "Connexion requise : OMEGA AI est réservé aux comptes inscrits et actifs.",
      close: "Fermer", retry: "Revérifier ma connexion",
      reconnectTitle: "Session expirée — Reconnectez-vous",
      sessionExpired: "Votre session a expiré après 1 heure sans activité (ou n'est plus valable côté serveur). Cliquez sur « Se reconnecter ».",
      autoLoggedOut: "Vous avez été déconnecté après 1 heure sans utilisation. Reconnectez-vous pour reprendre.",
      alreadyConnectedTitle: "Compte déjà connecté",
      alreadyConnected: "Ce compte est déjà connecté sur cette application.",
      reconnect: "Se reconnecter",
      staySignedIn: "Rester connecté",
      createAccount: "Créer un compte",
      hideSignup: "Masquer l'inscription",
      forgotPasswordLink: "Mot de passe oublié",
      forgotPinLink: "PIN oublié",
      reconnectLink: "Se reconnecter",
      forgotPassword: "Mot de passe oublié ? Seul l'administrateur (Steve) peut le réinitialiser — contactez-le par votre canal habituel.",
      forgotPin: "PIN oubliés ? Seul l'administrateur (Steve) peut les réinitialiser — contactez-le par votre canal habituel, puis redéfinissez vos PIN après connexion.",
      showPassword: "Afficher le mot de passe",
      hidePassword: "Masquer le mot de passe",
      slogan: "Votre assistant IA au centre de l'écosystème",
      keyHook: "OMEGA AI is the 🔑",
      assistantHelp: "Besoin d'aide ? OMEGA AI",
      helpTitle: "Aide OMEGA AI",
      helpClose: "Fermer l'aide",
      helpLoginTitle: "Se connecter",
      helpLoginSteps: ["Saisissez votre courriel.", "Saisissez votre mot de passe (utilisez l'œil pour l'afficher).", "Cochez « Rester connecté » : votre session est prolongée par votre activité, sinon elle se ferme 1 h après la connexion.", "Cliquez sur « Se connecter »."],
      helpCreateTitle: "Créer un compte",
      helpCreateSteps: ["Cliquez sur « Créer un compte ».", "Saisissez votre courriel, un mot de passe (8 caractères minimum) et confirmez-le.", "Cliquez sur « Créer mon compte ».", "Connectez-vous avec ce courriel et ce mot de passe, puis définissez vos deux PIN (un seul compte pour les 7 applications)."],
      helpForgotPasswordTitle: "Mot de passe oublié",
      helpForgotPasswordSteps: ["Seul l'administrateur (Steve) peut réinitialiser un mot de passe.", "Contactez-le par votre canal habituel."],
      helpForgotPinTitle: "PIN oublié",
      helpForgotPinSteps: ["Seul l'administrateur (Steve) peut réinitialiser vos PIN.", "Contactez-le par votre canal habituel, puis redéfinissez vos PIN après connexion."],
      helpPinTitle: "Double PIN",
      helpPinSteps: ["Définissez votre PIN 1 puis votre PIN 2 : 4 chiffres chacun, différents l'un de l'autre.", "Saisissez chaque PIN deux fois pour confirmer.", "Pour les actions sensibles, vérifiez vos deux PIN (PIN 1 puis PIN 2).", "Après 5 échecs, le compte est verrouillé 5 minutes."],
      helpOpenApp: "Ouvrir OMEGA AI",
      logout: "Se déconnecter",
      product: "OMEGA AI, un produit de Fame Software.",
      singleAccount: "Un seul compte pour les 7 applications : ce compte ouvrira aussi Relay, MarketPulse, Business Ultimum, Bunkers OS, WB1 et XchanGe.",
      pinRequiredTitle: "Vérification des PIN requise",
      pinRequired: "Compte créateur : vérifiez vos deux PIN ci-dessous (ou votre empreinte) pour ouvrir OMEGA AI."
    },
    en: {
      title: "Login required",
      notLoggedIn: "You are not signed in. Sign in or create an account below.",
      sessionInvalid: "Your session is no longer valid on the server. Please sign in again.",
      serverDown: "Verification impossible: the server is not answering. Access blocked — try again in a moment; no access is granted without verification.",
      closeBlocked: "Sign-in required: OMEGA AI is for registered, active accounts only.",
      close: "Close", retry: "Check my sign-in again",
      reconnectTitle: "Session expired — Reconnect",
      sessionExpired: "Your session expired after 1 hour without activity (or is no longer valid on the server). Click “Reconnect”.",
      autoLoggedOut: "You were signed out after 1 hour without use. Reconnect to resume.",
      alreadyConnectedTitle: "Account already signed in",
      alreadyConnected: "This account is already signed in on this application.",
      reconnect: "Reconnect",
      staySignedIn: "Stay signed in",
      createAccount: "Create an account",
      hideSignup: "Hide sign-up",
      forgotPasswordLink: "Forgot password",
      forgotPinLink: "Forgot PIN",
      reconnectLink: "Reconnect",
      forgotPassword: "Forgot your password? Only the administrator (Steve) can reset it — contact him through your usual channel.",
      forgotPin: "Forgot your PINs? Only the administrator (Steve) can reset them — contact him through your usual channel, then set new PINs after signing in.",
      showPassword: "Show password",
      hidePassword: "Hide password",
      slogan: "Your AI assistant at the centre of the ecosystem",
      keyHook: "OMEGA AI is the 🔑",
      assistantHelp: "Need help? OMEGA AI",
      helpTitle: "OMEGA AI help",
      helpClose: "Close help",
      helpLoginTitle: "Sign in",
      helpLoginSteps: ["Enter your email address.", "Enter your password (use the eye to show it).", "Check “Stay signed in”: your activity extends your session, otherwise it ends 1 hour after sign-in.", "Click the sign-in button."],
      helpCreateTitle: "Create an account",
      helpCreateSteps: ["Click “Create an account”.", "Enter your email address, a password (at least 8 characters) and confirm it.", "Click the create-account button.", "Sign in with that email address and password, then set your two PINs (one account for all 7 applications)."],
      helpForgotPasswordTitle: "Forgot password",
      helpForgotPasswordSteps: ["Only the administrator (Steve) can reset a password.", "Contact him through your usual channel."],
      helpForgotPinTitle: "Forgot PIN",
      helpForgotPinSteps: ["Only the administrator (Steve) can reset your PINs.", "Contact him through your usual channel, then set new PINs after signing in."],
      helpPinTitle: "Double PIN",
      helpPinSteps: ["Set your PIN 1 then your PIN 2: 4 digits each, different from each other.", "Enter each PIN twice to confirm.", "For sensitive actions, verify your two PINs (PIN 1 then PIN 2).", "After 5 failures, the account is locked for 5 minutes."],
      helpOpenApp: "Open OMEGA AI",
      logout: "Sign out",
      product: "OMEGA AI, a Fame Software product.",
      singleAccount: "One account for all 7 applications: this account also opens Relay, MarketPulse, Business Ultimum, Bunkers OS, WB1 and XchanGe.",
      pinRequiredTitle: "PIN verification required",
      pinRequired: "Creator account: verify your two PINs below (or your fingerprint) to open OMEGA AI."
    }
  };
  function lang() { return (document.documentElement.lang || "fr").slice(0, 2) === "en" ? "en" : "fr"; }
  function t(k) { return STR[lang()][k] || STR.fr[k]; }
  function $(id) { return document.getElementById(id); }
  function pinApi() { return window.FamePin || null; }

  /* Session gardee 1 h : on ne stocke que des horodatages / un marqueur,
     jamais un jeton, un mot de passe ou un PIN. */
  function lsGet(k) { try { return window.localStorage.getItem(k) || ""; } catch (e) { return ""; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) {} }
  function lsDel(k) { try { window.localStorage.removeItem(k); } catch (e) {} }
  function hadSession() { return lsGet(LS_HAD_SESSION) === "1"; }
  function markHadSession() { lsSet(LS_HAD_SESSION, "1"); }
  function clearSessionMarkers() { lsDel(LS_HAD_SESSION); lsDel(LS_LAST_ACTIVITY); }
  function readLastActivity() { var n = parseInt(lsGet(LS_LAST_ACTIVITY), 10); return isNaN(n) ? 0 : n; }
  function touchActivity(force) {
    if (locked) return;
    if (!force && !staySignedIn()) return; // « Rester connecté » décoché : l'activité ne prolonge pas la session (règle d'1 h jamais contournée)
    var now = Date.now();
    if (!force && now - lastActivityWrite < ACTIVITY_THROTTLE_MS) return;
    lastActivityWrite = now;
    lsSet(LS_LAST_ACTIVITY, String(now));
  }
  function sessionKeptExpired() {
    if (window.FameTrustedDevice && FameTrustedDevice.isOwnerTrusted()) return false; // appareil de confiance de Steve : pas de déconnexion après 1 h
    var last = readLastActivity();
    return last > 0 && (Date.now() - last) > SESSION_KEEP_MS;
  }

  function injectStyle() {
    if ($("omega-access-gate-style")) return;
    var s = document.createElement("style");
    s.id = "omega-access-gate-style";
    s.textContent =
      /* Cadre : fond noir, bordure blanche lumineuse en biseau (clip-path), 340 px max. — contour Steve 2026-12-09 (ref. Bunkers OS Zeta), blanc logo OMEGA AI #FFFFFF. */
      "#fame-pin-modal-overlay{z-index:9996!important}" +
      "#fame-login-modal-overlay{position:fixed;inset:0;background:rgba(0,0,0,1);z-index:9995;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;padding:24px 16px;box-sizing:border-box;overflow-y:auto}" +
      "#fame-login-modal-overlay[hidden]{display:none!important}" +
      /* Assistant OMEGA AI v1.11 : bouton statique SOUS la boîte (jamais dans
         la boîte, jamais flottant) + panneau d'aide intégré refermable. */
      "#fame-login-modal-overlay .omega-gate-assistant{width:100%;max-width:340px;box-sizing:border-box;margin-top:12px}" +
      "#fame-login-modal-overlay .omega-gate-assistant-btn{display:block;width:100%;min-height:42px;background:transparent!important;color:#fff!important;border:1px solid #fff!important;border-radius:0!important;font-family:Georgia,'Times New Roman',Times,serif;font-size:.95rem;font-weight:700;cursor:pointer}" +
      "#fame-login-modal-overlay .omega-gate-assistant-btn:hover{background:rgba(255,255,255,.08)!important}" +
      "#fame-login-modal-overlay .omega-gate-help{margin-top:10px;background:#050505;color:#fff;border:1px solid #3d3d3d;padding:14px 16px;box-sizing:border-box;text-align:left;font-family:Georgia,'Times New Roman',Times,serif}" +
      "#fame-login-modal-overlay .omega-gate-help[hidden]{display:none!important}" +
      "#fame-login-modal-overlay .omega-gate-help-title{text-align:center;font-weight:700;font-size:1rem;letter-spacing:.08em;margin:0 0 6px}" +
      "#fame-login-modal-overlay .omega-gate-help-topic{margin:10px 0 0}" +
      "#fame-login-modal-overlay .omega-gate-help-topic h4{margin:0 0 4px;color:#fff;font-size:.9rem}" +
      "#fame-login-modal-overlay .omega-gate-help-topic ol{margin:0;padding-left:18px;color:#d8d8d8;font-size:.85rem;line-height:1.5}" +
      "#fame-login-modal-overlay .omega-gate-help-link{display:inline-block;margin-top:12px;color:#fff!important;font-size:.9rem}" +
      "#fame-login-modal-overlay .omega-gate-help-close{display:block;width:100%;min-height:36px;margin-top:12px;background:transparent!important;color:#d8d8d8!important;border:1px solid #3d3d3d!important;border-radius:0!important;font-family:Georgia,'Times New Roman',Times,serif;font-size:.85rem;cursor:pointer}" +
      "#fame-login-modal-overlay .fame-login-frame{width:100%;max-width:340px;background:#FFFFFF;clip-path:polygon(14px 0,100% 0,100% calc(100% - 14px),calc(100% - 14px) 100%,0 100%,0 14px);padding:1px;box-sizing:border-box;filter:drop-shadow(0 0 12px rgba(255,255,255,0.35)) drop-shadow(0 0 3px rgba(255,255,255,0.45))}" +
      "#fame-login-modal-overlay .fame-login-modal{background:#050505;color:#fff;border:0;border-radius:0;width:100%;max-width:none;padding:16px 18px;box-sizing:border-box;font-family:Georgia,'Times New Roman',Times,serif;clip-path:polygon(13px 0,100% 0,100% calc(100% - 13px),calc(100% - 13px) 100%,0 100%,0 13px)}" +
      /* En-tete Zeta : bouclier + Fame Software, OMEGA AI, Connexion requise. */
      /* En-tete v1.10 : bouclier « Fame Software » rouge EN HAUT (Steve 19:32,
         comme la référence Bunkers) + logo OMEGA AI conservé dessous. */
      "#fame-login-modal-overlay .omega-gate-brand{display:flex;align-items:center;justify-content:center;gap:8px;margin:2px 0 0}" +
      "#fame-login-modal-overlay .omega-gate-brand-name{color:#e53238;font-weight:700;font-size:1.05rem;letter-spacing:.02em}" +
      "#fame-login-modal-overlay .omega-gate-logo{display:flex;align-items:center;justify-content:center;margin:2px 0 0}" +
      "#fame-login-modal-overlay .omega-gate-logo img{width:72px;height:72px;display:block}" +
      "#fame-login-modal-overlay .omega-gate-app{text-align:center;color:#fff;font-size:1.3rem;font-weight:700;letter-spacing:.16em;margin:10px 0 0}" +
      "#fame-login-modal-overlay .omega-gate-slogan{text-align:center;color:#e53238;font-weight:700;font-size:.85rem;margin:2px 0 8px}" +
      "#fame-login-modal-overlay .omega-gate-required{text-align:center;color:#e53238;font-size:.95rem;margin:2px 0 10px}" +
      "#fame-login-modal-overlay .fame-login-status{color:#ffb000;font-size:.88rem;margin:0 0 10px;min-height:1.2em;text-align:center}" +
      "#fame-login-modal-overlay .fame-login-status.error{color:#ff8a80}" +
      /* Section PIN dans la modale : pas de titre ni de texte long. */
      "#fame-login-modal-overlay #fame-pin{display:block!important;position:static!important;margin:0!important;max-width:none!important;width:100%!important}" +
      "body.omega-simple-only #fame-login-modal-overlay #omega-gate-pin-slot section#fame-pin{display:block!important;position:static!important;margin:0!important;max-width:none!important;width:100%!important}" +
      "#fame-login-modal-overlay #fame-pin .fame-pin-title{display:none}" +
      "#fame-login-modal-overlay #fame-pin .fame-pin-lede{display:none}" +
      "#fame-login-modal-overlay #fame-pin .fame-pin-product{color:#999;font-size:.82rem;margin:8px 0 0;text-align:center}" +
      "#fame-login-modal-overlay #fame-pin .fame-pin-server-note{font-size:.82rem;color:#ffd700;margin:0 0 10px}" +
      "#fame-login-modal-overlay #fame-pin-login .fame-pin-subtitle,#fame-login-modal-overlay #fame-pin-create-account .fame-pin-subtitle{display:none}" +
      "#fame-login-modal-overlay #fame-pin .fame-pin-label{display:block;color:#c9c9c9;font-size:.85rem;margin:10px 0 4px}" +
      /* Champs sombres avec icones. */
      "#fame-login-modal-overlay #fame-pin .fame-pin-field{position:relative}" +
      "#fame-login-modal-overlay #fame-pin .fame-pin-field>svg{position:absolute;left:10px;top:50%;transform:translateY(-50%);width:16px;height:16px;color:#FFFFFF;pointer-events:none}" +
      "#fame-login-modal-overlay #fame-pin .fame-pin-input{background:#0d0d0d!important;color:#fff!important;border:1px solid #3d3d3d!important;border-radius:0!important;width:100%;min-height:42px;padding:9px 10px!important;box-sizing:border-box;font-size:15px;font-family:Georgia,'Times New Roman',Times,serif}" +
      "#fame-login-modal-overlay #fame-pin .fame-pin-field .fame-pin-input{padding-left:34px!important}" +
      "#fame-login-modal-overlay #fame-pin #fame-pin-password{padding-right:36px!important}" +
      "#fame-login-modal-overlay #fame-pin .fame-pin-input::placeholder{color:#777!important}" +
      "#fame-login-modal-overlay #fame-pin .fame-pin-input:focus{border-color:#e53238!important;outline:none}" +
      /* Champ empreinte sombre (v1.10) : la section #fame-webauthn vit dans
         #omega-login-host (jamais déplacée dans la modale par le gate) et
         n'avait pas de règle gate — elle dépendait du CSS inline d'index.html.
         Double portée : modale + hôte, pour que le champ soit sombre partout. */
      "#fame-login-modal-overlay #fame-webauthn .fame-wa-input,#omega-login-host #fame-webauthn .fame-wa-input{background:#0d0d0d!important;color:#fff!important;border:1px solid #3d3d3d!important;border-radius:0!important;width:100%;min-height:42px;padding:9px 10px!important;box-sizing:border-box;font-size:15px;font-family:Georgia,'Times New Roman',Times,serif}" +
      "#fame-login-modal-overlay #fame-webauthn .fame-wa-input:focus,#omega-login-host #fame-webauthn .fame-wa-input:focus{border-color:#e53238!important;outline:none}" +
      "#fame-login-modal-overlay #fame-pin .fame-pin-eye{position:absolute;right:6px;top:50%;transform:translateY(-50%);background:transparent!important;border:0!important;padding:4px;color:#999;cursor:pointer}" +
      "#fame-login-modal-overlay #fame-pin .fame-pin-eye.on{color:#e53238}" +
      "#fame-login-modal-overlay #fame-pin .fame-pin-eye svg{width:18px;height:18px;display:block}" +
      /* Rester connecte. */
      "#fame-login-modal-overlay #fame-pin .fame-pin-stay{display:flex;align-items:center;gap:8px;margin:12px 0 0;color:#d8d8d8;font-size:.88rem;cursor:pointer}" +
      "#fame-login-modal-overlay #fame-pin .fame-pin-stay input{accent-color:#e53238;width:15px;height:15px;margin:0;cursor:pointer}" +
      /* Boutons : Se connecter blanc, lettrage noir (design OMEGA AI), pleine largeur. */
      "#fame-login-modal-overlay #fame-pin .fame-pin-actions{margin-top:12px}" +
      "#fame-login-modal-overlay #fame-pin .fame-pin-btn{background:#000!important;color:#fff!important;border:1px solid #3d3d3d!important;border-radius:0!important;min-height:42px;padding:10px 14px;font-size:15px;font-family:Georgia,'Times New Roman',Times,serif;cursor:pointer}" +
      "#fame-login-modal-overlay #fame-pin .fame-pin-btn-primary{background:#FFFFFF!important;border-color:#FFFFFF!important;color:#000000!important;font-weight:700;width:100%}" +
      "#fame-login-modal-overlay #fame-pin .fame-pin-btn-small{min-height:34px;padding:6px 10px;font-size:.85rem}" +
      /* Separateur + inscription repliee + note. */
      "#fame-login-modal-overlay .omega-gate-sep{border-top:1px solid #262626;margin:14px 0 0}" +
      "#fame-login-modal-overlay #fame-pin-create-toggle{display:block;width:100%;margin-top:12px;background:transparent!important;color:#e53238!important;border:1px solid #e53238!important;border-radius:0!important;min-height:40px;font-size:.95rem;font-family:Georgia,'Times New Roman',Times,serif;cursor:pointer}" +
      "#fame-login-modal-overlay #fame-pin .fame-pin-note{color:#999;font-size:.82rem;margin:8px 0 0}" +
      /* Liens pied de boite. */
      "#fame-login-modal-overlay .omega-gate-links{display:flex;justify-content:center;gap:6px;flex-wrap:wrap;margin-top:14px}" +
      "#fame-login-modal-overlay .omega-gate-link{background:none!important;border:0!important;color:#999!important;font-size:.8rem;font-family:Georgia,'Times New Roman',Times,serif;cursor:pointer;padding:2px 4px;text-decoration:underline;text-underline-offset:2px}" +
      "#fame-login-modal-overlay .omega-gate-link:hover{color:#e53238!important}" +
      "#fame-login-modal-overlay .omega-gate-logout{display:block;width:100%;min-height:28px;margin:0;background:transparent!important;color:#d8d8d8!important;border:none!important;font-size:.72rem;font-family:Georgia,'Times New Roman',Times,serif;cursor:pointer;text-decoration:underline;text-underline-offset:2px}" +
      "#fame-login-modal-overlay .omega-gate-links span{color:#444;font-size:.8rem;align-self:center}" +
      /* PIN 1 + PIN 2 cote a cote. */
      "#fame-login-modal-overlay #fame-pin .omega-pin-cols{display:flex;gap:12px}" +
      "#fame-login-modal-overlay #fame-pin .omega-pin-col{flex:1;min-width:0}" +
      "#fame-login-modal-overlay #fame-pin .fame-pin-group-label{color:#c9c9c9;font-size:.82rem;margin:8px 0 4px}" +
      "#fame-login-modal-overlay #fame-pin .fame-pin-group{display:flex;gap:4px}" +
      "#fame-login-modal-overlay .fame-pin-box{background:#0d0d0d!important;color:#fff!important;border:1px solid #3d3d3d!important;border-radius:0!important;width:30px!important;height:36px!important;padding:0!important;text-align:center;font-size:15px}" +
      "#fame-login-modal-overlay .fame-pin-box:focus{border-color:#e53238!important;outline:none}" +
      "#fame-login-modal-overlay #fame-pin .fame-pin-keypad{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:10px}" +
      "#fame-login-modal-overlay #fame-pin .fame-pin-key{background:#111!important;color:#fff!important;border:1px solid #3d3d3d!important;border-radius:0!important;min-height:36px;font-size:15px;cursor:pointer}" +
      "#fame-login-modal-overlay #fame-pin .fame-pin-status{color:#d8d8d8;font-size:.85rem;margin:10px 0 0;min-height:1.1em}" +
      "#fame-login-modal-overlay #fame-pin .fame-pin-status.error{color:#ff8a80}" +
      /* Chrome modale (Reverifier / Fermer) + ligne de securite. */
      "#fame-login-modal-overlay .omega-gate-chrome{display:flex;gap:8px;margin-top:14px}" +
      "#fame-login-modal-overlay .fame-login-bigbtn{flex:1;background:transparent!important;color:#d8d8d8!important;border:1px solid #3d3d3d!important;border-radius:0!important;min-height:38px;font-size:.85rem;font-family:Georgia,'Times New Roman',Times,serif;cursor:pointer}" +
      "#fame-login-modal-overlay .fame-login-bigbtn-primary{color:#fff!important;border-color:#e53238!important}" +
      "#fame-login-modal-overlay .omega-gate-secure{text-align:center;color:#777;font-size:.68rem;margin:14px 0 0;line-height:1.5}" +
      "body.omega-locked #sec-chat-simple,body.omega-locked .omega-create{pointer-events:none;opacity:.55}" +
      "body.omega-locked #fame-login-modal-overlay{pointer-events:auto;opacity:1}";
    document.head.appendChild(s);
  }

  function buildOverlay() {
    if (overlay) return overlay;
    injectStyle();
    overlay = document.createElement("div");
    overlay.id = "fame-login-modal-overlay";
    overlay.hidden = true;
    overlay.innerHTML =
      '<div class="fame-login-frame"><div class="fame-login-modal" role="dialog" aria-modal="true" aria-labelledby="omega-gate-title">' +
      '<div class="omega-gate-brand"><svg width="30" height="36" viewBox="0 0 34 40" aria-hidden="true" focusable="false"><path d="M17 1 32 7v11c0 10-6.5 17.5-15 21C8.5 35.5 2 28 2 18V7L17 1z" fill="none" stroke="#e53238" stroke-width="2"/><path d="M17 5.5 28 9.5V18c0 7.5-4.5 13-11 16.5C10.5 31 6 25.5 6 18V9.5L17 5.5z" fill="#e53238" opacity=".16"/><text x="17" y="26" text-anchor="middle" font-size="15" font-weight="700" fill="#e53238" font-family="Georgia,serif">F</text></svg><span class="omega-gate-brand-name">Fame Software</span></div>' +
      '<div class="omega-gate-logo"><img src="assets/omega-ai.png" alt="OMEGA AI" width="72" height="72" onerror="this.remove()"></div>' +
      '<div class="omega-gate-app">OMEGA AI</div>' +
      '<div class="omega-gate-slogan" id="omega-gate-slogan"></div>' +
      '<div class="omega-gate-required" id="omega-gate-title"></div>' +
      '<p class="fame-login-status" id="omega-gate-status" role="status" aria-live="polite"></p>' +
      '<div id="omega-gate-pin-slot"></div>' +
      '<div class="omega-gate-chrome">' +
      '<button type="button" class="fame-login-bigbtn fame-login-bigbtn-primary" id="omega-gate-retry"></button>' +
      '<button type="button" class="fame-login-bigbtn" id="omega-gate-close"></button>' +
      "</div>" +
      '<button type="button" class="omega-gate-logout" id="omega-gate-logout"></button>' +
      '<p class="omega-gate-secure">Encrypted Session &bull; Quantum TLS 1.4 &bull; Do not share your access credentials</p>' +
      "</div></div>" +
      '<div class="omega-gate-assistant"><button type="button" class="omega-gate-assistant-btn" id="omega-gate-assistant-btn" aria-expanded="false" aria-controls="omega-gate-help"></button><div class="omega-gate-help" id="omega-gate-help" hidden><div class="omega-gate-help-title" id="omega-gate-help-title"></div><div id="omega-gate-help-body"></div><a class="omega-gate-help-link" id="omega-gate-help-link" href="https://thefamecorporation.github.io/omega-ai"></a><button type="button" class="omega-gate-help-close" id="omega-gate-help-close"></button></div></div>';
document.body.appendChild(overlay);
    overlay.querySelector("#omega-gate-retry").addEventListener("click", function () { verify(true); });
    overlay.querySelector("#omega-gate-close").addEventListener("click", function () {
      if (locked) { setStatus(t("closeBlocked"), true); setTimeout(function () { if (locked) openLogin(); }, 600); }
      else hideOverlay();
    });
    overlay.querySelector("#omega-gate-logout").addEventListener("click", function () { var pin = pinApi(); if (pin && pin.logout) { try { pin.logout(); } catch (e) {} } });
    overlay.querySelector("#omega-gate-assistant-btn").addEventListener("click", function () { toggleHelp(); });
    overlay.querySelector("#omega-gate-help-close").addEventListener("click", function () { setHelpOpen(false); var b = $("omega-gate-assistant-btn"); if (b) b.focus(); });
    overlay.addEventListener("click", function (ev) { if (ev.target === overlay && locked) setStatus(t("closeBlocked"), true); });
    return overlay;
  }

  function setStatus(msg, isError) {
    var el = $("omega-gate-status");
    if (el) { el.textContent = msg || ""; el.className = "fame-login-status" + (isError ? " error" : ""); }
  }
  /* ---- Assistant OMEGA AI v1.11 : panneau d'aide intégré sous la boîte ---- */
  var HELP_TOPICS = ["Login", "Create", "ForgotPassword", "ForgotPin", "Pin"];
  function renderHelpTopics() {
    var title = $("omega-gate-help-title"); if (title) title.textContent = t("helpTitle");
    var link = $("omega-gate-help-link"); if (link) link.textContent = t("helpOpenApp");
    var close = $("omega-gate-help-close"); if (close) close.textContent = t("helpClose");
    var body = $("omega-gate-help-body"); if (!body) return;
    /* Chaînes STR statiques (rédigées ici, aucune donnée utilisateur) : innerHTML sûr. */
    var html = "";
    HELP_TOPICS.forEach(function (k) {
      var steps = t("help" + k + "Steps") || [];
      html += '<div class="omega-gate-help-topic"><h4>' + t("help" + k + "Title") + "</h4><ol>";
      steps.forEach(function (s) { html += "<li>" + s + "</li>"; });
      html += "</ol></div>";
    });
    body.innerHTML = html;
  }
  function setHelpOpen(open) {
    var panel = $("omega-gate-help");
    var btn = $("omega-gate-assistant-btn");
    if (panel) panel.hidden = !open;
    if (btn) btn.setAttribute("aria-expanded", open ? "true" : "false");
  }
  function toggleHelp() {
    var panel = $("omega-gate-help");
    setHelpOpen(!panel || panel.hidden);
  }

  function applyLabels(mode) {
    var o = buildOverlay();
    reconnectMode = (mode === "reconnect");
    if (reconnectMode) {
      o.querySelector("#omega-gate-title").textContent = t("reconnectTitle");
      o.querySelector("#omega-gate-retry").textContent = t("reconnect");
    } else if (mode === "already-connected") {
      o.querySelector("#omega-gate-title").textContent = t("alreadyConnectedTitle");
      o.querySelector("#omega-gate-retry").textContent = t("retry");
    } else if (mode === "creator-pin") {
      o.querySelector("#omega-gate-title").textContent = t("pinRequiredTitle");
      o.querySelector("#omega-gate-retry").textContent = t("retry");
    } else {
      o.querySelector("#omega-gate-title").textContent = t("title");
      o.querySelector("#omega-gate-retry").textContent = t("retry");
    }
    o.querySelector("#omega-gate-close").textContent = t("close");
    var sg = $("omega-gate-slogan"); if (sg) sg.textContent = reconnectMode ? t("keyHook") : t("slogan"); /* v1.10 — état « Session expirée » : l'accroche « OMEGA AI is the 🔑 » remplace le slogan (message d'expiration + « Se reconnecter » déjà là). */
    var lo = $("omega-gate-logout"); if (lo) lo.textContent = t("logout");
    var ab = $("omega-gate-assistant-btn"); if (ab) ab.textContent = t("assistantHelp");
    renderHelpTopics(); /* v1.11 — bouton + panneau d'aide sous la boîte. */
  }

  /* ---- boite compacte v1.6 : libelles, oeil, repli inscription, liens ---- */
  var stayBox = null, boxWired = false;
  function staySignedIn() {
    if (!stayBox) stayBox = $("fame-pin-stay-signed-in");
    if (!stayBox) return true; // defaut : comportement existant
    return !!stayBox.checked;
  }
  function applyBoxLabels() {
    var stay = $("fame-pin-stay-label"); if (stay) stay.textContent = t("staySignedIn");
    var tog = $("fame-pin-create-toggle");
    if (tog) {
      var open = tog.getAttribute("aria-expanded") === "true";
      tog.textContent = (open ? t("hideSignup") : t("createAccount")) + " " + (open ? "\u25B4" : "\u25BE");
    }
    var fp = $("omega-gate-forgot-password"); if (fp) fp.textContent = t("forgotPasswordLink");
    var fpin = $("omega-gate-forgot-pin"); if (fpin) fpin.textContent = t("forgotPinLink");
    var rc = $("omega-gate-reconnect"); if (rc) rc.textContent = t("reconnectLink");
    var eye = $("fame-pin-password-eye"); if (eye) eye.setAttribute("aria-label", t("showPassword"));
    var prod = $("fame-pin-product"); if (prod) prod.textContent = t("product");
    var sa = $("fame-pin-single-account"); if (sa) sa.textContent = t("singleAccount");
  }
  function wireBoxControls() {
    if (boxWired) return; boxWired = true;
    /* « Rester connecté » : préférence conservée ; ne contourne JAMAIS la
       règle d'1 h — décochée, l'activité ne prolonge plus la session
       (déconnexion 1 h après la connexion même si actif). */
    stayBox = $("fame-pin-stay-signed-in");
    if (stayBox) {
      var saved = null; try { saved = window.localStorage.getItem("omega-stay-signed-in"); } catch (e) {}
      if (saved === "0") stayBox.checked = false;
      if (saved === "1") stayBox.checked = true;
      stayBox.addEventListener("change", function () { try { window.localStorage.setItem("omega-stay-signed-in", stayBox.checked ? "1" : "0"); } catch (e) {} });
    }
    var eye = $("fame-pin-password-eye");
    if (eye) eye.addEventListener("click", function () {
      var pw = $("fame-pin-password"); if (!pw) return;
      var show = pw.type === "password";
      pw.type = show ? "text" : "password";
      eye.classList.toggle("on", show);
      eye.setAttribute("aria-pressed", show ? "true" : "false");
      eye.setAttribute("aria-label", show ? t("hidePassword") : t("showPassword"));
      pw.focus();
    });
    var tog = $("fame-pin-create-toggle"), panel = $("fame-pin-create-account");
    if (tog && panel) tog.addEventListener("click", function () {
      var open = panel.hidden;
      panel.hidden = !open;
      tog.setAttribute("aria-expanded", open ? "true" : "false");
      applyBoxLabels();
      if (open) { var em = $("fame-pin-email-new"); if (em) em.focus(); }
    });
    var fp = $("omega-gate-forgot-password");
    if (fp) fp.addEventListener("click", function () { setStatus(t("forgotPassword"), true); });
    var fpin = $("omega-gate-forgot-pin");
    if (fpin) fpin.addEventListener("click", function () { setStatus(t("forgotPin"), true); });
    var rc = $("omega-gate-reconnect");
    if (rc) rc.addEventListener("click", function () { verify(true); });
  }

  /* Courriel pré-rempli (modèle XchanGe, Steve 2026-12-09) : quand le courriel
     du compte est connu (FamePin.getEmail(), session en cours), le champ
     Courriel est pré-rempli à l'ouverture de la boîte. Jamais écrasé s'il
     contient déjà une saisie ; aucun nouvel enregistrement persistant. */
  function prefillEmail() {
    var input = $("fame-pin-email");
    if (!input || input.value) return;
    var pin = pinApi();
    var email = (pin && pin.getEmail && pin.getEmail()) || "";
    if (email) input.value = email;
  }

  function mountPinSection() {
    pinSection = $("fame-pin");
    if (!pinSection) return;
    if (!pinPlaceholder) {
      pinPlaceholder = document.createComment("omega-gate: fame-pin placeholder");
      pinSection.parentNode.insertBefore(pinPlaceholder, pinSection);
    }
    var slot = $("omega-gate-pin-slot");
    if (slot && pinSection.parentNode !== slot) slot.appendChild(pinSection);
    /* v1.3 — le formulaire DOIT être visible dans la modale : style en ligne
       !important (bat toutes les règles auteur, y compris omega.css:497).
       Retiré au démontage pour que la section reste masquée en page. */
    if (pinSection.style) {
      pinSection.style.setProperty("display", "block", "important");
      pinSection.style.setProperty("position", "static", "important");
    }
    prefillEmail();
  }
  function unmountPinSection() {
    if (pinSection && pinSection.style) { pinSection.style.removeProperty("display"); pinSection.style.removeProperty("position"); }
    if (pinSection && pinPlaceholder && pinPlaceholder.parentNode) pinPlaceholder.parentNode.insertBefore(pinSection, pinPlaceholder);
  }

  /* ---- Accueil sans connexion : accueil neutre + injection au clic ---- */
  function landingEls() { return { section: $("omega-landing"), btn: $("omega-landing-login-btn"), status: $("omega-landing-status") }; }
  function showLanding(mode, statusKey) {
    /* Accueil neutre a la place de la boite : application verrouillee,
       chat masque (CSS body.omega-landing-visible), aucun champ
       d'identifiant affiche. Le bouton porte le libelle du mode. */
    locked = true;
    reconnectMode = (mode === "reconnect");
    releaseLock(); // onglet verrouille : il libere la session unique pour un autre onglet
    document.body.classList.add("omega-locked");
    document.body.classList.add("omega-landing-visible");
    document.body.classList.remove("omega-app-open");
    setControlsDisabled(true);
    hideOverlay();
    var els = landingEls();
    if (els.btn) {
      els.btn.setAttribute("data-omega-landing-mode", mode === "reconnect" ? "reconnect" : "connect");
      var l = lang();
      var v = els.btn.getAttribute("data-" + l + (mode === "reconnect" ? "-reconnect" : ""));
      if (v !== null) els.btn.textContent = v;
    }
    if (els.status) els.status.textContent = statusKey ? t(statusKey) : "";
    if (window.omegaLandingApplyLang) { try { window.omegaLandingApplyLang(lang()); } catch (e) {} }
  }
  function hideLanding() {
    document.body.classList.remove("omega-landing-visible");
    document.body.classList.add("omega-app-open");
    var els = landingEls();
    if (els.status) els.status.textContent = "";
  }
  /* Charge le gabarit de connexion (assets/omega-login-template.js),
     l'injecte dans #omega-login-host, puis (re)initialise fame-pin et
     l'empreinte sur le balisage fraichement injecte. Sans danger si
     appele deux fois : l'injection est faite une seule fois. */
  function ensureLoginBox(cb) {
    if (loginBoxInjected) { if (cb) cb(true); return; }
    loginBoxQueue.push(cb || null);
    if (loginBoxLoading) return;
    loginBoxLoading = true;
    function done(ok) {
      loginBoxLoading = false;
      var q = loginBoxQueue; loginBoxQueue = [];
      q.forEach(function (f) { if (f) { try { f(ok); } catch (e) {} } });
    }
    function afterTemplate() {
      var ok = false;
      try {
        if (window.OmegaLoginTemplate && OmegaLoginTemplate.inject) ok = !!OmegaLoginTemplate.inject();
      } catch (e) { ok = false; }
      if (!ok) { done(false); return; }
      loginBoxInjected = true;
      try { if (window.FamePin && FamePin.init) FamePin.init({ app: APP }); } catch (e) {}
      try { if (window.FameWebAuthn && FameWebAuthn.init) FameWebAuthn.init({ app: APP, manageCredentials: false }); } catch (e) {}
      boxWired = false; /* le cablage de start() n'a rien trouve (pas de formulaire servi) : on recable maintenant */
      wireBoxControls();
      applyBoxLabels();
      done(true);
    }
    if (window.OmegaLoginTemplate && OmegaLoginTemplate.inject) { afterTemplate(); return; }
    var sc = document.createElement("script");
    sc.src = LOGIN_TEMPLATE_SRC;
    sc.onload = afterTemplate;
    sc.onerror = function () { done(false); };
    document.head.appendChild(sc);
  }
  /* Clic « Se connecter » (ou « Se reconnecter ») : injecte la boite puis l'ouvre. */
  function requestLogin() {
    ensureLoginBox(function (ok) {
      if (!ok) { showLanding(hadSession() ? "reconnect" : "connect", "serverDown"); return; }
      openLogin();
    });
  }
  function openLogin() {
    ensureLoginBox(function (ok) {
      if (!ok) return;
      buildOverlay(); applyLabels(creatorPinPending ? "creator-pin" : undefined); applyBoxLabels(); mountPinSection();
      overlay.hidden = false;
      if (creatorPinPending) setStatus(t("pinRequired"), true);
      var email = $("fame-pin-email") || $("fame-pin-email-new"); // v1.5 : connexion en haut -> focus sur le champ de connexion
      if (email) setTimeout(function () { try { email.focus(); } catch (e) {} }, 100);
    });
  }
  function hideOverlay() { if (overlay) overlay.hidden = true; }

  function setControlsDisabled(disabled) {
    ["sec-chat-simple"].forEach(function (id) {
      var root = $(id); if (!root) return;
      root.querySelectorAll("input,textarea,select,button").forEach(function (el) {
        if (overlay && overlay.contains(el)) return;
        if (disabled) { if (!el.disabled) { el.dataset.omegaGateDisabled = "1"; el.disabled = true; } }
        else if (el.dataset.omegaGateDisabled === "1") { delete el.dataset.omegaGateDisabled; el.disabled = false; }
      });
    });
  }

  function lock(reason) {
    creatorPinPending = false;
    /* Vie privée v1.0.0 (Steve, 2026-12-08) : au verrouillage, on révoque
       les copies locales de données personnelles d'autrui et on oublie
       l'utilisateur courant (journal d'audit conservé). */
    if (window.FamePrivacy && FamePrivacy.onLock) { try { FamePrivacy.onLock(); } catch (e) {} }
    /* v1.10 (Steve 2026-12-09 22:07, « ma boîte de connexion ne s'affiche pas ») :
       la connexion est OBLIGATOIRE : la boîte doit être visible dès l'arrivée,
       pas seulement après un clic sur « Se connecter ». On ouvre donc la boîte
       automatiquement (même chemin que le clic : requestLogin). Les champs
       restent injectés par JS (aucun champ d'identifiant dans le HTML servi). */
    if (!loginBoxInjected) {
      var landingStatus = null;
      if (reason === "session-expired") landingStatus = "sessionExpired";
      else if (reason === "auto-logout") landingStatus = "autoLoggedOut";
      else if (reason === "already-connected") landingStatus = "alreadyConnected";
      else if (reason === "session-invalid") landingStatus = "sessionInvalid";
      else if (reason === "server-down") landingStatus = "serverDown";
      showLanding((reason === "session-expired" || reason === "auto-logout" || reason === "already-connected") ? "reconnect" : "connect", landingStatus);
      requestLogin(); // v1.10 : ouverture automatique de la boîte à l'arrivée
      return;
    }
    locked = true;
    releaseLock(); // onglet verrouille : il libere la session unique pour un autre onglet
    document.body.classList.add("omega-locked");
    setControlsDisabled(true);
    buildOverlay();
    if (reason === "session-expired" || reason === "auto-logout") {
      applyLabels("reconnect"); mountPinSection();
      setStatus(t(reason === "auto-logout" ? "autoLoggedOut" : "sessionExpired"), true);
    } else if (reason === "already-connected") {
      applyLabels("already-connected"); mountPinSection();
      setStatus(t("alreadyConnected"), true);
    } else {
      applyLabels(); mountPinSection();
      setStatus(t(reason === "session-invalid" ? "sessionInvalid" : reason === "server-down" ? "serverDown" : "notLoggedIn"), true);
    }
    overlay.hidden = false;
  }
  function unlock() {
    locked = false;
    creatorPinPending = false;
    document.body.classList.remove("omega-locked");
    hideLanding();
    setControlsDisabled(false);
    hideOverlay();
    unmountPinSection();
    markHadSession();
    touchActivity(true);
  }

  /* Deconnexion AUTOMATIQUE apres 1 h sans utilisation : vraie deconnexion
     (jetons effaces, evenement fame-pin:logout), puis boite de reconnexion
     manuelle. Le marqueur omega-had-session est CONSERVE pour que la
     prochaine ouverture affiche la boite « Se reconnecter ». */
  function autoLogoutIdle() {
    idleAutoLogout = true;
    var pin = pinApi();
    if (pin && pin.logout) { try { pin.logout(); } catch (e) {} }
    lock("auto-logout");
  }

  /* 2e connexion REFUSEE : le compte est deja connecte ailleurs (autre
     onglet de ce navigateur — garde-fou client — ou autre appareil des
     que le serveur appliquera la regle). On deconnecte localement CET
     onglet (la 2e tentative) et on bloque avec le message clair. La 1re
     session n'est jamais deconnectee. */
  function refuseSecondLogin(email) {
    conflictEmail = email || "";
    var pin = pinApi();
    if (pin && pin.logout) { try { pin.logout(); } catch (e) {} }
    lock("already-connected");
  }

  /* ---- Double PIN obligatoire pour le compte créateur (Steve 22:26, v1.12) ----
     La gate n'ouvre l'appli pour le compte créateur que si le double PIN
     est vérifié (FamePin.isElevated() : jeton step-up 15 min, POST
     /api/pin/verify) ou si une empreinte vient d'être vérifiée sur CETTE
     page (événement fame-webauthn:login — OMEGA AI seulement, seule
     appli qui charge fame-webauthn.js ; un jeton d'empreinte ancien ne
     suffit pas). Statut créateur : GET /api/account/me/card derrière la
     session (badge 'diamant'), comme omega-creator.js — JAMAIS en dur,
     jamais via /api/account/creator. La restauration par appareil de
     confiance ou session mémorisée passe par le même verify() : si
     me/card dit créateur et qu'aucun 2e facteur n'est présent, la boîte
     reste ouverte sur le panneau de vérification des PIN (fame-pin,
     déjà dans la boîte) ; l'événement fame-pin:verified relance verify().
     Comptes non créateurs : inchangés. fame-pin.js NON modifié. */
  var creatorDirectSeen = false;
  try { creatorDirectSeen = sessionStorage.getItem('fame-creator-direct-reloaded') === '1' && localStorage.getItem('fame-creator-device-key') === '1'; } catch (e) {}
  document.addEventListener('fame-creator-direct', function () { creatorDirectSeen = true; setTimeout(function () { verify(true); }, 300); });
  function creatorSecondFactorOk() {
    var pin = pinApi();
    if (pin && pin.isElevated && pin.isElevated()) return true;
    if (webauthnLoginSeen) return true;
    /* 17e element (Steve 2026-12-13) : session emise par le serveur apres
       signature de la cle d'appareil A07 = 2e facteur, aucun PIN redemande.
       Le serveur reste seul juge : session + carte diamant verifies avant. */
    if (creatorDirectSeen) return true;
    return false;
  }
  function fetchCreatorCard() {
    var pin = pinApi();
    var headers = (pin && pin.authHeaders && pin.authHeaders()) || {};
    return fetch(SERVER + "/api/account/me/card", { headers: headers })
      .then(function (r) { return r.json().catch(function () { return null; }).then(function (d) { return { ok: r.ok, status: r.status, data: d }; }); });
  }
  function requireCreatorPin() {
    creatorPinPending = true;
    ensureLoginBox(function (ok) {
      if (!ok) { lock("server-down"); return; }
      locked = true;
      releaseLock(); // onglet verrouillé : il libère la session unique pour un autre onglet
      document.body.classList.add("omega-locked");
      setControlsDisabled(true);
      buildOverlay();
      applyLabels("creator-pin");
      mountPinSection();
      setStatus(t("pinRequired"), true);
      overlay.hidden = false;
    });
  }

  function verify(openIfLocked) {
    var pin = pinApi();
    if (!pin || !pin.isLoggedIn) return Promise.resolve("pending");
    if (!pin.isLoggedIn()) {
      var directEnrolled = false;
      try { directEnrolled = localStorage.getItem('fame-creator-device-key') === '1'; } catch (e) {}
      if (directEnrolled && !window.__omegaDirectWaited) {
        window.__omegaDirectWaited = true;
        return new Promise(function (res) { setTimeout(function () { res(verify(openIfLocked)); }, 8000); });
      }
      lock("not-logged-in"); return Promise.resolve("need-login");
    }
    var email = (pin.getEmail && pin.getEmail()) || "";
    var headers = (pin.authHeaders && pin.authHeaders()) || {};
    /* Cache client v1.0.0 (fame-cache.js, 8 déc. 2026) : le statut PIN est
       mis en cache 10 min et les appels simultanés sont dédupliqués — le
       gate et FamePin partagent la même vérification au lieu d'en faire
       deux. Les vérifications manuelles (openIfLocked) forcent une
       lecture fraîche ; les vérifications périodiques utilisent le cache.
       Sans fame-cache.js, repli sur l'appel direct (comportement d'avant). */
    var pinStatusPromise = (window.FameCache && FameCache.getPinStatus)
      ? FameCache.getPinStatus(email, headers, openIfLocked)
      : fetch(SERVER + "/api/pin/status?email=" + encodeURIComponent(email), { headers: headers })
          .then(function (r) { return r.json().catch(function () { return null; }).then(function (d) { return { ok: r.ok, status: r.status, data: d }; }); });
    return pinStatusPromise
      .then(function (res) {
        verifiedOnce = true;
        if (res.ok && res.data && typeof res.data.role === "string") {
          if (otherTabHoldsLock(email)) { refuseSecondLogin(email); return "already-connected"; }
          var td = trusted(); if (td) td.noteVerified(email, res.data.role);
          claimLock(email); // session unique : cet onglet devient titulaire
          /* Vie privée v1.0.0 (Steve, 2026-12-08) : le compte vérifié devient
             l'utilisateur courant du verrouillage vie privée. Le rôle
             « owner » / créateur ne donne AUCUN droit sur les données
             personnelles d'autrui : isOwn() compare l'adresse, jamais le rôle. */
          if (window.FamePrivacy && FamePrivacy.setCurrentUser) { try { FamePrivacy.setCurrentUser(email, res.data.role); } catch (e) {} }
          /* Double PIN créateur (Steve 22:26, v1.12) : à l'OUVERTURE
             seulement (locked === true). Une session déjà ouverte n'est
             pas reverrouillée quand le jeton step-up de 15 min expire :
             le PIN reste exigé pour les actions sensibles, comme avant. */
          if (locked) {
            return fetchCreatorCard().then(function (card) {
              if (card.status === 401 || card.status === 404) {
                if (td) { td.clearMirror(); td.noteLocked(); }
                if (pin && pin.isLoggedIn && pin.isLoggedIn() && pin.logout) { try { pin.logout(); } catch (e) {} }
                lock(hadSession() ? "session-expired" : "session-invalid"); return "session-invalid";
              }
              if (!card.ok || !card.data) { lock("server-down"); return "server-down"; }
              if (card.data.badge === "diamant" && !creatorSecondFactorOk()) {
                requireCreatorPin(); return "creator-pin";
              }
              unlock(); return "open";
            }).catch(function () { lock("server-down"); return "server-down"; });
          }
          unlock(); return "open";
        }
        if (res.status === 401 || res.status === 404) {
          var td = trusted(); if (td) { td.clearMirror(); td.noteLocked(); }
          /* Correctif B (debug acces createur, 2026-12-07) — session rejetee
             par le serveur : on efface le jeton local avant de verrouiller,
             sinon la modale n'affiche plus le formulaire de connexion
             (fame-pin.js cache le panneau compte tant qu'un jeton est
             present). Le miroir de l'appareil de confiance est deja efface
             ci-dessus : pas de restauration du jeton. */
          if (pin && pin.isLoggedIn && pin.isLoggedIn() && pin.logout) { try { pin.logout(); } catch (e) {} }
          lock(hadSession() ? "session-expired" : "session-invalid"); return "session-invalid";
        }
        lock("server-down"); return "server-down";
      })
      .catch(function () { verifiedOnce = true; lock("server-down"); return "server-down"; });
  }

  /* Ouverture : reprise sans boite si la session est encore valable et
     qu'il y a eu une utilisation il y a moins d'1 h ; boite de
     reconnexion MANUELLE sinon (session connue mais plus active / delai
     d'1 h depasse — avec vraie deconnexion) ; boite de connexion
     automatique pour un visiteur jamais connecte. En mode reconnexion,
     AUCUNE verification automatique n'est tentee : seul le clic sur
     « Se reconnecter » relance la verification. */
  function resumeOrReconnect() {
    var pin = pinApi();
    if (!pin || !pin.isLoggedIn) return;
    if (pin.isLoggedIn()) {
      if (sessionKeptExpired()) { autoLogoutIdle(); return; }
      verify(true);
    } else if (hadSession()) {
      lock("session-expired");
    } else {
      verify(true);
    }
  }

  function onActivity() {
    if (!locked && sessionKeptExpired()) { autoLogoutIdle(); return; }
    touchActivity(false);
    serverCheckOnActivity();
  }

  function start() {
    var td = trusted(); if (td) td.init({ app: APP }); // appareil de confiance : enregistrement + restauration du miroir de session
    buildOverlay(); applyLabels(); applyBoxLabels(); /* wireBoxControls() apres injection seulement (voir ensureLoginBox) */
    var tries = 0;
    var timer = setInterval(function () {
      tries++;
      if (pinApi() && pinApi().isLoggedIn) {
        clearInterval(timer);
        resumeOrReconnect();
      } else if (tries > 40) { clearInterval(timer); lock("server-down"); }
    }, 500);
    document.addEventListener("fame-pin:login", function () { var pw = $("fame-pin-password"); if (pw) pw.type = "password"; var eye = $("fame-pin-password-eye"); if (eye) { eye.classList.remove("on"); eye.setAttribute("aria-pressed", "false"); eye.setAttribute("aria-label", t("showPassword")); } setTimeout(function () { verify(true); }, 300); });
    /* v1.12 — double PIN créateur : PIN vérifiés (ou empreinte) pendant
       l'attente -> on re-vérifie et on ouvre si le 2e facteur est là. */
    document.addEventListener("fame-pin:verified", function () { if (!creatorPinPending) return; setTimeout(function () { verify(true); }, 300); });
    document.addEventListener("fame-webauthn:login", function () { webauthnLoginSeen = true; if (!creatorPinPending) return; setTimeout(function () { verify(true); }, 300); });
    document.addEventListener("fame-pin:logout", function () {
      var td = trusted();
      if (td && td.handleLogoutEvent()) { setTimeout(function () { verify(true); }, 400); return; } // appareil de confiance : la déconnexion est annulée, on revérifie
      if (conflictEmail) { conflictEmail = ""; setTimeout(function () { lock("already-connected"); }, 400); return; }
      if (idleAutoLogout) { idleAutoLogout = false; setTimeout(function () { lock("auto-logout"); }, 400); return; }
      clearSessionMarkers(); setTimeout(function () { showLanding("connect"); }, 400);
    });
    /* Refus serveur d'une 2e connexion (quand le backend l'appliquera) :
       FamePin n'emet pas encore cet evenement — voir SPEC SERVEUR. */
    document.addEventListener("fame-pin:login-failed", function (ev) {
      var code = ev && ev.detail && ev.detail.code;
      if (code === "already_connected") lock("already-connected");
    });
    /* Un autre onglet vient de prendre la session unique de ce compte. */
    window.addEventListener("storage", function (ev) {
      if (ev.key !== LOCK_KEY || locked) return;
      var pin = pinApi();
      var email = (pin && pin.getEmail && pin.getEmail()) || "";
      if (email && otherTabHoldsLock(email)) lock("already-connected");
    });
    window.addEventListener("pagehide", function () { releaseLock(); });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden || !verifiedOnce) return;
      if (locked && reconnectMode) return; // boite manuelle : on attend le clic « Se reconnecter »
      if (!locked && sessionKeptExpired()) { autoLogoutIdle(); return; }
      lastServerVerifyAt = Date.now(); verify(false);
    });
        /* Phase 0.1 (2026-12-08) — sondage PIN allege : le minuteur fixe
       a 60 s est remplace. Onglet visible : la verification serveur
       part sur activite seulement (serverCheckOnActivity, au plus
       1x / 5 min). Onglet masque : 1 verification / 5 min. */
    setInterval(function () {
      if (!document.hidden) return; // onglet visible : l'activite pilote la verification
      periodicServerCheck();
    }, VERIFY_IDLE_MS);

    /* Battement du verrou local seul (localStorage, 0 requete Worker) :
       rythme inchange (60 s) — la session unique ne depend pas du sondage. */
    setInterval(function () {
      if (!verifiedOnce) return;
      if (locked && reconnectMode) return; // boite manuelle : on attend le clic « Se reconnecter »
      if (!locked) heartbeatLock(); // session unique : battement de coeur
    }, 60000);
    document.addEventListener("pointerdown", onActivity);
    document.addEventListener("keydown", onActivity);
    var form = $("omegaSimpleForm");
    if (form) form.addEventListener("submit", function (ev) { if (locked) { ev.preventDefault(); ev.stopPropagation(); openLogin(); } else { touchActivity(true); serverCheckOnActivity(); } }, true);
  }
  window.OmegaGate = {
    requestLogin: requestLogin,
    showLanding: showLanding,
    hideLanding: hideLanding,
    isLocked: function () { return locked; },
    isLoginBoxReady: function () { return loginBoxInjected; }
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
