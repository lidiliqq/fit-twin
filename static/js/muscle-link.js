/* FIT-TWIN · 器械—动作—肌群联动数据层（3D 训练室使用）
   ─────────────────────────────────────────────────────────────
   职责：把三个数据源按统一口径join起来，供 3D 训练室面板与人体高亮使用，
        3D 页面本身不写死任何器械、动作或肌群数据。

   数据源
   · 器械库   static/config/equipment.js      —— 器械类别、器械实例、器械注意事项
   · 肌群库   static/config/muscles.js        —— 肌群 id、中文名、region 高亮球、plan.exercises[].libId
   · 动作库   static/exercises/exercises-slim.json —— target / muscles / secondary / desc
   · 训练动作目录 static/js/personal.js CAT   —— 可训练、可统计的动作（真实记录与 PR 的键）
   · 桥接表   static/config/action-link.js    —— 训练动作 id ↔ 动作库条目 id、英文肌群 → 肌群库 id
   ───────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var EQ = window.FT_EQUIP_CONFIG || { cats: {}, machines: [] };
  var MC = window.FT_MUSCLE_CONFIG || { muscles: [] };
  var AL = window.FT_ACTION_LINK || { acts: {}, mus: {}, musZh: {} };

  var dbById = null;     /* 动作库索引：id -> 条目 */
  var loading = null;

  function musList() { return (MC && MC.muscles) || []; }
  function catList() { return (EQ && EQ.cats) || {}; }

  function catsOf() { return catList(); }

  /* 器械类别 */
  function catOf(type) {
    var c = catsOf()[type];
    if (!c) return null;
    return {
      type: type, name: c.name, kind: c.kind || 'strength', zone: c.zone || '',
      acts: (c.acts || []).slice(), note: c.note || ''
    };
  }

  /* 训练动作目录（动作库里的“可训练动作”），来自 FT_P.CAT */
  function catActions() {
    var P = window.FT_P;
    var arr = (P && P.CAT) ? P.CAT : [];
    return arr;
  }

  function action(id) {
    var arr = catActions();
    for (var i = 0; i < arr.length; i++) if (arr[i].id === id) return arr[i];
    return null;
  }

  /* 器械类别对应的训练动作：以器械库 acts 为准，并校验动作确实存在于动作目录 */
  function actionsOfCat(type) {
    var c = catOf(type);
    if (!c) return [];
    var out = [];
    c.acts.forEach(function (id) {
      var a = action(id);
      if (a) out.push({ id: a.id, name: a.name, part: a.part, mode: a.mode, equip: a.equip });
    });
    return out;
  }

  /* 器械类别 -> 可训练动作 id 列表 */
  function actsOfCat(type) {
    return actionsOfCat(type).map(function (a) { return a.id; });
  }

  function catOfAct(id) {
    var t = Object.keys(catsOf());
    for (var i = 0; i < t.length; i++) {
      if ((catsOf()[t[i]].acts || []).indexOf(id) >= 0) return catOf(t[i]);
    }
    return null;
  }

  /* ---------- 动作库加载 ---------- */
  function load() {
    /* 视图切走再切回时脚本会重新执行，命中上一次的内存缓存即可立即联动，
       避免每次进 3D 训练室都重新拉 1300+ 条动作库导致高亮延迟 */
    if (dbById) return Promise.resolve(dbById);
    if (window.__FT_ML_DB) { dbById = window.__FT_ML_DB; return Promise.resolve(dbById); }
    if (loading) return loading;
    loading = fetch('static/exercises/exercises-slim.json?v=20261212b')
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (arr) {
        dbById = {};
        (arr || []).forEach(function (x) { dbById[x.id] = x; });
        window.__FT_ML_DB = dbById;
        return dbById;
      })
      .catch(function () { dbById = {}; return dbById; });
    return loading;
  }

  function db() { return dbById; }

  function libOf(actId) {
    var link = AL.acts && AL.acts[actId];
    if (!link || !dbById) return null;
    return dbById[link.lib] || null;
  }

  /* ---------- 肌群映射 ---------- */
  function idsOfMusName(en) {
    if (!en) return [];
    var m = (AL.mus || {})[en.toLowerCase()] || null;
    if (!m) return [];
    return Array.isArray(m) ? m.slice() : [m];
  }

  function uniq(arr) {
    var seen = {}, out = [];
    arr.forEach(function (x) { if (x && !seen[x]) { seen[x] = true; out.push(x); } });
    return out;
  }

  function known(id) {
    return musList().some(function (m) { return m.id === id; });
  }

  /* 肌群库反查：plan.exercises[].libId === 动作 id 的肌群，视为该动作的主要目标肌群 */
  function planMusclesOf(actId) {
    var out = [];
    musList().forEach(function (m) {
      var exs = (m.plan && m.plan.exercises) || [];
      var hit = exs.some(function (e) { return e && e.libId === actId; });
      if (hit) out.push(m.id);
    });
    return out;
  }

  /* 动作 -> { main, sub } 肌群 id 列表
     ── 口径（避免胸肩区域发光球叠成一团）──
     main 只取动作库权威标注的主动肌：target + muscles + secondary。
         这些是动作库对「这个动作真正练哪里」的定义，数量天然收敛（多为 2–4 个）。
     sub  取肌群库 plan 反查结果（哪些肌群的计划登记了该动作）——属关联/协同，
         仅作次级弱高亮；动作库 secondary 中未进 main 的也并入 sub。
     动作库完全没有条目时，才退化为 plan 反查（不臆造）。
     另设数量上限：main ≤ 4、sub ≤ 6，防止个别动作映射过宽导致高亮点堆叠。 */
  var MAIN_CAP = 4, SUB_CAP = 6;
  function muscleIdsOfAction(actId) {
    var planIds = planMusclesOf(actId).filter(known);
    var lib = libOf(actId);
    var main = [], sub = [];
    if (lib) {
      /* 主动肌：优先 target，其次 muscles；secondary 也视为主动肌范畴但排在后面 */
      var active = uniq(
        idsOfMusName(lib.target)
          .concat(idsOfMusName(lib.muscles))
          .concat((lib.secondary || []).reduce(function (a, en) { return a.concat(idsOfMusName(en)); }, []))
      ).filter(known);
      main = active.slice(0, MAIN_CAP);
      /* 次级：plan 反查（去掉已是 main 的） */
      sub = uniq(planIds).filter(function (id) { return main.indexOf(id) < 0; }).slice(0, SUB_CAP);
    } else {
      /* 动作库无条目：退化用 plan 反查当 main（仍然限额） */
      main = uniq(planIds).slice(0, MAIN_CAP);
    }
    return { main: main, sub: sub };
  }

  /* 器械类别 -> 可训练肌群（该类器械所有动作的主要肌群并集） */
  function muscleIdsOfCat(type) {
    var main = [], sub = [];
    actsOfCat(type).forEach(function (id) {
      var r = muscleIdsOfAction(id);
      main = main.concat(r.main);
      sub = sub.concat(r.sub);
    });
    main = uniq(main);
    sub = uniq(sub).filter(function (id) { return main.indexOf(id) < 0; });
    return { main: main, sub: sub };
  }

  function muscleName(id) {
    var ms = musList();
    for (var i = 0; i < ms.length; i++) if (ms[i].id === id) return ms[i].name;
    return id;
  }

  function musZhName(en) {
    return (AL.musZh || {})[String(en || '').toLowerCase()] || en;
  }

  /* ---------- 注意事项 ---------- */
  function trimDesc(s, n) {
    s = String(s || '').replace(/\s+/g, ' ').trim();
    if (!s) return '';
    return s.length > n ? s.slice(0, n) + '…' : s;
  }

  /* 器械注意事项：器械库 note（按类别维护），有氧与力量再补一条类内通用安全要求 */
  function cautionOfCat(type) {
    var c = catOf(type);
    if (!c) return [];
    var out = [];
    if (c.note) out.push(c.note);
    if (c.kind === 'cardio') {
      out.push('有氧器械以心肺刺激为主，不计入力量容量；出现胸闷、眩晕立即停止并告知场馆人员。');
    } else {
      out.push('力量器械先调好档位 / 保护杆高度，动作全程可控；同一器械多人轮流时注意确认前一人已卸杠。');
    }
    return out;
  }

  /* 动作注意事项：动作库说明 + 目标肌群 + 该动作所用器械的注意事项 */
  function cautionOfAction(actId) {
    var lib = libOf(actId);
    var a = action(actId);
    var out = [];
    if (lib) {
      var d = trimDesc(lib.desc, 90);
      if (d) out.push('动作库说明：' + d);
      var tg = lib.target ? musZhName(lib.target) : '';
      var sc = (lib.secondary && lib.secondary.length) ? lib.secondary.map(musZhName).join('、') : '';
      if (tg) out.push('目标肌群：' + tg + (sc ? '；协同 / 次要：' + sc : ''));
    } else {
      out.push('动作库暂无该动作的技术说明，按器械库与教练要求执行。');
    }
    var c = catOfAct(actId);
    if (c && c.note) out.push('器械提醒（' + c.name + '）：' + c.note);
    if (a && a.bw) out.push('自重动作：先保证肩胛与核心稳定，无法完成标准次数时改用辅助或退阶动作。');
    return out;
  }

  window.FT_MLINK = {
    version: '2026-12-12',
    load: load,
    ready: function () { return !!dbById; },
    db: db,
    libOf: libOf,
    catOf: catOf,
    cats: catsOf,
    action: action,
    actionsOfCat: actionsOfCat,
    actsOfCat: actsOfCat,
    catOfAct: catOfAct,
    muscleIdsOfAction: muscleIdsOfAction,
    muscleIdsOfCat: muscleIdsOfCat,
    planMusclesOf: planMusclesOf,
    muscleName: muscleName,
    musZhName: musZhName,
    cautionOfCat: cautionOfCat,
    cautionOfAction: cautionOfAction
  };
})();
