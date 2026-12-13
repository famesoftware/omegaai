/* ==========================================================================
   Fame Software — ZIP côté client v1.1.0 (8 déc. 2026, Steve)
   « Ils doivent pouvoir aussi créer des ZIP pour compresser davantage
   tous les fichiers. » — OMEGA AI et XchanGe regroupent plusieurs
   fichiers en un seul ZIP avant l'envoi sur leur Google Drive respectif,
   avec le gain affiché avant/après, et la décompression à la récupération.
   - Pipeline, dans l'ordre : 1. ANALYSE (type, taille, dimensions /
     durée quand le navigateur peut les lire) ; 2. COMPRESSION maximale
     (images WebP/JPEG, vidéos 720p max, audios Opus — par le module de
     compression de l'application, FameCompression ou XchanGeCompression) ;
     3. ZIP.
   - RÈGLE STRICTE v1.1.0 (ordre de Steve, 8 déc. 2026 : « OMEGA AI doit
     compresser les fichiers et les mettre en ZIP » — l'original n'est
     JAMAIS stocké, ni sur le site ni sur Drive) : sans compresseur
     chargé, RIEN n'est envoyé (raison « compression-absente ») ; un
     fichier dont la compression échoue ou qui ne devient pas plus petit
     est EXCLU du ZIP (listé dans `excluded`), jamais zippé tel quel —
     sauf un fichier déjà compressé (MP3/JPG/WebP/MP4…) dont le
     compresseur rend « pas-plus-petit » : l'étape de compression a bien
     eu lieu, et c'est le DEFLATE du ZIP qui s'applique ensuite. Si tous
     les fichiers sont exclus, aucun ZIP n'est créé.
     L'original n'est jamais stocké sur le site : seul le ZIP compressé
     part sur Drive. Le ZIP ne remplace pas la compression : il ajoute
     sa propre décompression (DEFLATE) par-dessus, et regroupe les
     fichiers en un seul envoi.
   - ZIP 100 % côté client, sans dépendance : écriture (STORE + DEFLATE
     via CompressionStream quand le navigateur le propose, STORE sinon)
     et lecture (décompression via DecompressionStream) ; CRC32 vérifié
     à la lecture ; noms UTF-8 ; pas de ZIP64 (fichiers < 4 Go).
   - Aucun réseau, aucun secret, aucune donnée envoyée : tout se fait
     sur l'appareil. Ne touche ni aux règles OAuth (drive.file, jeton
     en mémoire seulement) ni aux comptes Drive désignés (OMEGA AI =
     famesoftwaresupport@gmail.com, XchanGe = 4tedybear@gmail.com) — ce module
     ne fait que préparer le ZIP que les modules Drive envoient.
   - Sans CompressionStream (vieux navigateur, Node < 18) : le ZIP est
     créé en STORE — les fichiers sont quand même regroupés en un seul
     envoi, sans gain de taille. L'envoi n'est jamais bloqué par le ZIP.
   ========================================================================== */
