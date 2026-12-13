#!/usr/bin/env node
/* OMEGA AI — Auto-amélioration des modules : tests (9 déc. 2026, Steve).
   Lot 3/4 du travail autonome OMEGA AI (omega-self-improve.js v1.0.0).
   Usage : node tests/test-omega-self-improve.js
   Zéro réseau, zéro clé, zéro secret. Le module est chargé dans une
   vm avec des doublures (localStorage, Performance, FameCache,
   CompressionStream) pour tester mesures, décisions, validation,
   application avec retour en arrière, journal et refus de suppression. */
"use strict";
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const vm = require("vm");

let n = 0;
function ok(cond, msg) { n++; assert(cond, msg); }

function findFirst(cands) {
  for (const c of cands) {
    const p = path.join(__dirname, ...c);
    if (fs.existsSync(p)) return p;
  }
  return null;
}

const modPath = findFirst([
  ["..", "assets", "js", "omega-self-improve.js"],
  ["..", "..", "assets", "js", "omega-self-improve.js"]
]);
assert(modPath, "omega-self-improve.js introuvable depuis " + __dirname);
const src = fs.readFileSync(modPath, "utf8");

/* --- 1. Statique : aucun réseau direct, aucun secret, bornes présentes. --- */
ok(!/fetch\s*\(|XMLHttpRequest|WebSocket/.test(src), "self-improve : appel réseau direct présent — refusé");
ok(!/client_secret|ghp_|github_pat|mot-de-passe-en-dur|api[_-]?key\s*[:=]\s*["'][A-Za-z0-9]/.test(src),
  "self-improve : motif de secret présent — refusé");
ok(src.includes('VERSION = "1.0.0"'), "self-improve : version 1.0.0 absente");
ok(src.includes("famesoftwaresupport@gmail.com"), "self-improve : compte Drive désigné absent");
ok(src.includes("drive.file"), "self-improve : portée OAuth drive.file absente");
ok(src.includes("CACHE_TTL_MIN_MS") && src.includes("CACHE_TTL_MAX_MS"), "self-improve : bornes TTL absentes");
ok(src.includes("QUALITY_MIN") && src.includes("QUALITY_MAX"), "self-improve : bornes qualité absentes");
ok(src.includes("ZIP_BATCH_MIN") && src.includes("ZIP_BATCH_MAX"), "self-improve : bornes lots ZIP absentes");
ok(src.includes("suppression-sans-validation"), "self-improve : refus de suppression non documenté");
ok(src.includes("ameliorations-"), "self-improve : préfixe de journal Drive absent");

/* --- Contexte vm : doublures navigateur. --- */
function makeStore() {
  const data = {};
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
    removeItem: (k) => { delete data[k]; }
  };
}
function makeSandbox(extra) {
  const store = makeStore();
  const sandbox = {
    console,
    localStorage: store,
    performance: {
      getEntriesByType: (type) => type === "resource" ? [
        { name: "https://thefamecorporation.github.io/omega-ai/assets/js/fame-cache.js", transferSize: 12000, duration: 8.5 },
        { name: "https://thefamecorporation.github.io/omega-ai/assets/js/fame-compression.js?x=1", transferSize: 45000, duration: 21.25 }
      ] : []
    },
    FameCache: { stats: () => ({ hits: 80, misses: 20, deduped: 3, network: 20, entries: 4 }) },
    CompressionStream: global.CompressionStream,
    Blob: global.Blob,
    Response: global.Response,
    module: { exports: {} },
    _store: store
  };
  Object.assign(sandbox, extra || {});
  sandbox.window = undefined;
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox, { filename: "omega-self-improve.js" });
  return { api: sandbox.module.exports, sandbox };
}

const { api: SI } = makeSandbox();
ok(SI.version === "1.0.0", "version exposée = 1.0.0");
ok(SI.DRIVE_ACCOUNT === "famesoftwaresupport@gmail.com", "compte Drive exposé");
ok(SI.CACHE_TTL_DEFAULT_MS === 600000, "TTL défaut = 10 min");
ok(SI.QUALITY_DEFAULT === 0.8, "qualité défaut = 0,80");
ok(SI.ZIP_BATCH_DEFAULT === 10, "lot ZIP défaut = 10");

