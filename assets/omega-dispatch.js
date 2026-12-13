"use strict";
/* OMEGA — Répartiteur des 5 assistants virtuels + bascule serveurs.
   Staging seulement — 2026-12-06 (v1.3, registre v1.3).
   Principe (Steve) : OMEGA supervise et valide, chaque assistant
   accomplit LUI-MÊME ses tâches. Les serveurs BASCULENT entre eux pour
   stabiliser l'ensemble complet, et les tâches s'auto-transmettent
   d'un serveur à l'autre selon leur utilisation EN TEMPS RÉEL
   (charge, achalandage, latence).

   Sources (vérifiées, rien d'inventé) :
   - ~/workspace/fame-qa/restructuration/autogestion-supervisee.md
     §8 protocole de compte-rendu, §9 supervision : seuils ok/tendu/
     saturé, marge 15-20 %, point dur 10 % (charge 90 % max).
   - ~/workspace/fame-qa/restructuration/connecteurs.md §7 double
     couche : couche 1 = échange d'informations (registre, charges,
     rapports), couche 2 = tâches opérationnelles (exécution, file,
     bascule). Chaque connecteur peut balancer l'écosystème total.
   - omega-sao.js (patron) : module autonome, fonctions pures testables
     en Node, garde-fous marge / point dur, local seulement.
   - omega-autogestion.json : points de contrôle par appli.

   Règles du répartiteur :
   (a) Routage universel « expert d'abord » (Steve, 2026-12-05 23:17
       et 23:18 EST) : chaque site est éligible à chaque type de
       tâche ; son rôle spécifique (son "expertise") reste sa
       PRIORITÉ — une option va toujours à son site expert en premier.
       Le site expert saturé / hors ligne / inconnu → le répartiteur
       re-route vers le site suivant dans la liste de priorité
       (délégué, puis autres sites en secours), avec la raison honnête
       « hors rôle, secours ». Aucune tâche n'est confiée à un site
       qui ne la connaît ni en expertise ni en secours.
   (b) Spécialiste saturé (charge ≥ maxConcurrent) ou hors ligne →
       secours dans la liste de priorité, sinon file honnête
       « en file ». Une tâche d'ARGENT n'est JAMAIS re-routée ni prise
       hors rôle : refusée avec « Steve requis » (session + double PIN).
   (c) Type inconnu → refusé avec raison.
   (d) OMEGA valide l'achèvement via le rapport de l'assistant
       (validateReport) — il contrôle et valide, il n'exécute pas.
       Un site hors rôle qui accepte une tâche le signale dans son
       rapport (champ fallback: true) ; OMEGA rejette un rapport hors
       rôle sans ce champ.
   (e) Anti-double-maître : idempotencyKey au FORMAT UNIQUE
       "<type>:<yyyymmdd>:<cible>:<seq>" (décision coordinateur 2026-12-06,
       appliqué partout : répartiteur, 5 assistants, 5 portails artistes) —
       seq tiré de l'id de l'enveloppe "task-<app>-<yyyymmdd>-<seq>" ; même
       enveloppe renvoyée = même clé, tâche distincte = clé distincte ;
       l'ancien format sans seq est rejeté comme invalide. 0 retry
       automatique sur les POST, un seul écrivain par donnée, bail D1 3 min,
       garde de créneau 15 min.
   (e2) MESURE DU ROUTAGE (patch 2026-12-06) : le répartiteur expose des
       métriques de routage MESURÉES — décisions de routage, latence de
       décision en ms, bascules serveurs, file — via dispatchRoutingMetrics()
       et OmegaDispatch.status() ; local seulement, aucun appel serveur.
   (f) Garde-fous charge OMEGA : ok / tendu / saturé ; point dur 10 %
       (charge 90 %) = ralentissement obligatoire, redescente au
       palier 15, file — jamais franchi.
   (g) Couche 1 = infos (registre, charges, rapports, états serveurs,
       banques de données), couche 2 = opérations (exécution, file,
       bascule, retransmission).
   (h) Refus durs, inchangés quel que soit le site : argent, mise en
       ligne, secret, écriture GitHub — toujours « Steve requis ».
   (i) Banques de données : chaque site expert fait grandir LUI-MÊME
       sa banque de données locale, dans sa matière, à partir de ses
       tâches terminées et validées + ses mesures vérifiées (résultats
       réels, source + horodatage, jamais inventé, taille plafonnée à
       200, plus ancien effacé). OMEGA lit les banques en couche 1.

   BASCULE SERVEURS (exigence Steve 2026-12-05 23:13 EST) :
   - Serveurs : primaire fame-server v1.3.39 (écriture), secours
     v1.3.12 GET-only (lecture seule, DERNIER recours). Les 4 stand-by
     fame-standby-01 à 04 sont des réservations VIDES (aucun hôte,
     aucun contenu) : EXCLUS de la bascule (registre v1.3, ALPHA B4).
     Limite OMEGA : 210 navigateurs / 14 tranches de 15.
   - routeTask choisit le serveur EN PLUS de l'assistant : le serveur
     le moins chargé / le plus sain en temps réel, selon les seuils
     §9 (ok/tendu/saturé) et la latence (palier 15 si > 3000 ms,
     30 si 1500-3000 ms, par demande si < 1500 ms).
   - Bascule automatique si le serveur courant dépasse les seuils ou
     tombe (switchServer). La tâche retransmise garde le MÊME
     idempotencyKey — jamais de double exécution.
   - Le secours GET-only ne reçoit JAMAIS d'écriture : une tâche
     d'écriture sans serveur d'écriture disponible est mise en file,
     jamais basculée vers le secours.
   - Aucun serveur disponible → file honnête, jamais d'invention.
   - Point dur 10 % (charge 90 %) : ralentissement obligatoire +
     redescente au palier 15, sur le serveur concerné comme sur
     l'écosystème.

   SOUS-ASSISTANTS PORTAILS (Steve : « On active ça maintenant ») :
   - Les 9 portails sont des sous-assistants (registre, section
     "subAssistants") : 4 en ligne (status "live"), 5 artistes en
     staging (dépôts inexistants, 404 live).
   - Une tâche adressée à un portail (to = slug) est routée vers ce
     sous-assistant ; un portail ne reçoit JAMAIS de tâche d'argent ni
     de mise en ligne (refusée « Steve requis ») ; un portail en
     staging accepte les vérifications en staging seulement et répond
     honnêtement « non en ligne » pour toute tâche live.

   LOCAL SEULEMENT : AUCUN appel vers une route serveur inexistante.
   Pas de POST /api/omega/app-report — le canal n'existe pas en
   v1.3.39 (proposition phase 2, §8 autogestion-supervisee). Les
   rapports sont validés EN LOCAL par validateReport ; leur envoi
   serveur attend la création de la route (décision D1 de Steve).
   Aucun secret, aucune poussée en ligne, aucun POST serveur.

   LIVRAISON DES TÂCHES (correctif ronde 5 IA, 2026-12-06 — ALPHA B1) :
   le répartiteur ne se contente plus de décider en local : chaque tâche
   routée est LIVRÉE au site destinataire par dispatchDeliver() /
   OmegaDispatch.deliver() — BroadcastChannel "omega-dispatch" +
   boîte locale partagée (localStorage omega.dispatch.inbox.<site>.v1,
   lue par le module destinataire) + postMessage au parent + repli
   polling (5 s). Le module destinataire s'abonne par
   OmegaDispatch.listenDelivery(siteId, handler) : chaque enveloppe
   n'est remise qu'une fois (déduplication par idempotencyKey, liste
   des remises omega.dispatch.seen.<site>.v1). Le module répond par
   OmegaDispatch.ackDelivery(resultat, enveloppe) : un refus du module
   remet la tâche en file du répartiteur (jamais perdue), un accepté
   est journalisé. PROTOCOLE (émetteur / récepteur) — émetteur :
   routeTask() → dispatch()/deliver() → (BroadcastChannel + boîte
   locale + postMessage) ; récepteur : listenDelivery() → receiveTask()
   du module → ackDelivery(). Le branchement est fait : chaque module
   s'abonne à son chargement navigateur (subscribeDelivery() dans le
   module — listenDelivery() du répartiteur quand il est chargé sur la
   page, récepteur local sinon) et la boîte OMEGA émet dispatch() quand
   elle crée une tâche (correctif branchement-livraison, 2026-12-06).
   Détail complet : registre omega-assistants.json, section "delivery".

   SECOURS BOUT-EN-BOUT (correctif ronde 5 IA — EPSILON B1+B2, DELTA M4,
   ALPHA B2) : quand le répartiteur route en secours, il RÉÉCRIT
   env.to vers le site de secours, pose payload.fallback = true +
   payload.fallbackReason, et RECALCULE l'idempotencyKey avec la
   nouvelle cible (même seq, même date as-written). Signal canonique
   de secours (registre v1.3, section "fallback_signal") : le drapeau
   fallback, écrit par le répartiteur sur l'enveloppe (env.fallback)
   ET sur le payload (payload.fallback) ; les modules acceptent l'un
   ou l'autre. Le registre n'annonce en fallbackFor QUE les types que
   chaque module exécute réellement en secours (vérifiés par exécution,
   harnais d'intégration) ; le reste est refusé honnêtement avec le
   spécialiste nommé, jamais perdu (file du répartiteur).

   RECHERCHE RÉPARTIE (Steve, 2026-12-06 — phase 2) : nouveau type
   web_search — dispatchSplitSearch() découpe chaque recherche en parts
   (une par site, angle selon la spécialité du site, ordre selon la
   charge et la vitesse mesurée), les distribue en parallèle par le
   canal de livraison ; dispatchMergeSearchResults() fusionne les
   résultats (déduplication par URL, classement, sources citées —
   jamais de résultat inventé, jamais de source non vérifiée). Chaque
   site exécute sa part SEUL (sa propre exécution, sa propre banque,
   sans attendre les autres) ; tous sont reliés par le canal de
   livraison et le registre. Vitesse mesurée : métriques de recherche
   (parallèle vs séquentiel) dans dispatchSearchMetrics().

   AUTO-CALIBRATION ÉCOSYSTÈME (Steve, 2026-12-06 — phase 3) :
   dispatchCalibrateGlobal() mesure charge et vitesse à l'échelle des
   16 sites ensemble et ajuste la répartition ENTRE les sites
   (déplacement de charge, rééquilibrage des parts de recherche,
   tailles de lots et intervalles) — boucle mesure → ajuste → mesure,
   seuils §9.2, jamais de bascule qui franchit le point dur 10 %,
   ajustements bornés et mesurés (avant/après dans les métriques),
   jamais de chiffre inventé. Le répartiteur et le SAO portent cette
   calibration globale ; chaque site applique sa part.

   Intégration staging (2 lignes, à ajouter à omega-chat-simple.js
   par la prochaine poussée OMEGA, avec feu vert Steve — NE PAS
   modifier omega-chat-simple.js ici, d'autres coordinateurs y
   travaillent) :
     <script src="assets/omega-dispatch.js"></script>
     puis, après le démarrage de la boîte : OmegaDispatch.start(OmegaDispatch.loadRegistry());
   Test sans la boîte : `node --check assets/omega-dispatch.js`
   puis `node assets/omega-dispatch.test.js`.
*/

/* ------------------------------------------------------------------ */
/* Constantes — seuils repris de la supervision OMEGA (§9), jamais    */
/* assouplis.                                                         */
/* ------------------------------------------------------------------ */

var DISPATCH_VERSION = "1.3";
var DISPATCH_HARD_POINT_PCT = 90;      /* point dur 10 % : charge 90 % max, jamais franchi */
var DISPATCH_MARGIN_TENDU_PCT = 80;    /* charge > 80 % (marge < 20 %) = tendu */
var DISPATCH_LATENCY_TIER_15 = 3000;   /* latence moyenne > 3000 ms → palier 15 */
var DISPATCH_LATENCY_TIER_30 = 1500;   /* latence 1500-3000 ms → palier 30 */
var DISPATCH_BROWSER_TIERS = [15, 30, 45, 60, 75, 90, 105, 120, 135, 150, 165, 180, 195, 210];
var DISPATCH_BROWSER_MAX = 210;
var DISPATCH_BROWSER_TIER_HARD_POINT = 15;

/* Ordre de bascule (registre v1.3) : primaire puis secours en dernier
   recours — lecture seule uniquement. Les 4 stand-by sont des
   réservations VIDES (aucun hôte, aucun contenu déployé) : ils sont
   EXCLUS de l'ordre de bascule tant qu'aucun hôte n'est renseigné
   (correctif ronde 5 IA, ALPHA B4) — la bascule réelle est
   primaire ↔ secours seulement, ce qui est déjà prouvé. */
var DISPATCH_FAILOVER_ORDER = ["primary", "backup"];

/* Types de tâche d'argent : jamais re-routés, jamais basculés sans
   validation — refusés avec « Steve requis ». Liste canonique
   (correctif ronde 5 IA, DELTA M3) : lectures/propositions d'argent
   + TOUS les mouvements (ordre, dépôt, redistribution, auto-invest,
   paiement, confirmation de dépôt, transfert, retrait,
   remboursement) — un mouvement refusé partout porte la même raison,
   quel que soit le module. */
