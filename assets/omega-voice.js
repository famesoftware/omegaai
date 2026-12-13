/* OMEGA voice output: browser-native speech synthesis, following the page language. */
(function () {
  "use strict";

  var SPEAK_BUTTON = "omega-speak-response";
  var STOP_BUTTON = "omega-stop-speaking";
  var currentUtterance = null;

  function selectedLanguage() {
    var lang = "fr";
    try {
      lang = localStorage.getItem("omega-lang") || document.documentElement.lang || "fr";
    } catch (e) {
      lang = document.documentElement.lang || "fr";
    }
    return String(lang).toLowerCase().indexOf("en") === 0 ? "en" : "fr";
  }

  function maleVoiceScore(voice, lang) {
    var voiceLang = String(voice.lang || "").toLowerCase();
    var name = String(voice.name || "").toLowerCase();
    var wanted = lang === "en" ? /^en([-_]|$)/ : /^fr([-_]|$)/;
    if (!wanted.test(voiceLang)) return -100;

    // Browser voice metadata has no standard gender field. Prefer explicit
    // male indicators in voice names, then use a matching-language default.
    var score = 10;
    if (/male|masculine|homme|man\b|\bmale\b/.test(name)) score += 100;
    if (/female|feminine|femme|woman\b/.test(name)) score -= 80;
    if (lang === "fr" && /^fr-ca/.test(voiceLang)) score += 8;
    if (lang === "en" && /^en-ca/.test(voiceLang)) score += 8;
    if (voice.default) score += 1;
    return score;
  }

  function chooseVoice(lang) {
    if (!window.speechSynthesis) return null;
    var voices = window.speechSynthesis.getVoices() || [];
    var best = null;
    var bestScore = -100;
    voices.forEach(function (voice) {
      var score = maleVoiceScore(voice, lang);
      if (score > bestScore) {
        best = voice;
        bestScore = score;
      }
    });
    return bestScore >= 10 ? best : null;
  }

  function speak(text) {
    if (!window.speechSynthesis || typeof SpeechSynthesisUtterance === "undefined") {
      return false;
    }
    var content = String(text || "").replace(/\s+/g, " ").trim().slice(0, 3000);
    if (!content) return false;

    var lang = selectedLanguage();
    var utterance = new SpeechSynthesisUtterance(content);
    utterance.lang = lang === "en" ? "en-CA" : "fr-CA";
    utterance.rate = 0.94;
    utterance.pitch = 0.88;
    utterance.volume = 1;
    utterance.voice = chooseVoice(lang);
    currentUtterance = utterance;
    utterance.onend = utterance.onerror = function () {
      if (currentUtterance === utterance) currentUtterance = null;
    };
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
    return true;
  }

  function labelFor(lang) {
    return lang === "en" ? "🔊 Speak" : "🔊 Écouter";
  }

  function addSpeechControls(bubble) {
    if (!bubble || bubble.nodeType !== 1 || !bubble.classList.contains("omega")) return;
    if (bubble.querySelector("." + SPEAK_BUTTON)) return;

    var body = bubble.querySelector(".body");
    if (!body) return;

    var button = document.createElement("button");
    button.type = "button";
    button.className = "btn small " + SPEAK_BUTTON;
    button.textContent = labelFor(selectedLanguage());
    button.setAttribute("aria-label", button.textContent);
    button.style.marginTop = "8px";
    button.addEventListener("click", function () {
      if (!speak(body.innerText || body.textContent)) {
        button.textContent = selectedLanguage() === "en"
          ? "Speech unavailable"
          : "Voix indisponible";
      }
    });
    bubble.appendChild(button);
  }

  function updateButtonLabels() {
    document.querySelectorAll("." + SPEAK_BUTTON).forEach(function (button) {
      button.textContent = labelFor(selectedLanguage());
      button.setAttribute("aria-label", button.textContent);
    });
  }

  function init() {
    var log = document.getElementById("omegaSimpleLog");
    if (!log) return;

    log.querySelectorAll(".bubble.omega").forEach(addSpeechControls);
    if (window.MutationObserver) {
      new MutationObserver(function (mutations) {
        mutations.forEach(function (mutation) {
          Array.prototype.forEach.call(mutation.addedNodes, function (node) {
            if (!node || node.nodeType !== 1) return;
            addSpeechControls(node);
            if (node.querySelectorAll) {
              node.querySelectorAll(".bubble.omega").forEach(addSpeechControls);
            }
          });
        });
      }).observe(log, { childList: true, subtree: true });
    }

    ["omegaLangFR", "omegaLangEN"].forEach(function (id) {
      var button = document.getElementById(id);
      if (button) button.addEventListener("click", function () {
        setTimeout(updateButtonLabels, 0);
      });
    });
    document.addEventListener("omega:language-changed", updateButtonLabels);
    window.addEventListener("beforeunload", function () {
      if (window.speechSynthesis) window.speechSynthesis.cancel();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
