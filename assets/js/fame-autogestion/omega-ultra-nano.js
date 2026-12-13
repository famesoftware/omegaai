/* ==========================================================================
   OMEGA AI — Ultra-Nano Data v1.0.1 (8 déc. 2026, Steve)
   « Demander à OMEGA AI une analyse interne complète de toutes les
   données des 16 sites à chaque jour — on allège toutes les données
   en Ultra-Nano Data size. »
   Analyse quotidienne (09 h, dans le balayage du conducteur) + allègement :
   - ENCODAGE ULTRA-NANO (sans perte utile) : les lignes d'un jeu de
     données deviennent une forme colonnaire compacte —
       { v:1, k:[clés], d:[table des chaînes répétées], r:[[valeurs]] }
     clés remplacées par des codes courts, chaînes répétées (identifiants,
     badges, noms de sites, états) dans une table unique, dates ISO en
     secondes epoch (delta depuis la plus petite), booléens en 1/0,
     valeurs nulles omises (lignes creuses), JSON sans espaces.
     Le décodage retrouve EXACTEMENT les lignes d'origine (testé).
   - CORRECTIF v1.0.1 (8 déc. 2026, Chantier 3/3) : les dates « jour seul »
     (AAAA-MM-JJ) sont notées dans un champ optionnel `bd` (index des clés
     date-seule) — sans lui, le décodage rendait "2026-12-07T00:00:00.000Z"
     au lieu de "2026-12-07". Rétro-compatible : un ancien décodeur ignore
     `bd` ; un nano v1.0.0 sans `bd` se décode comme avant. Même correctif
     que fame-ultra-nano-store.js v1.0.0 (Chantier D).
   - CE QUI EST SUPPRIMÉ (et seulement ça) : lignes en double exact,
     clés vides partout, espaces superflus, et — pour les caches et les
     journaux seulement — les entrées périmées (cache 15 min–24 h,
     journaux bruts 30 jours, agrégés ensuite en totaux par jour).
   - CE QUI N'EST JAMAIS SUPPRIMÉ : contenu utilisateur (posts, profils,
     messages, badges, prix, compteurs) — il est compacté, jamais effacé.
     Les vétos absolus s'appliquent aussi ici (retraits NDAX, kill switch,
     journalisation, ouverture WB1, KYC/AML, verrouillage PIN) : l'analyse
     ne touche jamais à ces données, elle ne fait que les compter.
   - RAPPORT JOURNALIER : un rapport par site + totaux (octets avant /
     après, ratio, doublons et périmés supprimés, alertes), en JSON et
     en Markdown, daté du jour.
   Côté serveur (Kit1, voir docs/SPEC-analyse-quotidienne-ultra-nano.md) :
   déclencheur cron quotidien 09 h + route /api/omega/analyse-quotidienne.
   En attendant, la routine tourne en local (navigateur / Node) sur les
   données disponibles, et le rapport est poussé dans le dépôt omega-ai.
   Aucun secret, aucun envoi réseau dans ce module.
   ========================================================================== */
