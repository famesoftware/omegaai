/* Canva — client REST Connect API pour OMEGA AI (compte personnel de Steve).
   Sources vérifiées le 8 déc. 2026 :
   - https://www.canva.dev/docs/apps/rest-apis/authentication/ (OAuth 2.0,
     authorization code + PKCE S256 obligatoire pour les apps publiques/privées ;
     token : POST https://api.canva.com/rest/v1/oauth/token, Basic
     base64(client_id:client_secret) ; refresh tokens à usage unique)
   - https://www.canva.dev/docs/apps/rest-apis/scopes/ (scopes explicites et
     non cumulatifs : asset:write ne donne PAS asset:read — demander les deux)
   - https://www.canva.dev/docs/apps/rest-apis/reference/ (domaines : Designs,
     Exports, Assets, Folders, Autofill, Brand templates, Generations, Users)
   - https://www.canva.dev/docs/apps/quickstart/ (Developer Portal :
     canva.com/developers/apps > Outside Canva > Configuration ; client ID +
     secret généré une seule fois, jamais réaffiché)
   - Vérifié en direct le 8 déc. 2026 : GET https://api.canva.com/rest/v1/users/me
     sans jeton -> 401 (endpoint réel, authentification exigée) ; connexion Canva
     de Muse (MCP officiel) : status "connected" — c'est une connexion
     DISTINCTE, propre à Muse, NON réutilisable par le Worker OMEGA AI.
   - Base REST : https://api.canva.com/rest/v1
     Autorisation : https://www.canva.com/api/oauth/authorize

   IMPORTANT — deux connexions Canva différentes, à ne pas confondre :
   1. Canva dans Muse (MCP https://mcp.canva.com/mcp) : déjà connectée,
      elle sert à Kit2 dans ce chat uniquement. Le Worker ne peut pas la
      réutiliser : les jetons vivent chez Muse, pas chez Canva pour OMEGA AI.
   2. Canva pour OMEGA AI (ce connecteur) : une app Canva propre, créée dans
      le Developer Portal, avec son propre client ID / secret, et une
      autorisation OAuth distincte donnée par Steve dans OMEGA AI. Les jetons
      vivent côté serveur uniquement (Worker + D1 chiffré), jamais dans le
      navigateur, jamais dans le code, jamais dans GitHub.

   Ce fichier ne contient AUCUNE clé, AUCUN secret, AUCUN jeton. La clé vient
   des options, de process.env, ou des secrets du Worker côté serveur.
   Aucune simulation : sans jeton valide, chaque appel renvoie
   { bloque: true, code: "canva-not-connected" } — jamais un faux design.
*/
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.CanvaClient = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var BASE = "https://api.canva.com/rest";
  var AUTH_URL = "https://www.canva.com/api/oauth/authorize";
  var TOKEN_URL = "https://api.canva.com/rest/v1/oauth/token";

  /* Scopes demandés par OMEGA AI — recopiés de canva.dev/docs/apps/rest-apis/scopes/
     (8 déc. 2026). Chaque paire read+write est demandée explicitement. */
  var SCOPES = [
    "design:content:read", "design:content:write",
    "design:meta:read", "design:meta:write",
    "asset:read", "asset:write",
    "folder:read", "folder:write",
    "brandtemplate:meta:read", "brandtemplate:content:read",
    "profile:read", "openid", "profile"
  ];

  /* Formats d'export documentés par Canva (Exports API) : pdf, jpg, png,
     gif, pptx, mp4 — vérifiés via la référence REST (8 déc. 2026). */
  var EXPORT_FORMATS = ["pdf", "jpg", "png", "gif", "pptx", "mp4"];

  /* Types de design que OMEGA AI sait créer via POST /v1/designs.
     "preset" = type prédéfini Canva (post, poster, flyer, presentation...),
     "custom" = dimensions exactes en px. */
  var DESIGN_TYPES = ["preset", "custom"];

  function blocked(code, messageFr, messageEn) {
    return { bloque: true, code: code, messageFr: messageFr, messageEn: messageEn };
  }

  /* Construit l'URL d'autorisation OAuth (PKCE S256).
     Entrées : { clientId, redirectUri, codeChallenge, state }.
     Le code_verifier (43-128 caractères, aléatoire) NE sort JAMAIS du
     serveur : il est stocké côté Worker (D1/session) et ne figure que sous
     sa forme hachée (code_challenge) dans cette URL. */
  function buildAuthUrl(opts) {
    opts = opts || {};
    if (!opts.clientId) return blocked("canva-no-client-id",
      "Aucun client ID Canva configuré (app OMEGA AI non créée).",
      "No Canva client ID configured (OMEGA AI app not created).");
    if (!opts.redirectUri) return blocked("canva-no-redirect-uri",
      "Aucune URL de redirection Canva configurée.",
      "No Canva redirect URL configured.");
    if (!opts.codeChallenge) return blocked("canva-no-code-challenge",
      "Aucun code_challenge PKCE (S256) fourni.",
      "No PKCE code_challenge (S256) provided.");
    var params = [
      "code_challenge=" + encodeURIComponent(opts.codeChallenge),
      "code_challenge_method=S256",
      "scope=" + encodeURIComponent(SCOPES.join(" ")),
      "response_type=code",
      "client_id=" + encodeURIComponent(opts.clientId),
      "redirect_uri=" + encodeURIComponent(opts.redirectUri)
    ];
    if (opts.state) params.push("state=" + encodeURIComponent(opts.state));
    return { bloque: false, url: AUTH_URL + "?" + params.join("&"), scopes: SCOPES.slice() };
  }

  /* Échange d'un code d'autorisation contre access + refresh token.
     À appeler CÔTÉ SERVEUR UNIQUEMENT (le secret ne quitte jamais le Worker).
     POST /v1/oauth/token, Basic base64(client_id:client_secret),
     grant_type=authorization_code, code, code_verifier. */
  function exchangeCodeBody(opts) {
    opts = opts || {};
    if (!opts.code) return blocked("canva-no-code",
      "Aucun code d'autorisation reçu de Canva.",
      "No authorization code received from Canva.");
    if (!opts.codeVerifier) return blocked("canva-no-code-verifier",
      "Aucun code_verifier PKCE (stocké côté serveur).",
      "No PKCE code_verifier (stored server-side).");
    return {
      bloque: false,
      url: TOKEN_URL,
      method: "POST",
      grantType: "authorization_code",
      body: {
        grant_type: "authorization_code",
        code: opts.code,
        code_verifier: opts.codeVerifier
      }
    };
  }

  /* Rafraîchissement : POST /v1/oauth/token, grant_type=refresh_token.
     Chaque refresh token ne sert qu'UNE fois (docs Canva) : le nouveau
     refresh token renvoyé remplace l'ancien en D1, immédiatement. */
  function refreshTokenBody(opts) {
    opts = opts || {};
    if (!opts.refreshToken) return blocked("canva-no-refresh-token",
      "Aucun refresh token Canva stocké — reconnecter le compte.",
      "No stored Canva refresh token — reconnect the account.");
    return {
      bloque: false,
      url: TOKEN_URL,
      method: "POST",
      grantType: "refresh_token",
      body: { grant_type: "refresh_token", refresh_token: opts.refreshToken }
    };
  }

  /* Appels REST — tous exigent un access token valide. Sans jeton, bloqué
     avant tout appel réseau (jamais de simulation). */
  function requireToken(accessToken) {
    if (!accessToken) return blocked("canva-not-connected",
      "Compte Canva non connecté à OMEGA AI — autoriser le compte d'abord.",
      "Canva account not connected to OMEGA AI — authorize the account first.");
    return null;
  }

  function headers(accessToken) {
    return {
      "Authorization": "Bearer " + accessToken,
      "Content-Type": "application/json"
    };
  }

  /* Chemins REST vérifiés (référence Canva REST, 8 déc. 2026). */
  var ENDPOINTS = {
    me: "/v1/users/me/profile",
    listDesigns: "/v1/designs",
    createDesign: "/v1/designs",
    getDesign: "/v1/designs/{designId}",
    getDesignPages: "/v1/designs/{designId}/pages",
    getExportFormats: "/v1/designs/{designId}/export-formats",
    createExport: "/v1/designs/{designId}/exports",
    getExport: "/v1/designs/{designId}/exports/{exportId}",
    createAssetUpload: "/v1/assets/upload",
    getAssetUpload: "/v1/assets/upload/{jobId}",
    getAsset: "/v1/assets/{assetId}",
    listBrandTemplates: "/v1/brand-templates",
    getBrandTemplate: "/v1/brand-templates/{brandTemplateId}",
    getBrandTemplateDataset: "/v1/brand-templates/{brandTemplateId}/dataset",
    createAutofill: "/v1/autofills",
    getAutofill: "/v1/autofills/{jobId}",
    listFolders: "/v1/folders",
    createFolder: "/v1/folders",
    createDesignGeneration: "/v1/generations/designs",
    createImageGeneration: "/v1/generations/images",
    getImageGeneration: "/v1/generations/images/{jobId}"
  };

  function path(template, params) {
    var out = template;
    Object.keys(params || {}).forEach(function (k) {
      out = out.split("{" + k + "}").join(encodeURIComponent(params[k]));
    });
    return out;
  }

  function request(accessToken, method, urlPath, body) {
    var err = requireToken(accessToken);
    if (err) return err;
    return { bloque: false, method: method, url: BASE + urlPath, headers: headers(accessToken), body: body || null };
  }

  function listDesigns(accessToken, opts) {
    opts = opts || {};
    var q = [];
    if (opts.query) q.push("query=" + encodeURIComponent(opts.query));
    if (opts.continuation) q.push("continuation=" + encodeURIComponent(opts.continuation));
    return request(accessToken, "GET", ENDPOINTS.listDesigns + (q.length ? "?" + q.join("&") : ""));
  }

  function createDesign(accessToken, opts) {
    opts = opts || {};
    if (!opts.designType) return blocked("canva-no-design-type",
      "Type de design manquant (preset ou custom).",
      "Missing design type (preset or custom).");
    if (DESIGN_TYPES.indexOf(opts.designType) === -1) return blocked("canva-bad-design-type",
      "Type de design inconnu : " + opts.designType + ".",
      "Unknown design type: " + opts.designType + ".");
    var body = { design_type: { type: opts.designType } };
    if (opts.designType === "preset") {
      if (!opts.designTypeName) return blocked("canva-no-design-type-name",
        "Nom de type prédéfini manquant (ex. : post, poster, presentation).",
        "Missing preset design type name (e.g. post, poster, presentation).");
      body.design_type.name = opts.designTypeName;
    } else {
      if (!opts.width || !opts.height) return blocked("canva-no-dimensions",
        "Dimensions exactes manquantes (largeur et hauteur en px).",
        "Missing exact dimensions (width and height in px).");
      body.design_type.width = opts.width;
      body.design_type.height = opts.height;
    }
    if (opts.title) body.title = opts.title;
    return request(accessToken, "POST", ENDPOINTS.createDesign, body);
  }

  function getDesign(accessToken, designId) {
    if (!designId) return blocked("canva-no-design-id",
      "Aucun identifiant de design Canva fourni.",
      "No Canva design ID provided.");
    return request(accessToken, "GET", path(ENDPOINTS.getDesign, { designId: designId }));
  }

  function createExport(accessToken, designId, format, opts) {
    opts = opts || {};
    if (!designId) return blocked("canva-no-design-id",
      "Aucun identifiant de design Canva fourni.",
      "No Canva design ID provided.");
    if (EXPORT_FORMATS.indexOf(format) === -1) return blocked("canva-bad-export-format",
      "Format d'export inconnu : " + format + " (pdf, jpg, png, gif, pptx, mp4).",
      "Unknown export format: " + format + " (pdf, jpg, png, gif, pptx, mp4).");
    var body = { format: { type: format } };
    if (opts.pages) body.pages = opts.pages;
    if (opts.quality) body.quality = opts.quality;
    return request(accessToken, "POST", path(ENDPOINTS.createExport, { designId: designId }), body);
  }

  function getExport(accessToken, designId, exportId) {
    if (!designId || !exportId) return blocked("canva-no-export-id",
      "Identifiant de design ou d'export manquant.",
      "Missing design or export ID.");
    return request(accessToken, "GET", path(ENDPOINTS.getExport, { designId: designId, exportId: exportId }));
  }

  function createAssetUpload(accessToken, opts) {
    opts = opts || {};
    if (!opts.name) return blocked("canva-no-asset-name",
      "Nom de l'asset manquant.",
      "Missing asset name.");
    if (!opts.url && !opts.file) return blocked("canva-no-asset-source",
      "Source de l'asset manquante (URL publique https ou fichier).",
      "Missing asset source (public https URL or file).");
    var body = { name: opts.name };
    if (opts.url) body.url = opts.url;
    if (opts.tags) body.tags = opts.tags;
    return request(accessToken, "POST", ENDPOINTS.createAssetUpload, body);
  }

  function createAutofill(accessToken, opts) {
    opts = opts || {};
    if (!opts.brandTemplateId) return blocked("canva-no-brand-template",
      "Aucun modèle de marque (brand template) Canva fourni.",
      "No Canva brand template provided.");
    if (!opts.data) return blocked("canva-no-autofill-data",
      "Aucune donnée à injecter dans le modèle de marque.",
      "No data to inject into the brand template.");
    return request(accessToken, "POST", ENDPOINTS.createAutofill,
      { brand_template_id: opts.brandTemplateId, data: opts.data, title: opts.title || undefined });
  }

  function getMe(accessToken) {
    return request(accessToken, "GET", ENDPOINTS.me);
  }

  return {
    BASE: BASE, AUTH_URL: AUTH_URL, TOKEN_URL: TOKEN_URL,
    SCOPES: SCOPES, EXPORT_FORMATS: EXPORT_FORMATS, ENDPOINTS: ENDPOINTS,
    buildAuthUrl: buildAuthUrl,
    exchangeCodeBody: exchangeCodeBody,
    refreshTokenBody: refreshTokenBody,
    listDesigns: listDesigns,
    createDesign: createDesign,
    getDesign: getDesign,
    createExport: createExport,
    getExport: getExport,
    createAssetUpload: createAssetUpload,
    createAutofill: createAutofill,
    getMe: getMe
  };
});
