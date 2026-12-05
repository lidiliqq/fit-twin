import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9333;
const profile = path.join(process.env.TEMP || '.', 'edge-dsh-3d-cdp');
const url = process.argv[2] || 'http://127.0.0.1:8123/#stage';
const out = process.argv[3] || 'D:/3D策划/shots/shot.png';
const want3d = process.argv.includes('--3d');
const jumpArg = process.argv.find(a => a.startsWith('--jump='));
const jumpList = jumpArg ? jumpArg.split('=')[1].split(',').map(Number).filter(n => !Number.isNaN(n)) : [];
const waitMs = Number(process.argv.find(a => a.startsWith('--wait='))?.split('=')[1] || 4500);
const sizeArg = process.argv.find(a => a.startsWith('--size='))?.split('=')[1];
const [viewW, viewH] = sizeArg ? sizeArg.split('x').map(Number) : [1600, 1000];
const mobile = process.argv.includes('--mobile');
const testNav = process.argv.includes('--nav');
const libAction = process.argv.find(a => a.startsWith('--lib='))?.split('=')[1];
const libPhase = process.argv.find(a => a.startsWith('--libphase='))?.split('=')[1];
const wantReel = process.argv.includes('--reel');
const reelAt = process.argv.find(a => a.startsWith('--reelat='))?.split('=')[1];
const reelWait = process.argv.find(a => a.startsWith('--reelwait='))?.split('=')[1];
const reelClip = process.argv.find(a => a.startsWith('--clip='))?.split('=')[1];

const edge = spawn(EDGE, [
  '--headless=new', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars',
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu-sandbox',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--window-size=1600,1000', 'about:blank'
], { stdio: 'ignore' });

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function getTabs() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      if (r.ok) return await r.json();
    } catch { }
    await sleep(250);
  }
  throw new Error('CDP not reachable');
}

let ws;
let seq = 0;
const pending = new Map();
const events = [];
const errors = [];

function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}

