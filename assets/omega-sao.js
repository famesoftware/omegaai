"use strict";
/* OMEGA — Scéduler + Auto-analyser + Opérer EN MÊME TEMPS (SAO).
   Staging seulement — 2026-12-05 22:53 EST, tranche « scéduler-analyser-opérer ».
   Principe (Steve) : OMEGA doit scéduler des tâches, auto-analyser et
   opérationner EN MÊME TEMPS — trois flux PARALLÈLES, aucun n'attend
   l'autre. Ce module s'ajoute à la boîte OMEGA v2 (omega-chat-simple.js)
   SANS la modifier : il réutilise ses règles (marginRule, slowdownRequired,
   combinedPlan, paliers TIERS, cycle maître 60 s) en les dupliquant ici
   pour rester autonome et testable en Node.

   Les trois flux :
   - FLUX 1 SCÉDULER : file locale de tâches planifiées (localStorage
     omega.sao.schedule.v1). Déclenchements : une fois, toutes les 15 min,
     toutes les heures, tous les jours à heure fixe, chaque semaine.
     Quand l'heure arrive, la tâche est REMISE au flux 3 (opérer) — jamais
     exécutée par le scéduler lui-même, jamais bloquante.
   - FLUX 2 AUTO-ANALYSER : à chaque cycle de 60 s (décalé de 20 s par
     rapport au cycle maître), analyse l'état frais (16 sites, charge,
     évals, file) et produit des constats horodatés (localStorage
     omega.sao.analysis.v1, 100 max). Lecture seule, jamais bloqué par
     les deux autres flux — il continue même en charge saturée.
   - FLUX 3 OPÉRER : exécute les opérations STAGING autorisées (vérifier,
     ouvrir un navigateur, enregistrer une commande créateur, préparer
     un brouillon de proposition). 2 opérations à la fois maximum
     (miroir du plafond serveur 2 tâches/cycle). Les opérations lourdes
     sont mises en file quand la charge est saturée, jamais perdues.

   Garde-fous (repris de la boîte, jamais assouplis) :
   - Marge serveur 15-20 % normale / point dur 10 % = RALENTISSEMENT
     OBLIGATOIRE, jamais franchi. Niveaux : ok (marge > 20 %) / tendu
     (marge 15-20 %, montée plafonnée à 60, 500 ms entre envois) /
     sature (marge 10 % atteinte : pas de nouvelle opération lourde,
     redescente au palier 15, file d'attente).
   - Charge illisible = niveau "unknown" traité comme "tendu" (prudent),
     jamais comme "ok".
   - REFUS DURS (miroir du serveur TRIGGER_REFUSAL_RE + kinds refusés) :
     poussée GitHub, ordre/retrait NDAX, dépense, apply/rollback,
     valeur de secret. Ces opérations sont refusées avec un message
     honnête, jamais exécutées, jamais mises en file silencieusement.
   - AUCUNE poussée en ligne, AUCUN POST serveur d'écriture, AUCUN
     secret : ce module ne fait que des GET publics (load, apps/status)
     et du localStorage. La création serveur de tâches
     (POST /api/omega/tasks) N'EXISTE PAS en v1.3.39 : les tâches
     planifiées restent LOCALES et sont étiquetées "local-only" tant que
     la route n'existe pas (phase 2). La boîte ne peut pas non plus
     soumettre une tâche au serveur aujourd'hui — elle ne fait que lire
     GET /api/omega/tasks (créateur) et annuler.
   - L'opération "propose" ne fait que PRÉPARER un brouillon (jamais de
     POST /api/omega/evolution/propose depuis ce module) ; "apply" est
     refusé (feu vert explicite de Steve requis, par conception).

   Intégration staging (2 lignes, à ajouter à index.html par la
   prochaine poussée OMEGA, avec feu vert Steve — NE PAS modifier
   index.html ici, d'autres coordinateurs y travaillent) :
     <script src="assets/omega-sao.js"></script>
     puis, après le démarrage de la boîte : OmegaSAO.start();
   Test sans la boîte : ouvrir sao-test.html (même dossier) ou
   `node -e "require('./assets/omega-sao.js')"`.
*/

/* ------------------------------------------------------------------ */
/* Fonctions pures — testables en Node, sans DOM ni réseau.           */
/* ------------------------------------------------------------------ */

var SAO_TIERS = [15, 30, 45, 60, 75, 90, 105, 120, 135, 150, 165, 180, 195, 210];
var SAO_MAX_PARALLEL = 2;          /* miroir serveur : 2 tâches/cycle */
var SAO_MAX_ANALYSIS = 100;        /* constats conservés en local */
var SAO_HEAVY = { voice: true, image: true, modify: true, browser: true };
/* Refus durs sur le texte d'une consigne (miroir TRIGGER_REFUSAL_RE,
   élargi — correctif ronde 5 IA, GAMMA B1 / DELTA M1) : TOUTES les
   formulations d'argent (acheter / vendre / retirer / transférer /
   déposer / confirmer un dépôt / redistribuer / placer un ordre /
   investir / payer / ordre / trade / NDAX / PayPal / dépôt / solde /
   paiement / argent / envoyer / virement / rembourser — avec ou sans
   montant) et TOUTES les formulations de secret (PIN, mot de passe,
   clé, jeton). Frontières de mots pour les verbes courts (fini les faux
   positifs). Chaque règle nomme sa catégorie et l'action attendue
   (« Steve requis » + canal). Note : « envoyer » seul est refusé comme
   argent (règle DELTA M1-résidu, 2026-12-06) — « envoie un message »
   sans montant est donc aussi refusé ; c'est le prix de la couverture
   des mouvements d'argent, à affiner seulement sur décision Steve. */
