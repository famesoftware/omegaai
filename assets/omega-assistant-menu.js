(function (global) {
  "use strict";

  var ASSISTANTS = {
    OMEGA: ["Orchestration", "Mémoire", "Gouvernance", "Symbiose", "Approbations / Décisions"],
    ALPHA: ["Recherche", "Publicité", "Marketing", "Sciences", "Technologies"],
    BETA: ["Images", "Vidéos", "Design graphique", "Photographie", "Animation / 3D"],
    GAMMA: ["Voix", "Audio", "Mixage / Mastering", "DJ / Échantillonnage", "Acoustique"],
    DELTA: ["Marchés", "Mathématiques", "Administration", "Comptabilité", "Finance"],
    EPSILON: ["Tests", "Programmation", "Cybersécurité", "Données / Automatisation", "Qualité / Performance"],
    ZETA: ["Navigateurs / Web", "Langues / Traduction", "Écriture / Littérature", "Plans / Architecture / Devis", "Arts / Musique / Notation"]
  };
  var MODES = ["Répondre / expliquer", "Analyser / vérifier", "Préparer / exécuter si autorisé"];

  function composePrompt(assistant, subject, mode, request) {
    var text = String(request || "").trim();
    if (!ASSISTANTS[assistant]) return { ok: false, reason: "assistant-inconnu" };
    if (ASSISTANTS[assistant].indexOf(subject) === -1) return { ok: false, reason: "sujet-invalide" };
    if (MODES.indexOf(mode) === -1) return { ok: false, reason: "mode-invalide" };
    if (!text) return { ok: false, reason: "demande-vide" };
    return {
      ok: true,
      prompt: "[" + assistant + " — " + subject + " — " + mode + "]\n" +
        "Utilise uniquement les capacités réellement disponibles. Ne prétends pas avoir effectué une action externe. " +
        "Toute dépense, publication, envoi, modification ou déploiement exige l'approbation explicite de Steve.\n\n" + text
    };
  }

  function init(doc) {
    var menu = doc.getElementById("omega-creator-tools");
    var input = doc.getElementById("omegaSimpleInput");
    if (!menu || !input) return false;

    var submenu = doc.createElement("section");
    submenu.id = "omega-assistant-submenu";
    submenu.setAttribute("aria-live", "polite");
    submenu.hidden = true;
    var githubPanel = doc.getElementById("omega-github-panel");
    menu.insertBefore(submenu, githubPanel || null);

    var style = doc.createElement("style");
    style.textContent =
      "#omega-assistant-submenu{border-top:1px solid #555;margin-top:12px;padding-top:12px}" +
      "#omega-assistant-submenu h3{margin:4px 0 8px;font-size:1rem}" +
      "#omega-assistant-submenu .omega-suboption{min-height:42px;padding:8px 10px;font-size:.92rem}" +
      "#omega-assistant-submenu .omega-suboption[aria-pressed=true]{border-color:#fff;background:#444}" +
      "#omega-assistant-submenu .omega-launch{background:#fff;color:#000;border-color:#fff}" +
      "#omega-assistant-submenu .omega-menu-status{min-height:1.4em;font-size:.9rem}";
    doc.head.appendChild(style);

    if (!menu.querySelector('.omega-assistant-btn[data-assistant="OMEGA"]')) {
      var firstAssistant = menu.querySelector(".omega-assistant-btn[data-assistant]");
      if (firstAssistant) {
        var omegaButton = doc.createElement("button");
        omegaButton.type = "button";
        omegaButton.className = "omega-assistant-btn";
        omegaButton.setAttribute("data-assistant", "OMEGA");
        omegaButton.setAttribute("aria-label", "OMEGA AI — orchestrer, mémoriser et gouverner");
        omegaButton.textContent = "Ω OMEGA AI — Orchestration • Mémoire • Gouvernance • Symbiose • Approbations";
        menu.insertBefore(omegaButton, firstAssistant);
      }
    }

    var selectedAssistant = "";
    var selectedSubject = "";
    var selectedMode = "";
    var status = null;

    function render() {
      submenu.replaceChildren();
      var title = doc.createElement("h3");
      title.textContent = selectedAssistant + " — choisir un sujet (1/5), puis une action";
      submenu.appendChild(title);

      ASSISTANTS[selectedAssistant].forEach(function (option) {
        var button = doc.createElement("button");
        button.type = "button";
        button.className = "omega-assistant-btn omega-suboption";
        button.textContent = option;
        button.setAttribute("aria-pressed", String(selectedSubject === option));
        button.addEventListener("click", function () {
          selectedSubject = option;
          selectedMode = "";
          render();
        });
        submenu.appendChild(button);
      });

      if (selectedSubject) {
        var modeTitle = doc.createElement("h3");
        modeTitle.textContent = "Sous-options — " + selectedSubject;
        submenu.appendChild(modeTitle);
        MODES.forEach(function (mode) {
          var button = doc.createElement("button");
          button.type = "button";
          button.className = "omega-assistant-btn omega-suboption";
          button.textContent = mode;
          button.setAttribute("aria-pressed", String(selectedMode === mode));
          button.addEventListener("click", function () {
            selectedMode = mode;
            render();
          });
          submenu.appendChild(button);
        });
      }

      var hint = doc.createElement("p");
      hint.textContent = "Les 7 rôles utilisent le service OMEGA AI commun. Ajoutez votre demande dans le chat puis lancez-la; les actions externes restent soumises aux autorisations et approbations requises.";
      submenu.appendChild(hint);

      var launch = doc.createElement("button");
      launch.type = "button";
      launch.className = "omega-assistant-btn omega-launch";
      launch.textContent = "Lancer la demande";
      launch.disabled = !selectedSubject || !selectedMode;
      launch.addEventListener("click", function () {
        var result = composePrompt(selectedAssistant, selectedSubject, selectedMode, input.value);
        if (!result.ok) {
          status.textContent = result.reason === "demande-vide"
            ? "Écrivez d'abord votre demande dans la boîte de chat."
            : "Sélection invalide. Choisissez un sujet et une sous-option.";
          input.focus();
          return;
        }
        var send = doc.getElementById("omegaSimpleSend");
        if (!send) {
          status.textContent = "Envoi indisponible : le bouton de conversation n'est pas chargé.";
          return;
        }
        input.value = result.prompt;
        doc.body.classList.remove("omega-menu-open");
        send.click();
        status.textContent = "Demande envoyée à OMEGA AI. Aucune action externe n'est exécutée sans autorisation.";
      });
      submenu.appendChild(launch);

      status = doc.createElement("p");
      status.className = "omega-menu-status";
      status.setAttribute("role", "status");
      submenu.appendChild(status);
    }

    Array.prototype.slice.call(menu.querySelectorAll(".omega-assistant-btn[data-assistant]"))
      .forEach(function (button) {
        var assistant = button.getAttribute("data-assistant");
        if (!ASSISTANTS[assistant]) return;

        // Replace the legacy click handler that only inserted an assistant prefix.
        var replacement = button.cloneNode(true);
        button.parentNode.replaceChild(replacement, button);
        replacement.setAttribute("aria-expanded", "false");
        replacement.addEventListener("click", function () {
          selectedAssistant = assistant;
          selectedSubject = "";
          selectedMode = "";
          submenu.hidden = false;
          menu.querySelectorAll(".omega-assistant-btn[data-assistant]").forEach(function (item) {
            item.setAttribute("aria-expanded", String(item.getAttribute("data-assistant") === assistant));
          });
          render();
        });
      });

    return true;
  }

  var api = { ASSISTANTS: ASSISTANTS, MODES: MODES, composePrompt: composePrompt, init: init };
  global.OmegaAssistantMenu = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (global.document) {
    if (global.document.readyState === "loading") {
      global.document.addEventListener("DOMContentLoaded", function () { init(global.document); });
    } else {
      init(global.document);
    }
  }
})(typeof window !== "undefined" ? window : globalThis);