(function () {
  "use strict";

  var VERSION = "1.1.0";
  var ZIP_MIME = "application/zip";
  var MAX_ENTRIES = 100;
  var MAX_ENTRY_BYTES = 0xFFFFFFFF; /* 4 Go - 1 : pas de ZIP64 */

  /* --- CRC32 (polynôme 0xEDB88320). --- */
  var CRC_TABLE = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(u8) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < u8.length; i++) c = CRC_TABLE[(c ^ u8[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  /* --- Binaires : petits utilitaires. --- */
  function u16(n) {
    var b = new Uint8Array(2);
    b[0] = n & 0xFF; b[1] = (n >> 8) & 0xFF;
    return b;
  }
  function u32(n) {
    var b = new Uint8Array(4);
    b[0] = n & 0xFF; b[1] = (n >> 8) & 0xFF;
    b[2] = (n >> 16) & 0xFF; b[3] = (n >> 24) & 0xFF;
    return b;
  }
  function concat(parts) {
    var total = 0;
    for (var i = 0; i < parts.length; i++) total += parts[i].length;
    var out = new Uint8Array(total);
    var off = 0;
    for (var j = 0; j < parts.length; j++) { out.set(parts[j], off); off += parts[j].length; }
    return out;
  }
  function utf8Encode(s) {
    if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(String(s));
    var str = unescape(encodeURIComponent(String(s)));
    var out = new Uint8Array(str.length);
    for (var i = 0; i < str.length; i++) out[i] = str.charCodeAt(i);
    return out;
  }
  function utf8Decode(u8) {
    if (typeof TextDecoder !== "undefined") return new TextDecoder("utf-8").decode(u8);
    var s = "";
    for (var i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
    return decodeURIComponent(escape(s));
  }
  function toBytes(data) {
    if (data == null) return Promise.resolve(new Uint8Array(0));
    if (data instanceof Uint8Array) return Promise.resolve(data);
    if (data instanceof ArrayBuffer) return Promise.resolve(new Uint8Array(data));
    if (typeof data === "string") return Promise.resolve(utf8Encode(data));
    if (typeof Blob !== "undefined" && data instanceof Blob) {
      if (typeof data.arrayBuffer === "function") {
        return data.arrayBuffer().then(function (ab) { return new Uint8Array(ab); });
      }
    }
    return Promise.resolve(utf8Encode(String(data)));
  }
  function readU16(u8, off) { return u8[off] | (u8[off + 1] << 8); }
  function readU32(u8, off) {
    return (u8[off] | (u8[off + 1] << 8) | (u8[off + 2] << 16) | (u8[off + 3] << 24)) >>> 0;
  }
  function dosDateTime(d) {
    d = (d instanceof Date) ? d : new Date(d || Date.now());
    var time = ((d.getHours() & 31) << 11) | ((d.getMinutes() & 63) << 5) |
      ((Math.floor(d.getSeconds() / 2)) & 31);
    var date = (((d.getFullYear() - 1980) & 127) << 9) |
      (((d.getMonth() + 1) & 15) << 5) | (d.getDate() & 31);
    return { time: time, date: date };
  }
  function fromDosDateTime(date, time) {
    return new Date(
      ((date >> 9) & 127) + 1980, ((date >> 5) & 15) - 1, date & 31,
      (time >> 11) & 31, (time >> 5) & 63, (time & 31) * 2);
  }

  /* --- DEFLATE / INFLATE via les flux web (navigateur moderne, Node 18+).
     Sans eux : null — l'appelant bascule en STORE (écriture) ou signale
     que la décompression est impossible (lecture). --- */
  function supportsDeflate() {
    return (typeof CompressionStream !== "undefined") &&
      (typeof DecompressionStream !== "undefined");
  }
  function streamTransform(StreamCtor, u8) {
    if (typeof StreamCtor === "undefined" || typeof Response === "undefined") {
      return Promise.resolve(null);
    }
    var stream;
    try {
      stream = new StreamCtor("deflate-raw");
    } catch (e) { return Promise.resolve(null); }
    /* Le lecteur doit être branché AVANT l'écriture : sinon, pour un
       gros fichier, l'écriture se bloque en attente de drainage
       (backpressure) et la promesse ne se résout jamais. */
    var result;
    try {
      result = new Response(stream.readable).arrayBuffer();
    } catch (e) { return Promise.resolve(null); }
    var writer = stream.writable.getWriter();
    return writer.write(u8).then(function () { return writer.close(); })
      .then(function () { return result; })
      .then(function (ab) { return new Uint8Array(ab); })
      .catch(function () { return null; });
  }
  function deflateRaw(u8) {
    return streamTransform(
      (typeof CompressionStream !== "undefined") ? CompressionStream : undefined, u8);
  }
  function inflateRaw(u8) {
    return streamTransform(
      (typeof DecompressionStream !== "undefined") ? DecompressionStream : undefined, u8);
  }

  function formatBytes(n) {
    n = Number(n) || 0;
    if (n < 1024) return n + " o";
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + " Ko";
    if (n < 1024 * 1024 * 1024) return (n / (1024 * 1024)).toFixed(1) + " Mo";
    return (n / (1024 * 1024 * 1024)).toFixed(2) + " Go";
  }
  function savedPct(before, after) {
    before = Number(before) || 0;
    after = Number(after) || 0;
    if (before <= 0) return 0;
    return Math.round((1 - after / before) * 100);
  }
  function nowStamp() {
    var d = new Date();
    function p(n) { return (n < 10 ? "0" : "") + n; }
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) +
      "-" + p(d.getHours()) + p(d.getMinutes());
  }
  function zipNameFor(prefix) {
    return (prefix || "fichiers") + "-" + nowStamp() + ".zip";
  }
  function extOf(name) {
    var m = /\.([A-Za-z0-9]{1,10})$/.exec(String(name || ""));
    return m ? m[1].toLowerCase() : "";
  }
  var MIME_BY_EXT = {
    txt: "text/plain", md: "text/markdown", json: "application/json",
    csv: "text/csv", log: "text/plain", xml: "application/xml",
    html: "text/html", css: "text/css", js: "text/javascript",
    png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg",
    webp: "image/webp", gif: "image/gif",
    mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg",
    webm: "video/webm", mp4: "video/mp4", mov: "video/quicktime",
    pdf: "application/pdf", zip: "application/zip"
  };
  function guessMime(name, fallback) {
    return MIME_BY_EXT[extOf(name)] || fallback || "application/octet-stream";
  }
  /* Déjà compressé : le ZIP ne gagnera quasiment rien sur ces contenus
     (il sert alors seulement à regrouper les fichiers en un seul envoi). */
  var ALREADY_COMPRESSED = {
    jpg: 1, jpeg: 1, webp: 1, png: 1, gif: 1, mp3: 1, opus: 1, ogg: 1,
    mp4: 1, webm: 1, mov: 1, zip: 1, gz: 1, bz2: 1, xz: 1, "7z": 1, rar: 1
  };
  function kindOf(mime, name) {
    var t = String(mime || "");
    if (/^image\//.test(t)) return "image";
    if (/^video\//.test(t)) return "video";
    if (/^audio\//.test(t)) return "audio";
    if (/^text\//.test(t) || /json|xml|javascript|csv/.test(t)) return "text";
    return "other";
  }
  /* Nom sûr dans un ZIP : pas de chemin absolu, pas de « .. », pas de
     séparateur Windows ; vide -> « fichier ». */
  function safeZipName(name) {
    var n = String(name || "fichier").replace(/\\/g, "/")
      .split("/").filter(function (p) { return p && p !== "." && p !== ".."; })
      .join("/");
    if (!n) n = "fichier";
    return n;
  }
  function dedupeNames(names) {
    var seen = {};
    return names.map(function (n) {
      var base = n;
      var i = 2;
      while (seen[base]) {
        var m = /^(.*?)(\.[A-Za-z0-9]{1,10})?$/.exec(n);
        base = m[1] + " (" + i + ")" + (m[2] || "");
        i++;
      }
      seen[base] = true;
      return base;
    });
  }

  /* --- Étape 1 : ANALYSE d'un fichier avant envoi. Ne rejette jamais :
     sans navigateur (Node, vieux navigateur), l'analyse se limite au
     type et à la taille. --- */
  function analyseFile(file) {
    var name = (file && file.name) || "fichier";
    var mime = (file && file.type) || guessMime(name);
    var size = (file && file.size != null) ? file.size : 0;
    var kind = kindOf(mime, name);
    var info = { name: name, mime: mime, size: size, kind: kind,
      ext: extOf(name), alreadyCompressed: !!ALREADY_COMPRESSED[extOf(name)],
      width: null, height: null, duration: null };
    /* Dimensions (image) / durée (audio, vidéo) : navigateur seulement,
       lecture des métadonnées, jamais d'envoi. */
    if (typeof document === "undefined" || typeof URL === "undefined" ||
        !URL.createObjectURL || (kind !== "image" && kind !== "video" && kind !== "audio")) {
      return Promise.resolve(info);
    }
    return new Promise(function (resolve) {
      var done = function () { resolve(info); };
      var guard = setTimeout(done, 5000);
      var url;
      try { url = URL.createObjectURL(file); } catch (e) { clearTimeout(guard); resolve(info); return; }
      var cleanup = function () { clearTimeout(guard); try { URL.revokeObjectURL(url); } catch (e) {} };
      if (kind === "image" && typeof Image !== "undefined") {
        var img = new Image();
        img.onload = function () { info.width = img.width; info.height = img.height; cleanup(); resolve(info); };
        img.onerror = function () { cleanup(); resolve(info); };
        img.src = url;
        return;
      }
      var media = document.createElement(kind === "video" ? "video" : "audio");
      media.preload = "metadata";
      media.onloadedmetadata = function () {
        if (isFinite(media.duration)) info.duration = media.duration;
        cleanup(); resolve(info);
      };
      media.onerror = function () { cleanup(); resolve(info); };
      media.src = url;
    });
  }

  /* --- Étape 3 : CRÉATION du ZIP. entries : { name, data, lastModified }.
     Retourne { blob, entries: [{ name, originalBytes, storedBytes,
     method, compressed }], totalOriginal, totalStored, savedPct }. --- */
  function createZip(entries, options) {
    options = options || {};
    var list = (entries || []).slice(0, MAX_ENTRIES);
    if (!list.length) return Promise.reject(new Error("aucun-fichier"));
    var useDeflate = options.deflate !== false;
    var names = dedupeNames(list.map(function (e) { return safeZipName(e.name || "fichier"); }));
    var chain = Promise.resolve([]);
    list.forEach(function (entry, idx) {
      chain = chain.then(function (acc) {
        return toBytes(entry.data).then(function (raw) {
          if (raw.length > MAX_ENTRY_BYTES) {
            throw new Error("fichier-trop-gros-pour-zip");
          }
          var tryDeflate = useDeflate && raw.length > 0;
          var deflated = tryDeflate ? deflateRaw(raw) : Promise.resolve(null);
          return deflated.then(function (comp) {
            var useComp = comp && comp.length < raw.length;
            var dos = dosDateTime(entry.lastModified);
            var nameBytes = utf8Encode(names[idx]);
            acc.push({ name: names[idx], nameBytes: nameBytes, raw: raw,
              data: useComp ? comp : raw, method: useComp ? 8 : 0,
              crc: crc32(raw), dos: dos });
            return acc;
          });
        });
      });
    });
    return chain.then(function (prepared) {
      var parts = [];
      var central = [];
      var offset = 0;
      prepared.forEach(function (p) {
        var header = concat([
          u32(0x04034b50), u16(p.method === 8 ? 20 : 10), u16(0x0800),
          u16(p.method), u16(p.dos.time), u16(p.dos.date),
          u32(p.crc), u32(p.data.length), u32(p.raw.length),
          u16(p.nameBytes.length), u16(0), p.nameBytes
        ]);
        parts.push(header, p.data);
        central.push(concat([
          u32(0x02014b50), u16(20), u16(p.method === 8 ? 20 : 10), u16(0x0800),
          u16(p.method), u16(p.dos.time), u16(p.dos.date),
          u32(p.crc), u32(p.data.length), u32(p.raw.length),
          u16(p.nameBytes.length), u16(0), u16(0), u16(0), u16(0),
          u32(0), u32(offset), p.nameBytes
        ]));
        offset += header.length + p.data.length;
      });
      var cdStart = offset;
      var cd = concat(central);
      parts.push(cd);
      offset += cd.length;
      parts.push(concat([
        u32(0x06054b50), u16(0), u16(0),
        u16(prepared.length), u16(prepared.length),
        u32(cd.length), u32(cdStart), u16(0)
      ]));
      var bytes = concat(parts);
      var blob;
      if (typeof Blob !== "undefined") {
        blob = new Blob([bytes], { type: ZIP_MIME });
      } else {
        blob = bytes;
      }
      var totalOriginal = 0;
      var totalStored = 0;
      var rows = prepared.map(function (p) {
        totalOriginal += p.raw.length;
        totalStored += p.data.length;
        return { name: p.name, originalBytes: p.raw.length,
          storedBytes: p.data.length, method: p.method,
          compressed: p.method === 8 };
      });
      return { blob: blob, entries: rows,
        totalOriginal: totalOriginal, totalStored: totalStored,
        savedPct: savedPct(totalOriginal, totalStored) };
    });
  }

  /* --- Décompression : lecture d'un ZIP (récupération depuis Drive).
     Retourne [{ name, blob, size, type, lastModified, method, crcOk }].
     Sans DecompressionStream, une entrée DEFLATE ne peut pas être lue :
     la promesse est rejetée (« decompression-non-supportee ») plutôt
     que de rendre un fichier faux. --- */
  function unzip(input) {
    return toBytes(input).then(function (u8) {
      var eocd = -1;
      var min = Math.max(0, u8.length - 65557);
      for (var i = u8.length - 22; i >= min; i--) {
        if (readU32(u8, i) === 0x06054b50 && (u8.length - i - 22) === readU16(u8, i + 20)) {
          eocd = i;
          break;
        }
      }
      if (eocd < 0) return Promise.reject(new Error("zip-invalide"));
      var count = readU16(u8, eocd + 10);
      var cdOffset = readU32(u8, eocd + 16);
      var files = [];
      var off = cdOffset;
      for (var n = 0; n < count; n++) {
        if (readU32(u8, off) !== 0x02014b50) {
          return Promise.reject(new Error("zip-invalide"));
        }
        var method = readU16(u8, off + 10);
        var time = readU16(u8, off + 12);
        var date = readU16(u8, off + 14);
        var crc = readU32(u8, off + 16);
        var compSize = readU32(u8, off + 20);
        var rawSize = readU32(u8, off + 24);
        var nameLen = readU16(u8, off + 28);
        var extraLen = readU16(u8, off + 30);
        var commentLen = readU16(u8, off + 32);
        var localOff = readU32(u8, off + 42);
        var name = utf8Decode(u8.slice(off + 46, off + 46 + nameLen));
        files.push({ name: name, method: method, time: time, date: date,
          crc: crc, compSize: compSize, rawSize: rawSize, localOff: localOff });
        off += 46 + nameLen + extraLen + commentLen;
      }
      var chain = Promise.resolve([]);
      files.forEach(function (f) {
        chain = chain.then(function (acc) {
          if (readU32(u8, f.localOff) !== 0x04034b50) {
            throw new Error("zip-invalide");
          }
          var nl = readU16(u8, f.localOff + 26);
          var el = readU16(u8, f.localOff + 28);
          var start = f.localOff + 30 + nl + el;
          var comp = u8.slice(start, start + f.compSize);
          var getRaw;
          if (f.method === 0) {
            getRaw = Promise.resolve(comp);
          } else if (f.method === 8) {
            getRaw = inflateRaw(comp).then(function (raw) {
              if (!raw) throw new Error("decompression-non-supportee");
              return raw;
            });
          } else {
            throw new Error("methode-zip-non-prise-en-charge");
          }
          return getRaw.then(function (raw) {
            var crcOk = crc32(raw) === f.crc && raw.length === f.rawSize;
            var blob;
            if (typeof Blob !== "undefined") {
              blob = new Blob([raw], { type: guessMime(f.name) });
            } else {
              blob = raw;
            }
            acc.push({ name: f.name, blob: blob, size: raw.length,
              type: guessMime(f.name), lastModified: fromDosDateTime(f.date, f.time),
              method: f.method, crcOk: crcOk });
            return acc;
          });
        });
      });
      return chain;
    });
  }

  /* --- Compresseur de l'application, s'il est chargé : FameCompression
     (OMEGA AI) ou XchanGeCompression (XchanGe). Même signature
     .compress(fichier, preset) -> { blob, name, compressedBytes,
     compressed, reason }. Absent -> l'original est zippé tel quel. --- */
  function defaultCompressor() {
    if (typeof window !== "undefined") {
      if (window.FameCompression && window.FameCompression.compress) return window.FameCompression;
      if (window.XchanGeCompression && window.XchanGeCompression.compress) return window.XchanGeCompression;
    }
    if (typeof globalThis !== "undefined") {
      if (globalThis.FameCompression && globalThis.FameCompression.compress) return globalThis.FameCompression;
      if (globalThis.XchanGeCompression && globalThis.XchanGeCompression.compress) return globalThis.XchanGeCompression;
    }
    return null;
  }

  /* --- Pipeline complet STRICT v1.1.0 : ANALYSE -> COMPRESSION -> ZIP.
     files : File[] / Blob[]. options : { zipName, zipPrefix, kind
     (preset : "post" | "attachment"), compressor (objet .compress ou
     fonction), deflate (true par défaut) }.
     Règle de Steve (8 déc. 2026) : l'original n'est JAMAIS envoyé.
     - Compresseur absent -> ok:false, raison « compression-absente »,
       rien n'est zippé, rien n'est envoyé.
     - Compression en échec -> fichier EXCLU (listé dans `excluded`),
       jamais zippé tel quel.
     - Compression sans gain (« pas-plus-petit ») -> fichier EXCLU,
       sauf fichier déjà compressé (MP3/JPG/WebP/MP4…) : l'étape de
       compression a eu lieu, le DEFLATE du ZIP s'applique ensuite.
     - Tous exclus -> ok:false, raison « tous-exclus », aucun ZIP.
     Retourne { ok, zipBlob, zipName, files: [lignes incluses],
     excluded: [lignes exclues], originalBytes, compressedBytes,
     zipBytes, compressionSavedPct, zipSavedPct, savedPct }. --- */
  function prepareZip(files, options) {
    options = options || {};
    var list = Array.prototype.slice.call(files || []);
    var kind = options.kind || "attachment";
    var compressor = ("compressor" in options) ? options.compressor : defaultCompressor();
    var zipName = options.zipName || zipNameFor(options.zipPrefix || "fichiers");
    var empty = { ok: false, reason: "aucun-fichier", zipBlob: null,
      zipName: zipName, files: [], excluded: [], originalBytes: 0, compressedBytes: 0,
      zipBytes: 0, compressionSavedPct: 0, zipSavedPct: 0, savedPct: 0 };
    if (!list.length) return Promise.resolve(empty);
    var useCompressor = compressor &&
      (typeof compressor.compress === "function" || typeof compressor === "function");
    if (!useCompressor) {
      /* Règle stricte : sans compresseur, rien n'est zippé tel quel. */
      var noComp = { ok: false, reason: "compression-absente", zipBlob: null,
        zipName: zipName,
        files: [],
        excluded: list.map(function (f) { return { name: (f && f.name) || "fichier",
          originalBytes: (f && f.size) || 0, reason: "compression-absente" }; }),
        originalBytes: list.reduce(function (s, f) { return s + ((f && f.size) || 0); }, 0),
        compressedBytes: 0, zipBytes: 0,
        compressionSavedPct: 0, zipSavedPct: 0, savedPct: 0 };
      return Promise.resolve(noComp);
    }
    var rows = [];
    var excluded = [];
    var chain = Promise.resolve();
    list.forEach(function (file) {
      chain = chain.then(function () { return analyseFile(file); })
        .then(function (info) {
          var row = { name: (file && file.name) || "fichier",
            kind: info.kind, mime: info.mime,
            originalBytes: (file && file.size) || 0,
            compressedBytes: (file && file.size) || 0,
            compressed: false, reason: "inchange",
            compressionAttempted: true,
            width: info.width, height: info.height, duration: info.duration,
            alreadyCompressed: info.alreadyCompressed };
          var blob = file;
          var call = (typeof compressor === "function")
            ? compressor(file, kind)
            : compressor.compress(file, kind);
          return Promise.resolve(call).then(function (c) {
            if (c && c.blob) {
              if (c.compressed) {
                row.compressedBytes = (c.compressedBytes != null) ? c.compressedBytes : c.blob.size;
                row.compressed = true;
                row.reason = c.reason || "ok";
                row.name = c.name || row.name;
                blob = c.blob;
                rows.push({ row: row, blob: blob });
              } else if (c.reason === "pas-plus-petit" && info.alreadyCompressed) {
                /* Déjà compressé : l'étape de compression a eu lieu,
                   le DEFLATE du ZIP s'applique ensuite. */
                row.compressedBytes = row.originalBytes;
                row.compressed = false;
                row.reason = "pas-plus-petit";
                rows.push({ row: row, blob: blob });
              } else {
                row.compressedBytes = row.originalBytes;
                row.reason = c.reason || "pas-plus-petit";
                excluded.push(row);
              }
            } else if (c && typeof c.size === "number" && typeof c.arrayBuffer === "function") {
              if (c.size < row.originalBytes) {
                row.compressedBytes = c.size;
                row.compressed = true;
                row.reason = "ok";
                row.name = c.name || row.name;
                blob = c;
                rows.push({ row: row, blob: blob });
              } else if (info.alreadyCompressed) {
                row.compressedBytes = row.originalBytes;
                row.reason = "pas-plus-petit";
                rows.push({ row: row, blob: blob });
              } else {
                row.reason = "pas-plus-petit";
                excluded.push(row);
              }
            } else {
              row.reason = "compression-impossible";
              excluded.push(row);
            }
          }).catch(function () {
            row.reason = "compression-impossible";
            excluded.push(row);
          });
        });
    });
    return chain.then(function () {
      if (!rows.length) {
        return { ok: false, reason: "tous-exclus", zipBlob: null,
          zipName: zipName, files: [], excluded: excluded,
          originalBytes: list.reduce(function (s, f) { return s + ((f && f.size) || 0); }, 0),
          compressedBytes: 0, zipBytes: 0,
          compressionSavedPct: 0, zipSavedPct: 0, savedPct: 0 };
      }
      var entries = rows.map(function (r) { return { name: r.row.name, data: r.blob }; });
      return createZip(entries, { deflate: options.deflate !== false })
        .then(function (z) {
          var originalBytes = 0;
          var compressedBytes = 0;
          rows.forEach(function (r, i) {
            originalBytes += r.row.originalBytes;
            compressedBytes += r.row.compressedBytes;
            r.row.zipBytes = z.entries[i] ? z.entries[i].storedBytes : r.row.compressedBytes;
            r.row.zipMethod = z.entries[i] ? z.entries[i].method : 0;
          });
          var zipBytes = (z.blob && z.blob.size != null) ? z.blob.size : z.totalStored;
          return { ok: true, zipBlob: z.blob, zipName: zipName,
            files: rows.map(function (r) { return r.row; }),
            excluded: excluded,
            originalBytes: originalBytes, compressedBytes: compressedBytes,
            zipBytes: zipBytes,
            compressionSavedPct: savedPct(originalBytes, compressedBytes),
            zipSavedPct: savedPct(compressedBytes, zipBytes),
            savedPct: savedPct(originalBytes, zipBytes) };
        });
    }).catch(function (err) {
      return { ok: false, reason: (err && err.message) || "zip-impossible",
        zipBlob: null, zipName: zipName, files: rows.map(function (r) { return r.row; }),
        excluded: excluded,
        originalBytes: 0, compressedBytes: 0, zipBytes: 0,
        compressionSavedPct: 0, zipSavedPct: 0, savedPct: 0 };
    });
  }

  /* --- Gain affiché avant/après (avant l'envoi). --- */
  function formatGain(report, lang) {
    var en = lang === "en";
    if (!report || !report.ok) {
      return en ? "ZIP not created." : "ZIP non créé.";
    }
    var n = (report.files || []).length;
    var line = (en ? "ZIP: " : "ZIP : ") + n +
      (en ? (n > 1 ? " files — " : " file — ") : (n > 1 ? " fichiers — " : " fichier — ")) +
      formatBytes(report.originalBytes) + " → " + formatBytes(report.zipBytes) +
      " (−" + report.savedPct + " %)";
    if (report.compressedBytes < report.originalBytes) {
      line += en
        ? " · including compression to " + formatBytes(report.compressedBytes) +
          " (−" + report.compressionSavedPct + "%)"
        : " · dont compression à " + formatBytes(report.compressedBytes) +
          " (−" + report.compressionSavedPct + " %)";
    }
    var ex = (report.excluded || []).length;
    if (ex) {
      line += en
        ? " · " + ex + " file(s) excluded (not compressed, original never sent)"
        : " · " + ex + " fichier(s) exclu(s) (non compressé, original jamais envoyé)";
    }
    return line;
  }

  var api = {
    VERSION: VERSION,
    ZIP_MIME: ZIP_MIME,
    MAX_ENTRIES: MAX_ENTRIES,
    createZip: createZip,
    unzip: unzip,
    analyseFile: analyseFile,
    prepareZip: prepareZip,
    formatGain: formatGain,
    formatBytes: formatBytes,
    savedPct: savedPct,
    zipNameFor: zipNameFor,
    supportsDeflate: supportsDeflate,
    crc32: crc32,
    safeZipName: safeZipName,
    guessMime: guessMime,
    kindOf: kindOf
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.FameZip = api;
  if (typeof globalThis !== "undefined") globalThis.FameZip = api;
})();
