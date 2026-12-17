import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9335;
const profile = path.join(process.env.TEMP || '.', 'edge-mm-cdp');
const url = process.argv[2] || 'http://127.0.0.1:3000/#muscle';
const out = process.argv[3] || 'D:/3D策划/shots/mm-holo.png';
const waitMs = Number(process.argv.find(a => a.startsWith('--wait='))?.split('=')[1] || 7000);
const sizeArg = process.argv.find(a => a.startsWith('--size='))?.split('=')[1];
const [viewW, viewH] = sizeArg ? sizeArg.split('x').map(Number) : [1600, 900];

const edge = spawn(EDGE, [
  '--headless=new', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars',
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu-sandbox',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  `--window-size=${viewW},${viewH}`, 'about:blank'
], { stdio: 'ignore' });

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function getTabs() {
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(`http://127.0.0.1:${PORT}/json/list`); if (r.ok) return await r.json(); } catch {}
    await sleep(250);
  }
  throw new Error('CDP not reachable');
}

let ws, seq = 0;
const pending = new Map();
function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++seq; pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}
function waitEvent(name, timeout = 20000) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout ' + name)), timeout);
    const onMsg = ev => {
      const m = JSON.parse(ev.data);
      if (m.method === name) { clearTimeout(t); ws.removeEventListener('message', onMsg); resolve(m.params); }
    };
    ws.addEventListener('message', onMsg);
  });
}
async function shot(file) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  await fs.writeFile(file, Buffer.from(r.data, 'base64'));
  console.log('SHOT', file);
}

try {
  const tabs = await getTabs();
  const tab = tabs.find(t => t.type === 'page');
  ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  const errs = [];
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result); }
    if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  };

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: viewW, height: viewH, deviceScaleFactor: 1, mobile: false });
  const loaded = waitEvent('Page.loadEventFired', 20000);
  await send('Page.navigate', { url });
  await loaded;
  await sleep(waitMs);

  const st = await send('Runtime.evaluate', {
    expression: `(() => ({
      hash: location.hash,
      wrap: (()=>{const e=document.querySelector('#mm-wrap'); if(!e)return null; const r=e.getBoundingClientRect(); return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)};})(),
      canvas: !!document.querySelector('#mm-cv'),
      three: !!window.THREE,
      mmErr: window.__MM_ERR || null,
      title: document.title
    }))()`,
    returnByValue: true
  });
  console.log('STATE', JSON.stringify(st.result.value, null, 2));
  if (errs.length) console.log('ERRORS', JSON.stringify(errs, null, 2));
  await shot(out);
} catch (e) {
  console.error('FAILED', e.stack || e);
} finally {
  try { ws && ws.close(); } catch {}
  try { edge.kill(); } catch {}
  setTimeout(() => process.exit(0), 400);
}
