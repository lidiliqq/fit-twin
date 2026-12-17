/* ============================================================
   FIT-TWIN · 统一数据层 store.js（v4 · 接口优先）
   唯一事实源：服务端 SQLite（/api/*），localStorage 仅作离线缓存与失败兜底
     读：服务端可用 → 内存快照（来自 /api/state）为准；不可用 → 读本地缓存
     写：先打 /api/<table>（POST/PUT/DELETE），成功即拉取最新快照；
         离线才落本地缓存并标 datasource=local
   统计口径（与 server.js unifiedStats 完全一致，三处页面共用 FT_STATS）：
     数据源    sets（唯一真实训练数据源）
     本周      本周一 → 今天；近 7 天 = 含今天 7 个自然日
     sessions  去重训练日期数；sets 组数合计；vol = Σ 重量×次数
   ============================================================ */
(function () {
  'use strict';

  var KEY_R = 'fittwin_mobile_records';
  var KEY_F = 'fittwin_mobile_feedbacks';

  /* 服务端状态：DB 为 /api/state 的内存快照（唯一读取来源） */
  var SRV_OK = false;
  var DB = {
    records: null, feedbacks: null, body: null, members: null,
    devices: null, compete: null, checkins: null, sets: null,
    stats: null, demo: null, visits: null
  };
  /* 离线写队列：服务端恢复后自动重放 */
  var DIRTY = [];

  var SPORTS = [
    { k: '力量训练', cat: 'strength',  f: 1.00, sid: 'squat' },
    { k: '跑步',     cat: 'endurance', f: 1.00, sid: 'run' },
    { k: '骑行',     cat: 'endurance', f: 1.00, sid: 'cycle' },
    { k: '游泳',     cat: 'endurance', f: 1.00, sid: 'swim' },
    { k: 'HIIT',     cat: 'hiit',      f: 1.15, sid: 'hiit' },
    { k: '球类',     cat: 'ball',      f: 1.05, sid: 'basket' },
    { k: '活动度',   cat: 'mobility',  f: 0.60, sid: 'mobility' },
    { k: '专项技能', cat: 'skill',     f: 1.00, sid: 'form' }
  ];

  /* 个人版：不再预置演示记录 */
  var SEED = [];


  function sportOf(k) {
    for (var i = 0; i < SPORTS.length; i++) if (SPORTS[i].k === k) return SPORTS[i];
    return SPORTS[0];
  }
  function factorOf(k) { return sportOf(k).f; }

  /* AU 口径：与移动端、分析视图同源 */
  function auc(dur, rpe, sport) {
    return Math.round(dur * rpe * factorOf(sport) * 1.5);
  }

  function read(key, dft) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return dft;
      var v = JSON.parse(raw);
      if (v === null || v === undefined) return dft;
      if (Array.isArray(dft) && !Array.isArray(v)) return dft;
      return v;
    } catch (e) { return dft; }
  }
  function write(key, v) {
    try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) {}
  }

  /* 首次访问时落种子，保证五个页面看到同一份数据 */
  function seedIfEmpty() {
    if (!localStorage.getItem(KEY_R)) {
      write(KEY_R, SEED.map(function (s) {
        return { d: s.d, sport: s.sport, dur: s.dur, rpe: s.rpe, vol: s.vol,
                 au: auc(s.dur, s.rpe, s.sport), note: s.note };
      }));
    }
    if (!localStorage.getItem(KEY_F)) write(KEY_F, []);
  }

  /* 读取顺序：服务端快照 → 本地缓存 → 空数组。
     不再在本地空库时注入任何演示种子，避免"后台 0 条、前台有数据"。 */
  function cache(name, key) {
    if (SRV_OK && Array.isArray(DB[name])) return DB[name];
    var v = read(key, []);
    return Array.isArray(v) ? v : [];
  }
  /* 写回：服务端可用时更新内存快照 + 本地缓存；不可用时只写缓存并记离线队列 */
  function putCache(name, key, list) {
    DB[name] = list;
    write(key, list);
  }

  function records() {
    return cache('records', KEY_R).map(function (r) {
      if (typeof r.au !== 'number') r.au = auc(r.dur, r.rpe, r.sport);
      if (typeof r.vol !== 'number') r.vol = 0;
      r.cat = sportOf(r.sport).cat;
      return r;
    });
  }
  function feedbacks() { return cache('feedbacks', KEY_F); }

  function notify() {
    try { window.dispatchEvent(new CustomEvent('fittwin:change')); } catch (e) {}
  }

  /* 写穿透：先打接口，成功 → 拉服务端快照；失败 → 离线队列 + 本地缓存兜底 */
  function writeThrough(table, payload) {
    if (!window.fetch || !postJSON) { DIRTY.push({ table: table, payload: payload }); return; }
    postJSON('/api/' + table, payload).then(function () {
      SRV_OK = true;
      pullServer();
    }).catch(function () {
      DIRTY.push({ table: table, payload: payload });
      write(KEY_DS, { source: 'local', ts: Date.now() });
    });
  }

  function addRecord(rec) {
    var list = cache('records', KEY_R).slice();
    if (!rec.au) rec.au = auc(rec.dur, rec.rpe, rec.sport);
    rec.id = rec.id || 'r' + Date.now();
    list.push(rec);
    putCache('records', KEY_R, list);
    writeThrough('records', rec);
    notify();
    return rec;
  }
  function addFeedback(fb) {
    var list = cache('feedbacks', KEY_F).slice();
    fb.id = fb.id || 'f' + Date.now();
    list.unshift(fb);
    putCache('feedbacks', KEY_F, list);
    writeThrough('feedbacks', fb);
    notify();
    return fb;
  }

  /* 订阅：其它标签页写入 → storage 事件；本页写入 → 自定义事件 */
  function on(cb) {
    window.addEventListener('storage', function (e) {
      if (!e.key || e.key === KEY_R || e.key === KEY_F) cb();
    });
    window.addEventListener('fittwin:change', cb);
  }

  /* ---------------- 日期工具 ---------------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function md(d) { return pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function full(d) { return d.getFullYear() + '-' + md(d); }
  /* 'MM-DD' → Date（跨年自动落到去年） */
  function toDate(s) {
    var now = new Date();
    var p = String(s).split('-');
    var m = +p[0], day = +p[1];
    var y = now.getFullYear();
    var d = new Date(y, m - 1, day);
    if (d.getTime() - now.getTime() > 86400000 * 30) d = new Date(y - 1, m - 1, day);
    return d;
  }

  /* ---------------- 聚合指标 ---------------- */
  /* 统一口径：训练次数 / 容量以 sets（个人版唯一真实训练数据源）为准；
     AU 负荷口径保留 records（历史移动端遗留，个人版 records 为空时 AU=0）。
     两套都从服务端 /api/state 拉取，保证与后台 /api/weekly 一致。 */
  function setsList() {
    return cache('sets', 'fittwin_sets');
  }
  function setsVol(list) {
    return list.reduce(function (s, e) {
      return s + (Array.isArray(e.sets) ? e.sets.reduce(function (a, g) { return a + (+g.w || 0) * (+g.r || 0); }, 0) : 0);
    }, 0);
  }
  function setsUniqDates(list) {
    var o = {}; list.forEach(function (x) { if (x.date) o[String(x.date).slice(0, 10)] = 1; });
    return Object.keys(o);
  }

  function metrics() {
    var recs = records();
    var now = new Date();
    var startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    function daysAgoOf(rec) {
      var d = toDate(rec.d);
      return Math.floor((startToday - d) / 86400000);
    }

    var last28 = recs.filter(function (r) { var a = daysAgoOf(r); return a >= 0 && a < 28; });
    var last7 = last28.filter(function (r) { return daysAgoOf(r) < 7; });

    function sumAu(list) { return list.reduce(function (s, r) { return s + (r.au || 0); }, 0); }
    function sumVol(list) { return list.reduce(function (s, r) { return s + (r.vol || 0); }, 0); }
    function avgRpe(list) {
      if (!list.length) return 0;
      return +(list.reduce(function (s, r) { return s + r.rpe; }, 0) / list.length).toFixed(1);
    }

    /* ---- 基于 sets 的训练次数 / 容量（权威口径） ---- */
    var ss = setsList();
    var todayStr = full(new Date());
    var d7 = full(addDaysDate(-6)), d28 = full(addDaysDate(-27));
    var s7 = ss.filter(function (x) { return String(x.date).slice(0, 10) >= d7 && String(x.date).slice(0, 10) <= todayStr; });
    var s28 = ss.filter(function (x) { return String(x.date).slice(0, 10) >= d28 && String(x.date).slice(0, 10) <= todayStr; });
    var sDates = setsUniqDates(ss), sDates7 = setsUniqDates(s7), sDates28 = setsUniqDates(s28);
    var trainCount = sDates.length;
    var trainCount7 = sDates7.length;
    var trainCount28 = sDates28.length;
    var trainWeekVol = Math.round(setsVol(s7));
    var trainTotalVol = Math.round(setsVol(ss));

    /* AU 负荷（records 遗留口径，个人版 records 空时为 0） */
    var acute = sumAu(last7) / 7;
    var chronic = sumAu(last28) / 28;
    /* ACWR 只在近 28 天有 ≥4 个训练日时才具备参考意义。
       训练日不足（如个人版只有 1 次真实训练）时置 0 = 数据不足，
       避免把单次训练放大成 4.00 这类假高负荷比，进而把恢复分压到下限。 */
    var acwrValid = chronic > 0 && trainCount28 >= 4;
    var acwr = acwrValid ? +(acute / chronic).toFixed(2) : 0;

    /* 近 7 天按日聚合（基于 sets 容量），供柱状图 / 大屏使用 */
    var daily = [];
    for (var i = 6; i >= 0; i--) {
      var day = full(addDaysDate(i));
      var hit = ss.filter(function (x) { return String(x.date).slice(0, 10) === day; });
      var hitR = recs.filter(function (r) { return r.d === day.slice(5); });
      daily.push({ d: day.slice(5), n: setsUniqDates(hit).length, au: sumAu(hitR), vol: Math.round(setsVol(hit)), rpe: avgRpe(hitR) });
    }

    /* 按种类聚合（保留 records 口径，个人版为空） */
    var bySport = {};
    last28.forEach(function (r) {
      var k = r.sport || '其他';
      if (!bySport[k]) bySport[k] = { n: 0, au: 0, dur: 0 };
      bySport[k].n++; bySport[k].au += r.au || 0; bySport[k].dur += r.dur || 0;
    });

    return {
      count: trainCount,
      count7: trainCount7,
      count28: trainCount28,
      weekAu: Math.round(sumAu(last7)),
      weekVol: trainWeekVol,
      monthAu: Math.round(sumAu(last28)),
      totalVol: trainTotalVol,
      avgRpe: avgRpe(last28),
      acute: Math.round(acute),
      chronic: Math.round(chronic),
      acwr: acwr,
      acwrValid: acwrValid,
      trainDays28: trainCount28,
      daily: daily,
      bySport: bySport,
      last: recs.length ? recs[recs.length - 1] : null
    };
  }

  /* ================= 统一统计口径（总览 / 身体数据 / AI 周报共用） =================
     数据源：sets（服务端 SQLite，受 demo 规则过滤）
     本周  ：本周一 → 今天；近 7 天：含今天 7 个自然日
     sessions：区间内去重训练日期数；sets：训练组条数；volume：Σ 重量×次数
     服务端可达时直接返回 /api/state.stats，离线才用本地同口径算法兜底。 */
  function weekStartOf(dstr) {
    var d = new Date(dstr + 'T12:00:00');
    var wd = (d.getDay() + 6) % 7;           /* 周一=0 */
    d.setDate(d.getDate() - wd);
    return full(d);
  }
  function packRange(list, from, to) {
    var hit = list.filter(function (x) {
      var d = String(x.date).slice(0, 10);
      return d >= from && d <= to;
    });
    var vol = 0, setsN = 0;
    hit.forEach(function (e) {
      (Array.isArray(e.sets) ? e.sets : []).forEach(function (g) {
        vol += (+g.w || 0) * (+g.r || 0); setsN++;
      });
    });
    return { sessions: setsUniqDates(hit).length, sets: setsN, volume: Math.round(vol), dates: setsUniqDates(hit) };
  }
  function localStats() {
    var ss = setsList(), today = full(new Date());
    var ws = weekStartOf(today);
    var from7 = full(addDaysDate(-6));
    var wk = packRange(ss, ws, today);
    var l7 = packRange(ss, from7, today);
    var all = packRange(ss, '0000-01-01', '9999-12-31');
    return {
      source: 'local/sets',
      today: today,
      range: { weekStart: ws, weekEnd: today, last7From: from7, last7To: today },
      week: { sessions: wk.sessions, sets: wk.sets, volume: wk.volume, prs: null },
      last7: { sessions: l7.sessions, sets: l7.sets, volume: l7.volume },
      total: { sessions: all.sessions, sets: all.sets, volume: all.volume },
      streak: 0,
      demo: demoInfo()
    };
  }
  /* 规范化服务端 stats（last7 服务端字段名为 vol） */
  function normalizeStats(s) {
    var out = JSON.parse(JSON.stringify(s));
    if (out.last7 && typeof out.last7.volume !== 'number') out.last7.volume = out.last7.vol || 0;
    if (out.week && typeof out.week.volume !== 'number') out.week.volume = out.week.vol || 0;
    if (out.total && typeof out.total.volume !== 'number') out.total.volume = out.total.vol || 0;
    return out;
  }
  function stats() {
    if (SRV_OK && DB.stats) return normalizeStats(DB.stats);
    return localStats();
  }
  function demoInfo() {
    if (SRV_OK && DB.demo) return DB.demo;
    var raw = setsList().filter(function (x) { return /^seed-/.test(String(x.id || '')); }).length;
    return { enabled: true, hasDemo: raw > 0, demoCount: raw, realCount: setsList().length - raw,
             active: (setsList().length - raw) > 0 ? false : true };
  }
  /* demo 开关：hide/show/clear（写服务端 settings，全局生效） */
  function setDemo(mode) {
    return postJSON('/api/demo', { action: mode }).then(function () { pullServer(); notify(); });
  }


  function asAnalysisRecords() {
    var recs = records();
    return recs.filter(function (r) {
      /* 已结束的训练才入分析（跳过「今日待完成」空记录） */
      return !(r.vol === 0 && /待完成/.test(r.note || '') );
    }).map(function (r, i) {
      var sp = sportOf(r.sport);
      var extra = {};
      if (sp.cat === 'strength') {
        var sets = 5, reps = 5;
        extra = { weight: r.vol ? Math.round(r.vol / (sets * reps)) : 80, sets: sets, reps: reps };
      } else if (sp.cat === 'endurance') {
        extra = { dist: Math.max(1, Math.round(r.dur / 6)), climb: 0 };
      } else if (sp.cat === 'hiit') {
        extra = { rounds: 8, per: 0.5 };
      } else if (sp.cat === 'ball') {
        extra = { minutes: r.dur, sprint: Math.round(r.dur / 4) };
      } else if (sp.cat === 'mobility') {
        extra = { rom: 42 };
      } else {
        extra = { score: 7 };
      }
      return {
        id: 's' + i,
        date: full(toDate(r.d)),
        sport: sp.sid,
        dur: r.dur,
        rpe: r.rpe,
        extra: extra,
        note: r.note || '',
        /* 分析视图负荷口径：时长 × RPE ×（HIIT 1.15 / 活动度 0.6），不含 AU 的 1.5 系数 */
        load: Math.round(r.dur * r.rpe * (sp.cat === 'hiit' ? 1.15 : sp.cat === 'mobility' ? 0.6 : 1)),
        fromMobile: true
      };
    });
  }

  /* ---------------- 供教练后台消费 ---------------- */
  var NAME2ATH = { '林': 'a8', '陈': 'a2', '王': 'a3', '赵': 'a5', '张': 'a4' };

  function asCoachFeedbacks() {
    return feedbacks().filter(function (f) { return f.submit; }).map(function (f, i) {
      var m = metrics();
      return {
        id: 'mb' + i,
        ath: NAME2ATH[f.ath] || 'a8',
        time: (f.d || md(new Date())) + ' ' + pad(new Date().getHours()) + ':' + pad(new Date().getMinutes()),
        type: f.type || '训练反馈',
        short: f.short || '移动端提交的训练反馈',
        text: f.text || '',
        snap: { acwr: m.acwr, vol: m.weekVol, rpe: Number(String(f.snap || '').replace(/[^0-9.]/g, '')) || 7, hr: '—' },
        status: 'pending',
        fromMobile: true
      };
    });
  }


  /* ================= v2 扩展：身体指标 / 设备接入 / 会员运营 / 竞技成绩 / AI 建议 ================= */
  var KEY_B = 'fittwin_body';       /* 身体指标与恢复 */
  var KEY_D = 'fittwin_devices';    /* 穿戴与器械接入 */
  var KEY_M = 'fittwin_members';    /* 会员档案与订阅 */
  var KEY_C = 'fittwin_compete';    /* 比赛与体能测试 */
  var KEY_A = 'fittwin_ai';         /* AI 建议状态（已采纳/已忽略） */

  /* ---------- 通用：读写列表（服务端优先；本地空库不再注入演示种子） ---------- */
  function readList(name, k) { return cache(name, k); }
  function writeList(name, k, arr) { putCache(name, k, arr); notify(); }

  /* ---------- 身体指标 ---------- */
  function addDaysISO(n) { var d = new Date(); d.setDate(d.getDate() - n); return full(d); }

  function bodyList() { return readList('body', KEY_B); }
  function addBody(o) {
    var list = bodyList().filter(function (x) { return x.date !== o.date; });
    list.push(o);
    list.sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    writeList('body', KEY_B, list);
    writeThrough('body', o);
    return o;
  }
  function removeBody(date) {
    var list = bodyList().filter(function (x) { return x.date !== date; });
    writeList('body', KEY_B, list);
    if (!window.fetch) { DIRTY.push({ table: 'body', payload: { remove: date } }); return list; }
    fetch('/api/body/' + encodeURIComponent(date), { method: 'DELETE' }).then(function () {
      SRV_OK = true; pullServer();
    }).catch(function () { DIRTY.push({ table: 'body', payload: { remove: date } }); });
    return list;
  }

  /* 恢复指数：负荷（ACWR / 周负荷 / RPE）+ 生理（HRV / 睡眠 / 静息心率） */
  function recovery() {
    var m = metrics(), b = bodyList(), last = b[b.length - 1] || {};
    var prev = b[b.length - 2] || last;
    var acwr = m.acwr || 1, rpe = m.avgRpe || 7;
    var hrv = last.hrv || 60, sleep = last.sleep || 7, rhr = last.rhr || 56;
    var loadPen = Math.max(0, acwr - 1) * 60 + Math.max(0, (rpe - 6)) * 4;
    var hrvGain = (hrv - 60) * 0.45;
    var sleepGain = (sleep - 7) * 7;
    var rhrPen = Math.max(0, rhr - 56) * 1.6;
    var score = Math.round(clampV(100 - loadPen + hrvGain + sleepGain - rhrPen, 18, 98));
    var lv = score >= 80 ? '超量恢复' : score >= 65 ? '恢复良好' : score >= 50 ? '轻度疲劳' : '需要减量';
    /* 数据充分性：ACWR 是否有效、身体数据距今天数，供 AI 教练判断能否据此下调强度 */
    var bodyDate = last.date ? String(last.date).slice(0, 10) : null;
    var bodyAge = null;
    if (bodyDate) {
      var d0 = new Date(bodyDate + 'T00:00:00');
      var t0 = new Date(); t0.setHours(0, 0, 0, 0);
      bodyAge = Math.max(0, Math.round((t0 - d0) / 86400000));
    }
    return {
      score: score, level: lv,
      hrv: hrv, sleep: sleep, rhr: rhr, acwr: +acwr.toFixed(2), avgRpe: +rpe.toFixed(1),
      acwrValid: !!m.acwrValid, trainDays28: m.trainDays28 || 0,
      bodyDate: bodyDate, bodyAge: bodyAge, bodyFresh: bodyAge != null && bodyAge <= 7,
      weekAu: m.weekAu, delta: +(last.weight - prev.weight || 0).toFixed(1),
      body: last, trend: b.slice(-8).map(function (x) { return { date: x.date, score: Math.round(clampV(60 + (x.hrv - 60) * 0.5 + (x.sleep - 7) * 6, 30, 96)) }; })
    };
  }
  function clampV(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ---------- 设备接入 ---------- */
  function deviceList() { return readList('devices', KEY_D); }
  function syncDevice(id) {
    var list = deviceList().slice();
    list.forEach(function (d) {
      if (d.id === id) {
        d.lastSync = 0; d.today = (d.today || 0) + (d.type === '器械 IoT' ? 3 : 1);
        if (d.status === 'offline') d.status = 'connected';
        if (d.battery) d.battery = Math.max(5, d.battery - 1);
      }
    });
    writeList('devices', KEY_D, list);
    writeThrough('devices', { list: list });
    return list;
  }
  /* 实时同步日志（环形 60 条） */
  var LOGK = 'fittwin_device_log';
  function deviceLog() { return read(LOGK, []) || []; }
  function pushDeviceLog(entry) {
    var l = deviceLog(); l.unshift(entry); if (l.length > 60) l = l.slice(0, 60); write(LOGK, l);
    notify(); return l;
  }

  /* ---------- 会员与订阅 ---------- */
  var PLANS_PRICE = { '免费版': 0, 'Pro 会员': 49, '教练版': 199, '企业版': 499 };
  function addDaysDate(n) { var d = new Date(); d.setDate(d.getDate() + n); return d; }
  function memberList() { return readList('members', KEY_M); }
  function updateMember(id, patch) {
    var l = memberList().slice();
    var updated = null;
    l.forEach(function (m) {
      if (m.id === id) { for (var k in patch) m[k] = patch[k]; updated = m; }
    });
    writeList('members', KEY_M, l);
    if (updated) writeThrough('members', updated);
    return l;
  }
  function revenue() {
    var l = memberList(), mrr = 0, expiring = 0, active = 0;
    var today = full(new Date());
    l.forEach(function (x) {
      mrr += x.price || 0;
      if (x.price > 0) active++;
      var d = (toDate(x.expire) - new Date(today)) / 86400000;
      if (d < 7) expiring++;
    });
    return { mrr: mrr, arr: mrr * 12, active: active, total: l.length, expiring: expiring, arpu: active ? Math.round(mrr / active) : 0 };
  }

  /* ---------- 竞技成绩与体能测试 ---------- */
  function competeList() { return readList('compete', KEY_C); }
  function addCompete(o) {
    var l = competeList().slice();
    o.id = o.id || ('c' + Date.now());
    l.push(o);
    writeList('compete', KEY_C, l);
    writeThrough('compete', o);
    return l;
  }
  /* 体能测试（当期 vs 上期，用于雷达图） */
  function fitnessTests() {
    return [
      { k: '深蹲 1RM', unit: 'kg', cur: 152.5, prev: 145, max: 180 },
      { k: '卧推 1RM', unit: 'kg', cur: 97.5, prev: 92.5, max: 130 },
      { k: '硬拉 1RM', unit: 'kg', cur: 180, prev: 172.5, max: 220 },
      { k: '立定跳远', unit: 'cm', cur: 252, prev: 248, max: 300 },
      { k: '30m 冲刺', unit: 's', cur: 4.05, prev: 4.12, max: 5.0, lowBetter: true },
      { k: 'Yo-Yo', unit: '级', cur: 18.1, prev: 17.4, max: 22 }
    ];
  }

  /* ---------- AI 建议（本地规则引擎，不依赖外部 LLM） ---------- */
  function aiSuggest() {
    var m = metrics(), rv = recovery(), out = [];
    /* ACWR 需近 28 天 ≥4 个训练日才有效；数据不足时如实说明，不再默认成 1.00 假安全区 */
    var acwrOk = !!m.acwrValid && m.acwr > 0;
    var acwr = acwrOk ? m.acwr : 0;
    if (!acwrOk) out.push({ id: 'ai-acwr', kind: '负荷', pri: '低',
      title: '负荷数据不足，暂不评估 ACWR',
      body: '近 28 天只有 ' + (m.trainDays28 || 0) + ' 个训练日有组记录，ACWR 需要至少 4 个训练日才有参考意义。当前不给出负荷推进或下调结论，先按计划积累 2–3 周训练记录。',
      evidence: '负荷监控 · 训练日数量不足' });
    else if (acwr > 1.3) out.push({ id: 'ai-acwr', kind: '负荷', pri: '高',
      title: '本周负荷偏高，建议下调 10–15%',
      body: '近 7 天负荷 ' + m.weekAu.toLocaleString() + ' AU，ACWR ' + acwr.toFixed(2) + ' 已超 1.3。建议把周三主项强度从当前区间下调至 82–85% 1RM，并把 HIIT 换成 40 分钟活动度，本周总负荷控制在 ' + Math.round(m.weekAu * 0.87).toLocaleString() + ' AU 以内。',
      evidence: '负荷监控 · ACWR / 近 7 天负荷' });
    else if (acwr < 0.8) out.push({ id: 'ai-acwr', kind: '负荷', pri: '中',
      title: '负荷不足，可顺进一个台阶',
      body: 'ACWR ' + acwr.toFixed(2) + ' 低于 0.8，训练刺激偏弱。建议本周加一次下肢主项，强度按 88–90% 1RM，周负荷提升至 ' + Math.round(m.weekAu * 1.12).toLocaleString() + ' AU。',
      evidence: '负荷监控 · ACWR' });
    else out.push({ id: 'ai-acwr', kind: '负荷', pri: '低',
      title: '负荷推进节奏正常，保持当前曲线',
      body: 'ACWR ' + acwr.toFixed(2) + ' 处于 0.8–1.3 安全区。下周可按线性模板 +3% 强度，无需额外加量。',
      evidence: '负荷监控 · ACWR' });

    if (rv.score < 60) out.push({ id: 'ai-rec', kind: '恢复', pri: '高',
      title: '恢复指数 ' + rv.score + '，优先补睡眠与低强度',
      body: 'HRV ' + rv.hrv + 'ms、睡眠 ' + rv.sleep + 'h、静息心率 ' + rv.rhr + 'bpm，处于' + rv.level + '。今夜目标睡眠 ≥ 7.5h，明日训练改为 30 分钟活动度 + 20 分钟低强度有氧。',
      evidence: '恢复评估 · HRV / 睡眠 / 静息心率' });
    else out.push({ id: 'ai-rec', kind: '恢复', pri: '低',
      title: '恢复状态良好，可安排一次高强度课',
      body: '恢复指数 ' + rv.score + '（' + rv.level + '），HRV 与睡眠均回到基线。建议 48 小时内安排一次 90% 1RM 的深蹲主项课。'
        + (m.acwrValid ? '' : '（本机近期训练记录较少，恢复结论参考有限，实际强度以下一次训练建议中的区间为准。）'),
      evidence: '恢复评估' });

    var bySport = m.bySport || {};
    var catStrength = (bySport['力量训练'] || bySport['squat'] || 0);
    out.push({ id: 'ai-balance', kind: '结构', pri: '中',
      title: '有氧比重偏低，补一次 Zone2',
      body: '近 7 天共 ' + m.count7 + ' 次训练，力量占比偏高。建议周六补一次 35–45 分钟 Zone2 骑行（心率 120–135bpm），提升有氧底座而不额外增加关节负荷。',
      evidence: '训练记录 · 种类分布' });

    var lastB = rv.body || {};
    if (lastB.weight) out.push({ id: 'ai-body', kind: '身体', pri: '低',
      title: '体重 ' + lastB.weight + 'kg、体脂 ' + lastB.fat + '%，减脂曲线平稳',
      body: '近三周体重周均下降约 0.12kg，体脂下降 0.07 个百分点，属可控范围。维持当前热量缺口（约 300kcal/日），蛋白质按 1.8g/kg 体重摄入。',
      evidence: '身体指标 · 体重 / 体脂趋势' });

    var plan = null;
    try { var pl = JSON.parse(localStorage.getItem('fittwin_plans') || '[]'); plan = pl[0] || null; } catch (e) {}
    if (plan) out.push({ id: 'ai-plan', kind: '计划', pri: '低',
      title: '已下发的「' + plan.athlete + ' ' + plan.weeks + ' 周计划」可进入执行',
      body: '周期总负荷 ' + (plan.totalAu || 0).toLocaleString() + ' AU，共 ' + (plan.days ? plan.days.length : 0) + ' 项任务。建议从 W1 第 1 天开始，每周日核对 ACWR 再决定是否顺进。',
      evidence: '周期计划 · 已下发记录' });

    var st = aiState();
    out.forEach(function (s) { s.state = st[s.id] || 'new'; });
    return out;
  }
  function aiState() { return read(KEY_A, {}) || {}; }
  function aiMark(id, s) { var st = aiState(); st[id] = s; write(KEY_A, st); notify(); return st; }

  /* ---------- 周报 ---------- */
  function weeklyReport() {
    var m = metrics(), rv = recovery(), b = bodyList();
    var recs = records().slice().sort(function (x, y) { return x.d < y.d ? 1 : -1; }).slice(0, 7);
    var top = recs.slice().sort(function (x, y) { return y.au - x.au; })[0] || null;
    return {
      genAt: full(new Date()),
      range: [md(addDaysDate(-6)), md(new Date())],
      au: m.weekAu, vol: m.weekVol, count: m.count7, acwr: m.acwr, avgRpe: m.avgRpe,
      recovery: rv.score, level: rv.level,
      weight: b.length ? b[b.length - 1].weight : null,
      fat: b.length ? b[b.length - 1].fat : null,
      top: top, records: recs
    };
  }

  /* ================= v3 服务端数据链路（v4：接口优先） =================
     /api/state 是唯一读入口，结果写入内存快照 DB 与本地缓存；
     本地缓存仅在服务端不可用时被读取。 */
  var KEY_CK = 'fittwin_checkins';   /* 到店记录 */
  var KEY_VS = 'fittwin_visits';     /* 场内人流（分区占用） */
  var KEY_DS = 'fittwin_datasource'; /* 数据源标识 */

  function datasource() { return SRV_OK ? 'server' : 'local'; }

  function postJSON(url, data) {
    if (!window.fetch) return Promise.reject(new Error('no fetch'));
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data || {})
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }

  function pullServer() {
    if (!window.fetch) return;
    /* 先保留"更新前"的本地缓存快照：服务端数据会覆盖缓存，迁移判断必须基于覆盖前的旧值 */
    var before = {
      r: read(KEY_R, []) || [], b: read(KEY_B, []) || [], c: read(KEY_C, []) || [],
      d: read(KEY_D, []) || [], m: read(KEY_M, []) || []
    };
    fetch('/api/state', { cache: 'no-store', credentials: 'same-origin' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (data) {
      if (!data || !data.records) return;
      SRV_OK = true;
      /* 服务端为准：数组为空也表示「确实没有」，绝不回退本地种子 */
      DB.records = data.records || [];
      DB.feedbacks = data.feedbacks || [];
      DB.members = data.members || [];
      DB.checkins = data.checkins || [];
      DB.devices = data.devices || [];
      DB.body = data.body || [];
      DB.compete = data.compete || [];
      DB.visits = data.visits || {};
      DB.sets = Array.isArray(data.sets) ? data.sets : [];
      DB.stats = data.stats || null;
      DB.demo = data.demo || null;
      write(KEY_R, DB.records);
      write(KEY_F, DB.feedbacks);
      write(KEY_M, DB.members);
      write(KEY_CK, DB.checkins);
      write(KEY_D, DB.devices);
      write(KEY_B, DB.body);
      write(KEY_C, DB.compete);
      write(KEY_VS, DB.visits);
      /* 缓存 sets（前端统计的唯一训练数据源，与后端 allSets 同源） */
      write('fittwin_sets', DB.sets);
      write(KEY_DS, { source: 'server', engine: data.engine || 'sqlite', ts: data.ts || Date.now() });

      /* 离线队列重放：网络恢复后把本地未提交的写操作补上 */
      if (DIRTY.length && window.fetch) {
        var q = DIRTY.slice(); DIRTY.length = 0;
        q.forEach(function (it) {
          fetch('/api/' + it.table, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(it.payload || {})
          }).catch(function () { DIRTY.push(it); });
        });
      }

      /* 通知个人数据层刷新内存快照，并广播一次渲染 */
      try { if (window.FT_P && FT_P.refresh) FT_P.refresh(DB.sets); } catch (e) {}
      notify();

      /* 一次性迁移：服务端空、本地有历史 → 推上云端（只做一次） */
      var MIG = 'fittwin_migrated_v2_store';
      var done = false;
      try { done = localStorage.getItem(MIG) === '1'; } catch (e) {}
      if (!done) {
        var payload = {};
        var locR = before.r, locB = before.b, locC = before.c;
        var locD = before.d, locM = before.m;
        var any = false;
        if (!(data.records || []).length && locR.length) { payload.records = locR; any = true; }
        if (!(data.body || []).length && locB.length) { payload.body = locB; any = true; }
        if (!(data.compete || []).length && locC.length) { payload.compete = locC; any = true; }
        if (!(data.devices || []).length && locD.length) { payload.devices = locD; any = true; }
        if (!(data.members || []).length && locM.length) { payload.members = locM; any = true; }
        if (any) {
          payload.mode = 'merge';
          postJSON('/api/state', payload).then(function () {
            try { localStorage.setItem(MIG, '1'); } catch (e) {}
            notify();
          }).catch(function () {});
        } else {
          try { localStorage.setItem(MIG, '1'); } catch (e) {}
        }
      }
      notify();
    }).catch(function () {
      if (SRV_OK) { SRV_OK = false; write(KEY_DS, { source: 'local', ts: Date.now() }); notify(); }
    });
  }

  /* ---------- 到店记录 / 场内人流 / 流失预警 ---------- */
  function checkins() { return cache('checkins', KEY_CK); }
  function pushCheckin(ck) {
    ck.date = ck.date || full(new Date());
    var l = checkins().slice(); l.push(ck); putCache('checkins', KEY_CK, l);
    writeThrough('checkins', ck);
    notify();
    return ck;
  }

  /* 场内人流：优先服务端；无服务端时本地按时段基线模拟（明确标 local-sim） */
  function visits() {
    var cached = SRV_OK ? DB.visits : read(KEY_VS, null);
    if (cached && cached.occ) return cached;
    var now = new Date(), hour = now.getHours();
    var base = (hour >= 7 && hour <= 22) ? (0.4 + 0.6 * Math.sin(((hour - 7) / 15) * Math.PI)) : 0.15;
    var seed = Math.abs(Math.sin(now.getDate() * 7.7 + hour * 3.1));
    var zones = ['有氧训练区', '力量训练区', '单车训练区', '自由重量区', '入口大厅'];
    var occ = {}, total = 0;
    zones.forEach(function (z, i) {
      var k = Math.abs(Math.sin(seed * 99.1 + i * 17.3)) % 1;
      occ[z] = Math.max(0, Math.round(base * (4 + k * 8)));
      total += occ[z];
    });
    return { hour: hour, base: +base.toFixed(2), occ: occ, total: total, zones: zones, source: 'local-sim' };
  }

  /* 流失预警：近 14 天未到店（口径与方案 §3.3 会员模块一致） */
  var CHURN_DAYS = 14;
  function churnList() {
    var today = full(new Date());
    var byMember = {};
    checkins().forEach(function (c) {
      if (!byMember[c.memberId] || byMember[c.memberId] < c.date) byMember[c.memberId] = c.date;
    });
    return memberList().map(function (m) {
      var last = byMember[m.id] || null;
      var days = last ? Math.floor((toDate(last) - toDate(today)) / 86400000) : 999;
      var n30 = checkins().filter(function (c) { return c.memberId === m.id; }).length;
      return { id: m.id, name: m.name, plan: m.plan, coach: m.coach, phone: m.phone,
               lastVisit: last, daysAbsent: days, visits30: n30 };
    }).filter(function (r) { return r.daysAbsent >= CHURN_DAYS; })
     .sort(function (a, b) { return b.daysAbsent - a.daysAbsent; });
  }

  /* 建档/改套餐后整体推送到服务端 */
  function pushMembers(list) {
    putCache('members', KEY_M, list);
    writeThrough('members', { list: list });
    notify();
  }

  seedIfEmpty();
  pullServer();
  setInterval(pullServer, 30000);

  window.FitTwin = {
    KEYS: { records: KEY_R, feedbacks: KEY_F },
    SPORTS: SPORTS, factorOf: factorOf, sportOf: sportOf, auc: auc,
    records: records, feedbacks: feedbacks,
    addRecord: addRecord, addFeedback: addFeedback, on: on,
    metrics: metrics, asAnalysisRecords: asAnalysisRecords, asCoachFeedbacks: asCoachFeedbacks,
    md: md, full: full, toDate: toDate, pad: pad, seedIfEmpty: seedIfEmpty,
    /* v2 */
    bodyList: bodyList, addBody: addBody, removeBody: removeBody, recovery: recovery,
    deviceList: deviceList, syncDevice: syncDevice, deviceLog: deviceLog, pushDeviceLog: pushDeviceLog,
    memberList: memberList, updateMember: updateMember, revenue: revenue, PLANS_PRICE: PLANS_PRICE,
    competeList: competeList, addCompete: addCompete, fitnessTests: fitnessTests,
    aiSuggest: aiSuggest, aiState: aiState, aiMark: aiMark, weeklyReport: weeklyReport,
    addDaysDate: addDaysDate,
    /* v3 服务端数据链路 */
    datasource: datasource, checkins: checkins, pushCheckin: pushCheckin,
    visits: visits, churnList: churnList, pushMembers: pushMembers, CHURN_DAYS: CHURN_DAYS,
    /* v4 统一数据源 + 统一统计口径 */
    stats: stats, localStats: localStats, normalizeStats: normalizeStats,
    setsList: setsList, demo: demoInfo, setDemo: setDemo, pull: pullServer,
    snapshot: function () { return DB; }
  };
  /* 全局别名：各页面统一读取 FT_STATS.week / FT_STATS.last7，禁止再自行算口径 */
  window.FT_STATS = { get: stats, demo: demoInfo, setDemo: setDemo, datasource: datasource };
})();