function waitEvent(name, timeout = 15000) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout ' + name)), timeout);
    const onMsg = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.method === name) {
        clearTimeout(t);
        ws.removeEventListener('message', onMsg);
        resolve(m.params);
      }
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
  if (!tab) throw new Error('no page tab');
  ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      const p = pending.get(m.id); pending.delete(m.id);
      if (m.error) p.reject(new Error(JSON.stringify(m.error))); else p.resolve(m.result);
      return;
    }
    if (m.method === 'Runtime.consoleAPICalled') {
      const args = (m.params.args || []).map(a => a.value ?? a.description ?? '').join(' ');
      events.push(m.params.type + ': ' + args);
      if (m.params.type === 'error') errors.push(args);
    }
    if (m.method === 'Runtime.exceptionThrown') {
      const d = m.params.exceptionDetails;
      errors.push(d.exception?.description || d.text);
    }
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') {
      errors.push(m.params.entry.text);
    }
  };

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: viewW, height: viewH, deviceScaleFactor: mobile ? 2 : 1, mobile });
  const loaded = waitEvent('Page.loadEventFired', 20000);
  await send('Page.navigate', { url });
  await loaded;
  await sleep(waitMs);

  const state = await send('Runtime.evaluate', {
    expression: `(() => ({
      title: document.title,
      hash: location.hash,
      loader: document.querySelector('#loader')?.className,
      canvas: !!document.querySelector('#scene'),
      bodyClass: document.body.className,
      w: document.querySelector('#sh-view')?.clientWidth,
      h: document.querySelector('#sh-view')?.clientHeight,
      buttons: [...document.querySelectorAll('#toolbar button')].map(b => b.dataset.mode),
      sCam: document.querySelector('#s-cam')?.textContent,
      fps: document.querySelector('#s-fps')?.textContent
    }))()`,
    returnByValue: true
  });
  console.log('STATE', JSON.stringify(state.result.value));

  await shot(out);

  if (libAction) {
    await send('Runtime.evaluate', { expression: `window.__LIB && window.__LIB.select('${libAction}')`, returnByValue: true });
    await sleep(900);
  }
  if (libPhase) {
    await send('Runtime.evaluate', { expression: `if(window.__CTRL){window.__CTRL.playing=false; window.__CTRL.t=${Number(libPhase)};}`, returnByValue: true });
    await sleep(1200);
    await shot(out.replace(/\.png$/, '-pose.png'));
  }

  if (wantReel) {
    await send('Runtime.evaluate', { expression: `document.querySelector('#btn-reel') && document.querySelector('#btn-reel').click(); 'reel'`, returnByValue: true });
    await sleep(reelWait ? Number(reelWait) : 1400);
    if (reelAt) {
      await send('Runtime.evaluate', { expression: `window.__REEL.start = performance.now() - ${Number(reelAt)} * 1000`, returnByValue: true });
      await sleep(700);
    }
    if (reelClip) {
      await send('Runtime.evaluate', { expression: `(() => { const s=document.querySelector('#reel-clip'); s.value='${reelClip}'; s.dispatchEvent(new Event('change')); return s.value; })()`, returnByValue: true });
      await sleep(1200);
    }
    if (process.argv.includes('--allclips')) {
      const clips = ['squat','hinge','lunge','bench','ohp','pushdown','pullup','row','curl','carry','hangraise','antirotate'];
      for (const c of clips) {
        await send('Runtime.evaluate', { expression: `(() => { const s=document.querySelector('#reel-clip'); s.value='${c}'; s.dispatchEvent(new Event('change')); window.__REEL.start=performance.now()-2800; return s.value; })()`, returnByValue: true });
        await sleep(900);
        await shot(out.replace(/\.png$/, `-${c}.png`));
      }
    }
    const reelState = await send('Runtime.evaluate', {
      expression: `(() => { const c=document.querySelector('#cv').getBoundingClientRect(); const m=window.__STAGE&&window.__STAGE.muscle; return { body: document.body.className, canvas:[c.x,c.y,c.width,c.height], reel: window.__REEL && window.__REEL.on, shot: document.querySelector('#reel-shot')?.textContent, cam: window.__STAGE && window.__STAGE.camera.aspect, set: window.__STAGE && window.__STAGE.reelSet ? window.__STAGE.reelSet.visible : 'none', muscle: m ? {ready:m.ready,error:m.error,visible:m.model?m.model.visible:null,clips:Object.keys(m.actions)} : 'none', mode: window.__REEL && window.__REEL.character }; })()`,
      returnByValue: true
    });
    console.log('REEL', JSON.stringify(reelState.result.value));
    await shot(out.replace(/\.png$/, '-reel.png'));
    if (process.argv.includes('--reel-digital')) {
      await send('Runtime.evaluate', { expression: `document.querySelector('#reel-mode').click(); 'mode'`, returnByValue: true });
      await sleep(1200);
      const modeState = await send('Runtime.evaluate', {
        expression: `({ mode: window.__REEL.character, muscle: window.__STAGE.muscle.model.visible, rig: window.__STAGE.rig.root.visible, action: document.querySelector('#reel-action').style.display, clip: document.querySelector('#reel-clip').style.display })`,
        returnByValue: true
      });
      console.log('REEL_MODE', JSON.stringify(modeState.result.value));
      await shot(out.replace(/\.png$/, '-digital.png'));
    }
    if (process.argv.includes('--record')) {
      await send('Runtime.evaluate', { expression: `document.querySelector('#reel-record').click(); 'rec'`, returnByValue: true });
      await sleep(9500);
      const recState = await send('Runtime.evaluate', { expression: `({ recording: window.__REEL.recording, chunks: window.__REEL.chunks.length, tc: document.querySelector('#reel-tc').textContent })`, returnByValue: true });
      console.log('RECORD', JSON.stringify(recState.result.value));
    }
    if (process.argv.includes('--reel-exit')) {
      await send('Runtime.evaluate', { expression: `document.querySelector('#reel-exit').click(); 'exit'`, returnByValue: true });
      await sleep(1200);
      const exitState = await send('Runtime.evaluate', {
        expression: `(() => { const r=document.querySelector('#cv').getBoundingClientRect(); return { body: document.body.className, canvas:[r.x,r.y,r.width,r.height], reel: window.__REEL.on, set: window.__STAGE.reelSet.visible }; })()`,
        returnByValue: true
      });
      console.log('REEL_EXIT', JSON.stringify(exitState.result.value));
      await shot(out.replace(/\.png$/, '-reel-exit.png'));
    }
  }

  if (want3d) {
    await send('Runtime.evaluate', {
      expression: `document.querySelector('#toolbar button[data-mode="walk"]').click(); 'clicked'`,
      returnByValue: true
    });
    let entered = false;
    for (let i = 0; i < 40; i++) {
      await sleep(500);
      const r = await send('Runtime.evaluate', { expression: `window.__FT_DEBUG && window.__FT_DEBUG.state().mode`, returnByValue: true });
      if (r.result.value === 'walk') { entered = true; break; }
    }
    console.log('WALK_ENTERED', entered);
    await sleep(1200);
    const state2 = await send('Runtime.evaluate', {
      expression: `(() => ({
        bodyClass: document.body.className,
        loader: document.querySelector('#loader')?.className,
        cinema: getComputedStyle(document.querySelector('#cinema')).visibility,
        zone: document.querySelector('#cine-zone')?.textContent,
        cam: document.querySelector('#s-cam')?.textContent,
        viewRect: (()=>{const r=document.querySelector('#sh-view').getBoundingClientRect();return [r.x,r.y,r.width,r.height]})()
      }))()`,
      returnByValue: true
    });
    console.log('STATE3D', JSON.stringify(state2.result.value));
    const out2 = out.replace(/\.png$/, '-3d.png');
    await shot(out2);

    for (let ji = 0; ji < jumpList.length; ji++) {
      const jt = jumpList[ji];
      await send('Runtime.evaluate', { expression: `window.__FT_DEBUG.jump(${jt})`, returnByValue: true });
      await sleep(2600);
      const stateJ = await send('Runtime.evaluate', {
        expression: `({ state: window.__FT_DEBUG.state(), zone: document.querySelector('#cine-zone')?.textContent, poster: window.__FT_DEBUG.project(21.845, 3.55, 10.6) })`,
        returnByValue: true
      });
      console.log('STATEJUMP' + ji, JSON.stringify(stateJ.result.value));
      await shot(out.replace(/\.png$/, `-j${ji}.png`));
    }

    /* 退出沉浸模式 */
    await send('Runtime.evaluate', { expression: `document.querySelector('#cine-exit').click(); 'exit'`, returnByValue: true });
    await sleep(3000);
    const exitState = await send('Runtime.evaluate', {
      expression: `(() => { const r=document.querySelector('#sh-view').getBoundingClientRect(); return { body: document.body.className, mode: window.__FT_DEBUG.state().mode, rect:[r.x,r.y,r.width,r.height], cinema: getComputedStyle(document.querySelector('#cinema')).visibility }; })()`,
      returnByValue: true
    });
    console.log('EXIT', JSON.stringify(exitState.result.value));
    await shot(out.replace(/\.png$/, '-exit.png'));

    /* 器械特写 */
    await send('Runtime.evaluate', { expression: `document.querySelector('#toolbar button[data-mode="close"]').click(); 'close'`, returnByValue: true });
    await sleep(2500);
    const closeState = await send('Runtime.evaluate', {
      expression: `({ mode: window.__FT_DEBUG.state().mode, detail: document.querySelector('#detail').className, name: document.querySelector('#dt-name').textContent, cam: document.querySelector('#s-cam').textContent })`,
      returnByValue: true
    });
    console.log('CLOSE', JSON.stringify(closeState.result.value));
    await shot(out.replace(/\.png$/, '-close.png'));

    await send('Runtime.evaluate', { expression: `document.querySelector('#toolbar button[data-mode="reset"]').click(); 'reset'`, returnByValue: true });
    await sleep(2500);
    const resetState = await send('Runtime.evaluate', {
      expression: `({ mode: window.__FT_DEBUG.state().mode, cam: document.querySelector('#s-cam').textContent, on: document.querySelector('#toolbar button.on')?.dataset.mode })`,
      returnByValue: true
    });
    console.log('RESET', JSON.stringify(resetState.result.value));

    if (testNav) {
      await send('Runtime.evaluate', { expression: `document.querySelector('a[data-page="analysis"]').click(); 'nav'`, returnByValue: true });
      await sleep(1800);
      await send('Runtime.evaluate', { expression: `document.querySelector('a[data-page="stage"]').click(); 'back'`, returnByValue: true });
      await sleep(4500);
      const navState = await send('Runtime.evaluate', {
        expression: `({ hash: location.hash, canvas: !!document.querySelector('#scene'), loader: document.querySelector('#loader')?.className, body: document.body.className, cam: document.querySelector('#s-cam')?.textContent })`,
        returnByValue: true
      });
      console.log('NAV', JSON.stringify(navState.result.value));
      await shot(out.replace(/\.png$/, '-return.png'));
    }
  }

  console.log('EVENTS', JSON.stringify(events.slice(-20), null, 2));
  console.log('ERRORS', JSON.stringify(errors, null, 2));
} catch (e) {
  console.error('CAPTURE FAILED', e.stack || e);
} finally {
  try { ws && ws.close(); } catch { }
  try { edge.kill(); } catch { }
  setTimeout(() => process.exit(errors.length ? 2 : 0), 400);
}
