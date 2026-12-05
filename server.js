/* ============================================================
   FIT-TWIN · 数据服务 server.js v2（零依赖，Node 内置模块）
   后端：Node 内置 http
   数据库：node:sqlite（SQLite 单文件，data/fittwin.db）
   表：records / feedbacks / members / checkins / devices / body / compete
   与前端 store.js 互通：/api/state 全量同步，写接口实时落库
   启动：node server.js（监听 $PORT，绑定 0.0.0.0）
   ============================================================ */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');

const PORT = parseInt(process.env.PORT, 10) || 3000;
const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, 'data');
const DB_FILE = path.join(DATA_DIR, 'fittwin.db');

/* ---------------- 访问密码（只存哈希，不存明文） ---------------- */
const CONFIG_FILE = path.join(DATA_DIR, 'config.json');
const DEFAULT_PW = process.env.FIT_PASSWORD || '';
function hashPw(pw, salt) {
  return crypto.createHash('sha256').update(salt + '|' + String(pw)).digest('hex');
}
function saveConfig(c) {
  try { fs.writeFileSync(CONFIG_FILE, JSON.stringify(c, null, 2)); } catch (_) {}
}
function config() {
  let c = null;
  try { c = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8')); } catch (e) { c = null; }
  if (!c) {
    const salt = crypto.randomBytes(12).toString('hex');
    c = { salt, pwHash: hashPw(DEFAULT_PW, salt) };
    saveConfig(c);
    return c;
  }
  /* 兼容旧版明文密码：自动升级为哈希 */
  if (!c.pwHash && c.password) {
    const salt = crypto.randomBytes(12).toString('hex');
    c = { salt, pwHash: hashPw(c.password, salt), upgradedAt: nowTsSafe() };
    saveConfig(c);
  }
  if (!c.salt || !c.pwHash) {
    const salt = crypto.randomBytes(12).toString('hex');
    c = { salt, pwHash: hashPw(DEFAULT_PW, salt) };
    saveConfig(c);
  }
  return c;
}
function nowTsSafe() { return Date.now(); }
function checkPw(pw) {
  if (pw === undefined || pw === null) return false;
  const c = config();
  return hashPw(pw, c.salt) === c.pwHash;
}
function setPw(pw) {
  const salt = crypto.randomBytes(12).toString('hex');
  saveConfig({ salt, pwHash: hashPw(pw, salt), updatedAt: nowTsSafe() });
}
function authToken() {
  return crypto.createHash('sha256').update('ftv3|' + config().pwHash).digest('hex').slice(0, 32);
}
function isAuthed(req, u) {
  const m = (req.headers.cookie || '').match(/(?:^|;\s*)ft_auth=([0-9a-f]{32})/);
  if (m && m[1] === authToken()) return true;
  const key = u && u.searchParams.get('key');
  return !!(key && checkPw(key));
}
function setAuthCookie(res) {
  res.setHeader('Set-Cookie', 'ft_auth=' + authToken() + '; Path=/; Max-Age=31536000; SameSite=Lax; HttpOnly');
}
function clearAuthCookie(res) {
  res.setHeader('Set-Cookie', 'ft_auth=; Path=/; Max-Age=0; SameSite=Lax');
}

/* 登录页（自包含，不需要任何静态资源） */
const LOGIN_HTML = `<!DOCTYPE html><html lang="zh"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>登录 · 我的训练台</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{min-height:100vh;display:flex;align-items:center;justify-content:center;background:#060B12;
font-family:"PingFang SC","Microsoft YaHei",sans-serif;color:#E8F4FF}
.card{width:min(360px,92vw);padding:36px 30px;border-radius:16px;border:1px solid rgba(0,229,255,.18);
background:linear-gradient(160deg,rgba(10,18,28,.9),rgba(6,11,18,.9));box-shadow:0 20px 60px rgba(0,0,0,.5)}
.brand{text-align:center;margin-bottom:26px}
.brand b{font-size:20px;letter-spacing:.14em}
.brand span{display:block;margin-top:6px;font-size:10px;letter-spacing:.3em;color:#52657A}
label{display:block;font-size:11px;color:#7D93AB;letter-spacing:.1em;margin-bottom:8px}
input{width:100%;padding:12px 14px;border-radius:10px;border:1px solid rgba(0,229,255,.22);
background:rgba(0,229,255,.05);color:#E8F4FF;font-size:15px;letter-spacing:.1em;outline:none}
input:focus{border-color:rgba(0,229,255,.55)}
button{width:100%;margin-top:18px;padding:12px;border-radius:10px;border:none;cursor:pointer;
background:linear-gradient(90deg,#00E5FF,#2E7CF6);color:#04121C;font-weight:700;font-size:14px;letter-spacing:.2em}
.msg{margin-top:12px;font-size:12px;color:#FF6B6B;min-height:16px;text-align:center}
.tip{margin-top:18px;font-size:10.5px;color:#52657A;text-align:center;line-height:1.7}
</style></head><body><div class="card">
<div class="brand"><b>我的训练台</b><span>PERSONAL TRAINING DESK</span></div>
<label>访问密码</label>
<input id="pw" type="password" placeholder="输入密码进入" autofocus>
<button onclick="go()">进 入</button>
<div class="msg" id="msg"></div>
<div class="tip">输入回车即可提交 · 密码在服务端 data/config.json 或管理面板中修改</div>
</div>
<script>
function go(){
  var pw=document.getElementById('pw').value;
  fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:pw})})
  .then(function(r){return r.json()}).then(function(j){
    if(j.ok){
      var q=new URLSearchParams(location.search); q.delete('key');
      var nx=location.pathname+(q.toString()?'?'+q.toString():'');
      location.replace(nx||'/');
    }
    else{document.getElementById('msg').textContent='密码不对，再试试';}
  }).catch(function(){document.getElementById('msg').textContent='网络错误';});
}
document.getElementById('pw').addEventListener('keydown',function(e){if(e.key==='Enter')go();});
</script></body></html>`;

/* ---------------- 数据库初始化 ---------------- */
fs.mkdirSync(DATA_DIR, { recursive: true });
const db = new DatabaseSync(DB_FILE);
db.exec('PRAGMA journal_mode = WAL;');

db.exec(`
  CREATE TABLE IF NOT EXISTS records (
    id     TEXT PRIMARY KEY,
    d      TEXT NOT NULL,
    sport  TEXT NOT NULL,
    dur    REAL NOT NULL,
    rpe    REAL NOT NULL,
    vol    REAL NOT NULL DEFAULT 0,
    au     REAL NOT NULL DEFAULT 0,
    note   TEXT,
    ts     INTEGER
  );
  CREATE TABLE IF NOT EXISTS feedbacks (
    id   TEXT PRIMARY KEY,
    json TEXT NOT NULL,
    ts   INTEGER
  );
  CREATE TABLE IF NOT EXISTS members (
    id   TEXT PRIMARY KEY,
    json TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS checkins (
    id       TEXT PRIMARY KEY,
    memberId TEXT NOT NULL,
    date     TEXT NOT NULL,
    minutes  INTEGER NOT NULL DEFAULT 0,
    zone     TEXT,
    hr       INTEGER
  );
  CREATE INDEX IF NOT EXISTS idx_checkins_member ON checkins(memberId, date);
  CREATE INDEX IF NOT EXISTS idx_checkins_date ON checkins(date);
  CREATE TABLE IF NOT EXISTS devices (
    id   TEXT PRIMARY KEY,
    json TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS body (
    date TEXT PRIMARY KEY,
    json TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS compete (
    id   TEXT PRIMARY KEY,
    json TEXT NOT NULL
  );
  /* 个人版：按动作的训练组（一次 = 某天某动作的若干组） */
  CREATE TABLE IF NOT EXISTS sets (
    id   TEXT PRIMARY KEY,
    date TEXT NOT NULL,
    ex   TEXT NOT NULL,
    json TEXT NOT NULL,
    ts   INTEGER
  );
  CREATE INDEX IF NOT EXISTS idx_sets_date ON sets(date);
  CREATE INDEX IF NOT EXISTS idx_sets_ex ON sets(ex, date);
  /* 可视化管理：网站内容 KV（muscles 配置等，覆盖静态文件默认值） */
  CREATE TABLE IF NOT EXISTS content (
    key  TEXT PRIMARY KEY,
    json TEXT NOT NULL,
    ts   INTEGER
  );
`);

function pad(n) { return (n < 10 ? '0' : '') + n; }
function full(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function dayShift(n) { const d = new Date(); d.setDate(d.getDate() + n); return d; }
function nowTs() { return Date.now(); }

/* ---------------- 播种（仅空表时执行） ---------------- */
function seedRecords() {
  const mk = (daysAgo, sport, dur, rpe, vol, note) => ({
    id: 'r' + daysAgo, d: full(dayShift(-daysAgo)).slice(5), sport, dur, rpe, vol,
    au: Math.round(dur * rpe * 1.5), note
  });
  return [
    mk(9, '力量训练', 65, 7, 4000, '深蹲5×5/卧推5×5'),
    mk(8, '跑步', 45, 6, 0, '有氧Z2慢跑7.2km'),
    mk(7, '力量训练', 75, 8, 4300, '硬拉3×5/引体4×8'),
    mk(6, '活动度', 30, 4, 0, '髋踝活动度+泡沫轴'),
    mk(5, 'HIIT', 35, 9, 0, '划船机30s/30s×12'),
    mk(4, '力量训练', 70, 8, 4100, '深蹲5×5 100kg')
  ];
}

function seedMembers() {
  const names = ['林雨桐', '陈昊', '王思远', '赵晓岚', '张子墨', '周敏', '孙毅', '吴楠', '郑一说', '何晴'];
  const plans = ['Pro 会员', 'Pro 会员', '教练版', '免费版', 'Pro 会员', '企业版', 'Pro 会员', '免费版', 'Pro 会员', '教练版'];
  const prices = { '免费版': 0, 'Pro 会员': 49, '教练版': 199, '企业版': 499 };
  const coaches = ['张教练', '张教练', '李教练', '—', '李教练', '王教练', '王教练', '—', '张教练', '李教练'];
  return names.map((name, i) => ({
    id: 'm' + (i + 1), name, gender: i % 3 === 1 ? '男' : '女',
    age: 20 + (i % 12), phone: '138****' + (1000 + (i * 137) % 9000),
    plan: plans[i], price: prices[plans[i]],
    expire: full(dayShift(i % 4 === 3 ? -6 : 20 + i * 9)),
    coach: coaches[i],
    sessions: 12 + (i * 7) % 40,
    joinDate: full(dayShift(-(60 + i * 21))),
    status: 'active'
  }));
}

function seedCheckins() {
  const rows = [];
  const freq = { m1: 0.55, m2: 0.50, m3: 0.45, m4: 0.05, m5: 0.50, m6: 0.40, m7: 0.35, m8: 0.04, m9: 0.60, m10: 0.45 };
  const zones = ['有氧训练区', '力量训练区', '单车训练区', '自由重量区'];
  for (let d = 29; d >= 0; d--) {
    for (let i = 1; i <= 10; i++) {
      const mid = 'm' + i;
      const h = Math.abs(Math.sin(i * 97.13 + d * 31.7)) % 1;
      if (h > freq[mid]) continue;
      rows.push({
        id: 'ck-' + mid + '-' + d, memberId: mid,
        date: full(dayShift(-d)),
        minutes: 40 + Math.round(h * 80),
        zone: zones[Math.floor(h * 4)],
        hr: 95 + Math.round(h * 65)
      });
    }
  }
  return rows;
}

function seedDevices() {
  return [
    { id: 'd1', name: '华为手环 9', type: '穿戴', model: 'FIT-B19', sn: 'HW9-8827A', proto: 'BLE / 华为运动健康', status: 'connected', battery: 78, lastSync: 0.4, today: 8420 },
    { id: 'd2', name: '小米体脂秤 S400', type: '体成分', model: 'MI-S400', sn: 'MI-4471C', proto: 'BLE / 米家', status: 'connected', battery: 92, lastSync: 6.2, today: 1 },
    { id: 'd3', name: 'A 区器械网关', type: '器械 IoT', model: 'GW-A-01', sn: 'GW-A-01', proto: 'MQTT / RS485', status: 'connected', battery: null, lastSync: 0.1, today: 18 },
    { id: 'd4', name: 'Polar H10 心率带', type: '心率', model: 'H10', sn: 'PL-2203', proto: 'BLE', status: 'idle', battery: 41, lastSync: 26.5, today: 0 },
    { id: 'd5', name: 'B 区器械网关', type: '器械 IoT', model: 'GW-B-02', sn: 'GW-B-02', proto: 'MQTT / Modbus', status: 'offline', battery: null, lastSync: 191, today: 0 }
  ];
}

function seedBody() {
  const out = [];
  const base = 74.2;
  for (let i = 20; i >= 0; i -= 2) {
    out.push({
      date: full(dayShift(-i)),
      weight: +(base - (20 - i) * 0.12 + (Math.random() - 0.5) * 0.35).toFixed(1),
      fat: +(20.4 - (20 - i) * 0.07 + (Math.random() - 0.5) * 0.3).toFixed(1),
      waist: +(84 - (20 - i) * 0.09).toFixed(1),
      chest: +(102 + (20 - i) * 0.03).toFixed(1),
      arm: +(36.4 + (20 - i) * 0.05).toFixed(1),
      thigh: +(58.2 + (20 - i) * 0.04).toFixed(1),
      rhr: 54 + Math.round(Math.random() * 5),
      sleep: +(6.6 + Math.random() * 1.4).toFixed(1),
      hrv: 58 + Math.round(Math.random() * 14)
    });
  }
  return out;
}

function seedCompete() {
  return [
    { id: 'c1', date: full(dayShift(-46)), event: '校运会 · 力量三项', item: '深蹲', value: 145, unit: 'kg', rank: 2, level: '校级' },
    { id: 'c2', date: full(dayShift(-46)), event: '校运会 · 力量三项', item: '卧推', value: 92.5, unit: 'kg', rank: 3, level: '校级' },
    { id: 'c3', date: full(dayShift(-36)), event: '金砖选拔 · 体能', item: '立定跳远', value: 248, unit: 'cm', rank: 5, level: '省级' },
    { id: 'c4', date: full(dayShift(-21)), event: '队内测试', item: '30m 冲刺', value: 4.12, unit: 's', rank: 4, level: '队内' },
    { id: 'c5', date: full(dayShift(-9)), event: '队内测试', item: 'Yo-Yo 折返', value: 17.4, unit: '级', rank: 6, level: '队内' },
    { id: 'c6', date: full(dayShift(-9)), event: '队内测试', item: '深蹲', value: 152.5, unit: 'kg', rank: 1, level: '队内' }
  ];
}

function count(table) {
  return db.prepare('SELECT COUNT(*) AS n FROM ' + table).get().n;
}
function seedIfEmpty() {
  /* 个人版：不再播种演示数据，所有训练记录都来自真实使用 */
}
seedIfEmpty();

/* ---------------- 数据访问 ---------------- */
function allRecords() {
  return db.prepare('SELECT id, d, sport, dur, rpe, vol, au, note, ts FROM records ORDER BY ts ASC').all();
}
function allFeedbacks() {
  return db.prepare('SELECT json FROM feedbacks ORDER BY ts DESC').all().map(r => JSON.parse(r.json));
}
function allMembers() {
  return db.prepare('SELECT json FROM members').all().map(r => JSON.parse(r.json));
}
function allCheckins() {
  return db.prepare('SELECT id, memberId, date, minutes, zone, hr FROM checkins').all();
}
function allDevices() {
  return db.prepare('SELECT json FROM devices').all().map(r => JSON.parse(r.json));
}
function allBody() {
  return db.prepare('SELECT json FROM body ORDER BY date ASC').all().map(r => JSON.parse(r.json));
}
function allCompete() {
  return db.prepare('SELECT json FROM compete').all().map(r => JSON.parse(r.json))
    .sort((a, b) => String(a.date || '') < String(b.date || '') ? -1 : 1);
}
function allSets() {
  return db.prepare('SELECT json FROM sets ORDER BY date ASC, ts ASC').all().map(r => JSON.parse(r.json));
}

/* ---------------- 场内人流 / 分区热力 ---------------- */
const ZONE_KEYS = ['有氧训练区', '力量训练区', '单车训练区', '自由重量区', '入口大厅'];
const ZONE_EN = { '有氧训练区': 'CARDIO', '力量训练区': 'STRENGTH', '单车训练区': 'CYCLE', '自由重量区': 'FREE WEIGHT', '入口大厅': 'ENTRANCE' };
function todayStr() { return full(new Date()); }

function inStoreNow() {
  const today = todayStr();
  const membersById = {};
  allMembers().forEach(m => { membersById[m.id] = m; });
  return db.prepare('SELECT * FROM checkins WHERE date = ?').all(today).map(c => {
    const m = membersById[c.memberId] || { name: '会员' };
    return { memberId: c.memberId, name: m.name, plan: m.plan || '', zone: c.zone, hr: c.hr, minutes: c.minutes, since: c.date };
  });
}

function zoneVisits() {
  const now = new Date();
  const hour = now.getHours();
  const base = (hour >= 7 && hour <= 22) ? (0.4 + 0.6 * Math.sin(((hour - 7) / 15) * Math.PI)) : 0.15;
  const seed = Math.abs(Math.sin(now.getDate() * 7.7 + hour * 3.1));
  const occ = {};
  ZONE_KEYS.forEach((z, i) => {
    const k = Math.abs(Math.sin(seed * 99.1 + i * 17.3)) % 1;
    occ[z] = Math.max(0, Math.round(base * (4 + k * 8)));
  });
  inStoreNow().forEach(p => { if (occ[p.zone] !== undefined) occ[p.zone] += 1; });
  return { hour, base: +base.toFixed(2), occ, total: Object.values(occ).reduce((s, v) => s + v, 0), zones: ZONE_KEYS, zoneEn: ZONE_EN };
}

function churnRows() {
  const today = todayStr();
  const byMember = {};
  db.prepare('SELECT memberId, MAX(date) AS last, COUNT(*) AS n FROM checkins GROUP BY memberId').all().forEach(r => { byMember[r.memberId] = r; });
  return allMembers().map(m => {
    const r = byMember[m.id];
    const last = r ? r.last : null;
    const days = last ? Math.floor((new Date(today) - new Date(last)) / 86400000) : 999;
    return { id: m.id, name: m.name, plan: m.plan, coach: m.coach, phone: m.phone,
             lastVisit: last, daysAbsent: days, visits30: r ? r.n : 0 };
  }).filter(r => r.daysAbsent >= 14).sort((a, b) => b.daysAbsent - a.daysAbsent);
}

/* ---------------- 自动周报统计（基于动作训练组） ---------------- */
function weekStartOf(dstr) {
  const d = new Date(dstr + 'T12:00:00');
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return full(d);
}
function e1rmOf(w, r) { return r > 0 ? +(r === 1 ? w : w * (1 + r / 30)).toFixed(1) : 0; }
function weeklyStats() {
  const rows = allSets().slice().sort((a, b) => String(a.date) < String(b.date) ? -1 : 1);
  const weeks = {};         /* 周一日期 → 统计 */
  const bestBefore = {};    /* 动作 → 此前最佳 e1RM（PR 判定） */
  const exAgg = {};         /* 动作汇总 */
  const trainDates = new Set();

  rows.forEach(s => {
    const ws = weekStartOf(String(s.date || ''));
    if (!weeks[ws]) weeks[ws] = { start: ws, sessions: new Set(), sets: 0, volume: 0, prs: 0, prNames: {}, exs: {} };
    const wk = weeks[ws];
    wk.sessions.add(s.date);
    trainDates.add(s.date);
    const n = Array.isArray(s.sets) ? s.sets.length : 0;
    wk.sets += n;
    wk.exs[s.ex] = (wk.exs[s.ex] || 0) + n;

    let topE = 0;
    (s.sets || []).forEach(g => {
      const v = (+g.w || 0) * (+g.r || 0);
      wk.volume += v;
      topE = Math.max(topE, e1rmOf(+g.w || 0, +g.r || 0));
    });
    const ex = exAgg[s.ex] || (exAgg[s.ex] = { ex: s.ex, bestW: 0, bestE1rm: 0, volume: 0, sets: 0, lastDate: '' });
    ex.sets += n;
    (s.sets || []).forEach(g => { ex.volume += (+g.w || 0) * (+g.r || 0); ex.bestW = Math.max(ex.bestW, +g.w || 0); });
    ex.bestE1rm = Math.max(ex.bestE1rm, topE);
    if (String(s.date) > ex.lastDate) ex.lastDate = String(s.date);

    if (topE > 0 && bestBefore[s.ex] !== undefined && topE > bestBefore[s.ex]) {
      wk.prs += 1;
      wk.prNames[s.ex] = topE;
    }
    if (topE > (bestBefore[s.ex] || 0)) bestBefore[s.ex] = topE;
  });

  /* 最近 8 周（含本周）列表 */
  const list = [];
  const thisMonday = weekStartOf(todayStr());
  for (let i = 7; i >= 0; i--) {
    const d = new Date(thisMonday + 'T12:00:00'); d.setDate(d.getDate() - i * 7);
    const ws = full(d);
    const w = weeks[ws];
    list.push({
      start: ws,
      end: ws === thisMonday ? todayStr() : full(new Date(d.getTime() + 6 * 86400000)),
      sessions: w ? w.sessions.size : 0,
      sets: w ? w.sets : 0,
      volume: w ? Math.round(w.volume) : 0,
      prs: w ? w.prs : 0,
      prNames: w ? w.prNames : {},
      topEx: w ? Object.keys(w.exs).sort((a, b) => w.exs[b] - w.exs[a])[0] || '' : ''
    });
  }
  const cur = weeks[thisMonday];

  /* 连续训练天数（含今天或昨天起算） */
  const dates = Array.from(trainDates).sort();
  let streak = 0;
  let probe = dates.includes(todayStr()) ? todayStr()
    : (dates.includes(full(dayShift(-1))) ? full(dayShift(-1)) : null);
  while (probe && dates.includes(probe)) {
    streak++;
    const d = new Date(probe + 'T12:00:00'); d.setDate(d.getDate() - 1);
    probe = full(d);
  }

  return {
    weeks: list,
    thisWeek: {
      start: thisMonday,
      sessions: cur ? cur.sessions.size : 0,
      sets: cur ? cur.sets : 0,
      volume: cur ? Math.round(cur.volume) : 0,
      prs: cur ? cur.prs : 0,
      prNames: cur ? cur.prNames : {}
    },
    streak,
    totalSets: rows.length,
    totalVolume: Math.round(rows.reduce((s2, r) => s2 + (r.sets || []).reduce((a, g) => a + (+g.w || 0) * (+g.r || 0), 0), 0)),
    exercises: Object.values(exAgg).sort((a, b) => b.volume - a.volume).slice(0, 12)
      .map(e => ({ ex: e.ex, bestW: e.bestW, bestE1rm: e.bestE1rm, volume: Math.round(e.volume), sets: e.sets, lastDate: e.lastDate }))
  };
}

/* ---------------- CSV 导出（Excel 友好：UTF-8 BOM） ---------------- */
const EXPORT_TABLES = { sets: 1, records: 1, body: 1, members: 1, checkins: 1, devices: 1, compete: 1, feedbacks: 1 };
function exportCsv(table) {
  let rows;
  if (table === 'sets') rows = allSets();
  else if (table === 'records') rows = allRecords();
  else if (table === 'body') rows = allBody();
  else if (table === 'members') rows = allMembers();
  else if (table === 'checkins') rows = allCheckins();
  else if (table === 'devices') rows = allDevices();
  else if (table === 'compete') rows = allCompete();
  else if (table === 'feedbacks') rows = allFeedbacks();
  else return null;
  rows = rows.slice().sort((a, b) => String(a.date || a.d || '') < String(b.date || b.d || '') ? -1 : 1);
  if (!rows.length) return '\ufeff（空表）\n';

  const cols = [];
  const seen = {};
  rows.forEach(r => Object.keys(r).forEach(k => { if (!seen[k]) { seen[k] = 1; cols.push(k); } }));
  const esc = v => {
    if (v === null || v === undefined) return '';
    let s = typeof v === 'object' ? JSON.stringify(v) : String(v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const head = cols.join(',');
  const body = rows.map(r => cols.map(k => esc(r[k])).join(',')).join('\n');
  return '\ufeff' + head + '\n' + body + '\n';
}

/* ---------------- 数据管理面板 API ---------------- */
const ADMIN_TABLES = ['sets', 'records', 'body', 'members', 'checkins', 'devices', 'compete', 'feedbacks'];
function adminRows(table) {
  if (table === 'sets') {
    return db.prepare('SELECT id, json FROM sets ORDER BY date DESC, ts DESC').all()
      .map(r => ({ id: r.id, data: JSON.parse(r.json) }));
  }
  if (table === 'body') {
    return db.prepare('SELECT date, json FROM body ORDER BY date DESC').all()
      .map(r => ({ id: r.date, data: JSON.parse(r.json) }));
  }
  if (table === 'records') {
    return db.prepare('SELECT * FROM records ORDER BY ts DESC').all().map(r => ({ id: r.id, data: r }));
  }
  if (table === 'checkins') {
    return db.prepare('SELECT * FROM checkins ORDER BY date DESC').all().map(r => ({ id: r.id, data: r }));
  }
  return db.prepare('SELECT id, json FROM ' + table).all().map(r => ({ id: r.id, data: JSON.parse(r.json) }));
}
function adminSave(table, id, data) {
  if (!id) id = String(data && data.id) || ('adm' + nowTs());
  if (table === 'sets') {
    const d = data || {};
    db.prepare('INSERT OR REPLACE INTO sets (id, date, ex, json, ts) VALUES (?,?,?,?,?)')
      .run(id, String(d.date || todayStr()), String(d.ex || ''), JSON.stringify(d), nowTs());
  } else if (table === 'body') {
    const d = data || {};
    db.prepare('INSERT OR REPLACE INTO body (date, json) VALUES (?,?)')
      .run(String(d.date || id), JSON.stringify(d));
  } else if (table === 'records') {
    const d = data || {};
    db.prepare('INSERT OR REPLACE INTO records (id, d, sport, dur, rpe, vol, au, note, ts) VALUES (?,?,?,?,?,?,?,?,?)')
      .run(id, String(d.d || ''), String(d.sport || ''), +d.dur || 0, +d.rpe || 0, +d.vol || 0, +d.au || 0, String(d.note || ''), +d.ts || nowTs());
  } else if (table === 'checkins') {
    const d = data || {};
    db.prepare('INSERT OR REPLACE INTO checkins (id, memberId, date, minutes, zone, hr) VALUES (?,?,?,?,?,?)')
      .run(id, String(d.memberId || ''), String(d.date || ''), +d.minutes || 0, String(d.zone || ''), +d.hr || 0);
  } else {
    db.prepare('INSERT OR REPLACE INTO ' + table + ' (id, json) VALUES (?,?)').run(id, JSON.stringify(data || {}));
  }
  return id;
}
function adminDelete(table, id) {
  if (table === 'body') db.prepare('DELETE FROM body WHERE date = ?').run(id);
  else db.prepare('DELETE FROM ' + table + ' WHERE id = ?').run(id);
  return true;
}

/* ---------------- 网站内容 KV（管理面板可视化编辑 → 前端动态加载） ---------------- */
const CONTENT_KEYS = { muscles: 1, notice: 1, settings: 1, exvideos: 1, routines: 1, session: 1 };
function contentGet(key) {
  const r = db.prepare('SELECT json, ts FROM content WHERE key = ?').get(String(key));
  if (!r) return { exists: false, key };
  let data = null;
  try { data = JSON.parse(r.json); } catch (e) { data = null; }
  return { exists: true, key, data, ts: r.ts };
}
function contentSet(key, data) {
  db.prepare('INSERT OR REPLACE INTO content (key, json, ts) VALUES (?,?,?)')
    .run(String(key), JSON.stringify(data || {}), nowTs());
  return true;
}
function contentDel(key) {
  db.prepare('DELETE FROM content WHERE key = ?').run(String(key));
  return true;
}

/* ---------------- 管理面板统计（概览仪表盘） ---------------- */
function adminStats() {
  const w = weeklyStats();
  const recent = db.prepare('SELECT id, json FROM sets ORDER BY date DESC, ts DESC LIMIT 6').all()
    .map(r => { try { const d = JSON.parse(r.json); return { id: r.id, date: d.date, ex: d.ex, n: (d.sets || []).length }; } catch (e) { return null; } })
    .filter(Boolean);
  return {
    tables: ADMIN_TABLES.map(t => ({ name: t, count: count(t) })),
    thisWeek: w.thisWeek,
    streak: w.streak,
    totalSets: w.totalSets,
    totalVolume: w.totalVolume,
    weeks: w.weeks,
    recent,
    contentKeys: Object.keys(CONTENT_KEYS).map(k => {
      const c = contentGet(k);
      return { key: k, exists: c.exists, ts: c.ts || 0 };
    }),
    ts: nowTs()
  };
}

/* ---------------- HTTP 工具 ---------------- */
function json(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', c => { raw += c; if (raw.length > 2e6) req.destroy(); });
    req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch (e) { resolve({}); } });
  });
}