var DISPATCH_MONEY_TYPES = {
  check_balance: true, watch_deposit: true, calc_interest: true,
  report_account: true, r3r_payments: true, paypal_check: true,
  decide_trade: true, ndax_tick: true, ledger_report: true,
  killswitch_check: true,
  confirm_deposit: true, transfer_funds: true,
  daily_redistribution: true, auto_invest: true, auto_invest_real: true,
  place_order: true, execute_trade: true, withdraw: true,
  deposit: true, pay: true, pay_via_wb1: true, refund: true
};

/* Une tâche est-elle une écriture (opération) ou une lecture ? */
var DISPATCH_WRITE_TYPES = {
  ndax_tick: true, decide_trade: true, killswitch_check: true,
  sync_notes: true, sync_clients: true, watch_deposit: true,
  calc_quote: true, monthly_analysis: true, r3r_payments: true,
  open_browsers: true, close_idle_tabs: true
};

/* Types de mise en ligne : jamais exécutés par un portail ni par un
   assistant sans feu vert explicite de Steve (règle d'or §9.4). */
var DISPATCH_PUBLISH_TYPES = {
  deploy: true, push: true, publish: true, apply: true,
  go_live: true, mise_en_ligne: true
};

/* Types secret / écriture GitHub : jamais exécutés par un site, quel
   qu'il soit — Steve seul, par formulaire sécurisé / navigateur. */
var DISPATCH_SECRET_TYPES = {
  reveal_secret: true, read_secret: true, share_secret: true,
  github_push: true, github_write: true, git_push: true
};

/* Refus durs (règle (d), inchangés par le routage universel) : argent,
   mise en ligne, secret, écriture GitHub — toujours « Steve requis »,
   quel que soit le site, spécialiste ou secours. */
var DISPATCH_HARD_REFUSED_TYPES = {};
Object.keys(DISPATCH_MONEY_TYPES).forEach(function (k) { DISPATCH_HARD_REFUSED_TYPES[k] = "money"; });
Object.keys(DISPATCH_PUBLISH_TYPES).forEach(function (k) { DISPATCH_HARD_REFUSED_TYPES[k] = "publish"; });
Object.keys(DISPATCH_SECRET_TYPES).forEach(function (k) { DISPATCH_HARD_REFUSED_TYPES[k] = "secret"; });

function dispatchHardRefusalReason(type, kind) {
  if (kind === "money") return "Tâche d'argent « " + type + " » : JAMAIS re-routée, JAMAIS prise hors rôle — quel que soit le site. Steve requis (session + double PIN).";
  if (kind === "publish") return "Mise en ligne « " + type + " » : aucune mise en ligne sans feu vert explicite de Steve pour CETTE poussée-là (règle d'or). Steve requis.";
  return "Tâche « " + type + " » (secret / écriture GitHub) : jamais exécutée par un site, quel qu'il soit. Steve requis (formulaire sécurisé / navigateur).";
}

/* ------------------------------------------------------------------ */
/* Fonctions pures — testables en Node, sans DOM ni réseau.           */
/* ------------------------------------------------------------------ */

/* Niveau de charge d'un serveur à partir de sa charge mesurée (%).
   Charge inconnue ("unknown") = traitée comme "tendu" (prudence),
   jamais comme "ok" — miroir d'omega-sao.js. */
function dispatchServerLevel(server) {
  if (!server) return "unknown";
  if (server.status === "down" || server.status === "offline") return "down";
  if (server.status === "unknown" || server.load === "unknown" || server.load == null) return "unknown";
  var pct = Number(server.load);
  if (isNaN(pct)) return "unknown";
  if (pct >= DISPATCH_HARD_POINT_PCT) return "sature";
  if (pct > DISPATCH_MARGIN_TENDU_PCT) return "tendu";
  return "ok";
}

/* Garde-fou marge OMEGA — mêmes seuils que marginRule() dans
   omega-chat-simple.js et saoMarginAction() dans omega-sao.js. */
function dispatchMarginAction(level) {
  if (level === "sature") return { margin: "10 %", action: "ralentir", browserTier: DISPATCH_BROWSER_TIER_HARD_POINT, pacingMs: 2000, note: "MARGE 10 % ATTEINTE — RALENTISSEMENT OBLIGATOIRE : aucune opération lourde, redescente au palier 15, file d'attente, jamais franchi (charge max 90 %)" };
  if (level === "tendu") return { margin: "15-20 %", action: "plafonner", browserTier: 60, pacingMs: 500, note: "Marge 15-20 % : opérations lourdes espacées de 500 ms, montée des navigateurs plafonnée à 60" };
  if (level === "unknown") return { margin: "inconnue", action: "plafonner", browserTier: 60, pacingMs: 500, note: "Charge illisible — prudence : traité comme tendu, jamais comme ok" };
  return { margin: "> 20 %", action: "libre", browserTier: DISPATCH_BROWSER_MAX, pacingMs: 0, note: "Marge > 20 % : répartition libre selon l'achalandage" };
}
function dispatchSlowdownRequired(level) { return level === "sature"; }

/* Palier navigateurs selon la latence moyenne mesurée (§9.2). */
function dispatchTierForLatency(latencyMs) {
  if (latencyMs == null || isNaN(Number(latencyMs))) return null; /* non mesurée : jamais inventée */
  var ms = Number(latencyMs);
  if (ms > DISPATCH_LATENCY_TIER_15) return 15;
  if (ms > DISPATCH_LATENCY_TIER_30) return 30;
  return null; /* < 1500 ms : palier par demande, max 150 (210 plafond absolu) */
}

/* Clé d'idempotence — FORMAT UNIQUE (décision coordinateur 2026-12-06,
   appliqué partout : répartiteur, 5 assistants, 5 portails artistes) :
   "<type>:<yyyymmdd>:<cible>:<seq>" — <seq> tiré de l'id de l'enveloppe
   "task-<app>-<yyyymmdd>-<seq>". Même enveloppe renvoyée (même id) →
   même clé → résultat rejoué sans ré-exécution ; tâche distincte (seq
   différent) → clé distincte → exécutée. L'ancien format sans seq
   ("idem-<type>-<yyyymmdd>-<cible>") est rejeté comme invalide (rupture
   propre : rien n'est en ligne). Date <yyyymmdd> = date telle qu'écrite
   dans createdAt, jamais convertie en UTC. */
function dispatchIdempotencyKey(type, target, dateISO, seq) {
  var d = (dateISO || new Date().toISOString()).slice(0, 10).replace(/-/g, "");
  return String(type || "unknown") + ":" + d + ":" + String(target || "omega") + ":" + String((seq == null || seq === "") ? "001" : seq);
}
/* Seq de l'id d'enveloppe "task-<app>-<yyyymmdd>-<seq>" (défaut "001"
   si l'id ne suit pas le format v1 — l'enveloppe reste normalisée, le
   module destinataire rejette l'id invalide). */
function dispatchEnvelopeSeq(id) {
  if (typeof id !== "string") return "001";
  var m = id.match(/^task-[a-z0-9-]+-\d{8}-(\d+)$/);
  return m ? m[1] : "001";
}

/* Compteur de séquence monotone (correctif ronde 5 IA, EPSILON M1) :
   deux tâches distinctes créées sans id explicite ne partagent plus
   jamais la même clé d'idempotence. Compteur par (type, cible, jour),
   remis à zéro par dispatchResetSeqCounters() (tests). */
var DISPATCH_SEQ_COUNTERS = {};
function dispatchNextSeq(type, target, dateISO) {
  var d = (dateISO || new Date().toISOString()).slice(0, 10).replace(/-/g, "");
  var key = String(type || "unknown") + ":" + String(target || "omega") + ":" + d;
  var n = (DISPATCH_SEQ_COUNTERS[key] || 0) + 1;
  DISPATCH_SEQ_COUNTERS[key] = n;
  return String(n).padStart(3, "0");
}
function dispatchResetSeqCounters() { DISPATCH_SEQ_COUNTERS = {}; }

/* ------------------------------------------------------------------ */
/* Métriques de routage MESURÉES (patch 2026-12-06) — local seulement, */
/* aucun appel serveur : décisions de routage, latence de décision en  */
/* ms, bascules serveurs, file. Exposées par dispatchRoutingMetrics()  */
/* et par OmegaDispatch.status().                                      */
/* ------------------------------------------------------------------ */
var DISPATCH_ROUTING_METRICS = {
  decisions: 0, routed: 0, queued: 0, refused: 0, fallbacks: 0,
  decisionMsTotal: 0, decisionMsMax: 0, decisionMsLast: null,
  switchAttempts: 0, switchOk: 0, switchFailed: 0
};
function dispatchRoutingMetrics() {
  var m = DISPATCH_ROUTING_METRICS;
  return {
    decisions: m.decisions, routed: m.routed, queued: m.queued, refused: m.refused,
    fallbacks: m.fallbacks,
    decisionMsLast: m.decisionMsLast,
    decisionMsAvg: m.decisions > 0 ? Math.round(m.decisionMsTotal / m.decisions * 10) / 10 : null,
    decisionMsMax: m.decisionMsMax,
    switchAttempts: m.switchAttempts, switchOk: m.switchOk, switchFailed: m.switchFailed
  };
}
function dispatchResetRoutingMetrics() {
  DISPATCH_ROUTING_METRICS.decisions = 0;
  DISPATCH_ROUTING_METRICS.routed = 0;
  DISPATCH_ROUTING_METRICS.queued = 0;
  DISPATCH_ROUTING_METRICS.refused = 0;
  DISPATCH_ROUTING_METRICS.fallbacks = 0;
  DISPATCH_ROUTING_METRICS.decisionMsTotal = 0;
  DISPATCH_ROUTING_METRICS.decisionMsMax = 0;
  DISPATCH_ROUTING_METRICS.decisionMsLast = null;
  DISPATCH_ROUTING_METRICS.switchAttempts = 0;
  DISPATCH_ROUTING_METRICS.switchOk = 0;
  DISPATCH_ROUTING_METRICS.switchFailed = 0;
}

/* Construit / normalise une enveloppe de tâche v1. Champs exacts :
   id, type, from, to, createdAt, priority, payload, idempotencyKey,
   status, result, reportedAt (+ server / serverHistory ajoutés par
   le répartiteur lors du routage). */
function dispatchMakeEnvelope(task) {
  task = task || {};
  var now = new Date().toISOString();
  /* Date de l'id = date telle qu'écrite dans createdAt (jamais convertie
     en UTC) — comme la clé d'idempotence (correctif ronde 5 IA,
     GAMMA m8 / EPSILON m4) : id et clé disent la même date. */
  var datePart = (task.createdAt || now).slice(0, 10).replace(/-/g, "");
  var id = task.id || ("task-" + String(task.to || task.type || "omega") + "-" + datePart + "-" + dispatchNextSeq(task.type, task.to, task.createdAt || now));
  var env = {
    id: id,
    type: task.type || "",
    from: task.from || "omega",
    to: task.to || "",
    createdAt: task.createdAt || now,
    priority: task.priority || "normal",
    payload: task.payload || {},
    idempotencyKey: task.idempotencyKey || dispatchIdempotencyKey(task.type, task.to, task.createdAt || now, dispatchEnvelopeSeq(id)),
    status: task.status || "queued",
    result: ("result" in task) ? task.result : null,
    reportedAt: ("reportedAt" in task) ? task.reportedAt : null,
    server: task.server || null,
    serverHistory: Array.isArray(task.serverHistory) ? task.serverHistory.slice() : []
  };
  return env;
}

/* Trouve l'assistant spécialiste d'un type de tâche dans le registre.
   Si l'enveloppe adresse explicitement un assistant (`to`) qui accepte
   le type, c'est lui le spécialiste — sinon le premier assistant qui
   l'accepte (ordre du registre), puis, à défaut, le premier
   sous-assistant portail qui l'accepte (ex. manage_player → stevefame).
   Un type accepté par personne → null (refus, règle (c)). */
function dispatchFindSpecialist(type, registry, to) {
  var assistants = (registry && registry.assistants) || {};
  if (to && assistants[to] && Array.isArray(assistants[to].accepts) && assistants[to].accepts.indexOf(type) !== -1) return assistants[to];
  var ids = Object.keys(assistants);
  for (var i = 0; i < ids.length; i++) {
    var a = assistants[ids[i]];
    if (a && Array.isArray(a.accepts) && a.accepts.indexOf(type) !== -1) return a;
  }
  var subs = (registry && registry.subAssistants) || {};
  var subIds = Object.keys(subs);
  for (var j = 0; j < subIds.length; j++) {
    var s = subs[subIds[j]];
    if (s && Array.isArray(s.accepts) && s.accepts.indexOf(type) !== -1) return s;
  }
  return null;
}

/* Trouve le sous-assistant portail adressé par l'enveloppe (`to`),
   ou null si `to` n'est pas un slug de portail du registre. */
function dispatchFindSubAssistant(to, registry) {
  var subs = (registry && registry.subAssistants) || {};
  return (to && subs[to]) ? subs[to] : null;
}

