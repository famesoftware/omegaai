#!/usr/bin/env node
/* OMEGA AI — Mémoire persistante v1.0.0 : tests (9 déc. 2026, Steve).
   Lot 1/4 du travail autonome OMEGA AI : mémoire stockée sur Drive
   (dossier « OMEGA AI »), résumés de conversation seulement (jamais le
   texte privé brut), préférences chiffrées AES-256-GCM, tâches,
   analyses, leçons. Lecture/écriture via omega-drive.js, compression +
   ZIP avant envoi (vrai FameZip ici, pas un faux), sauvegarde locale +
   index JSON, restauration au démarrage.
   Usage : node tests/test-omega-memory.js
   Zéro réseau, zéro clé, zéro compte : le Drive est simulé en mémoire,
   le ZIP est le vrai fame-zip.js, le chiffrement est le vrai WebCrypto
   de Node (AES-256-GCM). */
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

/* --- Chargeurs (vm, comme les autres tests de l'écosystème). --- */
function loadModule(relPath, extra) {
  const code = fs.readFileSync(relPath, "utf8");
  const sandbox = {
    console, Buffer, Blob, File, Response,
    TextEncoder, TextDecoder, atob, btoa,
    crypto, CompressionStream, DecompressionStream,
    setInterval, clearInterval, setTimeout, clearTimeout,
    Date, JSON, Math, Promise, Uint8Array, ArrayBuffer, Array,
    module: { exports: {} }, exports: {},
  };
  sandbox.window = undefined;
  sandbox.globalThis = sandbox;
  Object.assign(sandbox, extra || {});
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: path.basename(relPath) });
  return sandbox.module.exports;
}

const memPath = findFirst([
  ["..", "omega-memory.js"],                            // memoire/tests/ -> memoire/
  ["..", "assets", "js", "omega-memory.js"],             // dépôt omega-ai
]);
assert(memPath, "omega-memory.js introuvable depuis " + __dirname);
const memJs = fs.readFileSync(memPath, "utf8");
const OmegaMemory = loadModule(memPath);

const zipPath = findFirst([
  ["..", "..", "..", "fame-zip", "assets", "js", "fame-zip.js"],  // workspace
  ["..", "..", "..", "assets", "js", "fame-zip.js"],              // dépôt omega-ai
]);
assert(zipPath, "fame-zip.js introuvable depuis " + __dirname);
const FameZip = loadModule(zipPath);

/* --- Stockage local simulé (Map). --- */
function makeStorage() {
  const map = new Map();
  return {
    map,
    get: (k) => (map.has(k) ? map.get(k) : null),
    set: (k, v) => { map.set(k, v); return true; },
    remove: (k) => { map.delete(k); },
  };
}

/* --- Drive simulé en mémoire, avec le VRAI FameZip. --- */
function makeDrive({ connected = true } = {}) {
  const files = new Map(); // id -> { id, name, mimeType, modifiedTime, blob }
  let seq = 0;
  function store(name, blob, mimeType) {
    const id = "drive-id-" + String(++seq).padStart(4, "0") + "xxxxxxxxxx";
    const rec = { id, name, mimeType: mimeType || "application/octet-stream",
      modifiedTime: new Date(Date.now() + seq * 1000).toISOString(), blob };
    files.set(id, rec);
    return rec;
  }
  return {
    files,
    isConnected: () => connected,
    setConnected(v) { connected = !!v; },
    saveText(name, text, mimeType) {
      const blob = new Blob([String(text)], { type: mimeType || "text/plain;charset=utf-8" });
      const rec = store(name, blob, mimeType);
      return Promise.resolve({ ok: true, id: rec.id, name: rec.name, link: "https://drive.google.com/file/d/" + rec.id + "/view" });
    },
    uploadZip(zipFiles, meta) {
      const zipName = (meta && meta.zipOptions && meta.zipOptions.zipName) || ("memoire-test.zip");
      return FameZip.prepareZip(zipFiles, { zipName, compressor: null }).then((prep) => {
        if (!prep.ok) return { ok: false, reason: prep.reason || "zip-impossible" };
        const rec = store(zipName, prep.zipBlob, "application/zip");
        return { ok: true, id: rec.id, name: rec.name, zipName, report: prep };
      });
    },
    uploadCompressed() { return Promise.resolve({ ok: false, reason: "compression-absente" }); },
    listFiles() {
      return Promise.resolve({ ok: true, files: [...files.values()].map((f) => ({
        id: f.id, name: f.name, mimeType: f.mimeType,
        modifiedTime: f.modifiedTime, size: f.blob.size || 0,
        webViewLink: "https://drive.google.com/file/d/" + f.id + "/view",
      })) });
    },
    downloadZip(id) {
      const rec = files.get(id);
      if (!rec) return Promise.resolve({ ok: false, reason: "id-invalide" });
      return rec.blob.arrayBuffer().then((buf) => FameZip.unzip(buf)).then((unzipped) => ({
        ok: true, id, files: unzipped,
      })).catch((err) => ({ ok: false, reason: (err && err.message) || "zip-invalide" }));
    },
    downloadText(id) {
      const rec = files.get(id);
      if (!rec) return Promise.resolve({ ok: false, reason: "id-invalide" });
      return rec.blob.text().then((text) => ({ ok: true, id, text }));
    },
  };
}

