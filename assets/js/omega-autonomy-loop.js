(function (global) {
  "use strict";

  var VERSION = "1.0.0";
  var INTERVAL_MS = 15 * 60 * 1000;
  var SERVER = "https://fame-server.thastevefame.workers.dev";
  var LAST_RUN_KEY = "omega-autonomy-last-run-v1";
  var HISTORY_KEY = "omega-autonomy-history-v1";
  var BEST_SCORES_KEY = "omega-autonomy-best-scores-v1";
  var MAX_HISTORY = 96;
  var activePromise = null;
  var timer = null;
  var panel = null;
  var statusEl = null;
  var metricsEl = null;

  function isNumber(value) {
    return typeof value === "number" && isFinite(value) && value >= 0;
  }

  function classifyNetwork(connection) {
    if (!connection) return "unknown";
    var type = String(connection.effectiveType || "").toLowerCase();
    var downlink = Number(connection.downlink);
    if (connection.saveData === true || /^(slow-2g|2g|3g)$/.test(type) ||
        (isNumber(downlink) && downlink < 2)) return "conserve";
    if (type === "4g" || (isNumber(downlink) && downlink >= 2)) return "normal";
    return "unknown";
  }

  function localMeasurements(nav, perf, storage) {
    nav = nav || {};
    perf = perf || {};
    var connection = nav.connection || nav.mozConnection || nav.webkitConnection || null;
    var heap = perf.memory || null;
    return {
      measuredAt: new Date().toISOString(),
      deviceMemoryGiB: isNumber(nav.deviceMemory) ? nav.deviceMemory : null,
      jsHeap: heap && isNumber(heap.usedJSHeapSize) && isNumber(heap.jsHeapSizeLimit)
        ? { usedBytes: heap.usedJSHeapSize, limitBytes: heap.jsHeapSizeLimit,
          percent: heap.jsHeapSizeLimit ? Math.round(heap.usedJSHeapSize / heap.jsHeapSizeLimit * 100) : null }
        : null,
      originStorage: storage && isNumber(storage.usage) && isNumber(storage.quota)
        ? { usageBytes: storage.usage, quotaBytes: storage.quota,
          percent: storage.quota ? Math.round(storage.usage / storage.quota * 100) : null }
        : null,
      network: connection ? {
        effectiveType: connection.effectiveType || null,
        downlinkMbpsEstimate: isNumber(connection.downlink) ? connection.downlink : null,
        rttMsEstimate: isNumber(connection.rtt) ? connection.rtt : null,
        saveData: connection.saveData === true,
        profile: classifyNetwork(connection)
      } : { effectiveType: null, downlinkMbpsEstimate: null, rttMsEstimate: null,
        saveData: false, profile: "unknown" }
    };
  }

  function readStorageEstimate() {
    try {
      if (global.navigator && global.navigator.storage &&
          typeof global.navigator.storage.estimate === "function") {
        return global.navigator.storage.estimate().catch(function () { return null; });
      }
    } catch (e) {}
    return Promise.resolve(null);
  }

  function fetchJson(path) {
    if (typeof global.fetch !== "function") return Promise.resolve({ ok: false, reason: "fetch-indisponible" });
    var controller = typeof global.AbortController === "function" ? new global.AbortController() : null;
    var timeout = controller ? global.setTimeout(function () { controller.abort(); }, 8000) : null;
    var started = Date.now();
    return global.fetch(SERVER + path, {
      method: "GET",
      cache: "no-store",
      signal: controller ? controller.signal : undefined
    }).then(function (response) {
      var elapsed = Date.now() - started;
      if (!response.ok) return { ok: false, status: response.status, latencyMs: elapsed };
      return response.json().then(function (data) {
        return { ok: true, status: response.status, latencyMs: elapsed, data: data };
      });
    }).catch(function (error) {
      return { ok: false, reason: error && error.name === "AbortError" ? "delai-depasse" : "injoignable",
        latencyMs: Date.now() - started };
    }).then(function (result) {
      if (timeout !== null) global.clearTimeout(timeout);
      return result;
    });
  }

  function summarizeEcosystem(result) {
    if (!result || !result.ok || !result.data) return result;
    var data = result.data;
    var summary = { ok: true, status: result.status, latencyMs: result.latencyMs };
    ["online", "offline", "unknown", "total"].forEach(function (key) {
      if (isNumber(data[key])) summary[key] = data[key];
    });
    if (Array.isArray(data.sites)) summary.sitesReported = data.sites.length;
    return summary;
  }

  function safeRead(key, fallback) {
    try {
      var value = global.localStorage.getItem(key);
      return value ? JSON.parse(value) : fallback;
    } catch (e) { return fallback; }
  }

  function lastRunTime() {
    var value = safeRead(LAST_RUN_KEY, 0);
    return isNumber(value) ? value : 0;
  }

  function saveReport(report) {
    try {
      global.localStorage.setItem(LAST_RUN_KEY, String(Date.now()));
      var history = safeRead(HISTORY_KEY, []);
      if (!Array.isArray(history)) history = [];
      history.push(report);
      global.localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(-MAX_HISTORY)));
      return true;
    } catch (e) { return false; }
  }

  function recordSiteScores(ecosystem) {
    if (!ecosystem || !ecosystem.data || !Array.isArray(ecosystem.data.sites)) return [];
    var best = safeRead(BEST_SCORES_KEY, {});
    if (!best || typeof best !== "object" || Array.isArray(best)) best = {};
    var scores = [];
    ecosystem.data.sites.forEach(function (site) {
      if (!site || typeof site.slug !== "string" || !isNumber(site.score) || site.score > 100) return;
      var previous = isNumber(best[site.slug]) ? best[site.slug] : site.score;
      best[site.slug] = Math.max(previous, site.score);
      scores.push({ slug: site.slug, current: site.score, best: best[site.slug] });
    });
    if (scores.length) {
      try { global.localStorage.setItem(BEST_SCORES_KEY, JSON.stringify(best)); } catch (e) {}
    }
    return scores;
  }

  function applyNetworkCorrection(network) {
    var compressor = global.FameCompression;
    if (!compressor || typeof compressor.setNetworkProfile !== "function") {
      return { applied: false, reason: "compresseur-indisponible" };
    }
    if (network.profile === "unknown") {
      return { applied: false, reason: "reseau-non-mesurable" };
    }
    var result = compressor.setNetworkProfile(network.profile);
    if (!result || !result.ok) return { applied: false, reason: "correction-refusee" };
    return { applied: result.previous !== result.profile, before: result.previous,
      after: result.profile, reason: network.profile === "conserve"
        ? "debit estime faible : images plafonnees a 1024 px et q0.65"
        : "reseau estime normal : reglages media standards restaurees" };
  }

  function render(report) {
    if (!statusEl || !metricsEl) return;
    statusEl.textContent = "Cycle terminé — " + new Date(report.at).toLocaleString() +
      ". Répétition toutes les 15 min tant que cette page reste ouverte.";
    if (!report.saved) statusEl.textContent += " Journal local non sauvegardé (stockage indisponible ou quota atteint).";
    metricsEl.replaceChildren();
    var rows = [
      ["RAM de l'appareil (estimation navigateur)", report.local.deviceMemoryGiB == null
        ? "non exposée" : report.local.deviceMemoryGiB + " Gio (arrondi)"],
      ["Mémoire JavaScript de cet onglet", report.local.jsHeap
        ? report.local.jsHeap.percent + " % du tas JS" : "non exposée"],
      ["Stockage de cette origine", report.local.originStorage
        ? report.local.originStorage.percent + " % du quota" : "non exposé"],
      ["Réseau", report.local.network.downlinkMbpsEstimate == null
        ? "débit non estimé par le navigateur" : report.local.network.downlinkMbpsEstimate + " Mb/s estimés (" + report.local.network.effectiveType + ")"],
      ["Santé Worker", report.server.health.ok
        ? "HTTP " + report.server.health.status + " — " + report.server.health.latencyMs + " ms"
        : report.server.health.reason || "HTTP " + report.server.health.status],
      ["Charge Worker", report.server.load.ok
        ? "HTTP " + report.server.load.status + " — " + report.server.load.latencyMs + " ms"
        : report.server.load.reason || "HTTP " + report.server.load.status],
      ["Écosystème", report.server.ecosystem.ok
        ? ((report.server.ecosystem.online == null ? "en ligne non détaillé" : report.server.ecosystem.online + " en ligne") +
          (report.server.ecosystem.total == null ? "" : " / " + report.server.ecosystem.total) +
          (report.server.ecosystem.offline == null ? "" : ", " + report.server.ecosystem.offline + " hors ligne") +
          (report.server.ecosystem.unknown == null ? "" : ", " + report.server.ecosystem.unknown + " inconnus") +
          " — " + report.server.ecosystem.latencyMs + " ms")
        : report.server.ecosystem.reason || "HTTP " + report.server.ecosystem.status],
      ["Correction média", report.correction.reason]
    ];
    if (report.local.jsHeap && report.local.jsHeap.percent >= 80) {
      rows.splice(2, 0, ["Alerte mémoire JS", "seuil de 80 % atteint dans cet onglet; aucune autre fenêtre ne sera fermée"]);
    }
    rows.forEach(function (row) {
      var item = global.document.createElement("li");
      item.textContent = row[0] + " : " + row[1];
      metricsEl.appendChild(item);
    });
    report.siteScores.forEach(function (score) {
      var item = global.document.createElement("li");
      item.textContent = "Score " + score.slug + " : " + score.current + " / meilleur " + score.best;
      metricsEl.appendChild(item);
    });
    var caveat = global.document.createElement("p");
    caveat.textContent = "Mesures partielles : le navigateur ne voit pas la RAM totale ni le stockage complet du téléphone; le débit est une estimation, sans test de transfert. Les changements de code, déploiements, secrets et paiements restent manuels.";
    metricsEl.appendChild(caveat);
  }

  function runCycle() {
    if (activePromise) return activePromise;
    activePromise = Promise.all([
      readStorageEstimate(),
      fetchJson("/api/health"),
      fetchJson("/api/omega/load"),
      fetchJson("/api/ecosystem/status")
    ]).then(function (results) {
      var local = localMeasurements(global.navigator, global.performance, results[0]);
      var correction = applyNetworkCorrection(local.network);
      var selfImprove = global.OmegaSelfImprove;
      var improvePromise = selfImprove && typeof selfImprove.runCycle === "function"
        ? selfImprove.runCycle({ uploadJournal: false }).catch(function (error) {
          return { error: error && error.message ? error.message : "cycle-auto-amelioration-echoue" };
        })
        : Promise.resolve({ unavailable: true });
      return improvePromise.then(function (selfImprovement) {
        var report = {
          at: new Date().toISOString(),
          local: local,
          server: {
            health: results[1],
            load: results[2],
            ecosystem: summarizeEcosystem(results[3])
          },
          correction: correction,
          selfImprovement: selfImprovement,
          siteScores: recordSiteScores(results[3])
        };
        report.saved = saveReport(report);
        render(report);
        try {
          global.document.dispatchEvent(new CustomEvent("omega-autonomy-cycle", { detail: report }));
        } catch (e) {}
        return report;
      });
    }).then(function (result) {
      activePromise = null;
      return result;
    }, function (error) {
      activePromise = null;
      throw error;
    });
    return activePromise;
  }

  function schedule(delay) {
    if (timer !== null) global.clearTimeout(timer);
    timer = global.setTimeout(function () {
      timer = null;
      runCycle().catch(function (error) {
        if (statusEl) statusEl.textContent = "Échec du cycle : " + (error && error.message || "erreur inconnue");
      }).then(function () { schedule(INTERVAL_MS); });
    }, Math.max(0, delay));
  }

  function init() {
    if (!global.document || global.__omegaAutonomyLoopStarted) return false;
    global.__omegaAutonomyLoopStarted = true;
    var agentPanel = global.document.getElementById("omega-agent-panel");
    if (!agentPanel) {
      global.__omegaAutonomyLoopStarted = false;
      return false;
    }
    panel = global.document.createElement("section");
    panel.id = "omega-autonomy-loop";
    panel.className = "omega-agent-card";
    var heading = global.document.createElement("h3");
    heading.textContent = "Boucle d’auto-performance — 15 min";
    var explanation = global.document.createElement("p");
    explanation.textContent = "Surveille les mesures accessibles, ajuste uniquement la compression média en réseau faible et garde un journal local réversible. Fonctionne lorsque cette page est ouverte.";
    var button = global.document.createElement("button");
    button.type = "button";
    button.textContent = "Exécuter une mesure maintenant";
    statusEl = global.document.createElement("p");
    statusEl.setAttribute("role", "status");
    statusEl.textContent = "Mesure initiale en cours…";
    metricsEl = global.document.createElement("ul");
    panel.appendChild(heading);
    panel.appendChild(explanation);
    panel.appendChild(button);
    panel.appendChild(statusEl);
    panel.appendChild(metricsEl);
    agentPanel.appendChild(panel);
    button.addEventListener("click", function () {
      statusEl.textContent = "Mesure en cours…";
      runCycle().catch(function (error) {
        statusEl.textContent = "Échec du cycle : " + (error && error.message || "erreur inconnue");
      });
    });
    var lastRun = lastRunTime();
    schedule(lastRun ? Math.max(0, INTERVAL_MS - (Date.now() - lastRun)) : 0);
    global.document.addEventListener("visibilitychange", function () {
      if (!global.document.hidden && Date.now() - lastRunTime() >= INTERVAL_MS) {
        schedule(0);
      }
    });
    return true;
  }

  var api = {
    VERSION: VERSION,
    INTERVAL_MS: INTERVAL_MS,
    classifyNetwork: classifyNetwork,
    localMeasurements: localMeasurements,
    summarizeEcosystem: summarizeEcosystem,
    runCycle: runCycle,
    init: init,
    history: function () { return safeRead(HISTORY_KEY, []); }
  };
  global.OmegaAutonomyLoop = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (global.document) {
    if (global.document.readyState === "loading") {
      global.document.addEventListener("DOMContentLoaded", init);
    } else {
      init();
    }
  }
})(typeof window !== "undefined" ? window : globalThis);