/* Liste de priorité pour un type de tâche (routage universel, Steve
   2026-12-05 23:17 EST) : chaque site est éligible à chaque type, son
   rôle spécifique reste sa PRIORITÉ, il ne prend une tâche hors de son
   rôle que si besoin (secours, charge, bascule). Routage « expert
   d'abord » (Steve, 2026-12-05 23:18 EST) : une option va toujours à
   son site EXPERT en priorité (champ "expertise" du registre), les
   autres sites ne la prennent qu'en secours.
   Ordre : 1) le site adressé (`to`) s'il est expert du type ;
   2) les experts (expertise, sinon accepts) ; 3) le(s) délégué(s) du
   premier expert qui accepte(nt) en secours (fallbackFor) ; 4) les
   autres assistants (fallbackFor, ordre fallbackOrder) ; 5) les
   portails en ligne (fallbackFor) ; 6) les portails artistes staging
   (fallbackFor — vérification en staging seulement, jamais de tâche
   live).
   Chaque entrée : { site, role: "specialist" | "fallback" }. */
function dispatchPriorityList(type, registry, to, calibration) {
  var assistants = (registry && registry.assistants) || {};
  var subs = (registry && registry.subAssistants) || {};
  var order = (registry && registry.fallbackOrder) ||
    Object.keys(assistants).concat(Object.keys(subs));
  var all = {};
  Object.keys(assistants).forEach(function (id) { all[id] = assistants[id]; });
  Object.keys(subs).forEach(function (id) { all[id] = subs[id]; });
  var list = [];
  var seen = {};
  function pushSite(id, role) {
    if (!all[id] || seen[id]) return;
    seen[id] = true;
    list.push({ site: all[id], role: role });
  }
  /* Expert du type : champ "expertise" du registre d'abord, "accepts"
     en repli (les deux coïncident pour les sites ; l'expertise est la
     déclaration explicite du rôle). */
  function isExpert(id) {
    var e = all[id];
    if (!e) return false;
    if (Array.isArray(e.expertise) && e.expertise.indexOf(type) !== -1) return true;
    return Array.isArray(e.accepts) && e.accepts.indexOf(type) !== -1;
  }
  function accepts(id) { return isExpert(id); }
  function fallbackFor(id) { return all[id] && Array.isArray(all[id].fallbackFor) && all[id].fallbackFor.indexOf(type) !== -1; }
  /* 1) site adressé. */
  if (to && accepts(to)) pushSite(to, "specialist");
  /* 2) spécialistes, ordre du registre. */
  order.forEach(function (id) { if (accepts(id)) pushSite(id, "specialist"); });
  /* 3) délégués du premier spécialiste, en secours. */
  var firstSpecialist = list.length ? list[0].site : null;
  if (firstSpecialist && firstSpecialist.delegates) {
    Object.keys(firstSpecialist.delegates).forEach(function (key) {
      var d = firstSpecialist.delegates[key];
      if (fallbackFor(d) || accepts(d)) pushSite(d, accepts(d) ? "specialist" : "fallback");
    });
  }
  /* 4-6) secours : assistants, puis portails en ligne, puis artistes
     staging — dans l'ordre fallbackOrder. */
  order.forEach(function (id) { if (fallbackFor(id)) pushSite(id, "fallback"); });
  /* Calibration globale (phase 3) : à l'intérieur d'un même rôle
     (spécialiste, puis secours), les sites sont triés par poids mesuré
     (vitesse + charge) — jamais de croisement de rôle, jamais de
     violation des règles dures. Le site adressé explicitement (`to`)
     reste premier parmi les spécialistes. */
  if (calibration && calibration.routeWeights) {
    var w = calibration.routeWeights;
    var weightOf = function (e) { return (typeof w[e.site.id] === "number") ? w[e.site.id] : 1; };
    var byWeight = function (a, b) { return weightOf(b) - weightOf(a); };
    var specs = [], fbs = [], addressed = null;
    list.forEach(function (e) {
      if (e.role === "fallback") fbs.push(e);
      else if (to && e.site.id === to) addressed = e;
      else specs.push(e);
    });
    specs.sort(byWeight); fbs.sort(byWeight);
    return (addressed ? [addressed] : []).concat(specs).concat(fbs);
  }
  return list;
}

/* Charge courante d'un assistant : nombre de tâches en cours (donnée
   mesurée, fournie par l'appelant). "unknown" = charge non mesurée. */
function dispatchAssistantLoad(id, charges) {
  if (!charges || charges[id] == null) return "unknown";
  return Number(charges[id]);
}

/* Un assistant est-il saturé ? charge ≥ maxConcurrent. Charge inconnue
   = jamais traitée comme saturée (on ne refuse pas sur une mesure
   absente) — mais jamais traitée comme libre non plus : le routage
   reste possible, la validation par rapport confirmera. */
function dispatchAssistantSaturated(assistant, charges) {
  var load = dispatchAssistantLoad(assistant.id, charges);
  if (load === "unknown") return false;
  return load >= (assistant.maxConcurrent || 2);
}

/* Un assistant est-il hors ligne ? Statut "down"/"offline" dans le
   registre, ou charge signalée hors ligne. "staging"/"unknown" ne
   signifie pas hors ligne : le module n'est pas encore branché, la
   tâche est routée (le module répondra ou rapportera son absence). */
function dispatchAssistantOffline(assistant) {
  return assistant && (assistant.status === "down" || assistant.status === "offline");
}

/* Choisit le serveur pour une tâche, en temps réel :
   - le moins chargé / le plus sain parmi les serveurs disponibles ;
   - une écriture ne va JAMAIS vers le secours GET-only ;
   - un serveur "down" ou "unknown" sans mesure n'est jamais choisi
     comme premier choix quand un serveur mesuré "ok" existe ;
   - si aucun serveur ne convient → null (file honnête).
   `current` = serveur courant (pour la bascule : il est exclu). */
function dispatchPickServer(isWrite, servers, current) {
  servers = servers || {};
  var order = DISPATCH_FAILOVER_ORDER;
  var best = null, bestRank = null;
  for (var i = 0; i < order.length; i++) {
    var s = servers[order[i]];
    if (!s) continue;
    if (current && s.id === current) continue;
    if (isWrite && s.writes === false) continue; /* secours GET-only : jamais d'écriture */
    var level = dispatchServerLevel(s);
    if (level === "down") continue;
    /* Rang : le secours est TOUJOURS dernier recours (même sain, il ne
       sert que la lecture et reste derrière tout serveur d'écriture
       disponible). Ensuite niveau (ok < tendu < unknown < sature),
       puis charge mesurée, puis latence — le moins chargé / le plus
       sain en temps réel. */
    var rank = [s.id === "backup" ? 1 : 0,
      level === "ok" ? 0 : level === "tendu" ? 1 : level === "unknown" ? 2 : 3,
      (typeof s.load === "number") ? s.load : 999,
      (typeof s.latencyMs === "number") ? s.latencyMs : 99999];
    if (best === null || dispatchRankLess(rank, bestRank)) { best = s; bestRank = rank; }
  }
  return best;
}

/* Compare deux rangs lexicographiques [backup?, niveau, charge, latence]. */
function dispatchRankLess(a, b) {
  for (var i = 0; i < a.length; i++) {
    if (a[i] < b[i]) return true;
    if (a[i] > b[i]) return false;
  }
  return false;
}

/* Bascule d'un serveur à un autre : choisit la cible, documente la
   raison, conserve l'idempotencyKey (jamais de double exécution).
   Retourne { ok, server, reason, hardPoint } ou { ok: false, reason }.
   `reason` : "saturated" | "down" | "latency" | "hard_point" | "manual".
   Le point dur 10 % (charge ≥ 90 %) impose ralentissement + palier 15. */
function switchServerInner(currentId, servers, reason, isWrite) {
  var current = servers ? servers[currentId] : null;
  var level = current ? dispatchServerLevel(current) : "unknown";
  var hardPoint = level === "sature";
  var target = dispatchPickServer(!!isWrite, servers, currentId);
  if (!target) {
    /* Même impossible, la bascule signale la marge à appliquer : le
       point dur impose palier 15 + ralentissement, bascule ou non. */
    var marginFail = dispatchMarginAction(hardPoint ? "sature" : level);
    return { ok: false, reason: "Aucun serveur disponible pour basculer depuis « " + currentId + " » (" + reason + ") — tâche mise en file, jamais perdue, jamais exécutée deux fois.", hardPoint: hardPoint, from: currentId, to: null, browserTier: marginFail.browserTier, pacingMs: marginFail.pacingMs, slowdownRequired: dispatchSlowdownRequired(hardPoint ? "sature" : level) };
  }
  var targetLevel = dispatchServerLevel(target);
  var margin = dispatchMarginAction(hardPoint ? "sature" : targetLevel);
  return {
    ok: true,
    from: currentId,
    to: target.id,
    reason: reason,
    hardPoint: hardPoint,
    browserTier: margin.browserTier,
    pacingMs: margin.pacingMs,
    slowdownRequired: dispatchSlowdownRequired(hardPoint ? "sature" : targetLevel),
    note: hardPoint
      ? "Point dur 10 % atteint sur « " + currentId + " » (charge 90 %) — RALENTISSEMENT OBLIGATOIRE, redescente au palier 15, bascule vers « " + target.id + " »."
      : "Bascule « " + currentId + " » → « " + target.id + " » (" + reason + ") — serveur le moins chargé / le plus sain en temps réel."
  };
}

/* Bascule mesurée : chaque tentative est comptée dans les métriques de
   routage (switchAttempts / switchOk / switchFailed), local seulement. */
function switchServer(currentId, servers, reason, isWrite) {
  var m = DISPATCH_ROUTING_METRICS;
  m.switchAttempts++;
  var out = switchServerInner(currentId, servers, reason, isWrite);
  if (out.ok) m.switchOk++; else m.switchFailed++;
  return out;
}

/* Retransmet une enveloppe sur un autre serveur : même id, même
   idempotencyKey, serveur d'origine conservé dans serverHistory.
   La retransmission ne crée JAMAIS une nouvelle tâche. */
function dispatchRetransmit(envelope, newServerId, reason) {
  var env = dispatchMakeEnvelope(envelope);
  if (env.server) env.serverHistory.push(env.server);
  env.server = newServerId;
  env.status = "queued";
  env.result = null;
  env.retransmitReason = reason || "bascule";
  return env;
}

/* ------------------------------------------------------------------ */
/* Routage principal.                                                 */
/* ------------------------------------------------------------------ */

/* routeTask(enveloppe, registre, charges, serveurs)
   - enveloppe : tâche v1 (voir dispatchMakeEnvelope)
   - registre : omega-assistants.json (assistants + subAssistants +
     servers + fallbackOrder)
   - charges : { <site-id>: <tâches en cours mesurées> }
   - serveurs : { <server-id>: { id, status, load, latencyMs, writes } }
     (états MESURÉS en temps réel ; absents = "unknown", jamais inventés)
   Retour :
   - { assistant, server, fallback, reason } : routée (site + serveur
     choisis ; fallback: true si hors rôle, avec la raison honnête
     « hors rôle, secours »)
   - { queued, reason } : mise en file honnête (tous les sites
     éligibles saturés / hors ligne, ou aucun serveur disponible)
   - { refused, reason } : refusée (type inconnu ; refus durs argent /
     mise en ligne / secret / écriture GitHub — « Steve requis »)
   Routage universel « expert d'abord » : la liste de priorité
   (dispatchPriorityList) donne l'expert du type en premier, puis les
   autres sites en secours dans un ordre défini ; le premier site
   disponible gagne. Le serveur est choisi en même temps que le site :
   le moins chargé / le plus sain en temps réel ; bascule automatique
   si le serveur courant dépasse les seuils ou tombe. */
