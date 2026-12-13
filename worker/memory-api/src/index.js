const MAX_SNAPSHOT_BYTES = 1024 * 1024;
const DEFAULT_ALLOWED_ORIGIN = "https://famesoftware.github.io";
const DEFAULT_AUTH_ORIGIN = "https://fame-server.thastevefame.workers.dev";

function json(data, status, headers) {
  const resultHeaders = new Headers(headers || {});
  resultHeaders.set("content-type", "application/json; charset=utf-8");
  resultHeaders.set("cache-control", "no-store");
  return new Response(JSON.stringify(data), { status: status || 200, headers: resultHeaders });
}

function corsHeaders(origin, allowedOrigin) {
  if (!origin || origin !== allowedOrigin) return null;
  return {
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "GET, PUT, DELETE, OPTIONS",
    "access-control-allow-headers": "content-type, if-match, x-login-session, x-user-email",
    "access-control-max-age": "600",
    "vary": "Origin"
  };
}

function base64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(value) {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - base64.length % 4) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

async function accountHash(email) {
  const bytes = new TextEncoder().encode(email.trim().toLowerCase());
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

async function encryptionKey(env) {
  const secret = env.OMEGA_MEMORY_ENCRYPTION_KEY;
  if (typeof secret !== "string" || secret.length < 32) {
    throw new Error("memory-encryption-key-not-configured");
  }
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

async function encryptSnapshot(snapshot, env) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await encryptionKey(env);
  const plaintext = new TextEncoder().encode(JSON.stringify(snapshot));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plaintext);
  return "v1." + base64Url(iv) + "." + base64Url(new Uint8Array(ciphertext));
}

async function decryptSnapshot(payload, env) {
  const parts = payload.split(".");
  if (parts.length !== 3 || parts[0] !== "v1") throw new Error("stored-snapshot-invalid");
  const key = await encryptionKey(env);
  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromBase64Url(parts[1]) },
    key,
    fromBase64Url(parts[2])
  );
  return JSON.parse(new TextDecoder().decode(plaintext));
}

function validateSnapshot(snapshot) {
  if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot) ||
      !Array.isArray(snapshot.conversations)) return "snapshot-invalid";
  for (const conversation of snapshot.conversations) {
    if (!conversation || typeof conversation !== "object" ||
        "text" in conversation || "messages" in conversation || "entries" in conversation) {
      return "raw-conversation-content-refused";
    }
  }
  const preferences = snapshot.preferences && typeof snapshot.preferences === "object"
    ? snapshot.preferences : {};
  for (const preference of Object.values(preferences)) {
    if (preference && preference.personal === true &&
        (preference.encrypted !== true || typeof preference.value !== "string" ||
         !preference.value.startsWith("omg1."))) {
      return "unencrypted-personal-preference-refused";
    }
  }
  if (new TextEncoder().encode(JSON.stringify(snapshot)).byteLength > MAX_SNAPSHOT_BYTES) {
    return "snapshot-too-large";
  }
  return null;
}

async function authenticate(request, env) {
  const token = request.headers.get("x-login-session");
  const email = request.headers.get("x-user-email");
  if (!token || !email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return { ok: false, status: 401, error: "unauthorized" };
  }
  const authOrigin = env.AUTH_ORIGIN || DEFAULT_AUTH_ORIGIN;
  let response;
  try {
    response = await fetch(authOrigin + "/api/pin/status?email=" + encodeURIComponent(email), {
      headers: { "X-Login-Session": token },
      redirect: "error"
    });
  } catch (error) {
    return { ok: false, status: 503, error: "authentication-service-unavailable" };
  }
  if (response.status === 401 || response.status === 403) {
    return { ok: false, status: 401, error: "unauthorized" };
  }
  if (!response.ok) return { ok: false, status: 503, error: "authentication-service-unavailable" };
  let data;
  try {
    data = await response.json();
  } catch (error) {
    return { ok: false, status: 503, error: "authentication-response-invalid" };
  }
  if (!data || typeof data.email !== "string" ||
      data.email.trim().toLowerCase() !== email.trim().toLowerCase()) {
    return { ok: false, status: 401, error: "unauthorized" };
  }
  return { ok: true, email: data.email.trim().toLowerCase() };
}

