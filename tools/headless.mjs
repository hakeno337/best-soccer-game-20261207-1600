// Headless harness for HARBOUR ROAR: drives chrome-headless-shell over CDP
// (Node 22+ stdlib only — global WebSocket, no packages).
//
//   node tools/headless.mjs test        — console errors, fps, full autoplay match to full-time
//   node tools/headless.mjs shot <name> <out.jpg>  — stage ?shot=<name>, screenshot 1280x720
//
// The shell must already run with --remote-debugging-port=9222, and
// `node serve.ts --port 8090` must serve game/.

const CDP_PORT = 9222;
const BASE = 'http://127.0.0.1:8090';

async function getWsUrl() {
  const res = await fetch(`http://127.0.0.1:${CDP_PORT}/json/version`);
  const j = await res.json();
  return j.webSocketDebuggerUrl;
}

function connect(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    let id = 0;
    const pending = new Map();
    const events = [];
    ws.onopen = () => resolve({ ws, send, events });
    ws.onerror = reject;
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        const { resolve: r, reject: rj } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) rj(new Error(JSON.stringify(msg.error)));
        else r(msg.result);
      } else if (msg.method) {
        events.push(msg);
      }
    };
    function send(method, params) {
      return new Promise((resolve2, reject2) => {
        const mid = ++id;
        pending.set(mid, { resolve: resolve2, reject: reject2 });
        ws.send(JSON.stringify({ id: mid, method, params: params || {} }));
      });
    }
  });
}

async function newPage(browserWs) {
  const res = await fetch(`http://127.0.0.1:${CDP_PORT}/json/new?about:blank`, { method: 'PUT' });
  const target = await res.json();
  return connect(target.webSocketDebuggerUrl);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function evalJs(page, expression) {
  const r = await page.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) {
    const d = r.exceptionDetails;
    throw new Error('eval failed: ' + (d.exception?.description || d.text || JSON.stringify(d).slice(0, 800)));
  }
  return r.result.value;
}

async function screenshot(page, path, quality) {
  const r = await page.send('Page.captureScreenshot', { format: 'jpeg', quality: quality ?? 82 });
  const { writeFileSync } = await import('node:fs');
  writeFileSync(path, Buffer.from(r.data, 'base64'));
}

async function main() {
  const cmd = process.argv[2];
  const browserWs = await connect(await getWsUrl());
  const page = await newPage(browserWs);
  await page.send('Page.enable');
  await page.send('Runtime.enable');
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  const errors = [];
  // Collect console errors and page errors via the event stream.
  const origOnMessage = page.ws.onmessage;

  if (cmd === 'test') {
    await page.send('Page.navigate', { url: `${BASE}/?autoplay=1&fresh=1` });
    await sleep(3000);
    let state = await evalJs(page, 'window.__game ? window.__game.state() : { error: "no __game" }');
    console.log('AFTER LOAD:', JSON.stringify(state));
    // Fast-forward the match in chunks; the loop also runs, so this is quick.
    for (let i = 0; i < 80; i++) {
      state = await evalJs(page, 'window.__game.step(3600)');
      if (state.match && state.match.phase === 'halftime') {
        state = await evalJs(page, 'window.__game.secondHalf()');
        console.log('HALFTIME REACHED:', JSON.stringify(state.match));
      }
      if (state.match && state.match.ended) break;
      await sleep(150);
    }
    console.log('AFTER FULL MATCH:', JSON.stringify(state));
    const fps = await evalJs(page, 'window.__game.game.fps');
    console.log('FPS (rolling):', fps);
    const errs = page.events.filter((e) => (e.method === 'Runtime.exceptionThrown') || (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error'));
    console.log('CONSOLE/PAGE ERRORS:', errs.length);
    for (const e of errs.slice(0, 10)) console.log(JSON.stringify(e.params).slice(0, 500));
    // Also check network requests: none should leave the page.
    const reqs = page.events.filter((e) => e.method === 'Network.requestWillBeSent');
    console.log('NETWORK REQUEST EVENTS (should be 0 without Network domain):', reqs.length);
    process.exit(0);
  }

  if (cmd === 'shot') {
    const name = process.argv[3];
    const out = process.argv[4];
    const quality = Number(process.argv[5] || 82);
    await page.send('Page.navigate', { url: `${BASE}/?shot=${name}` });
    await sleep(2500);
    const state = await evalJs(page, 'window.__game ? window.__game.state() : { error: "no __game" }');
    console.log('SHOT STATE:', JSON.stringify(state));
    const errs = page.events.filter((e) => (e.method === 'Runtime.exceptionThrown') || (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error'));
    console.log('ERRORS:', errs.length, errs.slice(0, 3).map((e) => JSON.stringify(e.params).slice(0, 300)).join('\n'));
    await screenshot(page, out, quality);
    console.log('WROTE', out);
    process.exit(0);
  }

  console.error('unknown command', cmd);
  process.exit(1);
}

main().catch((e) => { console.error('HARNESS FAIL:', e.message); process.exit(1); });