function routeTaskInner(envelope, registry, charges, servers, calibration) {
  var env = dispatchMakeEnvelope(envelope);
  var type = env.type;
  var isMoney = !!DISPATCH_MONEY_TYPES[type];
  var isPublish = !!DISPATCH_PUBLISH_TYPES[type];
  var isWrite = !!DISPATCH_WRITE_TYPES[type] || isMoney;

  /* (d) Refus durs — mise en ligne, secret, écriture GitHub : refusés
     net, quel que soit le site, sans même chercher un spécialiste.
     (L'argent, lui, est refusé seulement si aucun spécialiste n'est
     disponible — voir plus bas : jamais re-routé, jamais hors rôle.) */
  if (isPublish || DISPATCH_SECRET_TYPES[type]) {
    var kind = isPublish ? "publish" : "secret";
    return { refused: true, reason: dispatchHardRefusalReason(type, kind), envelope: env };
  }

  /* --- Sous-assistants portails (Steve : « On active ça maintenant ») ---
     Une tâche adressée à un portail (to = slug du portail) est routée
     vers ce sous-assistant. Règles dures :
     - un portail ne reçoit JAMAIS de tâche d'argent ni de mise en
       ligne → refusée avec « Steve requis » ;
     - un portail en status "staging" (5 artistes, dépôts inexistants,
       404 live) accepte les tâches de vérification en staging
       seulement et répond honnêtement « non en ligne » pour toute
       tâche live ;
     - un portail saturé (maxConcurrent 1) → file honnête, sans
       délégation (un portail ne délègue pas). */
  var sub = dispatchFindSubAssistant(env.to, registry);
  if (sub) {
    if (isMoney) {
      return { refused: true, reason: "Tâche d'argent « " + type + " » adressée au portail « " + sub.id + " » : un portail ne reçoit JAMAIS de tâche d'argent. Steve requis (session + double PIN).", envelope: env };
    }
    if (isPublish) {
      return { refused: true, reason: "Mise en ligne « " + type + " » adressée au portail « " + sub.id + " » : aucune mise en ligne sans feu vert explicite de Steve pour CETTE poussée-là (règle d'or). Steve requis.", envelope: env };
    }
    if (Array.isArray(sub.accepts) && sub.accepts.indexOf(type) !== -1) {
      var serverSub = dispatchPickServer(false, (servers || (registry && registry.servers) || {}), null);
      if (!serverSub) {
        return { queued: true, reason: "Aucun serveur disponible pour « " + type + " » vers le portail « " + sub.id + " » — tâche mise en file, jamais perdue.", envelope: env };
      }
      var subLevel = dispatchServerLevel(serverSub);
      var subMargin = dispatchMarginAction(subLevel);
      env.server = serverSub.id;
      env.serverHistory.push(serverSub.id);
      if (dispatchAssistantSaturated(sub, charges)) {
        return { queued: true, reason: "Portail « " + sub.id + " » saturé (max 1 tâche simultanée) — tâche « " + type + " » mise en file, jamais perdue, jamais déléguée.", envelope: env };
      }
      var stagingNote = (sub.status === "staging")
        ? " — STAGING : portail non en ligne (dépôt inexistant, 404 live) — vérification en staging seulement ; toute tâche live répond honnêtement « non en ligne »."
        : "";
      return {
        assistant: sub.id,
        server: serverSub.id,
        serverLevel: subLevel,
        browserTier: subMargin.browserTier,
        pacingMs: subMargin.pacingMs,
        slowdownRequired: dispatchSlowdownRequired(subLevel),
        reason: "Routée vers le sous-assistant portail « " + sub.id + " » (" + sub.name + ") sur le serveur « " + serverSub.id + " » (" + subLevel + ", marge " + subMargin.margin + ")" + stagingNote,
        envelope: env
      };
    }
    /* Type non accepté par ce portail : adresse erronée — on retombe
       sur le routage général (le spécialiste du type, s'il existe). */
  }

  /* (c) Type inconnu → refusé avec raison. La liste de priorité est
     vide si aucun site (expert ou secours) ne connaît le type. */
  var priority = dispatchPriorityList(type, registry, env.to, calibration);
  if (!priority.length) {
    return { refused: true, reason: "Type de tâche inconnu : « " + type + " » — aucun site (expert ou secours) ne l'accepte. Tâche refusée, jamais exécutée en aveugle.", envelope: env };
  }

  /* Serveur : le moins chargé / le plus sain en temps réel. */
  var server = dispatchPickServer(isWrite, (servers || (registry && registry.servers) || {}), null);
  if (!server) {
    return { queued: true, reason: "Aucun serveur disponible pour « " + type + " » (tous hors ligne ou, pour une écriture, seul le secours GET-only reste) — tâche mise en file, jamais perdue.", envelope: env };
  }
  /* Point dur 10 % sur le serveur choisi : ralentissement obligatoire,
     redescente au palier 15 — la tâche est routée mais ralentie. */
  var serverLevel = dispatchServerLevel(server);
  var margin = dispatchMarginAction(serverLevel);
  env.server = server.id;
  env.serverHistory.push(server.id);

  /* (a)(b) Parcours de la liste de priorité : expert d'abord, puis
     secours dans l'ordre défini. Le premier site disponible gagne.
     Un site hors ligne ou saturé est sauté, avec la raison honnête. */
  var skipped = [];
  for (var i = 0; i < priority.length; i++) {
    var entry = priority[i];
    var site = entry.site;
    var isFallback = entry.role === "fallback";
    if (dispatchAssistantOffline(site)) { skipped.push(site.id + " hors ligne"); continue; }
    if (dispatchAssistantSaturated(site, charges)) { skipped.push(site.id + " saturé (charge ≥ " + site.maxConcurrent + ")"); continue; }
    /* (d) Argent : jamais hors rôle — seuls les experts y ont droit. */
    if (isMoney && isFallback) continue;
    /* (e) Portail artiste en staging, en secours : vérification en
       staging seulement, jamais de tâche live. */
    if (isFallback && site.role === "sub-assistant" && site.status === "staging" && !DISPATCH_VERIFICATION_TYPES[type]) continue;
    /* SECOURS BOUT-EN-BOUT (correctif ronde 5 IA, EPSILON B1+B2) : le
       répartiteur réécrit env.to vers le site de secours (les modules
       refusent toute enveloppe dont env.to n'est pas leur propre id),
       pose le signal canonique de secours (env.fallback ET
       payload.fallback + payload.fallbackReason), et RECALCULE la clé
       d'idempotence avec la nouvelle cible (même seq, même date
       as-written — sinon le module destinataire rejette la clé).
       La destination d'origine est conservée dans env.originalTo pour
       la traçabilité ; env.routedTo = site exécutant. En rôle, rien
       n'est réécrit. */
    env.routedTo = site.id;
    env.fallback = isFallback;
    if (isFallback) {
      if (env.to && env.to !== site.id) env.originalTo = env.to;
      env.to = site.id;
      env.payload = env.payload || {};
      env.payload.fallback = true;
      env.payload.fallbackReason = "specialist_unavailable: " + (skipped.length ? skipped.join(" ; ") : "expert indisponible") + " — secours hors rôle vers " + site.id;
      env.idempotencyKey = dispatchIdempotencyKey(env.type, site.id, env.createdAt, dispatchEnvelopeSeq(env.id));
    }
    var stagingNote2 = (site.role === "sub-assistant" && site.status === "staging")
      ? " — STAGING : portail non en ligne (dépôt inexistant, 404 live) — vérification en staging seulement ; toute tâche live répond honnêtement « non en ligne »."
      : "";
    var roleNote = isFallback
      ? " — HORS RÔLE, SECOURS : « " + site.id + " » n'est pas l'expert de « " + type + " » ; il prend la tâche parce que l'expert est indisponible, et le signale dans son rapport (fallback: true)."
      : " — expert de « " + type + " ».";
    return {
      assistant: site.id,
      server: server.id,
      serverLevel: serverLevel,
      browserTier: margin.browserTier,
      pacingMs: margin.pacingMs,
      slowdownRequired: dispatchSlowdownRequired(serverLevel),
      fallback: isFallback,
      reason: "Routée vers « " + site.id + " » (" + site.name + ")" + roleNote + " Serveur « " + server.id + " » (" + serverLevel + ", marge " + margin.margin + ")" +
        (margin.action === "ralentir" ? " — POINT DUR 10 % : ralentissement obligatoire, palier 15." : "") + stagingNote2,
      envelope: env
    };
  }

  /* Aucun site éligible disponible. */
  if (isMoney) {
    /* Une tâche d'argent n'est JAMAIS re-routée ni prise hors rôle :
       refusée, Steve requis. */
    return { refused: true, reason: "Tâche d'argent « " + type + " » : " + (skipped.length ? skipped.join(" ; ") : "aucun expert disponible") + " — JAMAIS re-routée vers un autre site, JAMAIS prise hors rôle. Steve requis (session + double PIN).", envelope: env };
  }
  return {
    queued: true,
    reason: "Tous les sites éligibles pour « " + type + " » sont indisponibles (" + skipped.join(" ; ") + ") — tâche mise en file, jamais perdue, jamais confiée à un site indisponible.",
    envelope: env
  };
}

/* Routage mesuré : chaque décision est comptée et sa latence mesurée
   (decisionMs, en ms, sur le résultat) dans les métriques de routage —
   local seulement, aucun appel serveur. */
function routeTask(envelope, registry, charges, servers, calibration) {
  var t0 = Date.now();
  var out = routeTaskInner(envelope, registry, charges, servers, calibration);
  var ms = Date.now() - t0;
  out.decisionMs = ms;
  var m = DISPATCH_ROUTING_METRICS;
  m.decisions++;
  if (out.assistant) { m.routed++; if (out.fallback) m.fallbacks++; }
  else if (out.queued) m.queued++;
  else if (out.refused) m.refused++;
  m.decisionMsTotal += ms;
  if (ms > m.decisionMsMax) m.decisionMsMax = ms;
  m.decisionMsLast = ms;
  return out;
}

/* ------------------------------------------------------------------ */
/* Validation par OMEGA (d) : OMEGA valide l'achèvement via le        */
/* rapport de l'assistant. Le canal serveur POST /api/omega/app-      */
/* report N'EXISTE PAS en v1.3.39 : la validation est LOCALE, en      */
/* attendant la route (décision D1).                                  */
/* ------------------------------------------------------------------ */

/* Mentions légitimes d'un secret dans un rapport (vocabulaire métier,
   jamais une valeur) : retirées une par une avant le test — sauf si
   elles sont suivies d'une valeur (« PIN: 1234 » n'est jamais excusé,
   DELTA m1). Le lookahead (?!\s*[:=]) protège ce cas. */
var DISPATCH_SECRET_LEGITIMATE = [
  /pin_enabled/gi,
  /pin session(?!\s*[:=]\s*\S)/gi,
  /double pin(?!\s*[:=]\s*\S)/gi,
  /finalisation admin pin(?!\s*[:=]\s*\S)/gi,
  /admin pin(?!\s*[:=]\s*\S)/gi
];
/* Détecte un secret dans un rapport. Retourne le motif exact détecté,
   ou null. Règles (correctif ronde 5 IA) :
   - motif clé:valeur (« PIN: 1234 », « mot de passe : hunter2 ») ;
   - « pin » suivi de chiffres (« pin 1234 ») ;
   - terme isolé à frontières de mots (password, secret, token, bearer,
     clé api, api key, mot de passe) — hors `needs` / `next_action`,
     où une mention sans valeur est légitime ;
   - frontières de mots partout : « mapping », « shipping », « open »,
     « helping » ne déclenchent plus rien. */
function dispatchReportSecretHit(report) {
  var found = null;
  function scan(value, inNeeds) {
    if (found) return;
    if (typeof value === "string") {
      var kv = value.match(/\b(pin|mot de passe|password|secret|token|cl[eé] api|api[-_]?key|bearer)\b\s*[:=]\s*\S+/i);
      if (kv) { found = kv[0]; return; }
      var pinVal = value.match(/\bpin\b\s*[:=]?\s*\d{4,}/i);
      if (pinVal) { found = pinVal[0]; return; }
      if (!inNeeds) {
        var bare = value.match(/\b(mot de passe|password|secret|token|cl[eé] api|api[-_]?key|bearer)\b/i);
        if (bare) { found = bare[0]; return; }
      }
      return;
    }
    if (Array.isArray(value)) { value.forEach(function (v) { scan(v, inNeeds); }); return; }
    if (value && typeof value === "object") {
      Object.keys(value).forEach(function (k) {
        scan(value[k], inNeeds || k === "needs" || k === "next_action");
      });
    }
  }
  var cleaned = report;
  try {
    var text = JSON.stringify(report || {});
    DISPATCH_SECRET_LEGITIMATE.forEach(function (re) { text = text.replace(re, ""); });
    cleaned = JSON.parse(text);
  } catch (e) { cleaned = report; }
  scan(cleaned, false);
  return found;
}

/* validateReport(rapport, enveloppe)
   rapport : { app, at, status, checks: [{name, ok, detail}], metrics,
               needs, next_action } — format §8 autogestion-supervisee.
   Retour : { valid, reason, escalate, failures, definitive }.
   - valid si : app = destinataire de la tâche, status ok/degraded,
     toutes les checks ok, horodatage réel, aucun secret dans le texte.
   - escalate si : 3 échecs de suite du même type (règle §9.2) ou
     status "down" — carte d'incident pour Steve (émise UNE SEULE FOIS
     par (appli, type) par OmegaDispatch.validate, voir plus bas).
   - definitive : true quand le rejet est structurel (mauvais site,
     horodatage, statut, secret, secours non déclaré) — le même rapport
     sera rejeté à chaque cycle : AUCUN réessai automatique n'est
     promis (correctif ronde 5 IA, GAMMA B2). Une vérification en échec,
     elle, peut passer au cycle suivant (non définitive). */
