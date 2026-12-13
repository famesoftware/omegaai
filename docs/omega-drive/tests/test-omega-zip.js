#!/usr/bin/env node
/* Fame Software — ZIP côté client : tests (8 déc. 2026, Steve).
   OMEGA AI + XchanGe : regrouper plusieurs fichiers en un seul ZIP avant
   l'envoi sur Drive, gain affiché avant/après, décompression à la
   récupération. Pipeline : ANALYSE -> COMPRESSION -> ZIP.
   Usage : node tests/test-fame-zip.js (copie canonique dans fame-zip/,
   ou test-omega-zip.js dans docs/omega-drive/tests/, ou
   test-xchange-zip.js dans tests/ — le même fichier, le chargeur essaie
   plusieurs chemins relatifs).
   Zéro réseau, zéro clé. En Node, le compresseur média (canvas /
   MediaRecorder) n'existe pas : le banc utilise zlib deflateRaw comme
   compresseur de remplacement — une vraie étape de compression avant le
   ZIP — pour mesurer « ZIP seul » contre « compression + ZIP ». Dans le
   navigateur, c'est FameCompression (OMEGA AI) ou XchanGeCompression
   (XchanGe) qui fait cette étape. */
"use strict";
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const vm = require("vm");
const zlib = require("zlib");
const crypto = require("crypto");

let n = 0;
let skipped = [];
function ok(cond, msg) { n++; assert(cond, msg); }
function skip(msg) { skipped.push(msg); }

function findFirst(cands) {
  for (const c of cands) {
    const p = path.join(__dirname, ...c);
    if (fs.existsSync(p)) return p;
  }
  return null;
}

/* --- Chargeur du module (vm, comme les autres tests de l'écosystème). --- */
const zipPath = findFirst([
  ["..", "assets", "js", "fame-zip.js"],                    // fame-zip/tests/
  ["..", "..", "..", "assets", "js", "fame-zip.js"],        // omega docs/omega-drive/tests/
  ["..", "assets", "js", "fame-zip.js"],                    // xchange tests/
]);
assert(zipPath, "fame-zip.js introuvable depuis " + __dirname);
const zipJs = fs.readFileSync(zipPath, "utf8");

