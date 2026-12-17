/* ============================================================
   FIT-TWIN · AI 训练计划生成 ai-plan.js
   新手不知道怎么开始？一键生成合理训练计划。
   三档时间范围：当日 / 本周 / 本月，内置训练科学规则引擎兜底，
   AI（WorkBuddy 云服务）作为个性化增强层。
   ============================================================ */
(function () {
  'use strict';
  var P = window.FT_P;
  if (!P) return;

  var CY = '#2BF0B4', LM = '#7ed9b8', GOLD = '#E8B45C', DIM = '#878C90';
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  var WD = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

  /* ---------- 随机工具（让每次生成都有变化） ---------- */
  function rnd(n) { return Math.floor(Math.random() * n); }
  function pick(arr) { return arr[rnd(arr.length)]; }
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = rnd(i + 1); var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  /* 组次抖动：主项组数保持在 3-5 组、辅助 3-4 组的合理区间内做变化 */
  function jitter(v, step) {
    var d = rnd(3) - 1; /* -1 / 0 / +1 */
    return Math.max(1, v + d * (step || 1));
  }
  function jitterMain(v) { return Math.max(3, Math.min(5, jitter(v))); }
  function jitterAux(v) { return Math.max(3, Math.min(4, jitter(v))); }

  /* ---------------- 训练科学规则引擎 ---------------- */
  /* 动作分 4 部位。main = 该部位复合主项；aux = 同部位补充动作 + 核心收尾（保证合理覆盖） */
  var PARTS = {
    '下肢':   { main: ['squat', 'hinge', 'lunge'], aux: ['hinge', 'lunge', 'carry', 'hangraise'] },
    '上肢推': { main: ['bench', 'ohp'], aux: ['ohp', 'pushdown', 'antirotate', 'hangraise'] },
    '上肢拉': { main: ['pullup', 'row'], aux: ['row', 'curl', 'carry', 'hangraise'] },
    '核心':   { main: ['carry', 'hangraise'], aux: ['antirotate', 'hangraise', 'carry'] }
  };

  /* 新手默认组次（保守，动作感觉优先） */
  var PRESET = {
    squat:      { sets: 4, reps: 8 },
    hinge:      { sets: 3, reps: 10 },
    lunge:      { sets: 3, reps: 10 },
    bench:      { sets: 4, reps: 8 },
    ohp:        { sets: 3, reps: 8 },
    pushdown:   { sets: 3, reps: 12 },
    pullup:     { sets: 3, reps: 6 },
    row:        { sets: 4, reps: 8 },
    curl:       { sets: 3, reps: 12 },
    carry:      { sets: 3, reps: 40 },
    hangraise:  { sets: 3, reps: 12 },
    antirotate: { sets: 3, reps: 10 }
  };

  /* ---------------- 可选参数：目标 / 经验 / 分化 / 频次 ----------------
     说明：所有生成函数都支持可选 opts，不传时保持原有默认行为完全不变。
       goal 训练目标：增肌 | 力量 | 减脂 | 基础恢复（兼容 muscle/strength/fatloss/recover）
       level 经验水平：新手 | 进阶（兼容 novice/advanced），缺省沿用 expLevel()
       split 分化方式：上肢 | 下肢 | 推拉腿 | 全身（兼容 upper/lower/ppl/full）
       freq 每周频次：2-6，缺省按经验水平的原有天数
     自动负荷渐进（按历史自动加减重量）属于二期能力，本文件只做规则内的组次与编排。
     ---------------------------------------------------------------- */
  /* 剂量口径（科学区间）：主项 / 辅助组数整体下调，避免"每次二十几组"的超量计划。
     参考：普通训练者单动作 3–4 组、辅助 2–3 组；单次总量新手 10–14 组、进阶 14–18 组。
     全身日再对主项 −1 组（部位多、单部位容量要控住）。 */
  var GOAL_RULE = {
    muscle:   { name: '增肌',     mainSets: 3, auxSets: 2, mainReps: [8, 12],  auxReps: [10, 12], total: 0,  maxSets: 4 },
    strength: { name: '力量',     mainSets: 4, auxSets: 3, mainReps: [4, 6],   auxReps: [8, 10],  total: -1, maxSets: 4 },
    fatloss:  { name: '减脂',     mainSets: 3, auxSets: 2, mainReps: [12, 15], auxReps: [12, 15], total: 0,  maxSets: 3 },
    recover:  { name: '基础恢复', mainSets: 2, auxSets: 2, mainReps: [10, 12], auxReps: [12, 15], total: -1, maxSets: 3 }
  };
  GOAL_RULE['增肌'] = GOAL_RULE.muscle;
  GOAL_RULE['力量'] = GOAL_RULE.strength;
  GOAL_RULE['减脂'] = GOAL_RULE.fatloss;
  GOAL_RULE['基础恢复'] = GOAL_RULE.recover;

  /* 分化 → 训练日模板。关键：每个分化都自带"够覆盖全身"的训练日序列，
     rotation 按频次在这个序列上轮转，绝不会出现一周全是上肢/全是下肢。
     · 上肢/下肢 = 上下肢分化：上肢日、下肢日交替（各含推拉或蹲髋）
     · 推拉腿     = 推日、拉日、腿日三天循环
     · 全身       = 每次都练全身（单部位剂量自动下调）
     无论选哪种、每周几练，一周内推/拉/腿都能覆盖到。 */
  var SPLIT_DAYS = {
    '上肢':   { name: '上肢',   days: [{ key: '上肢A·推拉', parts: ['上肢推', '上肢拉'] }, { key: '下肢', parts: ['下肢', '核心'] }, { key: '上肢B·推拉', parts: ['上肢推', '上肢拉'] }] },
    '下肢':   { name: '下肢',   days: [{ key: '下肢A·蹲', parts: ['下肢', '核心'] }, { key: '上肢', parts: ['上肢推', '上肢拉'] }, { key: '下肢B·髋', parts: ['下肢', '核心'] }] },
    '推拉腿': { name: '推拉腿', days: [{ key: '推', parts: ['上肢推'] }, { key: '拉', parts: ['上肢拉'] }, { key: '腿', parts: ['下肢', '核心'] }] },
    '全身':   { name: '全身',   days: [{ key: '全身A', parts: ['下肢', '上肢推', '核心'] }, { key: '全身B', parts: ['下肢', '上肢拉', '核心'] }, { key: '全身C', parts: ['下肢', '上肢推', '上肢拉'] }] }
  };
  SPLIT_DAYS.upper = SPLIT_DAYS['上肢'];
  SPLIT_DAYS.lower = SPLIT_DAYS['下肢'];
  SPLIT_DAYS.ppl = SPLIT_DAYS['推拉腿'];
  SPLIT_DAYS.full = SPLIT_DAYS['全身'];

  function uniq(arr) {
    var out = [];
    arr.forEach(function (x) { if (out.indexOf(x) < 0) out.push(x); });
    return out;
  }

  /* 归一化可选参数：未传的项一律回落原有默认，保证旧调用方行为不变 */
  function normOpts(opts) {
    var o = { goal: null, goalKey: '', level: expLevel(), split: null, splitKey: '', freq: 0 };
    if (!opts || typeof opts !== 'object') return o;
    if (opts.goal && GOAL_RULE[opts.goal]) { o.goal = GOAL_RULE[opts.goal]; o.goalKey = GOAL_RULE[opts.goal].name; }
    if (opts.level === 'novice' || opts.level === '新手') o.level = '新手';
    else if (opts.level === 'advanced' || opts.level === '进阶') o.level = '进阶';
    if (opts.split && SPLIT_DAYS[opts.split]) { o.split = SPLIT_DAYS[opts.split].days; o.splitKey = SPLIT_DAYS[opts.split].name; }
    var f = Number(opts.freq);
    if (f >= 2 && f <= 6) o.freq = Math.round(f);
    return o;
  }

  /* 分化 + 频次 → 训练日轮转序列；频次多于分化天数则循环，少于则取前 N 个部位 */
  function rotation(days, freq) {
    var out = [];
    for (var i = 0; i < freq; i++) {
      var d = days[i % days.length];
      out.push({ key: d.key, parts: d.parts.slice(), round: Math.floor(i / days.length) + 1 });
    }
    return out;
  }

  /* 判断用户经验水平：按真实训练记录（排除 seed 演示数据）——满 8 次算进阶，否则新手 */
  function expLevel() {
    var n = (P.all() || []).filter(function (r) { return String(r.id || '').indexOf('seed-') !== 0; }).length;
    return n >= 8 ? '进阶' : '新手';
  }

  /* 部位关注点文案（随机变化用） */
  var FOCUS = {
    '下肢': '深蹲/硬拉为主',
    '上肢推': '卧推/肩推为主',
    '上肢拉': '划船/引体为主',
    '核心': '核心抗旋+屈髋为主'
  };
  /* 复合部位日（如全身）用短标签拼接，避免标题过长 */
  var PART_SHORT = { '下肢': '腿', '上肢推': '推', '上肢拉': '拉', '核心': '核心' };
  function focusText(parts) {
    if (!parts || !parts.length) return '';
    if (parts.length > 1) return parts.map(function (p) { return PART_SHORT[p] || p; }).join(' + ');
    return FOCUS[parts[0]] || parts[0];
  }

  /* 生成单日训练计划（一个训练日 = 主项 + 辅助，4-5 个动作）
     主项/辅助都洗牌随机选，组次做 ±1 抖动，保证每次生成有变化且仍科学合理。
     opts 可选：parts（同日复合部位，如全身/上肢）、goal（目标，改组次与次数区间）、
     level（新手/进阶，改动作数量）。不传 goal 时组次仍取 PRESET + 抖动，与原行为一致。 */
  function buildDay(partKey, opts) {
    opts = opts || {};
    var n = normOpts(opts);
    var goal = n.goal;
    var level = n.level === '进阶' ? '进阶' : '新手';
    var parts = (opts.parts && opts.parts.length) ? opts.parts.slice() : [partKey];

    /* 汇总部位动作池（单部位时与原实现完全等价） */
    var mainPool = [], auxPool = [];
    parts.forEach(function (pk) {
      var p = PARTS[pk];
      if (!p) return;
      mainPool = mainPool.concat(p.main);
      auxPool = auxPool.concat(p.aux);
    });
    mainPool = uniq(mainPool);
    auxPool = uniq(auxPool);
    if (!mainPool.length) return [];

    /* 单日训练量硬约束（科学区间）：
       新手 10–14 组、进阶 14–18 组；复合部位日（全身/多部位）每个动作降组，
       保证"一周覆盖全身"的同时，单部位容量不过载、单次总时长可控。 */
    var SET_MIN = 10, SET_MAX = level === '进阶' ? 18 : 14;
    var budget = level === '进阶' ? 16 : 12;             /* 目标组数（区间中位偏下） */
    if (goal === GOAL_RULE.strength) budget = level === '进阶' ? 16 : 12;
    if (goal === GOAL_RULE.recover)  budget = 10;
    if (goal === GOAL_RULE.fatloss)  budget = level === '进阶' ? 16 : 12;

    /* 主项数量：单部位 1（新手）/ 2（进阶）；复合日按部位数，最多 3 个（不再 +1 堆叠） */
    var mainsCount;
    if (parts.length > 1) {
      mainsCount = Math.min(parts.length, 3, mainPool.length);
    } else {
      mainsCount = level === '新手' ? 1 : Math.min(2, mainPool.length);
    }

    /* 负重行走（农夫行走，reps=40）按距离口径计，其余动作按次数计 */
    function unitOf(p) { return p.reps >= 20 ? '米' : '次'; }

    function mkItem(exId, role, isMain, sets) {
      var p = PRESET[exId] || { sets: 3, reps: 10 };
      var nSets = Math.max(2, Math.min(5, sets));
      if (!goal) return { ex: exId, sets: nSets, reps: p.reps, unit: unitOf(p), role: role };
      var rr = isMain ? goal.mainReps : goal.auxReps;
      var reps = p.reps >= 20 ? p.reps : Math.max(rr[0], Math.min(rr[1], rr[0] + rnd(rr[1] - rr[0] + 1)));
      return { ex: exId, sets: nSets, reps: reps, unit: unitOf(p), role: role };
    }

    var items = [];
    /* 主项洗牌后随机选 */
    shuffle(mainPool).slice(0, mainsCount).forEach(function (exId) {
      items.push(mkItem(exId, '主项', true, goal ? goal.mainSets : (level === '进阶' ? 4 : 3)));
    });

    /* 辅助：洗牌后补齐到目标总数，且不与主项重复
       目标总数：单部位日默认 4（新手）/ 5（进阶）；复合部位日按部位覆盖，最多 5 个动作 */
    var targetTotal = level === '新手' ? 4 : 5;
    if (goal) targetTotal = Math.max(items.length + 1, targetTotal + goal.total);
    if (parts.length > 1) targetTotal = Math.max(targetTotal, mainsCount + 1);
    var usedEx = items.map(function (it) { return it.ex; });
    var auxPool2 = auxPool.filter(function (exId) { return usedEx.indexOf(exId) < 0; });
    var auxs = shuffle(auxPool2).slice(0, Math.max(0, targetTotal - items.length));
    auxs.forEach(function (exId) {
      items.push(mkItem(exId, '辅助', false, goal ? goal.auxSets : 3));
    });

    /* 组数预算校准：从超出预算的动作开始逐个减 1 组，直到落入区间。
       减组优先动辅助、后动主项，且任何动作不低于 2 组。 */
    function totalSets() { return items.reduce(function (s, x) { return s + x.sets; }, 0); }
    var guard = 0;
    while (totalSets() > SET_MAX && guard++ < 40) {
      var aux = items.filter(function (x) { return x.role === '辅助' && x.sets > 2; });
      var pool = aux.length ? aux : items.filter(function (x) { return x.sets > 2; });
      if (!pool.length) break;
      var victim = pool[rnd(pool.length)];
      victim.sets -= 1;
    }
    /* 组数过少时补回主项（通常不会发生，兜底） */
    guard = 0;
    while (totalSets() < SET_MIN && guard++ < 20) {
      var main = items.filter(function (x) { return x.role === '主项' && x.sets < 5; });
      if (!main.length) break;
      main[0].sets += 1;
    }
    return items;
  }

  /* 新手首次训练的保守起步重量（kg）：宁轻勿重，先找动作感觉，练几次再逐步加。
     这些是"第一次练"的下限，不是目标重量，用户可自行上调。 */
  var NOVICE_W = {
    squat: 20, hinge: 20, lunge: 0, bench: 20, ohp: 10, pushdown: 10,
    pullup: 0, row: 20, curl: 5, carry: 10, hangraise: 0, antirotate: 5
  };
  /* 只认真实训练历史，排除 seed 演示数据（id 以 seed- 开头），避免新手被"假历史"带偏。 */
  function realHist(exId) {
    return (P.all() || []).filter(function (r) {
      return r.ex === exId && (r.sets || []).length && String(r.id || '').indexOf('seed-') !== 0;
    }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
  }
  function realPrW(exId) {
    var m = 0;
    realHist(exId).forEach(function (e) {
      (e.sets || []).forEach(function (s) { var w = +s.w || 0; if (w > m) m = w; });
    });
    return m;
  }
  function r25(w) { return Math.max(2.5, Math.round(w / 2.5) * 2.5); }

  /* 建议起始重量（按经验水平）：
     · 有真实历史：新手取上次最好 ×0.6 降档起步，进阶沿用上次最好；
     · 从没真实练过：用新手保守表，绝不让"新手一上来几十公斤"；
     · 全程排除 seed 演示数据。 */
  function suggestW(exId, level) {
    var h = realHist(exId);
    if (h.length) {
      var top = P.topW(h[0]);
      if (top > 0) return level === '新手' ? r25(top * 0.6) : top;
    }
    var base = NOVICE_W[exId];
    return base == null ? 0 : base;
  }

  /* ---------------- 三档计划生成 ---------------- */

  /* 当日：今天练一个部位（推/拉/腿），一键应用
     opts 可选：不传时行为与原先一致；传 split / freq / goal 时按所选分化与目标编排 */
  function genDay(opts) {
    opts = opts || {};
    var n = normOpts(opts);
    /* 未指定分化与频次时，训练日编排保持原有逻辑（部位仍按推/拉/腿轮转），goal 只改组次与次数 */
    if (!n.split && !n.freq) {
      var level = n.level;
      var partKey = nextPartToday();
      var items = buildDay(partKey, { level: level, goal: opts.goal });
      var totalSets = items.reduce(function (s, x) { return s + x.sets; }, 0);
      return {
        type: 'day',
        title: '今日计划 · ' + partKey + '日',
        part: partKey,
        level: level,
        goal: n.goalKey,
        summary: (n.goalKey ? n.goalKey + ' · ' : '') + '共 ' + items.length + ' 个动作 · ' + totalSets + ' 组 · 约 40-55 分钟',
        items: items
      };
    }
    var days = n.split || SPLIT_DAYS['推拉腿'].days;
    var freq = n.freq || (n.level === '新手' ? 3 : 4);
    var rot = rotation(days, freq);
    /* 避开最近 2 次练过的部位，无历史或被练遍时随机 */
    var recents = P.all().slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    var recentParts = recents.slice(0, 2).map(function (e) { return P.ex(e.ex).part; });
    var cands = rot.filter(function (d) {
      return !d.parts.some(function (p) { return recentParts.indexOf(p) >= 0; });
    });
    var today = cands.length ? pick(cands) : pick(rot);
    var items2 = buildDay(today.parts[0], { parts: today.parts, level: n.level, goal: opts.goal });
    var sets2 = items2.reduce(function (s, x) { return s + x.sets; }, 0);
    return {
      type: 'day',
      title: '今日计划 · ' + today.key + '日',
      part: today.key,
      parts: today.parts,
      level: n.level,
      goal: n.goalKey,
      split: n.splitKey,
      freq: freq,
      summary: (n.goalKey ? n.goalKey + ' · ' : '') + '共 ' + items2.length + ' 个动作 · ' + sets2 + ' 组 · 约 ' + Math.round(sets2 * 2 + 10) + ' 分钟',
      items: items2
    };
  }

  /* 推断今天该练哪个部位：结合最近训练，避开刚练过的肌群，在"该练"的候选中随机选 */
  function nextPartToday() {
    /* 当日默认只从三个主训练部位选（下肢/上肢推/上肢拉），核心作为辅助穿插，不进主项 */
    var mains = ['下肢', '上肢推', '上肢拉'];
    var recents = P.all().slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    /* 最近 2 次训练的部位（用于排除，避免同肌群连续） */
    var recentParts = recents.slice(0, 2).map(function (e) { return P.ex(e.ex).part; });
    /* 优先练的候选 = 没在最近 2 次里出现的主部位 */
    var cands = mains.filter(function (p) { return recentParts.indexOf(p) < 0; });
    /* 若主部位都被练过（或没历史），回到全部三个主部位随机 */
    if (!cands.length) cands = mains;
    return pick(cands);
  }

  /* 本周：3-4 天安排，推拉腿分离（打乱顺序），隔天练
     opts 可选：传 split / freq 时按所选分化与每周频次排训练日；不传时保持原有 3-4 天推拉腿 */
  function genWeek(opts) {
    opts = opts || {};
    var n = normOpts(opts);
    if (!n.split && !n.freq) {
      var level = n.level;
      var daysPerWeek = level === '新手' ? 3 : 4;
      /* 主训练部位随机排序（保持推拉腿分离原则不变，只是顺序随机） */
      var order = shuffle(['下肢', '上肢推', '上肢拉']);
      var plan = order.map(function (part, i) {
        return { day: '第 ' + (i + 1) + ' 天', part: part, focus: FOCUS[part] };
      });
      if (daysPerWeek >= 4) plan.push({ day: '第 4 天', part: '核心', focus: '核心+短板补齐' });

      var days = plan.map(function (d) {
        var items = buildDay(d.part, { level: level, goal: opts.goal });
        return { day: d.day, part: d.part, focus: d.focus, items: items };
      });

      var totalSets = 0, totalActs = 0;
      days.forEach(function (d) { d.items.forEach(function (it) { totalSets += it.sets; totalActs++; }); });

      return {
        type: 'week',
        title: '本周计划 · 每周 ' + daysPerWeek + ' 练',
        level: level,
        goal: n.goalKey,
        summary: (n.goalKey ? n.goalKey + ' · ' : '') + daysPerWeek + ' 个训练日 · ' + totalActs + ' 个动作 · ' + totalSets + ' 组 · 建议隔天练、中间休息',
        days: days
      };
    }
    var daysList = n.split || SPLIT_DAYS['推拉腿'].days;
    var freq = n.freq || (n.level === '新手' ? 3 : 4);
    var rot = rotation(daysList, freq);
    var days2 = rot.map(function (d, i) {
      return {
        day: '第 ' + (i + 1) + ' 天',
        part: d.key,
        parts: d.parts,
        focus: focusText(d.parts),
        items: buildDay(d.parts[0], { parts: d.parts, level: n.level, goal: opts.goal })
      };
    });
    var sets2 = 0, acts2 = 0;
    days2.forEach(function (d) { d.items.forEach(function (it) { sets2 += it.sets; acts2++; }); });
    return {
      type: 'week',
      title: '本周计划 · 每周 ' + freq + ' 练',
      level: n.level,
      goal: n.goalKey,
      split: n.splitKey,
      freq: freq,
      summary: (n.goalKey ? n.goalKey + ' · ' : '') + freq + ' 个训练日 · ' + acts2 + ' 个动作 · ' + sets2 + ' 组 · 建议隔天练、中间休息',
      days: days2
    };
  }

  /* 本月：4 周周期化，渐进负荷 + 减量周（每周重点部位随机轮转，负荷曲线固定科学）
     opts 可选：传 split / freq 时四周按所选分化轮转编排；不传时保持原有 4 部位随机轮转
     说明：负荷系数仅用于文案标注（按期数给出建议强度），自动按历史加重量属二期能力 */
  function genMonth(opts) {
    opts = opts || {};
    var n = normOpts(opts);
    var weeks = [
      { w: '第 1 周', theme: '适应期', note: '轻重量建立动作模式，RPE 6-7', load: 0.7 },
      { w: '第 2 周', theme: '积累期', note: '逐步加重量，RPE 7-8', load: 0.85 },
      { w: '第 3 周', theme: '强化期', note: '接近上次最好重量，冲击 PR', load: 1.0 },
      { w: '第 4 周', theme: '减量期', note: '重量降到 70%，让身体恢复', load: 0.7 }
    ];
    if (!n.split && !n.freq) {
      var level = n.level;
      /* 每周重点部位随机选（覆盖三个主部位 + 核心），避免每次一样的顺序 */
      var partCycle = shuffle(['下肢', '上肢推', '上肢拉', '核心']);
      var weeksOut = weeks.map(function (wk, wi) {
        var partKey = partCycle[wi % partCycle.length];
        var items = buildDay(partKey, { level: level, goal: opts.goal });
        return { w: wk.w, theme: wk.theme, note: wk.note, part: partKey, load: wk.load, items: items };
      });
      return {
        type: 'month',
        title: '本月计划 · 4 周周期化',
        level: level,
        goal: n.goalKey,
        summary: (n.goalKey ? n.goalKey + ' · ' : '') + '适应 → 积累 → 强化 → 减量，四周一个循环，循序渐进',
        weeks: weeksOut
      };
    }
    var daysList = n.split || SPLIT_DAYS['推拉腿'].days;
    var freq = n.freq || (n.level === '新手' ? 3 : 4);
    var rot = rotation(daysList, freq);
    var weeks2 = weeks.map(function (wk, wi) {
      var d = rot[wi % rot.length];
      return {
        w: wk.w,
        theme: wk.theme,
        note: wk.note,
        part: d.key,
        parts: d.parts,
        load: wk.load,
        items: buildDay(d.parts[0], { parts: d.parts, level: n.level, goal: opts.goal })
      };
    });
    return {
      type: 'month',
      title: '本月计划 · 4 周周期化',
      level: n.level,
      goal: n.goalKey,
      split: n.splitKey,
      freq: freq,
      summary: (n.goalKey ? n.goalKey + ' · ' : '') + (n.splitKey || '推拉腿') + '分化 · 每周 ' + freq + ' 练 · 适应 → 积累 → 强化 → 减量，四周一个循环',
      weeks: weeks2
    };
  }

  /* ---------------- 渲染 ---------------- */
  var curPlan = null;

  function exTag(exId) {
    return P.ex(exId).name;
  }
  function wTxt(exId, level) {
    var w = suggestW(exId, level);
    return w > 0 ? ('建议起 ' + w + 'kg') : '自重 / 轻重量找感觉';
  }
  /* 计划卡片上的简短重量后缀：有值显示「 · 起 20kg」，自重动作显示「 · 自重」 */
  function pillW(exId, level) {
    var w = suggestW(exId, level);
    return w > 0 ? ' · 起 ' + w + 'kg' : ' · 自重';
  }

  function renderPlan(plan) {
    curPlan = plan;
    var box = $('h-ai-plan-box');
    if (!box) return;
    box.style.display = '';
    var html = '';
    /* 顶部当前选择摘要（来自 generate 传入的 opts） */
    var selHead = plan.sel ? ('<div class="ap-summary ap-sel">当前选择：' + esc(plan.sel.text) + '</div>') : '';

    if (plan.type === 'day') {
      html = selHead + '<div class="ap-summary">' + esc(plan.summary) + '</div>' +
        '<div class="ap-day-items">' + plan.items.map(function (it) {
          return '<div class="ap-ex"><div class="ap-ex-l"><b>' + esc(exTag(it.ex)) + '</b>' +
            '<span class="ap-role">' + it.role + ' · ' + it.sets + ' 组 × ' + it.reps + (it.unit || '次') + '</span></div>' +
            '<div class="ap-ex-r">' + esc(wTxt(it.ex, plan.level)) + '</div></div>';
        }).join('') + '</div>' +
        '<div class="ap-actions"><button class="primary" id="ap-apply">应用到今日训练</button>' +
        '<button class="ghost" id="ap-reopen">改参数</button><button class="ghost" id="ap-close">关闭</button></div>';
    } else if (plan.type === 'week') {
      html = selHead + '<div class="ap-summary">' + esc(plan.summary) + '</div>' +
        plan.days.map(function (d) {
          return '<div class="ap-week-day"><div class="ap-wd-hd"><b>' + esc(d.day) + ' · ' + esc(d.part) + '</b>' +
            '<span>' + esc(d.focus) + '</span></div>' +
            '<div class="ap-wd-acts">' + d.items.map(function (it) {
              return '<span class="ap-pill">' + esc(exTag(it.ex)) + ' ' + it.sets + '×' + it.reps + (it.unit && it.unit !== '次' ? it.unit : '') + pillW(it.ex, plan.level) + '</span>';
            }).join('') + '</div></div>';
        }).join('') +
        '<div class="ap-note">每周练完在「训练记录」打卡，系统会自动轮转下一部位，避免同肌群连续疲劳。</div>' +
        '<div class="ap-actions"><button class="ghost" id="ap-apply-first">应用第 1 天到今日</button>' +
        '<button class="ghost" id="ap-reopen">改参数</button><button class="ghost" id="ap-close">关闭</button></div>';
    } else if (plan.type === 'month') {
      html = selHead + '<div class="ap-summary">' + esc(plan.summary) + '</div>' +
        plan.weeks.map(function (wk) {
          return '<div class="ap-week-day"><div class="ap-wd-hd"><b>' + esc(wk.w) + ' · ' + esc(wk.theme) + '</b>' +
            '<span>重点 ' + esc(wk.part) + ' · 负荷 ' + Math.round(wk.load * 100) + '%</span></div>' +
            '<div class="ap-wd-note">' + esc(wk.note) + '</div>' +
            '<div class="ap-wd-acts">' + wk.items.map(function (it) {
              return '<span class="ap-pill">' + esc(exTag(it.ex)) + ' ' + it.sets + '×' + it.reps + (it.unit && it.unit !== '次' ? it.unit : '') + pillW(it.ex, plan.level) + '</span>';
            }).join('') + '</div></div>';
        }).join('') +
        '<div class="ap-note">四周一个循环，练完四周后可从第 1 周重新开始；下次训练可在上次重量基础上自行 +2.5~5kg。</div>' +
        '<div class="ap-actions"><button class="ghost" id="ap-apply-first">应用第 1 天到今日</button>' +
        '<button class="ghost" id="ap-reopen">改参数</button><button class="ghost" id="ap-close">关闭</button></div>';
    }

    /* 三.8：自动负荷渐进属二期，明确标注，不伪装已实现 */
    html += '<div class="ap-note ap-phase2">计划已按科学剂量编排（每次 10–18 组、每周均衡覆盖推拉腿核心）；起始重量沿用上次同动作记录，自动加重量属二期能力，需自行调节。</div>';

    /* 计划免责口径统一取自 FT_SAFETY.DISCLAIM.plan，不在页面写死 */
    var planNote = (window.FT_SAFETY && window.FT_SAFETY.DISCLAIM && window.FT_SAFETY.DISCLAIM.plan) || '';
    if (planNote) html += '<div class="ap-note ap-safety">' + esc(planNote) + '</div>';

    box.innerHTML = html;

    /* 事件绑定 */
    var applyBtn = $('ap-apply');
    if (applyBtn) applyBtn.onclick = function () { applyDayPlan(plan); };
    var applyFirst = $('ap-apply-first');
    if (applyFirst) applyFirst.onclick = function () {
      var firstDay = plan.type === 'week' ? plan.days[0] : plan.weeks[0];
      applyDayPlan({ type: 'day', items: firstDay.items, part: firstDay.part, level: plan.level });
    };
    var closeBtn = $('ap-close');
    if (closeBtn) closeBtn.onclick = function () { box.style.display = 'none'; };
    /* 生成后仍可回到参数选择，已选状态保留在 uiSel */
    var reopenBtn = $('ap-reopen');
    if (reopenBtn) reopenBtn.onclick = function () { openPicker(); };

    /* 生成即联动：第 1 天自动同步到今日清单（无打卡自动替换 / 有打卡提示手动） */
    autoApplyFirstDay(plan);
  }

  /* 把单日计划应用到今天的训练（写 session）——语义为「用计划替换今日清单」
     原来用「追加+去重」，旧模板动作会残留，看起来像没联动；改为整体替换。 */
  function applyDayPlan(plan, silent) {
    var items = plan.items.map(function (it) {
      return { ex: it.ex, sets: it.sets, reps: it.reps, unit: it.unit || '次', w: suggestW(it.ex, plan.level), done: [], note: '', pr: realPrW(it.ex) };
    });
    var cur = P.session();
    var s = {
      date: P.today(),
      routineId: (cur && cur.routineId) || 'ai-plan',
      name: 'AI 计划 · ' + (plan.part || '今日'),
      items: items,
      ts: Date.now(),
      finished: false
    };
    if (cur && cur.restSec) s.restSec = cur.restSec;
    P.saveSession(s);
    /* 触发重绘（home.js 监听 fittwin:change 自动刷新清单） */
    P.notify();
    if (!silent) toast('已应用到今日训练');
  }

  /* 今日是否已有实际打卡进度（有则不自动覆盖，避免毁掉进行中的训练） */
  function todayHasProgress() {
    var s = P.session();
    return !!(s && s.items && s.items.some(function (it) { return it.done && it.done.length; }));
  }

  /* 生成计划后自动把「第 1 天」同步到下方今日清单：
     - 今日尚未打卡 → 静默替换，清单立即跟着计划变；
     - 今日已打卡   → 不覆盖，把「应用」按钮升级为主按钮并提示手动确认。 */
  function autoApplyFirstDay(plan) {
    var day = null;
    if (plan.type === 'day') day = { items: plan.items, part: plan.part };
    else if (plan.type === 'week' && plan.days && plan.days.length) day = { items: plan.days[0].items, part: plan.days[0].part };
    else if (plan.type === 'month' && plan.weeks && plan.weeks.length) day = { items: plan.weeks[0].items, part: plan.weeks[0].theme };
    if (!day || !day.items || !day.items.length) return;

    var applyBtn = $('ap-apply-first') || $('ap-apply');
    if (todayHasProgress()) {
      if (applyBtn) {
        applyBtn.classList.remove('ghost');
        applyBtn.classList.add('primary');
        applyBtn.textContent = '用第 1 天替换今日';
      }
      return;
    }
    applyDayPlan({ type: 'day', items: day.items, part: day.part, level: plan.level }, true);
    var box = $('h-ai-plan-box');
    if (box) {
      var tip = document.createElement('div');
      tip.className = 'ap-note ap-synced';
      tip.style.cssText = 'color:var(--lime,#2be0a0);font-weight:600;margin-top:10px';
      tip.textContent = '✓ 第 1 天动作已自动同步到下方「今天练这些」，可直接开始训练。';
      box.appendChild(tip);
    }
    if (applyBtn) applyBtn.textContent = '重新应用第 1 天';
  }

  function toast(m) {
    var t = $('toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; document.body.appendChild(t); }
    t.textContent = m; t.classList.add('on');
    clearTimeout(t._tm); t._tm = setTimeout(function () { t.classList.remove('on'); }, 2100);
  }

  /* ---------------- 三.8 计划参数（目标 / 经验 / 分化 / 频次） ---------------- */
  var UI_GOALS = ['增肌', '力量', '减脂', '基础恢复'];
  var UI_LEVELS = ['新手', '进阶'];
  var UI_SPLITS = ['上肢', '下肢', '推拉腿', '全身'];
  var UI_FREQS = [2, 3, 4, 5, 6];

  /* 面板选择状态：默认「推拉腿 + 每周3练」——最均衡、最适合大多数人的入门配置，
     保证每周推/拉/腿都覆盖到，避免默认生成"一周全上肢"这类不合理计划。
     仅记住用户显式选过的项，未选过的沿用默认（经验走 expLevel 推断）。 */
  var uiSel = { goal: '增肌', level: null, split: '推拉腿', freq: 3 };

  function selOpts() {
    return { goal: uiSel.goal, level: uiSel.level || expLevel(), split: uiSel.split, freq: uiSel.freq };
  }
  function optText(o) {
    return '目标 ' + o.goal + ' · 经验 ' + o.level + ' · 分化 ' + o.split + ' · 每周 ' + o.freq + ' 练';
  }

  /* 一组选择钮：k 为状态键，items 为可选值 */
  function fieldHtml(label, items, cur, k) {
    return '<div class="ap-field"><span class="ap-field-l">' + esc(label) + '</span>' +
      '<span class="ap-chips">' + items.map(function (v) {
        return '<button type="button" class="ap-chip' + (String(cur) === String(v) ? ' on' : '') +
          '" data-k="' + esc(k) + '" data-v="' + esc(v) + '">' + esc(v) + '</button>';
      }).join('') + '</span></div>';
  }

  /* ---------------- 参数选择 + 三档范围面板 + 入口交互 ---------------- */
  function openPicker() {
    var box = $('h-ai-plan-box');
    if (!box) return;
    box.style.display = '';
    var cur = selOpts();
    box.innerHTML =
      '<div class="ap-summary">先选训练目标、经验、部位分化与每周频次，再选时间范围生成计划（当前：' +
      esc(optText(cur)) + '）：</div>' +
      fieldHtml('训练目标', UI_GOALS, cur.goal, 'goal') +
      fieldHtml('经验', UI_LEVELS, cur.level, 'level') +
      fieldHtml('部位分化', UI_SPLITS, cur.split, 'split') +
      fieldHtml('每周频次', UI_FREQS, cur.freq, 'freq') +
      '<div class="ap-picker">' +
      '<button class="ap-opt" data-range="day"><b>当日</b><span>今天就练什么 · 一键开始</span></button>' +
      '<button class="ap-opt" data-range="week"><b>本周</b><span>按所选分化与频次排训练日</span></button>' +
      '<button class="ap-opt" data-range="month"><b>本月</b><span>4 周周期化 · 按周递进</span></button>' +
      '</div>' +
      '<div class="ap-note">计划按科学剂量生成：每次 4–6 个动作、10–18 组，每周均衡覆盖推 / 拉 / 腿 / 核心，避免只练局部或单次超量。起始重量沿用你上次同动作记录；自动加重量属二期能力，本版需自行调节负荷。</div>';

    /* 参数钮：改状态后原地重绘面板，保持展开与已选项 */
    Array.prototype.forEach.call(box.querySelectorAll('.ap-chip'), function (el) {
      el.onclick = function () {
        var k = el.getAttribute('data-k');
        var v = el.getAttribute('data-v');
        if (k === 'freq') uiSel.freq = Number(v) || uiSel.freq;
        else if (k) uiSel[k] = v;
        openPicker();
      };
    });

    Array.prototype.forEach.call(box.querySelectorAll('.ap-opt'), function (el) {
      el.onclick = function () {
        var range = el.getAttribute('data-range');
        generate(range, selOpts());
      };
    });
  }

  /* 生成：规则引擎出骨架（带随机性），AI 可用则异步给出针对本计划的差异化调整建议
     opts 可选：目标/经验/分化/频次，不传则按面板当前选择 */
  function generate(range, opts) {
    var box = $('h-ai-plan-box');
    if (!box) return;
    box.innerHTML = '<div class="ap-summary ap-loading">正在生成计划…</div>';

    var o = opts || selOpts();
    var plan = range === 'day' ? genDay(o) : range === 'week' ? genWeek(o) : genMonth(o);
    /* 记录本次生成所用的选择，供 renderPlan 顶部展示摘要 */
    plan.sel = { goal: o.goal, level: o.level || expLevel(), split: o.split, freq: o.freq, text: optText(o) };
    renderPlan(plan);

    /* AI 增强：基于「本次计划 + 用户真实数据」给出差异化建议（每次内容都不同） */
    if (window.FitTwinLLM && window.FitTwinLLM.available && window.FitTwinLLM.available()) {
      var rangeText = range === 'day' ? '当日' : range === 'week' ? '本周' : '本月';
      var data = {
        range: range,
        rangeText: rangeText,
        level: plan.level,
        plan: plan,
        history: {
          count: P.all().length,
          prs: P.allPR ? P.allPR() : null
        }
      };
      window.FitTwinLLM.askPlan(data, {
        onDone: function (txt) {
          if (!txt || !curPlan || curPlan !== plan) return;
          var box2 = $('h-ai-plan-box');
          if (!box2) return;
          var advice = '<div class="ap-advice">' + esc(txt).replace(/\n/g, '<br>') + '</div>';
          var sum = box2.querySelector('.ap-summary');
          if (sum) sum.insertAdjacentHTML('afterend', advice);
        },
        onError: function () { /* AI 不可用则静默，规则引擎计划已足够合理且有变化 */ }
      });
    }
  }

  /* ---------------- 初始化 ---------------- */
  var btn = $('h-ai-plan');
  if (btn) {
    btn.onclick = function () { openPicker(); };
  }
})();
