/* OMEGA — médias dans la boîte de réponse v1.0.0 (2026-12-07).
   Demande de Steve : OMEGA AI montre des images, des vidéos et des audios
   directement dans sa boîte de réponse — comme Kit2 le fait ici : image
   affichée, vidéo lisible, audio écoutable, sans quitter la boîte.
   Précision de Steve : chaque média affiché a SON PROPRE bouton de
   téléchargement (image, vidéo ou audio).

   Comment ça marche :
   - Un observateur (MutationObserver) surveille la boîte de chat
     (#omegaSimpleLog). Quand une réponse d'OMEGA arrive, chaque URL de
     média qu'elle contient est transformée en bloc média : <img> pour les
     images, <video controls> pour les vidéos, <audio controls> pour les
     audios, avec un bouton « ↓ Télécharger » propre à ce média.
   - Aucune modification de assets/omega-chat-simple.js : le module est
     autonome et se branche sur le DOM existant. Il expose window.OmegaMedia
     (renderAnswer, show, showFile, generateImage) pour une intégration
     future directe dans le chat.
   - /image <description> : la commande est interceptée et appelle la
     capacité image BETA en direct (POST /api/omega/image/generate,
     Workers AI flux-1-schnell) ; l'image générée s'affiche dans la boîte
     avec son bouton de téléchargement. Aucune clé, aucun secret, rien
     dépensé par ce module (la route serveur ne facture rien).
   - PAS de panneau de création MP3/JPG/MP4, PAS de bouton Téléchargement
     global : seule l'affichage des médias dans la boîte de réponse, avec
     un bouton de téléchargement par média, comme demandé.

   Limites honnêtes (CSP de la page) :
   - La page impose img-src 'self' data: et media-src 'self' : seuls les
     médias même origine, blob: (fichiers locaux) et data: (images)
     s'affichent en ligne. Un média https:// externe ne peut pas être
     lu en ligne : il est affiché en carte « média externe » avec liens
     « Ouvrir » et « ↓ Télécharger » (le téléchargement s'ouvre alors
     dans un nouvel onglet si le serveur distant ne l'autorise pas).
     Pour un affichage en ligne des médias externes, il faudra élargir
     la CSP côté page (Kit1 / Steve) : img-src https: et
     media-src 'self' blob: data:.
   - La génération réelle MP3/JPG/MP4 et l'hyper-mastering restent
     absents côté serveur (/api/omega/generate et /api/omega/master :
     404) ; ce module affiche ce que le serveur renvoie, il ne génère
     rien lui-même, sauf l'image BETA déjà en direct. */
