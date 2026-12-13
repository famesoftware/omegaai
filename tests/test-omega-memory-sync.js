"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const OmegaMemory = require("../assets/js/omega-memory.js");

function makeStorage() {
  const values = new Map();
  return {
    get: key => values.has(key) ? values.get(key) : null,
    set: (key, value) => { values.set(key, value); return true; },
    remove: key => values.delete(key)
  };
}

function loadSync(options) {
  const state = options || {};
  const calls = [];
  const memory = {
    snapshot: { conversations: [{ id: "local" }], preferences: {}, tasks: [], analyses: [], lessons: [] },
    getMemory() { return JSON.parse(JSON.stringify(this.snapshot)); },
    applySyncedSnapshot(remote) {
      const byId = new Map(this.snapshot.conversations.map(entry => [entry.id, entry]));
      remote.conversations.forEach(entry => byId.set(entry.id, entry));
      this.snapshot.conversations = [...byId.values()];
      return { ok: true };
    },
    saveLocal() { return { ok: true }; },
    markSynced() { this.synced = true; }
  };
  const window = {
    OMEGA_MEMORY_API_BASE: state.base === undefined ? "https://memory.example" : state.base,
    FamePin: { getEmail: () => "alice@example.com" },
    sessionStorage: {
      getItem: key => key === "fame-pin-login-token" ? (state.token === undefined ? "session" : state.token) : ""
    },
    OmegaMemory: memory,
    fetch: async (url, request) => {
      calls.push({ url, method: request.method, headers: request.headers, body: request.body });
      return state.respond(calls.at(-1), calls.length);
    }
  };
  const source = fs.readFileSync(path.join(__dirname, "..", "assets", "js", "omega-memory-sync.js"), "utf8");
  vm.runInNewContext(source, { window, globalThis: window, Promise, JSON, String, Number, Array, Error });
  return { sync: window.OmegaMemorySync, memory, calls };
}

async function main() {
  OmegaMemory.resetForTests();
  OmegaMemory.init({ userId: "alice@example.com", storage: makeStorage() });
  OmegaMemory.recordTask({ title: "Local work" });
  const merged = OmegaMemory.applySyncedSnapshot({
    conversations: [{ id: "remote-summary", topics: ["science"] }],
    preferences: {},
    tasks: [{ id: "remote-task", title: "Remote work" }],
    analyses: [],
    lessons: []
  });
  assert.equal(merged.ok, true);
  assert.equal(OmegaMemory.getMemory().tasks.length, 2);
  assert.equal(OmegaMemory.isSyncDirty(), true);
  assert.equal(OmegaMemory.applySyncedSnapshot({
    conversations: [{ id: "raw", text: "" }], preferences: {}, tasks: [], analyses: [], lessons: []
  }).reason, "texte-brut-refuse");
  assert.equal(OmegaMemory.applySyncedSnapshot({
    conversations: [], preferences: { address: { personal: true, encrypted: false, value: "private" } },
    tasks: [], analyses: [], lessons: []
  }).reason, "preference-personnelle-non-chiffree");
  OmegaMemory.markSynced();
  assert.equal(OmegaMemory.isSyncDirty(), false);
  OmegaMemory.resetForTests();

  const unconfigured = loadSync({ base: "" });
  const missingEndpoint = await unconfigured.sync.sync();
  assert.equal(missingEndpoint.ok, false);
  assert.equal(missingEndpoint.reason, "sync-endpoint-not-configured");

  const noSession = loadSync({ token: "", respond: () => { throw new Error("must not fetch"); } });
  const missingSession = await noSession.sync.sync();
  assert.equal(missingSession.ok, false);
  assert.equal(missingSession.reason, "session-required");
  assert.equal(noSession.calls.length, 0);

  const normal = loadSync({
    respond: (call, count) => count === 1
      ? Response.json({ version: 3, snapshot: { conversations: [{ id: "remote" }], preferences: {}, tasks: [], analyses: [], lessons: [] } })
      : Response.json({ version: 4, updatedAt: "now" })
  });
  const synced = await normal.sync.sync();
  assert.equal(synced.ok, true);
  assert.equal(synced.version, 4);
  assert.deepEqual(normal.memory.snapshot.conversations.map(entry => entry.id).sort(), ["local", "remote"]);
  assert.equal(normal.calls[0].method, "GET");
  assert.equal(normal.calls[1].method, "PUT");
  assert.equal(normal.calls[1].headers["If-Match"], "3");
  assert.equal(normal.calls[1].headers["X-User-Email"], "alice@example.com");
  assert.equal(normal.memory.synced, true);

  let writeAttempts = 0;
  const conflicted = loadSync({
    respond: (call) => {
      if (call.method === "GET") {
        const version = conflicted.calls.filter(entry => entry.method === "PUT").length ? 5 : 4;
        return Response.json({
          version,
          snapshot: { conversations: [{ id: "remote-" + version }], preferences: {}, tasks: [], analyses: [], lessons: [] }
        });
      }
      writeAttempts++;
      return writeAttempts === 1
        ? Response.json({ error: "version-conflict" }, { status: 409 })
        : Response.json({ version: 6, updatedAt: "later" });
    }
  });
  const conflictResult = await conflicted.sync.sync();
  assert.equal(conflictResult.ok, true);
  assert.equal(writeAttempts, 2);
  assert.deepEqual(conflicted.calls.filter(call => call.method === "PUT")
    .map(call => call.headers["If-Match"]), ["4", "5"]);

  console.log("test-omega-memory-sync.js : 22/22 assertions OK");
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
