#!/usr/bin/env node
/* OMEGA AI — Analyse + compression maximale avant envoi : tests (8 déc. 2026, Steve).
   Analyse avant envoi (type, taille, dimensions, durée, qualité) +
   images WebP/JPEG, vidéos 720p, audios Opus 96 kb/s, textes gzip /
   Ultra-Nano — qualité acceptable, gain affiché avant/après.
   L'original n'est JAMAIS stocké, ni sur OMEGA AI ni sur Google Drive :
   seul le fichier compressé part vers Drive (omega-drive.js v1.3.0,
   uploadCompressed). Plafond 2 Mo OMEGA AI (en attente de décision de
   Steve) non touché : c'est la taille compressée qui compte.
   Usage : node docs/omega-drive/tests/test-omega-compression.js
   (ou : node tests/test-omega-compression.js depuis omega-drive) */
"use strict";
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const vm = require("vm");
const zlib = require("zlib");

let n = 0;
function ok(cond, msg) { n++; assert(cond, msg); }

const compJs = fs.readFileSync(
  path.join(__dirname, "..", "..", "..", "assets", "js", "omega-compression.js"), "utf8");
const driveJs = fs.readFileSync(
  path.join(__dirname, "..", "..", "..", "assets", "js", "omega-drive.js"), "utf8");
const pushIndex = fs.readFileSync(
  path.join(__dirname, "..", "..", "..", "..", "omega-drive-push", "index.html"), "utf8");

/* --- 1. Statique : pas de secret, alias FameCompression (chemin ZIP),
   branchement dans l'index, règle « original jamais stocké ». --- */