/* --- 1. Statique : aucun réseau, aucune donnée envoyée, repli STORE. --- */
ok(!/fetch\s*\(|XMLHttpRequest|localStorage|sessionStorage/.test(zipJs),
  "zip : appel réseau ou stockage local présent — refusé");
ok(zipJs.includes("CompressionStream"), "zip : CompressionStream (DEFLATE) absent");
ok(zipJs.includes("DecompressionStream"), "zip : DecompressionStream (lecture) absent");
ok(zipJs.includes("STORE") || zipJs.includes("method: 0") || zipJs.includes("method === 8 ? 20 : 10"),
  "zip : repli STORE absent");
ok(zipJs.includes("ANALYSE") && zipJs.includes("COMPRESSION") && zipJs.includes("ZIP"),
  "zip : l'ordre analyse -> compression -> ZIP n'est pas documenté");
ok(!/drive\.file/.test(zipJs) || zipJs.includes("ne fait que préparer le ZIP"),
  "zip : le module ne doit pas toucher aux règles OAuth");
ok(zipJs.includes("famesoftwaresupport@gmail.com") && zipJs.includes("4tedybear@gmail.com"),
  "zip : les comptes Drive désignés ne sont pas rappelés");

/* --- Contexte vm : globaux navigateur/Node nécessaires au module. --- */
const sandbox = {
  console: console,
  Blob: Blob, File: File,
  CompressionStream: CompressionStream, DecompressionStream: DecompressionStream,
  Response: Response, TextEncoder: TextEncoder, TextDecoder: TextDecoder,
  URL: URL, setTimeout: setTimeout, clearTimeout: clearTimeout,
  Uint8Array: Uint8Array, ArrayBuffer: ArrayBuffer,
  module: { exports: {} },
};
sandbox.window = undefined;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(zipJs, sandbox);
const Zip = sandbox.module.exports;
ok(Zip && Zip.VERSION === "1.1.0", "zip : VERSION 1.1.0 absente");
ok(typeof Zip.createZip === "function" && typeof Zip.unzip === "function" &&
  typeof Zip.prepareZip === "function" && typeof Zip.analyseFile === "function",
  "zip : API incomplète (createZip/unzip/prepareZip/analyseFile)");

/* --- 2. Helpers purs. --- */
ok(Zip.formatBytes(500) === "500 o", "formatBytes 500 o");
ok(Zip.formatBytes(2048) === "2.0 Ko", "formatBytes 2 Ko");
ok(Zip.formatBytes(3 * 1024 * 1024) === "3.0 Mo", "formatBytes 3 Mo");
ok(Zip.savedPct(1000, 250) === 75, "savedPct 1000 -> 250 = 75 %");
ok(Zip.savedPct(1000, 1000) === 0, "savedPct sans gain = 0");
ok(Zip.savedPct(0, 0) === 0, "savedPct 0/0 = 0");
ok(Zip.crc32(new TextEncoder().encode("123456789")) === 0xCBF43926,
  "crc32 : vecteur connu 123456789 -> 0xCBF43926");
if (typeof zlib.crc32 === "function") {
  ok(Zip.crc32(new TextEncoder().encode("bonjour monde")) === zlib.crc32("bonjour monde"),
    "crc32 : différent de zlib.crc32");
}
ok(Zip.safeZipName("/absolu/../etc/passwd") === "absolu/etc/passwd", "safeZipName : « .. » et racine retirés");
ok(Zip.safeZipName("") === "fichier", "safeZipName : vide -> fichier");
ok(Zip.kindOf("image/png", "a.png") === "image", "kindOf image");
ok(Zip.kindOf("audio/mpeg", "a.mp3") === "audio", "kindOf audio");
ok(Zip.kindOf("video/mp4", "a.mp4") === "video", "kindOf video");
ok(Zip.kindOf("text/plain", "a.txt") === "text", "kindOf text");
ok(Zip.kindOf("", "a.bin") === "other", "kindOf other");
ok(/\.zip$/.test(Zip.zipNameFor("omega-fichiers")), "zipNameFor : suffixe .zip");

(async function main() {
  /* --- 3. Analyse (sans navigateur : type + taille, jamais d'erreur). --- */
  const aTxt = await Zip.analyseFile(new File(["bonjour"], "note.txt", { type: "text/plain" }));
  ok(aTxt.kind === "text" && aTxt.size === 7 && aTxt.ext === "txt", "analyse : texte");
  const aImg = await Zip.analyseFile(new File([new Uint8Array(10)], "photo.jpg", { type: "image/jpeg" }));
  ok(aImg.kind === "image" && aImg.alreadyCompressed === true, "analyse : image déjà compressée");
  const aRnd = await Zip.analyseFile(new File([new Uint8Array(10)], "donnees.bin", { type: "application/octet-stream" }));
  ok(aRnd.kind === "other" && aRnd.alreadyCompressed === false, "analyse : binaire");

  /* --- 4. Aller-retour ZIP : contenu identique, CRC vérifié, noms intacts. --- */
  const lorem = "Lorem ipsum dolor sit amet, consectetur adipiscing elit. ".repeat(4000);
  const json = JSON.stringify({ a: Array.from({ length: 500 }, (_, i) => ({ i: i, s: "texte-" + i })) });
  const random = crypto.randomBytes(100 * 1024);
  const files = [
    new File([lorem], "texte.txt", { type: "text/plain" }),
    new File([json], "donnees.json", { type: "application/json" }),
    new File([random], "aleatoire.bin", { type: "application/octet-stream" }),
    new File([""], "vide.txt", { type: "text/plain" }),
    new File(["café ☕"], "café-unicode.txt", { type: "text/plain" }),
    new File(["doublon"], "meme.txt", { type: "text/plain" }),
    new File(["doublon"], "meme.txt", { type: "text/plain" }),
  ];
  const z = await Zip.createZip(files.map((f) => ({ name: f.name, data: f })));
  ok(z.blob instanceof Blob && z.blob.type === "application/zip", "createZip : Blob application/zip");
  ok(z.entries.length === 7, "createZip : 7 entrées");
  const byName = {};
  z.entries.forEach((e) => { byName[e.name] = e; });
  ok(byName["meme.txt"] && byName["meme (2).txt"], "createZip : doublons renommés (2)");
  ok(byName["texte.txt"].method === 8 && byName["texte.txt"].storedBytes < byName["texte.txt"].originalBytes,
    "createZip : texte en DEFLATE, plus petit");
  ok(byName["aleatoire.bin"].method === 0 || byName["aleatoire.bin"].storedBytes >= byName["aleatoire.bin"].originalBytes - 16,
    "createZip : aléatoire non gonflé par DEFLATE");
  ok(byName["vide.txt"].storedBytes === 0, "createZip : fichier vide");
  const out = await Zip.unzip(z.blob);
  ok(out.length === 7, "unzip : 7 fichiers");
  for (const f of files) {
    const got = out.find((o) => o.name === f.name || (f.name === "meme.txt" && (o.name === "meme.txt" || o.name === "meme (2).txt")));
    ok(got, "unzip : " + f.name + " présent");
    ok(got.crcOk === true, "unzip : CRC ok pour " + got.name);
    const orig = new Uint8Array(await f.arrayBuffer());
    const back = new Uint8Array(await got.blob.arrayBuffer());
    ok(Buffer.from(orig).equals(Buffer.from(back)), "unzip : contenu identique pour " + got.name);
  }
  /* Contre-vérification du flux DEFLATE avec zlib (le ZIP est standard). */
  const zbytes = new Uint8Array(await z.blob.arrayBuffer());
  ok(zbytes[0] === 0x50 && zbytes[1] === 0x4B && zbytes[2] === 0x03 && zbytes[3] === 0x04,
    "zip : signature PK\\x03\\x04");
  const nameLen = zbytes[26] | (zbytes[27] << 8);
  const extraLen = zbytes[28] | (zbytes[29] << 8);
  const compSize = (zbytes[18] | (zbytes[19] << 8) | (zbytes[20] << 16) | (zbytes[21] << 24)) >>> 0;
  const raw0 = zlib.inflateRawSync(Buffer.from(zbytes.slice(30 + nameLen + extraLen, 30 + nameLen + extraLen + compSize)));
  ok(raw0.toString("utf8") === lorem, "zip : flux DEFLATE lisible par zlib.inflateRawSync");

  /* --- 5. Repli STORE (sans CompressionStream) : regroupé, sans gain. --- */
  const zs = await Zip.createZip(
    [{ name: "a.txt", data: new File([lorem], "a.txt", { type: "text/plain" }) }],
    { deflate: false });
  ok(zs.entries[0].method === 0 && zs.entries[0].storedBytes === zs.entries[0].originalBytes,
    "STORE : méthode 0, taille inchangée");
  const outS = await Zip.unzip(zs.blob);
  ok(outS.length === 1 && outS[0].crcOk === true, "STORE : lecture ok");

  /* --- 6. Interopérabilité : un ZIP fait par Python se lit, et inversement. --- */
  try {
    const { execFileSync } = require("child_process");
    execFileSync("python3", ["-c",
      "import zipfile; z=zipfile.ZipFile('/tmp/fame-zip-interop.zip','w',zipfile.ZIP_DEFLATED); " +
      "z.writestr('python.txt','Bonjour depuis Python. '*500); z.writestr('binaire.bin', bytes(range(256))*40); z.close()"],
      { stdio: "ignore" });
    const pyZip = new Blob([fs.readFileSync("/tmp/fame-zip-interop.zip")], { type: "application/zip" });
    const pyOut = await Zip.unzip(pyZip);
    const pyTxt = pyOut.find((o) => o.name === "python.txt");
    ok(pyTxt && pyTxt.crcOk === true &&
      (await pyTxt.blob.text()) === "Bonjour depuis Python. ".repeat(500),
      "interop : ZIP Python (DEFLATE) décompressé, contenu identique");
    fs.unlinkSync("/tmp/fame-zip-interop.zip");
  } catch (e) {
    skip("interop Python indisponible : " + (e && e.message));
  }

  /* --- 7. GAINS MESURÉS : ZIP seul contre compression + ZIP. --- */
  const corpus = [
    new File([lorem], "rapport.txt", { type: "text/plain" }),
    new File([json], "export.json", { type: "application/json" }),
    new File(["journal d'événements\n".repeat(8000)], "journal.log", { type: "text/plain" }),
    new File([random], "photo-deja-compressee.bin", { type: "application/octet-stream" }),
  ];
  const totalOrig = corpus.reduce((s, f) => s + f.size, 0);
  /* STRICT v1.1.0 (ordre de Steve, 8 déc. 2026) : sans compresseur,
     RIEN n'est zippé tel quel — l'original n'est jamais envoyé. */
  const zipSeul = await Zip.prepareZip(corpus, { compressor: null, zipPrefix: "test-zip-seul" });
  ok(zipSeul.ok === false && zipSeul.reason === "compression-absente",
    "prepareZip STRICT : sans compresseur, refus (compression-absente)");
  ok(zipSeul.zipBlob === null && zipSeul.excluded.length === corpus.length,
    "prepareZip STRICT : sans compresseur, aucun fichier zippé, tous exclus");
  /* Référence basse : createZip seul (utilitaire bas niveau, hors
     pipeline strict) — sert de comparaison de gain, jamais d'envoi. */
  const zipSeulRaw = await Zip.createZip(
    corpus.map((f) => ({ name: f.name, data: f })), { deflate: true });
  ok(zipSeulRaw.blob.size < totalOrig, "createZip seul : plus petit que l'original");
  const zipSeulBytes = zipSeulRaw.blob.size;
  const zipSeulPct = Math.round((1 - zipSeulBytes / totalOrig) * 100);
  /* Compresseur de remplacement (Node) : vraie compression DEFLATE du
     texte avant le ZIP — dans le navigateur, FameCompression /
     XchanGeCompression fait cette étape (WebP/JPEG, 720p, Opus). */
  async function stubCompressor(file) {
    const buf = Buffer.from(await file.arrayBuffer());
    const textLike = /^text\//.test(file.type || "") || /json|xml|csv|javascript/.test(file.type || "");
    if (!textLike) {
      return { blob: file, name: file.name, compressed: false,
        originalBytes: buf.length, compressedBytes: buf.length, reason: "type-non-pris-en-charge" };
    }
    const comp = zlib.deflateRawSync(buf, { level: 9 });
    if (comp.length >= buf.length) {
      return { blob: file, name: file.name, compressed: false,
        originalBytes: buf.length, compressedBytes: buf.length, reason: "pas-plus-petit" };
    }
    const out = new File([comp], file.name, { type: "application/octet-stream" });
    return { blob: out, name: file.name, compressed: true,
      originalBytes: buf.length, compressedBytes: comp.length, reason: "ok" };
  }
  const zipComp = await Zip.prepareZip(corpus, { compressor: stubCompressor, zipPrefix: "test-comp-zip" });
  ok(zipComp.ok === true, "prepareZip compression+ZIP : ok");
  ok(zipComp.compressedBytes < zipComp.originalBytes, "prepareZip : la compression réduit avant le ZIP");
  ok(zipComp.zipBytes <= zipSeulBytes,
    "prepareZip : compression+ZIP <= ZIP seul (" + zipComp.zipBytes + " <= " + zipSeulBytes + ")");
  ok(zipComp.savedPct >= zipSeulPct, "prepareZip : gain total supérieur avec compression");
  /* STRICT : le fichier binaire incompressible est exclu (son
     compresseur rend « type-non-pris-en-charge », pas « pas-plus-petit »
     pour un déjà-compressé) — jamais zippé tel quel. */
  ok(zipComp.excluded.length === 1 && zipComp.excluded[0].name === "photo-deja-compressee.bin",
    "prepareZip STRICT : fichier non compressible exclu, jamais zippé tel quel");
  ok(zipComp.files.length === 3, "prepareZip STRICT : 3 fichiers inclus sur 4");
  const gains = { totalOrig: totalOrig, zipSeulBytes: zipSeulBytes,
    zipSeulPct: zipSeulPct, compBytes: zipComp.compressedBytes,
    compPct: zipComp.compressionSavedPct, compZipBytes: zipComp.zipBytes,
    compZipPct: zipComp.savedPct };
  console.log("GAINS MESURÉS (corpus " + Zip.formatBytes(totalOrig) + " : 3 textes + 1 binaire incompressible) :");
  console.log("  ZIP seul            : " + Zip.formatBytes(zipSeulBytes) + " (−" + zipSeulPct + " %)");
  console.log("  Compression seule   : " + Zip.formatBytes(zipComp.compressedBytes) + " (−" + zipComp.compressionSavedPct + " %)");
  console.log("  Compression + ZIP   : " + Zip.formatBytes(zipComp.zipBytes) + " (−" + zipComp.savedPct + " %)");
  /* Corpus 2 — « média brut » : 2 Mo de pixels simulés (RGBA dense).
     Le ZIP seul ne gagne presque rien ; la compression (redimensionnement
     simulé : 1 pixel sur 4 conservé, comme 1600 px -> 800 px) puis le ZIP
     divisent par ~4. Cas réel des photos/vidéos : c'est la compression
     média qui fait le gain, le ZIP regroupe en un seul envoi. */
  const rawPixels = crypto.randomBytes(2 * 1024 * 1024);
  const mediaFile = new File([rawPixels], "photo-brute.rgba", { type: "image/x-rgba" });
  /* STRICT v1.1.0 : sans compresseur, le média brut est refusé aussi. */
  const mediaRefuse = await Zip.prepareZip([mediaFile], { compressor: null, zipPrefix: "test-media-zip" });
  ok(mediaRefuse.ok === false && mediaRefuse.reason === "compression-absente",
    "média brut STRICT : sans compresseur, refus (compression-absente)");
  const mediaZipSeulRaw = await Zip.createZip(
    [{ name: mediaFile.name, data: mediaFile }], { deflate: true });
  const mediaZipSeulBytes = mediaZipSeulRaw.blob.size;
  const mediaZipSeulPct = Math.round((1 - mediaZipSeulBytes / mediaFile.size) * 100);
  async function resizeStub(file) {
    const buf = Buffer.from(await file.arrayBuffer());
    const out = Buffer.alloc(Math.ceil(buf.length / 4));
    for (let i = 0, j = 0; i < buf.length; i += 4, j++) out[j] = buf[i];
    const f = new File([out], file.name.replace(/\.rgba$/, ".webp"), { type: "image/webp" });
    return { blob: f, name: f.name, compressed: true,
      originalBytes: buf.length, compressedBytes: out.length, reason: "ok" };
  }
  const mediaZipComp = await Zip.prepareZip([mediaFile], { compressor: resizeStub, zipPrefix: "test-media-comp-zip" });
  ok(mediaZipSeulPct <= 1, "média brut : ZIP seul ne gagne presque rien (" + mediaZipSeulPct + " %)");
  ok(mediaZipComp.zipBytes < mediaZipSeulBytes * 0.35,
    "média brut : compression+ZIP << ZIP seul (" + mediaZipComp.zipBytes + " < " + mediaZipSeulBytes + ")");
  ok(mediaZipComp.savedPct >= 70, "média brut : gain total >= 70 %");
  gains.mediaOrig = mediaFile.size;
  gains.mediaZipSeulBytes = mediaZipSeulBytes;
  gains.mediaZipSeulPct = mediaZipSeulPct;
  gains.mediaCompZipBytes = mediaZipComp.zipBytes;
  gains.mediaCompZipPct = mediaZipComp.savedPct;
  console.log("GAINS MESURÉS (média brut " + Zip.formatBytes(mediaFile.size) + " : pixels simulés) :");
  console.log("  ZIP seul            : " + Zip.formatBytes(mediaZipSeulBytes) + " (−" + mediaZipSeulPct + " %)");
  console.log("  Compression + ZIP   : " + Zip.formatBytes(mediaZipComp.zipBytes) + " (−" + mediaZipComp.savedPct + " %)");
  fs.writeFileSync(path.join(__dirname, "gains-mesures.json"), JSON.stringify(gains, null, 2) + "\n");
  /* STRICT v1.1.0 : compresseur en échec -> fichier exclu ; tous exclus -> aucun ZIP. */
  async function failingCompressor() { throw new Error("boom"); }
  const toutExclu = await Zip.prepareZip(corpus.slice(0, 2), { compressor: failingCompressor, zipPrefix: "test-tout-exclu" });
  ok(toutExclu.ok === false && toutExclu.reason === "tous-exclus" && toutExclu.zipBlob === null,
    "prepareZip STRICT : compresseur en échec, tous exclus, aucun ZIP");
  ok(toutExclu.excluded.length === 2, "prepareZip STRICT : 2 fichiers exclus listés");
  const mp3 = new File([random], "chanson.mp3", { type: "audio/mpeg" });
  async function mp3Compressor(file) {
    const buf = Buffer.from(await file.arrayBuffer());
    return { blob: file, name: file.name, compressed: false,
      originalBytes: buf.length, compressedBytes: buf.length, reason: "pas-plus-petit" };
  }
  const mp3Zip = await Zip.prepareZip([mp3], { compressor: mp3Compressor, zipPrefix: "test-mp3-zip" });
  ok(mp3Zip.ok === true && mp3Zip.files.length === 1,
    "prepareZip STRICT : MP3 déjà compressé inclus (compression tentée, DEFLATE du ZIP ensuite)");
  ok(Zip.formatGain(zipComp, "fr").indexOf("exclu") !== -1,
    "formatGain : fichiers exclus signalés dans la ligne de gain");

  /* --- 8. formatGain FR/EN, cas limites, ZIP invalide. --- */
  const fr = Zip.formatGain(zipComp, "fr");
  const en = Zip.formatGain(zipComp, "en");
  ok(fr.indexOf("ZIP :") === 0 && fr.indexOf("−" + zipComp.savedPct + " %") !== -1,
    "formatGain FR : ligne avec gain");
  ok(en.indexOf("ZIP:") === 0 && en.indexOf("compression") !== -1,
    "formatGain EN : ligne avec compression");
  const vide = await Zip.prepareZip([], {});
  ok(vide.ok === false && vide.reason === "aucun-fichier", "prepareZip vide : ok:false");
  let rejet = false;
  try { await Zip.unzip(new Blob(["ceci n'est pas un zip"], { type: "application/zip" })); }
  catch (e) { rejet = /zip-invalide/.test(e.message); }
  ok(rejet, "unzip : ZIP invalide rejeté");

  /* --- 9. Branchement Drive (si les modules sont présents à côté). --- */
  const omegaPath = findFirst([
    ["..", "..", "omega-drive", "assets", "js", "omega-drive.js"],   // fame-zip/tests/
    ["..", "..", "..", "assets", "js", "omega-drive.js"],        // omega docs/omega-drive/tests/
  ]);
  const xchangePath = findFirst([
    ["..", "..", "xchange-pages", "pages", "assets", "js", "xchange-drive.js"], // fame-zip/tests/
    ["..", "assets", "js", "xchange-drive.js"],                   // xchange tests/
  ]);
  function checkDrive(drivePath, label, account, folder) {
    const src = fs.readFileSync(drivePath, "utf8");
    ok(src.includes("https://www.googleapis.com/auth/drive.file"), label + " : portée drive.file");
    ok(!/auth\/drive["']/.test(src), label + " : portée large présente — refusée");
    ok(src.includes(account), label + " : compte désigné " + account);
    ok(src.includes(folder), label + " : dossier « " + folder + " »");
    ok(!/clientId\s*[:=]\s*["'][A-Za-z0-9]/.test(src), label + " : identifiant client en dur — refusé");
    ok(src.includes("uploadZip") && src.includes("downloadZip") && src.includes("prepareZipUpload"),
      label + " : uploadZip/downloadZip/prepareZipUpload absents");
    ok(!src.includes("compressWithCap"), label + " : plafond 2 Mo (chantier parallèle, décision en attente) introduit — refusé");
    ok(src.includes("FameZip"), label + " : FameZip non branché");
    /* Exécution : sans connexion, l'envoi refuse proprement ; la
       préparation du ZIP fonctionne hors ligne et rend son rapport. */
    const ctx = {
      console: console, Blob: Blob, File: File,
      CompressionStream: CompressionStream, DecompressionStream: DecompressionStream,
      Response: Response, TextEncoder: TextEncoder, TextDecoder: TextDecoder,
      URL: URL, setTimeout: setTimeout, clearTimeout: clearTimeout,
      Uint8Array: Uint8Array, ArrayBuffer: ArrayBuffer,
      module: { exports: {} }, document: undefined,
    };
    ctx.window = ctx;
    ctx.globalThis = ctx;
    vm.createContext(ctx);
    vm.runInContext(zipJs, ctx);
    vm.runInContext(src, ctx);
    const Drive = ctx.module.exports;
    ok(typeof Drive.uploadZip === "function" && typeof Drive.downloadZip === "function",
      label + " : API ZIP non exposée");
    return (async function () {
      const prep = await Drive.prepareZipUpload(corpus.slice(0, 2), { zipPrefix: "test-drive" });
      ok(prep.ok === false && prep.reason === "compression-absente",
        label + " : prepareZipUpload STRICT sans compresseur refuse (compression-absente), rien envoyé");
      const up = await Drive.uploadZip(corpus.slice(0, 1), {});
      ok(up.ok === false && (up.reason === "compression-absente" || up.reason === "drive-non-connecte"),
        label + " : uploadZip sans connexion/compresseur refuse proprement");
      const dl = await Drive.downloadZip("id-invalide-court");
      ok(dl.ok === false, label + " : downloadZip sans connexion refuse proprement");
    })();
  }
  if (omegaPath) {
    const src = fs.readFileSync(omegaPath, "utf8");
    ok(/VERSION = "1\.4\.[01]"/.test(src), "omega-drive : VERSION 1.4.x (ZIP strict en 1.4.1)");
    await checkDrive(omegaPath, "omega-drive", "famesoftwaresupport@gmail.com", "OMEGA AI");
  } else skip("omega-drive.js absent à côté — branchement OMEGA AI non vérifié");
  if (xchangePath) {
    const src = fs.readFileSync(xchangePath, "utf8");
    ok(/VERSION = "1\.[23]\.0"/.test(src), "xchange-drive : VERSION 1.2.0 ou 1.3.0 (ZIP ajouté en 1.2.0, règle « original jamais envoyé » en 1.3.0)");
    await checkDrive(xchangePath, "xchange-drive", "4tedybear@gmail.com", "XchanGe");
  } else skip("xchange-drive.js absent à côté — branchement XchanGe non vérifié");

  /* --- 10. Pages HTML : fame-zip.js chargé AVANT le module Drive. --- */
  const omegaHtml = findFirst([
    ["..", "..", "omega-drive-push", "index.html"],   // fame-zip/tests/
    ["..", "..", "..", "index.html"],                 // omega docs/omega-drive/tests/
  ]);
  if (omegaHtml) {
    const html = fs.readFileSync(omegaHtml, "utf8");
    ok(html.includes("assets/js/fame-zip.js"), "omega index.html : fame-zip.js absent");
    ok(html.indexOf("assets/js/fame-zip.js") < html.indexOf("assets/js/omega-drive.js"),
      "omega index.html : fame-zip.js doit être avant omega-drive.js");
  } else skip("index.html OMEGA AI absent à côté — chargement non vérifié");
  const xchangeHtml = findFirst([
    ["..", "..", "xchange-zip-push", "profils.html"], // fame-zip/tests/
    ["..", "profils.html"],                           // xchange tests/
  ]);
  if (xchangeHtml) {
    const html = fs.readFileSync(xchangeHtml, "utf8");
    ok(html.includes("assets/js/fame-zip.js"), "xchange profils.html : fame-zip.js absent");
    ok(html.indexOf("assets/js/fame-zip.js") < html.indexOf("assets/js/xchange-drive.js"),
      "xchange profils.html : fame-zip.js doit être avant xchange-drive.js");
  } else skip("profils.html XchanGe absent à côté — chargement non vérifié");

  console.log("OK " + n + " tests" + (skipped.length ? " (" + skipped.length + " ignoré(s) : " + skipped.join(" ; ") + ")" : ""));
})().catch(function (e) {
  console.error("ÉCHEC après " + n + " tests : " + (e && e.stack || e));
  process.exit(1);
});