/* ---------------- 静态文件 ---------------- */
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream',
  '.ttf': 'font/ttf', '.woff': 'font/woff', '.woff2': 'font/woff2'
};
function serveStatic(req, res, urlPath) {
  let p = decodeURIComponent(urlPath.split('?')[0]);
  if (p === '/' || p === '') p = '/index.html';
  if (p === '/admin.html') p = '/static/admin.html';   /* 管理中心便捷入口 */
  const file = path.normalize(path.join(ROOT, p));
  if (!file.startsWith(ROOT)) { res.writeHead(403); res.end('Forbidden'); return; }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); res.end('Not Found'); return; }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
      'Content-Length': st.size
    });
    fs.createReadStream(file).pipe(res);
  });
}

/* ---------------- 路由 ---------------- */
const server = http.createServer(async (req, res) => {
  const url = req.url || '/';
  const u = new URL(url, 'http://localhost');

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    res.end();
    return;
  }

  /* ---- 访问密码保护已关闭：直接放行，不拦截 ---- */
  // (原逻辑：未登录一律跳登录页；现已移除，任何访问直接进入系统)

  if (url.startsWith('/api/')) {
    const route = u.pathname;
    const body = (req.method === 'POST') ? await readBody(req) : null;

    /* ---- 登录 ---- */
    if (req.method === 'POST' && route === '/api/login') {
      if (body && checkPw(body.password)) {
        setAuthCookie(res);
        return json(res, 200, { ok: true });
      }
      return json(res, 401, { ok: false, error: 'wrong password' });
    }
    if (req.method === 'POST' && route === '/api/logout') {
      clearAuthCookie(res);
      return json(res, 200, { ok: true });
    }
    /* ---- 登录态（前端据此显示/隐藏退出按钮） ---- */
    if (req.method === 'GET' && route === '/api/session') {
      return json(res, 200, { authed: true, since: 0 });
    }

    /* ---- 健康检查 ---- */
    if (req.method === 'GET' && route === '/api/health') {
      return json(res, 200, {
        ok: true, engine: 'sqlite', file: 'data/fittwin.db',
        tables: { records: count('records'), feedbacks: count('feedbacks'), members: count('members'),
                  checkins: count('checkins'), devices: count('devices'), body: count('body'), compete: count('compete'),
                  sets: count('sets') },
        uptime: Math.round(process.uptime())
      });
    }

    /* ---- 自动周报 ---- */
    if (req.method === 'GET' && route === '/api/weekly') return json(res, 200, weeklyStats());

    /* ---- CSV 导出 ---- */
    if (req.method === 'GET' && route === '/api/export') {
      const table = u.searchParams.get('table') || 'sets';
      if (!EXPORT_TABLES[table]) return json(res, 400, { error: 'unknown table', allowed: Object.keys(EXPORT_TABLES) });
      const csv = exportCsv(table);
      if (csv === null) return json(res, 404, { error: 'no rows' });
      res.writeHead(200, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="fittwin-' + table + '-' + todayStr() + '.csv"',
        'Cache-Control': 'no-store'
      });
      return res.end(csv);
    }

    /* ---- 数据管理面板 ---- */
    if (req.method === 'GET' && route === '/api/admin/tables') {
      return json(res, 200, ADMIN_TABLES.map(t => ({ name: t, count: count(t) })));
    }

    /* ---- 管理面板：概览统计 ---- */
    if (req.method === 'GET' && route === '/api/admin/stats') {
      return json(res, 200, adminStats());
    }

    /* ---- 网站内容 KV：可视化编辑肌肉图谱等前端内容 ---- */
    if (req.method === 'GET' && route === '/api/content/get') {
      const k = u.searchParams.get('name') || '';
      if (!CONTENT_KEYS[k]) return json(res, 400, { error: 'unknown content key', allowed: Object.keys(CONTENT_KEYS) });
      return json(res, 200, contentGet(k));
    }
    if (req.method === 'POST' && route === '/api/content/set') {
      const k = String((body && body.key) || '');
      if (!CONTENT_KEYS[k]) return json(res, 400, { error: 'unknown content key', allowed: Object.keys(CONTENT_KEYS) });
      contentSet(k, body.data);
      return json(res, 200, { ok: true, key: k, ts: nowTs() });
    }
    if (req.method === 'POST' && route === '/api/content/reset') {
      const k = String((body && body.key) || '');
      if (!CONTENT_KEYS[k]) return json(res, 400, { error: 'unknown content key' });
      contentDel(k);
      return json(res, 200, { ok: true, key: k, reset: true });
    }
    if (req.method === 'GET' && route === '/api/admin/rows') {
      const table = u.searchParams.get('table') || '';
      if (ADMIN_TABLES.indexOf(table) < 0) return json(res, 400, { error: 'unknown table' });
      return json(res, 200, { table, rows: adminRows(table) });
    }
    if (req.method === 'POST' && route === '/api/admin/save') {
      if (ADMIN_TABLES.indexOf(body.table) < 0) return json(res, 400, { error: 'unknown table' });
      const id = adminSave(body.table, body.id, body.data);
      return json(res, 200, { ok: true, id });
    }
    if (req.method === 'POST' && route === '/api/admin/delete') {
      if (ADMIN_TABLES.indexOf(body.table) < 0) return json(res, 400, { error: 'unknown table' });
      adminDelete(body.table, String(body.id));
      return json(res, 200, { ok: true });
    }
    if (req.method === 'POST' && route === '/api/admin/password') {
      if (!body || body.nextPassword == null) return json(res, 400, { error: 'nextPassword required' });
      if (!checkPw(String(body.oldPassword || ''))) return json(res, 401, { error: 'oldPassword wrong' });
      const np = String(body.nextPassword);
      if (np.length < 4) return json(res, 400, { error: 'at least 4 chars' });
      setPw(np);
      setAuthCookie(res);
      return json(res, 200, { ok: true });
    }

    /* ---- 全量写入（迁移 / 批量同步；SQLite 为唯一事实源） ---- */
    if (req.method === 'POST' && route === '/api/state') {
      const b = body || {};
      const TABLES8 = ['records', 'feedbacks', 'members', 'checkins', 'devices', 'body', 'compete', 'sets'];
      const out = {};
      let mode = b.mode === 'replace' ? 'replace' : 'merge';
      db.exec('BEGIN');
      try {
        TABLES8.forEach(t => {
          const arr = b[t];
          if (!Array.isArray(arr)) { out[t] = 0; return; }
          if (mode === 'replace') db.prepare('DELETE FROM ' + t).run();
          arr.forEach(d => {
            if (!d || typeof d !== 'object') return;
            let id;
            if (t === 'body') id = String(d.date || '');
            else id = String(d.id || (t + nowTs() + Math.floor(Math.random() * 1e4)));
            if (!id) return;
            adminSave(t, id, d);
          });
          out[t] = arr.length;
        });
        db.exec('COMMIT');
      } catch (e) { db.exec('ROLLBACK'); return json(res, 500, { ok: false, error: String(e.message || e) }); }
      return json(res, 200, { ok: true, mode, written: out, counts: { sets: count('sets'), records: count('records'), body: count('body') } });
    }

    /* ---- 全量状态（前端每 30s 拉取） ---- */
    if (req.method === 'GET' && route === '/api/state') {      return json(res, 200, {
        ts: nowTs(), datasource: 'server', engine: 'sqlite',
        records: allRecords(), feedbacks: allFeedbacks(),
        members: allMembers(), checkins: allCheckins(),
        devices: allDevices(), body: allBody(), compete: allCompete(),
        sets: allSets(),
        visits: zoneVisits()
      });
    }

    if (req.method === 'GET' && route === '/api/visits') return json(res, 200, zoneVisits());
    if (req.method === 'GET' && route === '/api/churn') return json(res, 200, { threshold: 14, list: churnRows() });

    /* ---- 训练记录 ---- */
    if (req.method === 'POST' && route === '/api/records') {
      const r = body || {};
      const rec = {
        id: String(r.id || 'r' + nowTs()), d: r.d || full(new Date()).slice(5),
        sport: r.sport || '力量训练', dur: +r.dur || 0, rpe: +r.rpe || 5,
        vol: +r.vol || 0, au: +r.au || Math.round((+r.dur || 0) * (+r.rpe || 5) * 1.5),
        note: r.note || '', ts: nowTs()
      };
      db.prepare('INSERT OR REPLACE INTO records (id, d, sport, dur, rpe, vol, au, note, ts) VALUES (?,?,?,?,?,?,?,?,?)')
        .run(rec.id, rec.d, rec.sport, rec.dur, rec.rpe, rec.vol, rec.au, rec.note, rec.ts);
      return json(res, 200, { ok: true, record: rec });
    }

    /* ---- 个人版：动作训练组（单条 upsert / 按 id 删除 / 列表覆盖） ---- */
    if (req.method === 'POST' && route === '/api/sets') {
      const b = body || {};
      if (b.remove) {
        db.prepare('DELETE FROM sets WHERE id = ?').run(String(b.remove));
        return json(res, 200, { ok: true, removed: b.remove });
      }
      if (Array.isArray(b.list)) {
        const ins = db.prepare('INSERT OR REPLACE INTO sets (id, date, ex, json, ts) VALUES (?,?,?,?,?)');
        db.exec('BEGIN');
        try {
          db.prepare('DELETE FROM sets').run();
          b.list.forEach(s => ins.run(String(s.id), String(s.date || ''), String(s.ex || ''), JSON.stringify(s), nowTs()));
          db.exec('COMMIT');
        } catch (e) { db.exec('ROLLBACK'); throw e; }
        return json(res, 200, { ok: true, n: b.list.length });
      }
      const s = {
        id: String(b.id || 's' + nowTs()),
        date: String(b.date || full(new Date())),
        ex: String(b.ex || ''),
        sets: Array.isArray(b.sets) ? b.sets.map(x => ({ w: +x.w || 0, r: +x.r || 0 })) : [],
        rpe: +b.rpe || 0,
        note: b.note || '',
        dur: +b.dur || 0
      };
      db.prepare('INSERT OR REPLACE INTO sets (id, date, ex, json, ts) VALUES (?,?,?,?,?)')
        .run(s.id, s.date, s.ex, JSON.stringify(s), nowTs());
      return json(res, 200, { ok: true, set: s });
    }

    /* ---- 训练反馈 ---- */
    if (req.method === 'POST' && route === '/api/feedbacks') {
      const fb = body || {};
      fb.id = fb.id || 'f' + nowTs();
      db.prepare('INSERT OR REPLACE INTO feedbacks (id, json, ts) VALUES (?,?,?)')
        .run(fb.id, JSON.stringify(fb), nowTs());
      return json(res, 200, { ok: true });
    }

    /* ---- 会员：body.list 整体覆盖 / 单条 upsert ---- */
    if (req.method === 'POST' && route === '/api/members') {
      const ins = db.prepare('INSERT OR REPLACE INTO members (id, json) VALUES (?,?)');
      if (body && Array.isArray(body.list)) {
        const del = db.prepare('DELETE FROM members');
        const tx = db.transaction ? null : null;
        db.exec('BEGIN');
        try {
          del.run();
          body.list.forEach(m => ins.run(String(m.id), JSON.stringify(m)));
          db.exec('COMMIT');
        } catch (e) { db.exec('ROLLBACK'); throw e; }
      } else if (body && body.id) {
        const cur = db.prepare('SELECT json FROM members WHERE id = ?').get(String(body.id));
        const merged = cur ? Object.assign(JSON.parse(cur.json), body) : body;
        ins.run(String(merged.id), JSON.stringify(merged));
      }
      return json(res, 200, { ok: true, count: count('members') });
    }

    /* ---- 到店打卡 ---- */
    if (req.method === 'POST' && route === '/api/checkins') {
      const ck = body || {};
      const row = {
        id: String(ck.id || 'ck-' + nowTs()), memberId: String(ck.memberId || 'm1'),
        date: ck.date || todayStr(), minutes: +ck.minutes || 60,
        zone: ck.zone || '入口大厅', hr: +ck.hr || 110
      };
      db.prepare('INSERT OR REPLACE INTO checkins (id, memberId, date, minutes, zone, hr) VALUES (?,?,?,?,?,?)')
        .run(row.id, row.memberId, row.date, row.minutes, row.zone, row.hr);
      return json(res, 200, { ok: true, checkin: row });
    }

    /* ---- 穿戴设备：整体覆盖（syncDevice 全量推送）或单条 upsert ---- */
    if (req.method === 'POST' && route === '/api/devices') {
      const ins = db.prepare('INSERT OR REPLACE INTO devices (id, json) VALUES (?,?)');
      if (body && Array.isArray(body.list)) {
        db.exec('BEGIN');
        try {
          db.prepare('DELETE FROM devices').run();
          body.list.forEach(d => ins.run(String(d.id), JSON.stringify(d)));
          db.exec('COMMIT');
        } catch (e) { db.exec('ROLLBACK'); throw e; }
      } else if (body && body.id) {
        const cur = db.prepare('SELECT json FROM devices WHERE id = ?').get(String(body.id));
        const merged = cur ? Object.assign(JSON.parse(cur.json), body) : body;
        ins.run(String(merged.id), JSON.stringify(merged));
      }
      return json(res, 200, { ok: true, count: count('devices') });
    }

    /* ---- 身体指标：按日期 upsert ---- */
    if (req.method === 'POST' && route === '/api/body') {
      const b = body || {};
      if (!b.date) return json(res, 400, { error: 'date required' });
      const cur = db.prepare('SELECT json FROM body WHERE date = ?').get(b.date);
      const merged = cur ? Object.assign(JSON.parse(cur.json), b) : b;
      db.prepare('INSERT OR REPLACE INTO body (date, json) VALUES (?,?)').run(b.date, JSON.stringify(merged));
      return json(res, 200, { ok: true });
    }

    /* ---- 比赛成绩 ---- */
    if (req.method === 'POST' && route === '/api/compete') {
      const c = body || {};
      c.id = c.id || 'c' + nowTs();
      db.prepare('INSERT OR REPLACE INTO compete (id, json) VALUES (?,?)').run(String(c.id), JSON.stringify(c));
      return json(res, 200, { ok: true });
    }

    return json(res, 404, { error: 'not found', route });
  }

  serveStatic(req, res, url);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('[FIT-TWIN] server v2 (SQLite) listening on 0.0.0.0:' + PORT);
  console.log('[FIT-TWIN] db file: ' + DB_FILE);
  console.log('[FIT-TWIN] tables: records=' + count('records') + ' members=' + count('members') + ' checkins=' + count('checkins') + ' devices=' + count('devices') + ' body=' + count('body') + ' compete=' + count('compete'));
});
