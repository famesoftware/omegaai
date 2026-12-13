/* ==========================================================================
   OMEGA AI — Analyse + compression maximale avant envoi v1.0.0
   (8 déc. 2026, Steve)
   « OMEGA AI et XchanGe doivent pouvoir analyser les fichiers et les
   compresser au maximum, en gardant une qualité d'images et de sons
   acceptable, pour emmagasiner le plus de choses possible dans leur
   Google Drive respectif. »
   - ANALYSE avant envoi : type, taille, dimensions (image/vidéo),
     durée (vidéo/audio), qualité estimée et taille compressée estimée —
     affichée AVANT l'envoi, avec le gain avant/après.
   - Images : redimensionnées + recompressées (WebP si le navigateur le
     supporte, sinon JPEG). Création 1600 px max q0.80, photo 512 px
     q0.82, couverture 1600 px q0.80.
   - Vidéos : ré-encodées (canvas + MediaRecorder) 1280x720 max,
     2,5 Mb/s vidéo + 128 kb/s audio, WebM VP9/Opus (VP8 en repli).
   - Audios : ré-encodés Opus 96 kb/s (WebM).
   - Textes / JSON : gzip sans perte (CompressionStream) ; tableaux
     JSON de lignes : encodage Ultra-Nano (OmegaUltraNano, si chargé)
     puis gzip. Les textes sont déjà petits : le gain est surtout sur
     les gros exports et les conversations longues.
   - L'ORIGINAL N'EST JAMAIS STOCKÉ : ni sur OMEGA AI, ni sur Google
     Drive — seul le fichier COMPRESSÉ part vers Drive (omega-drive.js
     v1.3.0, uploadCompressed). On ne grossit jamais un fichier : si la
     version réduite est plus lourde que l'original, on garde
     l'original pour l'usage local, sans copie Drive.
   - PLAFOND 2 Mo OMEGA AI (en attente de décision de Steve, non
     touché ici) : c'est la taille COMPRESSÉE qui compte — une photo
     de 5 Mo compressée à 0,5 Mo passe désormais sous le plafond, sans
     changer le plafond lui-même.
   - Sans les API navigateur nécessaires (vieux navigateur, Node) :
     l'original est renvoyé tel quel avec reason "non-supporte" — rien
     n'est jamais bloqué par la compression.
   - Alias `window.FameCompression` : c'est le nom que le chemin ZIP
     (omega-drive.js, prepareZipUpload) cherche comme compresseur —
     le ZIP d'OMEGA AI compresse donc avec ce module quand il est chargé.
   Aucun secret, aucune donnée envoyée : tout se fait sur l'appareil.
   ========================================================================== */