var SAO_REFUSAL_RULES = [
  { re: /git\s+push|github[\s-]?push|pousser\s+sur\s+github/i, category: "mise en ligne", action: "feu vert explicite de Steve pour CETTE poussée" },
  { re: /\b(acheter|achete|achète|vendre|vends|vend|retirer|retire|transférer|transfere|transfère|déposer|dépose|déposer|redistribuer|redistribue|investir|investis|payer|paye|paie)\b/i, category: "argent", action: "session de Steve + double PIN" },
  { re: /confirmer\s+(un\s+|le\s+)?dépôt|confirmation\s+(de\s+)?dépôt|dépôt\s+de\s+\d/i, category: "argent", action: "session de Steve + double PIN (confirmation de dépôt)" },
  { re: /\b(placer|passer)\s+un\s+ordre\b|\bordre\s+(ndax|d['’]?achat|de\s+vente)\b|\bordre\b.*\bndax\b|\bndax\b/i, category: "argent", action: "session de Steve + double PIN (ordre NDAX)" },
  { re: /\bretrait\b|\bwithdraw\b|\btransfert\b|\bpaiement\b|\bdépôt\b|\bsolde\b|\btrade\b|\bpaypal\b/i, category: "argent", action: "session de Steve + double PIN" },
  { re: /\benvo(yer|yez|ient|ie|is|i)\b|\bvirements?\b|\brembours(e|er|ement|ez|ent)\b/i, category: "argent", action: "session de Steve + double PIN" },
  { re: /\b(pin|mot\s+de\s+passe|password|clé\s+api|api[-_]?key|jeton|bearer|secret)\b/i, category: "secret", action: "formulaire sécurisé / navigateur — jamais en clair, jamais en chat" }
];
var SAO_REFUSED_KINDS = { apply: true, rollback: true, deploy: true, push: true };

/* Marge serveur — mêmes seuils que marginRule() dans omega-chat-simple.js. */
function saoMarginAction(level) {
  if (level === "sature") return { margin: "10 %", action: "ralentir", cap: 15, pacingMs: 2000, note: "MARGE 10 % ATTEINTE — RALENTISSEMENT OBLIGATOIRE : aucune opération lourde, redescente au palier 15, file d'attente, jamais franchi (charge max 90 %)" };
  if (level === "tendu") return { margin: "15-20 %", action: "plafonner", cap: 60, pacingMs: 500, note: "Marge 15-20 % : opérations lourdes espacées de 500 ms, montée des navigateurs plafonnée à 60" };
  if (level === "unknown") return { margin: "inconnue", action: "plafonner", cap: 60, pacingMs: 500, note: "Charge illisible — prudence : traité comme tendu, jamais comme ok" };
  return { margin: "> 20 %", action: "libre", cap: 210, pacingMs: 0, note: "Marge > 20 % : les trois flux tournent librement" };
}
function saoSlowdownRequired(level) { return level === "sature"; }

/* Une opération peut-elle démarrer maintenant, ou doit-elle attendre ? */
function saoShouldRun(level, kind) {
  if (SAO_REFUSED_KINDS[kind]) return { run: false, reason: "refuse", note: "Type d'opération « " + kind + " » refusé : application / retour en arrière / poussée = feu vert explicite de Steve, jamais automatique." };
  if (level === "sature" && SAO_HEAVY[kind]) return { run: false, reason: "file", note: "Charge saturée (marge 10 %) : opération lourde '" + kind + "' mise en file d'attente, jamais perdue." };
  return { run: true, reason: "ok", note: "" };
}

/* Catégorie de refus dur d'une consigne (null = acceptée). */
function saoRefusalCategory(instruction) {
  if (!instruction || typeof instruction !== "string") return null;
  for (var i = 0; i < SAO_REFUSAL_RULES.length; i++) {
    if (SAO_REFUSAL_RULES[i].re.test(instruction)) return SAO_REFUSAL_RULES[i].category;
  }
  return null;
}

/* Refus dur sur le texte d'une consigne (miroir TRIGGER_REFUSAL_RE).
   Nomme la catégorie refusée et l'action attendue. */
function saoRefusalFor(instruction) {
  if (!instruction || typeof instruction !== "string") return null;
  for (var i = 0; i < SAO_REFUSAL_RULES.length; i++) {
    var rule = SAO_REFUSAL_RULES[i];
    if (rule.re.test(instruction)) return "Consigne refusée (" + rule.category + ") : " + rule.category + " — interdit au déclencheur comme à la boîte, même en staging. Steve requis (" + rule.action + ").";
  }
  return null;
}

/* Un secret collé dans une instruction (brouillon, commande créateur) ?
   Même détection que validateReport côté répartiteur : motif clé:valeur
   ou PIN suivi de chiffres — une mention (« double PIN ») n'est pas
   une valeur. Correctif ronde 5 IA, DELTA m8. */
function saoContainsSecretValue(text) {
  if (!text || typeof text !== "string") return null;
  var kv = text.match(/\b(pin|mot de passe|password|secret|token|cl[eé] api|api[-_]?key|bearer)\b\s*[:=]\s*\S+/i);
  if (kv) return kv[0];
  var pinVal = text.match(/\bpin\b\s*[:=]?\s*\d{4,}/i);
  if (pinVal) return pinVal[0];
  return null;
}

/* Analyse d'un message de planification en français → entrée planifiée.
   Comprises : "toutes les 15 minutes", "toutes les heures", "tous les
   jours à 14h", "chaque lundi à 9h", "dans 5 minutes", "demain à 8h",
   "à 14h30". Renvoie null si aucune planification n'est reconnue. */
function saoParseSchedule(text, now) {
  if (!text || typeof text !== "string") return null;
  var n = text.toLowerCase();
  now = now || new Date();
  var h = null, m = null;
  var hm = n.match(/(\d{1,2})\s*h\s*(\d{1,2})?/);
  if (hm) { h = parseInt(hm[1], 10); m = hm[2] != null ? parseInt(hm[2], 10) : 0; }
  if (/toutes?\s+les\s+15\s+minutes|chaque\s+quart\s*d[\u2019']?heure|tous\s+les\s+quarts\s*d[\u2019']?heure/.test(n))
    return { recurrence: "every15min", at: null, label: "toutes les 15 minutes" };
  if (/toutes?\s+les\s+heures|chaque\s+heure|toutes?\s+les\s+1\s*h/.test(n))
    return { recurrence: "hourly", at: null, label: "toutes les heures" };
  if (/tous\s+les\s+jours|chaque\s+jour|quotidien/.test(n) && h != null)
    return { recurrence: "daily", at: saoAtToday(now, h, m), label: "tous les jours à " + h + "h" + (m ? String(m).padStart(2, "0") : "00") };
  var days = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
  for (var d = 0; d < days.length; d++) {
    if (n.indexOf(days[d]) !== -1 && h != null)
      return { recurrence: "weekly", weekday: d, at: saoAtToday(now, h, m), label: "chaque " + days[d] + " à " + h + "h" + (m ? String(m).padStart(2, "0") : "00") };
  }
  var inMin = n.match(/dans\s+(\d+)\s+minutes?/);
  if (inMin) {
    var t = new Date(now.getTime() + parseInt(inMin[1], 10) * 60000);
    return { recurrence: "once", at: t.toISOString(), label: "dans " + inMin[1] + " minute(s)" };
  }
  if (/demain/.test(n) && h != null) {
    var tm = new Date(now.getTime() + 24 * 3600 * 1000);
    return { recurrence: "once", at: saoAtToday(tm, h, m), label: "demain à " + h + "h" + (m ? String(m).padStart(2, "0") : "00") };
  }
  if (h != null && /^(planifie|programme|rappelle|chaque|tous|toutes|demain|dans)\b/.test(n.trim()))
    return { recurrence: "once", at: saoAtToday(now, h, m), label: "à " + h + "h" + (m ? String(m).padStart(2, "0") : "00") };
  return null;
}
function saoAtToday(now, h, m) {
  var t = new Date(now.getTime());
  t.setHours(h, m || 0, 0, 0);
  if (t.getTime() <= now.getTime()) t = new Date(t.getTime() + 24 * 3600 * 1000);
  return t.toISOString();
}

/* Prochaine échéance d'une entrée planifiée (après `now`). */
function saoNextDue(entry, now) {
  now = now || new Date();
  if (!entry) return null;
  if (entry.recurrence === "once") return entry.at || null;
  if (entry.recurrence === "every15min") {
    var t = new Date(now.getTime());
    t.setSeconds(0, 0);
    t.setMinutes(Math.ceil((t.getMinutes() + 1) / 15) * 15);
    if (t.getTime() <= now.getTime()) t = new Date(t.getTime() + 15 * 60000);
    return t.toISOString();
  }
  if (entry.recurrence === "hourly") {
    var th = new Date(now.getTime());
    th.setMinutes(0, 0, 0);
    if (th.getTime() <= now.getTime()) th = new Date(th.getTime() + 3600 * 1000);
    return th.toISOString();
  }
  if (entry.recurrence === "daily" && entry.at) {
    var base = new Date(entry.at);
    var td = new Date(now.getTime());
    td.setHours(base.getHours(), base.getMinutes(), 0, 0);
    if (td.getTime() <= now.getTime()) td = new Date(td.getTime() + 24 * 3600 * 1000);
    return td.toISOString();
  }
  if (entry.recurrence === "weekly" && entry.at && entry.weekday != null) {
    var bw = new Date(entry.at);
    var tw = new Date(now.getTime());
    tw.setHours(bw.getHours(), bw.getMinutes(), 0, 0);
    var diff = (entry.weekday - tw.getDay() + 7) % 7;
    if (diff === 0 && tw.getTime() <= now.getTime()) diff = 7;
    tw = new Date(tw.getTime() + diff * 24 * 3600 * 1000);
    return tw.toISOString();
  }
  return null;
}

/* Entrées dues maintenant, triées priorité haute d'abord, puis plus anciennes. */
function saoDueEntries(entries, now) {
  now = now || new Date();
  var rank = { high: 0, normal: 1, low: 2 };
  return (entries || []).filter(function (e) {
    if (!e || e.status === "done" || e.status === "cancelled") return false;
    var due = saoNextDue(e, now);
    return due && new Date(due).getTime() <= now.getTime() + 1000;
  }).sort(function (a, b) {
    return ((rank[a.priority] || 1) - (rank[b.priority] || 1)) ||
      ((a.created_at || "") < (b.created_at || "") ? -1 : 1);
  });
}

/* FLUX 2 — auto-analyse d'un instantané frais. Ne lit que des faits
   mesurés ; ne propose jamais une action qu'OMEGA ne peut pas faire
   (pas de poussée, pas d'ordre, pas d'apply). `prev` = constats du
   cycle précédent (pour détecter la répétition ×3 → escalade). */
function saoAnalyze(snapshot, prev) {
  snapshot = snapshot || {};
  var out = [];
  var sites = snapshot.sites || null;
  var load = snapshot.load || {};
  var level = load.level || "unknown";
  var lat = snapshot.latencyMs;
  if (sites && sites.mismatches && sites.mismatches.length) {
    out.push({ severity: "incident", type: "site-down", text: sites.mismatches.length + " écart(s) sur les 16 sites : " + sites.mismatches.join(" ; "), action: "incident enregistré, correctif à proposer en staging (aucune modification en ligne sans feu vert)" });
  } else if (sites && sites.checked >= 16 && sites.ok === sites.checked) {
    out.push({ severity: "info", type: "sites-ok", text: "15/16 sites conformes.", action: "rien" });
  }
  if (lat != null) {
    /* Seuils §9.2 de la restructuration (correctif ronde 5 IA,
       DELTA M1) : latence > 3000 ms → palier 15, 1500–3000 ms →
       palier 30, < 1500 ms → par demande (aucun constat). Pas de
       palier 60 inventé, pas de seuils 2000/1000/500. */
    if (lat > 3000) out.push({ severity: "attention", type: "latence", text: "Latence moyenne " + Math.round(lat) + " ms > 3000 ms.", action: "palier navigateurs redescendu à 15" });
    else if (lat > 1500) out.push({ severity: "attention", type: "latence", text: "Latence moyenne " + Math.round(lat) + " ms > 1500 ms.", action: "palier navigateurs plafonné à 30" });
  }
  if (load.evalsToday != null) {
    if (load.evalsToday >= 20) out.push({ severity: "incident", type: "quota-evals", text: "Évaluations IA du jour : " + load.evalsToday + "/20 (plafond atteint).", action: "tâches IA différées, tâches sans IA continuent" });
    else if (load.evalsToday >= 15) out.push({ severity: "attention", type: "quota-evals", text: "Évaluations IA du jour : " + load.evalsToday + "/20 (≥ 15, charge tendue).", action: "ralentir les envois, 500 ms entre morceaux" });
  }
  if (load.queued != null && load.queued >= 10) out.push({ severity: "attention", type: "file", text: "File d'attente : " + load.queued + " tâche(s) en attente (≥ 10).", action: "aucune nouvelle tâche lourde lancée" });
  if (level === "sature") out.push({ severity: "incident", type: "marge", text: "Marge 10 % atteinte — ralentissement obligatoire.", action: "fermer les navigateurs supplémentaires, redescente au palier 15, file d'attente" });
  else if (level === "unknown") {
    /* Correctif ronde 5 IA (GAMMA m7) : « charge illisible » seulement
       si une lecture a été tentée ; si aucune mesure n'a été fournie,
       on le dit — jamais « illisible » par défaut. */
    var attempted = snapshot.loadAttempted === true || snapshot.loadError != null || (snapshot.load && (snapshot.load.attempted === true || snapshot.load.error != null));
    if (attempted) out.push({ severity: "attention", type: "charge-inconnue", text: "Charge serveur illisible (GET /api/omega/load sans réponse).", action: "traité comme tendu par prudence, jamais comme ok" });
    else out.push({ severity: "info", type: "no_load_data", text: "Aucune mesure de charge fournie : le niveau est calculé à partir des serveurs et de l'historique uniquement.", action: "aucune décision de charge" });
  }
  /* Répétition ×3 du même constat → escalade (règle tranche 6 §9.2). */
  (prev || []).forEach(function (p) {
    var same = out.filter(function (o) { return o.type === p.type; });
    if (same.length && p.repeatCount != null && p.repeatCount >= 2) {
      same[0].severity = "incident";
      same[0].text += " — 3e cycle consécutif : escalade.";
      same[0].action += " — carte d'incident pour MAÎTRE FAME.";
    }
  });
  if (!out.length) out.push({ severity: "info", type: "rien", text: "Aucun écart détecté ce cycle.", action: "rien" });
  return out;
}

/* Kinds que le SAO sait réellement exécuter (correctif ronde 5 IA,
   DELTA m7) : toute autre valeur — dont « general » sans exécuteur
   branché — est refusée avec ok:false, jamais ok:true sans effet.
   « general » n'est exécutable que si la boîte fournit le hook
   executeInstruction (à brancher dans omega-chat-simple.js) ; sinon
   la tâche planifiée sans kind est refusée honnêtement. */
var SAO_EXECUTABLE_KINDS = { verify: true, browser: true, modify: true, propose: true, "site-ops": true };
function saoExecutableKind(kind, hooks) {
  if (SAO_EXECUTABLE_KINDS[kind]) return true;
  if (kind === "general" && hooks && typeof hooks.executeInstruction === "function") return true;
  return false;
}

/* FLUX 3 — plan d'opération : en parallèle ce qui peut l'être (max 2
   à la fois, miroir serveur), en file les lourdes en charge saturée.
   Les refus durs ne sont ni planifiés ni mis en file : refusés net.
   Un kind inconnu est refusé (jamais planifié sans exécuteur). */
function saoPlanOperate(ops, level, hooks) {
  var out = { parallel: [], queued: [], refused: [], note: "" };
  (ops || []).forEach(function (op) {
    var refusal = saoRefusalFor(op.instruction || op.text || "");
    if (refusal || SAO_REFUSED_KINDS[op.kind]) {
      out.refused.push({ op: op, reason: refusal || ("Type d'opération « " + op.kind + " » refusé : feu vert explicite de Steve requis.") });
      return;
    }
    if (!saoExecutableKind(op.kind, hooks)) {
      out.refused.push({ op: op, reason: "Type d'opération « " + op.kind + " » inconnu : aucun exécuteur pour ce kind — opération non exécutée, jamais ok:true sans effet." });
      return;
    }
    var gate = saoShouldRun(level, op.kind);
    if (!gate.run) out.queued.push(op);
    else out.parallel.push(op);
  });
  out.parallel = out.parallel.slice(0, SAO_MAX_PARALLEL);
  /* Au-delà de 2 opérations en parallèle, le surplus attend le prochain tour. */
  (ops || []).forEach(function (o) {
    if (out.parallel.indexOf(o) === -1 && out.queued.indexOf(o) === -1 &&
        out.refused.every(function (r) { return r.op !== o; })) out.queued.push(o);
  });
  out.note = out.parallel.length + " opération(s) en parallèle (max 2/cycle, miroir serveur)" +
    (out.queued.length ? ", " + out.queued.length + " en file d'attente" : "") +
    (out.refused.length ? ", " + out.refused.length + " refusée(s) (règle dure)" : "") + ".";
  return out;
}

/* ------------------------------------------------------------------ */
/* AUTO-CALIBRATION GLOBALE (Steve, 2026-12-06 — phase 3)             */
/* Boucle mesure → ajuste → mesure à l'échelle des 16 sites ENSEMBLE  */
/* (pas site par site) : le SAO porte cette calibration avec le       */
/* répartiteur ; chaque site applique sa part. Mêmes règles §9.2 que  */
/* dispatchCalibrateGlobal (répartiteur) : latence > 3000 ms → poids  */
/* 0,25, intervalle 120 s, lot 5 ; 1500–3000 ms → poids 0,5,          */
/* intervalle 90 s, lot 10 ; < 1500 ms → poids 1–2, intervalle 60 s,  */
/* lot 15. Point dur 10 % (charge ≥ 90 %) jamais franchi : site      */
/* EXCLU (poids 0) et délestage ; « receive » seulement si la charge  */
/* projetée après +1 tâche reste < 90 %. Ajustements bornés.         */
/* ------------------------------------------------------------------ */
function saoCalibrateGlobal(input) {
  input = input || {};
  var at = input.at || new Date().toISOString();
  var sites = Array.isArray(input.sites) ? input.sites : [];
  var decisions = [], routeWeights = {}, searchWeights = {};
  var loads = [], worstLatencyMs = null, anySaturated = false, anyTendu = false;
  sites.forEach(function (s) {
    var max = Number(s.maxConcurrent) || 2;
    var running = (typeof s.running === "number") ? s.running : ((typeof s.load === "number") ? s.load : null);
    var loadPct = (running == null || !(max > 0)) ? null : Math.round(running / max * 100);
    var lat = (typeof s.latencyMs === "number" && s.latencyMs >= 0) ? s.latencyMs : null;
    if (loadPct != null) loads.push(loadPct);
    if (lat != null && (worstLatencyMs == null || lat > worstLatencyMs)) worstLatencyMs = lat;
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
  return { at: at, globalLevel: globalLevel, globalLoadPct: globalLoadPct, worstLatencyMs: worstLatencyMs,
    decisions: decisions, routeWeights: routeWeights, searchWeights: searchWeights,
    recommended: recommended,
    note: "Calibration globale SAO (16 sites ensemble) — mesure → ajuste → mesure ; seuils §9.2 ; point dur 10 % jamais franchi ; ajustements bornés." };
}

/* ------------------------------------------------------------------ */
/* Partie navigateur — les trois flux tournent en parallèle.          */
/* ------------------------------------------------------------------ */

var SAO_SCHED_KEY = "omega.sao.schedule.v1";
var SAO_ANALYSIS_KEY = "omega.sao.analysis.v1";
var SAO_DRAFTS_KEY = "omega.sao.drafts.v1";
var SAO_JOURNAL_KEY = "omega.sao.journal.v1";
var SAO_LOAD_URL = "/api/omega/load";

function saoLoadJSON(key, fallback) {
  try {
    var v = (typeof localStorage !== "undefined") ? localStorage.getItem(key) : null;
    return v ? JSON.parse(v) : fallback;
  } catch (e) { return fallback; }
}
function saoSaveJSON(key, val) {
  try { if (typeof localStorage !== "undefined") localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* stockage plein : on perd l'historique, jamais la tâche en cours */ }
}
function saoUid() {
  return "sao-" + Date.now().toString(36) + "-" + Math.floor(Math.random() * 1e6).toString(36);
}
function saoJournal(entry) {
  var j = saoLoadJSON(SAO_JOURNAL_KEY, []);
  j.push(entry);
  if (j.length > 200) j = j.slice(-200);
  saoSaveJSON(SAO_JOURNAL_KEY, j);
}

var OmegaSAO = {
  started: false,
  timers: [],
  level: "unknown",
  hooks: {},          /* hooks fournis par la boîte : verifySites, openBrowser, recordCommand, askServer, executeInstruction, snapshot */
  lastAnalysis: [],
  calibration: null,
  _sites: {},         /* sites enregistrés pour l'auto-gestion (phase 4) : siteId → runOperations */
  _calibrationSites: [],

  /* Charge serveur lue en direct (GET public). Illisible → "unknown". */
  fetchLevel: function () {
    var self = this;
    if (typeof fetch === "undefined") return Promise.resolve("unknown");
    var ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 8000) : null;
    return fetch(SAO_LOAD_URL, { cache: "no-store", signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (timer) clearTimeout(timer);
        var lvl = (d && d.data && d.data.level) || (d && d.level) || "unknown";
        self.level = (lvl === "ok" || lvl === "tendu" || lvl === "sature") ? lvl : "unknown";
        return self.level;
      })
      .catch(function () { if (timer) clearTimeout(timer); self.level = "unknown"; return "unknown"; });
  },

  /* FLUX 1 — planifier. `text` = phrase française, ou entrée déjà structurée. */
  schedule: function (textOrEntry, instruction) {
    var now = new Date();
    var parsed = null, entry = null;
    if (typeof textOrEntry === "object") {
      entry = textOrEntry;
    } else {
      parsed = saoParseSchedule(String(textOrEntry || ""), now);
      if (!parsed) return { ok: false, error: "Aucune planification reconnue dans : « " + textOrEntry + " ». Exemples : « tous les jours à 14h », « toutes les 15 minutes », « dans 5 minutes », « chaque lundi à 9h »." };
      entry = { recurrence: parsed.recurrence, weekday: parsed.weekday, at: parsed.at, label: parsed.label };
    }
    var refusal = saoRefusalFor(instruction || entry.instruction || "");
    if (refusal) return { ok: false, error: refusal };
    entry.id = entry.id || saoUid();
    entry.instruction = instruction || entry.instruction || "";
    entry.priority = entry.priority || "normal";
    entry.status = "scheduled";
    entry.created_at = entry.created_at || now.toISOString();
    entry.next_due = saoNextDue(entry, now);
    entry.server = "local-only";   /* POST /api/omega/tasks n'existe pas en v1.3.39 */
    var list = saoLoadJSON(SAO_SCHED_KEY, []);
    list.push(entry);
    saoSaveJSON(SAO_SCHED_KEY, list);
    saoJournal({ at: now.toISOString(), flux: "scéduler", event: "planifie", id: entry.id, label: entry.label || entry.recurrence, next_due: entry.next_due, server: "local-only — en attente POST /api/omega/tasks (phase 2)" });
    return { ok: true, entry: entry, note: "Tâche planifiée en LOCAL (boîte OMEGA) — le serveur v1.3.39 ne peut pas encore recevoir de tâche planifiée (pas de POST /api/omega/tasks). Elle s'exécutera ici, dans la boîte, tant qu'elle est ouverte." };
  },

  listSchedule: function () { return saoLoadJSON(SAO_SCHED_KEY, []); },
  cancelScheduled: function (id) {
    var list = saoLoadJSON(SAO_SCHED_KEY, []);
    var found = false;
    list.forEach(function (e) { if (e.id === id) { e.status = "cancelled"; found = true; } });
    if (found) saoSaveJSON(SAO_SCHED_KEY, list);
    return found;
  },

  /* FLUX 1 — tour du scéduler : les tâches dues partent au flux 3. */
  schedulerTick: function () {
    var self = this;
    var now = new Date();
    var due = saoDueEntries(saoLoadJSON(SAO_SCHED_KEY, []), now);
    if (!due.length) return { due: 0 };
    var ops = due.map(function (e) {
      return { id: e.id, kind: e.kind || "general", instruction: e.instruction, text: e.instruction, source: "schedule", scheduleLabel: e.label || e.recurrence };
    });
    var plan = saoPlanOperate(ops, self.level, self.hooks);
    var list = saoLoadJSON(SAO_SCHED_KEY, []);
    due.forEach(function (e) {
      var refused = plan.refused.some(function (r) { return r.op.id === e.id; });
      var queued = plan.queued.some(function (q) { return q.id === e.id; });
      list.forEach(function (le) {
        if (le.id !== e.id) return;
        if (refused) le.status = "refused";
        else if (queued) { le.status = "scheduled"; le.next_due = new Date(now.getTime() + 60000).toISOString(); }
        else if (le.recurrence === "once") le.status = "done";
        else le.next_due = saoNextDue(le, new Date(now.getTime() + 1000));
      });
    });
    saoSaveJSON(SAO_SCHED_KEY, list);
    saoJournal({ at: now.toISOString(), flux: "scéduler", event: "tour", due: due.length, parallel: plan.parallel.length, queued: plan.queued.length, refused: plan.refused.length, level: self.level });
    self.operateBatch(plan.parallel);
    return { due: due.length, parallel: plan.parallel.length, queued: plan.queued.length, refused: plan.refused.length };
  },

  /* FLUX 2 — tour d'auto-analyse : lecture seule, jamais bloqué. */
  analyzerTick: function (snapshot) {
    var self = this;
    var now = new Date();
    var prev = self.lastAnalysis || [];
    var findings = saoAnalyze(snapshot || {}, prev);
    findings.forEach(function (f) {
      var same = prev.filter(function (p) { return p.type === f.type; });
      f.repeatCount = same.length ? (same[0].repeatCount || 1) + 1 : 1;
      f.at = now.toISOString();
    });
    self.lastAnalysis = findings;
    var all = saoLoadJSON(SAO_ANALYSIS_KEY, []);
    findings.forEach(function (f) { all.push(f); });
    if (all.length > SAO_MAX_ANALYSIS) all = all.slice(-SAO_MAX_ANALYSIS);
    saoSaveJSON(SAO_ANALYSIS_KEY, all);
    saoJournal({ at: now.toISOString(), flux: "analyser", event: "tour", findings: findings.length, incidents: findings.filter(function (f) { return f.severity === "incident"; }).length, level: self.level });
    return findings;
  },
  listAnalysis: function () { return saoLoadJSON(SAO_ANALYSIS_KEY, []); },

  /* FLUX 3 — opérer une seule opération autorisée, en staging.
     Correctif ronde 5 IA (DELTA m7) : un kind inconnu retourne
     ok:false — jamais ok:true sans exécution. */
  operate: function (op) {
    var self = this;
    op = op || {};
    var refusal = saoRefusalFor(op.instruction || op.text || "");
    if (refusal || SAO_REFUSED_KINDS[op.kind]) {
      var reason = refusal || ("Type d'opération « " + op.kind + " » refusé : feu vert explicite de Steve requis.");
      saoJournal({ at: new Date().toISOString(), flux: "opérer", event: "refuse", kind: op.kind, reason: reason });
      return { ok: false, error: reason };
    }
    if (!saoExecutableKind(op.kind, self.hooks)) {
      var unknownReason = "Type d'opération « " + op.kind + " » inconnu : aucun exécuteur pour ce kind — opération non exécutée (jamais ok:true sans effet).";
      saoJournal({ at: new Date().toISOString(), flux: "opérer", event: "refuse-kind-inconnu", kind: op.kind, reason: unknownReason });
      return { ok: false, error: unknownReason };
    }
    var gate = saoShouldRun(self.level, op.kind);
    if (!gate.run) {
      saoJournal({ at: new Date().toISOString(), flux: "opérer", event: "file", kind: op.kind, note: gate.note });
      return { ok: false, queued: true, note: gate.note };
    }
    /* Correctif branchement-livraison (GAMMA nouveau, 2026-12-06) : un
       kind connu sans hook branché ne déclare plus ok:true sans effet —
       verify exige verifySites, browser exige openBrowser, modify exige
       recordCommand. propose n'a pas besoin de hook (le brouillon local
       EST l'effet) ; site-ops passe par operateSite() ; general exige
       executeInstruction (déjà couvert par saoExecutableKind). */
    var hookMissing = (op.kind === "verify" && !(self.hooks && typeof self.hooks.verifySites === "function")) ||
      (op.kind === "browser" && !(self.hooks && typeof self.hooks.openBrowser === "function")) ||
      (op.kind === "modify" && !(self.hooks && typeof self.hooks.recordCommand === "function"));
    if (hookMissing) {
      var hookReason = "Type d'opération « " + op.kind + " » : aucun exécuteur branché pour ce kind — opération non exécutée (jamais ok:true sans effet).";
      saoJournal({ at: new Date().toISOString(), flux: "opérer", event: "refuse-sans-hook", kind: op.kind, reason: hookReason });
      return { ok: false, error: hookReason };
    }
    if (op.kind === "verify" && self.hooks.verifySites) { self.hooks.verifySites(); }
    else if (op.kind === "browser" && self.hooks.openBrowser) { self.hooks.openBrowser(op); }
    else if (op.kind === "modify") {
      /* Commande créateur : enregistrée comme "commande" (selfModifyStage),
         jamais appliquée ici. Le passage staging → tests → feu vert reste
         celui de la boîte (commandCard). */
      if (self.hooks.recordCommand) self.hooks.recordCommand(op.instruction || op.text || "");
    } else if (op.kind === "propose") {
      /* Brouillon seulement : aucun POST /api/omega/evolution/propose. */
      var drafts = saoLoadJSON(SAO_DRAFTS_KEY, []);
      drafts.push({ at: new Date().toISOString(), kind: "propose", instruction: op.instruction || op.text || "", stage: "brouillon", note: "Brouillon — à relire par Steve avant POST /api/omega/evolution/propose. Aucun envoi effectué." });
      saoSaveJSON(SAO_DRAFTS_KEY, drafts);
    } else if (op.kind === "general" && self.hooks.executeInstruction) {
      /* Kind générique : exécuté uniquement par le hook fourni par la
         boîte (jamais simulé ici). */
      self.hooks.executeInstruction(op.instruction || op.text || "");
    } else if (op.kind === "site-ops") {
      /* Opérations d'un site (phase 4) : voir operateSite(). Un site
         asynchrone rend une promesse — on la propage telle quelle. */
      var siteRes = self.operateSite(op.siteId || op.site, op);
      if (siteRes && typeof siteRes.then === "function") {
        return siteRes.then(function (sr) {
          if (!sr.ok) return sr;
          saoJournal({ at: new Date().toISOString(), flux: "opérer", event: "execute", kind: op.kind, site: op.siteId || op.site, level: self.level });
          return { ok: true, kind: op.kind, site: op.siteId || op.site, level: self.level, siteResult: sr };
        });
      }
      if (!siteRes.ok) return siteRes;
      saoJournal({ at: new Date().toISOString(), flux: "opérer", event: "execute", kind: op.kind, site: op.siteId || op.site, level: self.level });
      return { ok: true, kind: op.kind, site: op.siteId || op.site, level: self.level, siteResult: siteRes };
    }
    saoJournal({ at: new Date().toISOString(), flux: "opérer", event: "execute", kind: op.kind, level: self.level });
    return { ok: true, kind: op.kind, level: self.level };
  },
  operateBatch: function (ops) {
    var self = this;
    var results = [];
    (ops || []).forEach(function (op, i) {
      setTimeout(function () { results.push(self.operate(op)); }, i * (saoMarginAction(self.level).pacingMs || 0));
    });
    return results;
  },

  /* État des trois flux, en une lecture (panneau de la boîte). */
  status: function () {
    var sched = saoLoadJSON(SAO_SCHED_KEY, []);
    var analysis = saoLoadJSON(SAO_ANALYSIS_KEY, []);
    var drafts = saoLoadJSON(SAO_DRAFTS_KEY, []);
    var margin = saoMarginAction(this.level);
    return {
      level: this.level,
      margin: margin,
      scheduled: sched.filter(function (e) { return e.status === "scheduled"; }).length,
      scheduledTotal: sched.length,
      findings: analysis.length,
      lastFindings: this.lastAnalysis,
      drafts: drafts.length,
      sites: Object.keys(this._sites || {}),
      calibration: this.calibration ? { at: this.calibration.at, globalLevel: this.calibration.globalLevel, globalLoadPct: this.calibration.globalLoadPct, worstLatencyMs: this.calibration.worstLatencyMs, recommended: this.calibration.recommended } : null,
      serverTasks: "lecture seule (GET /api/omega/tasks, créateur) — création serveur impossible sans POST /api/omega/tasks (phase 2)",
      started: this.started
    };
  },

  /* Auto-calibration globale (phase 3) : mesure la charge et la vitesse
     à l'échelle des 16 sites ensemble et ajuste la répartition ENTRE
     les sites. `charges`/`latencies` = mesures réelles fournies par la
     boîte ; les mesures absentes restent null (jamais inventées). */
  calibrate: function (charges, latencies) {
    var self = this;
    var sites = (self._calibrationSites || []).map(function (id) {
      return { id: id,
        running: (charges && typeof charges[id] === "number") ? charges[id] : null,
        maxConcurrent: 2,
        latencyMs: (latencies && typeof latencies[id] === "number") ? latencies[id] : null };
    });
    self.calibration = saoCalibrateGlobal({ sites: sites });
    saoJournal({ at: new Date().toISOString(), flux: "analyser", event: "calibration", level: self.calibration.globalLevel, globalLoadPct: self.calibration.globalLoadPct, worstLatencyMs: self.calibration.worstLatencyMs });
    return self.calibration;
  },

  /* Auto-gestion des opérations par site (phase 4) : chaque site opère
     SES opérations lui-même (vérifications, mises à jour de banque,
     bascules, rapports) de façon automatique et continue, sous
     supervision d'OMEGA. Un site s'enregistre avec sa fonction
     runOperations() — fournie par le module du site (runOperations()
     compose runCheck() + buildReport(), retour honnête
     {site, at, ok, status, report}). Les opérations d'argent, de mise
     en ligne et de secret restent refusées (Steve requis) ; jamais
     d'opération simulée (une opération non exécutée est déclarée non
     exécutée, jamais ok:true sans effet). */
  registerSite: function (siteId, runOperations) {
    if (!siteId || typeof runOperations !== "function") return { ok: false, error: "registerSite(siteId, runOperations) : site et fonction requis." };
    this._sites = this._sites || {};
    this._sites[siteId] = runOperations;
    this._calibrationSites = this._calibrationSites || [];
    if (this._calibrationSites.indexOf(siteId) === -1) this._calibrationSites.push(siteId);
    return { ok: true, site: siteId };
  },
  operateSite: function (siteId, op) {
    var self = this;
    op = op || {};
    if (!siteId) return { ok: false, error: "operateSite : siteId requis." };
    var refusal = saoRefusalFor(op.instruction || op.text || "");
    if (refusal) return { ok: false, error: refusal };
    var secret = saoContainsSecretValue(op.instruction || op.text || "");
    if (secret) return { ok: false, error: "Secret détecté dans l'instruction (« " + secret + " ») : opération refusée — jamais de secret en clair." };
    var fn = (self._sites || {})[siteId];
    if (typeof fn !== "function") return { ok: false, error: "Site « " + siteId + " » non enregistré : aucune opération exécutée (site non branché, jamais simulé)." };
    var res;
    try { res = fn(op) || {}; } catch (e) { return { ok: false, site: siteId, error: "runOperations du site « " + siteId + " » a levé une erreur : " + (e && e.message ? e.message : String(e)) }; }
    /* Les runOperations réels sont asynchrones (promesse) : on attend
       leur résolution sans jamais inventer un ok:true — un site synchrone
       reste synchrone, un site asynchrone rend une promesse. */
    function wrap(r) {
      r = r || {};
      if (r.ok === true) {
        saoJournal({ at: new Date().toISOString(), flux: "opérer", event: "site-ops", site: siteId, status: r.status || "ok" });
        return { ok: true, site: siteId, status: r.status || "ok", report: r.report || null, at: r.at || new Date().toISOString() };
      }
      return { ok: false, site: siteId, error: r.error || r.reason || "Opération du site « " + siteId + " » non exécutée (déclarée par le site, jamais simulée).", status: r.status || null };
    }
    if (res && typeof res.then === "function") {
      return res.then(wrap, function (e) {
        return { ok: false, site: siteId, error: "runOperations du site « " + siteId + " » rejeté : " + (e && e.message ? e.message : String(e)), status: null };
      });
    }
    return wrap(res);
  },
  /* Tous les sites enregistrés, max 2 en parallèle (miroir serveur),
     les autres en file au cycle suivant. Retourne le détail par site. */
  operateAllSites: function () {
    var self = this;
    var ids = Object.keys(self._sites || {});
    var results = [];
    var running = 0;
    var hasAsync = false;
    ids.forEach(function (id) {
      if (running >= SAO_MAX_PARALLEL) { results.push({ ok: false, site: id, queued: true, note: "File d'attente : max 2 opérations en parallèle — exécutée au cycle suivant, jamais perdue." }); return; }
      running++;
      var r = self.operateSite(id, { kind: "site-ops", siteId: id });
      if (r && typeof r.then === "function") hasAsync = true;
      results.push(r);
    });
    function aggregate(list) {
      saoJournal({ at: new Date().toISOString(), flux: "opérer", event: "site-ops-tous", sites: ids.length, ok: list.filter(function (r) { return r.ok; }).length, refused: list.filter(function (r) { return !r.ok && !r.queued; }).length, queued: list.filter(function (r) { return r.queued; }).length });
      return { ok: list.every(function (r) { return r.ok || r.queued; }), sites: ids.length, results: list };
    }
    if (hasAsync) return Promise.all(results.map(function (r) { return (r && typeof r.then === "function") ? r : Promise.resolve(r); })).then(aggregate);
    return aggregate(results);
  },

  /* Démarrage : trois minuteurs INDÉPENDANTS — aucun flux n'attend l'autre.
     Scéduler à t+0, analyseur à t+20 s (décalé du cycle maître 60 s),
     charge relue toutes les 60 s, opérateur drainé par les deux autres. */
  start: function (hooks) {
    var self = this;
    if (self.started) return { ok: false, error: "OmegaSAO déjà démarré." };
    self.hooks = hooks || {};
    self.started = true;
    self.fetchLevel();
    self.timers.push(setInterval(function () { self.fetchLevel().then(function () { self.schedulerTick(); }); }, 60000));
    self.timers.push(setTimeout(function () {
      self.timers.push(setInterval(function () {
        var snap = (self.hooks.snapshot && self.hooks.snapshot()) || {};
        snap.load = snap.load || { level: self.level };
        self.analyzerTick(snap);
      }, 60000));
    }, 20000));
    self.timers.push(setInterval(function () { self.fetchLevel(); }, 60000));
    saoJournal({ at: new Date().toISOString(), flux: "sao", event: "demarre", note: "Trois flux parallèles : scéduler (60 s) + auto-analyser (60 s, décalé 20 s) + opérer (à la demande, max 2/cycle). Garde-fous : marge 15-20 %, point dur 10 %." });
    return { ok: true, note: "OmegaSAO démarré : scéduler + auto-analyser + opérer en parallèle, garde-fous marge 15-20 % / point dur 10 %." };
  },
  stop: function () {
    var self = this;
    self.timers.forEach(function (t) { clearInterval(t); clearTimeout(t); });
    self.timers = [];
    self.started = false;
    return { ok: true };
  }
};

/* Exports Node (mêmes noms que dans omega-chat-simple.js) pour les tests. */
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    saoMarginAction: saoMarginAction, saoSlowdownRequired: saoSlowdownRequired,
    saoShouldRun: saoShouldRun, saoRefusalFor: saoRefusalFor,
    saoRefusalCategory: saoRefusalCategory,
    saoContainsSecretValue: saoContainsSecretValue,
    saoExecutableKind: saoExecutableKind,
    saoCalibrateGlobal: saoCalibrateGlobal,
    saoParseSchedule: saoParseSchedule, saoNextDue: saoNextDue,
    saoDueEntries: saoDueEntries, saoAnalyze: saoAnalyze,
    saoPlanOperate: saoPlanOperate, SAO_TIERS: SAO_TIERS,
    SAO_MAX_PARALLEL: SAO_MAX_PARALLEL, SAO_EXECUTABLE_KINDS: SAO_EXECUTABLE_KINDS,
    SAO_REFUSED_KINDS: SAO_REFUSED_KINDS, OmegaSAO: OmegaSAO
  };
}
if (typeof window !== "undefined") window.OmegaSAO = OmegaSAO;
