/* FIT-TWIN · 三.5 AI 教练「下一次训练建议」
   ─────────────────────────────────────────────────────────────
   数据来源（全部为真实数据，不写死任何训练数据）
   · 训练记录 / PR / 组数据：static/js/personal.js（本机 SQLite，window.FT_P）
   · 恢复状态：store.js recovery()（恢复分 / ACWR / HRV / 睡眠 / 静息心率 + 数据充分性）
   · 训练目标：本页选择，存 localStorage（fittwin_ai_goal）
   · 可用器械：static/config/equipment.js 器械库 + 动作库动作目录（personal.js CAT）
   规则：
   1) 部位推荐只从「本机有真实训练记录的部位」中选，没有记录的部位不得排在前面；
   2) 重量区间只由真实记录/真实 PR 的 e1RM 反推，没有历史基准就明确写「无历史基准」，
      不按估算值硬给数字；
   3) 无任何真实记录时只输出通用科普，并标注「通用科普 · 非个性化评估」。
   ───────────────────────────────────────────────────────────── */
(function () {
  if (window.FT_COACH_NEXT) return;

  var K_GOAL = 'fittwin_ai_goal';
  var K_EQUIP = 'fittwin_ai_equip_off';
  /* 免责口径统一取自 FT_SAFETY.DISCLAIM.ai，不在页面/脚本写死 */
  function safetyText(key) {
    var S = window.FT_SAFETY;
    return (S && S.DISCLAIM && S.DISCLAIM[key]) ? S.DISCLAIM[key] : '';
  }
  var NOTE = safetyText('ai');

  var GOALS = [
    { id: 'strength', name: '力量优先', reps: [3, 5], baseSets: 4, rpe: 8 },
    { id: 'hypertrophy', name: '增肌优先', reps: [8, 12], baseSets: 4, rpe: 8 },
    { id: 'cut', name: '减脂与体能', reps: [12, 15], baseSets: 3, rpe: 7.5 },
    { id: 'health', name: '综合健康', reps: [6, 10], baseSets: 3, rpe: 7 }
  ];

  var PART_ORDER = ['下肢', '上肢推', '上肢拉', '核心'];

  function ls(k, def) {
    try { var v = localStorage.getItem(k); return v == null ? def : v; } catch (e) { return def; }
  }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function goalOf(id) {
    for (var i = 0; i < GOALS.length; i++) if (GOALS[i].id === id) return GOALS[i];
    return GOALS[1];
  }
  function round25(w) { return Math.max(0, Math.round(w / 2.5) * 2.5); }
  function p1(v) { return (Math.round(v * 10) / 10).toFixed(1); }

  /* 日期差（今天 - d），返回整数天 */
  function dayGap(dstr) {
    if (!dstr) return null;
    var d = new Date(String(dstr).slice(0, 10) + 'T00:00:00');
    if (isNaN(d.getTime())) return null;
    var t = new Date(); t.setHours(0, 0, 0, 0);
    return Math.max(0, Math.round((t - d) / 86400000));
  }
  function gapText(g) {
    if (g == null) return '无记录';
    if (g <= 0) return '今天';
    if (g === 1) return '昨天';
    return g + ' 天前';
  }

  /* 器械库登记的器械标签 → 动作目录里可用的器械 */
  function equipPool() {
    var cfg = window.FT_EQUIP_CONFIG || { cats: {} };
    var tags = [], seen = {};
    Object.keys(cfg.cats || {}).forEach(function (k) {
      var c = cfg.cats[k];
      (c.equipTags || []).forEach(function (t) { if (!seen[t]) { seen[t] = 1; tags.push(t); } });
    });
    /* 动作目录中出现、但器械库未登记的器械（如单杠、绳索），单独标注，默认关闭 */
    var P = window.FT_P;
    var extra = [];
    if (P && P.CAT) {
      P.CAT.forEach(function (a) {
        if (a.equip && !seen[a.equip] && extra.indexOf(a.equip) < 0) extra.push(a.equip);
      });
    }
    return { registered: tags, extra: extra };
  }

  function equipOff() {
    var raw = ls(K_EQUIP, '');
    return raw ? raw.split(',') : [];
  }
  function isEquipOn(tag, pool) {
    var off = equipOff();
    if (off.indexOf(tag) >= 0) return false;
    if (pool.registered.indexOf(tag) >= 0) return true;
    /* 未登记器械默认关闭，需用户手动打开 */
    return off.indexOf('-' + tag) >= 0;   /* '-' 前缀表示未登记器械被显式启用 */
  }

  /* 部位统计：只统计真实组记录（sets 有内容） */
  function partStat() {
    var P = window.FT_P;
    var out = {};
    PART_ORDER.forEach(function (p) { out[p] = { part: p, hasRec: false, last: '', gap: null, vol7: 0, vol28: 0, days28: 0, sets28: 0, acts: [] }; });
    if (!P || !P.all) return out;
    var d7 = P.daysAgo(7), d28 = P.daysAgo(28);
    var dates28 = {};
    P.all().forEach(function (e) {
      if (!(e.sets || []).length) return;
      var act = P.ex(e.ex);
      var part = (act && act.part) || '其他';
      if (!out[part]) out[part] = { part: part, hasRec: false, last: '', gap: null, vol7: 0, vol28: 0, days28: 0, sets28: 0, acts: [] };
      var s = out[part];
      s.hasRec = true;
      if (e.date > s.last) s.last = e.date;
      var v = P.volOf(e);
      if (e.date >= d7) s.vol7 += v;
      if (e.date >= d28) {
        s.vol28 += v;
        s.sets28 += (e.sets || []).length;
        dates28[part + '|' + e.date] = 1;
        if (s.acts.indexOf(e.ex) < 0) s.acts.push(e.ex);
      }
    });
    PART_ORDER.forEach(function (p) {
      var s = out[p];
      s.gap = dayGap(s.last);
      s.days28 = Object.keys(dates28).filter(function (k) { return k.indexOf(p + '|') === 0; }).length;
    });
    return out;
  }

  /* 选部位：有真实记录的部位才有资格；记录越久没练越优先，其次近 7 天容量少的优先。
     无记录部位只作为「备选说明」，绝不排在真实记录部位前面。 */
  function pickPart(stat) {
    var cands = PART_ORDER.map(function (p) { return stat[p]; }).filter(function (s) { return s && s.hasRec; });
    if (!cands.length) return null;
    cands.sort(function (a, b) {
      var ga = a.gap == null ? 999 : a.gap, gb = b.gap == null ? 999 : b.gap;
      if (gb !== ga) return gb - ga;              /* 越久没练越优先 */
      if (a.vol7 !== b.vol7) return a.vol7 - b.vol7;
      return 0;
    });
    return cands[0];
  }

  /* 部位内动作排序：有真实记录的 → 主项 → 其他 */
  var MAIN = { squat: 1, hinge: 1, bench: 1, ohp: 1, pullup: 1, row: 1 };

  function actionsOfPart(part, pool, stat) {
    var P = window.FT_P;
    if (!P || !P.CAT) return [];
    var recActs = (stat && stat[part] && stat[part].acts) ? stat[part].acts : [];
    return P.CAT.filter(function (a) { return a.part === part; })
      .filter(function (a) { return isEquipOn(a.equip, pool); })
      .sort(function (a, b) {
        var ra = recActs.indexOf(a.id) >= 0 ? 1 : 0, rb = recActs.indexOf(b.id) >= 0 ? 1 : 0;
        if (rb !== ra) return rb - ra;
        return (MAIN[b.id] || 0) - (MAIN[a.id] || 0);
      });
  }

  /* 重量区间：由 e1RM 与目标次数 / RPE 反推（Epley） */
  function weightRange(e1rm, reps, rpe) {
    if (!e1rm || !reps) return null;
    var hiRep = reps[1] + (10 - rpe);
    var loRep = reps[0] + (10 - rpe - 1);
    var lo = e1rm / (1 + hiRep / 30);
    var hi = e1rm / (1 + Math.max(1, loRep) / 30);
    var r = { lo: round25(lo), hi: round25(hi) };
    if (!r.lo || !r.hi) return null;
    if (r.lo > r.hi) { var t = r.lo; r.lo = r.hi; r.hi = t; }
    return r;
  }
  function e1rmOf(w, r) { return (+w || 0) * (1 + (+r || 0) / 30); }

  function buildAction(a, g, rc) {
    var P = window.FT_P;
    var pr = (P.prOf ? P.prOf(a.id) : null) || { w: 0, e1rm: 0 };
    var last = (P.lastOf ? P.lastOf(a.id) : null) || null;

    var lastTop = 0, lastRpe = 0, lastDate = '', lastSets = [];
    if (last) {
      lastDate = last.date || '';
      lastSets = (last.sets || []).map(function (x) { return { w: +x.w || 0, r: +x.r || 0, rpe: +x.rpe || 0 }; });
      lastSets.forEach(function (x) { if (x.w > lastTop) lastTop = x.w; });
      var rp = lastSets.filter(function (x) { return x.rpe > 0; }).map(function (x) { return x.rpe; });
      lastRpe = rp.length ? rp.reduce(function (s, v) { return s + v; }, 0) / rp.length : 0;
    }
    var hasHist = !!(last && lastSets.length);

    /* 真实 1RM 基准：优先真实 PR 的 e1RM，其次最近一次记录按 Epley 反推，两者取大 */
    var prE = +pr.e1rm || 0;
    var lastE = 0;
    lastSets.forEach(function (x) { if (x.w && x.r) lastE = Math.max(lastE, e1rmOf(x.w, x.r)); });
    var baseE = Math.max(prE, lastE);

    /* 目标 RPE 随恢复状态下调（恢复数据不可用时不下调，也不假装精确） */
    var tRpe = g.rpe;
    var down = [];
    if (rc.hasScore) {
      if (rc.score < 65 && rc.score >= 50) { tRpe = Math.min(tRpe, 6.5); down.push('恢复分 ' + rc.score); }
      if (rc.score < 50) { tRpe = Math.min(tRpe, 6); down.push('恢复分 ' + rc.score); }
    }
    if (rc.acwrValid && rc.acwr > 1.3) { tRpe = Math.min(tRpe, 7); down.push('ACWR ' + rc.acwr.toFixed(2)); }

    /* 组数：目标基准 − 恢复/负荷惩罚 */
    var sets = g.baseSets;
    if (!MAIN[a.id]) sets = Math.max(2, sets - 1);
    if (rc.hasScore && rc.score < 65) sets -= 1;
    if (rc.acwrValid && rc.acwr > 1.3) sets -= 1;
    if (lastRpe >= 9.2) sets -= 1;
    if (!hasHist) sets = Math.min(sets, 3);          /* 无历史基准时先做少量组确认动作 */
    sets = Math.max(2, Math.min(5, sets));

    var why = [], range = null, factor = 1;

    if (a.bw && !a.w) {
      /* 纯自重动作：不编造重量 */
      why.push('自重动作以次数与总次数进步，不设绝对重量');
    } else if (hasHist) {
      if (lastRpe >= 9) { factor = 0.925; why.push('上次 ' + lastDate + ' 该动作 RPE ' + p1(lastRpe) + '，接近力竭，本次按 −7.5% 起步'); }
      else if (lastRpe > 0 && lastRpe <= 7) { factor = 1.025; why.push('上次 ' + lastDate + ' 该动作 RPE ' + p1(lastRpe) + '，仍有留力，本次可 +2.5%'); }
      else if (lastRpe > 0) { why.push('上次 ' + lastDate + ' 该动作 RPE ' + p1(lastRpe) + '，负荷维持上次水平'); }
      else { why.push('上次 ' + lastDate + ' 该动作未记录 RPE，按上次实际重量维持'); }
      why.push('基准来自真实记录：' + lastTop + ' kg × ' + (lastSets[0] ? lastSets[0].r : '?') + ' 次推得 e1RM ' + Math.round(baseE) + ' kg' + (prE ? '（含真实 PR ' + Math.round(pr.w) + ' kg）' : ''));
      range = weightRange(baseE * factor, g.reps, tRpe);
      if (!range && lastTop) {
        /* 无 e1RM 时至少给出「上次重量 ±2.5 kg」的可执行区间，来源仍是真实记录 */
        range = { lo: round25(lastTop - 2.5), hi: round25(lastTop) };
        why.push('e1RM 数据不足，重量区间直接取上次真实重量 ' + lastTop + ' kg 上下浮动 2.5 kg');
      }
    } else {
      range = null;
      why.push('该动作本机无历史记录，不按估算值给重量：用能完成 ' + g.reps[0] + '–' + g.reps[1] + ' 次并留 2–3 次余力的重量起步');
    }
    if (down.length) why.push('已按恢复状态下调强度（' + down.join('、') + '）');
    if (!hasHist) why.push('无历史基准，先 ' + sets + ' 组确认动作质量，下次再进入渐进超负荷');

    return {
      id: a.id, name: a.name, part: a.part, equip: a.equip, mode: a.mode,
      sets: sets, reps: g.reps, rpe: tRpe, range: range, bw: !!(a.bw && !a.w),
      hasHist: hasHist, lastTop: lastTop, lastRpe: lastRpe, lastDate: lastDate,
      baseE: Math.round(baseE), why: why
    };
  }

  /* 动作副标题：名称里已含模式词（如「杠铃深蹲」含「蹲」）时不重复显示模式 */
  function metaOf(a) {
    var bits = [];
    if (a.mode && a.name.indexOf(a.mode) < 0) bits.push(a.mode);
    if (a.equip) bits.push(a.equip);
    return bits.join(' · ');
  }

  /* 同部位训练间隔 ≥48h：给出可执行的最早日期，而不是让用户自己算 */
  function whenText(lastDate) {
    if (!lastDate) return '';
    var d = new Date(String(lastDate).slice(0, 10) + 'T00:00:00');
    if (isNaN(d.getTime())) return '';
    d.setDate(d.getDate() + 2);
    var t = new Date(); t.setHours(0, 0, 0, 0);
    var y = d.getFullYear(), mo = ('0' + (d.getMonth() + 1)).slice(-2), da = ('0' + d.getDate()).slice(-2);
    var ds = y + '-' + mo + '-' + da;
    if (d <= t) return '建议执行：今天或明天即可（上次该部位训练已超过 48 小时）';
    return '建议执行：' + ds + ' 或之后（该部位需 ≥48 小时恢复间隔）';
  }

  function planHtml(plan) {
    var h = '';
    h += '<div class="nx-head"><span class="nx-part">' + esc(plan.part) + '</span>' +
         '<span class="nx-goal">' + esc(plan.goal.name) + '</span>' +
         '<span class="nx-flag ' + plan.flagCls + '">' + esc(plan.flag) + '</span>' +
         '<span class="nx-meta">' + esc(plan.meta) + '</span></div>' +
         (plan.when ? '<div class="nx-when">' + esc(plan.when) + '</div>' : '');

    if (plan.actions.length) {
      h += '<div class="nx-list">';
      plan.actions.forEach(function (a) {
        var wTxt;
        if (a.bw) wTxt = '自重';
        else if (a.range) wTxt = a.range.lo + '–' + a.range.hi + ' kg';
        else wTxt = '无历史基准';
        h += '<div class="nx-act">' +
             '<b>' + esc(a.name) + '<em>' + esc(metaOf(a)) + '</em></b>' +
             '<span><i>组数</i>' + a.sets + ' 组</span>' +
             '<span><i>次数 / 重量</i>' + a.reps[0] + '–' + a.reps[1] + ' 次 · ' + wTxt + '</span>' +
             '<span><i>RPE</i>' + p1(a.rpe) + '</span>' +
             '</div>';
        if (a.why.length) {
          h += '<ul class="nx-why">';
          a.why.forEach(function (w) { h += '<li>' + esc(w) + '</li>'; });
          h += '</ul>';
        }
      });
      h += '</div>';
    } else {
      h += '<div class="nx-note">该部位的动作在当前可用器械下无法安排（器械均被关闭或未登记），请在下方打开可用器械。</div>';
    }

    if (plan.alt) h += '<div class="nx-alt">' + esc(plan.alt) + '</div>';
    if (plan.warn) h += '<div class="nx-warn">' + esc(plan.warn) + '</div>';

    h += '<div class="nx-basis"><div class="nx-sec">负荷与数据依据</div><div class="nx-sci">';
    plan.basis.forEach(function (b) { h += '<div>' + b + '</div>'; });
    h += '</div></div>';
    return h;
  }

  function ctlHtml(goalId, pool) {
    var h = '<div class="nx-sec">训练目标</div><div class="dt-acts">';
    GOALS.forEach(function (g) {
      h += '<button type="button" class="dt-act nx-goal-btn' + (g.id === goalId ? ' on' : '') +
           '" data-goal="' + g.id + '"><b>' + esc(g.name) + '<em>' + g.reps[0] + '–' + g.reps[1] + ' 次 · RPE ' + g.rpe + '</em></b></button>';
    });
    h += '</div>';

    h += '<div class="nx-sec">可用器械<em class="nx-src">取自器械库 · 动作库</em></div><div class="dt-muscles">';
    pool.registered.forEach(function (t) {
      var on = isEquipOn(t, pool);
      h += '<button type="button" class="mus-chip nx-eq' + (on ? ' main' : '') + '" data-eq="' + esc(t) + '">' + esc(t) + '</button>';
    });
    pool.extra.forEach(function (t) {
      var on = isEquipOn(t, pool);
      h += '<button type="button" class="mus-chip nx-eq' + (on ? ' main' : '') + '" data-eq="' + esc(t) + '" title="器械库未登记，需确认场馆是否有该器械">' + esc(t) + ' · 未登记</button>';
    });
    h += '</div>';
    h += '<div class="nx-note">器械库未登记的器械默认关闭，打开后才会参与动作推荐。</div>';
    return h;
  }

  /* 无真实记录：只给通用科普 */
  function sciHtml() {
    return '<div class="nx-head"><span class="nx-part">通用科普</span>' +
           '<span class="nx-goal" style="color:#E3B26B;border-color:rgba(227,178,107,.45);background:rgba(227,178,107,.1)">非个性化评估</span>' +
           '</div>' +
           '<div class="nx-note">本机还没有真实训练记录，以下内容为通用训练常识，不是针对你的个性化评估，不给部位/重量/组数的个性化结论。完成一次今日训练后，这里会基于真实记录、PR 与恢复数据给出下一次训练建议。</div>' +
           '<div class="nx-sci">' +
           '<div><b>训练频率</b>：同一肌群每周 2 次左右、间隔 48 小时以上，是多数人可恢复的节奏。</div>' +
           '<div><b>组数与次数</b>：力量目标常用 3–5 组 × 3–5 次；增肌常用 3–4 组 × 8–12 次；耐力/减脂常用 2–3 组 × 12–15 次。</div>' +
           '<div><b>RPE 自评</b>：RPE 10 表示力竭；训练组通常留在 RPE 7–8，即还能再做 2–3 次。</div>' +
           '<div><b>渐进超负荷</b>：动作与次数达标后，先加 2.5 kg 或加 1 组，不要同时加重量和加次数。</div>' +
           '<div><b>恢复指标</b>：静息心率、HRV、睡眠时长连续几天变差时，优先减量而不是硬顶。</div>' +
           '</div>' +
           '<div class="nx-note nx-foot">' + NOTE + '</div>';
  }

  function rcOf() {
    var FT = window.FitTwin || window.FT, rv = null;   /* store.js 全局为 window.FitTwin */
    try { rv = (FT && FT.recovery) ? FT.recovery() : null; } catch (e) { rv = null; }
    var o = { hasScore: !!(rv && typeof rv.score === 'number' && rv.score > 0), score: 0, level: '未知', acwr: 0, acwrValid: false, avgRpe: 0 };
    if (o.hasScore) {
      o.score = rv.score; o.level = rv.level || '未知';
      o.acwr = +rv.acwr || 0;
      o.acwrValid = !!rv.acwrValid;
      o.avgRpe = +rv.avgRpe || 0;
      o.bodyDate = rv.bodyDate || null;
      o.bodyAge = (rv.bodyAge == null ? null : rv.bodyAge);
      o.bodyFresh = !!rv.bodyFresh;
      o.trainDays28 = rv.trainDays28 || 0;
    }
    return o;
  }

  function build() {
    var P = window.FT_P, FT = window.FitTwin || window.FT;
    var body = document.getElementById('next-body');
    var src = document.getElementById('next-src');
    if (!body) return;
    /* 免责口径来自 FT_SAFETY.DISCLAIM.ai */
    var nnote = document.getElementById('next-note');
    if (nnote) nnote.textContent = safetyText('ai');
    /* 依赖未就绪时不渲染、也不打 data-cn 标记，交给 guard 轮询重试（避免恢复分显示成 0/未知） */
    if (!P || !P.all || !FT) return;

    var goalId = ls(K_GOAL, 'hypertrophy');
    var g = goalOf(goalId);
    var pool = equipPool();
    var ctl = ctlHtml(goalId, pool);

    var recs = P.all().filter(function (e) { return (e.sets || []).length; });
    var hasReal = recs.length > 0;

    if (!hasReal) {
      if (src) src.textContent = '通用科普 · 无真实记录';
      body.innerHTML = ctl + '<div class="nx-sec">下一次训练建议</div>' + sciHtml();
      bindCtl(body);
      return;
    }

    var rc = rcOf();
    var stat = partStat();
    var picked = pickPart(stat);
    if (!picked) {
      if (src) src.textContent = '通用科普 · 无真实记录';
      body.innerHTML = ctl + '<div class="nx-sec">下一次训练建议</div>' + sciHtml();
      bindCtl(body);
      return;
    }

    var acts = actionsOfPart(picked.part, pool, stat).slice(0, 4);
    if (src) src.textContent = '基于真实记录 · ' + recs.length + ' 条';

    var plan = { part: picked.part, goal: g, actions: [], basis: [], warn: '', alt: '', meta: '', flag: '', flagCls: '' };

    /* 头部信息：真实上次训练日期 + 距今 + 近 7 天容量 */
    plan.meta = '上次训练 ' + picked.last + '（' + gapText(picked.gap) + '）· 近 7 天容量 ' + Math.round(picked.vol7) + ' kg · 近 28 天 ' + picked.days28 + ' 个训练日';
    plan.when = whenText(picked.last);

    acts.forEach(function (a) {
      /* 力量目标只对主项用低次数区间，哑铃/自重等辅助动作放宽到 6–10 次，避免逼出不可执行的重量 */
      var gUse = (g.id === 'strength' && !MAIN[a.id])
        ? { id: g.id, name: g.name, reps: [6, 10], baseSets: g.baseSets, rpe: g.rpe }
        : g;
      plan.actions.push(buildAction(a, gUse, rc));
    });

    /* 数据充分性标签 */
    var histCount = plan.actions.filter(function (a) { return a.hasHist; }).length;
    var partial = [];
    if (histCount === 0) partial.push('推荐动作均无历史基准');
    else if (histCount < plan.actions.length) partial.push('部分动作无历史基准');
    if (!rc.hasScore) partial.push('恢复数据不可用');
    else if (!rc.acwrValid) partial.push('ACWR 数据不足');
    if (rc.hasScore && rc.bodyAge != null && !rc.bodyFresh) partial.push('身体数据已 ' + rc.bodyAge + ' 天未更新');

    if (histCount === 0) { plan.flag = '通用起步建议 · 无历史基准'; plan.flagCls = 'is-warn'; }
    else if (partial.length) { plan.flag = '部分个性化'; plan.flagCls = 'is-part'; }
    else { plan.flag = '个性化建议'; plan.flagCls = 'is-full'; }

    /* 降低强度提醒 */
    var warns = [];
    if (rc.hasScore && rc.score < 65) {
      warns.push('恢复分 ' + rc.score + '（' + rc.level + '）：本次按降强度执行，主项 RPE 不超过 ' + p1(Math.min(6.5, g.rpe)) + '，出现关节疼痛立即停止');
    }
    if (rc.acwrValid && rc.acwr > 1.3) {
      warns.push('ACWR ' + rc.acwr.toFixed(2) + ' 高于 1.3：本周剩余训练优先降容量（组数 −1），暂不冲新重量');
    }
    if (picked.gap != null && picked.gap < 2) {
      warns.push('该部位 ' + gapText(picked.gap) + '刚完成 ' + picked.sets28 + ' 组训练，同一动作模式建议间隔 ≥48 小时；本次方案适合作为下一个同部位训练日的安排，不建议今天重复');
    }
    if (rc.hasScore && rc.bodyAge != null && !rc.bodyFresh) {
      warns.push('身体数据截至 ' + rc.bodyDate + '（已 ' + rc.bodyAge + ' 天未更新），恢复判断依据偏旧，建议补录今天的体重/HRV/睡眠后再看强度');
    }
    if (rc.hasScore && rc.avgRpe >= 8.5) {
      warns.push('近 28 天平均 RPE ' + p1(rc.avgRpe) + ' 偏高：建议至少安排 1 天完全休息或低强度有氧');
    }
    /* 器械关闭导致有真实记录的动作被排除时，必须说明，不能让用户以为本机没数据 */
    var shownIds = acts.map(function (a) { return a.id; });
    var blocked = [];
    if (P.CAT) {
      P.CAT.forEach(function (a) {
        if (a.part !== picked.part) return;
        if (shownIds.indexOf(a.id) >= 0) return;
        if (stat[picked.part].acts.indexOf(a.id) < 0) return;
        if (!isEquipOn(a.equip, pool)) blocked.push(a.name + '（' + a.equip + '）');
      });
    }
    if (blocked.length) warns.unshift('已关闭的器械使本机有记录的动作无法安排：' + blocked.join('、') + '；需要时在下方重新打开对应器械');

    plan.warn = warns.join('；');

    /* 备选：若主推部位刚练过，给出未训练部位的如实说明（不编造重量） */
    var rest = PART_ORDER.filter(function (p) { return stat[p] && !stat[p].hasRec; });
    if (picked.gap != null && picked.gap < 2 && rest.length) {
      plan.alt = '若今天仍要训练：本机暂无「' + rest.join('、') + '」的真实记录，这些部位只能给通用起步建议（部位与动作可参考，重量请按能完成目标次数并留 2–3 次余力自选），不冒充个性化评估。';
    }

    /* 数据依据 */
    var prCnt = (P.allPR ? P.allPR().length : 0);
    plan.basis.push('<b>训练记录</b>：本机 SQLite 共 ' + recs.length + ' 条带组数记录，本次推荐的全部判断均来自这些记录，不使用演示数据。');
    plan.basis.push('<b>个人纪录</b>：本机真实 PR ' + prCnt + ' 项；重量区间由真实记录/PR 的 e1RM（Epley）与目标次数/RPE 反推，不填估算值。');
    if (rc.hasScore) {
      plan.basis.push('<b>恢复状态</b>：恢复分 ' + rc.score + '（' + rc.level + '）· ' +
        (rc.acwrValid ? ('ACWR ' + rc.acwr.toFixed(2)) : ('近 28 天仅 ' + rc.trainDays28 + ' 个训练日，ACWR 数据不足，不参与强度判断')) +
        ' · 身体数据 ' + (rc.bodyDate || '无') + (rc.bodyAge != null ? ('（' + rc.bodyAge + ' 天前）') : '') + '。');
    } else {
      plan.basis.push('<b>恢复状态</b>：未取到恢复数据，本次不做基于恢复分的降强度处理，仅按真实训练记录安排。');
    }
    plan.basis.push('<b>训练目标</b>：' + esc(g.name) + '（' + g.reps[0] + '–' + g.reps[1] + ' 次，基准 ' + g.baseSets + ' 组，基准 RPE ' + g.rpe + '）。');
    plan.basis.push('<b>可用器械</b>：' + esc(availableText(pool)) + '；动作全部取自动作库动作目录，器械对应关系取自器械库。');

    body.innerHTML = ctl + '<div class="nx-sec">下一次训练建议</div>' + planHtml(plan) +
      '<div class="nx-note nx-foot">' + NOTE + '</div>';
    bindCtl(body);
  }

  function availableText(pool) {
    var on = [];
    pool.registered.concat(pool.extra).forEach(function (t) { if (isEquipOn(t, pool)) on.push(t); });
    return on.length ? on.join('、') : '无（全部关闭）';
  }

  function bindCtl(scope) {
    Array.prototype.forEach.call(scope.querySelectorAll('.nx-goal-btn'), function (btn) {
      btn.addEventListener('click', function () {
        lsSet(K_GOAL, btn.getAttribute('data-goal'));
        build();
      });
    });
    Array.prototype.forEach.call(scope.querySelectorAll('.nx-eq'), function (btn) {
      btn.addEventListener('click', function () {
        var tag = btn.getAttribute('data-eq');
        var pool = equipPool();
        var isExtra = pool.extra.indexOf(tag) >= 0;
        var off = equipOff();
        var key = isExtra ? ('-' + tag) : tag;
        var idx = off.indexOf(key);
        if (idx >= 0) off.splice(idx, 1);
        else off.push(key);
        lsSet(K_EQUIP, off.join(','));
        build();
      });
    });
  }

  function refresh() { build(); }

  window.FT_COACH_NEXT = { refresh: refresh, GOALS: GOALS, rebuild: function () { build(); } };

  /* 视图由 shell.js 动态注入，用轮询守护首次渲染；渲染后标记 data-cn 避免重复重建 */
  function guard() {
    var body = document.getElementById('next-body');
    if (!body) return;
    if (body.getAttribute('data-cn') === '1') return;
    if (!window.FT_P || !(window.FitTwin || window.FT)) return;      /* 依赖未就绪，下一轮再试 */
    try { build(); body.setAttribute('data-cn', '1'); } catch (e) { }
  }
  setInterval(guard, 400);
  guard();
  window.addEventListener('hashchange', function () { var b = document.getElementById('next-body'); if (b) b.removeAttribute('data-cn'); setTimeout(guard, 80); });
  /* 训练记录/恢复数据刷新后（保存训练、切换动作）重新计算 */
  window.addEventListener('fittwin:change', function () { build(); });
  window.addEventListener('storage', function (e) { if (e && e.key === 'fittwin_log_focus') return; build(); });
})();
