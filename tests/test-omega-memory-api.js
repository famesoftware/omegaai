"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

class MemoryDatabase {
  constructor() {
    this.rows = new Map();
  }
  prepare(query) {
    const database = this;
    return {
      bind(...values) {
        return {
          async first() {
            if (query.startsWith("SELECT")) return database.rows.get(values[0]) || null;
            throw new Error("Unexpected first query");
          },
          async run() {
            if (query.startsWith("INSERT")) {
              if (database.rows.has(values[0])) return { meta: { changes: 0 } };
              database.rows.set(values[0], {
                payload: values[1],
                version: values[2],
                updated_at: values[3]
              });
              return { meta: { changes: 1 } };
            }
            if (query.startsWith("UPDATE")) {
              const row = database.rows.get(values[3]);
              if (!row || row.version !== values[4]) return { meta: { changes: 0 } };
              database.rows.set(values[3], {
                payload: values[0],
                version: values[1],
                updated_at: values[2]
              });
              return { meta: { changes: 1 } };
            }
            if (query.startsWith("DELETE")) {
              const row = database.rows.get(values[0]);
              if (!row || row.version !== values[1]) return { meta: { changes: 0 } };
              database.rows.delete(values[0]);
              return { meta: { changes: 1 } };
            }
            throw new Error("Unexpected run query");
          }
        };
      }
    };
  }
}

async function main() {
  const file = path.join(__dirname, "..", "worker", "memory-api", "src", "index.js");
  const source = fs.readFileSync(file, "utf8");
  const moduleUrl = "data:text/javascript;base64," + Buffer.from(source).toString("base64");
  const worker = (await import(moduleUrl)).default;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    const email = new URL(url).searchParams.get("email");
    const token = new Headers(options.headers).get("X-Login-Session");
    if (!token || token === "invalid") return new Response("{}", { status: 401 });
    return Response.json({ email: token === "alice-only" ? "alice@example.com" : email });
  };
  const env = {
    DB: new MemoryDatabase(),
    OMEGA_MEMORY_ENCRYPTION_KEY: "0123456789abcdef0123456789abcdef"
  };
  const headers = {
    Origin: "https://famesoftware.github.io",
    "X-Login-Session": "valid-session",
    "X-User-Email": "alice@example.com"
  };
  const call = (method, extraHeaders, body) => worker.fetch(new Request(
    "https://memory.example/api/memory/snapshot",
    { method, headers: { ...headers, ...(extraHeaders || {}) },
      body: body === undefined ? undefined : JSON.stringify(body) }
  ), env);

  try {
    const preflight = await call("OPTIONS");
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get("access-control-allow-origin"), "https://famesoftware.github.io");

    const unauthenticated = await worker.fetch(new Request(
      "https://memory.example/api/memory/snapshot",
      { headers: { Origin: "https://famesoftware.github.io" } }
    ), env);
    assert.equal(unauthenticated.status, 401);

    const mismatchedIdentity = await call("GET", {
      "X-Login-Session": "alice-only",
      "X-User-Email": "bob@example.com"
    });
    assert.equal(mismatchedIdentity.status, 401);

    const empty = await call("GET");
    assert.deepEqual(await empty.json(), { version: 0, snapshot: null, updatedAt: null });

    const snapshot = {
      version: "1.0.0",
      conversations: [{ id: "c1", topics: ["album"], turns: 2 }],
      preferences: {},
      tasks: [],
      analyses: [],
      lessons: []
    };
    const stored = await call("PUT", { "If-Match": "0" }, { snapshot });
    assert.equal(stored.status, 200);
    const storedRow = [...env.DB.rows.values()][0];
    assert.ok(!storedRow.payload.includes("album"), "D1 must contain ciphertext, not snapshot text");

    const restored = await call("GET");
    const restoredBody = await restored.json();
    assert.equal(restoredBody.version, 1);
    assert.deepEqual(restoredBody.snapshot, snapshot);

    const staleWrite = await call("PUT", { "If-Match": "0" }, { snapshot });
    assert.equal(staleWrite.status, 409);

    const rawText = await call("PUT", { "If-Match": "1" }, {
      snapshot: { ...snapshot, conversations: [{ id: "bad", text: "private raw text" }] }
    });
    assert.equal(rawText.status, 400);
    assert.equal((await rawText.json()).error, "raw-conversation-content-refused");

    const plaintextPreference = await call("PUT", { "If-Match": "1" }, {
      snapshot: { ...snapshot, preferences: { address: { personal: true, encrypted: false, value: "private" } } }
    });
    assert.equal(plaintextPreference.status, 400);

    const otherAccount = await call("GET", { "X-User-Email": "bob@example.com" });
    assert.equal((await otherAccount.json()).version, 0);

    const wrongOrigin = await worker.fetch(new Request(
      "https://memory.example/api/memory/snapshot",
      { headers: { ...headers, Origin: "https://attacker.example" } }
    ), env);
    assert.equal(wrongOrigin.status, 403);

    const deleted = await call("DELETE", { "If-Match": "1" });
    assert.deepEqual(await deleted.json(), { deleted: true, version: 2 });
    const afterDelete = await call("GET");
    assert.equal((await afterDelete.json()).version, 0);

    console.log("test-omega-memory-api.js : 17/17 tests OK");
  } finally {
    globalThis.fetch = originalFetch;
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
