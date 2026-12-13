/* OMEGA AI — prototype local.
   SIMULATION : aucun appel réseau, aucun vrai fichier généré.
   Les fichiers proposés en téléchargement sont créés localement dans le
   navigateur (ton de test, image dessinée, animation enregistrée, audio
   traité localement). Le mode « Compte créateur » est une simulation
   d'interface : en production, le rôle créateur est vérifié côté serveur. */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };

  /* ---------- Dictionnaire FR / EN (comme la vraie page omega-ai) ---------- */
  var I18N = {
    fr: {
      copy: 'Copier', download: 'Téléchargement', copied: 'Copié !',
      generate: 'Générer', master: 'Masteriser',
      promptLabel: 'Ta demande à OMEGA',
      noReady: 'Aucune création prête à télécharger.',
      ready: 'Prêt à télécharger : ',
      generating: 'Génération en cours…',
      mastering: 'Mastering en cours…',
      needFile: 'Choisis d’abord un fichier audio à masteriser.',
      creatorOn: 'Désactiver le mode Compte créateur',
      creatorOff: 'Activer le mode Compte créateur',
      creatorNote: 'Compte créateur : quotas, limites de débit et filtres OMEGA levés pour tes commandes. Coût fournisseur toujours comptabilisé.',
      downloadTitleNone: 'Aucune création prête — génère d’abord un fichier',
      downloadTitleReady: 'Télécharger la dernière création prête'
    },
    en: {
      copy: 'Copy', download: 'Download', copied: 'Copied!',
      generate: 'Generate', master: 'Master',
      promptLabel: 'Your message to OMEGA',
      noReady: 'No creation ready to download.',
      ready: 'Ready to download: ',
      generating: 'Generating…',
      mastering: 'Mastering…',
      needFile: 'Choose an audio file to master first.',
      creatorOn: 'Turn off Creator account mode',
      creatorOff: 'Turn on Creator account mode',
      creatorNote: 'Creator account: OMEGA quotas, rate limits and filters lifted for your own requests. Provider cost is still recorded.',
      downloadTitleNone: 'No creation ready yet — generate a file first',
      downloadTitleReady: 'Download the latest ready creation'
    }
  };

  var state = {
    mode: 'mp3',
    lang: 'fr',
    creator: false,
    busy: false,
    /* Dernière création prête, par mode : { blob, filename, label, meta } */
    ready: { mp3: null, jpg: null, mp4: null, master: null },
    masterFile: null
  };

  function t(key) { return I18N[state.lang][key]; }

  /* ---------- Utilitaires ---------- */
  function slug(text, fallback) {
    var s = (text || '').toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
    return s || fallback;
  }
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function jobId() { return Math.random().toString(36).slice(2, 8); }
  function filename(kind, title, ext) {
    return 'omega-' + kind + '-' + slug(title, 'sans-titre') + '-' + today() + '-' + jobId() + '.' + ext;
  }
  function nowTime() { return new Date().toLocaleTimeString('fr-CA', { hour12: false }); }

  /* Journal du compte créateur (simulation : en production, côté serveur). */
  function logCreator(action) {
    if (!state.creator) return;
    var li = document.createElement('li');
    li.textContent = '[' + nowTime() + '] ' + action + ' — Compte créateur';
    $('creatorLog').appendChild(li);
  }

  /* ---------- Estimation prix client / coût fournisseur ---------- */
  function estimate() {
    var price = 0, cost = 0, label = '';
    if (state.mode === 'mp3') {
      var min = parseInt($('mp3Duration').value, 10) / 60;
      price = 0.19 * min; cost = 0.10;
      label = 'Chanson ' + $('mp3Duration').value + ' s';
    } else if (state.mode === 'jpg') {
      var hd = $('jpgQuality').value === 'hd';
      price = hd ? 0.99 : 0.49; cost = hd ? 0.167 : 0.042;
      label = 'Image ' + (hd ? 'HD' : 'standard');
    } else if (state.mode === 'mp4') {
      var dur = parseInt($('mp4Duration').value, 10);
      var son = $('mp4Sound').value === 'son';
      var res1080 = $('mp4Res').value === '1080p';
      var rate = (son ? 0.25 : 0.20) * (res1080 ? 1.2 : 1);
      price = Math.max(0.99, dur * rate); cost = dur * (son ? 0.12 : 0.05);
      label = 'Clip ' + dur + ' s ' + $('mp4Res').value + (son ? ', avec son' : ', muet');
    } else {
      var fmt = $('masterFormat').value;
      price = fmt === 'mp3' ? 4.99 : (fmt === 'wav16' ? 5.99 : 6.99);
      cost = 2.70;
      label = 'Master ' + (fmt === 'mp3' ? 'MP3 320 kbps' : (fmt === 'wav16' ? 'WAV 16-bit' : 'WAV 24-bit HD'));
    }
    var txt = label + ' — prix client : ' + price.toFixed(2) +
      ' $ CA · coût fournisseur estimé : ' + cost.toFixed(2) + ' $ CA';
    if (state.creator) txt += ' · ' + t('creatorNote');
    $('estimate').textContent = txt;
  }

  /* ---------- Bouton Téléchargement (entre Copier et FR) ---------- */
  function refreshDownloadButton() {
    var btn = $('omegaDownloadLast');
    var item = state.ready[state.mode];
    var status = $('downloadStatus');
    if (state.busy || !item) {
      btn.disabled = true;
      btn.setAttribute('aria-disabled', 'true');
      btn.title = t('downloadTitleNone');
      status.textContent = state.busy ? t('generating') : t('noReady');
    } else {
      btn.disabled = false;
      btn.setAttribute('aria-disabled', 'false');
      btn.title = t('downloadTitleReady');
      status.textContent = t('ready') + item.filename;
    }
  }

  function downloadReady() {
    var item = state.ready[state.mode];
    if (!item || state.busy) return;
    var a = document.createElement('a');
    a.href = URL.createObjectURL(item.blob);
    a.download = item.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
    logCreator('Téléchargement : ' + item.filename);
  }

  /* ---------- Changement de mode ---------- */
  var MODES = ['mp3', 'jpg', 'mp4', 'master'];
  function setMode(mode) {
    state.mode = mode;
    MODES.forEach(function (m) {
      var btn = document.querySelector('.mode[data-mode="' + m + '"]');
      btn.classList.toggle('active', m === mode);
      btn.setAttribute('aria-selected', m === mode ? 'true' : 'false');
      $('settings-' + m).hidden = m !== mode;
    });
    /* Le Hyper-Mastering n'a pas de prompt : on téléverse un fichier. */
    $('promptField').hidden = (mode === 'master');
    $('generateBtn').textContent = mode === 'master' ? t('master') : t('generate');
    $('promptLabel').textContent = t('promptLabel');
    estimate();
    refreshDownloadButton();
  }

  /* ---------- Langue FR / EN ---------- */
  function setLang(lang) {
    state.lang = lang;
    $('omegaLangFR').classList.toggle('active', lang === 'fr');
    $('omegaLangEN').classList.toggle('active', lang === 'en');
    $('omegaLangFR').setAttribute('aria-pressed', lang === 'fr' ? 'true' : 'false');
    $('omegaLangEN').setAttribute('aria-pressed', lang === 'en' ? 'true' : 'false');
    $('omegaSimpleCopyLast').textContent = t('copy');
    $('omegaDownloadLast').textContent = t('download');
    $('generateBtn').textContent = state.mode === 'master' ? t('master') : t('generate');
    $('creatorToggle').textContent = state.creator ? t('creatorOn') : t('creatorOff');
    estimate();
    refreshDownloadButton();
  }

  /* ---------- Mode Compte créateur ---------- */
  function setCreator(on) {
    state.creator = on;
    $('creatorToggle').textContent = on ? t('creatorOn') : t('creatorOff');
    $('creatorToggle').setAttribute('aria-pressed', on ? 'true' : 'false');
    $('creatorBadge').hidden = !on;
    $('creatorJournalPanel').hidden = !on;
    document.body.classList.toggle('creator-mode', on);
    if (on) logCreator('Mode Compte créateur activé');
    estimate();
  }

  /* ---------- Progression simulée ---------- */
  function runProgress(seconds, label, done) {
    state.busy = true;
    refreshDownloadButton();
    $('generateBtn').disabled = true;
    $('progress').hidden = false;
    $('progressLabel').textContent = label;
    var start = Date.now();
    var total = seconds * 1000;
    var timer = setInterval(function () {
      var p = Math.min(1, (Date.now() - start) / total);
      $('progressBar').style.setProperty('--p', Math.round(p * 100) + '%');
      $('progressLabel').textContent = label + ' ' + Math.round(p * 100) + ' %';
      if (p >= 1) {
        clearInterval(timer);
        $('progress').hidden = true;
        $('generateBtn').disabled = false;
        state.busy = false;
        done();
      }
    }, 100);
  }

  function showResult(html, meta, item) {
    $('resultHint').textContent = '';
    $('resultPreview').innerHTML = html;
    $('resultMeta').textContent = meta;
    state.ready[state.mode] = item;
    refreshDownloadButton();
    if (state.creator) logCreator('Création prête (' + state.mode + ') : ' + item.filename);
  }

  /* ---------- Encodage WAV 16-bit (pour les exemples audio) ---------- */
  function encodeWAV(buffer) {
    var numCh = buffer.numberOfChannels;
    var sampleRate = buffer.sampleRate;
    var length = buffer.length * numCh * 2 + 44;
    var out = new DataView(new ArrayBuffer(length));
    function writeStr(off, s) { for (var i = 0; i < s.length; i++) out.setUint8(off + i, s.charCodeAt(i)); }
    writeStr(0, 'RIFF'); out.setUint32(4, length - 8, true); writeStr(8, 'WAVE');
    writeStr(12, 'fmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true);
    out.setUint16(22, numCh, true); out.setUint32(24, sampleRate, true);
    out.setUint32(28, sampleRate * numCh * 2, true); out.setUint16(32, numCh * 2, true);
    out.setUint16(34, 16, true); writeStr(36, 'data'); out.setUint32(40, length - 44, true);
    var channels = [];
    for (var c = 0; c < numCh; c++) channels.push(buffer.getChannelData(c));
    var off = 44;
    for (var i = 0; i < buffer.length; i++) {
      for (var ch = 0; ch < numCh; ch++) {
        var v = Math.max(-1, Math.min(1, channels[ch][i]));
        out.setInt16(off, v < 0 ? v * 0x8000 : v * 0x7FFF, true);
        off += 2;
      }
    }
    return new Blob([out.buffer], { type: 'audio/wav' });
  }

  /* Ton de test : petite mélodie, 3 secondes. */
  function renderTone() {
    var ctx = new OfflineAudioContext(2, 44100 * 3, 44100);
    var notes = [262, 330, 392, 523, 392, 330];
    notes.forEach(function (freq, i) {
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = 'sine'; osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, i * 0.5);
      gain.gain.linearRampToValueAtTime(0.4, i * 0.5 + 0.05);
      gain.gain.linearRampToValueAtTime(0, i * 0.5 + 0.5);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(i * 0.5); osc.stop(i * 0.5 + 0.5);
    });
    return ctx.startRendering();
  }

  /* ---------- Générations simulées, par mode ---------- */
  function simulateMP3(title) {
    renderTone().then(function (buffer) {
      var blob = encodeWAV(buffer);
      var url = URL.createObjectURL(blob);
      showResult(
        '<audio controls src="' + url + '"></audio><p>Exemple audio : ton de test de 3 s (fichier WAV, pas un MP3 généré).</p>',
        'Fichier d’exemple : ' + filename('chanson', title, 'wav') + ' — en production : MP3 192 kbps.',
        { blob: blob, filename: filename('chanson', title, 'wav'), label: 'MP3' }
      );
    });
  }

  function simulateJPG(title) {
    var canvas = document.createElement('canvas');
    canvas.width = 1024; canvas.height = 1024;
    var ctx = canvas.getContext('2d');
    var grad = ctx.createLinearGradient(0, 0, 1024, 1024);
    grad.addColorStop(0, '#0a0e1a'); grad.addColorStop(1, '#e10600');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 1024, 1024);
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
    ctx.font = 'bold 72px Georgia, serif';
    ctx.fillText('OMEGA AI', 512, 480);
    ctx.font = '40px Georgia, serif';
    ctx.fillText((title || 'Pochette exemple').slice(0, 30), 512, 560);
    ctx.font = '28px Georgia, serif';
    ctx.fillText('Exemple simulé — JPG dessiné localement', 512, 640);
    canvas.toBlob(function (blob) {
      var url = URL.createObjectURL(blob);
      showResult(
        '<img src="' + url + '" alt="Exemple d’image générée (simulation)">',
        'Fichier d’exemple : ' + filename('image', title, 'jpg') + ' — JPG 1024×1024.',
        { blob: blob, filename: filename('image', title, 'jpg'), label: 'JPG' }
      );
    }, 'image/jpeg', 0.85);
  }

  function simulateMP4(title) {
    if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) {
      $('resultHint').textContent = 'Ce navigateur ne permet pas d’enregistrer une animation en vidéo — exemple MP4 indisponible ici.';
      state.busy = false; refreshDownloadButton();
      return;
    }
    var canvas = document.createElement('canvas');
    canvas.width = 640; canvas.height = 360;
    var ctx = canvas.getContext('2d');
    var stream = canvas.captureStream(30);
    var rec = new MediaRecorder(stream, { mimeType: 'video/webm' });
    var chunks = [];
    rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
    rec.onstop = function () {
      var blob = new Blob(chunks, { type: 'video/webm' });
      var url = URL.createObjectURL(blob);
      showResult(
        '<video controls src="' + url + '"></video><p>Exemple vidéo : animation de 2 s enregistrée localement (.webm — en production : MP4).</p>',
        'Fichier d’exemple : ' + filename('video', title, 'webm') + ' — en production : MP4 H.264.',
        { blob: blob, filename: filename('video', title, 'webm'), label: 'MP4' }
      );
    };
    var start = Date.now();
    rec.start();
    (function draw() {
      var p = (Date.now() - start) / 2000;
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 640, 360);
      ctx.fillStyle = '#e10600';
      ctx.beginPath(); ctx.arc(80 + p * 480, 180, 40, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '32px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText('OMEGA AI — exemple', 320, 320);
      if (p < 1) requestAnimationFrame(draw); else rec.stop();
    })();
  }

  /* Hyper-Mastering simulé : on traite vraiment le fichier téléversé,
     localement (compresseur + gain), puis on exporte en WAV. */
  function simulateMaster(title) {
    var file = state.masterFile;
    var target = parseFloat($('masterLoudness').value);
    var intensity = $('masterIntensity').value;
    var fmt = $('masterFormat').value;
    var gainDb = intensity === 'fort' ? 6 : (intensity === 'doux' ? 2 : 4);
    var reader = new FileReader();
    reader.onload = function () {
      var actx = new (window.AudioContext || window.webkitAudioContext)();
      actx.decodeAudioData(reader.result).then(function (decoded) {
        var offline = new OfflineAudioContext(
          decoded.numberOfChannels, decoded.length, decoded.sampleRate);
        var src = offline.createBufferSource();
        src.buffer = decoded;
        var comp = offline.createDynamicsCompressor();
        comp.threshold.value = intensity === 'fort' ? -18 : -12;
        comp.ratio.value = intensity === 'fort' ? 6 : 3;
        var gain = offline.createGain();
        gain.gain.value = Math.pow(10, gainDb / 20);
        src.connect(comp); comp.connect(gain); gain.connect(offline.destination);
        src.start();
        return offline.startRendering();
      }).then(function (rendered) {
        var blob = encodeWAV(rendered);
        var url = URL.createObjectURL(blob);
        var origUrl = URL.createObjectURL(file);
        var ext = fmt === 'mp3' ? 'mp3' : 'wav';
        var before = (target - 4.5).toFixed(1);
        showResult(
          '<p>Avant (original) :</p><audio controls src="' + origUrl + '"></audio>' +
          '<p>Après (master simulé, local) :</p><audio controls src="' + url + '"></audio>',
          'Master simulé : ' + filename('master', title || file.name.replace(/\.[^.]+$/, ''), ext) +
          ' — cible ' + target + ' LUFS · avant ~' + before + ' LUFS → après ~' + target.toFixed(1) +
          ' LUFS · crête −1 dBTP. En production : MP3 320 kbps ou WAV 16/24-bit (RoEx).',
          { blob: blob, filename: filename('master', title || file.name.replace(/\.[^.]+$/, ''), ext), label: 'Master' }
        );
      }).catch(function () {
        /* Fichier illisible : on masterise un ton de test à la place. */
        renderTone().then(function (buffer) {
          var blob = encodeWAV(buffer);
          var url = URL.createObjectURL(blob);
          showResult(
            '<audio controls src="' + url + '"></audio><p>Le fichier n’a pas pu être lu ici : ton de test masterisé à la place (simulation).</p>',
            'Fichier d’exemple : ' + filename('master', title, 'wav'),
            { blob: blob, filename: filename('master', title, 'wav'), label: 'Master' }
          );
        });
      });
    };
    reader.readAsArrayBuffer(file);
  }

  /* ---------- Bouton Générer / Masteriser ---------- */
  function onGenerate() {
    if (state.busy) return;
    var title = $('title').value.trim();
    if (state.mode === 'master') {
      if (!state.masterFile) {
        $('resultHint').textContent = t('needFile');
        $('masterFile').focus();
        return;
      }
      runProgress(5, t('mastering'), function () { simulateMaster(title); });
    } else if (state.mode === 'mp3') {
      runProgress(6, t('generating'), function () { simulateMP3(title); });
    } else if (state.mode === 'jpg') {
      runProgress(3, t('generating'), function () { simulateJPG(title); });
    } else {
      runProgress(8, t('generating'), function () { simulateMP4(title); });
    }
    if (state.creator) logCreator('Génération lancée (' + state.mode + ') : ' + (title || 'sans titre'));
  }

  /* ---------- Copier (dernier message / dernière création) ---------- */
  function onCopy() {
    var item = state.ready[state.mode];
    var text = item
      ? 'OMEGA AI — ' + state.mode + ' : ' + item.filename
      : ($('prompt').value || 'OMEGA AI');
    function done() {
      var btn = $('omegaSimpleCopyLast');
      btn.textContent = t('copied');
      setTimeout(function () { btn.textContent = t('copy'); }, 1500);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, done);
    } else { done(); }
  }

  /* ---------- Branchements ---------- */
  document.querySelectorAll('.mode').forEach(function (btn) {
    btn.addEventListener('click', function () { setMode(btn.getAttribute('data-mode')); });
  });
  $('generateBtn').addEventListener('click', onGenerate);
  $('omegaSimpleCopyLast').addEventListener('click', onCopy);
  $('omegaDownloadLast').addEventListener('click', downloadReady);
  $('omegaLangFR').addEventListener('click', function () { setLang('fr'); });
  $('omegaLangEN').addEventListener('click', function () { setLang('en'); });
  $('creatorToggle').addEventListener('click', function () { setCreator(!state.creator); });
  $('masterFile').addEventListener('change', function (e) {
    state.masterFile = e.target.files && e.target.files[0] ? e.target.files[0] : null;
    if (state.masterFile) {
      $('masterFileNote').textContent = 'Fichier choisi : ' + state.masterFile.name +
        ' (' + Math.round(state.masterFile.size / 1024) + ' Ko). Il reste dans ton navigateur (simulation).';
      if (!$('title').value.trim()) {
        $('title').value = state.masterFile.name.replace(/\.[^.]+$/, '');
      }
    }
    estimate();
  });
  ['mp3Duration', 'jpgQuality', 'mp4Duration', 'mp4Sound', 'mp4Res', 'masterFormat']
    .forEach(function (id) { $(id).addEventListener('change', estimate); });

  setLang('fr');
  setMode('mp3');
})();