/* --- 2. Ratios mesurés (fonctions pures). --- */
ok(SI.computeCompressionRatio(1000, 500) === 0.5, "ratio 1000/500 = 0,5");
ok(SI.computeCompressionRatio(1000, 1000) === 1, "ratio 1 = aucune compression");
ok(SI.computeCompressionRatio(1000, 1500) === 1, "ratio plafonné à 1 quand la compression grossit");
ok(SI.computeCompressionRatio(0, 100) === null, "ratio origine 0 = null");
ok(SI.computeCompressionRatio(1000, -5) === null, "ratio compressé négatif = null");
ok(SI.computeCompressionRatio("x", 100) === null, "ratio non numérique = null");
ok(SI.computeCacheHitRate({ hits: 80, misses: 20 }) === 0.8, "taux cache 80/20 = 0,8");
ok(SI.computeCacheHitRate({ hits: 0, misses: 0 }) === null, "taux cache sans requête = null");
ok(SI.computeCacheHitRate(null) === null, "taux cache sans stats = null");
ok(SI.computeCacheHitRate({ hits: "a", misses: 1 }) === null, "taux cache non numérique = null");

/* --- 3. Décisions (bornes strictes). --- */
ok(SI.decideCacheTTL(600000, 0.9, false) === 900000, "TTL +5 min quand cache très utile");
ok(SI.decideCacheTTL(600000, 0.2, false) === 300000, "TTL -5 min quand cache peu utile");
ok(SI.decideCacheTTL(600000, 0.6, false) === 600000, "TTL inchangé quand cache moyen");
ok(SI.decideCacheTTL(600000, 0.9, true) === 600000, "TTL jamais allongé si risque de données périmées");
ok(SI.decideCacheTTL(600000, null, false) === 600000, "TTL inchangé sans mesure");
ok(SI.decideCacheTTL(1800000, 0.95, false) === 1800000, "TTL plafonné à 30 min");
ok(SI.decideCacheTTL(300000, 0.1, false) === 300000, "TTL plancher à 5 min");
ok(SI.decideCompressionQuality(0.8, 0.8) === 0.75, "qualité -0,05 quand ratio au-dessus de la cible");
ok(SI.decideCompressionQuality(0.8, 0.1) === 0.85, "qualité +0,05 quand ratio très bas");
ok(SI.decideCompressionQuality(0.8, 0.5) === 0.8, "qualité inchangée au ratio cible");
ok(SI.decideCompressionQuality(0.8, null) === 0.8, "qualité inchangée sans mesure");
ok(SI.decideCompressionQuality(0.5, 0.9) === 0.5, "qualité plancher 0,50");
ok(SI.decideCompressionQuality(0.95, 0.1) === 0.95, "qualité plafond 0,95");
ok(SI.decideZipBatchSize(10, 20) === 15, "lot +5 quand ZIP rapide");
ok(SI.decideZipBatchSize(10, 500) === 5, "lot -5 quand ZIP lent");
ok(SI.decideZipBatchSize(10, 100) === 10, "lot inchangé quand ZIP moyen");
ok(SI.decideZipBatchSize(10, null) === 10, "lot inchangé sans mesure");
ok(SI.decideZipBatchSize(50, 10) === 50, "lot plafonné à 50");
ok(SI.decideZipBatchSize(5, 900) === 5, "lot plancher à 5");

/* --- 4. Validation des changements. --- */
SI._reset();
ok(SI.validateChange({ setting: "cacheTTLMs", from: 600000, to: 900000, reason: "cache utile" }).ok,
  "changement valide accepté");
ok(!SI.validateChange({ setting: "inconnu", from: 1, to: 2, reason: "x" }).ok,
  "réglage inconnu refusé");
ok(!SI.validateChange({ setting: "cacheTTLMs", from: 600000, to: 99999999, reason: "x" }).ok,
  "TTL hors bornes refusé");
ok(!SI.validateChange({ setting: "cacheTTLMs", from: 600000, to: 900000, reason: "" }).ok,
  "changement sans raison refusé");
ok(!SI.validateChange({ setting: "cacheTTLMs", from: 123, to: 900000, reason: "x" }).ok,
  "valeur « de » incohérente refusée");
ok(!SI.validateChange({ setting: "compressionQuality", from: 0.8, to: 1.5, reason: "x" }).ok,
  "qualité hors bornes refusée");
ok(!SI.validateChange({ setting: "zipBatchSize", from: 10, to: 10.5, reason: "x" }).ok,
  "lot ZIP non entier refusé");
ok(!SI.validateChange(null).ok, "changement vide refusé");

