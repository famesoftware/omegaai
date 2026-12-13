/* OMEGA AI — authenticated cross-device memory synchronization. */
(function (root) {
  "use strict";

  var MAX_CONFLICT_RETRIES = 3;

  function apiBase() {
    var value = typeof root.OMEGA_MEMORY_API_BASE === "string"
      ? root.OMEGA_MEMORY_API_BASE.trim() : "";
    return value.replace(/\/+$/, "");
  }

  function credentials() {
    var pin = root.FamePin;
    var email = pin && typeof pin.getEmail === "function" ? pin.getEmail() : "";
    var token = "";
    try {
      token = root.sessionStorage.getItem("fame-pin-login-token") ||
        root.sessionStorage.getItem("fame-login-session") || "";
    } catch (error) {
      return { ok: false, reason: "session-storage-unavailable" };
    }
    if (!email || !token) return { ok: false, reason: "session-required" };
    return { ok: true, email: email, token: token };
  }

  function request(method, expectedVersion, snapshot) {
    var base = apiBase();
    var auth = credentials();
    if (!base) return Promise.resolve({ ok: false, reason: "sync-endpoint-not-configured" });
    if (!auth.ok) return Promise.resolve(auth);
    var headers = {
      "X-Login-Session": auth.token,
      "X-User-Email": auth.email
    };
    var options = { method: method, headers: headers, cache: "no-store" };
    if (method === "PUT" || method === "DELETE") {
      headers["If-Match"] = String(expectedVersion);
    }
    if (method === "PUT") {
      headers["Content-Type"] = "application/json";
      options.body = JSON.stringify({ snapshot: snapshot });
    }
    return root.fetch(base + "/api/memory/snapshot", options).then(function (response) {
      return response.json().catch(function () { return null; }).then(function (data) {
        return { ok: response.ok, status: response.status, data: data };
      });
    }).catch(function () {
      return { ok: false, reason: "sync-network-error" };
    });
  }

  function sync() {
    var memory = root.OmegaMemory;
    if (!memory || typeof memory.getMemory !== "function" ||
        typeof memory.applySyncedSnapshot !== "function") {
      return Promise.resolve({ ok: false, reason: "memory-module-unavailable" });
    }
    var retries = 0;
    function attempt() {
      return request("GET").then(function (remote) {
        if (!remote.ok) {
          var readFailure = {
            ok: false,
            reason: remote.data && remote.data.error || remote.reason || "sync-read-failed"
          };
          if (Number.isInteger(remote.status)) readFailure.status = remote.status;
          return readFailure;
        }
        var local = memory.getMemory();
        if (remote.data && remote.data.snapshot) {
          var applied = memory.applySyncedSnapshot(remote.data.snapshot);
          if (!applied.ok) return applied;
          local = memory.getMemory();
        }
        var version = remote.data && Number.isInteger(remote.data.version) ? remote.data.version : 0;
        return request("PUT", version, local).then(function (saved) {
          if (saved.status === 409 && retries < MAX_CONFLICT_RETRIES) {
            retries++;
            return attempt();
          }
          if (!saved.ok) {
            var writeFailure = {
              ok: false,
              reason: saved.data && saved.data.error || saved.reason || "sync-write-failed"
            };
            if (Number.isInteger(saved.status)) writeFailure.status = saved.status;
            return writeFailure;
          }
          if (typeof memory.saveLocal === "function") memory.saveLocal();
          if (typeof memory.markSynced === "function") memory.markSynced();
          return { ok: true, version: saved.data.version, updatedAt: saved.data.updatedAt };
        });
      });
    }
    return attempt();
  }

  root.OmegaMemorySync = {
    isConfigured: function () { return !!apiBase(); },
    sync: sync
  };
})(typeof window !== "undefined" ? window : globalThis);
