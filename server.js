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
const bcrypt = require('bcrypt');   /* 密码哈希：bcrypt（cost=10），存 SQLite，不留明文 */

const PORT = parseInt(process.env.PORT, 10) || 3000;
const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, 'data');
const DB_FILE = path.join(DATA_DIR, 'fittwin.db');

/* ============================================================
   密码与鉴权（v3 安全改造）
   - 密码用 bcrypt（cost=10）哈希后存入 SQLite 的 admin_meta.pw_hash，
     不留明文、不落 config.json；历史 sha256 / scrypt 哈希仍可校验，
     登录成功时自动透明升级为 bcrypt。
   - 会话用随机 token 存 sessions 表（token / created_at / expires_at），
     客户端以 Authorization: Bearer <token> 携带。
   - 所有 /api/admin/* 路由统一经接口守卫校验，白名单仅
     /api/admin/login 与 /api/admin/setup。
   - 登录失败同 IP 连续 5 次锁定 10 分钟。
   - 密码为空时只允许「一次性初始化」，且必须携带 setup key。
   ============================================================ */

/* 一次性初始化 key：从环境变量读取；未设置时自动生成并打印到控制台。
   它只用于「首次设置密码」，设置成功后即失效。 */
const SETUP_KEY = process.env.FIT_SETUP_KEY
  || crypto.randomBytes(16).toString('hex');

const CONFIG_FILE = path.join(DATA_DIR, 'config.json');
function nowTsSafe() { return Date.now(); }

/* ---- bcrypt 哈希（密码学标准 KDF，cost=10） ---- */
const BCRYPT_ROUNDS = 10;
function hashPw(pw) {
  return bcrypt.hashSync(String(pw), BCRYPT_ROUNDS);
}
function verifyPw(pw, stored) {
  if (!stored) return false;
  const s = String(stored);
  /* 1) bcrypt 标准格式 $2a$ / $2b$ / $2y$ */
  if (s.indexOf('$2') === 0 && s.length > 29) {
    try { return bcrypt.compareSync(String(pw), s); } catch (e) { return false; }
  }
  /* 2) 兼容历史 scrypt 哈希（迁移期保留，登录成功后自动升级为 bcrypt） */
  if (s.indexOf('scrypt$') === 0) {
    try {
      const parts = s.split('$');
      const params = parts[1].split(',');
      const N = +params[0].split('=')[1], r = +params[1].split('=')[1], p = +params[2].split('=')[1];
      const salt = Buffer.from(parts[2], 'hex');
      const key = crypto.scryptSync(String(pw), salt, 32, { N, r, p });
      return crypto.timingSafeEqual(key, Buffer.from(parts[3], 'hex'));
    } catch (e) { return false; }
  }
  /* 3) 兼容最早期 sha256(salt + '|' + pw) */
  return legacyHashMatch(pw, s);
}
/* 是否需要重算哈希（命中旧算法时在登录成功后透明升级） */
function needRehash(stored) {
  if (!stored) return false;
  const s = String(stored);
  return !(s.indexOf('$2') === 0 && s.length > 29);
}
function legacyHashMatch(pw, stored) {
  /* 旧实现：sha256(salt + '|' + pw)，salt 迁移后存 admin_meta.legacy_salt，兼容读 config.json */
  try {
    let salt = metaGet('legacy_salt');
    if (!salt) {
      const c = readConfigRaw();
      if (c && c.salt) salt = c.salt;
    }
    if (salt) {
      const h = crypto.createHash('sha256').update(salt + '|' + String(pw)).digest('hex');
      if (h === stored) return true;
    }
  } catch (e) {}
  return false;
}
function readConfigRaw() {
  try { return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8')); } catch (e) { return null; }
}
function saveConfig(c) {
  try { fs.writeFileSync(CONFIG_FILE, JSON.stringify(c, null, 2)); } catch (_) {}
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
<div class="tip">输入回车即可提交 · 连续输错 5 次将锁定 10 分钟</div>
</div>
<script>
function go(){
  var pw=document.getElementById('pw').value;
  fetch('/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:pw})})
  .then(function(r){return r.json()}).then(function(j){
    if(j.ok && j.token){
      try{localStorage.setItem('fittwin_admin_token', j.token);}catch(e){}
      var q=new URLSearchParams(location.search); q.delete('key');
      var nx=location.pathname+(q.toString()?'?'+q.toString():'');
      location.replace(nx||'/');
    }
    else{document.getElementById('msg').textContent=(j && j.error==='locked')?'失败次数过多，请 10 分钟后再试':'密码不对，再试试';}
  }).catch(function(){document.getElementById('msg').textContent='网络错误';});
}
document.getElementById('pw').addEventListener('keydown',function(e){if(e.key==='Enter')go();});
</script></body></html>`;

/* ---------------- 数据库初始化 ---------------- */
fs.mkdirSync(DATA_DIR, { recursive: true });
let db = new DatabaseSync(DB_FILE);

/* 打开/重开数据库连接（恢复备份后句柄会失效，必须重开） */
function openDb() {
  db = new DatabaseSync(DB_FILE);
  try { db.exec('PRAGMA journal_mode = WAL;'); } catch (e) {}
  return db;
}
openDb();
ensureSchema();
ensureMigrate();

/* 建表（恢复备份后也复用它，保证老备份缺表时也能用） */
function ensureSchema() {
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
  /* 会话表：管理员登录后签发 token */
  CREATE TABLE IF NOT EXISTS sessions (
    token      TEXT PRIMARY KEY,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  );
  /* 系统设置 KV（公告 / 站点设置等） */
  CREATE TABLE IF NOT EXISTS settings (
    key  TEXT PRIMARY KEY,
    json TEXT NOT NULL,
    ts   INTEGER
  );
  /* 管理端操作日志 */
  CREATE TABLE IF NOT EXISTS operation_logs (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    account   TEXT,
    action    TEXT NOT NULL,
    target    TEXT,
    detail    TEXT,
    ip        TEXT,
    created_at INTEGER NOT NULL
  );
  /* 密码与站点元数据（仅存哈希，不存明文） */
  CREATE TABLE IF NOT EXISTS admin_meta (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
  /* 用户：成员 + 唯一管理员（姓名唯一，密码仅存 bcrypt 哈希） */
  CREATE TABLE IF NOT EXISTS users (
    id         TEXT PRIMARY KEY,
    name       TEXT NOT NULL UNIQUE,
    pw_hash    TEXT NOT NULL,
    role       TEXT NOT NULL DEFAULT 'member',
    created_at INTEGER NOT NULL,
    last_login INTEGER
  );
`);
}

/* 结构迁移：给业务表加 uid（多用户隔离），body 主键改为 (uid,date)，并确保唯一管理员存在。
   幂等：每步先探测是否已完成，可重复执行。 */
function ensureMigrate() {
  const hasCol = (t, c) => {
    try { return db.prepare('PRAGMA table_info(' + t + ')').all().some(x => x.name === c); }
    catch (e) { return false; }
  };
  const addCol = (t, c, def) => {
    if (hasCol(t, c)) return;
    try { db.exec('ALTER TABLE ' + t + ' ADD COLUMN ' + c + ' ' + def); } catch (e) {}
  };
  addCol('sets', 'uid', "TEXT NOT NULL DEFAULT ''");
  addCol('records', 'uid', "TEXT NOT NULL DEFAULT ''");
  addCol('sessions', 'uid', "TEXT NOT NULL DEFAULT ''");
  addCol('sessions', 'role', "TEXT NOT NULL DEFAULT 'admin'");
  /* body：原主键是 date，多用户会互相覆盖 → 重建为 (uid,date) 复合主键 */
  if (!hasCol('body', 'uid')) {
    try {
      db.exec('BEGIN');
      db.exec('ALTER TABLE body RENAME TO body_old');
      db.exec("CREATE TABLE body (uid TEXT NOT NULL DEFAULT '', date TEXT NOT NULL, json TEXT NOT NULL, PRIMARY KEY(uid,date))");
      db.exec("INSERT INTO body (uid,date,json) SELECT 'legacy',date,json FROM body_old");
      db.exec('DROP TABLE body_old');
      db.exec('COMMIT');
    } catch (e) { try { db.exec('ROLLBACK'); } catch (_) {} }
  }
  ensureAdmin();
}

/* ---------------- 密码存储（SQLite admin_meta，仅哈希） ---------------- */
function metaGet(key) {
  const r = db.prepare('SELECT value FROM admin_meta WHERE key = ?').get(String(key));
  return r ? r.value : null;
}
function metaSet(key, value) {
  db.prepare('INSERT OR REPLACE INTO admin_meta (key, value) VALUES (?,?)').run(String(key), String(value));
}
function metaDel(key) { db.prepare('DELETE FROM admin_meta WHERE key = ?').run(String(key)); }

/* 当前密码哈希（可能为空 = 尚未初始化） */
function getPwHash() {
  let h = metaGet('pw_hash');
  if (h) return h;
  /* 兼容：旧版本哈希存在 config.json（sha256），迁移到 SQLite 后清除 config 残留 */
  const c = readConfigRaw();
  if (c && c.pwHash) {
    metaSet('pw_hash', String(c.pwHash));
    if (c.salt) metaSet('legacy_salt', String(c.salt));
    /* 清除 config.json 中的密码相关字段，避免双源 */
    delete c.pwHash; delete c.salt; delete c.password;
    saveConfig(c);
    return String(c.pwHash);
  }
  return null;
}
function isPasswordSet() { return !!getPwHash(); }

function checkPw(pw) {
  if (pw === undefined || pw === null) return false;
  const stored = getPwHash();
  if (!stored) return false;
  return verifyPw(pw, stored);
}
function setPw(pw) {
  const h = hashPw(pw);
  metaSet('pw_hash', h);
  metaDel('legacy_salt');
  /* 清除 config.json 里残留的明文/旧哈希，避免双源 */
  const c = readConfigRaw();
  if (c) { delete c.pwHash; delete c.password; delete c.salt; saveConfig(c); }
  return h;
}

/* ---------------- 用户（成员 + 唯一管理员） ---------------- */
function userSafe(u) {
  return u ? { id: u.id, name: u.name, role: u.role, created_at: u.created_at, last_login: u.last_login } : null;
}
function findUserByName(name) { return db.prepare('SELECT * FROM users WHERE name = ?').get(String(name)); }
function findUserById(id) { return db.prepare('SELECT * FROM users WHERE id = ?').get(String(id)); }
function countUsers(role) {
  return role ? db.prepare('SELECT COUNT(*) n FROM users WHERE role = ?').get(String(role)).n
              : db.prepare('SELECT COUNT(*) n FROM users').get().n;
}
function createUser(name, pw, role) {
  const id = 'u' + nowTsSafe().toString(36) + Math.random().toString(36).slice(2, 6);
  db.prepare('INSERT INTO users (id, name, pw_hash, role, created_at) VALUES (?,?,?,?,?)')
    .run(id, String(name), hashPw(pw), role || 'member', nowTsSafe());
  return findUserById(id);
}
/* 首次启动把站点现有登录凭据同步为唯一 root 账户（幂等，已存在则跳过） */
function ensureAdmin() {
  try {
    if (countUsers('admin') > 0) return;
    const hash = getPwHash();
    if (!hash) return;
    db.prepare('INSERT INTO users (id, name, pw_hash, role, created_at) VALUES (?,?,?,?,?)')
      .run('u_admin', 'admin', hash, 'admin', nowTsSafe());
  } catch (e) {}
}

/* ---------------- 会话管理 ---------------- */
/* 统一取会话 token。
   注意：CloudStudio Gateway 会注入自己的 JWT 覆盖 Authorization 头，
   所以 query / cookie 优先；Authorization 仅作兜底且必须是本系统 64 位十六进制 token。 */
const IS_OWN_TOKEN = /^[a-f0-9]{64}$/i;
function getSessionToken(req, u) {
  try {
    if (u && u.searchParams) {
      const q = u.searchParams.get('token') || u.searchParams.get('_t');
      if (q && IS_OWN_TOKEN.test(String(q).trim())) return String(q).trim();
    }
  } catch (e) {}
  try {
    const c = String(req.headers.cookie || '');
    const cm = c.match(/(?:^|;\s*)ft_admin_token=([^;]+)/i);
    if (cm && IS_OWN_TOKEN.test(decodeURIComponent(cm[1]).trim())) return decodeURIComponent(cm[1]).trim();
  } catch (e) {}
  const auth = String(req.headers.authorization || '');
  const m = auth.match(/^Bearer\s+(.+)$/i);
  if (m && IS_OWN_TOKEN.test(m[1].trim())) return m[1].trim();
  return '';
}

const SESSION_TTL = 7 * 24 * 3600 * 1000;   /* 7 天 */
function issueSession(uid, role) {
  const token = crypto.randomBytes(32).toString('hex');
  const now = nowTsSafe();
  db.prepare('INSERT INTO sessions (token, created_at, expires_at, uid, role) VALUES (?,?,?,?,?)')
    .run(token, now, now + SESSION_TTL, String(uid || ''), String(role || 'admin'));
  return token;
}
function sessionValid(token) {
  if (!token) return false;
  const r = db.prepare('SELECT expires_at FROM sessions WHERE token = ?').get(String(token));
  if (!r) return false;
  if (r.expires_at < nowTsSafe()) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(String(token));
    return false;
  }
  return true;
}
/* 会话身份：从 token 取 uid/role（无效/过期返回 null） */
function sessionInfo(token) {
  if (!token) return null;
  const r = db.prepare('SELECT uid, role, expires_at FROM sessions WHERE token = ?').get(String(token));
  if (!r) return null;
  if (r.expires_at < nowTsSafe()) { db.prepare('DELETE FROM sessions WHERE token = ?').run(String(token)); return null; }
  return { uid: r.uid || '', role: r.role || 'admin' };
}
/* 从请求解析当前用户；无有效会话返回 null */
function reqUser(req, u) {
  const tk = getSessionToken(req, u);
  const info = sessionInfo(tk);
  if (!info) return null;
  const usr = info.uid ? findUserById(info.uid) : null;
  return { token: tk, id: info.uid, name: usr ? usr.name : 'admin', role: (usr && usr.role) || info.role || 'admin' };
}
function revokeSession(token) {
  db.prepare('DELETE FROM sessions WHERE token = ?').run(String(token));
}
/* 定期清理过期会话 */
function gcSessions() {
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(nowTsSafe());
}

