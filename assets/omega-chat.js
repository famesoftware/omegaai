"use strict";
/* OMEGA Chat v1 — assistant conversationnel (OMEGA Test Lab, staging).
   Parle à OMEGA comme à Kit : questions, tâches confiées, délégation visible
   aux 5 assistants (ALPHA/BETA/GAMMA/DELTA/EPSILON), approbation avant toute
   modification. Réel seulement : rien n'est exécuté sans passer par le
   serveur Cloudflare, et rien d'irréversible n'est fait ici.
   Règle de gouvernance (Steve, 2026-12-05) : toute modification passe par
   Steve seul ; seule exception, les correctifs de bugs (staging, testés,
   signalés après coup). En v1, aucune écriture n'est branchée : les
   approbations sont enregistrées en local et l'exécution arrive en phase 2.
   Chargement différé : omegaWatchDeferred("chat", "assets/omega-chat.js",
   document.getElementById("sec-chat")). */
(function () {
  var SERVER = (window.Fame && Fame.SERVER) || "https://fame-server.thastevefame.workers.dev";
  var ASK_URL = SERVER + "/api/omega/ask";
  var IMG_URL = SERVER + "/api/omega/image/generate";
  var VOICE_URL = SERVER + "/api/omega/voice/synthesize";
  var EVAL_URL = SERVER + "/api/omega/evaluate";
  var QUOTES_URL = SERVER + "/api/quotes";
  var CAPS_URL = SERVER + "/api/omega/capabilities";
  var HEALTH_URL = SERVER + "/api/health";
  var HIST_KEY = "omega.chat.v1";
  var APPR_KEY = "omega.approvals.v1";
  var LANG_KEY = "omega.chat.lang.v1";
  var MAX_HIST = 50;
  var MAX_ASK_PER_MSG = 5;

  /* ------------------------------------------------------------------ */
  /* Textes FR / EN (le chat seulement ; le reste de la page reste FR).  */
  /* ------------------------------------------------------------------ */
  var I18N = {
    fr: {
      sub: "Confie une tâche à OMEGA comme tu le ferais avec Kit : il répond, délègue aux 5 assistants quand la tâche se divise, et te montre ce qu'il fait. Réel ou rien — ce qui n'existe pas encore est dit clairement, jamais simulé.",
      statusChecking: "Vérification du serveur…",
      statusLive: "Questions en direct (llama-3.3-70b) · Secours Gemini : non configuré — pose la clé GEMINI_API_KEY pour de meilleures réponses.",
      statusLiveGemini: "Questions en direct (llama-3.3-70b) · Secours Gemini configuré.",
      statusQuota: "Quota quotidien Workers AI épuisé — les questions reprendront demain (secours Gemini : non configuré).",
      statusQuotaGemini: "Quota quotidien Workers AI épuisé — secours Gemini actif.",
      statusNoAsk: "Questions indisponibles pour l'instant (serveur injoignable ou capacité ask non annoncée).",
      send: "Envoyer à OMEGA",
      loading: "Chargement du chat…",
      thinking: "OMEGA réfléchit…",
      placeholder: "Ex. : Vérifie l'état des 6 applis et prépare une image pour le portail…",
      clear: "Effacer l'historique",
      cleared: "Historique effacé.",
      you: "Toi",
      omega: "OMEGA",
      listen: "Écouter la réponse (voix du navigateur)",
      noVoice: "Ton navigateur ne fournit pas de synthèse vocale : la lecture à voix haute n'est pas possible sur cet appareil.",
      planTitle: "Plan de délégation",
      stepPending: "en attente",
      stepRunning: "en cours…",
      stepDone: "terminé",
      stepFailed: "échoué",
      approvalTitle: "Modification proposée — approbation de Steve requise",
      approvalText: "Cette action modifierait quelque chose (appli, portail, contenu ou réglage). Par ta règle, seul Steve peut l'approuver — personne d'autre. En v1, l'approbation est enregistrée ici ; l'exécution arrive avec la phase 2 (outils d'écriture).",
      approve: "Approuver — Steve seul",
      refuse: "Refuser",
      approved: "Approuvé par Steve — enregistré. Exécution à la phase 2.",
      refused: "Refusé — aucune modification ne sera faite.",
      bugfixTitle: "Correctif de bug — application directe autorisée",
      bugfixText: "Par ta règle, les corrections de bugs ne demandent pas d'approbation : OMEGA peut les appliquer directement en staging, les tester, puis te les signaler. En v1, le correctif est préparé ci-dessous (diagnostic + fiche) ; l'application en staging arrive avec la phase 2.",
      bugfixReady: "Correctif préparé — application en staging à la phase 2, testé, puis signalé à Steve.",
      mp3Title: "Voix serveur MP3 — confirmation requise",
      mp3Text: "Le MP3 serveur coûte 0,02 $ / 1 000 caractères (voix Deepgram Aura). Confirme pour générer le fichier.",
      confirm: "Confirmer",
      cancel: "Annuler",
      mp3Cancelled: "Annulé — aucun MP3 généré, aucun coût.",
      summary: "Résumé",
      errNetwork: "Serveur Cloudflare injoignable. Vérifie ta connexion, puis réessaie.",
      errQuota: "Quota quotidien épuisé — les questions reprendront demain.",
      errRate: "Trop de questions d'un coup (limite : 30 appels / 10 min). Réessaie dans un instant.",
      errEmpty: "Le modèle n'a renvoyé aucune réponse.",
      errHttp: "Le serveur a répondu une erreur (HTTP ",
      errNoAnswer: "OMEGA n'a pas pu répondre.",
      govNote: "Gouvernance : toute modification passe par Steve seul — sauf les correctifs de bugs (staging, testés, signalés après coup).",
      limitsTitle: "Limites honnêtes de cette version",
      askFirst: "Pose d'abord une question pour démarrer la conversation.",
      sugState: "Vérifie l'état des 6 applis",
      sugMarkets: "Comment se portent les marchés ?",
      sugImage: "Génère une image : un phare rouge au coucher du soleil",
      sugEval: "Évalue le produit OMEGA AI",
      stepAsk: "Question / recherche",
      stepImage: "Image",
      stepVoice: "Lecture à voix haute",
      stepMp3: "Voix serveur MP3",
      stepQuotes: "Cours des marchés",
      stepEval: "Évaluation du produit",
      stepDiag: "Diagnostic du serveur",
      stepDraft: "Préparation de la modification",
      stepDiagnose: "Diagnostic du bug",
      quotesEmpty: "Aucun cours reçu du serveur.",
      diagOk: "Santé, capacités et marchés vérifiés en direct.",
      diagFail: "Diagnostic incomplet — voir le détail par ligne."
    },
    en: {
      sub: "Give OMEGA a task the way you would with Kit: it answers, delegates to the 5 assistants when the task splits, and shows you what it does. Real or nothing — whatever does not exist yet is stated clearly, never simulated.",
      statusChecking: "Checking the server…",
      statusLive: "Live questions (llama-3.3-70b) · Gemini fallback: not configured — set the GEMINI_API_KEY secret for better answers.",
      statusLiveGemini: "Live questions (llama-3.3-70b) · Gemini fallback configured.",
      statusQuota: "Daily Workers AI quota exhausted — questions resume tomorrow (Gemini fallback: not configured).",
      statusQuotaGemini: "Daily Workers AI quota exhausted — Gemini fallback active.",
      statusNoAsk: "Questions unavailable right now (server unreachable or ask capability not announced).",
      send: "Send to OMEGA",
      loading: "Loading the chat…",
      thinking: "OMEGA is thinking…",
      placeholder: "E.g.: Check the state of the 6 apps and prepare an image for the portal…",
      clear: "Clear history",
      cleared: "History cleared.",
      you: "You",
      omega: "OMEGA",
      listen: "Listen to the answer (browser voice)",
      noVoice: "Your browser provides no speech synthesis: reading aloud is not possible on this device.",
      planTitle: "Delegation plan",
      stepPending: "pending",
      stepRunning: "running…",
      stepDone: "done",
      stepFailed: "failed",
      approvalTitle: "Proposed change — Steve's approval required",
      approvalText: "This action would change something (app, portal, content or setting). By your rule, only Steve can approve it — nobody else. In v1, the approval is recorded here; execution comes with phase 2 (write tools).",
      approve: "Approve — Steve only",
      refuse: "Decline",
      approved: "Approved by Steve — recorded. Execution in phase 2.",
      refused: "Declined — nothing will be changed.",
      bugfixTitle: "Bug fix — direct application allowed",
      bugfixText: "By your rule, bug fixes need no approval: OMEGA may apply them directly in staging, test them, then report them to you. In v1, the fix is prepared below (diagnosis + fix sheet); applying it in staging comes with phase 2.",
      bugfixReady: "Fix prepared — to be applied in staging in phase 2, tested, then reported to Steve.",
      mp3Title: "Server MP3 voice — confirmation required",
      mp3Text: "Server MP3 costs $0.02 / 1,000 characters (Deepgram Aura voice). Confirm to generate the file.",
      confirm: "Confirm",
      cancel: "Cancel",
      mp3Cancelled: "Cancelled — no MP3 generated, no cost.",
      summary: "Summary",
      errNetwork: "Cloudflare server unreachable. Check your connection, then try again.",
      errQuota: "Daily quota exhausted — questions resume tomorrow.",
      errRate: "Too many questions at once (limit: 30 calls / 10 min). Try again in a moment.",
      errEmpty: "The model returned no answer.",
      errHttp: "The server returned an error (HTTP ",
      errNoAnswer: "OMEGA could not answer.",
      govNote: "Governance: every change goes through Steve alone — except bug fixes (staging, tested, reported afterwards).",
      limitsTitle: "Honest limits of this version",
      askFirst: "Ask a first question to start the conversation.",
      sugState: "Check the state of the 6 apps",
      sugMarkets: "How are the markets doing?",
      sugImage: "Generate an image: a red lighthouse at sunset",
      sugEval: "Evaluate the OMEGA AI product",
      stepAsk: "Question / research",
      stepImage: "Image",
      stepVoice: "Read aloud",
      stepMp3: "Server MP3 voice",
      stepQuotes: "Market prices",
      stepEval: "Product evaluation",
      stepDiag: "Server diagnostics",
      stepDraft: "Preparing the change",
      stepDiagnose: "Bug diagnosis",
      quotesEmpty: "No prices received from the server.",
      diagOk: "Health, capabilities and markets checked live.",
      diagFail: "Diagnostics incomplete — see each line for detail."
    }
  };

  /* Prompt système envoyé au serveur avec chaque question (le serveur
     ajoute le sien devant : français, réel, jamais « simulation »). */
  var SYSTEM_FR = "Tu es OMEGA AI, l'assistant conversationnel de Steve et le maître de l'écosystème Fame Software (Relay, MarketPulse, Business Ultimum, OMEGA AI, Bunkers OS Zeta, WB1, portails The Fame Corporation, R3R Production, Steve Fame). Tu réponds comme un assistant personnel : direct, concis, honnête. Règles : réel seulement — ne jamais inventer un succès, un chiffre ou une capacité ; si tu ne sais pas ou si une capacité manque, dis-le clairement. Tu délègues aux 5 assistants (ALPHA recherche, BETA images, GAMMA voix, DELTA marchés, EPSILON tests) quand une tâche se divise. Tu ne modifies jamais rien sans l'approbation de Steve seul — seule exception : les corrections de bugs, applicables directement en staging, testées, puis signalées à Steve. Tu ne demandes jamais de clé API ni de mot de passe. Tu ne chantes pas et tu n'imites aucune voix.";
  var SYSTEM_EN = "You are OMEGA AI, Steve's conversational assistant and the master of the Fame Software ecosystem (Relay, MarketPulse, Business Ultimum, OMEGA AI, Bunkers OS Zeta, WB1, The Fame Corporation, R3R Production and Steve Fame portals). Answer like a personal assistant: direct, concise, honest. Rules: real only — never invent a success, a number or a capability; if you do not know, or a capability is missing, say so clearly. Delegate to the 5 assistants (ALPHA research, BETA images, GAMMA voice, DELTA markets, EPSILON tests) when a task splits. Never change anything without Steve's approval alone — only exception: bug fixes, applied directly in staging, tested, then reported to Steve. Never ask for an API key or a password. You do not sing and you never imitate a voice. Answer in English.";

  /* ------------------------------------------------------------------ */
  /* Utilitaires.                                                        */
  /* ------------------------------------------------------------------ */
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    if (window.Fame && Fame.esc) return Fame.esc(s);
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function storeGet(key) {
    try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : null; } catch (e) { return null; }
  }
  function storeSet(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* stockage indisponible : le chat continue sans mémoire */ }
  }
  function postJSON(url, body, ms) {
    var ctrl = ("AbortController" in window) ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, ms || 8000) : null;
    return fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) {
        if (timer) clearTimeout(timer);
        var ct = r.headers.get("content-type") || "";
        if (ct.indexOf("audio") === 0 || ct.indexOf("image") === 0) return r.blob().then(function (b) { return { ok: r.ok, blob: b, status: r.status }; });
        return r.json().catch(function () { return null; }).then(function (d) { return { ok: r.ok, data: d, status: r.status }; });
      })
      .catch(function (e) { if (timer) clearTimeout(timer); throw e; });
  }
  function isInvalidFormat(d) { return d && typeof d.error === "string" && d.error.indexOf("invalid_") === 0; }
  /* Mêmes 3 formes que la console (prompt, messages, research) : le
     serveur accepte prompt ou messages ; on réessaie en cas de invalid_*. */
  function tryShapes(url, shapes) {
    var i = 0, last = null, lastStatus = 0;
    function next() {
      if (i >= shapes.length) return Promise.resolve({ ok: false, data: last, status: lastStatus });
      return postJSON(url, shapes[i++]).then(function (r) {
        last = r.data; lastStatus = r.status;
        if (r.blob) return r;
        return isInvalidFormat(r.data) ? next() : r;
      });
    }
    return next();
  }
  function pickAnswer(d) {
    if (!d) return null;
    if (typeof d === "string") return { text: d, sources: [] };
    var keys = ["answer", "text", "response", "reply", "content", "output", "result", "message"], k;
    for (k = 0; k < keys.length; k++) {
      var v = d[keys[k]];
      if (typeof v === "string" && v.trim()) {
        var s = d.sources || d.citations || d.links || [];
        return { text: v, sources: Array.isArray(s) ? s : [] };
      }
      if (v && typeof v === "object") { var inner = pickAnswer(v); if (inner) return inner; }
    }
    return d.data ? pickAnswer(d.data) : null;
  }
  function failReason(res, t) {
    var d = (res && res.data) || {};
    if (res && res.status === 429) return t.errRate;
    if (res && res.status === 502 && d.error === "ai_unavailable") return t.errQuota;
    if (d.message && typeof d.message === "string") return d.message;
    if (d.error && typeof d.error === "string") return d.error;
    return res && res.status ? t.errHttp + res.status + ")." : t.errNoAnswer;
  }

  /* ------------------------------------------------------------------ */
  /* Classification (déterministe, côté client — aucune IA requise).      */
  /* ------------------------------------------------------------------ */
  var BUG_RE = /\b(bug|bogue|plant[eae]|cass[eé]|ne fonctionne pas|ne marche pas|erreur|[\w]*[ée]choue|injoignable|ne s'affiche pas|ne s'ouvre pas|ne répond pas|broken|doesn'?t work|fails?|error|crash)\b/i;
  var MODIFY_RE = /\b(pouss\w*|publi\w*|d[ée]ploy\w*|envoy\w*|envoie|pay\w*|paiement|command\w*|achet\w*|supprim\w*|effac\w*|modifi\w*|chang\w*|mettre à jour|mets à jour|t[ée]l[ée]vers\w*|cr[ée]er|transf[ée]r\w*|push|publish|deploy|send|pay|buy|delete|remove|update|upload|create|transfer)\b/i;
  var IMG_RE = /\b(image|images|dessine|g[ée]n[èe]re une image|pochette|visuel|photo|picture|draw|generate (an? )?image|illustration)\b/i;
  var VOICE_RE = /\b(lis|dis(-moi)? à voix haute|voix|écouter|audio|mp3|fichier audio|voice|read (aloud|it)|listen|speak)\b/i;
  var MP3_RE = /\b(mp3|fichier audio)\b/i;
  var MARKET_RE = /\b(march[ée]s?|cours|bourse|s&p|nasdaq|or\b|bitcoin|\bbtc\b|\beth\b|devise|dollar|action|market|stock|price|gold)\b/i;
  var EVAL_RE = /\b(teste?r?|test|evalu\w*|verifi\w*|diagnostic|evaluate|check|diagnos)\b/i;
  var ASK_RE = /\b(explique|qu'est-ce|comment|pourquoi|r[ée]sum\w*|recherche|compare|analyser?|analyse|explain|what|how|why|summar\w*|search)\b/i;

  /* Normalisation sans accents pour les tests : en JS, \b est ASCII, donc
     un mot qui commence par une lettre accentuée (« Évalue… ») ne passe
     jamais un \b initial. On teste les motifs sur la forme normalisée. */
  function norm(s) {
    try { return String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }
    catch (e) { return String(s).toLowerCase(); }
  }
  function classify(text) {
    var n = norm(text);
    var isBug = BUG_RE.test(n);
    var isModify = MODIFY_RE.test(n) && !isBug;
    var steps = [];
    var asked = 0;
    function addAsk(prompt, label) {
      if (asked >= MAX_ASK_PER_MSG) return;
      asked++;
      steps.push({ as: "ALPHA", kind: "ask", label: label, prompt: prompt });
    }
    if (IMG_RE.test(n)) {
      var desc = text.replace(/^(g[ée]n[èe]re|dessine|cr[ée]e)\s+(une?|des?)\s+images?\s*:?\s*/i, "").trim() || text;
      steps.push({ as: "BETA", kind: "image", label: "image", prompt: desc });
    }
    if (MARKET_RE.test(n)) steps.push({ as: "DELTA", kind: "quotes", label: "quotes", prompt: text });
    if (EVAL_RE.test(n)) {
      if (/verifie|diagnostic|teste?r?|test\b|check|diagnos/i.test(n)) steps.push({ as: "EPSILON", kind: "diag", label: "diag", prompt: text });
      else steps.push({ as: "EPSILON", kind: "eval", label: "eval", prompt: text });
    }
    if (VOICE_RE.test(n)) {
      steps.push({ as: "GAMMA", kind: MP3_RE.test(n) ? "mp3" : "voice", label: MP3_RE.test(n) ? "mp3" : "voice", prompt: text });
    }
    if (isBug) {
      addAsk("Analyse ce bug signalé par Steve et propose un correctif précis (fichier, cause, changement) : " + text, "diagnose");
      steps.push({ as: "EPSILON", kind: "diag", label: "diag", prompt: text });
    } else if (isModify) {
      addAsk("Prépare un plan de modification précis pour cette demande de Steve (quoi changer, où, dans quel ordre, risques) — sans rien exécuter : " + text, "draft");
    }
    if (steps.length === 0 || ASK_RE.test(n)) addAsk(text, "ask");
    if (steps.length === 0) addAsk(text, "ask");
    return { steps: steps, needsApproval: isModify, isBugfix: isBug };
  }

  /* ------------------------------------------------------------------ */
  /* État + rendu.                                                       */
  /* ------------------------------------------------------------------ */
  var lang = "fr";
  var T = I18N.fr;
  var askLive = false;
  var askCallsThisMsg = 0;

  function t(key) { return T[key] || I18N.fr[key] || key; }
  function setLang(l) {
    lang = (l === "en") ? "en" : "fr";
    T = I18N[lang];
    storeSet(LANG_KEY, lang);
    var fr = $("omegaChatLangFr"), en = $("omegaChatLangEn");
    if (fr) fr.setAttribute("aria-pressed", lang === "fr" ? "true" : "false");
    if (en) en.setAttribute("aria-pressed", lang === "en" ? "true" : "false");
    var sub = document.querySelector("#sec-chat [data-i18n='chat-sub']");
    if (sub) sub.textContent = T.sub;
    var ph = $("omegaChatInput");
    if (ph) ph.placeholder = T.placeholder;
    var send = $("omegaChatSend");
    if (send && !send.disabled) send.textContent = T.send;
    var clr = $("omegaChatClear");
    if (clr) clr.textContent = T.clear;
    var gov = document.querySelector("#sec-chat [data-i18n='gov-note']");
    if (gov) gov.textContent = T.govNote;
    document.querySelectorAll("#omegaChatChips [data-chat-suggest]").forEach(function (b) {
      b.textContent = T[b.getAttribute("data-chat-suggest")] || b.textContent;
    });
    checkCaps();
  }
  function systemPrompt() { return lang === "en" ? SYSTEM_EN : SYSTEM_FR; }
  function langSuffix(text) { return lang === "en" ? text + " (Answer in English.)" : text; }

  function logEl() { return $("omegaChatLog"); }
  function bubble(who, text, opts) {
    var log = logEl();
    if (!log) return null;
    var div = document.createElement("div");
    div.className = "bubble " + (who === "user" ? "user" : "omega");
    var whoLabel = who === "user" ? t("you") : (opts && opts.as ? "OMEGA · " + opts.as : t("omega"));
    div.innerHTML = '<div class="who">' + esc(whoLabel) + '</div><div class="body"></div>';
    div.querySelector(".body").textContent = text;
    if (opts && opts.sources && opts.sources.length) {
      var s = document.createElement("div");
      s.className = "sources";
      s.innerHTML = "<b>Sources</b>";
      opts.sources.forEach(function (src) {
        var u = typeof src === "string" ? src : (src.url || src.link || src.title || "");
        if (!u) return;
        var a = document.createElement("a");
        a.href = /^https?:\/\//.test(u) ? u : "#";
        a.target = "_blank"; a.rel = "noopener";
        a.textContent = typeof src === "string" ? src : (src.title || src.url || src.link);
        s.appendChild(a);
      });
      div.appendChild(s);
    }
    if (who === "omega" && text && text !== "…") {
      var listen = document.createElement("button");
      listen.type = "button";
      listen.className = "btn small";
      listen.style.marginTop = "8px";
      listen.textContent = t("listen");
      listen.addEventListener("click", function () { speak(text); });
      div.appendChild(listen);
    }
    log.appendChild(div);
    div.scrollIntoView({ behavior: "smooth", block: "nearest" });
    return div;
  }
  function thinkingBubble() {
    var log = logEl();
    if (!log) return null;
    var div = document.createElement("div");
    div.className = "bubble omega";
    div.innerHTML = '<div class="who">' + esc(t("omega")) + '</div><div class="body thinking">' + esc(t("thinking")) + '</div>';
    log.appendChild(div);
    div.scrollIntoView({ behavior: "smooth", block: "nearest" });
    return div;
  }
  function speak(text) {
    if (!("speechSynthesis" in window)) { showChatMsg(t("noVoice"), "err"); return false; }
    try {
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(String(text).replace(/\s+/g, " ").trim().slice(0, 1000));
      u.lang = lang === "en" ? "en-CA" : "fr-CA";
      window.speechSynthesis.speak(u);
      return true;
    } catch (e) { showChatMsg(t("noVoice"), "err"); return false; }
  }
  function showChatMsg(text, kind) {
    var m = $("omegaChatMsg");
    if (!m) return;
    m.textContent = text;
    m.className = "msg show " + (kind || "info");
  }
  function hideChatMsg() {
    var m = $("omegaChatMsg");
    if (m) { m.textContent = ""; m.className = "msg"; }
  }

  /* Historique local. */
  function loadHistory() {
    var h = storeGet(HIST_KEY);
    return (h && Array.isArray(h.msgs)) ? h.msgs : [];
  }
  function saveHistory(msgs) { storeSet(HIST_KEY, { v: 1, msgs: msgs.slice(-MAX_HIST) }); }
  var history = loadHistory();
  function pushHistory(role, text, kind) {
    history.push({ r: role, t: text, at: Date.now(), kind: kind || "" });
    saveHistory(history);
  }
  function renderHistory() {
    var log = logEl();
    if (!log) return;
    log.replaceChildren();
    history.forEach(function (m) {
      if (m.r === "plan" || m.r === "approval" || m.r === "bugfix") return; /* les cartes ne sont pas rejouées */
      bubble(m.r, m.t, {});
    });
  }

  /* ------------------------------------------------------------------ */
  /* Cartes : plan de délégation, approbation, correctif, MP3.            */
  /* ------------------------------------------------------------------ */
  function planCard(steps) {
    var log = logEl();
    if (!log) return null;
    var card = document.createElement("div");
    card.className = "plan";
    var head = document.createElement("div");
    head.className = "plan-head";
    head.innerHTML = "<b>" + esc(t("planTitle")) + "</b> — " + esc(steps.map(function (s) { return s.as; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).join(" · "));
    card.appendChild(head);
    var list = document.createElement("ol");
    list.className = "plan-steps";
    steps.forEach(function (s, i) {
      var li = document.createElement("li");
      li.className = "plan-step";
      li.setAttribute("data-step", String(i));
      li.innerHTML = '<span class="plan-as">' + esc(s.as) + '</span> <span class="plan-label">' + esc(t("step" + s.label.charAt(0).toUpperCase() + s.label.slice(1)) || s.label) + '</span> <span class="plan-st" data-st="pending">' + esc(t("stepPending")) + '</span>';
      list.appendChild(li);
    });
    card.appendChild(list);
    log.appendChild(card);
    card.scrollIntoView({ behavior: "smooth", block: "nearest" });
    return card;
  }
  function setStep(card, i, state) {
    if (!card) return;
    var li = card.querySelector('[data-step="' + i + '"] .plan-st');
    if (!li) return;
    li.setAttribute("data-st", state);
    li.textContent = t(state === "pending" ? "stepPending" : state === "running" ? "stepRunning" : state === "done" ? "stepDone" : "stepFailed");
  }
  function approvalCard(text, onDecision) {
    var log = logEl();
    if (!log) return null;
    var card = document.createElement("div");
    card.className = "approval";
    card.innerHTML = '<b>' + esc(t("approvalTitle")) + '</b><p>' + esc(t("approvalText")) + '</p><p class="hint">« ' + esc(text) + ' »</p>';
    var row = document.createElement("div");
    row.className = "form-row";
    var ok = document.createElement("button");
    ok.type = "button"; ok.className = "btn primary"; ok.textContent = t("approve");
    var no = document.createElement("button");
    no.type = "button"; no.className = "btn"; no.textContent = t("refuse");
    ok.addEventListener("click", function () {
      ok.disabled = true; no.disabled = true;
      var rec = storeGet(APPR_KEY) || { v: 1, items: [] };
      rec.items.push({ text: text, at: Date.now(), decision: "approved", by: "Steve" });
      storeSet(APPR_KEY, rec);
      card.classList.add("decided");
      bubble("omega", t("approved"), {});
      pushHistory("omega", t("approved"), "approval");
      if (onDecision) onDecision(true);
    });
    no.addEventListener("click", function () {
      ok.disabled = true; no.disabled = true;
      var rec = storeGet(APPR_KEY) || { v: 1, items: [] };
      rec.items.push({ text: text, at: Date.now(), decision: "refused", by: "Steve" });
      storeSet(APPR_KEY, rec);
      card.classList.add("decided");
      bubble("omega", t("refused"), {});
      pushHistory("omega", t("refused"), "approval");
      if (onDecision) onDecision(false);
    });
    row.appendChild(ok); row.appendChild(no);
    card.appendChild(row);
    log.appendChild(card);
    card.scrollIntoView({ behavior: "smooth", block: "nearest" });
    return card;
  }
  function bugfixCard() {
    var log = logEl();
    if (!log) return null;
    var card = document.createElement("div");
    card.className = "bugfix";
    card.innerHTML = '<b>' + esc(t("bugfixTitle")) + '</b><p>' + esc(t("bugfixText")) + '</p><p class="hint">' + esc(t("bugfixReady")) + '</p>';
    log.appendChild(card);
    card.scrollIntoView({ behavior: "smooth", block: "nearest" });
    return card;
  }

  /* ------------------------------------------------------------------ */
  /* Exécution des étapes (vrais appels serveur, jamais simulés).        */
  /* ------------------------------------------------------------------ */
  function askStep(prompt, historyMsgs) {
    var msgs = [{ role: "system", content: systemPrompt() }];
    (historyMsgs || []).slice(-8).forEach(function (m) {
      if (m.r === "user" || m.r === "omega") msgs.push({ role: m.r === "user" ? "user" : "assistant", content: String(m.t).slice(0, 2000) });
    });
    msgs.push({ role: "user", content: langSuffix(prompt) });
    var shapes = [{ prompt: langSuffix(prompt) }, { messages: msgs }];
    return tryShapes(ASK_URL, shapes).then(function (res) {
      if (res.ok) {
        var a = pickAnswer(res.data);
        if (a) return { ok: true, text: a.text, sources: a.sources };
        return { ok: false, error: t("errEmpty") };
      }
      return { ok: false, error: failReason(res, T) };
    }).catch(function () { return { ok: false, error: t("errNetwork") }; });
  }
  function imageStep(prompt) {
    return tryShapes(IMG_URL, [{ prompt: prompt }]).then(function (res) {
      if (res.blob && res.blob.type.indexOf("image") === 0) {
        return { ok: true, blobUrl: URL.createObjectURL(res.blob) };
      }
      var d = res.data || {};
      var u = d.url || d.image || d.imageUrl || (d.data && (d.data.url || d.data.image));
      if (res.ok && typeof u === "string") return { ok: true, url: u };
      return { ok: false, error: failReason(res, T) };
    }).catch(function () { return { ok: false, error: t("errNetwork") }; });
  }
  function quotesStep() {
    function fmt(d) {
      if (!d || !d.quotes || !d.quotes.length) return { ok: false, error: t("quotesEmpty") };
      var lines = d.quotes.slice(0, 8).map(function (q) {
        var name = q.label || q.symbol || q.name || "?";
        var price = (q.price != null ? q.price : (q.value != null ? q.value : "?"));
        var chg = (q.changePercent != null ? q.changePercent : (q.change != null ? q.change : null));
        return name + " : " + price + (chg != null ? " (" + (chg > 0 ? "+" : "") + chg + " %)" : "");
      });
      return { ok: true, text: lines.join("\n") };
    }
    if (window.Fame && Fame.getQuotes) {
      return Fame.getQuotes().then(function (r) { return fmt(r.data); }).catch(function () { return { ok: false, error: t("errNetwork") }; });
    }
    return fetch(QUOTES_URL).then(function (r) { return r.json(); }).then(fmt).catch(function () { return { ok: false, error: t("errNetwork") }; });
  }
  function evalStep(product) {
    return tryShapes(EVAL_URL, [{ product: product }, { prompt: "Évalue ce produit : " + product }]).then(function (res) {
      if (res.ok) {
        var a = pickAnswer(res.data);
        if (a) return { ok: true, text: a.text };
        var e = res.data && (res.data.evaluation || res.data);
        return { ok: true, text: typeof e === "string" ? e : JSON.stringify(e) };
      }
      return { ok: false, error: failReason(res, T) };
    }).catch(function () { return { ok: false, error: t("errNetwork") }; });
  }
  function diagStep() {
    function timed(url) {
      var t0 = Date.now();
      return fetch(url).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, ms: Date.now() - t0, data: d, status: r.status }; }); })
        .catch(function () { return { ok: false, ms: Date.now() - t0, data: null, status: 0 }; });
    }
    return Promise.all([timed(HEALTH_URL), timed(CAPS_URL), timed(QUOTES_URL)]).then(function (r) {
      var lines = [
        "Santé du serveur : " + (r[0].ok ? "OK (HTTP " + r[0].status + ", " + r[0].ms + " ms)" : "échec (HTTP " + r[0].status + ")"),
        "Capacités OMEGA : " + (r[1].ok && r[1].data && r[1].data.capabilities ? Object.keys(r[1].data.capabilities).length + " capacités lues" : "échec"),
        "Marchés : " + (r[2].ok && r[2].data && r[2].data.quotes ? r[2].data.quotes.length + " instruments reçus" : "échec")
      ];
      var allOk = r[0].ok && r[1].ok && r[2].ok;
      return { ok: allOk, text: lines.join("\n") + "\n" + (allOk ? t("diagOk") : t("diagFail")) };
    });
  }
  function mp3Step(text) {
    return new Promise(function (resolve) {
      var log = logEl();
      var card = document.createElement("div");
      card.className = "approval";
      card.innerHTML = "<b>" + esc(t("mp3Title")) + "</b><p>" + esc(t("mp3Text")) + "</p>";
      var row = document.createElement("div");
      row.className = "form-row";
      var ok = document.createElement("button");
      ok.type = "button"; ok.className = "btn primary"; ok.textContent = t("confirm");
      var no = document.createElement("button");
      no.type = "button"; no.className = "btn"; no.textContent = t("cancel");
      ok.addEventListener("click", function () {
        ok.disabled = true; no.disabled = true;
        postJSON(VOICE_URL, { text: String(text).slice(0, 1000), voice: "orion" }, 30000).then(function (res) {
          if (res.blob && res.blob.type.indexOf("audio") === 0) {
            resolve({ ok: true, blobUrl: URL.createObjectURL(res.blob), isMp3: true });
          } else {
            resolve({ ok: false, error: failReason(res, T) });
          }
        }).catch(function () { resolve({ ok: false, error: t("errNetwork") }); });
      });
      no.addEventListener("click", function () {
        ok.disabled = true; no.disabled = true;
        resolve({ ok: false, error: t("mp3Cancelled") });
      });
      row.appendChild(ok); row.appendChild(no);
      card.appendChild(row);
      if (log) { log.appendChild(card); card.scrollIntoView({ behavior: "smooth", block: "nearest" }); }
    });
  }

  function runStep(step) {
    switch (step.kind) {
      case "ask": case "draft": case "diagnose":
        return askStep(step.prompt, history);
      case "image":
        return imageStep(step.prompt);
      case "quotes":
        return quotesStep();
      case "eval":
        return evalStep(step.prompt);
      case "diag":
        return diagStep();
      case "voice":
        return Promise.resolve({ ok: true, text: "", voiceOnly: true });
      case "mp3":
        return mp3Step(step.prompt);
      default:
        return askStep(step.prompt, history);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Envoi d'un message.                                                 */
  /* ------------------------------------------------------------------ */
  var busy = false;
  function handleSend(text) {
    if (busy || !text) return;
    if (!askLive) { showChatMsg(t("statusNoAsk"), "err"); return; }
    busy = true;
    hideChatMsg();
    var sendBtn = $("omegaChatSend");
    if (sendBtn) { sendBtn.disabled = true; sendBtn.innerHTML = '<span class="spin"></span> ' + esc(t("thinking")); }
    bubble("user", text, {});
    pushHistory("user", text);
    var plan = classify(text);
    var card = planCard(plan.steps);
    var think = thinkingBubble();
    var results = [];
    var chain = Promise.resolve();
    plan.steps.forEach(function (step, i) {
      chain = chain.then(function () {
        setStep(card, i, "running");
        /* Une étape « voice » lit la dernière réponse OMEGA à voix haute. */
        if (step.kind === "voice") {
          var last = null;
          for (var k = results.length - 1; k >= 0; k--) { if (results[k].text) { last = results[k].text; break; } }
          if (last) speak(last);
          results.push({ step: step, res: { ok: true, text: "" } });
          setStep(card, i, "done");
          return;
        }
        return runStep(step).then(function (res) {
          setStep(card, i, res.ok ? "done" : "failed");
          results.push({ step: step, res: res });
          if (res.ok && res.text) {
            bubble("omega", res.text, { as: step.as, sources: res.sources || [] });
            pushHistory("omega", res.text);
          } else if (res.ok && (res.blobUrl || res.url)) {
            var log = logEl();
            var b = document.createElement("div");
            b.className = "bubble omega";
            b.innerHTML = '<div class="who">OMEGA · ' + esc(step.as) + '</div>';
            var img = document.createElement("img");
            img.src = res.blobUrl || res.url;
            img.alt = "Image générée par OMEGA AI (BETA) : " + step.prompt;
            img.style.maxWidth = "100%";
            b.appendChild(img);
            if (res.blobUrl) {
              var dl = document.createElement("a");
              dl.className = "btn small"; dl.href = res.blobUrl; dl.download = "omega-image.jpg";
              dl.textContent = lang === "en" ? "Download the image (JPG)" : "Télécharger l'image (JPG)";
              dl.style.marginTop = "8px";
              b.appendChild(dl);
            }
            if (log) { log.appendChild(b); b.scrollIntoView({ behavior: "smooth", block: "nearest" }); }
            pushHistory("omega", "[image BETA : " + step.prompt + "]");
          } else if (res.ok && res.isMp3) {
            var log2 = logEl();
            var b2 = document.createElement("div");
            b2.className = "bubble omega";
            b2.innerHTML = '<div class="who">OMEGA · GAMMA</div>';
            var audio = document.createElement("audio");
            audio.controls = true; audio.src = res.blobUrl;
            b2.appendChild(audio);
            var dl2 = document.createElement("a");
            dl2.className = "btn small"; dl2.href = res.blobUrl; dl2.download = "omega-voix.mp3";
            dl2.textContent = lang === "en" ? "Download the MP3" : "Télécharger le MP3";
            dl2.style.marginTop = "8px";
            b2.appendChild(dl2);
            if (log2) { log2.appendChild(b2); b2.scrollIntoView({ behavior: "smooth", block: "nearest" }); }
            pushHistory("omega", "[MP3 GAMMA]");
          } else if (!res.ok) {
            showChatMsg((step.as || "OMEGA") + " : " + (res.error || t("errNoAnswer")), "err");
          }
        });
      });
    });
    chain.then(function () {
      if (think) think.remove();
      var done = results.filter(function (r) { return r.res.ok; }).length;
      var total = plan.steps.length;
      if (total > 1) {
        var sum = t("summary") + " — " + done + "/" + total + " " + (lang === "en" ? "steps completed" : "étapes terminées") + " : " +
          plan.steps.map(function (s, i) {
            var ok = results[i] && results[i].res.ok;
            return s.as + " (" + (ok ? t("stepDone") : t("stepFailed")) + ")";
          }).join(" · ");
        bubble("omega", sum, {});
        pushHistory("omega", sum);
      }
      if (plan.isBugfix) bugfixCard();
      if (plan.needsApproval) approvalCard(text);
      busy = false;
      if (sendBtn) { sendBtn.disabled = false; sendBtn.textContent = t("send"); }
    }).catch(function () {
      if (think) think.remove();
      showChatMsg(t("errNetwork"), "err");
      busy = false;
      if (sendBtn) { sendBtn.disabled = false; sendBtn.textContent = t("send"); }
    });
  }

  /* ------------------------------------------------------------------ */
  /* Statut du serveur + initialisation.                                 */
  /* ------------------------------------------------------------------ */
  function renderStatus() {
    var el = $("omegaChatStatus");
    if (!el) return;
    if (!askLive) { el.textContent = t("statusNoAsk"); return; }
    el.textContent = t("statusLive");
  }
  function checkCaps() {
    function done(caps) {
      askLive = !!(caps && caps.ask && caps.ask.status === "live");
      var gemini = !!(caps && caps.fallback && caps.fallback.configured);
      var quota = !!(caps && caps.quota && caps.quota.exhausted);
      var el = $("omegaChatStatus");
      var sendBtn = $("omegaChatSend");
      if (el) {
        if (!askLive && quota) el.textContent = gemini ? t("statusQuotaGemini") : t("statusQuota");
        else if (!askLive) el.textContent = t("statusNoAsk");
        else el.textContent = gemini ? t("statusLiveGemini") : t("statusLive");
      }
      if (sendBtn) { sendBtn.disabled = !askLive; if (!askLive) sendBtn.textContent = t("send"); }
    }
    var url = CAPS_URL;
    if (window.Fame && Fame.fetchTimedFailover) {
      Fame.fetchTimedFailover("/api/omega/capabilities", 8000).then(function (r) {
        done(r && r.ok && r.data ? r.data : null);
      }).catch(function () { done(null); });
    } else {
      fetch(url).then(function (r) { return r.json(); }).then(done).catch(function () { done(null); });
    }
  }
  function init() {
    var savedLang = storeGet(LANG_KEY);
    if (savedLang === "en" || savedLang === "fr") lang = savedLang;
    T = I18N[lang];
    setLang(lang);
    renderHistory();
    var form = $("omegaChatForm");
    var input = $("omegaChatInput");
    var sendBtn = $("omegaChatSend");
    if (sendBtn) { sendBtn.disabled = true; sendBtn.textContent = t("loading"); }
    if (form && input) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var v = input.value.trim();
        if (!v) return;
        input.value = "";
        handleSend(v);
      });
      input.addEventListener("keydown", function (e) {
        if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); form.dispatchEvent(new Event("submit", { cancelable: true })); }
      });
    }
    var fr = $("omegaChatLangFr"), en = $("omegaChatLangEn");
    if (fr) fr.addEventListener("click", function () { setLang("fr"); });
    if (en) en.addEventListener("click", function () { setLang("en"); });
    document.querySelectorAll("#omegaChatChips [data-chat-suggest]").forEach(function (b) {
      b.addEventListener("click", function () {
        if (input) {
          /* En anglais, la suggestion elle-même sert de message ; en français, le message pré-rempli. */
          input.value = lang === "en" ? (T[b.getAttribute("data-chat-suggest")] || b.textContent) : (b.getAttribute("data-chat-prompt") || b.textContent);
          input.focus();
        }
      });
    });
    var clr = $("omegaChatClear");
    if (clr) clr.addEventListener("click", function () {
      history = [];
      saveHistory(history);
      renderHistory();
      showChatMsg(t("cleared"), "ok");
    });
    checkCaps();
  }

  /* Exposé pour les tests et le débogage (aucun secret). */
  window.OmegaChat = { classify: classify, I18N: I18N, version: "1.0.0" };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
