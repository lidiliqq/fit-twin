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

  function post(url, data) {
    if (!window.fetch) return Promise.resolve(null);
    return fetch(url, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
    }).then(function (r) { return r.json(); }).catch(function () { return null; });
  }
  function getJson(url) {
    if (!window.fetch) return Promise.resolve(null);
    return fetch(url, { cache: 'no-store', credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }

  /* ---------- 训练组读写（服务端为准） ---------- */
  function all() {
    if (MEM.sets) return MEM.sets;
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
    post('/api/sets', entry).then(function (j) {
      if (!j) DIRTY.push({ url: '/api/sets', data: entry });   /* 离线：排队重放 */
    });
    return entry;
  }
  function remove(id) {
    save(all().filter(function (x) { return x.id !== id; }));
    post('/api/sets', { remove: id }).then(function (j) {
      if (!j) DIRTY.push({ url: '/api/sets', data: { remove: id } });
    });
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
  /* 个人纪录 */
  function prOf(id) {
    var h = historyOf(id), best = null;
    h.forEach(function (e) {
      var e1 = bestE1(e), mw = topW(e);
      if (!best) best = { e1rm: e1, w: mw, date: e.date, reps: 0, sets: (e.sets || []).length };
      if (e1 > best.e1rm) { best.e1rm = e1; best.date = e.date; }
      if (mw > best.w) { best.w = mw; }
    });
    if (!best) return { e1rm: 0, w: 0, date: null };
    best.e1rm = Math.round(best.e1rm * 10) / 10;
    /* 找到该 e1RM 对应的组 */
    var top = null;
    h.forEach(function (e) {
      (e.sets || []).forEach(function (s) {
        var v = e1rm(s.w, s.r);
        if (!top || v > top.v) top = { v: v, w: s.w, r: s.r, date: e.date };
      });
    });
    best.top = top;
    return best;
  }
  /* 历史最高的单组 */
  function allPR() {
    var out = [];
    CAT.forEach(function (a) {
      var p = prOf(a.id);
      if (p.w > 0) out.push({ id: a.id, name: a.name, part: a.part, e1rm: p.e1rm, w: p.w, date: p.date, top: p.top });
    });
    return out.sort(function (a, b) { return b.e1rm - a.e1rm; });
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
  function defaultRoutines() {
    return [
      { id: 'A', name: 'A · 下肢力量', tag: '蹲为主', items: [
        { ex: 'squat', sets: 5, reps: 5 }, { ex: 'hinge', sets: 3, reps: 8 },
        { ex: 'lunge', sets: 3, reps: 10 }, { ex: 'hangraise', sets: 3, reps: 12 }] },
      { id: 'B', name: 'B · 上肢推', tag: '卧推为主', items: [
        { ex: 'bench', sets: 5, reps: 5 }, { ex: 'ohp', sets: 3, reps: 8 },
        { ex: 'pushdown', sets: 3, reps: 12 }, { ex: 'antirotate', sets: 3, reps: 10 }] },
      { id: 'C', name: 'C · 上肢拉', tag: '引体为主', items: [
        { ex: 'pullup', sets: 4, reps: 8 }, { ex: 'row', sets: 4, reps: 8 },
        { ex: 'curl', sets: 3, reps: 12 }, { ex: 'carry', sets: 3, reps: 40 }] }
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
  function toggleSet(index, setIdx) {
    var s = session(); if (!s) return null;
    var it = s.items[index]; if (!it) return s;
    if (setIdx < it.done.length) it.done.length = setIdx;      /* 取消这一组及之后 */
    else while (it.done.length <= setIdx) {
      it.done.push({ w: +it.w || 0, r: +it.reps || 0 });
    }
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

  /* 结束训练：每个动作写一条 sets，再写一条汇总记录（供负荷分析） */
  function finishSession(durMin, rpe) {
    var s = session(); if (!s) return null;
    var written = 0, vol = 0, names = [];
    s.items.forEach(function (it) {
      if (!it.done.length) return;
      /* 固定 id：同一天同一动作重复保存时覆盖，不产生重复记录 */
      upsert({ id: 'set-' + s.date + '-' + it.ex, date: s.date, ex: it.ex, sets: it.done,
               rpe: rpe || 0, note: '', routineId: s.routineId });
      written++;
      var v = it.done.reduce(function (a, x) { return a + (+x.w || 0) * (+x.r || 0); }, 0);
      vol += v;
      names.push(exName(it.ex) + ' ' + it.done.length + '组');
    });
    if (window.FitTwin && window.FitTwin.addRecord) {
      window.FitTwin.addRecord({
        d: s.date.slice(5), sport: '力量训练', dur: +durMin || 45, rpe: +rpe || 7,
        vol: Math.round(vol), note: names.slice(0, 4).join(' / ')
      });
    }
    s.finished = true; s.dur = +durMin || 45; s.rpe = +rpe || 7;
    saveSession(s);
    return { written: written, vol: Math.round(vol) };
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

  /* ---------- 清理旧版演示种子 ---------- */
  (function () {
    var l = all();
    var cleaned = l.filter(function (x) { return String(x.id).indexOf('seed-') !== 0; });
    if (cleaned.length !== l.length) write(K_SETS, cleaned);
  })();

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
    weeklyVolume: weeklyVolume, byPart: byPart, uniqDates: uniqDates,
    routines: routines, saveRoutines: saveRoutines, routineOf: routineOf, nextRoutineId: nextRoutineId,
    session: session, saveSession: saveSession, startSession: startSession,
    addToSession: addToSession, removeFromSession: removeFromSession, toggleSet: toggleSet,
    sessionProgress: sessionProgress, finishSession: finishSession,
    today: today, daysAgo: daysAgo, sync: sync, hydrate: hydrate, notify: notify,
    state: function () { return { ready: MEM.ready, offline: MEM.offline, sets: all().length }; }
  };
})();