/* ---------------- 登录失败限流（同 IP 连续 5 次锁 10 分钟） ---------------- */
const LOGIN_LOCK = new Map();   /* ip -> { n, until } */
const LOGIN_MAX_FAIL = 5;
const LOGIN_LOCK_MS = 10 * 60 * 1000;
function clientIp(req) {
  return String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown').split(',')[0].trim();
}
function isLoginLocked(ip) {
  const l = LOGIN_LOCK.get(ip);
  if (!l) return false;
  return l.until > nowTsSafe();
}
function loginFail(ip) {
  let l = LOGIN_LOCK.get(ip);
  /* 锁定已过期或首次：重置计数（保留 until=0 的未锁定态以累积失败次数） */
  if (!l || (l.until > 0 && l.until <= nowTsSafe())) l = { n: 0, until: 0 };
  l.n += 1;
  if (l.n >= LOGIN_MAX_FAIL) { l.until = nowTsSafe() + LOGIN_LOCK_MS; l.n = 0; }
  LOGIN_LOCK.set(ip, l);
}
function loginReset(ip) { LOGIN_LOCK.delete(ip); }
function lockRemain(ip) {
  const l = LOGIN_LOCK.get(ip);
  return l ? Math.max(0, Math.ceil((l.until - nowTsSafe()) / 1000)) : 0;
}

/* ---------------- 操作日志 ---------------- */
function opLog(req, action, target, detail) {
  try {
    db.prepare('INSERT INTO operation_logs (account, action, target, detail, ip, created_at) VALUES (?,?,?,?,?,?)')
      .run(req && req.admin ? req.admin.account : '匿名',
           String(action), String(target || ''), detail ? String(detail).slice(0, 500) : null,
           clientIp(req || {}), nowTsSafe());
  } catch (e) {}
}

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
/* 启动即按 sets 聚合重建训练记录（records 只是同一份训练数据的日期级视图，不产生第二套口径）
   注意：聚合要用到 EX_ZH 中文动作名，必须等其初始化后再跑，这里只登记待执行，见文件末尾 startRecordsSync() */
function startRecordsSync() {
  try { syncRecordsFromSets(); } catch (e) { console.warn('[records-sync] ' + (e.message || e)); }
}