function validateReport(report, envelope, previousFailures) {
  report = report || {};
  envelope = envelope || {};
  var fails = [];
  var definitive = false;
  /* L'exécutant réel est celui vers qui la tâche a été routée
     (routedTo), pas forcément le destinataire d'origine (to) : le
     routage universel peut confier la tâche à un autre site. */
  var executor = envelope.routedTo || envelope.to;
  if (!report.app) { fails.push("rapport sans appli (app manquant)"); definitive = true; }
  else if (executor && report.app !== executor) { fails.push("rapport de « " + report.app + " » pour une tâche exécutée par « " + executor + " » — mauvais site"); definitive = true; }
  /* (c) Routage universel : un site hors rôle qui accepte une tâche le
     signale dans son rapport (champ fallback: true). Un rapport hors
     rôle sans ce champ est rejeté : OMEGA ne peut pas valider une
     tâche dont le secours n'est pas déclaré. */
  if (envelope.fallback === true && report.fallback !== true) {
    fails.push("rapport hors rôle sans champ fallback: true — le site doit signaler qu'il a agi hors rôle (secours)");
    definitive = true;
  }
  if (!report.at) { fails.push("horodatage manquant (at)"); definitive = true; }
  else if (isNaN(Date.parse(report.at))) { fails.push("horodatage invalide : « " + report.at + " »"); definitive = true; }
  if (report.status !== "ok" && report.status !== "degraded" && report.status !== "down" && report.status !== "unknown") {
    fails.push("statut invalide : « " + report.status + " » (attendu ok | degraded | down | unknown)");
    definitive = true;
  }
  var checks = Array.isArray(report.checks) ? report.checks : [];
  var failedChecks = checks.filter(function (c) { return c && c.ok === false; });
  failedChecks.forEach(function (c) { fails.push("vérification en échec : « " + (c.name || "?") + " » — " + (c.detail || "")); });
  /* Aucun secret dans un rapport : jamais de clé, PIN, mot de passe, jeton.
     Détection resserrée (correctif ronde 5 IA, GAMMA B2 / EPSILON M2 /
     ALPHA B3 / DELTA m1) : frontières de mots + motifs clé:valeur, balayage
     champ par champ (les mentions dans `needs` / `next_action` ne comptent
     que comme clé:valeur). Mentions légitimes retirées une par une avant
     le test (jamais tout le contrôle d'un coup) — sauf si elles sont
     suivies d'une valeur (un vrai « PIN: 1234 » n'est jamais excusé).
     Le motif exact détecté est nommé dans la raison. */
  var secretHit = dispatchReportSecretHit(report);
  if (secretHit) {
    fails.push("rapport suspect : motif de secret détecté « " + secretHit + " » — rejeté, jamais transmis");
    definitive = true;
  }
  var prev = Number(previousFailures || 0);
  var escalate = report.status === "down" || (prev >= 2 && fails.length > 0);
  if (fails.length) {
    return {
      valid: false,
      reason: "Rapport REJETÉ par OMEGA : " + fails.join(" ; ") + "." +
        (escalate ? " 3e échec consécutif ou appli down — escalade : carte d'incident pour MAÎTRE FAME." :
          definitive ? " Rejet définitif : le même rapport sera rejeté à chaque cycle — corriger la cause avant tout nouvel envoi (aucun réessai automatique)." :
          " L'assistant réessaie au cycle suivant."),
      escalate: escalate,
      failures: prev + 1,
      definitive: definitive
    };
  }
  return {
    valid: true,
    reason: "Rapport VALIDÉ par OMEGA : tâche « " + (envelope.type || "?") + " » achevée par « " + report.app + " » (statut " + report.status + ", " + checks.length + " vérification(s) ok)" +
      (report.needs && report.needs.length ? " — besoins signalés : " + report.needs.join(" ; ") + "." : "."),
    escalate: false,
    failures: 0,
    definitive: false
  };
}

/* ------------------------------------------------------------------ */
/* Banque de données par site (Steve, 2026-12-05 23:18 EST) : chaque  */
/* site expert fait grandir LUI-MÊME sa banque de données, dans sa    */
/* matière, à partir de ses propres tâches exécutées et de ses        */
/* mesures vérifiées.                                                 */
/*                                                                    */
/* Format d'entrée (fixe) :                                           */
/*   { taskType, result, source, measuredAt }                         */
/*   - taskType   : type de la tâche exécutée (ex. "ndax_tick").      */
/*   - result     : résultat RÉEL de la tâche (statut, vérifications  */
/*                  ok, métriques mesurées) — jamais inventé : une   */
/*                  entrée sans résultat réel n'est pas créée.        */
/*   - source     : site qui a exécuté la tâche + id de la tâche      */
/*                  (ex. "marketpulse/task-marketpulse-20261205-001").*/
/*   - measuredAt : horodatage RÉEL de la mesure (ISO 8601, celui du  */
/*                  rapport validé) — jamais l'heure de l'envoi.      */
/* Règle de croissance :                                              */
/*   - la banque ne grandit QUE par les tâches terminées et validées  */
/*     par OMEGA (validateReport ok) + les mesures vérifiées ;        */
/*   - une entrée par tâche validée, jamais plus ;                    */
/*   - taille plafonnée (DISPATCH_BANK_MAX_ENTRIES) : quand le         */
/*     plafond est atteint, la plus ancienne entrée est effacée ;     */
/*   - OMEGA LIT les banques en couche 1 (informations) : lecture    */
/*     seule, jamais d'écriture dans la banque d'un autre site ;      */
/*   - local seulement (localStorage "omega.bank.<site>.v1") tant que  */
/*     le canal serveur POST /api/omega/app-report n'existe pas.      */
/* ------------------------------------------------------------------ */

var DISPATCH_BANK_MAX_ENTRIES = 200;
var DISPATCH_BANK_KEY_PREFIX = "omega.bank.";
var DISPATCH_BANK_KEY_SUFFIX = ".v1";

/* Types de vérification : les seuls qu'un site en staging peut prendre
   en secours — lectures seules, jamais de tâche live (manage_player,
   open_browsers, …), jamais d'écriture, jamais d'argent. L'ensemble
   couvre TOUS les types de secours réellement exécutables par les
   modules (registre v1.3, fallbackFor alignés sur les FALLBACK_TYPES
   réels) : une tâche de secours vers un site staging n'est autorisée
   que si son type figure ici. */
var DISPATCH_VERIFICATION_TYPES = {
  verify_links: true, verify_mp3: true, check_counters: true,
  check_versions: true, check_badge: true, report_status: true,
  health_check: true, verify_server: true, check_connectors: true,
  verify_site: true, check_server_health: true, check_omega: true,
  fetch_public_status: true, fetch_quotes: true, get_quotes: true,
  check_load: true, get_omega_load: true, get_apps_status: true,
  read_capabilities: true, read_evolution_log: true,
  read_evolution_status: true, probe_url: true, check_documents: true,
  verify_page: true, check_link: true, link_audit: true,
  verify_discography: true, audit_catalogue: true,
  ping: true, check_server: true, report_load: true,
  ask_question: true, fetch_url: true
};

function dispatchBankKey(siteId) {
  return DISPATCH_BANK_KEY_PREFIX + String(siteId) + DISPATCH_BANK_KEY_SUFFIX;
}

/* Construit une entrée de banque. Retourne null si l'entrée serait
   inventée : pas de résultat réel, pas de source, pas d'horodatage
   réel mesurable. */
function dispatchBankEntry(taskType, result, source, measuredAt) {
  if (!taskType || typeof taskType !== "string") return null;
  if (result == null || (typeof result === "object" && Object.keys(result).length === 0)) return null;
  if (!source || typeof source !== "string") return null;
  if (!measuredAt || isNaN(Date.parse(measuredAt))) return null;
  return { taskType: taskType, result: result, source: source, measuredAt: measuredAt };
}

/* Ajoute une entrée à une banque (tableau), plafonnée : la plus
   ancienne est effacée quand le plafond est atteint. Pure, testable. */
function dispatchBankAppend(bank, entry) {
  bank = Array.isArray(bank) ? bank.slice() : [];
  if (!entry) return bank;
  bank.push(entry);
  if (bank.length > DISPATCH_BANK_MAX_ENTRIES) bank = bank.slice(bank.length - DISPATCH_BANK_MAX_ENTRIES);
  return bank;
}

/* Alimente la banque d'un site à partir d'une tâche terminée et d'un
   rapport VALIDÉ par OMEGA. Retourne la nouvelle banque (ou la banque
   inchangée si le rapport n'est pas validable en entrée de banque). */
function dispatchBankFeed(bank, envelope, report) {
  envelope = envelope || {};
  report = report || {};
  var executor = envelope.routedTo || envelope.to || report.app || "unknown";
  var source = executor + "/" + (envelope.id || "sans-id");
  var result = {
    status: report.status || "unknown",
    checksOk: Array.isArray(report.checks) ? report.checks.filter(function (c) { return c && c.ok; }).length : 0,
    checksTotal: Array.isArray(report.checks) ? report.checks.length : 0,
    metrics: report.metrics || null,
    fallback: !!envelope.fallback
  };
  var entry = dispatchBankEntry(envelope.type, result, source, report.at);
  return dispatchBankAppend(bank, entry);
}

/* ------------------------------------------------------------------ */
/* LIVRAISON DES TÂCHES (correctif ronde 5 IA, ALPHA B1) — canal réel */
/* répartiteur → modules.                                             */
/*                                                                     */
/* PROTOCOLE (émetteur / récepteur) :                                 */
/*   ÉMETTEUR (boîte OMEGA) : routeTask() décide, puis                */
/*   OmegaDispatch.deliver() / dispatchDeliver() remet l'enveloppe    */
/*   au site destinataire par 4 voies, dans l'ordre :                 */
/*     1) boîte locale partagée — localStorage                        */
/*        omega.dispatch.inbox.<site>.v1 (50 max, FIFO) : le module   */
/*        destinataire lit sa boîte au démarrage + en polling ;       */
/*     2) BroadcastChannel "omega-dispatch" (même origine, pages /    */
/*        onglets ouverts) ;                                          */
/*     3) postMessage au parent (boîte OMEGA intégrée dans une page) ;*/
/*     4) remise en mémoire aux abonnés du même contexte (Node /      */
/*        tests, pages partageant le même JS).                        */
/*   Chaque émission est aussi conservée dans DISPATCH_OUTBOX         */
/*   (mémoire, 200 max) pour l'audit local.                           */
/*   RÉCEPTEUR (page du module) : OmegaDispatch.listenDelivery(       */
/*   siteId, handler) — le handler reçoit l'enveloppe et appelle      */
/*   receiveTask() du module ; chaque enveloppe n'est remise qu'une   */
/*   fois (déduplication par idempotencyKey, liste                    */
/*   omega.dispatch.seen.<site>.v1, 200 max) ; le récepteur lit       */
/*   aussi sa boîte en polling (5 s) si aucun événement n'arrive.    */
/*   RÉPONSE : le module répond par OmegaDispatch.ackDelivery(        */
/*   resultat, enveloppe) — un refus remet la tâche en file du        */
/*   répartiteur (jamais perdue), un accepté est journalisé.          */
/*   Le branchement est fait (2026-12-06) : chaque module s'abonne à son
/*   chargement navigateur (subscribeDelivery() — listenDelivery() quand
/*   le répartiteur est chargé sur la page, récepteur local sinon) et la
/*   boîte OMEGA émet dispatch() quand elle crée une tâche. Ce fichier
/*   fournit le canal, le protocole et les fonctions. Aucun POST serveur,
/*   aucun secret, local seulement.                                   */
/* ------------------------------------------------------------------ */

var DISPATCH_DELIVERY_CHANNEL = "omega-dispatch";
var DISPATCH_DELIVERY_INBOX_PREFIX = "omega.dispatch.inbox.";
var DISPATCH_DELIVERY_INBOX_SUFFIX = ".v1";
var DISPATCH_DELIVERY_SEEN_PREFIX = "omega.dispatch.seen.";
var DISPATCH_DELIVERY_SEEN_SUFFIX = ".v1";
var DISPATCH_DELIVERY_MAX_INBOX = 50;
var DISPATCH_DELIVERY_MAX_SEEN = 200;
var DISPATCH_DELIVERY_POLL_MS = 5000;
var IS_BROWSER = (typeof window !== "undefined" && typeof window.document !== "undefined");
var DISPATCH_OUTBOX = [];             /* livraisons émises (mémoire, 200 max) */
var DISPATCH_DELIVERY_RECEIVERS = {}; /* siteId -> [receive(enveloppe)] (même contexte) */

function dispatchDeliveryInboxKey(siteId) { return DISPATCH_DELIVERY_INBOX_PREFIX + String(siteId) + DISPATCH_DELIVERY_INBOX_SUFFIX; }
function dispatchDeliverySeenKey(siteId) { return DISPATCH_DELIVERY_SEEN_PREFIX + String(siteId) + DISPATCH_DELIVERY_SEEN_SUFFIX; }
function dispatchMarkSeen(siteId, key) {
  var seen = dispatchLoadJSON(dispatchDeliverySeenKey(siteId), []);
  if (seen.indexOf(key) === -1) {
    seen.push(key);
    if (seen.length > DISPATCH_DELIVERY_MAX_SEEN) seen = seen.slice(-DISPATCH_DELIVERY_MAX_SEEN);
    dispatchSaveJSON(dispatchDeliverySeenKey(siteId), seen);
  }
  return seen;
}
function dispatchHasSeen(siteId, key) {
  var seen = dispatchLoadJSON(dispatchDeliverySeenKey(siteId), []);
  return seen.indexOf(key) !== -1;
}

/* Émet une enveloppe vers son site destinataire, par toutes les voies
   disponibles. Retourne { ok, site, idempotencyKey, via, deliveredAt }. */