/* --- 5. Application + journal avant/après + retour en arrière. --- */
SI._reset();
let res = SI.applyChange({ setting: "cacheTTLMs", from: 600000, to: 900000, reason: "cache utile" });
ok(res.ok && res.applied, "changement valide appliqué");
ok(SI.settings().cacheTTLMs === 900000, "réglage appliqué lu après écriture");
ok(SI.journal().length === 1 && SI.journal()[0].type === "change", "journal : entrée de changement");
ok(SI.journal()[0].before === 600000 && SI.journal()[0].after === 900000, "journal : avant/après enregistrés");
let bad = SI.applyChange({ setting: "cacheTTLMs", from: 900000, to: 99999999, reason: "x" });
ok(!bad.ok && bad.refused, "changement hors bornes refusé à l'application");
ok(SI.settings().cacheTTLMs === 900000, "réglage inchangé après refus");
ok(SI.journal().some((e) => e.type === "refused"), "journal : entrée de refus");
ok(SI.stats().applied === 1 && SI.stats().refused === 1, "compteurs appliqués/refusés");

/* Journal borné à 100 entrées. */
SI._reset();
for (let i = 0; i < 105; i++) SI.addJournalEntry(SI.buildJournalEntry({ type: "change", setting: "zipBatchSize", before: 10, after: 15, reason: "test" }));
ok(SI.journal().length === 100, "journal borné à 100 entrées");

/* --- 6. Suppression de fichier : jamais sans validation. --- */
SI._reset();
let del1 = SI.requestDeletion("assets/js/vieux.js", {});
ok(!del1.ok && del1.refused && del1.reason === "suppression-sans-validation", "suppression sans validation refusée");
let del2 = SI.requestDeletion("assets/js/vieux.js", { validated: true, humanApproved: false });
ok(!del2.ok && del2.refused, "suppression validée mais non approuvée refusée");
let del3 = SI.requestDeletion("assets/js/vieux.js", { validated: true, humanApproved: true });
ok(del3.ok && del3.recorded && del3.executed === false, "suppression approuvée enregistrée, jamais exécutée par le module");
ok(!del3.reason.includes("supprimé"), "aucune suppression exécutée");
ok(SI.requestDeletion("", { validated: true, humanApproved: true }).refused, "suppression sans chemin refusée");

/* --- 7. Mesures et découverte. --- */
SI._reset();
SI.registerModule("omega-drive.js", { sizeBytes: 30000, loadMs: 15, version: "1.4.0" });
ok(SI.registerModule("", {}).ok === false, "enregistrement sans nom refusé");
const m = SI.measure();
ok(m.moduleCount >= 3, "mesure : au moins 3 modules découverts (2 Performance + 1 manuel)");
ok(m.totalSizeBytes >= 57000, "mesure : taille totale = 12000 + 45000 + 30000");
ok(m.cacheHitRate === 0.8, "mesure : taux de cache lu dans FameCache (80/20)");
ok(typeof m.totalLoadMs === "number", "mesure : temps de chargement total numérique");

/* --- 8. Cycle complet + envoi Drive sans connexion. --- */
(async () => {
  const { api: SI2 } = makeSandbox();
  SI2._reset();
  const report = await SI2.runCycle({ sampleText: "a".repeat(1000) });
  ok(report.measured.cacheHitRate === 0.8, "cycle : mesure du cache dans le rapport");
  ok(Array.isArray(report.proposed) && report.proposed.length >= 1, "cycle : au moins une proposition (TTL allongé)");
  ok(report.applied.length >= 1, "cycle : au moins un réglage appliqué");
  ok(report.settings.cacheTTLMs === 900000, "cycle : TTL passé à 15 min");
  ok(SI2.stats().cycles === 1, "cycle : compteur de cycles");
  ok(SI2.journal().some((e) => e.type === "cycle"), "cycle : entrée de cycle journalisée");

  const sample = await SI2.measureSampleCompression("abcdefgh".repeat(200));
  ok(sample.ok === true && typeof sample.ratio === "number" && sample.ratio > 0 && sample.ratio <= 1,
    "mesure échantillon : ratio réel entre 0 et 1 via CompressionStream");
  const noSample = await SI2.measureSampleCompression("");
  ok(noSample.ok === false && noSample.ratio === null, "mesure échantillon vide = null");

  const drive = await SI2.uploadJournalToDrive();
  ok(drive.ok === false && drive.reason === "omega-drive-absent", "envoi Drive sans OmegaDrive = échec silencieux documenté");

  /* Cycle sans FameCache : taux inconnu, TTL inchangé, rien ne casse. */
  const { api: SI3 } = makeSandbox({ FameCache: undefined });
  SI3._reset();
  const report3 = await SI3.runCycle({});
  ok(report3.measured.cacheHitRate === null, "cycle sans FameCache : taux de cache null, pas inventé");
  ok(report3.settings.cacheTTLMs === 600000, "cycle sans FameCache : TTL inchangé");

  console.log("test-omega-self-improve.js : " + n + "/" + n + " tests OK");
})().catch((err) => { console.error("ECHEC :", err); process.exit(1); });
