// Possession probe: fast-forward an autoplay match one game-second at a
// time and print, per second, who owns the ball and where it is.
//   node tools/probe.mjs
import { execSync } from 'node:child_process';

const BASE = 'http://127.0.0.1:8090';
const CDP_PORT = 9222;

async function getWsUrl() {
  const res = await fetch(`http://127.0.0.1:${CDP_PORT}/json/version`);
  return (await res.json()).webSocketDebuggerUrl;
}
function connect(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    let id = 0;
    const pending = new Map();
    ws.onopen = () => resolve({ ws, send });
    ws.onerror = reject;
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        const { resolve: r, reject: rj } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) rj(new Error(JSON.stringify(msg.error))); else r(msg.result);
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
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function evalJs(page, expression) {
  const r = await page.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
}

const browserWs = await connect(await getWsUrl());
const res = await fetch(`http://127.0.0.1:${CDP_PORT}/json/new?about:blank`, { method: 'PUT' });
const page = await connect((await res.json()).webSocketDebuggerUrl);
await page.send('Page.enable');
await page.send('Runtime.enable');
await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
await page.send('Page.navigate', { url: `${BASE}/?autoplay=1&fresh=1` });
await sleep(2500);

let line = '';
let lastOwner = null;
let ownerSince = 0;
for (let s = 0; s < 120; s++) {
  const st = await evalJs(page, 'window.__game.step(60)');
  const m = st.match;
  if (!m) break;
  const owner = m.owner ? `${m.owner.team[0].toUpperCase()}:${m.owner.name.split(' ')[0]}` : 'LOOSE';
  if (owner !== lastOwner) {
    if (lastOwner) line += ` [${lastOwner} ${s - ownerSince}s]`;
    lastOwner = owner;
    ownerSince = s;
  }
  if (m.phase === 'halftime') {
    console.log(line + ` [${lastOwner} ${s - ownerSince}s]  -- HALFTIME ${m.scoreHome}-${m.scoreAway}`);
    line = ''; lastOwner = null;
    await evalJs(page, 'window.__game.secondHalf()');
  }
  if (m.ended) {
    console.log(line + ` [${lastOwner} ${s - ownerSince}s]  -- FULL TIME ${m.scoreHome}-${m.scoreAway}`);
    break;
  }
}
const st = await evalJs(page, 'window.__game.state()');
console.log('FINAL:', JSON.stringify(st.match?.stats), 'score', st.match?.scoreHome + '-' + st.match?.scoreAway);
process.exit(0);