(function () {
  "use strict";

  var SERVER = "https://fame-server.thastevefame.workers.dev";
  var IMG_GEN_URL = "/api/omega/image/generate";
  var IMAGE_EXT = /\.(jpe?g|png|webp|gif|avif|svg)(\?|#|$)/i;
  var VIDEO_EXT = /\.(mp4|webm|mov|m4v)(\?|#|$)/i;
  var AUDIO_EXT = /\.(mp3|wav|ogg|oga|m4a|flac)(\?|#|$)/i;
  var URL_RE = /(https?:\/\/[^\s<>"')\]]+|\/[^\s<>"')\]]+)/g;
  var MAX_DATA_URL = 8 * 1024 * 1024; /* 8 Mo : au-delà, carte + lien */

  /* ------------------- utilitaires purs (testables) ----------------- */
  function lang() {
    try {
      if (typeof document !== "undefined" && document.documentElement && document.documentElement.lang) {
        return document.documentElement.lang.slice(0, 2) === "en" ? "en" : "fr";
      }
    } catch (e) { /* ignore */ }
    return "fr";
  }
  function t(fr, en) { return lang() === "en" ? en : fr; }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function escAttr(s) { return esc(s).replace(/`/g, "&#96;"); }

  function fileNameFromUrl(url, type) {
    var fallback = { image: "image-omega.jpg", video: "video-omega.mp4", audio: "audio-omega.mp3" }[type] || "media-omega";
    try {
      var path = String(url).split("?")[0].split("#")[0];
      var base = decodeURIComponent(path.split("/").pop() || "");
      base = base.replace(/[\\/:*?"<>|]/g, "_").trim();
      if (base && base.length <= 120) return base;
    } catch (e) { /* ignore */ }
    return fallback;
  }
  function classifyUrl(url) {
    var u = String(url || "");
    if (/^data:image\//i.test(u)) return "image";
    if (/^data:video\//i.test(u)) return "video";
    if (/^data:audio\//i.test(u)) return "audio";
    var clean = u.split("?")[0].split("#")[0];
    if (IMAGE_EXT.test(clean)) return "image";
    if (VIDEO_EXT.test(clean)) return "video";
    if (AUDIO_EXT.test(clean)) return "audio";
    return null;
  }
  /* Une URL est-elle affichable / téléchargeable sans danger ? */
  function isSafeUrl(url) {
    var u = String(url || "");
    if (/^\/(?!\/)/.test(u)) return true; /* relative, même origine */
    if (/^https:\/\//i.test(u)) return true;
    if (/^blob:/i.test(u)) return true;
    if (/^data:(image|video|audio)\//i.test(u) && u.length <= MAX_DATA_URL) return true;
    return false;
  }
  /* Le média peut-il être lu EN LIGNE dans la page (CSP) ? */
  function isInlinePlayable(media) {
    var u = String(media.url || "");
    if (/^\/(?!\/)/.test(u)) return true;
    if (/^blob:/i.test(u)) return true;
    if (media.type === "image" && /^data:image\//i.test(u)) return true;
    /* data: audio/vidéo : media-src 'self' ne l'autorise pas ; https:
       externe : img-src / media-src 'self' seulement. */
    return false;
  }
  /* Détecte les médias dans un texte : ![alt](url), [texte](url), URLs nues. */
  function detectMediaInText(text) {
    var found = [];
    var seen = {};
    var s = String(text || "");
    function push(type, url) {
      if (!url || !isSafeUrl(url)) return;
      var cls = type || classifyUrl(url);
      if (!cls) return;
      var key = cls + "|" + url;
      if (seen[key]) return;
      seen[key] = true;
      found.push({ type: cls, url: url, name: fileNameFromUrl(url, cls) });
    }
    s.replace(/!\[[^\]]*\]\(([^)\s]+)\)/g, function (m, url) { push("image", url); return m; });
    s.replace(/\[[^\]]*\]\(([^)\s]+)\)/g, function (m, url) { push(null, url); return m; });
    var m;
    URL_RE.lastIndex = 0;
    while ((m = URL_RE.exec(s)) !== null) {
      var url = m[1].replace(/[.,;:!?]+$/, "");
      push(null, url);
    }
    return found;
  }
  function downloadLabel() { return t("↓ Télécharger", "↓ Download"); }
  function openLabel() { return t("Ouvrir", "Open"); }

  function mediaBlockHtml(media) {
    var name = esc(media.name || fileNameFromUrl(media.url, media.type));
    var url = escAttr(media.url);
    var inline = isInlinePlayable(media);
    var label = media.type === "image" ? t("Image", "Image")
      : media.type === "video" ? t("Vidéo", "Video") : t("Audio", "Audio");
    var dl = '<a class="omega-media-download" href="' + url + '" download="' + escAttr(media.name || fileNameFromUrl(media.url, media.type)) + '"' +
      (inline ? "" : ' target="_blank" rel="noopener"') + '>' + esc(downloadLabel()) + "</a>";
    var body = "";
    if (inline) {
      if (media.type === "image") body = '<img class="omega-media-img" src="' + url + '" alt="' + name + '" loading="lazy" />';
      else if (media.type === "video") body = '<video class="omega-media-video" src="' + url + '" controls preload="metadata" playsinline></video>';
      else body = '<audio class="omega-media-audio" src="' + url + '" controls preload="metadata"></audio>';
    } else {
      body = '<div class="omega-media-external">' + esc(t(
        "Média externe — l'aperçu en ligne est bloqué par la politique de sécurité de la page (CSP). Ouvre-le ou télécharge-le :",
        "External media — inline preview is blocked by the page security policy (CSP). Open or download it:")) +
        ' <a href="' + url + '" target="_blank" rel="noopener">' + esc(openLabel()) + "</a></div>";
    }
    return '<figure class="omega-media omega-media-' + media.type + '">' + body +
      '<figcaption><span class="omega-media-name">' + name + '</span> <span class="omega-media-kind">' + esc(label) + "</span> " + dl + "</figcaption></figure>";
  }
  function renderAnswer(text) {
    var html = esc(text).replace(/\n/g, "<br>");
    var medias = detectMediaInText(text);
    if (!medias.length) return html;
    var blocks = medias.map(mediaBlockHtml).join("");
    return html + '<div class="omega-media-list">' + blocks + "</div>";
  }

  var OmegaMedia = {
    version: "1.0.0",
    classifyUrl: classifyUrl,
    isSafeUrl: isSafeUrl,
    isInlinePlayable: isInlinePlayable,
    detectMediaInText: detectMediaInText,
    fileNameFromUrl: fileNameFromUrl,
    mediaBlockHtml: mediaBlockHtml,
    renderAnswer: renderAnswer,
    show: showMedia,
    showFile: showFile,
    generateImage: generateImage
  };
  if (typeof module !== "undefined" && module.exports) module.exports = OmegaMedia;
  if (typeof window === "undefined" || !window.document) return;
  window.OmegaMedia = OmegaMedia;

  /* ------------------- CSS (injecté, pas de modification d'index) -- */
  function injectCss() {
    if (document.getElementById("omega-media-css")) return;
    var css = ".omega-media-list{margin-top:10px;display:flex;flex-direction:column;gap:12px;}"
      + ".omega-media{margin:0;background:#111111;border:1px solid #333333;border-radius:8px;padding:10px;max-width:100%;box-sizing:border-box;}"
      + ".omega-media-img,.omega-media-video{max-width:100%;max-height:420px;display:block;border-radius:6px;background:#000000;}"
      + ".omega-media-video{width:100%;}"
      + ".omega-media-audio{width:100%;display:block;}"
      + ".omega-media-external{color:#cccccc;font-size:13px;line-height:1.5;}"
      + ".omega-media-external a{color:#ffffff;text-decoration:underline;}"
      + ".omega-media figcaption{margin-top:8px;font-size:13px;color:#cccccc;display:flex;flex-wrap:wrap;gap:6px;align-items:center;}"
      + ".omega-media-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:60%;}"
      + ".omega-media-kind{color:#888888;}"
      + ".omega-media-download{display:inline-block;background:#e10600;color:#ffffff !important;text-decoration:none;font-weight:700;border-radius:6px;padding:6px 12px;margin-left:auto;cursor:pointer;}"
      + ".omega-media-download:hover{background:#ff1a1a;}"
      + ".omega-media-thinking{color:#cccccc;font-style:italic;}";
    var st = document.createElement("style");
    st.id = "omega-media-css";
    st.textContent = css;
    document.head.appendChild(st);
  }

  /* ------------------- bulles (même structure que bubble()) -------- */
  function logEl() { return document.getElementById("omegaSimpleLog"); }
  function appendBubble(who, html) {
    var log = logEl();
    if (!log) return null;
    var d = document.createElement("div");
    d.className = "bubble " + (who === "user" ? "user" : "omega");
    d.innerHTML = '<span class="who">' + (who === "user" ? "Toi" : "OMEGA") + '</span><div class="body">' + html + "</div>";
    log.appendChild(d);
    log.scrollTop = log.scrollHeight;
    return d;
  }
  function showMedia(media, caption) {
    var html = (caption ? esc(caption) + "<br>" : "") + mediaBlockHtml(media);
    return appendBubble("omega", html);
  }
  function showFile(file) {
    if (!file || !window.URL || !URL.createObjectURL) return false;
    var type = (file.type || "").indexOf("image/") === 0 ? "image"
      : (file.type || "").indexOf("video/") === 0 ? "video"
      : (file.type || "").indexOf("audio/") === 0 ? "audio"
      : classifyUrl(file.name);
    if (!type) return false;
    var url = URL.createObjectURL(file);
    showMedia({ type: type, url: url, name: file.name });
    return true;
  }

  /* ------------------- observateur des réponses --------------------- */
  function processBubble(bubbleEl) {
    if (!bubbleEl || bubbleEl.getAttribute("data-omega-media")) return;
    bubbleEl.setAttribute("data-omega-media", "1");
    var body = bubbleEl.querySelector ? bubbleEl.querySelector(".body") : null;
    if (!body) return;
    var medias = detectMediaInText(body.textContent || "");
    if (!medias.length) return;
    var wrap = document.createElement("div");
    wrap.className = "omega-media-list";
    wrap.innerHTML = medias.map(mediaBlockHtml).join("");
    body.appendChild(wrap);
  }
  function observeLog() {
    var log = logEl();
    if (!log) return;
    Array.prototype.forEach.call(log.querySelectorAll(".bubble.omega"), processBubble);
    if (!window.MutationObserver) return;
    var obs = new MutationObserver(function (mutations) {
      mutations.forEach(function (mut) {
        Array.prototype.forEach.call(mut.addedNodes || [], function (node) {
          if (node.nodeType !== 1) return;
          if (node.classList && node.classList.contains("bubble") && node.classList.contains("omega")) processBubble(node);
          else if (node.querySelectorAll) Array.prototype.forEach.call(node.querySelectorAll(".bubble.omega"), processBubble);
        });
      });
    });
    obs.observe(log, { childList: true, subtree: true });
  }

  /* ------------------- génération image BETA (route en direct) ------ */
  function authHeaders() {
    try {
      var pin = window.FamePin;
      if (pin && pin.authHeaders) return pin.authHeaders() || {};
    } catch (e) { /* ignore */ }
    return {};
  }
  function postImage(prompt) {
    var headers = { "content-type": "application/json" };
    var ah = authHeaders();
    for (var k in ah) headers[k] = ah[k];
    var body = JSON.stringify({ prompt: prompt });
    var p;
    if (window.Fame && Fame.fetchRaw) {
      p = Fame.fetchRaw(IMG_GEN_URL, { method: "POST", body: body, headers: headers })
        .then(function (res) { return { response: res.response || res, server: res.server || null }; });
    } else {
      p = fetch(SERVER + IMG_GEN_URL, { method: "POST", body: body, headers: headers })
        .then(function (r) { return { response: r, server: null }; });
    }
    return p.then(function (res) {
      var r = res.response;
      var ct = "";
      try { ct = (r.headers.get("content-type") || ""); } catch (e) { /* ignore */ }
      if (ct.indexOf("image/") === 0) return r.blob().then(function (blob) { return { ok: r.ok, status: r.status, blob: blob, mime: ct.split(";")[0] }; });
      return r.json().then(function (d) { return { ok: r.ok, status: r.status, data: d }; })
        .catch(function () { return { ok: r.ok, status: r.status, data: null }; });
    });
  }
  function mediaFromImageResponse(res, prompt) {
    var name = "image-omega-" + new Date().toISOString().replace(/[:.]/g, "-") + ".jpg";
    if (res.blob) {
      var url = URL.createObjectURL(res.blob);
      return { type: "image", url: url, name: name };
    }
    var d = res.data || {};
    var u = d.url || d.imageUrl || d.image_url || d.src || d.image || null;
    if (typeof u === "string" && u) {
      if (/^data:image\//i.test(u) || /^https?:\/\//i.test(u) || /^\//.test(u)) return { type: "image", url: u, name: fileNameFromUrl(u, "image") };
      if (/^[A-Za-z0-9+/=]{100,}$/.test(u.replace(/\s/g, ""))) return { type: "image", url: "data:image/png;base64," + u.replace(/\s/g, ""), name: name.replace(/\.jpg$/, ".png") };
    }
    var b64 = d.base64 || d.b64_json || d.data;
    if (typeof b64 === "string" && b64.length > 100) {
      return { type: "image", url: "data:image/png;base64," + b64.replace(/\s/g, ""), name: name.replace(/\.jpg$/, ".png") };
    }
    return null;
  }
  function generateImage(prompt) {
    return postImage(prompt).then(function (res) {
      if (!res.ok) {
        var msg = (res.data && (res.data.message || res.data.error)) || ("La génération d'image a échoué (HTTP " + res.status + ").");
        throw new Error(msg);
      }
      var media = mediaFromImageResponse(res, prompt);
      if (!media) throw new Error("Le serveur a répondu sans image — réessaie, ou décris l'image autrement.");
      return media;
    });
  }

  /* ------------------- interception /image -------------------------- */
  function wireImageCommand() {
    var form = document.getElementById("omegaSimpleForm");
    var input = document.getElementById("omegaSimpleInput");
    if (!form || !input) return;
    form.addEventListener("submit", function (ev) {
      var text = (input.value || "").trim();
      if (/^\/image\b/i.test(text)) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        var desc = text.replace(/^\/image\s*/i, "").trim();
        input.value = "";
        appendBubble("user", esc(text));
        if (!desc) {
          appendBubble("omega", esc(t(
            "Décris l'image à créer, par exemple : /image un portrait de chanteur sous la pluie.",
            "Describe the image to create, for example: /image a singer portrait in the rain.")));
          return;
        }
        var thinking = appendBubble("omega", '<span class="omega-media-thinking">' + esc(t("OMEGA crée ton image…", "OMEGA is creating your image…")) + "</span>");
        generateImage(desc).then(function (media) {
          if (thinking && thinking.remove) thinking.remove();
          showMedia(media, t("Voici ton image :", "Here is your image:"));
        }).catch(function (err) {
          if (thinking && thinking.remove) thinking.remove();
          appendBubble("omega", esc(t(
            "Je n'ai pas pu créer cette image pour l'instant : " + (err && err.message ? err.message : "serveur injoignable.") + " La génération d'image BETA passe par le serveur — réessaie dans un moment.",
            "I could not create this image right now: " + (err && err.message ? err.message : "server unreachable.") + " BETA image generation goes through the server — try again in a moment.")));
        });
      }
    });
  }

  /* ------------------- téléchargement (repli même origine) ---------- */
  function wireDownloadFallback() {
    document.addEventListener("click", function (ev) {
      var a = ev.target && ev.target.closest ? ev.target.closest("a.omega-media-download") : null;
      if (!a) return;
      var href = a.getAttribute("href") || "";
      /* blob:/data:/même origine : le téléchargement natif suffit. */
      if (/^(blob:|data:|\/(?!\/))/i.test(href)) return;
      /* https: externe : la CSP (connect-src) bloque le fetch — on
         laisse le navigateur ouvrir le fichier (target _blank déjà
         posé) ; l'utilisateur l'enregistre depuis l'onglet ouvert. */
    });
  }

  function init() {
    injectCss();
    observeLog();
    wireImageCommand();
    wireDownloadFallback();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
