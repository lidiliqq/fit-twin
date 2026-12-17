/* ============================================================
   FIT-TWIN 个人版 · 数据层 personal.js
   解决的核心问题：把「商业健身房」的数据模型换成「我自己练什么」。
   - sets     按动作的训练组（重量 × 次数），是一切进度的基础
   - routines 我的训练模板（A 下肢 / B 上肢推 / C 上肢拉）
   - session  今日训练（打勾进度，当天有效）
   - PR / e1RM / 周容量 派生指标
   服务端可用时以服务端为准（手机与电脑同步），不可用时回退 localStorage。
   ============================================================ */
(function () {
  'use strict';
  if (window.FT_P) return;   /* 切页会重复加载，保证幂等 */

  var K_SETS = 'fittwin_sets';
  var K_ROUT = 'fittwin_routines';
  var K_SESS = 'fittwin_session';
  var K_MIG = 'fittwin_migrated_v2';     /* 本地数据已迁移到服务端的标记 */

  /* ---------- 内存态：服务端为准，localStorage 仅作离线缓存 ---------- */
  var MEM = { sets: null, routines: null, session: null, ready: false, offline: false };
  var DIRTY = [];   /* 离线期间未同步成功的写操作（下次联网重放） */

  /* ---------- 动作目录（精简版，供首页/记录/进度使用） ---------- */
  var CAT = [
    { id: 'squat',      name: '杠铃深蹲',     en: 'Back Squat',        part: '下肢', mode: '蹲',   equip: '杠铃',   w: true },
    { id: 'hinge',      name: '罗马尼亚硬拉', en: 'RDL',               part: '下肢', mode: '铰链', equip: '杠铃',   w: true },
    { id: 'lunge',      name: '保加利亚分腿蹲', en: 'Split Squat',     part: '下肢', mode: '蹲',   equip: '哑铃',   w: true },
    { id: 'bench',      name: '杠铃卧推',     en: 'Bench Press',       part: '上肢推', mode: '推', equip: '杠铃',   w: true },
    { id: 'ohp',        name: '站姿杠铃肩推', en: 'Overhead Press',    part: '上肢推', mode: '推', equip: '杠铃',   w: true },
    { id: 'pushdown',   name: '绳索三头下压', en: 'Triceps Pushdown',  part: '上肢推', mode: '推', equip: '绳索',   w: true },
    { id: 'pullup',     name: '引体向上',     en: 'Pull-up',           part: '上肢拉', mode: '拉', equip: '单杠',   w: true, bw: true },
    { id: 'row',        name: '杠铃俯身划船', en: 'Barbell Row',       part: '上肢拉', mode: '拉', equip: '杠铃',   w: true },
    { id: 'curl',       name: '哑铃交替弯举', en: 'Dumbbell Curl',     part: '上肢拉', mode: '拉', equip: '哑铃',   w: true },
    { id: 'carry',      name: '农夫行走',     en: 'Farmer Carry',      part: '核心',   mode: '负重走', equip: '哑铃', w: true },
    { id: 'hangraise',  name: '悬垂举腿',     en: 'Hanging Leg Raise', part: '核心',   mode: '屈髋', equip: '单杠',   w: false },
    { id: 'antirotate', name: '帕洛夫抗旋推', en: 'Pallof Press',      part: '核心',   mode: '抗旋', equip: '绳索',   w: true }
  ];
  var BY_ID = {};
  CAT.forEach(function (a) { BY_ID[a.id] = a; });

  function ex(id) { return BY_ID[id] || { id: id, name: id, part: '其他', equip: '', w: true }; }
  function exName(id) { return ex(id).name; }

  /* ---------- 工具 ---------- */
  function read(k, dft) {
    try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? dft : v; }
    catch (e) { return dft; }
  }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function daysAgo(n) { var d = new Date(); d.setDate(d.getDate() - n); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function notify() { try { window.dispatchEvent(new CustomEvent('fittwin:change')); } catch (e) {} }

  /* 给请求 URL 附加登录 token（CloudStudio 网关会覆盖 Authorization 头，必须走 query） */
  function withTok(url) {
    var tk = ''; try { tk = localStorage.getItem('fittwin_user_token') || ''; } catch (e) {}
    if (!tk) return url;
    return url + (url.indexOf('?') >= 0 ? '&' : '?') + 'token=' + encodeURIComponent(tk);
  }
  function post(url, data) {
    if (!window.fetch) return Promise.resolve(null);
    return fetch(withTok(url), {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
    }).then(function (r) { return r.json(); }).catch(function () { return null; });
  }
  function getJson(url) {
    if (!window.fetch) return Promise.resolve(null);
    return fetch(withTok(url), { cache: 'no-store', credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }

  /* ---------- 训练组读写（SQLite 为唯一事实源，localStorage 仅离线缓存） ---------- */
  function all() {
    if (MEM.sets) return MEM.sets;
    /* 服务端快照可用时直接用它，避免读到滞后的本地缓存 */
    try {
      var snap = (window.FitTwin && FitTwin.snapshot) ? FitTwin.snapshot() : null;
      if (snap && Array.isArray(snap.sets)) { MEM.sets = snap.sets; return MEM.sets; }
    } catch (e) {}
    var l = read(K_SETS, []);
    return Array.isArray(l) ? l : [];
  }
  function save(list) { MEM.sets = list; write(K_SETS, list); notify(); }

  /* 一次 = { id, date, ex, sets:[{w,r}], rpe, note } */
  function upsert(entry) {
    entry.id = entry.id || ('s' + Date.now() + Math.floor(Math.random() * 1000));
    entry.date = entry.date || today();
    entry.sets = (entry.sets || []).filter(function (s) { return s && (+s.w > 0 || +s.r > 0); });
    var l = all().slice();
    var i = -1;
    for (var k = 0; k < l.length; k++) if (l[k].id === entry.id) { i = k; break; }
    if (i >= 0) l[i] = entry; else l.push(entry);
    save(l);
    /* 走 /api/state merge：原样保留组级明细 detail 与本次汇总 sess（/api/sets 会把组数据裁剪成 w/r） */
    post('/api/state', { sets: [entry], mode: 'merge' }).then(function (j) {
      if (!j) DIRTY.push({ url: '/api/state', data: { sets: [entry], mode: 'merge' } });   /* 离线：排队重放 */
    });
    return entry;
  }
  function remove(id) {
    save(all().filter(function (x) { return x.id !== id; }));
    post('/api/sets', { remove: id }).then(function (j) {
      if (!j) DIRTY.push({ url: '/api/sets', data: { remove: id } });
    });
  }

  /* ---------- 演示数据（虚拟数据，方便预览与演示） ---------- */
  /* 每个动作的"起始重量"基准（真实新手合理值），周次递增模拟渐进负荷 */
  var SEED_BASE = {
    squat: 60, hinge: 50, lunge: 24, bench: 40, ohp: 25,
    pushdown: 15, pullup: 0, row: 35, curl: 10, carry: 20,
    hangraise: 0, antirotate: 10
  };
  /* 生成约 4 周演示训练记录（A/B/C 模板轮转，隔天练，重量随周次 +2.5~5kg） */
  function seedDemo() {
    /* 先清掉旧演示数据，避免重复叠加 */
    var kept = all().filter(function (x) { return String(x.id).indexOf('seed-') !== 0; });
    var out = kept.slice();
    var rs = routines();
    var seq = ['squat', 'hinge', 'lunge', 'hangraise',           /* A 下肢 */
               'bench', 'ohp', 'pushdown', 'antirotate',          /* B 上肢推 */
               'pullup', 'row', 'curl', 'carry'];                 /* C 上肢拉 */
    /* 12 次训练，覆盖约 4 周（今天往前推），隔天练；最后一次是今天，让"本周/今日"KPI 也有数据 */
    var sessions = [
      { daysAgo: 26, part: 'A' }, { daysAgo: 24, part: 'B' }, { daysAgo: 22, part: 'C' },
      { daysAgo: 19, part: 'A' }, { daysAgo: 17, part: 'B' }, { daysAgo: 15, part: 'C' },
      { daysAgo: 12, part: 'A' }, { daysAgo: 10, part: 'B' }, { daysAgo: 8, part: 'C' },
      { daysAgo: 5, part: 'A' }, { daysAgo: 3, part: 'B' }, { daysAgo: 0, part: 'C' }
    ];
    sessions.forEach(function (sess, si) {
      var week = Math.floor(si / 3);            /* 第几周（0~3） */
      var date = daysAgo(sess.daysAgo);
      /* 该次训练对应模板的动作（A/B/C） */
      var block = sess.part === 'A' ? seq.slice(0, 4) : sess.part === 'B' ? seq.slice(4, 8) : seq.slice(8, 12);
      block.forEach(function (exId) {
        var base = SEED_BASE[exId] || 0;
        var load = base + week * (exId === 'squat' || exId === 'bench' || exId === 'hinge' ? 5 : 2.5);  /* 主项 +5kg/周 */
        var sets = exId === 'squat' || exId === 'bench' ? 5 : 4;
        var reps = exId === 'squat' || exId === 'bench' ? 5 : exId === 'carry' ? 30 : 8;
        var setsArr = [];
        for (var k = 0; k < sets; k++) {
          /* 每组重量做小幅波动，模拟真实训练 */
          var w = load > 0 ? Math.max(0, Math.round((load + (k === sets - 1 ? 2.5 : 0)) * 10) / 10) : 0;
          setsArr.push({ w: w, r: reps });
        }
        out.push({
          id: 'seed-' + date + '-' + exId,
          date: date, ex: exId, sets: setsArr,
          rpe: 7 + (week >= 3 ? 1 : 0), note: '', routineId: sess.part
        });
      });
    });
    save(out);
    /* 同步到云端：整批 replace，确保服务端 sets = 本地（含新演示数据） */
    post('/api/state', { sets: out, mode: 'replace' });
    return out.length;
  }
  /* 清空演示数据 */
  function clearSeed() {
    /* 先收集需要删除的 seed id（在 save 之前，否则 all() 已不含 seed） */
    var seedIds = all().filter(function (x) { return String(x.id).indexOf('seed-') === 0; }).map(function (x) { return x.id; });
    var kept = all().filter(function (x) { return String(x.id).indexOf('seed-') !== 0; });
    save(kept);
    /* 逐个删除服务端 seed 记录，再 replace 确保服务端与本地一致 */
    seedIds.forEach(function (id) { post('/api/sets', { remove: id }); });
    post('/api/state', { sets: kept, mode: 'replace' });
    return kept.length;
  }
  /* 是否存在演示数据 */
  function hasSeed() {
    return all().some(function (x) { return String(x.id).indexOf('seed-') === 0; });
  }

  /* ---------- 派生指标 ---------- */
  function e1rm(w, r) {
    w = +w || 0; r = +r || 0;
    if (w <= 0 || r <= 0) return 0;
    if (r === 1) return w;
    return w * (1 + r / 30);   /* Epley */
  }
  function volOf(entry) {
    return (entry.sets || []).reduce(function (s, x) { return s + (+x.w || 0) * (+x.r || 0); }, 0);
  }
  function topW(entry) {
    return (entry.sets || []).reduce(function (m, x) { return Math.max(m, +x.w || 0); }, 0);
  }
  function bestE1(entry) {
    return (entry.sets || []).reduce(function (m, x) { return Math.max(m, e1rm(x.w, x.r)); }, 0);
  }
  function repsOf(entry) {
    return (entry.sets || []).reduce(function (s, x) { return s + (+x.r || 0); }, 0);
  }

  /* 某动作历史（按日期升序） */
  function historyOf(id) {
    return all().filter(function (x) { return x.ex === id && (x.sets || []).length; })
      .sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  }
  function lastOf(id) {
    var h = historyOf(id);
    return h.length ? h[h.length - 1] : null;
  }
  /* 个人纪录：力量 PR（单组最大重量）与容量 PR（单次训练容量）分别记录达成日，口径不混用 */
  function prOf(id) {
    var h = historyOf(id);
    if (!h.length) {
      return {
        e1rm: 0, e1rmDate: null, w: 0, wDate: null, wReps: 0,
        vol: 0, volDate: null, volSets: 0, volReps: 0,
        date: null, reps: 0, sets: 0, top: null
      };
    }
    var best = {
      e1rm: 0, e1rmDate: null, w: 0, wDate: null, wReps: 0,
      vol: 0, volDate: null, volSets: 0, volReps: 0
    };
    h.forEach(function (e) {
      var e1 = bestE1(e), mw = topW(e), vol = volOf(e);
      if (e1 > best.e1rm) { best.e1rm = e1; best.e1rmDate = e.date; }
      if (mw > best.w) {
        best.w = mw; best.wDate = e.date;
        /* 达成该重量的那一组做了几次，供榜上展示 100kg × 3 */
        best.wReps = (e.sets || []).reduce(function (m, s) {
          return (+s.w || 0) === mw ? Math.max(m, +s.r || 0) : m;
        }, 0);
      }
      if (vol > best.vol) {
        best.vol = vol; best.volDate = e.date;
        best.volSets = (e.sets || []).length;
        best.volReps = repsOf(e);
      }
    });
    /* 找到该 e1RM 对应的单组 */
    var top = null;
    h.forEach(function (e) {
      (e.sets || []).forEach(function (s) {
        var v = e1rm(s.w, s.r);
        if (!top || v > top.v) top = { v: v, w: s.w, r: s.r, date: e.date };
      });
    });
    var last = h[h.length - 1];
    return {
      e1rm: Math.round(best.e1rm * 10) / 10, e1rmDate: best.e1rmDate,
      w: best.w, wDate: best.wDate, wReps: best.wReps,
      vol: Math.round(best.vol), volDate: best.volDate,
      volSets: best.volSets, volReps: best.volReps,
      date: best.e1rmDate,                 /* 兼容旧字段：date 仍为 e1RM 达成日 */
      reps: best.wReps, sets: (last.sets || []).length,
      top: top ? { v: Math.round(top.v * 10) / 10, w: top.w, r: top.r, date: top.date } : null
    };
  }
  /* 全动作 PR 汇总（含力量与容量两条口径的数值与达成日期） */
  function allPR() {
    var out = [];
    CAT.forEach(function (a) {
      var p = prOf(a.id);
      if (!(p.w > 0) && !(p.vol > 0)) return;
      out.push({
        id: a.id, name: a.name, part: a.part,
        e1rm: p.e1rm, e1rmDate: p.e1rmDate,
        w: p.w, wDate: p.wDate, wReps: p.wReps,
        vol: p.vol, volDate: p.volDate, volSets: p.volSets, volReps: p.volReps,
        date: p.date, top: p.top
      });
    });
    return out.sort(function (a, b) { return b.e1rm - a.e1rm; });
  }
  /* 力量 PR 榜：单组最大重量降序，同重量取更早达成（先到先占） */
  function strengthPR() {
    return allPR().filter(function (x) { return x.w > 0; })
      .sort(function (a, b) { return b.w - a.w || String(a.wDate).localeCompare(String(b.wDate)); });
  }
  /* 容量 PR 榜：单次训练单动作容量降序 */
  function volumePR() {
    return allPR().filter(function (x) { return x.vol > 0; })
      .sort(function (a, b) { return b.vol - a.vol || String(a.volDate).localeCompare(String(b.volDate)); });
  }

  /* 周容量：近 N 周（周一起） */
  function weeklyVolume(weeks) {
    weeks = weeks || 12;
    var out = [], base = new Date(), dow = (base.getDay() + 6) % 7;
    base.setDate(base.getDate() - dow);   /* 本周一 */
    for (var i = weeks - 1; i >= 0; i--) {
      var s = new Date(base); s.setDate(s.getDate() - i * 7);
      var e = new Date(s); e.setDate(e.getDate() + 7);
      var ss = s.getFullYear() + '-' + pad(s.getMonth() + 1) + '-' + pad(s.getDate());
      var ee = e.getFullYear() + '-' + pad(e.getMonth() + 1) + '-' + pad(e.getDate());
      var hit = all().filter(function (x) { return x.date >= ss && x.date < ee; });
      out.push({
        label: pad(s.getMonth() + 1) + '/' + pad(s.getDate()),
        vol: Math.round(hit.reduce(function (a, b) { return a + volOf(b); }, 0)),
        n: hit.length,
        sessions: uniqDates(hit).length
      });
    }
    return out;
  }
  function uniqDates(list) {
    var o = {}; list.forEach(function (x) { o[x.date] = 1; }); return Object.keys(o);
  }

  /* 部位容量分布（近 N 天） */
  function byPart(days) {
    days = days || 30;
    var from = daysAgo(days);
    var o = {};
    all().forEach(function (e) {
      if (e.date < from) return;
      var p = ex(e.ex).part;
      o[p] = (o[p] || 0) + volOf(e);
    });
    return Object.keys(o).map(function (k) { return { part: k, vol: Math.round(o[k]) }; })
      .sort(function (a, b) { return b.vol - a.vol; });
  }

  /* ---------- 训练模板 ---------- */
  /* 默认模板：推 / 拉 / 腿均衡分化，每次 4 个动作、11–12 组（科学适中剂量）。
     主项 3–4 组、辅助 2–3 组；老模板若已存本机/服务端，仍以用户保存的版本为准。 */
  function defaultRoutines() {
    return [
      { id: 'A', name: 'A · 下肢力量', tag: '蹲为主', items: [
        { ex: 'squat', sets: 4, reps: 6 }, { ex: 'hinge', sets: 3, reps: 10 },
        { ex: 'lunge', sets: 2, reps: 10 }, { ex: 'hangraise', sets: 2, reps: 12 }] },
      { id: 'B', name: 'B · 上肢推', tag: '卧推为主', items: [
        { ex: 'bench', sets: 4, reps: 6 }, { ex: 'ohp', sets: 3, reps: 8 },
        { ex: 'pushdown', sets: 2, reps: 12 }, { ex: 'antirotate', sets: 2, reps: 12 }] },
      { id: 'C', name: 'C · 上肢拉', tag: '引体为主', items: [
        { ex: 'pullup', sets: 3, reps: 8 }, { ex: 'row', sets: 3, reps: 10 },
        { ex: 'curl', sets: 2, reps: 12 }, { ex: 'carry', sets: 2, reps: 40 }] }
    ];
  }
  function routines() {
    if (MEM.routines && MEM.routines.length) return MEM.routines;
    var l = read(K_ROUT, null);
    if (!l || !l.length) { l = defaultRoutines(); write(K_ROUT, l); }
    MEM.routines = l;
    return l;
  }
  function saveRoutines(l) {
    MEM.routines = l; write(K_ROUT, l); notify();
    post('/api/content/set', { key: 'routines', data: l }).then(function (j) {
      if (!j) DIRTY.push({ url: '/api/content/set', data: { key: 'routines', data: l } });
    });
    return l;
  }
  function routineOf(id) {
    var l = routines();
    for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i];
    return l[0];
  }

  /* ---------- 今日训练（服务端为准，本机仅缓存当天） ---------- */
  function session() {
    var s = MEM.session || read(K_SESS, null);
    if (!s || s.date !== today()) return null;
    return normSession(s);
  }

  /* ---------- 逐组记录（三.1）：每组一行 log，done 由 log 派生，兼容旧会话 ---------- */
  var REST_DEFAULT = 120;   /* 组间倒计时默认 120 秒，可改（90—180 为常用区间） */
  function ensureLog(it) {
    if (!Array.isArray(it.log)) {
      it.log = [];
      var n = Math.max(+it.sets || 0, (it.done || []).length);
      for (var k = 0; k < n; k++) {
        var d = (it.done || [])[k];
        it.log.push({
          w: d ? (+d.w || 0) : (+it.w || 0),
          r: d ? (+d.r || 0) : (+it.reps || 0),
          rpe: 0, note: '', st: d ? 'done' : 'todo'
        });
      }
    }
    if (!Array.isArray(it.mod)) it.mod = [];
    syncDone(it);
    return it.log;
  }
  function syncDone(it) {
    it.done = it.log.filter(function (x) { return x.st === 'done'; })
      .map(function (x) { return { w: +x.w || 0, r: +x.r || 0 }; });
    it.sets = it.log.length;
  }
  function normSession(s) {
    if (!s || !Array.isArray(s.items)) return s;
    s.items.forEach(ensureLog);
    if (!s.restSec) s.restSec = REST_DEFAULT;
    if (!Array.isArray(s.mods)) s.mods = [];
    return s;
  }
  function saveSession(s) {
    MEM.session = s; write(K_SESS, s); notify();
    post('/api/content/set', { key: 'session', data: s }).then(function (j) {
      if (!j) DIRTY.push({ url: '/api/content/set', data: { key: 'session', data: s } });
    });
    return s;
  }

  /* 依据上次练的模板轮转到下一个（A→B→C→A），没有历史则从 A 开始 */
  function nextRoutineId() {
    var rs = routines();
    var last = all().slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; })[0];
    if (!last) return rs[0].id;
    var lastId = last.routineId;
    if (!lastId) {
      /* 用最后一个动作推断属于哪个模板 */
      for (var i = 0; i < rs.length; i++) {
        if (rs[i].items.some(function (it) { return it.ex === last.ex; })) { lastId = rs[i].id; break; }
      }
    }
    if (!lastId) return rs[0].id;
    var idx = 0;
    for (var j = 0; j < rs.length; j++) if (rs[j].id === lastId) idx = j;
    return rs[(idx + 1) % rs.length].id;
  }

  function startSession(routineId) {
    var r = routineOf(routineId || nextRoutineId());
    var items = r.items.map(function (it) {
      var l = lastOf(it.ex), p = prOf(it.ex);
      /* 目标重量：沿用上次同动作最好的一组，没有则留空 */
      var w = l ? topW(l) : 0;
      return {
        ex: it.ex, sets: it.sets, reps: it.reps, w: w,
        done: [], note: '', pr: p.w || 0
      };
    });
    var s = { date: today(), routineId: r.id, name: r.name, items: items, ts: Date.now(), finished: false };
    return saveSession(s);
  }
  function addToSession(id) {
    var s = session();
    if (!s) s = startSession(nextRoutineId());
    if (s.items.some(function (x) { return x.ex === id; })) return s;
    var l = lastOf(id), p = prOf(id);
    s.items.push({ ex: id, sets: 3, reps: 10, w: l ? topW(l) : 0, done: [], note: '', pr: p.w || 0 });
    return saveSession(s);
  }
  function removeFromSession(id) {
    var s = session(); if (!s) return null;
    s.items = s.items.filter(function (x) { return x.ex !== id; });
    return saveSession(s);
  }

  /* 训练中替换动作：保留位置与已录入组数，记录替换原因 */
  function swapInSession(index, newId, reason) {
    var s = session(); if (!s) return s;
    var it = s.items[index]; if (!it || !newId || it.ex === newId) return s;
    var oldId = it.ex;
    var l = lastOf(newId), p = prOf(newId);
    it.ex = newId;
    it.w = l ? topW(l) : 0;
    it.pr = p.w || 0;
    s.mods = s.mods || [];
    s.mods.push({ t: 'swap', ex: oldId, to: newId, reason: reason || '', ts: Date.now() });
    return saveSession(s);
  }
  function toggleSet(index, setIdx) {
    var s = session(); if (!s) return null;
    var it = s.items[index]; if (!it) return s;
    ensureLog(it);
    var row = it.log[setIdx];
    if (row) row.st = (row.st === 'done' ? 'todo' : 'done');   /* 单组切换，逐组状态由 log 承载 */
    syncDone(it);
    return saveSession(s);
  }
  function sessionProgress(s) {
    if (!s) return { done: 0, total: 0, pct: 0, vol: 0 };
    var done = 0, total = 0, vol = 0;
    s.items.forEach(function (it) {
      total += it.sets;
      done += Math.min(it.done.length, it.sets);
      vol += it.done.reduce(function (a, x) { return a + (+x.w || 0) * (+x.r || 0); }, 0);
    });
    return { done: done, total: total, pct: total ? Math.round(done / total * 100) : 0, vol: Math.round(vol) };
  }

  /* ---------- 逐组录入 API（供 home.js 调用） ---------- */
  function setRow(index, k, patch) {
    var s = session(); if (!s) return null;
    var it = s.items[index]; if (!it) return s;
    ensureLog(it);
    var row = it.log[k]; if (!row) return s;
    if (patch.st !== undefined) row.st = patch.st;
    if (patch.w !== undefined) row.w = Math.max(0, +patch.w || 0);
    if (patch.r !== undefined) row.r = Math.max(0, +patch.r || 0);
    if (patch.rpe !== undefined) row.rpe = Math.max(0, Math.min(10, +patch.rpe || 0));
    if (patch.note !== undefined) row.note = String(patch.note || '').slice(0, 40);
    syncDone(it);
    return saveSession(s);
  }
  function addRow(index, reason) {
    var s = session(); if (!s) return null;
    var it = s.items[index]; if (!it) return s;
    ensureLog(it);
    var last = it.log[it.log.length - 1];
    it.log.push({
      w: last ? (+last.w || 0) : (+it.w || 0),
      r: last ? (+last.r || 0) : (+it.reps || 0),
      rpe: last ? (+last.rpe || 0) : 0, note: '', st: 'todo'
    });
    syncDone(it);
    s.mods.push({ t: 'add', ex: it.ex, k: it.log.length, reason: reason || '', ts: Date.now() });
    return saveSession(s);
  }
  function delRow(index, k, reason) {
    var s = session(); if (!s) return null;
    var it = s.items[index]; if (!it) return s;
    ensureLog(it);
    if (it.log.length <= 1) return s;
    it.log.splice(k, 1);
    syncDone(it);
    s.mods.push({ t: 'del', ex: it.ex, k: (k + 1), reason: reason || '', ts: Date.now() });
    return saveSession(s);
  }
  function setRestSec(sec) {
    var s = session(); if (!s) return null;
    s.restSec = Math.max(0, Math.min(600, Math.round(+sec || 0)));
    return saveSession(s);
  }
  function startRest() {
    var s = session(); if (!s) return null;
    if (!s.restSec) return s;
    s.restEnd = Date.now() + s.restSec * 1000;
    return saveSession(s);
  }
  function addRest(sec) {
    var s = session(); if (!s) return null;
    s.restEnd = Math.max(Date.now(), +s.restEnd || 0) + (+sec || 0) * 1000;
    return saveSession(s);
  }
  function clearRest() {
    var s = session(); if (!s) return null;
    s.restEnd = 0;
    return saveSession(s);
  }

  /* ---------- 本次汇总：组数、总容量、PR、身体负荷提示 ---------- */
  function bestWBefore(exId, date) {
    var best = 0;
    all().forEach(function (e) {
      if (e.ex !== exId || e.date >= date) return;
      (e.sets || []).forEach(function (x) { var w = +x.w || 0; if (w > best) best = w; });
    });
    return best;
  }
  function bestVolBefore(exId, date) {
    var best = 0;
    all().forEach(function (e) {
      if (e.ex !== exId || e.date >= date) return;
      var v = (e.sets || []).reduce(function (a, x) { return a + (+x.w || 0) * (+x.r || 0); }, 0);
      if (v > best) best = v;
    });
    return best;
  }
  function loadHint(s, vol) {
    var byDate = {};
    all().forEach(function (e) {
      if (!e.date || e.date === s.date) return;
      byDate[e.date] = (byDate[e.date] || 0) + volOf(e);
    });
    var ds = Object.keys(byDate).sort().slice(-4);
    if (!ds.length) {
      return { level: '首次记录', text: '这是系统里的第一次记录，先建立基准：下次同重量把组数做满，再加 2.5—5kg 或加 1 组。' };
    }
    var avg = ds.reduce(function (a, d) { return a + byDate[d]; }, 0) / ds.length;
    var r = avg > 0 ? vol / avg : 1;
    if (r >= 1.3) {
      return { level: '偏高', text: '本次总容量比近 ' + ds.length + ' 次平均高 ' + Math.round((r - 1) * 100) + '%，属明显加量；同一部位 48 小时内不要再上大负荷，注意睡眠与补水。' };
    }
    if (r >= 0.9) {
      return { level: '适中', text: '本次总容量为近 ' + ds.length + ' 次平均的 ' + Math.round(r * 100) + '%，负荷平稳，可按计划渐进。' };
    }
    if (r >= 0.6) {
      return { level: '偏低', text: '本次总容量为近 ' + ds.length + ' 次平均的 ' + Math.round(r * 100) + '%，偏减量日；若状态正常，下次可加 1 组或加 2.5kg。' };
    }
    return { level: '很低', text: '本次总容量仅为近 ' + ds.length + ' 次平均的 ' + Math.round(r * 100) + '%，属恢复或受干扰的训练，不必焦虑，保证下次恢复到位。' };
  }
  function sessionSummary(s) {
    s = s || session();
    if (!s) return { sets: 0, vol: 0, prs: [], exs: [], load: { level: '-', text: '' }, restSec: REST_DEFAULT };
    var sets = 0, vol = 0, prs = [], exs = [];
    s.items.forEach(function (it) {
      ensureLog(it);
      var rows = it.log.filter(function (x) { return x.st === 'done'; });
      if (!rows.length) return;
      var v = rows.reduce(function (a, x) { return a + (+x.w || 0) * (+x.r || 0); }, 0);
      var maxW = rows.reduce(function (a, x) { return Math.max(a, +x.w || 0); }, 0);
      var rpes = rows.filter(function (x) { return +x.rpe > 0; });
      var avgRpe = rpes.length ? rpes.reduce(function (a, x) { return a + (+x.rpe || 0); }, 0) / rpes.length : 0;
      sets += rows.length; vol += v;
      var bw = bestWBefore(it.ex, s.date), bv = bestVolBefore(it.ex, s.date);
      var pr = [];
      if (maxW > 0 && maxW > bw) pr.push('最大重量 ' + maxW + 'kg（' + (bw > 0 ? '原 ' + bw + 'kg' : '首次记录') + '）');
      if (bv > 0 && v > bv) pr.push('单动作容量 ' + Math.round(v) + 'kg（原 ' + Math.round(bv) + 'kg）');
      if (pr.length) prs.push({ ex: it.ex, name: exName(it.ex), txt: pr.join('；') });
      exs.push({ ex: it.ex, name: exName(it.ex), sets: rows.length, vol: Math.round(v), maxW: maxW, avgRpe: Math.round(avgRpe * 10) / 10 });
    });
    return { sets: sets, vol: Math.round(vol), prs: prs, exs: exs, load: loadHint(s, vol), restSec: s.restSec || REST_DEFAULT };
  }

  /* 结束训练：每个动作写一条 sets（含组级明细与本次汇总），再写一条汇总记录 */
  function finishSession(durMin, rpe) {
    var s = session(); if (!s) return null;
    var sum = sessionSummary(s);
    var written = 0, names = [];
    s.items.forEach(function (it) {
      ensureLog(it);
      var rows = it.log.filter(function (x) { return x.st === 'done'; });
      if (!rows.length) return;
      var v = rows.reduce(function (a, x) { return a + (+x.w || 0) * (+x.r || 0); }, 0);
      /* 固定 id：同一天同一动作重复保存时覆盖，不产生重复记录 */
      upsert({
        id: 'set-' + s.date + '-' + it.ex, date: s.date, ex: it.ex,
        sets: rows.map(function (x) { return { w: +x.w || 0, r: +x.r || 0, rpe: +x.rpe || 0, note: x.note || '' }; }),
        rpe: +rpe || 0, note: it.note || '', routineId: s.routineId, dur: +durMin || 45,
        /* 组级明细：含未完成、休息中与备注，供训练记录回看 */
        detail: it.log.map(function (x, i2) {
          return { n: i2 + 1, w: +x.w || 0, r: +x.r || 0, rpe: +x.rpe || 0, note: x.note || '', st: x.st || 'todo' };
        }),
        vol: Math.round(v),
        /* 本次汇总：组数、总容量、PR、负荷提示、训练中改动原因 */
        sess: {
          sets: sum.sets, vol: sum.vol, prs: sum.prs, load: sum.load,
          mods: (s.mods || []).slice(), dur: +durMin || 45, rpe: +rpe || 7, date: s.date
        }
      });
      written++;
      names.push(exName(it.ex) + ' ' + rows.length + '组');
    });
    var vol = sum.vol;
    if (window.FitTwin && window.FitTwin.addRecord) {
      window.FitTwin.addRecord({
        d: s.date.slice(5), sport: '力量训练', dur: +durMin || 45, rpe: +rpe || 7,
        vol: Math.round(vol), note: names.slice(0, 4).join(' / ')
      });
    }
    s.finished = true; s.dur = +durMin || 45; s.rpe = +rpe || 7;
    s.summary = { sets: sum.sets, vol: sum.vol, prs: sum.prs, exs: sum.exs, load: sum.load, mods: (s.mods || []).slice(), dur: s.dur, rpe: s.rpe };
    saveSession(s);
    return { written: written, vol: Math.round(vol), summary: s.summary };
  }

  /* ---------- 服务端水合（SQLite 为唯一事实源） ---------- */
  function hydrate() {
    if (!window.fetch) { MEM.ready = true; return Promise.resolve(); }
    return Promise.all([
      getJson('/api/state'),
      getJson('/api/content/get?name=routines'),
      getJson('/api/content/get?name=session')
    ]).then(function (res) {
      var st = res[0], rt = res[1], ss = res[2];
      if (!st) { MEM.offline = true; MEM.ready = true; notify(); return; }
      var local = read(K_SETS, []);
      var srvSets = Array.isArray(st.sets) ? st.sets : [];
      var migrated = !!read(K_MIG, false);

      if (!srvSets.length && local.length && !migrated) {
        /* 一次性迁移：本地历史 → 云端（服务端为空时才执行，避免重复/覆盖） */
        post('/api/state', { sets: local, mode: 'merge' }).then(function (j) {
          if (j && j.ok) { write(K_MIG, true); }
        });
        MEM.sets = local;
      } else {
        /* 服务端为准；本地独有（离线期间新增）补推 */
        var ids = {};
        srvSets.forEach(function (x) { ids[x.id] = 1; });
        local.forEach(function (x) { if (!ids[x.id]) post('/api/sets', x); });
        MEM.sets = srvSets.length ? srvSets : local;
        write(K_SETS, MEM.sets);
        if (!migrated) write(K_MIG, true);
      }

      if (rt && rt.exists && Array.isArray(rt.data) && rt.data.length) {
        MEM.routines = rt.data; write(K_ROUT, rt.data);
      }
      if (ss && ss.exists && ss.data && ss.data.date === today()) {
        MEM.session = ss.data; write(K_SESS, ss.data);
      }
      MEM.ready = true; MEM.offline = false;
      notify();
      flushDirty();
    });
  }

  /* 离线期间的写操作，联网后重放 */
  function flushDirty() {
    var q = DIRTY.splice(0, DIRTY.length);
    q.forEach(function (op) { post(op.url, op.data); });
  }

  /* 由 FitTwin 服务端快照推送后刷新内存态，避免读到陈旧本地缓存 */
  function refresh(sets) {
    if (Array.isArray(sets)) { MEM.sets = sets; write(K_SETS, sets); }
  }

  /* 跨设备同步：重新拉服务端（服务端始终为准） */
  function sync() {
    return getJson('/api/state').then(function (d) {
      if (!d || !Array.isArray(d.sets)) { MEM.offline = true; notify(); return; }
      var same = JSON.stringify(d.sets) === JSON.stringify(all());
      MEM.sets = d.sets;
      write(K_SETS, d.sets);
      MEM.offline = false;
      if (!same) notify();
      flushDirty();
    });
  }

  setTimeout(hydrate, 0);
  try {
    window.addEventListener('online', function () { hydrate(); });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible' && MEM.ready) sync();
    });
  } catch (e) {}

  window.FT_P = {
    CAT: CAT, ex: ex, exName: exName,
    all: all, upsert: upsert, remove: remove,
    e1rm: e1rm, volOf: volOf, topW: topW, bestE1: bestE1, repsOf: repsOf,
    historyOf: historyOf, lastOf: lastOf, prOf: prOf, allPR: allPR,
    strengthPR: strengthPR, volumePR: volumePR,
    weeklyVolume: weeklyVolume, byPart: byPart, uniqDates: uniqDates,
    routines: routines, saveRoutines: saveRoutines, routineOf: routineOf, nextRoutineId: nextRoutineId,
    session: session, saveSession: saveSession, startSession: startSession,
    addToSession: addToSession, removeFromSession: removeFromSession, swapInSession: swapInSession, toggleSet: toggleSet,
    sessionProgress: sessionProgress, finishSession: finishSession,
    /* 三.1 逐组记录 */
    setRow: setRow, addRow: addRow, delRow: delRow,
    setRestSec: setRestSec, startRest: startRest, addRest: addRest, clearRest: clearRest,
    sessionSummary: sessionSummary, loadHint: loadHint,
    today: today, daysAgo: daysAgo, sync: sync, hydrate: hydrate, notify: notify, refresh: refresh,
    seedDemo: seedDemo, clearSeed: clearSeed, hasSeed: hasSeed,
    state: function () { return { ready: MEM.ready, offline: MEM.offline, sets: all().length }; }
  };
})();
