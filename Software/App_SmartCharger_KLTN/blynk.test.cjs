const test = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('Blynk telemetry, missing token and charge commands without network access', async () => {
  const source = fs.readFileSync(path.join(__dirname, 'src/services/blynkApi.ts'), 'utf8');
  const js = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText;
  const api = {};
  const requests = [];
  const sample = { V0: '14.2', v1: 1, v2: 14.2, v3: 1, v4: 31, v5: 'CC', v6: 85, v7: 1, v8: 90, v9: 15 };
  async function fetch(url) {
    requests.push(new URL(url));
    return new Response(url.includes('getAll') ? JSON.stringify(sample) : 'true');
  }
  vm.runInNewContext(js, {exports: api, fetch, AbortController, setTimeout, clearTimeout});
  const host = 'https://example.invalid/';
  await assert.rejects(api.fetchBlynkTelemetry(host, ''), /Auth Token/);
  await assert.rejects(api.setBlynkChargeSwitch(host, '', true), /Auth Token/);
  assert.equal(requests.length, 0);
  const data = await api.fetchBlynkTelemetry(host, 'demo');
  assert.deepEqual({...data}, {
    voltageV:14.2, currentA:1, powerW:14.2, switchOn:true, tempC:31,
    rawStatusText:'CC', batteryPct:85, chargeMode:'fast', timerRemainingSec:90,
    simCsq:15, isHardwareOnline:true
  });
  await api.setBlynkChargeSwitch(host, 'demo', false);
  await api.setBlynkChargeMode(host, 'demo', 'fast');
  await api.setBlynkChargeTimer(host, 'demo', 40000);
  await api.setBlynkChargeTimer(host, 'demo', -1);
  assert.deepEqual(requests.slice(2).map(u => u.search.split('&')[1]),
    ['v3=0', 'v7=1', 'v8=36000', 'v8=0']);
});