function dispatchDeliver(envelope, targetSite) {
  var env = envelope || {};
  var via = [];
  var record = { envelope: env, site: targetSite || env.to || null, deliveredAt: new Date().toISOString(), via: via };
  DISPATCH_OUTBOX.push(record);
  if (DISPATCH_OUTBOX.length > 200) DISPATCH_OUTBOX = DISPATCH_OUTBOX.slice(-200);
  /* 1) Boîte locale partagée (localStorage) — fonctionne même sans
     BroadcastChannel (onglets séparés, navigateurs anciens). */
  if (targetSite) {
    try {
      var inbox = dispatchLoadJSON(dispatchDeliveryInboxKey(targetSite), []);
      if (!inbox.some(function (r) { return r.envelope && r.envelope.idempotencyKey === env.idempotencyKey; })) {
        inbox.push(record);
        if (inbox.length > DISPATCH_DELIVERY_MAX_INBOX) inbox = inbox.slice(-DISPATCH_DELIVERY_MAX_INBOX);
        dispatchSaveJSON(dispatchDeliveryInboxKey(targetSite), inbox);
        via.push("localStorage");
      } else { via.push("localStorage-déjà-livrée"); }
    } catch (e) { /* stockage indisponible : les autres voies restent */ }
  }
  /* 2) BroadcastChannel (même origine, onglets/pages ouverts). */
  if (IS_BROWSER && typeof BroadcastChannel !== "undefined") {
    try {
      var bc = new BroadcastChannel(DISPATCH_DELIVERY_CHANNEL);
      bc.postMessage({ channel: DISPATCH_DELIVERY_CHANNEL, envelope: env, site: targetSite, deliveredAt: record.deliveredAt });
      bc.close();
      via.push("broadcast");
    } catch (e) { /* canal indisponible : boîte locale + polling restent */ }
  }
  /* 3) postMessage au parent (boîte OMEGA intégrée dans une page). */
  if (IS_BROWSER && typeof window.parent !== "undefined" && window.parent !== window) {
    try {
      window.parent.postMessage({ channel: DISPATCH_DELIVERY_CHANNEL, envelope: env, site: targetSite }, window.location.origin);
      via.push("postMessage");
    } catch (e) { /* pas de parent joignable */ }
  }
  /* 4) Remise en mémoire aux abonnés du même contexte. */
  var receivers = DISPATCH_DELIVERY_RECEIVERS[targetSite] || [];
  receivers.forEach(function (receive) { try { receive(env); } catch (e) { /* le module signale l'erreur par ackDelivery */ } });
  if (receivers.length) via.push("memoire");
  if (!via.length) via.push("outbox-seul");
  record.via = via;
  return { ok: true, site: targetSite || null, idempotencyKey: env.idempotencyKey || null, via: via, deliveredAt: record.deliveredAt };
}

/* ------------------------------------------------------------------ */
/* RECHERCHE RÉPARTIE (Steve, 2026-12-06 — phase 2)                   */
/* Chaque recherche est découpée et répartie entre les sites reliés : */
/* chaque site exécute sa part SEUL (sa propre exécution, sa propre   */
/* banque, sans attendre les autres) ; tous sont reliés par le canal  */
/* de livraison et le registre (le répartiteur découpe, distribue,    */
/* OMEGA fusionne). La division est AUTOMATIQUE : le découpage se     */
/* fait sans intervention, selon les spécialités (angle de recherche  */
/* du registre) et la charge mesurée.                                 */
/*   - dispatchSplitSearch() : découpe + distribution des parts.      */
/*   - dispatchMergeSearchResults() : fusion (déduplication par URL,  */
/*     classement, sources citées — jamais de résultat inventé,       */
/*     jamais de source non vérifiée).                                */
/*   - Règle des secours : une part en secours ne va que vers un site */
/*     qui peut vraiment l'exécuter (web_search dans ses accepts).    */
/*   - Vitesse mesurée : parallèle (max des latences) vs séquentiel   */
/*     (somme des latences) dans dispatchSearchMetrics().             */
/* ------------------------------------------------------------------ */

var DISPATCH_SEARCH_METRICS = {
  searches: 0, parts: 0, partsOk: 0, partsFailed: 0,
  parallelMsTotal: 0, sequentialMsTotal: 0
};
function dispatchSearchMetrics() {
  var m = DISPATCH_SEARCH_METRICS;
  return {
    searches: m.searches, parts: m.parts, partsOk: m.partsOk, partsFailed: m.partsFailed,
    parallelMsTotal: m.parallelMsTotal, sequentialMsTotal: m.sequentialMsTotal,
    speedupAvg: (m.searches > 0 && m.parallelMsTotal > 0) ? Math.round(m.sequentialMsTotal / m.parallelMsTotal * 10) / 10 : null
  };
}
function dispatchResetSearchMetrics() {
  DISPATCH_SEARCH_METRICS.searches = 0;
  DISPATCH_SEARCH_METRICS.parts = 0;
  DISPATCH_SEARCH_METRICS.partsOk = 0;
  DISPATCH_SEARCH_METRICS.partsFailed = 0;
  DISPATCH_SEARCH_METRICS.parallelMsTotal = 0;
  DISPATCH_SEARCH_METRICS.sequentialMsTotal = 0;
}

/* Découpe une recherche en parts (une par site disponible) et les
   distribue. `options` : { maxParts (défaut 14), endpoint (URL du
   moteur de recherche, null = part honnêtement non exécutable),
   searchId, calibration (poids de la calibration globale), now }.
   Retour : { searchId, query, at, parts: [{site, angle, envelope,
   fallback, reassignedFrom}], queuedParts: [{site, angle, reason}] }.
   Une part dont le site est saturé / hors ligne est RÉASSIGNÉE au
   site libre suivant (même angle, site de secours qui exécute vraiment
   web_search) ; s'il n'y a plus de site libre, la part est mise en file
   (jamais perdue). */
function dispatchSplitSearch(query, registry, charges, servers, options) {
  options = options || {};
  var now = options.now || new Date().toISOString();
  var searchId = options.searchId || ("search-" + now.slice(0, 10).replace(/-/g, "") + "-" + Date.now().toString(36));
  var maxParts = (typeof options.maxParts === "number" && options.maxParts > 0) ? Math.floor(options.maxParts) : 14;
  var assistants = (registry && registry.assistants) || {};
  var subs = (registry && registry.subAssistants) || {};
  var order = (registry && registry.fallbackOrder) ||
    Object.keys(assistants).concat(Object.keys(subs));
  var calibration = options.calibration || null;
  var weights = (calibration && calibration.searchWeights) || {};
  /* Sites éligibles, triés par poids de calibration (vitesse mesurée)
     puis par ordre du registre — jamais de site hors ligne ou saturé
     en première affectation. */
  var sites = order.map(function (id) {
    var e = assistants[id] || subs[id];
    if (!e) return null;
    return { id: id, entry: e, angle: e.searchAngle || e.domain || e.name || id,
      weight: (typeof weights[id] === "number") ? weights[id] : 1 };
  }).filter(function (s) { return !!s; });
  sites.sort(function (a, b) { return (b.weight - a.weight) || (order.indexOf(a.id) - order.indexOf(b.id)); });
  function available(s) {
    if (dispatchAssistantOffline(s.entry)) return false;
    if (dispatchAssistantSaturated(s.entry, charges)) return false;
    if (s.weight === 0) return false; /* exclu par la calibration (point dur) */
    return true;
  }
  var parts = [];
  var queuedParts = [];
  var perSiteCount = {};
  function makePart(site, angle, fallback, reassignedFrom) {
    var env = dispatchMakeEnvelope({
      type: "web_search", from: "omega", to: site.id, createdAt: now,
      priority: "normal",
      payload: { query: query, angle: angle, searchId: searchId,
        partIndex: parts.length, partCount: null, endpoint: options.endpoint || null }
    });
    var part = { site: site.id, angle: angle, envelope: env, fallback: !!fallback, reassignedFrom: reassignedFrom || null };
    parts.push(part);
    perSiteCount[site.id] = (perSiteCount[site.id] || 0) + 1;
    return part;
  }
  /* 1) Une part par site disponible, dans l'ordre de poids. */
  sites.forEach(function (s) {
    if (parts.length >= maxParts) return;
    if (available(s)) makePart(s, s.angle, false, null);
  });
  /* 2) Parts des sites indisponibles : réassignées aux sites libres
     restants (max 2 parts par site), sinon mises en file. */
  sites.forEach(function (s) {
    if (available(s)) return;
    var done = false;
    for (var i = 0; i < sites.length && !done; i++) {
      var cand = sites[i];
      if (!available(cand)) continue;
      if ((perSiteCount[cand.id] || 0) >= 2) continue;
      if (parts.length >= maxParts && (perSiteCount[cand.id] || 0) >= 1) continue;
      makePart(cand, s.angle, true, s.id);
      done = true;
    }
    if (!done) queuedParts.push({ site: s.id, angle: s.angle, reason: "site « " + s.id + " » indisponible (" + (dispatchAssistantOffline(s.entry) ? "hors ligne" : s.weight === 0 ? "exclu par la calibration (point dur 10 %)" : "saturé") + ") et aucun site libre pour reprendre sa part — part mise en file, jamais perdue" });
  });
  parts.forEach(function (p) { p.envelope.payload.partCount = parts.length; });
  return { searchId: searchId, query: query, at: now, parts: parts, queuedParts: queuedParts };
}

/* Normalise une URL pour la déduplication (minuscules, sans slash
   final, sans paramètres de suivi utm_*). */
function dispatchNormalizeUrl(url) {
  if (typeof url !== "string") return null;
  var u = url.trim().toLowerCase();
  u = u.replace(/\/?(\?|#).*$/, function (m, sep) {
    if (sep === "?") {
      var q = u.split("?")[1] || "";
      var kept = q.split("&").filter(function (p) { return p && p.indexOf("utm_") !== 0; });
      return kept.length ? "?" + kept.join("&") : "";
    }
    return "";
  });
  if (u.length > 1) u = u.replace(/\/$/, "");
  return u || null;
}

/* Fusionne les résultats des parts d'une recherche. `partResults` :
   [{ site, angle, ok, results: [{title, url, snippet}], latencyMs,
   error }]. Règles : déduplication par URL normalisée (première
   occurrence gardée, sources fusionnées) ; tout résultat sans URL est
   écarté ; aucun résultat inventé — seuls les résultats fournis par
   les parts, avec leur source (site + angle + URL), sont repris.
   Timings mesurés : parallèle = latence max des parts ok, séquentiel
   = somme des latences — jamais estimés. */
function dispatchMergeSearchResults(searchId, query, partResults) {
  partResults = Array.isArray(partResults) ? partResults : [];
  var at = new Date().toISOString();
  var seen = {};
  var results = [];
  var partsOk = 0, partsFailed = 0, parallelMs = 0, sequentialMs = 0;
  partResults.forEach(function (pr) {
    if (!pr || typeof pr !== "object") { partsFailed++; return; }
    var lat = (typeof pr.latencyMs === "number" && pr.latencyMs >= 0) ? pr.latencyMs : null;
    /* La latence est comptée pour TOUTES les parts exécutées (réussie
       ou en échec honnête — le temps a été passé dans les deux cas). */
    if (lat != null) { sequentialMs += lat; if (lat > parallelMs) parallelMs = lat; }
    if (pr.ok) partsOk++;
    else partsFailed++;
    var list = Array.isArray(pr.results) ? pr.results : [];
    list.forEach(function (r) {
      if (!r || typeof r.url !== "string") return; /* sans URL vérifiable : écarté, jamais inventé */
      var norm = dispatchNormalizeUrl(r.url);
      if (!norm) return;
      var src = { site: pr.site || "inconnu", angle: pr.angle || null };
      if (seen[norm]) {
        var prev = seen[norm];
        if (!prev.sources.some(function (s) { return s.site === src.site; })) prev.sources.push(src);
        return;
      }
      var merged = { title: (typeof r.title === "string" && r.title) ? r.title : norm,
        url: norm, snippet: (typeof r.snippet === "string") ? r.snippet : null,
        sources: [src] };
      seen[norm] = merged;
      results.push(merged);
    });
  });
  var m = DISPATCH_SEARCH_METRICS;
  m.searches++;
  m.parts += partResults.length;
  m.partsOk += partsOk;
  m.partsFailed += partsFailed;
  m.parallelMsTotal += parallelMs;
  m.sequentialMsTotal += sequentialMs;
  return {
    searchId: searchId, query: query, at: at,
    totalParts: partResults.length, partsOk: partsOk, partsFailed: partsFailed,
    results: results,
    sources: results.map(function (r) { return r.url; }),
    timings: {
      parallelMs: parallelMs, sequentialMs: sequentialMs,
      speedup: (parallelMs > 0) ? Math.round(sequentialMs / parallelMs * 10) / 10 : null,
      note: "parallèle = latence max des parts (exécutées en même temps) ; séquentiel = somme des latences (une après l'autre) — mesurés, jamais estimés"
    }
  };
}