(function () {
  "use strict";

  var VERSION = "1.0.0";
  var PRESETS = {
    creation: { maxPx: 1600, quality: 0.80, skipUnderBytes: 200 * 1024 },
    photo: { maxPx: 512,  quality: 0.82, skipUnderBytes: 150 * 1024 },
    cover: { maxPx: 1600, quality: 0.80, skipUnderBytes: 200 * 1024 },
    post: { maxPx: 1600, quality: 0.80, skipUnderBytes: 200 * 1024 }
  };
  var NETWORK_PROFILE = "normal";
  var VIDEO_MAX_W = 1280;
  var VIDEO_MAX_H = 720;
  var VIDEO_BITRATE = 2500000;   /* 2,5 Mb/s : ~19 Mo par minute */
  var VIDEO_AUDIO_BITRATE = 128000;
  var AUDIO_BITRATE = 96000;     /* Opus 96 kb/s : ~0,7 Mo par minute */
  var TEXT_MIME = /^(text\/|application\/(json|xml|csv|javascript|.*\+json))/;

  var _webpSupported = null; /* Promise<bool> | null */

  function presetFor(name) {
    var preset = PRESETS[name] || PRESETS.creation;
    if (NETWORK_PROFILE !== "conserve") return preset;
    return {
      maxPx: Math.min(preset.maxPx, 1024),
      quality: Math.max(0.5, Math.min(preset.quality, 0.65)),
      skipUnderBytes: preset.skipUnderBytes
    };
  }
  function setNetworkProfile(profile) {
    if (profile !== "normal" && profile !== "conserve") {
      return { ok: false, reason: "profil-invalide", profile: NETWORK_PROFILE };
    }
    var previous = NETWORK_PROFILE;
    NETWORK_PROFILE = profile;
    return { ok: true, previous: previous, profile: NETWORK_PROFILE };
  }

  function formatBytes(n) {
    n = Number(n) || 0;
    if (n < 1024) return n + " o";
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + " Ko";
    if (n < 1024 * 1024 * 1024) return (n / (1024 * 1024)).toFixed(1) + " Mo";
    return (n / (1024 * 1024 * 1024)).toFixed(2) + " Go";
  }
  function targetDimensions(w, h, maxPx) {
    w = Math.max(1, Number(w) || 1);
    h = Math.max(1, Number(h) || 1);
    var scale = Math.min(1, maxPx / Math.max(w, h));
    return { width: Math.max(1, Math.round(w * scale)),
      height: Math.max(1, Math.round(h * scale)), scale: scale };
  }
  function newName(name, ext) {
    var base = String(name || "media").replace(/\.[A-Za-z0-9]{2,5}$/, "");
    if (!base) base = "media";
    return base + "." + ext;
  }
  function typeOfFile(file) {
    var t = String((file && file.type) || "");
    if (/^image\//.test(t)) return "image";
    if (/^video\//.test(t)) return "video";
    if (/^audio\//.test(t)) return "audio";
    if (TEXT_MIME.test(t)) return "text";
    return "other";
  }
  function result(blob, name, type, originalBytes, compressed, reason) {
    var cb = (blob && blob.size != null) ? blob.size : originalBytes;
    var saved = originalBytes > 0 ? Math.round((1 - cb / originalBytes) * 100) : 0;
    return { blob: blob, name: name, type: type,
      mime: (blob && blob.type) || "", originalBytes: originalBytes,
      compressedBytes: cb, savedPct: saved, compressed: !!compressed,
      reason: reason || (compressed ? "ok" : "inchange") };
  }
  function originalResult(file, reason) {
    return result(file, file ? file.name : "media", typeOfFile(file),
      file ? file.size : 0, false, reason || "inchange");
  }

  /* --- Analyse avant envoi : type, taille, dimensions, durée, qualité,
     taille compressée estimée. Lecture des métadonnées seulement. --- */
  function formatDuration(seconds) {
    var s = Math.max(0, Math.round(Number(seconds) || 0));
    if (s < 60) return s + " s";
    var m = Math.floor(s / 60);
    var r = s % 60;
    if (m < 60) return m + " min " + (r < 10 ? "0" : "") + r + " s";
    var h = Math.floor(m / 60);
    return h + " h " + (m % 60) + " min";
  }
  function qualityLabel(kind, presetName) {
    if (kind === "image") {
      var p = presetFor(presetName);
      return "bonne (WebP/JPEG q" + p.quality.toFixed(2) + ", " + p.maxPx + " px max)";
    }
    if (kind === "video") return "bonne (720p max, 2,5 Mb/s + 128 kb/s audio)";
    if (kind === "audio") return "bonne (Opus 96 kb/s)";
    if (kind === "text") return "maximale (gzip/Ultra-Nano, sans perte)";
    return "inchangee (type non compresse)";
  }
  function estimateCompressedBytes(a) {
    if (!a) return 0;
    if (a.kind === "image") {
      var dims = targetDimensions(a.width || 0, a.height || 0,
        presetFor(a.preset).maxPx);
      return Math.max(20 * 1024, Math.round(dims.width * dims.height * 0.18));
    }
    if (a.kind === "video" && a.duration) {
      return Math.round(a.duration * (VIDEO_BITRATE + VIDEO_AUDIO_BITRATE) / 8);
    }
    if (a.kind === "audio" && a.duration) {
      return Math.round(a.duration * AUDIO_BITRATE / 8);
    }
    if (a.kind === "text") return Math.round((a.size || 0) * 0.3);
    return a.size || 0;
  }
  function gainLine(beforeBytes, afterBytes) {
    var b = Number(beforeBytes) || 0;
    var a = Number(afterBytes) || 0;
    var pct = b > 0 ? Math.round((1 - a / b) * 100) : 0;
    return formatBytes(b) + " → " + formatBytes(a) + " (-" + pct + " %)";
  }
  function analysisLine(a, lang) {
    if (!a) return "";
    var en = lang === "en";
    var parts = [];
    parts.push(en ? "File" : "Fichier");
    parts.push((a.name || "media") + " (" + a.kind + ", " + formatBytes(a.size) + ")");
    if (a.width && a.height) parts.push(a.width + "×" + a.height + " px");
    if (a.duration) parts.push((en ? "duration " : "durée ") + formatDuration(a.duration));
    parts.push((en ? "quality: " : "qualité : ") + a.quality);
    if (a.estimatedBytes && a.estimatedBytes < a.size) {
      parts.push((en ? "estimated after compression: " : "estimé après compression : ") +
        formatBytes(a.estimatedBytes) + " (" + gainLine(a.size, a.estimatedBytes) + ")");
    }
    return parts.join(" — ");
  }
  function baseAnalysis(file, presetName) {
    var kind = typeOfFile(file);
    var a = { name: (file && file.name) || "media",
      kind: kind, mime: (file && file.type) || "",
      size: (file && file.size) || 0,
      width: null, height: null, duration: null,
      preset: presetName || "creation", quality: qualityLabel(kind, presetName),
      estimatedBytes: 0 };
    a.sizeLabel = formatBytes(a.size);
    a.estimatedBytes = estimateCompressedBytes(a);
    a.estimatedLabel = formatBytes(a.estimatedBytes);
    return a;
  }

  /* --- Détection des capacités (navigateur seulement). --- */
  function supportsCanvas() {
    try {
      return typeof document !== "undefined" &&
        !!document.createElement("canvas").getContext;
    } catch (e) { return false; }
  }
  function supportsWebP() {
    if (_webpSupported) return _webpSupported;
    if (!supportsCanvas()) {
      _webpSupported = Promise.resolve(false);
      return _webpSupported;
    }
    try {
      var c = document.createElement("canvas");
      _webpSupported = Promise.resolve(
        c.toDataURL("image/webp").indexOf("data:image/webp") === 0);
    } catch (e) {
      _webpSupported = Promise.resolve(false);
    }
    return _webpSupported;
  }
  function pickVideoMime() {
    if (typeof MediaRecorder === "undefined" ||
        !MediaRecorder.isTypeSupported) return "";
    var candidates = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus",
      "video/webm;codecs=vp9", "video/webm"];
    for (var i = 0; i < candidates.length; i++) {
      try { if (MediaRecorder.isTypeSupported(candidates[i])) return candidates[i]; } catch (e) {}
    }
    return "";
  }
  function pickAudioMime() {
    if (typeof MediaRecorder === "undefined" ||
        !MediaRecorder.isTypeSupported) return "";
    var candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"];
    for (var i = 0; i < candidates.length; i++) {
      try { if (MediaRecorder.isTypeSupported(candidates[i])) return candidates[i]; } catch (e) {}
    }
    return "";
  }
  function loadImage(blob) {
    return new Promise(function (resolve, reject) {
      if (typeof Image === "undefined" || typeof FileReader === "undefined") {
        reject(new Error("non-supporte"));
        return;
      }
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error("lecture-impossible")); };
      reader.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error("image-invalide")); };
        img.onload = function () { resolve(img); };
        img.src = reader.result;
      };
      reader.readAsDataURL(blob);
    });
  }
  function canvasToBlob(canvas, mime, quality) {
    return new Promise(function (resolve) {
      if (canvas.toBlob) {
        canvas.toBlob(function (b) { resolve(b); }, mime, quality);
        return;
      }
      try {
        var dataUrl = canvas.toDataURL(mime, quality);
        var parts = dataUrl.split(",");
        var bin = typeof atob !== "undefined" ? atob(parts[1]) : "";
        var u8 = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
        resolve(new Blob([u8], { type: mime }));
      } catch (e) { resolve(null); }
    });
  }
  function probeMedia(file, kind) {
    return new Promise(function (resolve) {
      var url = null;
      var done = function (info) {
        if (url) { try { URL.revokeObjectURL(url); } catch (e) {} }
        resolve(info || {});
      };
      var guard = setTimeout(function () { done({}); }, 15000);
      try { url = URL.createObjectURL(file); } catch (e) { clearTimeout(guard); done({}); return; }
      if (kind === "image") {
        loadImage(file).then(function (img) {
          clearTimeout(guard);
          done({ width: img.width, height: img.height });
        }).catch(function () { clearTimeout(guard); done({}); });
        return;
      }
      var tag = kind === "video" ? "video" : "audio";
      var el;
      try { el = document.createElement(tag); } catch (e) { clearTimeout(guard); done({}); return; }
      el.preload = "metadata";
      el.onloadedmetadata = function () {
        clearTimeout(guard);
        var info = { duration: el.duration || null };
        if (kind === "video") { info.width = el.videoWidth || null; info.height = el.videoHeight || null; }
        done(info);
      };
      el.onerror = function () { clearTimeout(guard); done({}); };
      el.src = url;
    });
  }
  function analyzeFile(file, probe) {
    var presetName = (probe && probe.preset) || "creation";
    var a = baseAnalysis(file, presetName);
    /* `probe` avec dimensions / durée (tests) : pas de sondage navigateur.
       `probe` avec preset seul : on sonde quand même les métadonnées. */
    if (probe && (probe.width || probe.height || probe.duration)) {
      if (probe.width) a.width = probe.width;
      if (probe.height) a.height = probe.height;
      if (probe.duration) a.duration = probe.duration;
      a.estimatedBytes = estimateCompressedBytes(a);
      a.estimatedLabel = formatBytes(a.estimatedBytes);
      return Promise.resolve(a);
    }
    if (typeof document === "undefined" || !file || a.kind === "other" || a.kind === "text") {
      return Promise.resolve(a);
    }
    return probeMedia(file, a.kind).then(function (info) {
      if (info.width) a.width = info.width;
      if (info.height) a.height = info.height;
      if (info.duration) a.duration = info.duration;
      a.estimatedBytes = estimateCompressedBytes(a);
      a.estimatedLabel = formatBytes(a.estimatedBytes);
      return a;
    });
  }

  /* --- Images : redimensionnement + WebP/JPEG. --- */
  function compressImage(blob, presetName) {
    var preset = presetFor(presetName);
    var originalBytes = blob ? blob.size : 0;
    if (!blob || !/^image\//.test(blob.type || "")) {
      return Promise.resolve(originalResult(blob, "pas-une-image"));
    }
    if (!supportsCanvas()) return Promise.resolve(originalResult(blob, "non-supporte"));
    return supportsWebP().then(function (webp) {
      return loadImage(blob).then(function (img) {
        var dims = targetDimensions(img.width, img.height, preset.maxPx);
        if (dims.scale === 1 && originalBytes <= preset.skipUnderBytes &&
            /^(image\/jpeg|image\/webp)$/.test(blob.type)) {
          return originalResult(blob, "deja-optimise");
        }
        var canvas = document.createElement("canvas");
        canvas.width = dims.width;
        canvas.height = dims.height;
        canvas.getContext("2d").drawImage(img, 0, 0, dims.width, dims.height);
        var mime = webp ? "image/webp" : "image/jpeg";
        var ext = webp ? "webp" : "jpg";
        return canvasToBlob(canvas, mime, preset.quality).then(function (out) {
          if (!out || out.size >= originalBytes) {
            return originalResult(blob, "pas-plus-petit");
          }
          return result(out, newName(blob.name, ext), "image",
            originalBytes, true, "ok");
        });
      });
    }).catch(function () { return originalResult(blob, "non-supporte"); });
  }

  /* --- Vidéos : ré-encodage 720p max, 2,5 Mb/s (canvas + MediaRecorder). --- */
  function supportsVideoRecompress() {
    try {
      return supportsCanvas() && typeof MediaRecorder !== "undefined" &&
        typeof document !== "undefined" &&
        !!document.createElement("canvas").captureStream &&
        typeof URL !== "undefined" && !!URL.createObjectURL;
    } catch (e) { return false; }
  }
  function compressVideo(file) {
    var originalBytes = file ? file.size : 0;
    if (!file || !/^video\//.test(file.type || "")) {
      return Promise.resolve(originalResult(file, "pas-une-video"));
    }
    if (!supportsVideoRecompress()) return Promise.resolve(originalResult(file, "non-supporte"));
    return new Promise(function (resolve) {
      var url = null;
      var settled = false;
      var done = function (r) {
        if (settled) return;
        settled = true;
        if (url) { try { URL.revokeObjectURL(url); } catch (e) {} }
        resolve(r);
      };
      try {
        url = URL.createObjectURL(file);
      } catch (e) { done(originalResult(file, "non-supporte")); return; }
      var video = document.createElement("video");
      video.muted = true;
      video.playsInline = true;
      video.preload = "auto";
      video.src = url;
      var guard = setTimeout(function () { done(originalResult(file, "delai-depasse")); }, 600000);
      video.onerror = function () { clearTimeout(guard); done(originalResult(file, "video-invalide")); };
      video.onloadedmetadata = function () {
        var dims = targetDimensions(video.videoWidth, video.videoHeight, VIDEO_MAX_W);
        if (dims.height > VIDEO_MAX_H) {
          dims = targetDimensions(video.videoWidth, video.videoHeight,
            Math.floor(VIDEO_MAX_H * video.videoWidth / Math.max(1, video.videoHeight)));
        }
        var canvas = document.createElement("canvas");
        canvas.width = dims.width;
        canvas.height = dims.height;
        var ctx = canvas.getContext("2d");
        var stream;
        try {
          stream = canvas.captureStream(30);
        } catch (e) { clearTimeout(guard); done(originalResult(file, "non-supporte")); return; }
        var audioCtx = null;
        try {
          var AC = window.AudioContext || window.webkitAudioContext;
          if (AC) {
            audioCtx = new AC();
            var srcNode = audioCtx.createMediaElementSource(video);
            var dest = audioCtx.createMediaStreamDestination();
            srcNode.connect(dest);
            dest.stream.getAudioTracks().forEach(function (tr) { stream.addTrack(tr); });
          }
        } catch (e) { /* vidéo sans piste audio utilisable : on continue muet */ }
        var mime = pickVideoMime();
        var rec;
        try {
          rec = mime
            ? new MediaRecorder(stream, { mimeType: mime,
                videoBitsPerSecond: VIDEO_BITRATE,
                audioBitsPerSecond: VIDEO_AUDIO_BITRATE })
            : new MediaRecorder(stream, { videoBitsPerSecond: VIDEO_BITRATE,
                audioBitsPerSecond: VIDEO_AUDIO_BITRATE });
        } catch (e) { clearTimeout(guard); done(originalResult(file, "non-supporte")); return; }
        var chunks = [];
        rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
        rec.onerror = function () { clearTimeout(guard); done(originalResult(file, "enregistrement-impossible")); };
        rec.onstop = function () {
          clearTimeout(guard);
          if (audioCtx) { try { audioCtx.close(); } catch (e) {} }
          var blob = new Blob(chunks, { type: rec.mimeType || "video/webm" });
          if (!blob.size || blob.size >= originalBytes) {
            done(originalResult(file, "pas-plus-petit"));
            return;
          }
          done(result(blob, newName(file.name, "webm"), "video",
            originalBytes, true, "ok"));
        };
        var drawTimer = null;
        var draw = function () {
          try { ctx.drawImage(video, 0, 0, dims.width, dims.height); } catch (e) {}
        };
        if (video.requestVideoFrameCallback) {
          var tick = function () {
            draw();
            if (!video.ended) { try { video.requestVideoFrameCallback(tick); } catch (e) {} }
          };
          try { video.requestVideoFrameCallback(tick); } catch (e) {}
        } else {
          drawTimer = setInterval(function () {
            if (video.ended) { clearInterval(drawTimer); return; }
            draw();
          }, 33);
        }
        video.onended = function () {
          if (drawTimer) clearInterval(drawTimer);
          try { rec.stop(); } catch (e) { done(originalResult(file, "enregistrement-impossible")); }
        };
        try {
          rec.start(500);
          var play = video.play();
          if (play && play.catch) play.catch(function () { done(originalResult(file, "lecture-impossible")); });
        } catch (e) { clearTimeout(guard); done(originalResult(file, "non-supporte")); }
      };
    });
  }

  /* --- Audios : ré-encodage Opus 96 kb/s (Web Audio + MediaRecorder). --- */
  function compressAudio(file) {
    var originalBytes = file ? file.size : 0;
    if (!file || !/^audio\//.test(file.type || "")) {
      return Promise.resolve(originalResult(file, "pas-un-audio"));
    }
    var AC = (typeof window !== "undefined") &&
      (window.AudioContext || window.webkitAudioContext);
    if (!AC || typeof MediaRecorder === "undefined" ||
        typeof file.arrayBuffer !== "function") {
      return Promise.resolve(originalResult(file, "non-supporte"));
    }
    var audioCtx;
    try { audioCtx = new AC(); } catch (e) {
      return Promise.resolve(originalResult(file, "non-supporte"));
    }
    return file.arrayBuffer().then(function (buf) {
      return audioCtx.decodeAudioData(buf);
    }).then(function (audioBuf) {
      return new Promise(function (resolve) {
        var settled = false;
        var done = function (r) {
          if (settled) return;
          settled = true;
          try { audioCtx.close(); } catch (e) {}
          resolve(r);
        };
        var guard = setTimeout(function () { done(originalResult(file, "delai-depasse")); },
          Math.min(600000, audioBuf.duration * 1000 + 15000));
        var src = audioCtx.createBufferSource();
        src.buffer = audioBuf;
        var dest = audioCtx.createMediaStreamDestination();
        src.connect(dest);
        var mime = pickAudioMime();
        var rec;
        try {
          rec = mime
            ? new MediaRecorder(dest.stream, { mimeType: mime, audioBitsPerSecond: AUDIO_BITRATE })
            : new MediaRecorder(dest.stream, { audioBitsPerSecond: AUDIO_BITRATE });
        } catch (e) { clearTimeout(guard); done(originalResult(file, "non-supporte")); return; }
        var chunks = [];
        rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
        rec.onerror = function () { clearTimeout(guard); done(originalResult(file, "enregistrement-impossible")); };
        rec.onstop = function () {
          clearTimeout(guard);
          var blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
          if (!blob.size || blob.size >= originalBytes) {
            done(originalResult(file, "pas-plus-petit"));
            return;
          }
          done(result(blob, newName(file.name, "webm"), "audio",
            originalBytes, true, "ok"));
        };
        src.onended = function () { try { rec.stop(); } catch (e) { done(originalResult(file, "enregistrement-impossible")); } };
        try {
          rec.start(500);
          src.start();
        } catch (e) { clearTimeout(guard); done(originalResult(file, "non-supporte")); }
      });
    }).catch(function () {
      try { audioCtx.close(); } catch (e) {}
      return originalResult(file, "non-supporte");
    });
  }

  /* --- Textes / JSON : gzip sans perte, ou Ultra-Nano pour les tableaux
     JSON de lignes (OmegaUltraNano, si chargé), puis gzip. --- */
  function ultraNanoApi() {
    if (typeof window !== "undefined" && window.OmegaUltraNano) return window.OmegaUltraNano;
    if (typeof globalThis !== "undefined" && globalThis.OmegaUltraNano) return globalThis.OmegaUltraNano;
    return null;
  }
  function gzipBlob(blob) {
    var CS = (typeof CompressionStream !== "undefined") ? CompressionStream : null;
    if (!CS || typeof blob.stream !== "function") return Promise.resolve(null);
    try {
      var stream = blob.stream().pipeThrough(new CS("gzip"));
      return new Response(stream).blob().then(function (gz) {
        return new Blob([gz], { type: "application/gzip" });
      });
    } catch (e) { return Promise.resolve(null); }
  }
  function compressText(file) {
    var originalBytes = file ? file.size : 0;
    if (!file || typeOfFile(file) !== "text") {
      return Promise.resolve(originalResult(file, "pas-un-texte"));
    }
    if (typeof file.text !== "function") {
      return Promise.resolve(originalResult(file, "non-supporte"));
    }
    return file.text().then(function (text) {
      var nano = ultraNanoApi();
      var payload = text;
      var ext = "gz";
      var mime = "application/gzip";
      if (nano && nano.encodeRows) {
        try {
          var parsed = JSON.parse(text);
          if (Array.isArray(parsed) && parsed.length &&
              parsed.every(function (r) { return r !== null && typeof r === "object" && !Array.isArray(r); })) {
            var enc = nano.encodeRows(parsed, {});
            payload = JSON.stringify(enc.nano);
            ext = "nano.json";
            mime = "application/json";
          }
        } catch (e) { /* pas du JSON tabulaire : gzip du texte brut */ }
      }
      var blob = new Blob([payload], { type: mime });
      blob.name = file.name || "omega-texte";
      if (ext === "gz") {
        return gzipBlob(blob).then(function (gz) {
          if (!gz || gz.size >= originalBytes) {
            return originalResult(file, "pas-plus-petit");
          }
          return result(gz, newName(file.name, "gz"), "text", originalBytes, true, "ok");
        });
      }
      return gzipBlob(blob).then(function (gz) {
        var out = (gz && gz.size < blob.size) ? gz : blob;
        var outExt = (gz && gz.size < blob.size) ? "nano.json.gz" : "nano.json";
        if (out.size >= originalBytes) {
          return originalResult(file, "pas-plus-petit");
        }
        return result(out, newName(file.name, outExt), "text", originalBytes, true, "ok");
      });
    }).catch(function () { return originalResult(file, "non-supporte"); });
  }

  /* --- Point d'entrée : analyse d'abord, puis compresse selon le type,
     jamais bloquant. Le résultat porte son analyse (avant) pour afficher
     le gain avant/après. --- */
  function compress(file, kind) {
    if (!file) return Promise.resolve(originalResult(file, "fichier-vide"));
    var t = typeOfFile(file);
    var run;
    if (t === "image") run = compressImage(file, kind || "creation");
    else if (t === "video") run = compressVideo(file);
    else if (t === "audio") run = compressAudio(file);
    else if (t === "text") run = compressText(file);
    else run = Promise.resolve(originalResult(file, "type-non-pris-en-charge"));
    return analyzeFile(file, { preset: kind || "creation" }).then(function (a) {
      return run.then(function (r) {
        r.analysis = a;
        r.gain = gainLine(r.originalBytes, r.compressedBytes);
        return r;
      });
    }).catch(function () { return run; });
  }

  var api = {
    VERSION: VERSION,
    PRESETS: PRESETS,
    setNetworkProfile: setNetworkProfile,
    networkProfile: function () { return NETWORK_PROFILE; },
    VIDEO_MAX_W: VIDEO_MAX_W,
    VIDEO_MAX_H: VIDEO_MAX_H,
    VIDEO_BITRATE: VIDEO_BITRATE,
    AUDIO_BITRATE: AUDIO_BITRATE,
    compress: compress,
    compressImage: compressImage,
    compressVideo: compressVideo,
    compressAudio: compressAudio,
    compressText: compressText,
    analyzeFile: analyzeFile,
    estimateCompressedBytes: estimateCompressedBytes,
    formatDuration: formatDuration,
    qualityLabel: qualityLabel,
    analysisLine: analysisLine,
    gainLine: gainLine,
    targetDimensions: targetDimensions,
    formatBytes: formatBytes,
    typeOfFile: typeOfFile,
    newName: newName,
    supportsCanvas: supportsCanvas,
    supportsVideoRecompress: supportsVideoRecompress
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.OmegaCompression = api;
    /* Alias pour le chemin ZIP (omega-drive.js, prepareZipUpload) : il
       cherche le compresseur sous le nom FameCompression. */
    window.FameCompression = api;
  }
  if (typeof globalThis !== "undefined") globalThis.FameCompression = api;
})();