async function main() {
  /* --- 1. Statique : version, aucun secret, aucun appel réseau direct. --- */
  ok(OmegaMemory.VERSION === "1.0.0", "version attendue 1.0.0");
  ok(OmegaMemory.DRIVE_ACCOUNT === "famesoftwaresupport@gmail.com", "compte Drive désigné");
  ok(OmegaMemory.DRIVE_QUOTA_BYTES === 107374182400, "quota 100 Go = 107374182400 o");
  ok(!/client_secret|api[_-]?key|mot de passe|password|clientId\s*=\s*["'][^"']+["']/.test(memJs),
    "secret ou identifiant client en dur — refusé");
  ok(!/fetch\s*\(|XMLHttpRequest|https?:\/\/[^"'\s]*drive\.googleapis/.test(memJs),
    "appel réseau direct : la mémoire ne parle à Drive que via OmegaDrive");
  ok((memJs.match(/window\.localStorage\.(getItem|setItem|removeItem)/g) || []).length === 3 &&
    /SNAPSHOT_KEY \+ "-" \+ _userId/.test(memJs) && /INDEX_KEY \+ "-" \+ _userId/.test(memJs),
    "localStorage : confiné à l'adaptateur (get/set/remove), clés snapshot/index par utilisateur seulement");
  ok(memJs.includes("AES-GCM"), "AES-GCM absent");
  ok(memJs.includes("omg1."), "préfixe de valeur chiffrée absent");

  /* --- 2. Résumé de conversation : jamais le texte brut. --- */
  const entries = [
    { who: "user", text: "Bonjour OMEGA, aide-moi à organiser la sortie du nouvel album de Fame Style et la promotion sur XchanGe.", at: "2026-12-09T10:00:00.000Z" },
    { who: "OMEGA", text: "Bien sûr, voici un plan de promotion en trois étapes pour l'album.", at: "2026-12-09T10:00:05.000Z" },
    { who: "user", text: "Parfait, ajoute aussi une analyse des écoutes Spotify de Fame Style.", at: "2026-12-09T10:01:00.000Z" },
    { who: "OMEGA", text: "Analyse prête : voici les chiffres des écoutes.", at: "2026-12-09T10:01:10.000Z" },
  ];
  const summary = OmegaMemory.summarizeConversation(entries, { site: "omega-ai", outcome: "plan-livre" });
  ok(summary.turns === 4 && summary.userTurns === 2 && summary.omegaTurns === 2, "comptes d'échanges");
  ok(summary.durationMs === 70000, "durée calculée (70 s)");
  ok(!("text" in summary) && !JSON.stringify(summary).includes("Bonjour OMEGA"),
    "le texte brut fuit dans le résumé");
  ok(Array.isArray(summary.topics) && summary.topics.length > 0 && summary.topics.length <= 5,
    "mots-clés extraits (1 à 5)");
  ok(summary.topics.includes("album") || summary.topics.includes("promotion") ||
    summary.topics.includes("xchange") || summary.topics.includes("spotify") ||
    summary.topics.includes("fame") || summary.topics.includes("style"),
    "mots-clés pertinents : " + summary.topics.join(","));
  ok(summary.outcome === "plan-livre" && summary.site === "omega-ai", "métadonnées conservées");
  const emptySummary = OmegaMemory.summarizeConversation([]);
  ok(emptySummary.turns === 0 && emptySummary.topics.length === 0, "résumé vide");

  /* --- 3. Enregistrement : refus du texte brut, plafonds. --- */
  OmegaMemory.resetForTests();
  OmegaMemory.init({ storage: makeStorage() });
  const bad = OmegaMemory.recordConversation({ text: "secret brut", turns: 1 });
  ok(!bad.ok && bad.reason === "texte-brut-refuse", "texte brut refusé à l'enregistrement");
  const rec = OmegaMemory.recordConversation(entries, { outcome: "plan-livre" });
  ok(rec.ok && rec.id, "conversation résumée enregistrée");
  ok(OmegaMemory.getMemory().conversations.length === 1, "1 conversation en mémoire");
  ok(!JSON.stringify(OmegaMemory.getMemory()).includes("Bonjour OMEGA"),
    "le snapshot local ne contient aucun texte brut");
  for (let i = 0; i < 205; i++) {
    OmegaMemory.recordConversation([{ who: "user", text: "demande numéro " + i }]);
  }
  ok(OmegaMemory.getMemory().conversations.length === 200, "plafond 200 conversations");

  /* --- 4. Préférences : clair accepté, personnel chiffré ou refusé. --- */
  OmegaMemory.resetForTests();
  const store4 = makeStorage();
  OmegaMemory.init({ storage: store4 });
  const pref = await OmegaMemory.recordPreference("langue", "fr");
  ok(pref.ok && pref.encrypted === false, "préférence non personnelle en clair");
  const noKey = await OmegaMemory.recordPreference("ville", "Trois-Rivières", { personal: true });
  ok(!noKey.ok && noKey.reason === "cle-absente", "personnel sans clé : refusé, jamais en clair");
  ok(!JSON.stringify(OmegaMemory.getMemory()).includes("Trois-Rivières"),
    "valeur personnelle refusée absente du snapshot");
  const key = OmegaMemory.generateKey();
  ok(Buffer.from(key, "base64").length === 32, "clé générée : 32 octets");
  ok(OmegaMemory.setEncryptionKey(key).ok, "clé acceptée");
  ok(OmegaMemory.hasEncryptionKey(), "clé présente en mémoire");
  const prefP = await OmegaMemory.recordPreference("ville", "Trois-Rivières", { personal: true });
  ok(prefP.ok && prefP.encrypted === true, "préférence personnelle chiffrée");
  const stored = OmegaMemory.getMemory().preferences.ville;
  ok(OmegaMemory.isEncryptedValue(stored.value) && !stored.value.includes("Trois"),
    "valeur stockée chiffrée (préfixe omg1., pas de clair)");
  const readBack = await OmegaMemory.getPreference("ville");
  ok(readBack.ok && readBack.value === "Trois-Rivières", "préférence déchiffrée à la lecture");
  const missing = await OmegaMemory.getPreference("absente");
  ok(!missing.ok && missing.reason === "introuvable", "préférence absente");
  ok(OmegaMemory.setEncryptionKey("trop-court").ok === false, "clé invalide refusée");

  /* --- 5. Chiffrement AES-256-GCM : aller-retour, mauvaise clé, altération. --- */
  const enc = await OmegaMemory.encryptPersonal("donnée personnelle de test", key);
  ok(enc.ok && OmegaMemory.isEncryptedValue(enc.value), "chiffrement ok");
  const dec = await OmegaMemory.decryptPersonal(enc.value, key);
  ok(dec.ok && dec.value === "donnée personnelle de test", "déchiffrement aller-retour");
  const otherKey = OmegaMemory.generateKey();
  const decWrong = await OmegaMemory.decryptPersonal(enc.value, otherKey);
  ok(!decWrong.ok, "mauvaise clé : déchiffrement refusé");
  const tampered = enc.value.slice(0, -4) + "AAAA";
  const decTampered = await OmegaMemory.decryptPersonal(tampered, key);
  ok(!decTampered.ok, "valeur altérée : déchiffrement refusé (tag GCM)");
  const decBad = await OmegaMemory.decryptPersonal("pas-chiffre", key);
  ok(!decBad.ok && decBad.reason === "format-invalide", "format non chiffré refusé");
  const encNoKey = await OmegaMemory.encryptPersonal("x", null);
  ok(!encNoKey.ok || encNoKey.value !== "x", "sans clé : pas de clair");
  OmegaMemory.clearEncryptionKey();
  ok(!OmegaMemory.hasEncryptionKey(), "clé effacée de la mémoire");

  /* --- 6. Tâches, analyses, leçons (déduplication). --- */
  OmegaMemory.resetForTests();
  OmegaMemory.init({ storage: makeStorage() });
  const task = OmegaMemory.recordTask({ title: "Analyse de minuit", result: "16 sites vérifiés, 200 partout", site: "omega-ai" });
  ok(task.ok && task.id, "tâche enregistrée");
  ok(OmegaMemory.recordTask({}).ok === false, "tâche sans titre refusée");
  const ana = OmegaMemory.recordAnalysis({ kind: "minuit", summary: "Progression 67,9 %", figures: { pct: 67.9 } });
  ok(ana.ok, "analyse enregistrée");
  ok(OmegaMemory.recordAnalysis({ summary: "sans kind" }).ok === false, "analyse sans kind refusée");
  const l1 = OmegaMemory.recordLesson({ lesson: "Ne jamais envoyer l'original sur Drive", context: "Drive v1.3.0" });
  const l2 = OmegaMemory.recordLesson({ lesson: "Ne jamais envoyer l'original sur Drive", context: "Drive v1.3.0" });
  ok(l1.ok && l2.ok && l1.id === l2.id && l2.appliedCount === 2, "leçon dédupliquée, compteur incrémenté");
  ok(OmegaMemory.getMemory().lessons.length === 1, "1 seule leçon stockée");
  ok(OmegaMemory.recordLesson({}).ok === false, "leçon vide refusée");
  ok(OmegaMemory.getSection("tasks").length === 1, "getSection tâches");
  ok(OmegaMemory.getSection("inexistante") === null, "section inconnue -> null");

  /* --- 7. Index JSON : comptes et dates seulement, aucune donnée personnelle. --- */
  const idx = OmegaMemory.buildIndex(OmegaMemory.getMemory());
  ok(idx.counts.tasks === 1 && idx.counts.analyses === 1 && idx.counts.lessons === 1, "comptes de l'index");
  ok(!JSON.stringify(idx).includes("Analyse de minuit") && !JSON.stringify(idx).includes("67,9"),
    "l'index ne contient aucune donnée de contenu");
  ok(typeof idx.bytes === "number" && idx.bytes > 0, "taille du snapshot dans l'index");

  /* --- 8. Sauvegarde locale + restauration, corruption, cloisonnement. --- */
  OmegaMemory.resetForTests();
  const store8 = makeStorage();
  OmegaMemory.init({ storage: store8, userId: "utilisateur-a" });
  OmegaMemory.recordTask({ title: "Tâche A" });
  const saved = OmegaMemory.saveLocal();
  ok(saved.ok && saved.bytes > 0, "sauvegarde locale ok");
  ok(OmegaMemory.isDirty() === false, "plus sale après sauvegarde");
  OmegaMemory.resetForTests();
  OmegaMemory.init({ storage: store8, userId: "utilisateur-a" });
  ok(OmegaMemory.getMemory().tasks.length === 1, "restauration locale au démarrage");
  OmegaMemory.resetForTests();
  OmegaMemory.init({ storage: store8, userId: "utilisateur-b" });
  ok(OmegaMemory.getMemory().tasks.length === 0, "cloisonnement : autre utilisateur, mémoire vide");
  const storeBad = makeStorage();
  storeBad.set("omega-memory-v1-utilisateur-a", "{json invalide");
  OmegaMemory.resetForTests();
  OmegaMemory.init({ storage: storeBad, userId: "utilisateur-a" });
  ok(OmegaMemory.getMemory().tasks.length === 0, "JSON corrompu : mémoire vide, pas de plantage");
  ok(OmegaMemory.loadLocal().ok === false, "loadLocal signale la corruption");

  /* --- 9. Fusion local + distant : union par id, plus récent gagne. --- */
  const local = { version: "1.0.0", userId: "u", createdAt: "2026-12-09T00:00:00.000Z",
    updatedAt: "2026-12-09T10:00:00.000Z",
    conversations: [{ id: "c1", date: "2026-12-09T09:00:00.000Z", turns: 2 }],
    preferences: { langue: { value: "fr", personal: false, updatedAt: "2026-12-09T09:00:00.000Z" } },
    tasks: [{ id: "t1", date: "2026-12-09T09:00:00.000Z", title: "ancienne" }],
    analyses: [], lessons: [] };
  const remote = { version: "1.0.0", userId: "u", createdAt: "2026-12-09T00:00:00.000Z",
    updatedAt: "2026-12-09T11:00:00.000Z",
    conversations: [{ id: "c2", date: "2026-12-09T10:30:00.000Z", turns: 3 }],
    preferences: { langue: { value: "en", personal: false, updatedAt: "2026-12-09T10:30:00.000Z" } },
    tasks: [{ id: "t1", date: "2026-12-09T09:00:00.000Z", title: "ancienne" },
      { id: "t2", date: "2026-12-09T10:00:00.000Z", title: "nouvelle" }],
    analyses: [], lessons: [] };
  const merged = OmegaMemory.mergeMemories(local, remote);
  ok(merged.conversations.length === 2, "fusion : union des conversations");
  ok(merged.tasks.length === 2, "fusion : union des tâches");
  ok(merged.preferences.langue.value === "en", "fusion : préférence la plus récente gagne");
  ok(merged.updatedAt === "2026-12-09T11:00:00.000Z", "fusion : updatedAt le plus récent");

  /* --- 10. Drive : sauvegarde ZIP réelle + restauration (vrai FameZip). --- */
  OmegaMemory.resetForTests();
  const store10 = makeStorage();
  const drive10 = makeDrive({ connected: true });
  OmegaMemory.init({ storage: store10, drive: drive10, userId: "utilisateur-a" });
  OmegaMemory.recordConversation(entries, { outcome: "plan-livre" });
  OmegaMemory.recordTask({ title: "Analyse de minuit", result: "16 sites vérifiés" });
  OmegaMemory.recordLesson({ lesson: "Vérifier en direct avant d'annoncer" });
  const up = await OmegaMemory.saveToDrive();
  ok(up.ok, "envoi Drive ok : " + (up.reason || ""));
  ok(up.compressed === true, "envoi compressé (ZIP)");
  ok(/^memoire-\d{4}-\d{2}-\d{2}-\d{4}\.zip$/.test(up.name), "nom de fichier memoire-AAAA-MM-JJ-HHMM.zip : " + up.name);
  const driveFiles = [...drive10.files.values()].map((f) => f.name);
  ok(driveFiles.includes("memoire-index.json"), "index JSON envoyé sur Drive");
  ok(driveFiles.some((f) => f.startsWith("memoire-") && f.endsWith(".zip")), "ZIP mémoire envoyé sur Drive");
  const zipRec = [...drive10.files.values()].find((f) => f.name.endsWith(".zip"));
  ok(zipRec.blob.size > 0, "ZIP non vide");
  const zipHead = new Uint8Array(await zipRec.blob.arrayBuffer().then((b) => b.slice(0, 2)));
  ok(zipHead[0] === 0x50 && zipHead[1] === 0x4b, "ZIP valide (signature PK)");
  /* Le gain de compression se mesure sur un gros contenu : un snapshot
     de 200 conversations compresse réellement (DEFLATE). */
  const bigZip = await FameZip.prepareZip(
    [Object.assign(new Blob([JSON.stringify(OmegaMemory.getMemory()).repeat(20)], { type: "application/json" }), { name: "memoire.json" })],
    { zipName: "memoire-gros.zip", compressor: null });
  ok(bigZip.ok && bigZip.zipBytes < bigZip.originalBytes, "gros snapshot : ZIP plus petit que le JSON brut");
  /* Restauration depuis Drive dans une mémoire vide. */
  OmegaMemory.resetForTests();
  const store10b = makeStorage();
  OmegaMemory.init({ storage: store10b, drive: drive10, userId: "utilisateur-a" });
  ok(OmegaMemory.getMemory().tasks.length === 0, "mémoire vide avant restauration");
  const restored = await OmegaMemory.restoreFromDrive();
  ok(restored.ok, "restauration Drive ok : " + (restored.reason || ""));
  ok(OmegaMemory.getMemory().tasks.length === 1, "tâche restaurée depuis Drive");
  ok(OmegaMemory.getMemory().conversations.length === 1, "conversation restaurée depuis Drive");
  ok(OmegaMemory.getMemory().lessons.length === 1, "leçon restaurée depuis Drive");
  ok(!JSON.stringify(OmegaMemory.getMemory()).includes("Bonjour OMEGA"),
    "après restauration : toujours aucun texte brut");
  const restoredFull = await OmegaMemory.restore();
  ok(restoredFull.ok && restoredFull.source === "drive", "restore() : source Drive");

  /* --- 11. Drive non connecté / absent : refus propre, rien d'envoyé. --- */
  OmegaMemory.resetForTests();
  const driveOff = makeDrive({ connected: false });
  OmegaMemory.init({ storage: makeStorage(), drive: driveOff });
  OmegaMemory.recordTask({ title: "Tâche hors ligne" });
  const upOff = await OmegaMemory.saveToDrive();
  ok(!upOff.ok && upOff.reason === "drive-non-connecte", "envoi sans connexion refusé");
  ok(driveOff.files.size === 0, "rien envoyé sans connexion");
  const resOff = await OmegaMemory.restoreFromDrive();
  ok(!resOff.ok && resOff.reason === "drive-non-connecte", "restauration sans connexion refusée");
  OmegaMemory.resetForTests();
  OmegaMemory.init({ storage: makeStorage(), drive: null });
  const upNoDrive = await OmegaMemory.saveToDrive();
  ok(!upNoDrive.ok && upNoDrive.reason === "drive-non-disponible", "sans OmegaDrive : raison claire");
  const resNoDrive = await OmegaMemory.restore();
  ok(resNoDrive.source === "local", "restore() sans Drive : source locale");

  /* --- 12. Snapshot distant avec texte brut : refusé, jamais fusionné. --- */
  OmegaMemory.resetForTests();
  const drive12 = makeDrive({ connected: true });
  const evil = { version: "1.0.0", userId: "u", createdAt: "2026-12-09T00:00:00.000Z",
    updatedAt: "2026-12-09T12:00:00.000Z",
    conversations: [{ id: "evil", date: "2026-12-09T12:00:00.000Z", turns: 1, text: "texte privé brut" }],
    preferences: {}, tasks: [], analyses: [], lessons: [] };
  const evilBlob = new Blob([JSON.stringify(evil)], { type: "application/json" });
  evilBlob.name = "memoire.json";
  await drive12.uploadZip([evilBlob], { zipOptions: { zipName: "memoire-2026-12-09-1200.zip" } });
  OmegaMemory.init({ storage: makeStorage(), drive: drive12 });
  const resEvil = await OmegaMemory.restoreFromDrive();
  ok(!resEvil.ok && resEvil.reason === "texte-brut-refuse", "snapshot distant avec texte brut refusé");
  ok(OmegaMemory.getMemory().conversations.length === 0, "rien fusionné depuis le snapshot refusé");

  /* --- 13. latestMemoryFile : le plus récent, index ignoré. --- */
  const picked = OmegaMemory.latestMemoryFile([
    { name: "memoire-index.json", modifiedTime: "2026-12-09T12:00:00.000Z" },
    { name: "memoire-2026-12-09-1000.zip", modifiedTime: "2026-12-09T10:00:00.000Z" },
    { name: "memoire-2026-12-09-1100.zip", modifiedTime: "2026-12-09T11:00:00.000Z" },
    { name: "autre.txt", modifiedTime: "2026-12-09T13:00:00.000Z" },
  ]);
  ok(picked && picked.name === "memoire-2026-12-09-1100.zip", "fichier mémoire le plus récent choisi");
  ok(OmegaMemory.latestMemoryFile([]) === null, "aucun fichier -> null");
  ok(/^memoire-\d{4}-\d{2}-\d{2}-\d{4}\.zip$/.test(OmegaMemory.memoryZipName()), "nom ZIP horodaté");

  /* --- 14. Sauvegarde périodique + quota. --- */
  OmegaMemory.resetForTests();
  const store14 = makeStorage();
  OmegaMemory.init({ storage: store14 });
  OmegaMemory.recordTask({ title: "Tâche autosave" });
  const auto = OmegaMemory.startAutosave(50);
  ok(auto.ok && auto.intervalMs === 50, "autosave démarré");
  await new Promise((r) => setTimeout(r, 130));
  ok(OmegaMemory.stopAutosave().ok, "autosave arrêté");
  const savedAuto = JSON.parse(store14.get("omega-memory-v1-local"));
  ok(savedAuto && savedAuto.tasks.length === 1, "autosave a écrit le snapshot local");
  const quota = OmegaMemory.quotaStatus();
  ok(quota.quotaBytes === 107374182400, "quota 100 Go exposé");
  ok(quota.driveBytesKnown === false && quota.driveBytes === null,
    "usage Drive inconnu côté client — signalé tel quel");
  ok(quota.localBytes > 0 && quota.pct < 0.001, "usage local mesuré, part du quota");

  console.log("test-omega-memory.js : " + n + "/" + n + " tests passent.");
}

main().then(() => { process.exit(0); }).catch((err) => {
  console.error("ÉCHEC après " + n + " assertions : " + (err && err.stack || err));
  process.exit(1);
});