/* ---------------- 数据访问 ---------------- */
function allRecords(uid) {
  return uid != null
    ? db.prepare('SELECT id, d, sport, dur, rpe, vol, au, note, ts FROM records WHERE uid = ? ORDER BY ts ASC').all(String(uid))
    : db.prepare('SELECT id, d, sport, dur, rpe, vol, au, note, ts FROM records ORDER BY ts ASC').all();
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
function allBody(uid) {
  return uid != null
    ? db.prepare('SELECT json FROM body WHERE uid = ? ORDER BY date ASC').all(String(uid)).map(r => JSON.parse(r.json))
    : db.prepare('SELECT json FROM body ORDER BY date ASC').all().map(r => JSON.parse(r.json));
}
function allCompete() {
  return db.prepare('SELECT json FROM compete').all().map(r => JSON.parse(r.json))
    .sort((a, b) => String(a.date || '') < String(b.date || '') ? -1 : 1);
}
function allSets(uid) {
  let rows = (uid != null
    ? db.prepare('SELECT json FROM sets WHERE uid = ? ORDER BY date ASC, ts ASC').all(String(uid))
    : db.prepare('SELECT json FROM sets ORDER BY date ASC, ts ASC').all()
  ).map(r => JSON.parse(r.json));
  /* 统一数据源口径（demo 演示数据始终是「可剔除的展示层」）：
     1) demo 开关关闭 → 剔除 seed- 演示数据
     2) 已存在真实数据（非 seed-）→ 自动不再渲染演示值，真实数据永远优先 */
  const real = rows.filter(s => String(s.id || '').indexOf('seed-') !== 0);
  if (real.length > 0 || !demoEnabled()) return real;
  return rows;
}
/* demo 状态快照：供 /api/state、/api/admin/demo 与前端开关使用 */
function demoState() {
  const raw = db.prepare('SELECT id FROM sets').all().map(r => String(r.id || ''));
  const demoCount = raw.filter(id => id.indexOf('seed-') === 0).length;
  const realCount = raw.length - demoCount;
  return {
    enabled: demoEnabled(),          /* 用户开关（是否允许展示演示数据） */
    hasDemo: demoCount > 0,          /* 库里是否还有演示数据 */
    demoCount: demoCount,
    realCount: realCount,            /* 真实数据条数 */
    active: realCount > 0 ? false : demoEnabled()  /* 当前是否正在渲染演示值 */
  };
}
/* 原始 sets（含演示数据，仅管理后台查看真实全量时用） */
function allSetsRaw() {
  return db.prepare('SELECT json FROM sets ORDER BY date ASC, ts ASC').all().map(r => JSON.parse(r.json));
}
/* 单个成员的训练量聚合（管理员看板用）：训练天数 / 总组数 / 总容量 / 动作数 / 最近训练日 */
function memberStats(uid) {
  const rows = db.prepare('SELECT date, json FROM sets WHERE uid = ?').all(String(uid));
  let totalSets = 0, vol = 0, last = '';
  const days = new Set(), exs = new Set();
  rows.forEach(r => {
    let d; try { d = JSON.parse(r.json); } catch (e) { return; }
    const arr = Array.isArray(d.sets) ? d.sets : [];
    totalSets += arr.length;
    arr.forEach(s => { vol += (+s.w || 0) * (+s.r || 0); });
    const day = String(d.date || r.date || '').slice(0, 10);
    if (day) days.add(day);
    if (d.ex) exs.add(d.ex);
    if (day > last) last = day;
  });
  const recs = db.prepare('SELECT COUNT(*) n FROM records WHERE uid = ?').get(String(uid)).n;
  return { trainDays: days.size, totalSets, volume: Math.round(vol), exCount: exs.size, lastDate: last, recordDays: recs };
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
/* 动作中文名（前后台唯一：英文 slug 只在程序内部使用，不暴露给用户） */
const EX_ZH = {
  squat: '杠铃深蹲', hinge: '罗马尼亚硬拉', lunge: '保加利亚分腿蹲', bench: '杠铃卧推',
  ohp: '站姿杠铃肩推', pushdown: '绳索三头下压', pullup: '引体向上', row: '杠铃俯身划船',
  curl: '哑铃交替弯举', carry: '农夫行走', hangraise: '悬垂举腿', antirotate: '帕洛夫抗旋推'
};
function exZh(ex) { const k = String(ex || ''); return EX_ZH[k] || k || '—'; }
/* 组的实际条数（sets 表一行 = 一个动作的训练明细，组数在 json.sets 数组里） */
function groupsOf(entry) { return Array.isArray(entry && entry.sets) ? entry.sets.length : 0; }
function volOfEntry(entry) {
  return (entry && Array.isArray(entry.sets) ? entry.sets : []).reduce((a, g) => a + (+g.w || 0) * (+g.r || 0), 0);
}
function weeklyStats() {
  const rows = allSets().slice().sort((a, b) => String(a.date) < String(b.date) ? -1 : 1);
  const weeks = {};         /* 周一日期 → 统计 */
  const bestBefore = {};    /* 动作 → 此前最佳 e1RM（PR 判定） */
  const exAgg = {};         /* 动作汇总 */
  const trainDates = new Set();
  let totalGroupSets = 0;    /* 真实训练组数（Σ 每条明细 json.sets 的长度），不再用 sets 表行数 */

  rows.forEach(s => {
    const ws = weekStartOf(String(s.date || ''));
    if (!weeks[ws]) weeks[ws] = { start: ws, sessions: new Set(), sets: 0, volume: 0, prs: 0, prNames: {}, exs: {} };
    const wk = weeks[ws];
    wk.sessions.add(s.date);
    trainDates.add(s.date);
    const n = Array.isArray(s.sets) ? s.sets.length : 0;
    wk.sets += n;
    totalGroupSets += n;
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
    const topEx = w ? (Object.keys(w.exs).sort((a, b) => w.exs[b] - w.exs[a])[0] || '') : '';
    const prNames = w ? w.prNames : {};
    list.push({
      label: 'W' + (8 - i),                 /* 横轴只放周次 W1–W8 */
      start: ws,
      end: ws === thisMonday ? todayStr() : full(new Date(d.getTime() + 6 * 86400000)),
      sessions: w ? w.sessions.size : 0,
      sets: w ? w.sets : 0,
      volume: w ? Math.round(w.volume) : 0,
      prs: w ? w.prs : 0,
      prNames: prNames,
      prNamesZh: Object.keys(prNames).map(k => exZh(k)),
      topEx: topEx,
      topExZh: topEx ? exZh(topEx) : ''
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

  /* 最近训练日与衰减说明：streak 为 0 时必须能解释“为什么 0 天却有训练记录”，
     口径 = 连续训练只统计到今天/昨天仍延续的连续段，中断后归零；
     另给出最近训练日与距离天数，供前台/后台展示，避免“0 天 vs 有记录”的矛盾观感 */
  const lastTrain = dates.length ? dates[dates.length - 1] : '';
  const gapDays = lastTrain ? Math.round((new Date(todayStr() + 'T12:00:00') - new Date(lastTrain + 'T12:00:00')) / 86400000) : null;
  let streakFromLast = 0;
  if (lastTrain) {
    let p2 = lastTrain;
    while (dates.includes(p2)) {
      streakFromLast++;
      const d2 = new Date(p2 + 'T12:00:00'); d2.setDate(d2.getDate() - 1);
      p2 = full(d2);
    }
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
    streakFromLast,                                /* 截至最近训练日往前连续的段长 */
    lastTrain,                                     /* 最近训练日 YYYY-MM-DD，空串表示无训练 */
    gapDays,                                       /* 距最近训练日的天数，null 表示无训练 */
    totalSets: totalGroupSets,                     /* 累计训练组 = Σ 组明细条数（不是 sets 表行数） */
    totalSessions: trainDates.size,                /* 累计训练次数 = 去重训练日期数 */
    totalPrs: list.reduce((a, x) => a + (+x.prs || 0), 0),
    totalVolume: Math.round(rows.reduce((s2, r) => s2 + (r.sets || []).reduce((a, g) => a + (+g.w || 0) * (+g.r || 0), 0), 0)),
    exercises: Object.values(exAgg).sort((a, b) => b.volume - a.volume).slice(0, 12)
      .map(e => ({ ex: e.ex, bestW: e.bestW, bestE1rm: e.bestE1rm, volume: Math.round(e.volume), sets: e.sets, lastDate: e.lastDate }))
  };
}

/* ---------------- 统一统计口径（前端三处共用，禁止各算各的） ----------------
   口径定义（唯一权威）：
     数据源    SQLite `sets` 表（经 allSets()，受 demo 规则过滤）
     本周      本周一 00:00 → 今天（自然周，与 /api/weekly 完全同源）
     近 7 天   含今天的最近 7 个自然日
     sessions  该区间内有训练记录的去重日期数（一天多次训练算 1 次）
     sets      该区间内所有训练组的组数合计
     vol       该区间容量合计 = Σ 重量 × 次数（单位 kg）
   ------------------------------------------------------------- */
function statPack(list) {
  const dates = new Set();
  let sets = 0, vol = 0;
  list.forEach(s => {
    const d = String(s.date || '').slice(0, 10);
    if (d) dates.add(d);
    sets += (s.sets || []).length;
    vol += (s.sets || []).reduce((a, g) => a + (+g.w || 0) * (+g.r || 0), 0);
  });
  return { sessions: dates.size, sets: sets, vol: Math.round(vol), dates: Array.from(dates).sort() };
}
function unifiedStats() {
  const w = weeklyStats();
  const rows = allSets();
  const today = todayStr();
  const d7 = full(dayShift(-6));
  const in7 = rows.filter(s => {
    const d = String(s.date || '').slice(0, 10);
    return d >= d7 && d <= today;
  });
  return {
    today: today,
    source: 'sqlite/sets',
    range: { weekStart: w.thisWeek.start, weekEnd: today, last7From: d7, last7To: today },
    week: { sessions: w.thisWeek.sessions, sets: w.thisWeek.sets, vol: w.thisWeek.volume, prs: w.thisWeek.prs },
    last7: statPack(in7),
    total: {
      sessions: w.totalSessions,                    /* 累计训练次数 = 去重训练日期数 */
      sets: w.totalSets,                            /* 累计训练组 = Σ 组明细条数 */
      vol: w.totalVolume,
      prs: w.totalPrs,
      records: count('records')                     /* 训练记录条数（由 sets 聚合落库，与组/容量同源） */
    },
    streak: w.streak,
    streakFromLast: w.streakFromLast,
    lastTrain: w.lastTrain,
    gapDays: w.gapDays,
    demo: demoState()
  };
}

/* ---------------- 训练记录 = sets 的日期级聚合（同一套数据模型，禁止第二套口径） ----------------
   数据链路：sets（唯一事实源）→ records（聚合落库，id 前缀 setrec-，仅是同一份数据的不同粒度视图）
   这样「训练记录 0 条 / 累计组数 48 / 累计容量 50412」这类自相矛盾的展示不会再出现。
   ------------------------------------------------------------------ */
function recordsFromSets() {
  const rows = allSets();
  const byDay = {};
  rows.forEach(s => {
    const day = String(s.date || '').slice(0, 10);
    if (!day) return;
    const g = byDay[day] || (byDay[day] = { day, dur: 0, rpe: 0, vol: 0, n: 0, ex: {}, ts: 0 });
    const n = groupsOf(s);
    g.n += n;
    g.dur += +s.dur || 0;
    g.vol += volOfEntry(s);
    if (+s.rpe > g.rpe) g.rpe = +s.rpe;
    g.ex[s.ex] = (g.ex[s.ex] || 0) + n;
    if ((+s.ts || 0) > g.ts) g.ts = +s.ts || 0;
  });
  return Object.keys(byDay).sort().map(day => {
    const g = byDay[day];
    const exList = Object.keys(g.ex).sort((a, b) => g.ex[b] - g.ex[a]);
    const exZhList = exList.map(exZh);
    const dur = g.dur || 0;
    const rpe = g.rpe || 0;
    return {
      id: 'setrec-' + day,
      d: day,
      date: day,
      sport: '力量训练',
      dur: dur,
      rpe: rpe,
      vol: Math.round(g.vol),
      au: dur > 0 ? Math.round(dur * (rpe || 6)) : 0,
      note: exZhList.join(' / ') + ' · 共 ' + g.n + ' 组',
      /* 冗余字段，方便前台/后台直接显示，来源全部是 sets */
      sets: g.n,
      ex: exList,            /* 内部 slug（程序使用） */
      exZh: exZhList,        /* 中文动作名（展示使用） */
      ts: g.ts || nowTs()
    };
  });
}
function syncRecordsFromSets() {
  const list = recordsFromSets();
  db.exec('BEGIN');
  try {
    db.prepare("DELETE FROM records WHERE id LIKE 'setrec-%'").run();
    const ins = db.prepare('INSERT OR REPLACE INTO records (id, d, sport, dur, rpe, vol, au, note, ts) VALUES (?,?,?,?,?,?,?,?,?)');
    list.forEach(r => ins.run(r.id, r.d, r.sport, r.dur, r.rpe, r.vol, r.au, r.note, r.ts));
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
  return list.length;
}

function touchRecords() {
  try { return syncRecordsFromSets(); } catch (e) { console.warn('[records-sync] ' + (e.message || e)); return 0; }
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
      .map(r => {
        const d = JSON.parse(r.json);
        return { id: r.id, data: d, isDemo: String(r.id).indexOf('seed-') === 0 };
      });
  }
  if (table === 'body') {
    return db.prepare('SELECT date, json FROM body ORDER BY date DESC').all()
      .map(r => ({ id: r.date, data: JSON.parse(r.json) }));
  }
  if (table === 'records') {
    /* 训练记录 = 日期级记录（1 天 1 条）。records 表本身不存组数，总组数由当日 sets 明细聚合补出；
       取不到时回落到备注里的「共 N 组」，保证页面上的总组数与「训练组」页签口径一致。 */
    const gmap = {};
    allSets().forEach(s => {
      const k = String(s.date || '').slice(0, 10);
      gmap[k] = (gmap[k] || 0) + (Array.isArray(s.sets) ? s.sets.length : 0);
    });
    return db.prepare('SELECT * FROM records ORDER BY d DESC, ts DESC').all().map(r => {
      const day = String(r.d || '').slice(0, 10);
      let groups = gmap[day];
      if (groups == null) {
        const m = String(r.note || '').match(/共\s*(\d+)\s*组/);
        groups = m ? +m[1] : 0;
      }
      return { id: r.id, data: Object.assign({}, r, { groups, note: String(r.note || '') }) };
    });
  }
  if (table === 'checkins') {
    return db.prepare('SELECT * FROM checkins ORDER BY date DESC').all().map(r => ({ id: r.id, data: r }));
  }
  return db.prepare('SELECT id, json FROM ' + table).all().map(r => ({ id: r.id, data: JSON.parse(r.json) }));
}
function adminSave(table, id, data, uid) {
  uid = uid == null ? '' : String(uid);
  if (!id) id = String(data && data.id) || ('adm' + nowTs());
  if (table === 'sets') {
    const d = data || {};
    db.prepare('INSERT OR REPLACE INTO sets (id, date, ex, json, ts, uid) VALUES (?,?,?,?,?,?)')
      .run(id, String(d.date || todayStr()), String(d.ex || ''), JSON.stringify(d), nowTs(), uid);
  } else if (table === 'body') {
    const d = data || {};
    /* 身体记录主键统一为 YYYY-MM-DD：前端可能传 ISO 时间，必须归一到天，避免同一天存成两条 */
    const day = String(d.date || id || '').slice(0, 10);
    if (!day) return id;
    d.date = day;
    /* 清掉同一天该用户旧格式键（如 2026-12-06T00:00:00），保证「一人一天一条」 */
    db.prepare('DELETE FROM body WHERE uid = ? AND date LIKE ? AND date <> ?').run(uid, day + '%', day);
    db.prepare('INSERT OR REPLACE INTO body (uid, date, json) VALUES (?,?,?)')
      .run(uid, day, JSON.stringify(d));
    return day;
  } else if (table === 'records') {
    const d = data || {};
    db.prepare('INSERT OR REPLACE INTO records (id, d, sport, dur, rpe, vol, au, note, ts, uid) VALUES (?,?,?,?,?,?,?,?,?,?)')
      .run(id, String(d.d || ''), String(d.sport || ''), +d.dur || 0, +d.rpe || 0, +d.vol || 0, +d.au || 0, String(d.note || ''), +d.ts || nowTs(), uid);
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
  if (table === 'body') db.prepare('DELETE FROM body WHERE date = ? OR date LIKE ?').run(String(id).slice(0, 10), String(id).slice(0, 10) + 'T%');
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

/* ---------------- 系统设置 KV（公告 / 站点设置等，存 settings 表） ---------------- */
function settingGet(key) {
  const r = db.prepare('SELECT json, ts FROM settings WHERE key = ?').get(String(key));
  if (!r) return { exists: false, key };
  let data = null;
  try { data = JSON.parse(r.json); } catch (e) { data = null; }
  return { exists: true, key, data, ts: r.ts };
}
function settingSet(key, data) {
  db.prepare('INSERT OR REPLACE INTO settings (key, json, ts) VALUES (?,?,?)')
    .run(String(key), JSON.stringify(data == null ? {} : data), nowTs());
  return true;
}
function settingDel(key) {
  db.prepare('DELETE FROM settings WHERE key = ?').run(String(key));
  return true;
}

/* ---------------- demo 数据开关（48 条 seed- 演示数据是否展示） ---------------- */
/* 默认展示（兼容已有用户）；一旦设置「隐藏演示数据」=1，前端与统计都剔除 seed- */
function demoEnabled() {
  const s = settingGet('demo');
  if (s.exists && s.data && s.data.hidden === true) return false;
  return true;
}
function setDemoHidden(hidden) {
  settingSet('demo', { hidden: !!hidden });
  return demoEnabled();
}
/* 是否有演示数据（seed- 前缀） */
function hasDemoData() {
  return db.prepare("SELECT COUNT(*) AS n FROM sets WHERE id LIKE 'seed-%'").get().n > 0;
}
/* 清除演示数据 */
function clearDemoData() {
  const n = db.prepare("DELETE FROM sets WHERE id LIKE 'seed-%'").run().changes;
  return n;
}

/* ---------------- 管理面板统计（概览仪表盘） ---------------- */
/* 后台数据表清单：训练组按真实组数统计，其余按行数，附带单位与下钻信息 */
function adminTableList() {
  const w = weeklyStats();
  return ADMIN_TABLES.map(t => {
    const isSets = t === 'sets';
    return {
      name: t,
      count: isSets ? w.totalSets : count(t),
      rows: isSets ? allSets().length : count(t),
      unit: isSets ? '组' : '条',
      rowsUnit: isSets ? '个动作明细' : '条'
    };
  });
}
/* 动作库有效动作 id 集合（后台动作视频配置的键必须是这里的 id，否则前台详情永远取不到） */
let EX_LIB_IDS = null;
function exLibIds() {
  if (EX_LIB_IDS) return EX_LIB_IDS;
  const s = new Set();
  try {
    const p = path.join(__dirname, 'static', 'exercises', 'exercises-slim.json');
    const arr = JSON.parse(fs.readFileSync(p, 'utf8'));
    (Array.isArray(arr) ? arr : []).forEach(x => { if (x && x.id) s.add(String(x.id)); });
  } catch (e) {
    /* 读不到动作库时不做过滤，避免把已配置内容误判为未配置 */
    EX_LIB_IDS = { has: () => true, size: -1 };
    return EX_LIB_IDS;
  }
  EX_LIB_IDS = s;
  return s;
}
/* 配置状态：只有前台真的能看到内容，才算「已配置」 */
function configuredState(key, c) {
  const d = (c && c.data) || {};
  if (key === 'notice') {
    const ok = !!(String(d.title || '').trim() || String(d.body || '').trim());
    return { configured: ok, count: ok ? 1 : 0, unit: '条公告' };
  }
  if (key === 'settings') {
    const ok = !!(String(d.siteName || '').trim() || String(d.slogan || '').trim());
    return { configured: ok, count: (String(d.siteName || '').trim() ? 1 : 0) + (String(d.slogan || '').trim() ? 1 : 0), unit: '项' };
  }
  if (key === 'exvideos') {
    /* 键 = 动作库动作 id；只有键命中动作库、且填了 url，前台详情才能真的看到 */
    const ids = exLibIds();
    const keys = Object.keys(d || {});
    const valid = keys.filter(k => d[k] && String(d[k].url || '').trim() && ids.has(String(k)));
    const invalid = keys.filter(k => d[k] && String(d[k].url || '').trim() && !ids.has(String(k)));
    return {
      configured: valid.length > 0,
      count: valid.length,
      unit: '个动作视频',
      invalidKeys: invalid,
      invalidCount: invalid.length
    };
  }
  if (key === 'muscles' || key === 'routines' || key === 'session') {
    const has = !!(d && (Array.isArray(d) ? d.length : Object.keys(d).length));
    return { configured: has, count: Array.isArray(d) ? d.length : Object.keys(d).length, unit: '项' };
  }
  return { configured: !!(c && c.exists), count: 0, unit: '项' };
}
function adminStats() {
  const w = weeklyStats();
  const u = unifiedStats();
  /* 最近训练：动作名给中文，英文 slug 只在程序内部使用 */
  const recent = allSets().slice().sort((a, b) => String(a.date) < String(b.date) ? 1 : -1).slice(0, 6)
    .map(d => ({
      id: d.id,
      date: d.date,
      ex: d.ex,
      exZh: exZh(d.ex),
      n: groupsOf(d),
      vol: Math.round(volOfEntry(d))
    }));
  const demoOn = demoEnabled();
  return {
    /* 概览数字全部由 sets 聚合得出（不写死常量），与前台 /api/state.stats 同一套口径 */
    summary: {
      weekSessions: u.week.sessions,
      weekSets: u.week.sets,
      weekPrs: u.week.prs,
      weekVolume: u.week.vol,
      streak: u.streak,
      streakFromLast: u.streakFromLast,
      lastTrain: u.lastTrain,
      gapDays: u.gapDays,
      totalSessions: u.total.sessions,
      totalSets: u.total.sets,
      totalVolume: u.total.vol,
      totalPrs: u.total.prs,
      records: u.total.records,
      weekStart: u.range.weekStart,
      today: u.today
    },
    tables: adminTableList(),
    thisWeek: w.thisWeek,
    streak: w.streak,
    totalSets: w.totalSets,
    totalSessions: w.totalSessions,
    totalPrs: w.totalPrs,
    totalVolume: w.totalVolume,
    weeks: w.weeks,
    recent,
    records: recordsFromSets(),
    demo: { enabled: demoOn, hasDemo: hasDemoData() },
    contentKeys: Object.keys(CONTENT_KEYS).map(k => {
      const c = contentGet(k);
      const st = configuredState(k, c);
      return {
        key: k, exists: c.exists, configured: st.configured, count: st.count, unit: st.unit,
        invalidKeys: st.invalidKeys || [], invalidCount: st.invalidCount || 0, ts: c.ts || 0
      };
    }),
    /* 公告 / 站点设置走 settings 表，单独返回状态 */
    settingsKeys: ['notice', 'settings'].map(k => {
      const c = settingGet(k);
      const st = configuredState(k, c);
      return { key: k, exists: c.exists, configured: st.configured, count: st.count, unit: st.unit, ts: c.ts || 0 };
    }),
    source: 'sqlite/sets',
    ts: nowTs()
  };
}

/* ---------------- 备份与恢复（SQLite 文件级复制） ---------------- */
const BACKUP_DIR = path.join(DATA_DIR, 'backup');
function listBackups() {
  try {
    return fs.readdirSync(BACKUP_DIR)
      .filter(f => /^fittwin-.*\.db$/.test(f))
      .map(f => {
        const p = path.join(BACKUP_DIR, f);
        const st = fs.statSync(p);
        return { name: f, size: st.size, mtime: st.mtimeMs };
      })
      .sort((a, b) => b.mtime - a.mtime);
  } catch (e) { return []; }
}
function backupDb() {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  /* 确保 WAL 内容刷入主库文件，再复制 */
  db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
  const name = 'fittwin-' + todayStr() + '-' + nowTs() + '.db';
  const dst = path.join(BACKUP_DIR, name);
  fs.copyFileSync(DB_FILE, dst);
  return { name: name, path: dst, size: fs.statSync(dst).size };
}
function restoreDb(name) {
  if (!/^fittwin-[\w.-]+\.db$/.test(name) || name.indexOf('..') >= 0) {
    throw new Error('invalid backup name');
  }
  const src = path.join(BACKUP_DIR, name);
  if (!fs.existsSync(src)) throw new Error('backup not found');
  /* 先做一次恢复前的安全备份 */
  const safety = path.join(BACKUP_DIR, 'pre-restore-' + nowTs() + '.db');
  fs.copyFileSync(DB_FILE, safety);
  /* 关闭当前库连接、替换文件、重新打开 */
  try { db.close(); } catch (e) {}
  fs.copyFileSync(src, DB_FILE);
  /* 删除可能残留的 -wal/-shm，避免脏状态 */
  ['-wal', '-shm'].forEach(sfx => {
    try { fs.unlinkSync(DB_FILE + sfx); } catch (e) {}
  });
  /* 关键：恢复后必须重开连接，否则进程内旧句柄失效，后续所有接口都会报错 */
  openDb();
  /* 老备份可能缺表，补一次初始化，保证恢复后立即可用 */
  try { ensureSchema(); } catch (e) {}
  return { ok: true, safety: safety, reopened: true };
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
  '.ttf': 'font/ttf', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.webp': 'image/webp', '.gif': 'image/gif',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.m4v': 'video/mp4'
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
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Max-Age': '600'
    });
    res.end();
    return;
  }

  /* ---- 访问密码保护已关闭：直接放行，不拦截 ---- */
  // (原逻辑：未登录一律跳登录页；现已移除，任何访问直接进入系统)

  if (url.startsWith('/api/')) {
    const route = u.pathname;
    /* PUT/PATCH 也需要请求体，否则 REST 更新会拿到空对象 */
    const body = (req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH') ? await readBody(req) : null;

    /* ============================================================
       接口守卫：所有 /api/admin/* 一律要求有效会话
       白名单仅 /api/admin/login 与 /api/admin/setup
       ============================================================ */
    /* 先软化解析会话：非 /api/admin/* 的写接口（如 content/set）不强制鉴权，
       但若带了有效 token 就挂到 req.admin，供操作日志记录管理员账号 */
    (function attachAdmin() {
      const t0 = getSessionToken(req, u);
      if (t0 && sessionValid(t0)) req.admin = { token: t0, account: 'admin' };
    })();
    if (route.startsWith('/api/admin/') && route !== '/api/admin/login' && route !== '/api/admin/setup') {
      const me = reqUser(req, u);
      if (!me || me.role !== 'admin') {
        return json(res, 401, { ok: false, error: 'unauthorized' });
      }
      /* 挂到 req.admin 供后续操作日志使用 */
      req.admin = { token: me.token, account: me.name || 'admin' };
    }

    /* ================= 成员注册 / 登录 / 会话 ================= */
    if (req.method === 'POST' && route === '/api/auth/register') {
      const name = String((body && body.name) || '').trim();
      const pw = String((body && body.password) || '');
      if (name.length < 1 || name.length > 20) return json(res, 400, { ok: false, error: '姓名需 1-20 个字符' });
      if (pw.length < 4) return json(res, 400, { ok: false, error: '密码至少 4 位' });
      if (name.toLowerCase() === 'admin') return json(res, 400, { ok: false, error: '该姓名为系统保留' });
      if (findUserByName(name)) return json(res, 400, { ok: false, error: '该姓名已被注册' });
      const usr = createUser(name, pw, 'member');
      const token = issueSession(usr.id, 'member');
      return json(res, 200, { ok: true, token, user: userSafe(usr) });
    }
    if (req.method === 'POST' && route === '/api/auth/login') {
      const ip = clientIp(req);
      if (isLoginLocked(ip)) return json(res, 429, { ok: false, error: 'locked', retry: lockRemain(ip) });
      const name = String((body && body.name) || '').trim();
      const pw = String((body && body.password) || '');
      /* 账户名 admin = 唯一 root：用站点主凭据校验（改密后也同步） */
      if (name === 'admin') {
        ensureAdmin();
        const ru = findUserByName('admin');
        if (ru && checkPw(pw)) {
          loginReset(ip);
          db.prepare('UPDATE users SET last_login=? WHERE id=?').run(nowTsSafe(), ru.id);
          return json(res, 200, { ok: true, token: issueSession(ru.id, 'admin'), user: userSafe(ru) });
        }
        loginFail(ip);
        return json(res, 401, { ok: false, error: '姓名或密码错误' });
      }
      const usr = findUserByName(name);
      if (!usr || !verifyPw(pw, usr.pw_hash)) { loginFail(ip); return json(res, 401, { ok: false, error: '姓名或密码错误' }); }
      loginReset(ip);
      try { if (needRehash(usr.pw_hash)) db.prepare('UPDATE users SET pw_hash=? WHERE id=?').run(hashPw(pw), usr.id); } catch (e) {}
      db.prepare('UPDATE users SET last_login=? WHERE id=?').run(nowTsSafe(), usr.id);
      return json(res, 200, { ok: true, token: issueSession(usr.id, usr.role), user: userSafe(usr) });
    }
    if (req.method === 'GET' && route === '/api/auth/me') {
      const me = reqUser(req, u);
      if (!me) return json(res, 200, { authed: false });
      const usr = findUserById(me.id);
      return json(res, 200, { authed: true, user: { id: me.id, name: me.name, role: me.role, created_at: usr ? usr.created_at : null } });
    }
    if (req.method === 'POST' && route === '/api/auth/logout') {
      const tk = getSessionToken(req, u); if (tk) revokeSession(tk);
      return json(res, 200, { ok: true });
    }

    /* ---- 管理端登录 ---- */
    if (req.method === 'POST' && route === '/api/admin/login') {
      const ip = clientIp(req);
      if (isLoginLocked(ip)) return json(res, 429, { ok: false, error: 'locked', retry: lockRemain(ip) });
      if (body && checkPw(body.password)) {
        loginReset(ip);
        /* 命中历史 sha256 / scrypt 哈希时，登录成功后透明升级为 bcrypt */
        try {
          const stored = getPwHash();
          if (needRehash(stored)) setPw(String(body.password));
        } catch (e) {}
        const token = issueSession('u_admin', 'admin');
        opLog(req, 'login', 'admin_meta', '管理员登录成功');
        return json(res, 200, { ok: true, token: token });
      }
      loginFail(ip);
      return json(res, 401, { ok: false, error: 'wrong password' });
    }

    /* ---- 一次性初始化（密码为空时设置，必须 setup key） ---- */
    if (req.method === 'POST' && route === '/api/admin/setup') {
      const ip = clientIp(req);
      if (isPasswordSet()) return json(res, 400, { ok: false, error: 'already initialized' });
      if (isLoginLocked(ip)) return json(res, 429, { ok: false, error: 'locked', retry: lockRemain(ip) });
      if (!body || !body.setupKey || String(body.setupKey) !== SETUP_KEY) {
        loginFail(ip);
        return json(res, 401, { ok: false, error: 'invalid setup key' });
      }
      const np = String(body.nextPassword || '');
      if (np.length < 4) return json(res, 400, { ok: false, error: 'at least 4 chars' });
      setPw(np);
      opLog(req, 'setup', 'admin_meta', '初始化管理员密码');
      const token = issueSession('u_admin', 'admin');
      return json(res, 200, { ok: true, token: token, initialized: true });
    }

    /* ---- 管理端登出 ---- */
    if (req.method === 'POST' && route === '/api/admin/logout') {
      const auth = (req.headers.authorization || '');
      const m = auth.match(/^Bearer\s+(.+)$/i);
      if (m) revokeSession(m[1].trim());
      return json(res, 200, { ok: true });
    }

    /* ---- 管理端会话状态 ---- */
    if (req.method === 'GET' && route === '/api/admin/session') {
      const tok = getSessionToken(req, u);
      const ok = !!(tok && sessionValid(tok));
      return json(res, 200, { authed: ok, passwordSet: isPasswordSet() });
    }

    /* ---- 健康检查 ---- */
    if (req.method === 'GET' && route === '/api/health') {
      return json(res, 200, {
        ok: true, engine: 'sqlite', file: 'data/fittwin.db',
        tables: { records: count('records'), feedbacks: count('feedbacks'), members: count('members'),
                  checkins: count('checkins'), devices: count('devices'), body: count('body'), compete: count('compete'),
                  sets: allSets().length, setsRaw: count('sets'), demoEnabled: demoEnabled() },
        uptime: Math.round(process.uptime())
      });
    }

    /* ---- 前台公开：站点信息（站点设置 + 公告），只读，无需鉴权 ---- */
    if (req.method === 'GET' && route === '/api/site') {
      var sn = settingGet('notice'), ss = settingGet('settings');
      return json(res, 200, { ok: true, notice: sn, settings: ss });
    }

    /* ---- 自动周报 ---- */
    if (req.method === 'GET' && route === '/api/weekly') return json(res, 200, weeklyStats());

    /* ---- CSV 导出 ---- */
    if (req.method === 'GET' && route === '/api/export') {
      const meEx = reqUser(req, u);
      if (!meEx || meEx.role !== 'admin') return json(res, 401, { ok: false, error: 'unauthorized' });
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
      return json(res, 200, adminTableList());
    }

    /* ---- 管理面板：概览统计 ---- */
    if (req.method === 'GET' && route === '/api/admin/stats') {
      return json(res, 200, adminStats());
    }

    /* ---- 管理员：成员看板（列表 + 每人训练量，唯一 root 可见全部） ---- */
    if (req.method === 'GET' && route === '/api/admin/members/list') {
      const users = db.prepare("SELECT id, name, role, created_at, last_login FROM users ORDER BY (role = 'admin') DESC, created_at ASC").all();
      const members = users.map(us => Object.assign({ id: us.id, name: us.name, role: us.role, created_at: us.created_at, last_login: us.last_login }, memberStats(us.id)));
      return json(res, 200, { ok: true, members });
    }
    if (req.method === 'GET' && route.indexOf('/api/admin/members/') === 0) {
      const uid = decodeURIComponent(route.slice('/api/admin/members/'.length));
      const us = findUserById(uid);
      if (!us) return json(res, 404, { ok: false, error: 'not found' });
      return json(res, 200, {
        ok: true, user: userSafe(us),
        sets: allSets(uid), records: allRecords(uid), body: allBody(uid), stats: memberStats(uid)
      });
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
      opLog(req, 'content_set', k, '');
      return json(res, 200, { ok: true, key: k, ts: nowTs() });
    }
    if (req.method === 'POST' && route === '/api/content/reset') {
      const k = String((body && body.key) || '');
      if (!CONTENT_KEYS[k]) return json(res, 400, { error: 'unknown content key' });
      contentDel(k);
      opLog(req, 'content_reset', k, '');
      return json(res, 200, { ok: true, key: k, reset: true });
    }

    /* ---- 系统设置（公告 / 站点设置） ---- */
    if (req.method === 'GET' && route === '/api/admin/settings') {
      const k = u.searchParams.get('key') || '';
      return json(res, 200, settingGet(k));
    }
    if (req.method === 'POST' && route === '/api/admin/settings') {
      const k = String((body && body.key) || '');
      if (!k) return json(res, 400, { error: 'key required' });
      settingSet(k, body.data);
      opLog(req, 'settings_set', k, '');
      return json(res, 200, { ok: true, key: k, ts: nowTs() });
    }

    /* ---- 备份 / 恢复 ---- */
    if (req.method === 'GET' && route === '/api/admin/backup') {
      return json(res, 200, { ok: true, list: listBackups() });
    }
    if (req.method === 'POST' && route === '/api/admin/backup') {
      const r = backupDb();
      opLog(req, 'backup', 'db', r.name);
      return json(res, 200, { ok: true, backup: r.name, size: r.size, list: listBackups() });
    }
    if (req.method === 'POST' && route === '/api/admin/restore') {
      const name = String((body && body.name) || '');
      if (!name) return json(res, 400, { error: 'name required' });
      opLog(req, 'restore', 'db', name);
      let result;
      try { result = restoreDb(name); }
      catch (e) { return json(res, 400, { ok: false, error: String(e.message || e) }); }
      /* restoreDb 内部已重开连接并补建表，进程无需重启 */
      opLog(req, 'restore_done', 'db', name + ' (安全备份 ' + path.basename(result.safety) + ')');
      return json(res, 200, { ok: true, restored: name, note: 'restore applied, connection reopened', safety: result.safety });
    }

    /* ---- 操作日志 ---- */
    if (req.method === 'GET' && route === '/api/admin/logs') {
      const limit = Math.min(500, Math.max(1, +(u.searchParams.get('limit') || 100)));
      const rows = db.prepare('SELECT id, account, action, target, detail, ip, created_at FROM operation_logs ORDER BY id DESC LIMIT ?').all(limit);
      return json(res, 200, { logs: rows });
    }

    /* ---- 演示数据开关 / 清理 ---- */
    if (req.method === 'GET' && route === '/api/admin/demo') {
      return json(res, 200, { enabled: demoEnabled(), hasDemo: hasDemoData(), count: count('sets'), rawCount: hasDemoData() ? count('sets') : count('sets') });
    }
    if (req.method === 'POST' && route === '/api/admin/demo') {
      if (body && body.action === 'hide') { setDemoHidden(true); opLog(req, 'demo_hide', 'sets', ''); }
      else if (body && body.action === 'show') { setDemoHidden(false); opLog(req, 'demo_show', 'sets', ''); }
      else if (body && body.action === 'clear') {
        const n = clearDemoData();
        setDemoHidden(true);
        opLog(req, 'demo_clear', 'sets', String(n));
        return json(res, 200, { ok: true, cleared: n, enabled: false });
      }
      return json(res, 200, { ok: true, enabled: demoEnabled(), hasDemo: hasDemoData() });
    }

    if (req.method === 'GET' && route === '/api/admin/rows') {
      const table = u.searchParams.get('table') || '';
      if (ADMIN_TABLES.indexOf(table) < 0) return json(res, 400, { error: 'unknown table' });
      return json(res, 200, { table, rows: adminRows(table) });
    }
    if (req.method === 'POST' && route === '/api/admin/save') {
      if (ADMIN_TABLES.indexOf(body.table) < 0) return json(res, 400, { error: 'unknown table' });
      const id = adminSave(body.table, body.id, body.data);
      if (body.table === 'sets') touchRecords();
      opLog(req, 'save', body.table, id);
      return json(res, 200, { ok: true, id });
    }
    if (req.method === 'POST' && route === '/api/admin/delete') {
      if (ADMIN_TABLES.indexOf(body.table) < 0) return json(res, 400, { error: 'unknown table' });
      adminDelete(body.table, String(body.id));
      if (body.table === 'sets') touchRecords();
      opLog(req, 'delete', body.table, body.id);
      return json(res, 200, { ok: true });
    }
    if (req.method === 'POST' && route === '/api/admin/password') {
      if (!body || body.nextPassword == null) return json(res, 400, { error: 'nextPassword required' });
      const np0 = String(body.nextPassword);
      if (np0.length < 4) return json(res, 400, { error: 'at least 4 chars' });

      /* 情形 A：密码尚未初始化 —— 只允许携带正确 setup key 做一次性初始化，禁止匿名设密码 */
      if (!isPasswordSet()) {
        if (!body.setupKey || String(body.setupKey) !== SETUP_KEY) {
          const ipA = clientIp(req);
          loginFail(ipA);
          return json(res, 403, { ok: false, error: 'not initialized, setup key required' });
        }
        setPw(np0);
        opLog(req, 'setup_via_password', 'admin_meta', '通过 setup key 一次性初始化密码');
        return json(res, 200, { ok: true, initialized: true, token: issueSession('u_admin', 'admin') });
      }

      /* 情形 B：密码已存在 —— 必须当前会话有效（守卫已拦截，这里再做显式校验，防白名单误配） */
      const tokB = getSessionToken(req, u);
      if (!tokB || !sessionValid(tokB)) {
        return json(res, 401, { ok: false, error: 'unauthorized: login required' });
      }

      /* 双重凭据：当前会话 + 旧密码，二者缺一不可 */
      if (!checkPw(String(body.oldPassword || ''))) return json(res, 401, { error: 'oldPassword wrong' });
      setPw(np0);
      opLog(req, 'change_password', 'admin_meta', '修改管理员密码');
      /* 密码变更后作废所有旧会话，要求重新登录 */
      db.prepare('DELETE FROM sessions').run();
      const token = issueSession('u_admin', 'admin');
      return json(res, 200, { ok: true, token: token });
    }

    /* ---- 全量写入（迁移 / 批量同步；SQLite 为唯一事实源） ---- */
    if (req.method === 'POST' && route === '/api/state') {
      const me = reqUser(req, u);
      if (!me) return json(res, 401, { ok: false, error: 'login required' });
      const sc = me.role === 'admin' ? '' : me.id;   /* 写入归属：成员=自己；管理员='' 保留 legacy */
      const b = body || {};
      const TABLES8 = ['records', 'feedbacks', 'members', 'checkins', 'devices', 'body', 'compete', 'sets'];
      const out = {};
      let mode = b.mode === 'replace' ? 'replace' : 'merge';
      db.exec('BEGIN');
      try {
        TABLES8.forEach(t => {
          const arr = b[t];
          if (!Array.isArray(arr)) { out[t] = 0; return; }
          if (mode === 'replace') {
            if (t === 'sets' || t === 'records' || t === 'body') db.prepare('DELETE FROM ' + t + ' WHERE uid = ?').run(sc);
            else db.prepare('DELETE FROM ' + t).run();
          }
          arr.forEach(d => {
            if (!d || typeof d !== 'object') return;
            let id;
            if (t === 'body') id = String(d.date || '');
            else id = String(d.id || (t + nowTs() + Math.floor(Math.random() * 1e4)));
            if (!id) return;
            adminSave(t, id, d, sc);
          });
          out[t] = arr.length;
        });
        db.exec('COMMIT');
      } catch (e) { db.exec('ROLLBACK'); return json(res, 500, { ok: false, error: String(e.message || e) }); }
      touchRecords();
      return json(res, 200, { ok: true, mode, written: out, counts: { sets: count('sets'), records: count('records'), body: count('body') } });
    }

    /* ---- 全量状态（前端每 30s 拉取） ---- */
    if (req.method === 'GET' && route === '/api/state') {
      const me = reqUser(req, u);
      if (!me) return json(res, 401, { ok: false, error: 'login required' });
      const sc = me.role === 'admin' ? null : me.id;   /* null = 管理员看全量 */
      return json(res, 200, {
        ts: nowTs(), datasource: 'server', engine: 'sqlite',
        records: allRecords(sc), feedbacks: allFeedbacks(),
        members: allMembers(), checkins: allCheckins(),
        devices: allDevices(), body: allBody(sc), compete: allCompete(),
        sets: allSets(sc),
        user: { id: me.id, name: me.name, role: me.role },
        /* 唯一事实源标记 + demo 开关状态 + 统一统计口径快照 */
        demo: demoState(),
        stats: unifiedStats(),
        visits: zoneVisits()
      });
    }

    if (req.method === 'GET' && route === '/api/visits') return json(res, 200, zoneVisits());
    if (req.method === 'GET' && route === '/api/churn') return json(res, 200, { threshold: 14, list: churnRows() });

    /* ================= 演示数据开关（前台可用的公开接口） =================
       GET  /api/demo            查看演示数据状态
       POST /api/demo {action}   hide=不展示 / show=允许展示 / clear=删除演示数据
       说明：演示数据只影响展示，不影响真实记录；真实数据存在时演示数据自动不渲染。
       ========================================================= */
    if (route === '/api/demo') {
      if (req.method === 'GET') {
        return json(res, 200, Object.assign({ ok: true }, demoState()));
      }
      if (req.method === 'POST') {
        const act = String((body && (body.action || body.mode)) || '').trim();
        if (act === 'hide') setDemoHidden(true);
        else if (act === 'show') setDemoHidden(false);
        else if (act === 'clear') {
          const n = clearDemoData();
          setDemoHidden(true);
          touchRecords();
          return json(res, 200, Object.assign({ ok: true, cleared: n }, demoState()));
        }
        return json(res, 200, Object.assign({ ok: true }, demoState()));
      }
    }

    /* ================= 业务表统一 REST 接口 =================
       GET    /api/<table>          列出全部（受 demo 规则约束的表除外，七表均返回全量）
       GET    /api/<table>/<id>     取单条（body 的 id 即 date）
       PUT    /api/<table>/<id>     局部更新（合并字段，主键不可改）
       DELETE /api/<table>/<id>     删除单条
       POST   /api/<table>          新建 / upsert（见下方各表实现，保持向后兼容）
       同时支持 ?id= / ?key= 传主键，兼容不带路径参数的客户端。
       ========================================================= */
    const REST_TABLES = ['records', 'body', 'members', 'checkins', 'devices', 'compete', 'feedbacks'];
    const mRest = String(route || '').match(/^\/api\/(records|body|members|checkins|devices|compete|feedbacks)(?:\/(.+))?$/);
    if (mRest && REST_TABLES.indexOf(mRest[1]) >= 0) {
      const t = mRest[1];
      let key = mRest[2] ? decodeURIComponent(mRest[2]) : '';
      const restAll = () => {
        if (t === 'records') return allRecords();
        if (t === 'body') return allBody();
        if (t === 'members') return allMembers();
        if (t === 'checkins') return allCheckins();
        if (t === 'devices') return allDevices();
        if (t === 'compete') return allCompete();
        return allFeedbacks();
      };
      const keyOf = r => String(t === 'body' ? (r.date || '') : (r.id || ''));

      if (req.method === 'GET') {
        const items = restAll();
        if (!key) return json(res, 200, { ok: true, table: t, count: items.length, items: items });
        const hit = items.filter(r => keyOf(r) === key)[0];
        if (!hit) return json(res, 404, { ok: false, error: 'not found', table: t, id: key });
        return json(res, 200, { ok: true, table: t, id: key, item: hit });
      }

      if (req.method === 'PUT' || req.method === 'DELETE') {
        if (!key) key = String(u.searchParams.get('id') || u.searchParams.get('key') || '');
        if (!key) return json(res, 400, { ok: false, error: 'id required', table: t });
        const items = restAll();
        const cur = items.filter(r => keyOf(r) === key)[0];
        if (!cur) return json(res, 404, { ok: false, error: 'not found', table: t, id: key });

        if (req.method === 'PUT') {
          const patch = Object.assign({}, body || {});
          delete patch.id;                 /* 主键不允许通过 PUT 改写 */
          if (t === 'body') delete patch.date;
          const merged = Object.assign({}, cur, patch);
          if (t === 'body') merged.date = key;
          else merged.id = key;
          adminSave(t, key, merged);
          return json(res, 200, { ok: true, table: t, id: key, item: merged });
        }

        adminDelete(t, key);
        return json(res, 200, { ok: true, table: t, removed: key });
      }
    }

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
        const records = touchRecords();
        return json(res, 200, { ok: true, removed: b.remove, records: records });
      }
      if (Array.isArray(b.list)) {
        const ins = db.prepare('INSERT OR REPLACE INTO sets (id, date, ex, json, ts) VALUES (?,?,?,?,?)');
        db.exec('BEGIN');
        try {
          db.prepare('DELETE FROM sets').run();
          b.list.forEach(s => ins.run(String(s.id), String(s.date || ''), String(s.ex || ''), JSON.stringify(s), nowTs()));
          db.exec('COMMIT');
        } catch (e) { db.exec('ROLLBACK'); throw e; }
        const records = touchRecords();
        return json(res, 200, { ok: true, n: b.list.length, records: records });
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
      touchRecords();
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

    /* ---- 身体指标：按日期 upsert / 删除 ---- */
    if (req.method === 'POST' && route === '/api/body') {
      const b = body || {};
      /* 主键统一为 YYYY-MM-DD（前端可能传 ISO 时间），全部收敛到 adminSave，保证一天一条 */
      const day = String(b.date || b.remove || '').slice(0, 10);
      if (b.remove) {
        adminDelete('body', day || String(b.remove));
        return json(res, 200, { ok: true, removed: day });
      }
      if (!day) return json(res, 400, { error: 'date required' });
      const cur = db.prepare('SELECT json FROM body WHERE date = ?').get(day);
      const merged = cur ? Object.assign(JSON.parse(cur.json), b) : b;
      merged.date = day;
      adminSave('body', day, merged);
      return json(res, 200, { ok: true, date: day });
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
  console.log('[FIT-TWIN] server v3 (SQLite + auth) listening on 0.0.0.0:' + PORT);
  /* 训练记录视图：启动时按 sets 聚合重建一次（EX_ZH 已就绪） */
  startRecordsSync();
  console.log('[FIT-TWIN] db file: ' + DB_FILE);
  console.log('[FIT-TWIN] tables: records=' + count('records') + ' members=' + count('members') + ' checkins=' + count('checkins') + ' devices=' + count('devices') + ' body=' + count('body') + ' compete=' + count('compete') + ' sets=' + allSets().length + ' (raw ' + count('sets') + ')');
  /* 触发一次密码哈希迁移（config.json → SQLite） */
  if (!isPasswordSet()) {
    console.log('[FIT-TWIN] 管理员密码未初始化。请在首次部署时用以下 setup key 初始化：');
    console.log('[FIT-TWIN] setup key = ' + SETUP_KEY);
    console.log('[FIT-TWIN] POST /api/admin/setup  { setupKey, nextPassword }');
  } else {
    console.log('[FIT-TWIN] 管理员密码已初始化（哈希存储）。');
  }
  /* 每 10 分钟清理过期会话 */
  setInterval(gcSessions, 10 * 60 * 1000);
});