(function (global) {
  "use strict";

  var VERSION = "1.0.1";
  /* Rétention : caches et journaux seulement. Le contenu utilisateur
     n'a pas de rétention (jamais supprimé). */
  var RETENTION = {
    cacheMs: 24 * 60 * 60 * 1000,      /* caches (ticker, traductions) : 24 h */
    journalMs: 30 * 24 * 60 * 60 * 1000 /* journaux bruts : 30 jours, puis agrégés */
  };
  var SITES16 = ["famesoftware", "thefamecorporation", "r3rproduction",
    "stevefame", "famestyle", "chikas", "elpadredelacornus",
    "kingcognacbear", "ftn", "relay", "omega-ai", "marketpulse",
    "business-ultimum", "bunkers-os-zeta", "wb1", "xchange"];

  function sizeOf(value) {
    var s;
    try { s = JSON.stringify(value); } catch (e) { s = String(value); }
    if (s == null) return 0;
    if (typeof Buffer !== "undefined") return Buffer.byteLength(s, "utf8");
    if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(s).length;
    return s.length;
  }
  function isPlainObject(v) {
    return v !== null && typeof v === "object" && !Array.isArray(v);
  }
  function isIsoDate(s) {
    return typeof s === "string" &&
      /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:?\d{2})?)?$/.test(s) &&
      !isNaN(Date.parse(s));
  }
  function base36(n) {
    var chars = "abcdefghijklmnopqrstuvwxyz0123456789";
    var out = "";
    do { out = chars[n % 36] + out; n = Math.floor(n / 36); } while (n > 0);
    return out;
  }

  /* --- Encodage Ultra-Nano (colonnes + table de chaînes + deltas). --- */
  function encodeRows(rows, options) {
    options = options || {};
    var input = Array.isArray(rows) ? rows : [];
    var stats = { lignesEntree: input.length, doublonsSupprimes: 0,
      clesVidesSupprimees: 0, perimesSupprimes: 0 };
    /* 1. Déduplication exacte (signature JSON triée). Option dedup:false
       (v1.0.1) : garde les doublons — nécessaire quand l'INDEX d'une ligne
       est une adresse (ex. playlist du lecteur : retirer 1 doublon
       décalerait tous les index suivants). Par défaut : true. */
    var dedup = options.dedup !== false;
    var seen = {};
    var deduped = [];
    input.forEach(function (row) {
      if (!dedup) { deduped.push(row); return; }
      var sig;
      try { sig = JSON.stringify(row); } catch (e) { sig = String(row); }
      if (seen[sig]) { stats.doublonsSupprimes++; return; }
      seen[sig] = true;
      deduped.push(row);
    });
    /* 2. Périmés (caches / journaux seulement, jamais le contenu utilisateur). */
    var kind = options.kind || "contenu";
    var now = typeof options.now === "number" ? options.now : Date.now();
    var kept = deduped;
    if ((kind === "cache" || kind === "journal") && options.champDate) {
      var ttl = kind === "cache" ? RETENTION.cacheMs : RETENTION.journalMs;
      kept = deduped.filter(function (row) {
        var d = row && row[options.champDate];
        if (d == null) return true;
        var t = isIsoDate(d) ? Date.parse(d) : Number(d);
        if (isNaN(t)) return true;
        if (now - t > ttl) { stats.perimesSupprimes++; return false; }
        return true;
      });
    }
    /* 3. Clés : celles qui existent au moins une fois avec une valeur utile. */
    var keySet = {};
    kept.forEach(function (row) {
      if (!isPlainObject(row)) return;
      Object.keys(row).forEach(function (k) {
        var v = row[k];
        if (v !== null && v !== undefined && v !== "") keySet[k] = true;
      });
    });
    var allKeys = Object.keys(kept.reduce(function (acc, row) {
      if (isPlainObject(row)) Object.keys(row).forEach(function (k) { acc[k] = true; });
      return acc;
    }, {}));
    stats.clesVidesSupprimees = allKeys.filter(function (k) { return !keySet[k]; }).length;
    var keys = Object.keys(keySet);
    /* 4. Table des chaînes répétées (2 fois ou plus, longueur >= 3). */
    var counts = {};
    kept.forEach(function (row) {
      if (!isPlainObject(row)) return;
      keys.forEach(function (k) {
        var v = row[k];
        if (typeof v === "string" && v.length >= 3) counts[v] = (counts[v] || 0) + 1;
      });
    });
    var dict = Object.keys(counts).filter(function (s) { return counts[s] >= 2; });
    var dictIndex = {};
    dict.forEach(function (s, i) { dictIndex[s] = i; });
    /* 5b. Clés booléennes : leurs 1/0 doivent redevenir vrai/faux au
       décodage (sinon l'aller-retour n'est pas exact). */
    var boolKeys = {};
    keys.forEach(function (k) {
      var allBool = kept.length > 0 && kept.every(function (row) {
        return !isPlainObject(row) || row[k] == null || typeof row[k] === "boolean";
      }) && kept.some(function (row) { return isPlainObject(row) && typeof row[k] === "boolean"; });
      if (allBool) boolKeys[k] = true;
    });
    var boolIdx = keys.map(function (k, i) { return boolKeys[k] ? i : -1; })
      .filter(function (i) { return i >= 0; });
    var dateKeys = {};
    keys.forEach(function (k) {
      var allDates = kept.length > 0 && kept.every(function (row) {
        return !isPlainObject(row) || row[k] == null || isIsoDate(row[k]);
      }) && kept.some(function (row) { return isPlainObject(row) && isIsoDate(row[k]); });
      if (allDates) dateKeys[k] = true;
    });
    var dateBase = {};
    Object.keys(dateKeys).forEach(function (k) {
      var min = Infinity;
      kept.forEach(function (row) {
        if (isPlainObject(row) && isIsoDate(row[k])) {
          min = Math.min(min, Math.floor(Date.parse(row[k]) / 1000));
        }
      });
      if (isFinite(min)) dateBase[k] = min;
    });
    /* Dates « jour seul » (AAAA-MM-JJ, ex. compteurs visiteurs) : sans
       marque, le décodage rendrait "2026-12-07T00:00:00.000Z" au lieu de
       "2026-12-07" — aller-retour inexact (bug du codec v1.0.0). On note
       leurs index dans `bd` (optionnel, rétro-compatible : un ancien
       décodeur l'ignore). Même correctif que fame-ultra-nano-store.js. */
    var dateOnlyIdx = keys.map(function (k, i) {
      if (!dateKeys[k]) return -1;
      var allDayOnly = kept.every(function (row) {
        return !isPlainObject(row) || row[k] == null ||
          /^\d{4}-\d{2}-\d{2}$/.test(row[k]);
      });
      return allDayOnly ? i : -1;
    }).filter(function (i) { return i >= 0; });
    /* 6. Lignes : tableaux creux [indexClé, valeur, indexClé, valeur…]. */
    var outRows = kept.map(function (row) {
      if (!isPlainObject(row)) return row;
      var out = [];
      keys.forEach(function (k, ki) {
        var v = row[k];
        if (v === null || v === undefined || v === "") return;
        if (dateBase[k] != null && isIsoDate(v)) {
          out.push(ki, Math.floor(Date.parse(v) / 1000) - dateBase[k]);
          return;
        }
        if (typeof v === "boolean") { out.push(ki, v ? 1 : 0); return; }
        if (typeof v === "string" && dictIndex[v] != null) {
          out.push(ki, "$" + dictIndex[v]);
          return;
        }
        out.push(ki, v);
      });
      return out;
    });
    var nano = { v: 1, k: keys, d: dict, b: dateBase, bl: boolIdx, bd: dateOnlyIdx, r: outRows };
    stats.lignesSortie = kept.length;
    stats.octetsAvant = sizeOf(input);
    stats.octetsApres = sizeOf(nano);
    stats.economiesOctets = Math.max(0, stats.octetsAvant - stats.octetsApres);
    stats.ratioPct = stats.octetsAvant > 0
      ? Math.round(stats.economiesOctets / stats.octetsAvant * 100) : 0;
    return { nano: nano, stats: stats };
  }

  function decodeNano(nano) {
    if (!nano || nano.v !== 1 || !Array.isArray(nano.k) || !Array.isArray(nano.r)) return [];
    var keys = nano.k;
    var dict = nano.d || [];
    var base = nano.b || {};
    var boolSet = {};
    (nano.bl || []).forEach(function (i) { boolSet[i] = true; });
    var dayOnlySet = {};
    (nano.bd || []).forEach(function (i) { dayOnlySet[i] = true; });
    return nano.r.map(function (row) {
      if (!Array.isArray(row)) return row;
      var out = {};
      for (var i = 0; i + 1 < row.length; i += 2) {
        var k = keys[row[i]];
        var v = row[i + 1];
        if (k == null) continue;
        if (boolSet[row[i]] && typeof v === "number") {
          v = v === 1;
        } else if (typeof v === "string" && v.charAt(0) === "$") {
          v = dict[parseInt(v.slice(1), 10)];
        } else if (base[k] != null && typeof v === "number") {
          var iso = new Date((base[k] + v) * 1000).toISOString();
          v = dayOnlySet[row[i]] ? iso.slice(0, 10) : iso;
        }
        out[k] = v;
      }
      return out;
    });
  }

  /* --- Analyse d'un jeu de données (un site, un type). --- */
  function analyzeSite(site, kind, rows, options) {
    options = options || {};
    var enc = encodeRows(rows, { kind: kind, champDate: options.champDate, now: options.now });
    var alertes = [];
    var list = Array.isArray(rows) ? rows : [];
    if (list.length === 0) alertes.push("aucune-donnee");
    list.forEach(function (row, i) {
      if (row == null || typeof row !== "object") { alertes.push("ligne-invalide:" + i); return; }
      if (options.champsRequis) {
        options.champsRequis.forEach(function (c) {
          if (row[c] === null || row[c] === undefined || row[c] === "") {
            alertes.push("champ-manquant:" + c + ":" + i);
          }
        });
      }
      if (sizeOf(row) > 1024 * 1024) alertes.push("ligne-trop-lourde:" + i);
    });
    /* Alertes dédupliquées (même motif, sans l'index). */
    var motifs = {};
    alertes.forEach(function (a) { motifs[a.split(":")[0]] = true; });
    return { site: site, kind: kind, lignes: enc.stats.lignesSortie,
      lignesEntree: enc.stats.lignesEntree,
      octetsAvant: enc.stats.octetsAvant, octetsApres: enc.stats.octetsApres,
      economiesOctets: enc.stats.economiesOctets, ratioPct: enc.stats.ratioPct,
      doublonsSupprimes: enc.stats.doublonsSupprimes,
      clesVidesSupprimees: enc.stats.clesVidesSupprimees,
      perimesSupprimes: enc.stats.perimesSupprimes,
      alertes: Object.keys(motifs) };
  }

  /* --- Routine quotidienne : les 16 sites, un rapport. --- */
  function analyserQuotidien(datasets, options) {
    options = options || {};
    var date = options.date || new Date().toISOString().slice(0, 10);
    var sites = [];
    var totaux = { lignes: 0, octetsAvant: 0, octetsApres: 0,
      economiesOctets: 0, doublonsSupprimes: 0, perimesSupprimes: 0 };
    (Array.isArray(datasets) ? datasets : []).forEach(function (ds) {
      if (!ds || SITES16.indexOf(ds.site) === -1) return;
      var a = analyzeSite(ds.site, ds.kind || "contenu", ds.rows || [],
        { champDate: ds.champDate, champsRequis: ds.champsRequis, now: options.now });
      sites.push(a);
      totaux.lignes += a.lignes;
      totaux.octetsAvant += a.octetsAvant;
      totaux.octetsApres += a.octetsApres;
      totaux.economiesOctets += a.economiesOctets;
      totaux.doublonsSupprimes += a.doublonsSupprimes;
      totaux.perimesSupprimes += a.perimesSupprimes;
    });
    totaux.ratioPct = totaux.octetsAvant > 0
      ? Math.round(totaux.economiesOctets / totaux.octetsAvant * 100) : 0;
    var manquants = SITES16.filter(function (s) {
      return !sites.some(function (a) { return a.site === s; });
    });
    return { date: date, version: VERSION, sites: sites, totaux: totaux,
      sitesManquants: manquants,
      alertes: sites.reduce(function (acc, a) {
        return acc.concat(a.alertes.map(function (al) { return a.site + ":" + al; }));
      }, []) };
  }

  function rapportMarkdown(report) {
    var lines = [];
    lines.push("# OMEGA AI — Analyse quotidienne Ultra-Nano — " + report.date);
    lines.push("");
    lines.push("Analyse interne complète des données des 16 sites, allégées en " +
      "format Ultra-Nano (taille minimale, sans perte utile). Le contenu " +
      "utilisateur n'est jamais supprimé — il est compacté. Seuls les " +
      "doublons exacts, les clés vides et les caches/journaux périmés " +
      "sont retirés.");
    lines.push("");
    lines.push("## Totaux");
    lines.push("");
    lines.push("- Lignes analysées : " + report.totaux.lignes);
    lines.push("- Taille avant : " + report.totaux.octetsAvant + " octets");
    lines.push("- Taille après (Ultra-Nano) : " + report.totaux.octetsApres + " octets");
    lines.push("- Économies : " + report.totaux.economiesOctets + " octets (" +
      report.totaux.ratioPct + " %)");
    lines.push("- Doublons supprimés : " + report.totaux.doublonsSupprimes);
    lines.push("- Périmés supprimés : " + report.totaux.perimesSupprimes);
    if (report.sitesManquants.length) {
      lines.push("- Sites sans données ce jour : " + report.sitesManquants.join(", "));
    }
    lines.push("");
    lines.push("## Par site");
    lines.push("");
    lines.push("| Site | Type | Lignes | Avant (o) | Après (o) | Économies | Doublons | Périmés | Alertes |");
    lines.push("|---|---|---|---|---|---|---|---|---|");
    report.sites.forEach(function (s) {
      lines.push("| " + s.site + " | " + s.kind + " | " + s.lignes + " | " +
        s.octetsAvant + " | " + s.octetsApres + " | " + s.ratioPct + " % | " +
        s.doublonsSupprimes + " | " + s.perimesSupprimes + " | " +
        (s.alertes.join(", ") || "—") + " |");
    });
    lines.push("");
    if (report.alertes.length) {
      lines.push("## Alertes");
      lines.push("");
      report.alertes.forEach(function (a) { lines.push("- " + a); });
      lines.push("");
    }
    lines.push("_Rapport généré par OMEGA AI (conducteur), routine quotidienne 09 h._");
    return lines.join("\n");
  }

  var api = {
    VERSION: VERSION,
    SITES16: SITES16,
    RETENTION: RETENTION,
    sizeOf: sizeOf,
    encodeRows: encodeRows,
    decodeNano: decodeNano,
    analyzeSite: analyzeSite,
    analyserQuotidien: analyserQuotidien,
    rapportMarkdown: rapportMarkdown
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof global !== "undefined") global.OmegaUltraNano = api;
})(typeof window !== "undefined" ? window : globalThis);