/* ------------------------------------------------------------------ */
/* AUTO-CALIBRATION ÉCOSYSTÈME (Steve, 2026-12-06 — phase 3)         */
/* Boucle continue mesure → ajuste → mesure, à l'échelle des 16 sites */
/* ENSEMBLE (pas site par site) : le répartiteur et le SAO portent    */
/* cette calibration globale ; chaque site applique sa part.          */
/*   Entrée : { sites: [{id, running, maxConcurrent, latencyMs}], at }*/
/*   Sortie : { at, globalLevel, globalLoadPct, worstLatencyMs,       */
/*     decisions: [{site, action, reason, loadBeforePct,              */
/*       loadAfterPct, latencyMs, routeWeight, searchWeight}],        */
/*     routeWeights, searchWeights, recommended: {intervalMs,         */
/*       batchSize, basedOn} }.                                       */
/*   Règles (§9.2, jamais assouplies) : latence > 3000 ms → poids     */
/*   0,25, intervalle 120 s, lot 5 ; 1500–3000 ms → poids 0,5,        */
/*   intervalle 90 s, lot 10 ; < 1500 ms → poids 1–2, intervalle      */
/*   60 s, lot 15. Point dur 10 % (charge ≥ 90 %) : site EXCLU       */
/*   (poids 0, jamais de nouvelle charge) et délestage ; une décision */
/*   « receive » n'est prise que si la charge projetée après +1 tâche */
/*   reste < 90 %. Ajustements bornés : poids [0, 2], intervalles     */
/*   [60 s, 120 s], lots [5, 15]. Jamais de chiffre inventé : les     */
/*   mesures absentes donnent null (poids neutre 1, recommandations   */
/*   par défaut étiquetées basedOn: "default").                       */
/* ------------------------------------------------------------------ */

var DISPATCH_CALIBRATION = null;
function dispatchCalibrateGlobal(input) {
  input = input || {};
  var at = input.at || new Date().toISOString();
  var sites = Array.isArray(input.sites) ? input.sites : [];
  var decisions = [];
  var routeWeights = {};
  var searchWeights = {};
  var loads = [];
  var worstLatencyMs = null;
  var anySaturated = false, anyTendu = false;
  sites.forEach(function (s) {
    var max = Number(s.maxConcurrent) || 2;
    var running = (typeof s.running === "number") ? s.running : ((typeof s.load === "number") ? s.load : null);
    var loadPct = (running == null || !(max > 0)) ? null : Math.round(running / max * 100);
    var lat = (typeof s.latencyMs === "number" && s.latencyMs >= 0) ? s.latencyMs : null;
    if (loadPct != null) loads.push(loadPct);
    if (lat != null && (worstLatencyMs == null || lat > worstLatencyMs)) worstLatencyMs = lat;
    /* Poids par la vitesse mesurée (§9.2), puis par la charge. */
    var w = 1;
    if (lat != null) { if (lat > 3000) w = 0.25; else if (lat > 1500) w = 0.5; else if (lat > 500) w = 1; else w = 2; }
    var action, reason, loadAfterPct = loadPct;
    if (loadPct != null && loadPct >= 90) {
      w = 0; action = "exclude"; anySaturated = true;
      reason = "point dur 10 % atteint (charge " + loadPct + " %) — site exclu : aucune nouvelle tâche, délestage, jamais franchi";
      loadAfterPct = Math.round(Math.max(0, running - 1) / max * 100);
    } else if (loadPct != null && running >= max) {
      action = "shed"; anySaturated = true;
      if (loadPct >= 80) w = Math.min(w, 0.5);
      reason = "saturé (" + running + "/" + max + ") — délester vers les sites libres, aucune nouvelle tâche";
      loadAfterPct = Math.round(Math.max(0, running - 1) / max * 100);
    } else if (loadPct != null && loadPct >= 80) {
      action = "hold"; anyTendu = true;
      w = Math.min(w, 0.5);
      reason = "tendu (charge " + loadPct + " %, marge < 20 %) — aucune nouvelle charge lourde";
    } else if (loadPct != null && loadPct <= 50) {
      var projected = Math.round((running + 1) / max * 100);
      if (projected < 90) {
        action = "receive";
        reason = "libre (charge " + loadPct + " %) — peut recevoir de la charge (projeté " + projected + " % < 90 %)";
        loadAfterPct = projected;
      } else {
        action = "hold";
        reason = "libre mais +1 tâche franchirait le point dur (projeté " + projected + " %) — aucune nouvelle charge";
      }
    } else {
      action = "hold";
      reason = (loadPct == null) ? "charge non mesurée — aucune décision de charge, poids neutre" : "charge " + loadPct + " % — stable, aucune action";
    }
    if (lat != null && lat > 1500) anyTendu = true;
    routeWeights[s.id] = w;
    searchWeights[s.id] = w;
    decisions.push({ site: s.id, action: action, reason: reason, loadBeforePct: loadPct, loadAfterPct: loadAfterPct, latencyMs: lat, routeWeight: w, searchWeight: w });
  });
  var globalLoadPct = loads.length ? Math.round(loads.reduce(function (a, b) { return a + b; }, 0) / loads.length) : null;
  var globalLevel = anySaturated ? "sature" : (anyTendu ? "tendu" : (loads.length || worstLatencyMs != null ? "ok" : "unknown"));
  var recommended;
  if (worstLatencyMs != null && worstLatencyMs > 3000) recommended = { intervalMs: 120000, batchSize: 5, basedOn: "measured" };
  else if (worstLatencyMs != null && worstLatencyMs > 1500) recommended = { intervalMs: 90000, batchSize: 10, basedOn: "measured" };
  else recommended = { intervalMs: 60000, batchSize: 15, basedOn: worstLatencyMs != null ? "measured" : "default" };
  var out = { at: at, globalLevel: globalLevel, globalLoadPct: globalLoadPct, worstLatencyMs: worstLatencyMs,
    decisions: decisions, routeWeights: routeWeights, searchWeights: searchWeights,
    recommended: recommended,
    note: "Calibration globale (16 sites ensemble) — mesure → ajuste → mesure ; seuils §9.2 ; point dur 10 % jamais franchi ; ajustements bornés." };
  DISPATCH_CALIBRATION = out;
  return out;
}

/* ------------------------------------------------------------------ */
/* Partie navigateur — répartiteur local (file en mémoire +            */
/* localStorage). Aucun POST serveur, aucune poussée en ligne.        */
/* ------------------------------------------------------------------ */

var DISPATCH_QUEUE_KEY = "omega.dispatch.queue.v1";
var DISPATCH_JOURNAL_KEY = "omega.dispatch.journal.v1";