async function getSnapshot(account, env) {
  return env.DB.prepare(
    "SELECT payload, version, updated_at FROM omega_memory_snapshots WHERE account_hash = ?"
  ).bind(await accountHash(account.email)).first();
}

async function handle(request, env) {
  const allowedOrigin = env.ALLOWED_ORIGIN || DEFAULT_ALLOWED_ORIGIN;
  const origin = request.headers.get("origin");
  const headers = corsHeaders(origin, allowedOrigin);
  if (origin && !headers) return json({ error: "origin-not-allowed" }, 403);
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: headers || {} });
  }
  if (!["GET", "PUT", "DELETE"].includes(request.method)) {
    return json({ error: "method-not-allowed" }, 405, headers);
  }

  const account = await authenticate(request, env);
  if (!account.ok) return json({ error: account.error }, account.status, headers);

  if (request.method === "GET") {
    const row = await getSnapshot(account, env);
    if (!row) return json({ version: 0, snapshot: null, updatedAt: null }, 200, headers);
    try {
      const snapshot = await decryptSnapshot(row.payload, env);
      return json({ version: row.version, snapshot, updatedAt: row.updated_at }, 200, headers);
    } catch (error) {
      return json({ error: "stored-snapshot-unavailable" }, 500, headers);
    }
  }

  if (request.method === "DELETE") {
    const current = await getSnapshot(account, env);
    if (!current) return json({ deleted: false, version: 0 }, 200, headers);
    const expected = Number(request.headers.get("if-match"));
    if (!Number.isInteger(expected) || expected !== current.version) {
      return json({ error: "version-conflict", version: current.version }, 409, headers);
    }
    const result = await env.DB.prepare(
      "DELETE FROM omega_memory_snapshots WHERE account_hash = ? AND version = ?"
    ).bind(await accountHash(account.email), expected).run();
    if (!result.meta || result.meta.changes !== 1) {
      return json({ error: "version-conflict" }, 409, headers);
    }
    return json({ deleted: true, version: expected + 1 }, 200, headers);
  }

  const expectedVersion = Number(request.headers.get("if-match"));
  if (!Number.isInteger(expectedVersion) || expectedVersion < 0) {
    return json({ error: "if-match-version-required" }, 428, headers);
  }
  let body;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > MAX_SNAPSHOT_BYTES) {
      return json({ error: "snapshot-too-large" }, 413, headers);
    }
    body = JSON.parse(raw);
  } catch (error) {
    return json({ error: "invalid-json" }, 400, headers);
  }
  const invalidReason = validateSnapshot(body && body.snapshot);
  if (invalidReason) {
    const status = invalidReason === "snapshot-too-large" ? 413 : 400;
    return json({ error: invalidReason }, status, headers);
  }

  const key = await accountHash(account.email);
  const current = await getSnapshot(account, env);
  const currentVersion = current ? current.version : 0;
  if (currentVersion !== expectedVersion) {
    return json({ error: "version-conflict", version: currentVersion }, 409, headers);
  }
  const version = currentVersion + 1;
  const updatedAt = new Date().toISOString();
  let encrypted;
  try {
    encrypted = await encryptSnapshot(body.snapshot, env);
  } catch (error) {
    return json({ error: "snapshot-encryption-unavailable" }, 503, headers);
  }

  const result = current
    ? await env.DB.prepare(
      "UPDATE omega_memory_snapshots SET payload = ?, version = ?, updated_at = ? WHERE account_hash = ? AND version = ?"
    ).bind(encrypted, version, updatedAt, key, currentVersion).run()
    : await env.DB.prepare(
      "INSERT INTO omega_memory_snapshots (account_hash, payload, version, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(account_hash) DO NOTHING"
    ).bind(key, encrypted, version, updatedAt).run();
  if (!result.meta || result.meta.changes !== 1) {
    return json({ error: "version-conflict" }, 409, headers);
  }
  return json({ version, updatedAt }, 200, headers);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/api/memory/snapshot") {
      return json({ error: "not-found" }, 404);
    }
    try {
      return await handle(request, env);
    } catch (error) {
      return json({ error: "memory-api-error" }, 500);
    }
  }
};
