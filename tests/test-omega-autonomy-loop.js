"use strict";

const assert = require("node:assert/strict");
const loop = require("../assets/js/omega-autonomy-loop.js");
const compression = require("../assets/js/omega-compression.js");
const selfImprove = require("../assets/js/omega-self-improve.js");

assert.equal(loop.INTERVAL_MS, 15 * 60 * 1000);
assert.equal(loop.classifyNetwork(null), "unknown");
assert.equal(loop.classifyNetwork({ effectiveType: "3g", downlink: 8 }), "conserve");
assert.equal(loop.classifyNetwork({ effectiveType: "4g", downlink: 10 }), "normal");
assert.equal(loop.classifyNetwork({ saveData: true, effectiveType: "4g", downlink: 30 }), "conserve");
assert.equal(loop.classifyNetwork({ effectiveType: "4g", downlink: 0.8 }), "conserve");

const local = loop.localMeasurements({
  deviceMemory: 4,
  connection: { effectiveType: "3g", downlink: 1.2, rtt: 160, saveData: false }
}, {
  memory: { usedJSHeapSize: 40, jsHeapSizeLimit: 100 }
}, { usage: 25, quota: 100 });
assert.equal(local.deviceMemoryGiB, 4);
assert.equal(local.jsHeap.percent, 40);
assert.equal(local.originStorage.percent, 25);
assert.equal(local.network.profile, "conserve");

assert.match(compression.qualityLabel("image", "creation"), /q0\.80, 1600 px max/);
assert.deepEqual(compression.setNetworkProfile("conserve"), {
  ok: true, previous: "normal", profile: "conserve"
});
assert.match(compression.qualityLabel("image", "creation"), /q0\.65, 1024 px max/);
assert.equal(compression.setNetworkProfile("unknown").ok, false);
assert.equal(compression.networkProfile(), "conserve");
assert.equal(compression.setNetworkProfile("normal").ok, true);

assert.deepEqual(loop.summarizeEcosystem({
  ok: true, status: 200, latencyMs: 42,
  data: { online: 15, offline: 1, unknown: 0, total: 16, sites: [{}, {}] }
}), {
  ok: true, status: 200, latencyMs: 42,
  online: 15, offline: 1, unknown: 0, total: 16, sitesReported: 2
});

async function testLocalCycleDoesNotWriteToDrive() {
  let uploads = 0;
  global.OmegaDrive = {
    isConnected: () => true,
    saveText: () => { uploads++; return Promise.resolve({ ok: true }); }
  };
  await selfImprove.runCycle({ uploadJournal: false });
  delete global.OmegaDrive;
  assert.equal(uploads, 0);
  console.log("test-omega-autonomy-loop.js : tests OK");
}

testLocalCycleDoesNotWriteToDrive().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
