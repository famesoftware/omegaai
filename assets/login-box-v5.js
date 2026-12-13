
/* Design V5 — boîte de connexion approuvée par Steve — staging seulement.
   Même structure sur les 7 applications, couleurs échantillonnées du logo de cette application.
   Les actions réutilisent les boutons/gestionnaires existants ; aucun « Passer ». */
(function () {
  "use strict";
  var CFG = {"name": "OMEGA AI", "title": "OMEGA AI", "overlay": "#fame-login-modal-overlay", "modal": ".fame-login-modal", "slot": "#omega-gate-pin-slot", "status": "#omega-gate-status", "forgotPassword": "#omega-gate-forgot-password", "forgotPin": "#omega-gate-forgot-pin", "logo": "assets/logos/icon-512/omega-ai-512.png", "logoKind": "img", "accent": "#ffffff", "mid": "#c2c2c2", "deep": "#8e8e8e", "ink": "#000000", "bg": "#030303", "slug": "omega-ai"};
  function $(s, r) { return (r || document).querySelector(s); }
  function lang() { return (document.documentElement.lang || "fr").slice(0, 2) === "en" ? "en" : "fr"; }
  function L(fr, en) { return lang() === "en" ? en : fr; }

  var ICONS = {
    signup: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="8" r="4"/><path d="M3 21c0-3.9 3.1-6.5 7-6.5 1.5 0 2.9.4 4 1.1"/><path d="M18 14v6M15 17h6"/></svg>',
    password: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="15" r="4.5"/><path d="M11.2 11.8 20 3M16 7l3 3M13.5 9.5l2.5 2.5"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11Z"/><circle cx="12" cy="10" r="2.6"/></svg>',
    mypins: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 20 6v6c0 5-3.4 7.8-8 9-4.6-1.2-8-4-8-9V6Z"/><path d="m9 12 2 2 4-4"/></svg>',
    fingerprint: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6.5 6.5A8 8 0 0 1 20 12c0 2.8-.4 5.4-1.2 7.5M4.8 10.2A8 8 0 0 0 4 12c0 2.2.3 4.4.8 6.3M8.8 9.2A4.6 4.6 0 0 1 16.5 12c0 3-.5 5.8-1.4 8M8 13.5c.2 2.8-.2 5.4-1.2 7.5M12 12v3c0 2.2-.3 4.3-.9 6"/></svg>',
    beta: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 3h4M11 3v5.2L5.8 18a2 2 0 0 0 1.8 3h8.8a2 2 0 0 0 1.8-3L13 8.2V3"/><path d="M8 15h8"/></svg>',
    vip: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 8 4.5 4L12 5l4.5 7L21 8l-1.6 10H4.6Z"/><path d="M5 21h14"/></svg>',
    omega: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="8" width="14" height="11" rx="2"/><path d="M12 8V4M9 4h6"/><circle cx="9.5" cy="13" r=".6" fill="currentColor"/><circle cx="14.5" cy="13" r=".6" fill="currentColor"/><path d="M9.5 16.5h5"/></svg>',
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="1"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>'
  };

  function css() {
    if ($("#login-box-v5-style")) return;
    var s = document.createElement("style");
    s.id = "login-box-v5-style";
    s.textContent = `
html body .lb-overlay{position:fixed!important;inset:0!important;z-index:9995!important;display:flex!important;align-items:center!important;justify-content:center!important;padding:22px 14px!important;box-sizing:border-box!important;overflow-y:auto!important;background:
 radial-gradient(700px 420px at 18% 8%,color-mix(in srgb,var(--lb-accent) 18%,transparent),transparent 62%),
 radial-gradient(760px 480px at 88% 88%,color-mix(in srgb,var(--lb-accent) 14%,transparent),transparent 64%),
 linear-gradient(color-mix(in srgb,var(--lb-accent) 7%,transparent) 1px,transparent 1px),
 linear-gradient(90deg,color-mix(in srgb,var(--lb-accent) 7%,transparent) 1px,transparent 1px),
 var(--lb-bg)!important;background-size:auto,auto,44px 44px,44px 44px,auto!important}
html body .lb-overlay[hidden]{display:none!important}
html body .lb-overlay::before{content:"";position:fixed;inset:0;pointer-events:none;opacity:.34;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='400' viewBox='0 0 400 400'%3E%3Cg fill='none' stroke='%23ffffff' stroke-opacity='.16'%3E%3Cpath d='M70 30 120 60v60L70 150 20 120V60Z'/%3E%3Cpath d='M300 230 350 260v60l-50 30-50-30v-60Z'/%3E%3Cpath d='M120 90h90v70h80M70 150v90h110M300 290H190v60'/%3E%3Ccircle cx='210' cy='90' r='4'/%3E%3Ccircle cx='290' cy='160' r='4'/%3E%3Ccircle cx='180' cy='240' r='4'/%3E%3C/g%3E%3C/svg%3E")}
html body .lb-frame{width:min(560px,96vw)!important;max-width:560px!important;background:transparent!important;padding:0!important;filter:drop-shadow(0 0 22px color-mix(in srgb,var(--lb-accent) 38%,transparent))!important}
html body .lb-modal{position:relative!important;width:min(560px,96vw)!important;max-width:560px!important;margin:auto!important;padding:30px 42px 22px!important;box-sizing:border-box!important;background:rgba(4,8,10,.97)!important;color:#fff!important;border:1px solid var(--lb-accent)!important;border-radius:0!important;clip-path:polygon(18px 0,100% 0,100% calc(100% - 18px),calc(100% - 18px) 100%,0 100%,0 18px)!important;font-family:system-ui,-apple-system,"Segoe UI",sans-serif!important;box-shadow:0 24px 70px rgba(0,0,0,.72)!important}
html body .lb-modal::after{content:"";position:absolute;inset:10px;border:1px solid color-mix(in srgb,var(--lb-accent) 52%,transparent);clip-path:polygon(12px 0,100% 0,100% calc(100% - 12px),calc(100% - 12px) 100%,0 100%,0 12px);pointer-events:none;z-index:0}
html body .lb-modal>*{position:relative;z-index:1}
.lb-head{text-align:center;margin:2px 0 4px}
.lb-brand{display:flex;align-items:center;justify-content:center;gap:12px;color:var(--lb-accent);font-size:25px;font-weight:750;letter-spacing:.01em}
.lb-brand img{width:54px;height:54px;object-fit:contain;mix-blend-mode:screen}
.lb-brand svg{width:42px;height:52px;color:var(--lb-accent)}
.lb-title{margin:12px 0 2px;color:#fff;font-size:clamp(25px,6vw,34px);font-weight:850;letter-spacing:.17em;text-transform:uppercase;text-align:center}
.lb-required{margin:0;color:var(--lb-accent);font-size:17px;font-weight:650;text-align:center}
html body .lb-modal .lb-hide{display:none!important}
html body .lb-modal [id$="-status"],html body .lb-modal .fame-login-status{color:#c9d4d0!important;font-size:13px!important;text-align:center!important;margin:10px 0 2px!important;min-height:0!important}
html body .lb-modal [id$="-status"].error,html body .lb-modal .fame-login-status.error{color:#ffb3ab!important}
html body .lb-modal #fame-pin{display:block!important;position:static!important;width:100%!important;max-width:none!important;margin:0!important;padding:0!important;background:transparent!important;border:0!important;color:#fff!important}
html body .lb-modal #fame-pin .fame-pin-title,html body .lb-modal #fame-pin .fame-pin-lede,html body .lb-modal #fame-pin .fame-pin-product,html body .lb-modal #fame-pin .fame-pin-subtitle,html body .lb-modal #fame-pin .fame-login-sep,html body .lb-modal #fame-pin #fame-pin-create-toggle,html body .lb-modal .omega-gate-links{display:none!important}
html body .lb-modal #fame-pin .fame-pin-panel{margin:0!important;padding:0!important;border:0!important;background:transparent!important}
html body .lb-modal #fame-pin .fame-pin-label{display:block!important;color:#e8eeee!important;font-size:14px!important;font-weight:600!important;margin:14px 0 6px!important;text-align:left!important}
html body .lb-modal #fame-pin .fame-pin-field{position:relative!important;display:block!important;max-width:none!important}
html body .lb-modal #fame-pin .mp-field-icon{color:var(--lb-accent)!important}
html body .lb-modal #fame-pin .fame-pin-field>svg,html body .lb-modal #fame-pin .lb-field-icon{position:absolute;left:13px;top:50%;transform:translateY(-50%);width:19px;height:19px;color:var(--lb-accent);pointer-events:none;z-index:2}
html body .lb-modal #fame-pin .fame-pin-input{width:100%!important;max-width:none!important;min-height:48px!important;box-sizing:border-box!important;background:#0b1114!important;color:#fff!important;border:1px solid color-mix(in srgb,var(--lb-accent) 58%,#334)!important;border-radius:7px!important;clip-path:none!important;padding:11px 42px 11px 42px!important;font-size:15px!important}
html body .lb-modal #fame-pin .fame-pin-input:focus{border-color:var(--lb-accent)!important;outline:2px solid color-mix(in srgb,var(--lb-accent) 35%,transparent)!important;outline-offset:1px;box-shadow:none!important}
html body .lb-overlay .lb-modal #fame-pin .fame-pin-field>svg{color:var(--lb-accent)!important}
html body .lb-overlay .lb-modal #fame-pin .fame-pin-input{font-family:system-ui,-apple-system,"Segoe UI",sans-serif!important}
html body .lb-modal #fame-pin .fame-pin-input::placeholder{color:#82908c!important}
html body .lb-modal #fame-pin .fame-pin-eye{position:absolute!important;right:8px!important;top:50%!important;transform:translateY(-50%)!important;background:transparent!important;border:0!important;color:#d7dfdc!important;padding:6px!important;cursor:pointer;z-index:2}
html body .lb-modal #fame-pin .fame-pin-pinrow{display:grid;grid-template-columns:1fr 1fr;gap:14px}
html body .lb-modal #fame-pin .fame-pin-stay{display:flex!important;align-items:center!important;gap:9px!important;margin:15px 0 0!important;color:#fff!important;font-size:14px!important;cursor:pointer}
html body .lb-modal #fame-pin .fame-pin-stay input{width:17px!important;height:17px!important;margin:0!important;accent-color:var(--lb-accent)!important}
html body .lb-modal #fame-pin .fame-pin-actions{margin-top:16px!important}
html body .lb-modal #fame-pin .fame-pin-btn{min-height:46px!important;border-radius:7px!important;clip-path:polygon(8px 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%,0 8px)!important;font-family:inherit!important;cursor:pointer}
html body .lb-modal #fame-pin #fame-pin-login-btn{width:100%!important;min-height:54px!important;background:linear-gradient(180deg,var(--lb-accent),var(--lb-mid) 52%,var(--lb-deep))!important;border:1px solid var(--lb-accent)!important;color:var(--lb-ink)!important;font-size:17px!important;font-weight:850!important;letter-spacing:.08em!important;text-transform:uppercase!important;box-shadow:0 0 20px color-mix(in srgb,var(--lb-accent) 34%,transparent)!important}
html body .lb-modal #fame-pin .fame-pin-btn-primary{background:linear-gradient(180deg,var(--lb-accent),var(--lb-deep))!important;border:1px solid var(--lb-accent)!important;color:var(--lb-ink)!important;font-weight:750!important}
html body .lb-modal #fame-pin .fame-pin-note{color:#aebbb7!important;font-size:13px!important}
html body .lb-modal #fame-pin .fame-pin-server-note{border:1px solid color-mix(in srgb,var(--lb-accent) 55%,transparent)!important;background:rgba(255,255,255,.04)!important;color:#ffe1a8!important;border-radius:7px!important;padding:9px 11px!important;margin:12px 0 0!important;font-size:13px!important}
.lb-options{display:grid;grid-template-columns:1fr 1fr;gap:8px 30px;margin-top:22px;padding-top:19px;border-top:1px solid color-mix(in srgb,var(--lb-accent) 34%,transparent)}
.lb-option{display:flex;align-items:center;gap:11px;min-height:42px;padding:6px 4px;background:transparent;border:0;color:#fff;font:inherit;font-size:16px;font-weight:600;text-align:left;cursor:pointer;border-radius:6px}
.lb-option svg{width:23px;height:23px;flex:none;color:#eef4f2}
.lb-option:hover,.lb-option:focus-visible{color:var(--lb-accent);outline:1px solid color-mix(in srgb,var(--lb-accent) 45%,transparent);background:rgba(255,255,255,.035)}
.lb-option:hover svg,.lb-option:focus-visible svg{color:var(--lb-accent)}
html body .lb-modal .mp-gate-actions,html body .lb-modal .omega-gate-chrome,html body .lb-modal .bu-gate-footer{display:flex!important;flex-wrap:wrap!important;justify-content:center!important;gap:4px 14px!important;margin-top:13px!important}
html body .lb-modal .mp-gate-actions button,html body .lb-modal .omega-gate-chrome button,html body .lb-modal .bu-gate-footer button,html body .lb-modal .mp-gate-logout,html body .lb-modal .bu-gate-logout,html body .lb-modal .omega-gate-logout{background:transparent!important;border:0!important;box-shadow:none!important;color:#9fb0aa!important;font:inherit!important;font-size:12.5px!important;min-height:28px!important;width:auto!important;margin:0!important;padding:3px 2px!important;cursor:pointer;text-decoration:underline;text-underline-offset:2px}
html body .lb-modal .mp-gate-links{display:none!important}
html body .lb-modal .bu-gate-footer button:nth-of-type(-n+2),html body .lb-modal .bu-gate-footer span:nth-of-type(-n+2){display:none!important}
html body .lb-modal .mp-gate-logout,html body .lb-modal .bu-gate-logout,html body .lb-modal .omega-gate-logout{display:block!important;width:auto!important;margin:2px auto 0!important}
html body .lb-modal [class$="-secure"]{margin:13px 0 0!important;color:color-mix(in srgb,var(--lb-accent) 72%,#fff)!important;font-size:11.5px!important;text-align:center!important;white-space:nowrap!important}
#fame-login-btn-skip,#fame-login-skip-note{display:none!important}
html body #fame-login-modal-overlay .lb-modal #fame-pin .fame-pin-input:focus{border-color:var(--lb-accent)!important}
html body #fame-login-modal-overlay .lb-modal .omega-gate-chrome button{border:0!important;width:auto!important;min-height:28px!important;background:transparent!important}
#fame-pin-modal-overlay{z-index:10020!important}
@media(max-width:560px){html body .lb-modal{padding:24px 24px 18px!important}.lb-options{gap:6px 14px}.lb-option{font-size:14.5px}.lb-brand{font-size:21px}html body .lb-modal [class$="-secure"]{font-size:8.7px!important}}
`;
    document.head.appendChild(s);
  }

  function setStatus(msg, error) {
    var el = $(CFG.status);
    if (el) { el.textContent = msg || ""; el.classList.toggle("error", !!error); }
  }
  function click(sel) { var el = $(sel); if (el) { el.click(); return true; } return false; }
  function openFameLoginThen(sel) {
    if (window.FamePin && FamePin.openLoginBox) FamePin.openLoginBox();
    setTimeout(function () {
      var el = $(sel);
      if (el) {
        el.disabled = false;
        if (el.dataset) delete el.dataset.mpGateDisabled;
        var ov = el.closest ? el.closest("#fame-login-modal-overlay") : null;
        if (ov) ov.style.zIndex = "10020";
        el.click();
      }
    }, 30);
  }

  var ACTIONS = {
    signup: function () {
      var panel = $("#fame-pin-create-account"), tog = $("#fame-pin-create-toggle");
      if (tog) tog.click();
      setTimeout(function () { if (panel && !panel.hidden) panel.scrollIntoView({ block: "nearest" }); }, 30);
    },
    password: function () { if (!click(CFG.forgotPassword)) setStatus(L("Mot de passe oublié : seul l’administrateur (Steve) peut le réinitialiser.", "Forgot password: only the administrator (Steve) can reset it."), true); },
    pin: function () { if (!click(CFG.forgotPin) && !click("#fame-pin-forgot-btn")) setStatus(L("PIN oubliés : seul l’administrateur (Steve) peut les réinitialiser.", "Forgot PINs: only the administrator (Steve) can reset them."), true); },
    mypins: function () {
      if (window.FamePin && FamePin.openPinBox) FamePin.openPinBox(false);
      else openFameLoginThen("#fame-login-btn-pin");
    },
    fingerprint: function () { openFameLoginThen("#fame-login-btn-wa"); },
    beta: function () { openFameLoginThen("#fame-login-btn-beta"); },
    vip: function () { openFameLoginThen("#fame-login-btn-vip"); },
    omega: function () {
      if (window.OmegaAssistant && OmegaAssistant.open) { OmegaAssistant.open(); return; }
      if (CFG.slug === "omega-ai") setStatus(L("OMEGA AI est l’application elle-même : connectez-vous pour ouvrir son interface.", "OMEGA AI is the application itself: sign in to open its interface."), false);
      else setStatus(L("OMEGA AI Assistant est indisponible dans cette copie staging : assets/omega-assistant.js est absent.", "OMEGA AI Assistant is unavailable in this staging copy: assets/omega-assistant.js is missing."), true);
    }
  };

  var OPTIONS = [
    ["signup", "Inscription", "Sign up"], ["fingerprint", "Empreinte", "Fingerprint"],
    ["password", "Mot de passe", "Password"], ["beta", "Bêta", "Beta"],
    ["pin", "PIN", "PIN"], ["vip", "VIP", "VIP"],
    ["mypins", "Mes PIN", "My PINs"], ["omega", "OMEGA AI", "OMEGA AI"]
  ];

  function decorateFields(modal) {
    [["#fame-pin-email", "user"], ["#fame-pin-password", "lock"]].forEach(function (pair) {
      var input = $(pair[0], modal);
      if (!input || input.dataset.lbDecorated) return;
      input.dataset.lbDecorated = "1";
      var field = input.closest(".fame-pin-field");
      if (!field) {
        field = document.createElement("div");
        field.className = "fame-pin-field";
        input.parentNode.insertBefore(field, input);
        field.appendChild(input);
        var eye = $("#fame-pin-password-eye", modal);
        if (pair[0] === "#fame-pin-password" && eye) field.appendChild(eye);
      }
      if (!field.querySelector("svg")) {
        var span = document.createElement("span");
        span.className = "lb-field-icon";
        span.innerHTML = ICONS[pair[1]];
        field.insertBefore(span, field.firstChild);
      }
    });
    var labels = modal.querySelectorAll("#fame-pin .fame-pin-label");
    labels.forEach(function (label) {
      var target = label.getAttribute("for");
      if (target === "fame-pin-email" && label.textContent !== L("Courriel", "Email")) label.textContent = L("Courriel", "Email");
      if (target === "fame-pin-password" && label.textContent !== L("Mot de passe", "Password")) label.textContent = L("Mot de passe", "Password");
    });
    var stay = modal.querySelector("#fame-pin .fame-pin-stay span");
    if (stay && stay.textContent !== L("Rester connecté", "Stay signed in")) stay.textContent = L("Rester connecté", "Stay signed in");
    var loginBtn = $("#fame-pin-login-btn", modal);
    if (loginBtn && loginBtn.textContent !== L("SE CONNECTER", "SIGN IN")) loginBtn.textContent = L("SE CONNECTER", "SIGN IN");
  }

  function transform() {
    css();
    var overlay = null;
    document.querySelectorAll(CFG.overlay).forEach(function (o) { if (!overlay && o.querySelector(CFG.slot)) overlay = o; });
    if (!overlay) overlay = $(CFG.overlay);
    if (!overlay) return false;
    var modal = $(CFG.modal, overlay);
    if (!modal) return false;
    overlay.classList.add("lb-overlay");
    overlay.style.setProperty("--lb-accent", CFG.accent);
    overlay.style.setProperty("--lb-mid", CFG.mid);
    overlay.style.setProperty("--lb-deep", CFG.deep);
    overlay.style.setProperty("--lb-ink", CFG.ink);
    overlay.style.setProperty("--lb-bg", CFG.bg);
    var frame = modal.parentElement;
    if (frame && frame !== overlay) frame.classList.add("lb-frame");
    modal.classList.add("lb-modal");
    if (modal.dataset.lbDone && modal.querySelector(".lb-options") && modal.querySelector("#fame-pin-email[data-lb-decorated]")) return true;
    modal.setAttribute("aria-label", CFG.name + " — Login required");

    if (!modal.querySelector(".lb-head")) {
      var head = document.createElement("div");
      head.className = "lb-head";
      var logo = CFG.logoKind === "img"
        ? '<img src="' + CFG.logo + '" alt="">'
        : '<svg viewBox="0 0 32 40" aria-hidden="true"><path d="M16 1 29 6v14c0 10-6 16-13 19C9 36 3 30 3 20V6Z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M11 12h10v4h-5.5v3H20v4h-4.5v6H11Z" fill="currentColor"/></svg>';
      head.innerHTML = '<div class="lb-brand">' + logo + '<span>' + CFG.name + '</span></div>' +
        '<div class="lb-title">' + CFG.title + '</div><p class="lb-required">Login required</p>';
      modal.insertBefore(head, modal.firstChild);
    }
    modal.querySelectorAll(".mp-gate-brand,.mp-gate-app,.mp-gate-slogan,.mp-gate-required,.mp-gate-lede,.bu-gate-brand,.bu-gate-slogan,.bu-gate-lede,.omega-gate-logo,.omega-gate-app,.omega-gate-slogan,.omega-gate-required").forEach(function (el) { el.classList.add("lb-hide"); });
    var oldTitle = modal.querySelector("h3[id$='-gate-title']");
    if (oldTitle) oldTitle.classList.add("lb-hide");

    decorateFields(modal);

    var slot = $(CFG.slot, modal);
    if (slot && !modal.querySelector(".lb-options")) {
      var grid = document.createElement("div");
      grid.className = "lb-options";
      grid.setAttribute("aria-label", L("Options de connexion", "Sign-in options"));
      OPTIONS.forEach(function (opt) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "lb-option";
        b.dataset.lbAction = opt[0];
        b.innerHTML = ICONS[opt[0]] + "<span>" + L(opt[1], opt[2]) + "</span>";
        b.addEventListener("click", function () { ACTIONS[opt[0]](); });
        grid.appendChild(b);
      });
      slot.parentNode.insertBefore(grid, slot.nextSibling);
    }
    if (modal.querySelector(".lb-options") && modal.querySelector("#fame-pin-email[data-lb-decorated]")) modal.dataset.lbDone = "1";
    return true;
  }

  function start() {
    transform();
    var tries = 0;
    var timer = setInterval(function () {
      tries++;
      if (transform() && document.querySelector(CFG.overlay + " .lb-options")) {
        if (tries > 20) clearInterval(timer);
      }
      if (tries > 80) clearInterval(timer);
    }, 250);
    if (window.MutationObserver) {
      var obs = new MutationObserver(function () { transform(); });
      obs.observe(document.documentElement, { childList: true, subtree: true });
      setTimeout(function () { obs.disconnect(); }, 30000);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
