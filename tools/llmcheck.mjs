/* 诊断线上「大模型未开通」卡在哪一层：SDK 是否注入 / models.list 报什么错 */
import { spawn } from 'node:child_process';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9341;
const url = process.argv[2] || 'https://fit-twin-3d.app.workbuddy.host/?sharecode=WPK7WUBINC#ai';

const edge = spawn(EDGE, [
  '--headless=new', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars',
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu-sandbox',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${process.env.TEMP}/edge-llmcheck`,
  '--window-size=1400,900', 'about:blank'
], { stdio: 'ignore' });

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function getTab() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      if (r.ok) { const l = await r.json(); const p = l.find(t => t.type === 'page'); if (p) return p; }
    } catch { }
    await sleep(250);
  }
  throw new Error('CDP not reachable');
}

let ws, seq = 0; const pending = new Map();
function send(method, params = {}) {
  return new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
}
async function evaluate(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) return { error: r.exceptionDetails.text + ' ' + (r.exceptionDetails.exception?.description || '') };
  return r.result?.value;
}

const tab = await getTab();
ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r));
ws.addEventListener('message', ev => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); }
});

await send('Page.enable');
await send('Runtime.enable');
await send('Page.navigate', { url });
await sleep(9000);

const out = await evaluate(`(async () => {
  const r = {};
  r.hasSDK = !!window.WorkBuddyCloud;
  r.hasCreate = !!(window.WorkBuddyCloud && window.WorkBuddyCloud.createWorkBuddyCloud);
  r.cfg = window.FT_CLOUD_CONFIG || null;
  r.url = location.href; r.title = document.title;
  r.body = (document.body.innerText || '').slice(0, 200);
  r.btnText = (document.getElementById('btn-llm')||{}).textContent;
  r.btnTitle = (document.getElementById('btn-llm')||{}).title;
  r.out = ((document.getElementById('llm-out')||{}).textContent||'').slice(0,200);
  r.model = (document.getElementById('llm-model')||{}).textContent;
  try {
    if (r.hasCreate) {
      const c = window.WorkBuddyCloud.createWorkBuddyCloud({ endpoint: r.cfg.endpoint, publishableKey: r.cfg.publishableKey });
      const models = await c.llm.models.list();
      r.models = JSON.stringify(models).slice(0,400);
    }
  } catch (e) { r.modelsErr = (e && (e.message||e.error&&e.error.code)) + ' | ' + JSON.stringify(e).slice(0,300); }
  return r;
})()`);

console.log(JSON.stringify(out, null, 2));
ws.close();
edge.kill();
process.exit(0);