ok(!/clientId\s*[:=]\s*["'][A-Za-z0-9]/.test(compJs),
  "compression : identifiant client OAuth en dur — refusé");
ok(!compJs.includes("famesoftware@gmail.com"),
  "compression : orthographe famesoftware (avec t) présente — refusée");
ok(compJs.includes("window.FameCompression"),
  "compression : alias FameCompression (chemin ZIP) absent");
ok(compJs.includes("window.OmegaCompression"),
  "compression : window.OmegaCompression absent");
ok(compJs.toLowerCase().includes("l'original n'est jamais stocké"),
  "compression : la règle « original jamais stocké » n'est pas documentée");
ok(compJs.includes("2 Mo"), "compression : le plafond 2 Mo n'est pas documenté");
ok(compJs.includes("PLAFOND 2 Mo"), "compression : le plafond 2 Mo n'est pas signalé");
ok(pushIndex.includes("assets/js/omega-compression.js"),
  "index : script omega-compression.js absent");
ok(pushIndex.indexOf("omega-compression.js") < pushIndex.indexOf("omega-drive.js"),
  "index : compression chargée après Drive");
ok(driveJs.includes("uploadCompressed"), "drive : uploadCompressed absent");
ok(driveJs.includes("uploadCompressed(file,"),
  "drive : le panneau n'envoie pas via uploadCompressed");

/* --- 2. Module en machine virtuelle (sans canvas : repli « non-supporte »). --- */
function loadCompression() {
  const sandbox = {
    console: console, setTimeout: setTimeout, clearTimeout: clearTimeout,
    Date: Date, Promise: Promise, JSON: JSON, Math: Math, Blob: Blob,
    URL: URL, Response: Response, CompressionStream: CompressionStream,
    DecompressionStream: DecompressionStream, TextEncoder: TextEncoder,
    module: { exports: {} }, window: undefined, document: undefined
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(compJs, sandbox, { filename: "omega-compression.js" });
  return { api: sandbox.module.exports, sandbox: sandbox };
}

(async function () {
  const { api: C, sandbox } = loadCompression();
  ok(C.VERSION === "1.0.0", "version ≠ 1.0.0");
  ok(typeof C.analyzeFile === "function", "analyzeFile absent");
  ok(typeof C.compressText === "function", "compressText absent");
  ok(typeof C.analysisLine === "function", "analysisLine absent");
  ok(typeof C.gainLine === "function", "gainLine absent");
  ok(sandbox.FameCompression === C, "alias FameCompression ≠ OmegaCompression");

  /* Dimensions cibles : jamais d'agrandissement, proportions gardées. */
  let d = C.targetDimensions(4000, 3000, 1600);
  ok(d.width === 1600 && d.height === 1200, "targetDimensions paysage : " + JSON.stringify(d));
  d = C.targetDimensions(1000, 4000, 1600);
  ok(d.width === 400 && d.height === 1600, "targetDimensions portrait : " + JSON.stringify(d));
  d = C.targetDimensions(800, 600, 1600);
  ok(d.width === 800 && d.height === 600 && d.scale === 1, "targetDimensions petit : agrandi !");

  /* Presets : bonne qualité visible, pas de destruction. */
  ok(C.PRESETS.creation.maxPx === 1600 && C.PRESETS.creation.quality === 0.80, "preset creation");
  ok(C.PRESETS.photo.maxPx === 512, "preset photo");
  ok(C.VIDEO_MAX_W === 1280 && C.VIDEO_MAX_H === 720, "preset vidéo ≠ 720p");
  ok(C.VIDEO_BITRATE === 2500000, "débit vidéo ≠ 2,5 Mb/s");
  ok(C.AUDIO_BITRATE === 96000, "débit audio ≠ 96 kb/s");

  /* Helpers : types, noms, format, durées, gains. */
  ok(C.typeOfFile({ type: "image/png" }) === "image", "typeOfFile image");
  ok(C.typeOfFile({ type: "video/mp4" }) === "video", "typeOfFile vidéo");
  ok(C.typeOfFile({ type: "audio/mpeg" }) === "audio", "typeOfFile audio");
  ok(C.typeOfFile({ type: "application/json" }) === "text", "typeOfFile JSON");
  ok(C.typeOfFile({ type: "text/plain" }) === "text", "typeOfFile texte");
  ok(C.typeOfFile({ type: "application/pdf" }) === "other", "typeOfFile autre");
  ok(C.newName("photo.JPG", "webp") === "photo.webp", "newName");
  ok(C.formatBytes(5 * 1024 * 1024) === "5.0 Mo", "formatBytes");
  ok(C.formatDuration(45) === "45 s", "formatDuration secondes");
  ok(C.formatDuration(83) === "1 min 23 s", "formatDuration minutes");
  ok(C.gainLine(4200000, 600000) === "4.0 Mo → 585.9 Ko (-86 %)", "gainLine : " + C.gainLine(4200000, 600000));
  ok(C.supportsCanvas() === false, "supportsCanvas vrai sans document (Node)");

  /* Analyse avant envoi : type, taille, dimensions, durée, qualité. */
  const img = new Blob(["x".repeat(1000)], { type: "image/jpeg" });
  img.name = "photo.jpg";
  const aImg = await C.analyzeFile(img, { width: 4000, height: 3000 });
  ok(aImg.kind === "image" && aImg.size === 1000, "analyzeFile image : type/taille");
  ok(aImg.width === 4000 && aImg.height === 3000, "analyzeFile image : dimensions");
  ok(aImg.quality.indexOf("WebP/JPEG") !== -1, "analyzeFile image : qualité absente");
  const vid = new Blob(["x".repeat(5000)], { type: "video/mp4" });
  vid.name = "clip.mp4";
  const aVid = await C.analyzeFile(vid, { width: 1920, height: 1080, duration: 60 });
  ok(aVid.kind === "video" && aVid.duration === 60, "analyzeFile vidéo : durée");
  ok(aVid.estimatedBytes === Math.round(60 * (2500000 + 128000) / 8),
    "analyzeFile vidéo : estimation ≠ durée × débit : " + aVid.estimatedBytes);
  const aud = new Blob(["x".repeat(2000)], { type: "audio/mpeg" });
  aud.name = "voix.mp3";
  const aAud = await C.analyzeFile(aud, { duration: 180 });
  ok(aAud.kind === "audio" && aAud.estimatedBytes === Math.round(180 * 96000 / 8),
    "analyzeFile audio : estimation ≠ durée × 96 kb/s : " + aAud.estimatedBytes);
  const lineFr = C.analysisLine(aImg);
  ok(lineFr.indexOf("photo.jpg") !== -1 && lineFr.indexOf("4000×3000 px") !== -1 &&
    lineFr.indexOf("qualité") !== -1, "analysisLine FR : " + lineFr);
  const lineEn = C.analysisLine(aVid, "en");
  ok(lineEn.indexOf("duration") !== -1 && lineEn.indexOf("quality") !== -1,
    "analysisLine EN : " + lineEn);

  /* Sans navigateur : la compression ne bloque jamais — l'original est
     renvoyé tel quel, marqué non compressé, avec son analyse. */
  const rImg = await C.compress(img, "creation");
  ok(rImg.compressed === false && rImg.blob === img, "compress image sans canvas : original perdu");
  ok(rImg.reason === "non-supporte", "compress image sans canvas : mauvaise raison : " + rImg.reason);
  ok(rImg.analysis && rImg.analysis.kind === "image", "compress image : analyse absente");
  ok(typeof rImg.gain === "string" && rImg.gain.indexOf("→") !== -1, "compress image : gain absent");
  const rVid = await C.compress(vid, "creation");
  ok(rVid.compressed === false && rVid.blob === vid, "compress vidéo sans navigateur : original perdu");
  const rAud = await C.compress(aud, "creation");
  ok(rAud.compressed === false && rAud.blob === aud && rAud.type === "audio",
    "compress audio sans navigateur : original perdu");
  const pdf = new Blob(["x"], { type: "application/pdf" });
  pdf.name = "doc.pdf";
  const rPdf = await C.compress(pdf, "creation");
  ok(rPdf.compressed === false && rPdf.reason === "type-non-pris-en-charge",
    "compress PDF : devrait être refusé proprement");
  const rNull = await C.compress(null, "creation");
  ok(rNull.compressed === false && rNull.reason === "fichier-vide", "compress null");

  /* --- 3. Textes : gzip sans perte, mesuré sur un vrai fichier. --- */
  const rapportPath = path.join(__dirname, "..", "..", "..", "..",
    "omega-ultra-nano", "rapports", "analyse-quotidienne-omega-2026-12-08.json");
  const rapportBuf = fs.readFileSync(rapportPath);
  const rapportFile = new Blob([rapportBuf], { type: "application/json" });
  rapportFile.name = "analyse-quotidienne-omega-2026-12-08.json";
  const rTxt = await C.compressText(rapportFile);
  ok(rTxt.compressed === true, "compressText JSON : non compressé : " + rTxt.reason);
  ok(rTxt.compressedBytes < rapportBuf.length * 0.5,
    "compressText JSON : gain < 50 % : " + rTxt.compressedBytes + " / " + rapportBuf.length);
  ok(rTxt.name.endsWith(".gz"), "compressText JSON : extension .gz absente : " + rTxt.name);
  /* Aller-retour gzip exact (décompression dans le test). */
  const gzBuf = Buffer.from(await rTxt.blob.arrayBuffer());
  const plain = zlib.gunzipSync(gzBuf).toString("utf8");
  ok(plain === rapportBuf.toString("utf8"), "compressText JSON : aller-retour gzip inexact");
  console.log("  gain mesuré JSON : " + rapportBuf.length + " → " + rTxt.compressedBytes +
    " o (-" + rTxt.savedPct + " %)");

  /* JSON tabulaire + OmegaUltraNano : encodage nano puis gzip. */
  sandbox.OmegaUltraNano = {
    encodeRows: function (rows) {
      return { nano: { v: 1, k: ["site", "lignes"], d: [], r: rows.map(function (r) { return [0, r.site, 1, r.lignes]; }) },
        stats: { octetsAvant: 100, octetsApres: 50 } };
    }
  };
  const rows = [];
  for (let i = 0; i < 20; i++) {
    rows.push({ site: i % 2 ? "omega-ai" : "xchange", lignes: 10 + i });
  }
  const rowsFile = new Blob([JSON.stringify(rows)], { type: "application/json" });
  rowsFile.name = "lignes.json";
  const rNano = await C.compressText(rowsFile);
  ok(rNano.compressed === true, "compressText nano : non compressé : " + rNano.reason);
  ok(rNano.name.indexOf("nano.json") !== -1, "compressText nano : nom nano absent : " + rNano.name);
  delete sandbox.OmegaUltraNano;

  console.log("test-omega-compression : " + n + "/" + n + " OK");
})().catch(function (err) { console.error(err); process.exit(1); });
