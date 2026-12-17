import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9337;
const profile = path.join(process.env.TEMP || '.', 'edge-home-cdp');
const url = process.argv[2] || 'http://127.0.0.1:3000/#home';
const out = process.argv[3] || 'D:/3D策划/shots/home-aiplan.png';
const waitMs = Number(process.argv.find(a => a.startsWith('--wait='))?.split('=')[1] || 5000);
const sizeArg = process.argv.find(a => a.startsWith('--size='))?.split('=')[1];
const [viewW, viewH] = sizeArg ? sizeArg.split('x').map(Number) : [1600, 950];
const click = process.argv.includes('--click');       // 点击生成按钮
const pickRange = process.argv.find(a => a.startsWith('--range='))?.split('=')[1]; // day/week/month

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
const errs = [];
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

  const st0 = await send('Runtime.evaluate', {
    expression: `(() => ({
      hash: location.hash,
      aiBtn: !!document.querySelector('#h-ai-plan'),
      aiBox: !!document.querySelector('#h-ai-plan-box'),
      hasLLM: !!window.FitTwinLLM,
      err: window.__AP_ERR || null
    }))()`,
    returnByValue: true
  });
  console.log('STATE0', JSON.stringify(st0.result.value));

  if (click) {
    await send('Runtime.evaluate', { expression: `document.querySelector('#h-ai-plan') && document.querySelector('#h-ai-plan').click(); 'clicked'`, returnByValue: true });
    await sleep(600);
    const st1 = await send('Runtime.evaluate', {
      expression: `(() => ({
        pickerShown: !!document.querySelector('.ap-picker'),
        opts: [...document.querySelectorAll('.ap-opt')].map(o=>o.getAttribute('data-range')),
        boxHTMLlen: (document.querySelector('#h-ai-plan-box')||{}).innerHTML ? document.querySelector('#h-ai-plan-box').innerHTML.length : 0
      }))()`,
      returnByValue: true
    });
    console.log('STATE1', JSON.stringify(st1.result.value));
    await shot(out.replace('.png', '-picker.png'));

    if (pickRange) {
      await send('Runtime.evaluate', { expression: `document.querySelector('.ap-opt[data-range="${pickRange}"]').click(); 'picked'`, returnByValue: true });
      await sleep(1200);
      const st2 = await send('Runtime.evaluate', {
        expression: `(() => ({
          planBoxShown: document.querySelector('#h-ai-plan-box').style.display !== 'none',
          hasSummary: !!document.querySelector('.ap-summary'),
          summaryText: (document.querySelector('.ap-summary')||{}).textContent || '',
          dayItems: document.querySelectorAll('.ap-ex').length,
          weekDays: document.querySelectorAll('.ap-week-day').length,
          hasApply: !!document.querySelector('#ap-apply'),
          hasApplyFirst: !!document.querySelector('#ap-apply-first'),
          pills: document.querySelectorAll('.ap-pill').length
        }))()`,
        returnByValue: true
      });
      console.log('STATE2', JSON.stringify(st2.result.value, null, 2));
      await shot(out.replace('.png', '-plan.png'));
    }
  }

  if (errs.length) console.log('ERRORS', JSON.stringify(errs, null, 2));
} catch (e) {
  console.error('FAILED', e.stack || e);
} finally {
  try { ws && ws.close(); } catch {}
  try { edge.kill(); } catch {}
  setTimeout(() => process.exit(0), 400);
}