function dispatchLoadJSON(key, fallback) {
  try {
    var v = (typeof localStorage !== "undefined") ? localStorage.getItem(key) : null;
    return v ? JSON.parse(v) : fallback;
  } catch (e) { return fallback; }
}
function dispatchSaveJSON(key, val) {
  try { if (typeof localStorage !== "undefined") localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* stockage plein : on perd l'historique, jamais la tâche en cours */ }
}
function dispatchJournal(entry) {
  var j = dispatchLoadJSON(DISPATCH_JOURNAL_KEY, []);
  j.push(entry);
  if (j.length > 200) j = j.slice(-200);
  dispatchSaveJSON(DISPATCH_JOURNAL_KEY, j);
}

var OmegaDispatch = {
  started: false,
  registry: null,
  charges: {},
  servers: {},
  latencies: {},
  calibration: null,
  queue: [],
  _incidentsRaised: {},
  _deliveryTimers: [],

  /* Charge le registre (omega-assistants.json) — en navigateur via
     fetch GET local, en Node via require. Charges et états serveurs
     RESTENT "unknown" tant qu'ils ne sont pas mesurés. */
  loadRegistry: function () {
    if (typeof fetch !== "undefined") {
      return fetch("assets/omega-assistants.json", { cache: "no-store" })
        .then(function (r) { return r.json(); })
        .then(function (reg) { OmegaDispatch.registry = reg; return reg; })
        .catch(function () { return null; });
    }
    return Promise.resolve(null);
  },

  /* Met à jour une charge mesurée (assistant) ou un état serveur
     mesuré (temps réel). Jamais de valeur inventée : seules des
     mesures réelles sont posées ici. */
  setCharge: function (assistantId, running) {
    this.charges[assistantId] = Number(running);
    return this.charges[assistantId];
  },
  setServerState: function (serverId, state) {
    this.servers[serverId] = state || {};
    return this.servers[serverId];
  },

  /* Met à jour une latence mesurée (site) — pour la calibration
     globale (phase 3). Jamais de valeur inventée : seules des mesures
     réelles sont posées ici. */
  setLatency: function (siteId, latencyMs) {
    this.latencies[siteId] = Number(latencyMs);
    return this.latencies[siteId];
  },

  /* Dispatche une tâche : routeTask + file locale si mise en file
     (déduplication par idempotencyKey, EPSILON m3) + livraison réelle
     au site destinataire (canal de livraison, ALPHA B1). */
  dispatch: function (task) {
    var self = this;
    var reg = self.registry || {};
    var servers = {};
    Object.keys(reg.servers || {}).forEach(function (id) {
      servers[id] = Object.assign({}, reg.servers[id], self.servers[id] || {});
    });
    var out = routeTask(task, reg, self.charges, servers, self.calibration);
    var now = new Date().toISOString();
    if (out.queued) {
      /* File avec déduplication : une même clé n'est jamais enfilée
         deux fois (deux onglets, double envoi, re-file après refus). */
      var already = self.queue.some(function (e) { return e.idempotencyKey === out.envelope.idempotencyKey; });
      if (already) {
        out.alreadyQueued = true;
        dispatchJournal({ at: now, event: "file-deja", type: out.envelope.type, reason: "tâche déjà en file (idempotencyKey " + out.envelope.idempotencyKey + ") — jamais doublée" });
      } else {
        self.queue.push(out.envelope);
        dispatchSaveJSON(DISPATCH_QUEUE_KEY, self.queue);
        dispatchJournal({ at: now, event: "file", type: out.envelope.type, reason: out.reason });
      }
    } else if (out.refused) {
      dispatchJournal({ at: now, event: "refuse", type: out.envelope.type, reason: out.reason });
    } else {
      out.delivery = self.deliver(out);
      dispatchJournal({ at: now, event: "route", type: out.envelope.type, assistant: out.assistant, server: out.server, reason: out.reason, delivery: (out.delivery && out.delivery.via) || [] });
    }
    return out;
  },

  /* Livre une tâche routée à son site destinataire (canal de livraison
     : boîte locale + BroadcastChannel + postMessage + mémoire). */
  deliver: function (routeOut) {
    if (!routeOut || !routeOut.assistant || !routeOut.envelope) return { ok: false, error: "rien à livrer (tâche non routée)" };
    return dispatchDeliver(routeOut.envelope, routeOut.assistant);
  },

  /* Abonne un module à ses livraisons (voir le protocole en tête de
     fichier). `handler(enveloppe)` appelle receiveTask() du module.
     Retourne { ok, stop } — stop() désabonne (BroadcastChannel,
     événement storage, polling). En Node (tests), la remise se fait
     en mémoire, sans DOM. */
  listenDelivery: function (siteId, handler) {
    var self = this;
    if (!siteId || typeof handler !== "function") return { ok: false, error: "listenDelivery(siteId, handler) : site et fonction requis." };
    var seenMemory = {};
    function receive(env) {
      if (!env || typeof env !== "object") return;
      var key = env.idempotencyKey || env.id;
      if (!key) return;
      if (seenMemory[key] || dispatchHasSeen(siteId, key)) return; /* déjà remise : jamais deux fois */
      seenMemory[key] = true;
      dispatchMarkSeen(siteId, key);
      try { handler(env); } catch (e) { /* le module signale l'erreur par ackDelivery */ }
    }
    if (!DISPATCH_DELIVERY_RECEIVERS[siteId]) DISPATCH_DELIVERY_RECEIVERS[siteId] = [];
    DISPATCH_DELIVERY_RECEIVERS[siteId].push(receive);
    function drainInbox() {
      var inbox = dispatchLoadJSON(dispatchDeliveryInboxKey(siteId), []);
      inbox.forEach(function (r) { if (r && r.envelope) receive(r.envelope); });
    }
    drainInbox();
    var bc = null, onStorage = null, timer = null;
    if (IS_BROWSER) {
      if (typeof BroadcastChannel !== "undefined") {
        try {
          bc = new BroadcastChannel(DISPATCH_DELIVERY_CHANNEL);
          bc.onmessage = function (ev) {
            var d = ev && ev.data;
            if (d && d.channel === DISPATCH_DELIVERY_CHANNEL && d.envelope && (!d.site || d.site === siteId)) receive(d.envelope);
          };
        } catch (e) { bc = null; }
      }
      if (typeof window.addEventListener === "function") {
        onStorage = function (ev) {
          if (ev && ev.key === dispatchDeliveryInboxKey(siteId)) drainInbox();
        };
        window.addEventListener("storage", onStorage);
      }
      timer = setInterval(drainInbox, DISPATCH_DELIVERY_POLL_MS);
      self._deliveryTimers.push(timer);
    }
    return {
      ok: true,
      stop: function () {
        var list = DISPATCH_DELIVERY_RECEIVERS[siteId] || [];
        var i = list.indexOf(receive);
        if (i !== -1) list.splice(i, 1);
        if (bc) { try { bc.close(); } catch (e) {} }
        if (onStorage && typeof window.removeEventListener === "function") window.removeEventListener("storage", onStorage);
        if (timer) { clearInterval(timer); var j = self._deliveryTimers.indexOf(timer); if (j !== -1) self._deliveryTimers.splice(j, 1); }
        return { ok: true };
      }
    };
  },

  /* Accusé de réception d'une livraison : le module signale le résultat
     de receiveTask(). Un refus remet la tâche en file (jamais perdue,
     jamais doublée) ; un accepté est journalisé. */
  ackDelivery: function (result, envelope) {
    result = result || {};
    envelope = envelope || {};
    var now = new Date().toISOString();
    var refused = result.status === "refused" || (result.result && result.result.refused === true);
    if (refused) {
      var reason = (result.result && result.result.reason) || result.reason || "refusée par le module destinataire";
      var env = dispatchMakeEnvelope(envelope);
      env.status = "queued";
      var already = this.queue.some(function (e) { return e.idempotencyKey === env.idempotencyKey; });
      if (!already) {
        this.queue.push(env);
        dispatchSaveJSON(DISPATCH_QUEUE_KEY, this.queue);
      }
      dispatchJournal({ at: now, event: "refus-module", type: env.type, site: envelope.to, reason: reason, note: "tâche remise en file (jamais perdue, jamais doublée)" });
      return { ok: true, requeued: !already, alreadyQueued: already, reason: reason };
    }
    dispatchJournal({ at: now, event: "livraison-confirmee", type: envelope.type, site: envelope.to, status: result.status || "accepted" });
    return { ok: true, requeued: false };
  },

  /* Recherche répartie (phase 2) : découpe + distribution des parts
     par le canal de livraison. Les résultats arrivent ensuite par
     mergeSearch(). */
  search: function (query, options) {
    var self = this;
    var reg = self.registry || {};
    options = options || {};
    if (!query || typeof query !== "string") return { ok: false, error: "recherche sans requête : query (string) requis." };
    var plan = dispatchSplitSearch(query, reg, self.charges, {}, {
      maxParts: options.maxParts, endpoint: options.endpoint || null,
      searchId: options.searchId, calibration: self.calibration
    });
    plan.parts.forEach(function (p) { dispatchDeliver(p.envelope, p.site); });
    dispatchJournal({ at: new Date().toISOString(), event: "recherche-repartie", searchId: plan.searchId, query: query, parts: plan.parts.length, queuedParts: plan.queuedParts.length });
    return { ok: true, searchId: plan.searchId, query: query, at: plan.at, parts: plan.parts, queuedParts: plan.queuedParts };
  },

  /* Fusionne les résultats des parts d'une recherche (déduplication,
     classement, sources citées — jamais inventé). */
  mergeSearch: function (searchId, query, partResults) {
    return dispatchMergeSearchResults(searchId, query, partResults);
  },

  /* Auto-calibration globale (phase 3) : mesure la charge et la vitesse
     à l'échelle des 16 sites ensemble et ajuste la répartition ENTRE
     les sites. Les décisions sont ensuite appliquées par routeTask
     (poids) et par search() (poids des parts). */
  calibrate: function (latencies) {
    var self = this;
    var reg = self.registry || {};
    if (latencies) Object.keys(latencies).forEach(function (id) { self.latencies[id] = Number(latencies[id]); });
    var sites = [];
    ["assistants", "subAssistants"].forEach(function (section) {
      Object.keys(reg[section] || {}).forEach(function (id) {
        var e = reg[section][id];
        sites.push({ id: id, running: (typeof self.charges[id] === "number") ? self.charges[id] : null,
          maxConcurrent: e.maxConcurrent || 2,
          latencyMs: (typeof self.latencies[id] === "number") ? self.latencies[id] : null });
      });
    });
    self.calibration = dispatchCalibrateGlobal({ sites: sites });
    dispatchJournal({ at: new Date().toISOString(), event: "calibration", level: self.calibration.globalLevel, globalLoadPct: self.calibration.globalLoadPct, worstLatencyMs: self.calibration.worstLatencyMs });
    return self.calibration;
  },

  /* Bascule manuelle ou automatique d'un serveur (voir switchServer).
     Les tâches en file portant l'ancien serveur sont retransmises
     avec le MÊME idempotencyKey. */
  failover: function (currentId, reason, isWrite) {
    var self = this;
    var reg = self.registry || {};
    var servers = {};
    Object.keys(reg.servers || {}).forEach(function (id) {
      servers[id] = Object.assign({}, reg.servers[id], self.servers[id] || {});
    });
    var sw = switchServer(currentId, servers, reason || "manual", !!isWrite);
    if (!sw.ok) {
      dispatchJournal({ at: new Date().toISOString(), event: "bascule-impossible", from: currentId, reason: sw.reason });
      return sw;
    }
    /* Retransmission par enveloppe (correctif ronde 5 IA, DELTA m3) :
       une tâche d'argent / d'écriture n'est JAMAIS retransmise vers un
       serveur qui n'écrit pas (secours GET-only) — elle reste en file
       sur l'ancien serveur, jamais perdue, jamais basculée sans
       validation. Seules les lectures suivent la bascule. */
    var targetWrites = (servers[sw.to] && servers[sw.to].writes !== false);
    self.queue = self.queue.map(function (env) {
      if (env.server !== currentId) return env;
      var envIsWrite = !!(DISPATCH_WRITE_TYPES[env.type] || DISPATCH_MONEY_TYPES[env.type]);
      if (envIsWrite && !targetWrites) return env;
      return dispatchRetransmit(env, sw.to, sw.reason);
    });
    dispatchSaveJSON(DISPATCH_QUEUE_KEY, self.queue);
    dispatchJournal({ at: new Date().toISOString(), event: "bascule", from: sw.from, to: sw.to, reason: sw.reason, hardPoint: sw.hardPoint });
    return sw;
  },

  /* OMEGA valide un rapport d'assistant (local, en attendant la
     route POST /api/omega/app-report — D1). Un rapport VALIDÉ alimente
     la banque de données du site qui a exécuté la tâche : c'est ainsi
     que chaque site expert fait grandir LUI-MÊME sa banque. Une carte
     d'incident n'est émise qu'UNE SEULE FOIS par (appli, type) —
     correctif ronde 5 IA (GAMMA B2) : les rejets suivants du même type
     sont journalisés sans nouvelle carte. */
  validate: function (report, envelope, previousFailures) {
    var out = validateReport(report, envelope, previousFailures);
    var incidentCard = "none";
    if (out.escalate) {
      var key = (report && report.app ? report.app : "?") + ":" + (envelope && envelope.type ? envelope.type : "?");
      if (!this._incidentsRaised[key]) {
        this._incidentsRaised[key] = true;
        incidentCard = "raised";
      } else {
        incidentCard = "already-raised";
      }
    }
    out.incidentCard = incidentCard;
    dispatchJournal({ at: new Date().toISOString(), event: out.valid ? "rapport-valide" : "rapport-rejete", app: report && report.app, reason: out.reason, incidentCard: incidentCard });
    if (out.valid) this.feedBank(envelope, report);
    return out;
  },

  /* Banque de données d'un site — couche 1 (lecture par OMEGA).
     feedBank : le site alimente SA banque à chaque tâche terminée et
     validée. readBank : OMEGA lit la banque (jamais d'écriture dans
     la banque d'un autre site). */
  feedBank: function (envelope, report) {
    envelope = envelope || {};
    var siteId = envelope.routedTo || envelope.to || (report && report.app);
    if (!siteId) return [];
    var bank = dispatchLoadJSON(dispatchBankKey(siteId), []);
    bank = dispatchBankFeed(bank, envelope, report);
    dispatchSaveJSON(dispatchBankKey(siteId), bank);
    return bank;
  },
  readBank: function (siteId) {
    return dispatchLoadJSON(dispatchBankKey(siteId), []);
  },

  status: function () {
    return {
      started: this.started,
      registryVersion: this.registry ? this.registry.version : null,
      queued: this.queue.length,
      queueDepth: this.queue.length,
      routing: dispatchRoutingMetrics(),
      search: dispatchSearchMetrics(),
      calibration: this.calibration ? { at: this.calibration.at, globalLevel: this.calibration.globalLevel, globalLoadPct: this.calibration.globalLoadPct, worstLatencyMs: this.calibration.worstLatencyMs, recommended: this.calibration.recommended } : null,
      delivery: { channel: DISPATCH_DELIVERY_CHANNEL, outbox: DISPATCH_OUTBOX.length, pollMs: DISPATCH_DELIVERY_POLL_MS },
      charges: this.charges,
      latencies: this.latencies,
      servers: this.servers,
      channel: "local-only — POST /api/omega/app-report inexistant en v1.3.39 (phase 2, D1) ; rapports validés en local, jamais envoyés au serveur ; livraison des tâches par canal local (BroadcastChannel + boîte locale + postMessage + polling)"
    };
  },

  start: function (registry) {
    var self = this;
    if (self.started) return { ok: false, error: "OmegaDispatch déjà démarré." };
    if (registry) self.registry = registry;
    self.queue = dispatchLoadJSON(DISPATCH_QUEUE_KEY, []);
    self.started = true;
    dispatchJournal({ at: new Date().toISOString(), event: "demarre", note: "Répartiteur démarré : 5 assistants + OMEGA superviseur + bascule serveurs (primaire ↔ secours GET-only, stand-by exclus : vides). Local seulement." });
    return { ok: true, note: "OmegaDispatch démarré : routage universel « expert d'abord » (5 assistants + 9 portails sous-assistants), file honnête avec déduplication, refus durs « Steve requis », bascule serveurs primaire ↔ secours, livraison des tâches par canal local, recherche répartie, calibration globale, banques de données par site." };
  },
  stop: function () {
    var self = this;
    self._deliveryTimers.forEach(function (t) { try { clearInterval(t); } catch (e) {} });
    self._deliveryTimers = [];
    this.started = false;
    return { ok: true };
  }
};

/* Exports Node pour les tests. */
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    routeTask: routeTask, switchServer: switchServer,
    dispatchRetransmit: dispatchRetransmit,
    dispatchMakeEnvelope: dispatchMakeEnvelope,
    dispatchIdempotencyKey: dispatchIdempotencyKey,
    dispatchEnvelopeSeq: dispatchEnvelopeSeq,
    dispatchNextSeq: dispatchNextSeq,
    dispatchResetSeqCounters: dispatchResetSeqCounters,
    dispatchReportSecretHit: dispatchReportSecretHit,
    dispatchDeliver: dispatchDeliver,
    dispatchDeliveryInboxKey: dispatchDeliveryInboxKey,
    dispatchSplitSearch: dispatchSplitSearch,
    dispatchMergeSearchResults: dispatchMergeSearchResults,
    dispatchNormalizeUrl: dispatchNormalizeUrl,
    dispatchSearchMetrics: dispatchSearchMetrics,
    dispatchResetSearchMetrics: dispatchResetSearchMetrics,
    dispatchCalibrateGlobal: dispatchCalibrateGlobal,
    dispatchRoutingMetrics: dispatchRoutingMetrics,
    dispatchResetRoutingMetrics: dispatchResetRoutingMetrics,
    dispatchFindSpecialist: dispatchFindSpecialist,
    dispatchFindSubAssistant: dispatchFindSubAssistant,
    dispatchPriorityList: dispatchPriorityList,
    dispatchServerLevel: dispatchServerLevel,
    dispatchMarginAction: dispatchMarginAction,
    dispatchSlowdownRequired: dispatchSlowdownRequired,
    dispatchTierForLatency: dispatchTierForLatency,
    dispatchPickServer: dispatchPickServer,
    dispatchAssistantSaturated: dispatchAssistantSaturated,
    dispatchAssistantOffline: dispatchAssistantOffline,
    validateReport: validateReport,
    dispatchBankKey: dispatchBankKey,
    dispatchBankEntry: dispatchBankEntry,
    dispatchBankAppend: dispatchBankAppend,
    dispatchBankFeed: dispatchBankFeed,
    dispatchHardRefusalReason: dispatchHardRefusalReason,
    DISPATCH_VERSION: DISPATCH_VERSION,
    DISPATCH_HARD_POINT_PCT: DISPATCH_HARD_POINT_PCT,
    DISPATCH_FAILOVER_ORDER: DISPATCH_FAILOVER_ORDER,
    DISPATCH_DELIVERY_CHANNEL: DISPATCH_DELIVERY_CHANNEL,
    DISPATCH_DELIVERY_POLL_MS: DISPATCH_DELIVERY_POLL_MS,
    DISPATCH_BROWSER_TIERS: DISPATCH_BROWSER_TIERS,
    DISPATCH_BANK_MAX_ENTRIES: DISPATCH_BANK_MAX_ENTRIES,
    DISPATCH_MONEY_TYPES: DISPATCH_MONEY_TYPES,
    DISPATCH_PUBLISH_TYPES: DISPATCH_PUBLISH_TYPES,
    DISPATCH_SECRET_TYPES: DISPATCH_SECRET_TYPES,
    DISPATCH_HARD_REFUSED_TYPES: DISPATCH_HARD_REFUSED_TYPES,
    DISPATCH_VERIFICATION_TYPES: DISPATCH_VERIFICATION_TYPES,
    OmegaDispatch: OmegaDispatch
  };
}
if (typeof window !== "undefined") window.OmegaDispatch = OmegaDispatch;
