/* ============================================================
   FIT-TWIN · 周期化计划编排  plan.js
   周期模板 → 周强度曲线 → 逐日任务编排 → 甘特视图 → 下发
   负荷口径与移动端 / 分析视图同源：AU = 时长 × RPE × 种类加权 × 1.5
   ============================================================ */
(function () {
  'use strict';

  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };

  /* ---------- 运动员档案（与教练后台名册同源） ---------- */
  var ATHLETES = [
    { id: 'a4', name: '张一凡', level: '高级', squat: 180, bench: 112, dead: 220 },
    { id: 'a1', name: '王志强', level: '高级', squat: 200, bench: 130, dead: 245 },
    { id: 'a2', name: '陈梦琪', level: '中级', squat: 120, bench: 62,  dead: 150 },
    { id: 'a3', name: '李思远', level: '中级', squat: 145, bench: 90,  dead: 180 },
    { id: 'a5', name: '赵晓峰', level: '中级', squat: 155, bench: 95,  dead: 195 },
    { id: 'a6', name: '周子墨', level: '初级', squat: 100, bench: 60,  dead: 130 },
    { id: 'a7', name: '吴天昊', level: '高级', squat: 190, bench: 118, dead: 230 },
    { id: 'a8', name: '林书妍', level: '初级', squat: 85,  bench: 42,  dead: 110 }
  ];

  /* ---------- 训练模块 ---------- */
  var MODULES = {
    lower:   { name: '下肢力量', act: '杠铃深蹲 5×5',        cat: 'strength',  f: 1.00, dur: 70, main: true,  lift: 'squat' },
    lower2:  { name: '下肢变式', act: '罗马尼亚硬拉 3×8',    cat: 'strength',  f: 1.00, dur: 60, main: false, lift: 'dead'  },
    upperP:  { name: '上肢推',   act: '卧推 5×5 / 站姿推举', cat: 'strength',  f: 1.00, dur: 60, main: true,  lift: 'bench' },
    upperL:  { name: '上肢拉',   act: '引体 4×8 / 杠铃划船', cat: 'strength',  f: 1.00, dur: 55, main: false, lift: 'bench' },
    cond:    { name: '有氧耐力', act: 'Z2 跑 8km / 功率车',  cat: 'endurance', f: 1.00, dur: 45, main: false, lift: null },
    hiit:    { name: '代谢冲刺', act: '划船机 30s/30s ×12',  cat: 'hiit',      f: 1.15, dur: 30, main: false, lift: null },
    mob:     { name: '康复活动度', act: '髋踝活动度 / 泡沫轴', cat: 'mobility',  f: 0.60, dur: 25, main: false, lift: null },
    skill:   { name: '专项技能', act: '技术打磨 / 视频复盘',  cat: 'skill',     f: 1.00, dur: 40, main: false, lift: null }
  };

  /* ---------- 周期模板：周强度曲线（%1RM / %HRmax 强度指标） ---------- */
  var PRESETS = {
    linear: {
      name: '线性周期',
      note: '强度逐周线性递增，末周减量',
      4: [78, 84, 90, 62],
      6: [76, 81, 86, 90, 94, 60],
      8: [74, 78, 82, 86, 90, 94, 97, 55]
    },
    wave: {
      name: '波浪周期',
      note: '高低交替，每周一个波动峰谷',
      4: [88, 70, 92, 65],
      6: [88, 70, 92, 68, 95, 62],
      8: [88, 70, 92, 68, 95, 72, 97, 60]
    },
    block: {
      name: '块状周期',
      note: '积累—转化—实现，末端卸载',
      4: [82, 86, 94, 60],
      6: [80, 84, 88, 92, 96, 58],
      8: [78, 82, 86, 90, 94, 96, 98, 56]
    }
  };

  var DAY_NAMES = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
  var DAY_SHORT = ['一', '二', '三', '四', '五', '六', '日'];

  /* 训练日排布模板：按选中的训练日顺序轮转 */
  var PATTERNS = [
    ['lower', 'mob'],
    ['upperP', 'upperL'],
    ['lower2', 'hiit'],
    ['cond', 'skill'],
    ['lower', 'upperP'],
    ['cond', 'mob']
  ];

  /* ---------- 状态 ---------- */
  var state = {
    ath: 'a4',
    tpl: 'linear',
    weeks: 8,
    start: new Date(),
    days: [0, 2, 4, 5],   // 周一 / 周三 / 周五 / 周六
    curve: [],
    plan: [],             // [{w, pct, week:{au, tasks:[]}}]
    sel: null,            // {w, day, idx}
    baselineAu: 4200       // 真实数据基线（来自 store）
  };

  /* ---------- 工具 ---------- */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function md(d) { return pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function ymd(d) { return d.getFullYear() + '-' + md(d); }
  function addDays(d, n) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; }
  function ath() { return ATHLETES.filter(function (a) { return a.id === state.ath; })[0]; }
  function toast(msg) {
    var t = $('#toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('on'); }, 1900);
  }

  /* 强度 → 颜色 */
  function pctColor(p, cat) {
    if (cat === 'mobility') return '#4A5551';
    if (p <= 70) return '#4A5551';
    if (p <= 80) return '#2BF0B4';
    if (p <= 88) return '#6BFFD0';
    if (p <= 95) return '#FFA63D';
    return '#FF4D4D';
  }

  /* 单任务负荷 */
  function taskAu(dur, rpe, cat) {
    var f = 1.0;
    Object.keys(MODULES).forEach(function (k) { if (MODULES[k].cat === cat) f = MODULES[k].f; });
    return Math.round(dur * rpe * f * 1.5);
  }

  /* ---------- 生成周期 ---------- */
  function resetCurve() {
    var p = PRESETS[state.tpl];
    state.curve = (p[state.weeks] || p[8]).slice();
  }

  function generate() {
    var p = PRESETS[state.tpl];
    state.plan = [];
    for (var w = 0; w < state.weeks; w++) {
      var weekPct = state.curve[w] || 80;
      var tasks = [];
      state.days.forEach(function (dayIdx, k) {
        var pattern = PATTERNS[k % PATTERNS.length];
        pattern.forEach(function (mk, mi) {
          var m = MODULES[mk];
          /* 主项承接周强度，辅助项下调 6 个百分点；活动度固定低强度 */
          var pct = m.cat === 'mobility' ? 45 : clamp(weekPct - (mi > 0 ? 6 : 0), 40, 105);
          var rpe = clamp(Math.round(pct / 10), 4, 10);
          var dur = Math.round(m.dur * (0.82 + pct / 420));
          tasks.push({
            w: w, day: dayIdx, mod: mk, name: m.name, act: m.act,
            cat: m.cat, main: m.main, pct: pct, rpe: rpe, dur: dur,
            au: taskAu(dur, rpe, m.cat), lift: m.lift
          });
        });
      });
      var au = tasks.reduce(function (s, t) { return s + t.au; }, 0);
      state.plan.push({ w: w, pct: weekPct, au: au, tasks: tasks, deload: weekPct <= 65 });
    }
    state.sel = null;
  }

  /* 周 ACWR：本周负荷 / 前 4 周均值（首周用真实数据基线） */
  function weekAcwr(i) {
    var cur = state.plan[i].au;
    if (i === 0) return state.baselineAu > 0 ? +(cur / state.baselineAu).toFixed(2) : 0;
    var from = Math.max(0, i - 4);
    var prev = state.plan.slice(from, i);
    var avg = prev.reduce(function (s, p) { return s + p.au; }, 0) / prev.length;
    return avg > 0 ? +(cur / avg).toFixed(2) : 0;
  }

  /* 汇总指标 */
  function summary() {
    var totalAu = state.plan.reduce(function (s, p) { return s + p.au; }, 0);
    var trainDays = state.days.length * state.weeks;
    var peak = state.plan.reduce(function (m, p) { return p.au > m.au ? p : m; }, state.plan[0] || { au: 0, w: 0 });
    var acwrMax = 0;
    state.plan.forEach(function (p, i) { acwrMax = Math.max(acwrMax, weekAcwr(i)); });
    var deload = state.plan.filter(function (p) { return p.deload; }).map(function (p) { return 'W' + (p.w + 1); });
    return {
      totalAu: totalAu, trainDays: trainDays,
      peak: peak, acwrMax: +acwrMax.toFixed(2),
      deload: deload.length ? deload.join(' / ') : '—'
    };
  }

window.__PLAN = { state: state, MODULES: MODULES, PRESETS: PRESETS, ATHLETES: ATHLETES };

  /* ================= 配置面板渲染 ================= */
  function renderCfg() {
    /* 运动员 */
    var sel = $('#c-ath');
    sel.innerHTML = ATHLETES.map(function (a) {
      return '<option value="' + a.id + '"' + (a.id === state.ath ? ' selected' : '') + '>' +
        a.name + ' · ' + a.level + ' · 深蹲 1RM ' + a.squat + 'kg</option>';
    }).join('');

    /* 模板 */
    $('#c-tpl').innerHTML = Object.keys(PRESETS).map(function (k) {
      return '<span data-tpl="' + k + '"' + (k === state.tpl ? ' class="on"' : '') + '>' + PRESETS[k].name + '</span>';
    }).join('');

    /* 周数 */
    $('#c-weeks').innerHTML = [4, 6, 8].map(function (n) {
      return '<span data-w="' + n + '"' + (n === state.weeks ? ' class="on"' : '') + '>' + n + ' 周</span>';
    }).join('');

    /* 起始日期 */
    $('#c-start').value = ymd(state.start);

    /* 训练日 */
    $('#c-days').innerHTML = DAY_SHORT.map(function (d, i) {
      return '<span data-d="' + i + '"' + (state.days.indexOf(i) >= 0 ? ' class="on"' : '') + '>' + d + '</span>';
    }).join('');

    renderCurve();

    $('#c-tpl').onclick = function (e) {
      var el = e.target.closest('[data-tpl]'); if (!el) return;
      state.tpl = el.dataset.tpl; resetCurve(); generate(); renderAll();
    };
    $('#c-weeks').onclick = function (e) {
      var el = e.target.closest('[data-w]'); if (!el) return;
      state.weeks = +el.dataset.w; resetCurve(); generate(); renderAll();
    };
    $('#c-days').onclick = function (e) {
      var el = e.target.closest('[data-d]'); if (!el) return;
      var i = +el.dataset.d;
      var k = state.days.indexOf(i);
      if (k >= 0) { if (state.days.length <= 2) { toast('至少保留 2 个训练日'); return; } state.days.splice(k, 1); }
      else state.days.push(i);
      state.days.sort(function (a, b) { return a - b; });
      generate(); renderAll();
    };
    $('#c-ath').onchange = function () { state.ath = this.value; renderKPI(); renderDetail(); };
    $('#c-start').onchange = function () {
      var v = this.value; if (!v) return;
      var p = v.split('-');
      state.start = new Date(+p[0], +p[1] - 1, +p[2]);
      renderGantt(); renderLoad(); renderKPI();
    };
  }

  function renderCurve() {
    $('#c-curve').innerHTML = state.curve.map(function (v, i) {
      var dl = v <= 65 ? ' class="dl"' : '';
      return '<div class="cw"><em>W' + (i + 1) + '</em>' +
        '<input type="range" min="40" max="105" step="1" value="' + v + '" data-w="' + i + '">' +
        '<span' + dl + ' id="cw-' + i + '">' + v + '%</span></div>';
    }).join('');
    $('#c-curve-tip').textContent = PRESETS[state.tpl].note + ' · %1RM';

    $$('#c-curve input').forEach(function (inp) {
      inp.oninput = function () {
        var i = +this.dataset.w;
        state.curve[i] = +this.value;
        var lab = document.getElementById('cw-' + i);
        lab.textContent = this.value + '%';
        lab.className = (+this.value <= 65) ? 'dl' : '';
        generate(); renderGantt(); renderLoad(); renderKPI(); renderDetail();
      };
    });
  }

  /* ================= 甘特渲染 ================= */
  function weekStart(w) { return addDays(state.start, w * 7); }
  function cellDate(w, d) { return addDays(weekStart(w), d); }

  function renderGantt() {
    var todayStr = ymd(new Date());

    /* 表头：周一…周日 + 首个周日期 */
    $('#g-days').innerHTML = DAY_NAMES.map(function (n, i) {
      var d = cellDate(0, i);
      var t = ymd(d) === todayStr ? ' class="today"' : '';
      return '<span' + t + '>' + n + '<em>' + md(d) + '</em></span>';
    }).join('');

    var html = '';
    state.plan.forEach(function (p, w) {
      var acwr = weekAcwr(w);
      var lab = weekAcwr(w) > 1.5 ? ' class="dl"' : '';
      html += '<div class="g-row" data-w="' + w + '">';
      html += '<div class="g-lab"><b>W' + (w + 1) + '</b>' +
        '<i' + lab + '>强度 ' + p.pct + '% · ' + p.au.toLocaleString() + ' AU</i>' +
        '<div class="bar-mini"><u style="width:' + clamp(p.pct, 0, 105) / 105 * 100 + '%"></u></div></div>';
      html += '<div class="g-cells">';
      for (var d = 0; d < 7; d++) {
        var dt = cellDate(w, d);
        var isToday = ymd(dt) === todayStr;
        var on = state.days.indexOf(d) >= 0;
        html += '<div class="cell' + (isToday ? ' today' : '') + (on ? '' : ' off') + '" data-w="' + w + '" data-d="' + d + '">';
        if (on) {
          p.tasks.forEach(function (t, ti) {
            if (t.day !== d) return;
            var bg = pctColor(t.pct, t.cat);
            var isSel = state.sel && state.sel.w === w && state.sel.day === d && state.sel.idx === ti;
            var wpc = clamp(52 + t.dur * 0.55, 55, 100);
            html += '<div class="task' + (isSel ? ' sel' : '') + '" data-w="' + w + '" data-d="' + d + '" data-i="' + ti + '"' +
              ' style="background:' + bg + ';width:' + wpc + '%" title="' +
              t.name + ' · ' + t.act + ' · ' + t.pct + '% · ' + t.dur + 'min · ' + t.au + ' AU">' +
              t.name + '<span>' + t.pct + '% · ' + t.dur + '′</span><u></u></div>';
          });
        }
        html += '</div>';
      }
      html += '</div></div>';
    });
    $('#g-body').innerHTML = html;

    $('#g-body').onclick = function (e) {
      var el = e.target.closest('.task'); if (!el) return;
      state.sel = { w: +el.dataset.w, day: +el.dataset.d, idx: +el.dataset.i };
      $$('#g-body .task').forEach(function (x) { x.classList.remove('sel'); });
      el.classList.add('sel');
      renderDetail();
    };
  }

  /* ================= 周负荷曲线 ================= */
  function renderLoad() {
    var n = state.plan.length;
    var maxAu = Math.max.apply(null, state.plan.map(function (p) { return p.au; }).concat([state.baselineAu || 1]));
    var W = 800, H = 90, padB = 16, padT = 12;
    var slot = W / n;
    var bw = Math.min(46, slot * 0.56);
    var svg = '<defs><linearGradient id="lg" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="rgba(43,240,178,.95)"/><stop offset="100%" stop-color="rgba(43,240,178,.18)"/>' +
      '</linearGradient></defs>';
    /* 基线（真实数据） */
    var by = H - padB - (state.baselineAu / maxAu) * (H - padB - padT);
    svg += '<line x1="0" y1="' + by.toFixed(1) + '" x2="' + W + '" y2="' + by.toFixed(1) +
      '" stroke="rgba(107,255,208,.55)" stroke-width="1" stroke-dasharray="4 4"/>';
    svg += '<text x="4" y="' + (by - 4).toFixed(1) + '" fill="rgba(107,255,208,.75)" font-size="9" font-family="Consolas">本周实际 ' + Math.round(state.baselineAu).toLocaleString() + ' AU</text>';

    state.plan.forEach(function (p, i) {
      var x = i * slot + (slot - bw) / 2;
      var h = Math.max(2, (p.au / maxAu) * (H - padB - padT));
      var y = H - padB - h;
      var fill = p.deload ? 'rgba(255,107,61,.85)' : 'url(#lg)';
      svg += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + h.toFixed(1) +
        '" rx="2" fill="' + fill + '" data-i="' + i + '"/>';
      var acwr = weekAcwr(i);
      var tc = acwr > 1.5 ? '#FF6B3D' : acwr > 1.3 ? '#FFA63D' : 'rgba(107,255,208,.9)';
      svg += '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (y - 3).toFixed(1) +
        '" text-anchor="middle" fill="' + tc + '" font-size="9" font-family="Consolas">' + acwr.toFixed(2) + '</text>';
      svg += '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (H - 4) +
        '" text-anchor="middle" fill="#5E6367" font-size="9" font-family="Consolas">W' + (i + 1) + '</text>';
    });
    $('#gl-svg').innerHTML = svg;

    $('#gl-svg').onmousemove = function (e) {
      var r = e.target.closest('rect'); var tip = $('#gl-tip');
      if (!r) { tip.style.opacity = 0; return; }
      var p = state.plan[+r.dataset.i];
      var box = this.getBoundingClientRect();
      tip.style.opacity = 1;
      tip.style.left = (e.clientX - box.left) + 'px';
      tip.style.top = (e.clientY - box.top) + 'px';
      tip.textContent = 'W' + (p.w + 1) + ' · 强度 ' + p.pct + '% · ' + p.au.toLocaleString() + ' AU · ACWR ' + weekAcwr(p.w).toFixed(2);
    };
    $('#gl-svg').onmouseleave = function () { $('#gl-tip').style.opacity = 0; };
  }

  /* ================= 顶部 KPI ================= */
  function renderKPI() {
    var s = summary();
    $('#k-weeks').textContent = state.weeks;
    $('#k-days').textContent = s.trainDays;
    $('#k-au').textContent = s.totalAu.toLocaleString();
    $('#k-peak').textContent = 'W' + (s.peak.w + 1) + ' · ' + s.peak.au.toLocaleString();
    var ab = $('#k-acwr');
    ab.textContent = s.acwrMax.toFixed(2);
    ab.className = s.acwrMax > 1.5 ? 'warn' : 'ok';
    $('#k-deload').textContent = s.deload;
  }

  /* ================= 右侧详情 ================= */
  function renderDetail() {
    var a = ath();
    var p = state.sel ? state.plan[state.sel.w] : null;
    if (!p) {
      $('#d-empty').hidden = false; $('#d-box').hidden = true;
      $('#d-empty').textContent = '在甘特图中点选任一训练任务';
      return;
    }
    var t = p.tasks[state.sel.idx];
    if (!t) { $('#d-empty').hidden = false; $('#d-box').hidden = true; return; }
    $('#d-empty').hidden = true; $('#d-box').hidden = false;

    var dt = cellDate(t.w, t.day);
    $('#d-wk').textContent = 'W' + (t.w + 1);
    $('#d-date').textContent = md(dt) + ' ' + DAY_NAMES[t.day];
    $('#d-mod').textContent = t.main ? '主项' : (t.cat === 'mobility' ? '恢复' : '辅助');
    $('#d-act').textContent = t.name + ' · ' + t.act;
    $('#d-dur').textContent = t.dur + ' min';
    $('#d-pct').textContent = t.pct + '%';
    $('#d-rpe').textContent = 'RPE ' + t.rpe;
    $('#d-au').textContent = t.au + ' AU';

    /* 实际负荷换算：%1RM → 重量 */
    var rm = a && t.lift ? a[t.lift] : null;
    if (rm) $('#d-pct').textContent = t.pct + '%  (' + Math.round(rm * t.pct / 100) + 'kg)';

    $('#d-range').value = t.pct;
    $('#d-range').oninput = function () { setTaskPct(+this.value); };
    $('#d-minus').onclick = function () { setTaskPct(clamp(t.pct - 5, 40, 105)); };
    $('#d-plus').onclick = function () { setTaskPct(clamp(t.pct + 5, 40, 105)); };

    $('#d-wau').textContent = p.au.toLocaleString() + ' AU';
    var acwr = weekAcwr(p.w);
    $('#d-wacwr').textContent = acwr.toFixed(2);
    $('#d-wdays').textContent = p.tasks.length + ' 项 / ' + state.days.length + ' 天';
    var risk = $('#d-risk');
    if (acwr > 1.5) { risk.textContent = 'ACWR ' + acwr.toFixed(2) + ' 超过 1.5，属损伤高风险区间，建议下调本周强度或增加恢复日。'; risk.className = 'd-risk'; }
    else if (acwr > 1.3) { risk.textContent = 'ACWR ' + acwr.toFixed(2) + ' 偏高，处于警戒区，注意监控疲劳。'; risk.className = 'd-risk'; }
    else if (acwr < 0.8) { risk.textContent = 'ACWR ' + acwr.toFixed(2) + ' 偏低，负荷不足，可适度上调。'; risk.className = 'd-risk'; }
    else { risk.textContent = 'ACWR ' + acwr.toFixed(2) + ' 位于 0.8–1.3 安全区，负荷推进合理。'; risk.className = 'd-risk ok'; }
  }

  /* 改单任务强度 → 反算 RPE / 时长 / 负荷 → 重算全周 */
  function setTaskPct(pct) {
    if (!state.sel) return;
    var p = state.plan[state.sel.w];
    var t = p.tasks[state.sel.idx];
    var m = MODULES[t.mod];
    t.pct = pct;
    t.rpe = clamp(Math.round(pct / 10), 4, 10);
    t.dur = Math.round(m.dur * (0.82 + pct / 420));
    t.au = taskAu(t.dur, t.rpe, t.cat);
    p.au = p.tasks.reduce(function (s, x) { return s + x.au; }, 0);
    renderGantt(); renderLoad(); renderKPI(); renderDetail();
    $$('#g-body .task').forEach(function (el) {
      if (state.sel && +el.dataset.w === state.sel.w && +el.dataset.d === state.sel.day && +el.dataset.i === state.sel.idx)
        el.classList.add('sel');
    });
  }

  /* ================= 下发 / 导出 ================= */
  function buildPayload() {
    var a = ath();
    var days = [];
    state.plan.forEach(function (p) {
      p.tasks.forEach(function (t) {
        days.push({
          date: ymd(cellDate(t.w, t.day)), week: t.w + 1, day: t.day,
          module: t.name, action: t.act, category: t.cat,
          pct: t.pct, weight: t.lift && a && a[t.lift] ? Math.round(a[t.lift] * t.pct / 100) : null,
          dur: t.dur, rpe: t.rpe, au: t.au
        });
      });
    });
    return {
      id: 'plan-' + Date.now(),
      athleteId: state.ath, athlete: a ? a.name : '', level: a ? a.level : '',
      template: state.tpl, templateName: PRESETS[state.tpl].name,
      weeks: state.weeks, start: ymd(state.start),
      curve: state.curve.slice(),
      weekly: state.plan.map(function (p, i) { return { week: i + 1, pct: p.pct, au: p.au, acwr: weekAcwr(i), deload: p.deload }; }),
      totalAu: summary().totalAu,
      days: days,
      createdAt: new Date().toISOString()
    };
  }

  function pushPlan() {
    var payload = buildPayload();
    var list = [];
    try { list = JSON.parse(localStorage.getItem('fittwin_plans') || '[]'); } catch (e) { list = []; }
    list.unshift(payload);
    if (list.length > 20) list = list.slice(0, 20);
    try { localStorage.setItem('fittwin_plans', JSON.stringify(list)); } catch (e) {}
    var btn = $('#btn-push');
    btn.textContent = '已下发 ✓';
    setTimeout(function () { btn.textContent = '下发计划'; }, 1800);
    toast('已下发 ' + payload.athlete + ' · ' + payload.weeks + ' 周计划，共 ' + payload.days.length + ' 项任务');
  }

  function exportJson() {
    var payload = buildPayload();
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '周期计划_' + payload.athlete + '_' + payload.weeks + '周.json';
    document.body.appendChild(a); a.click();
    setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(a.href); }, 300);
    toast('已导出 ' + a.download);
  }

  /* ================= 启动 ================= */
  function renderAll() {
    renderCfg(); renderGantt(); renderLoad(); renderKPI(); renderDetail();
  }

  function boot() {
    /* 起始日期取本周一 */
    var now = new Date();
    var dow = (now.getDay() + 6) % 7;
    state.start = addDays(now, -dow);

    /* 真实数据基线：移动端本周负荷（store.js） */
    if (window.FitTwin) {
      var m = window.FitTwin.metrics();
      state.baselineAu = m.weekAu || 4200;
      window.FitTwin.on(function () {
        state.baselineAu = window.FitTwin.metrics().weekAu || state.baselineAu;
        renderLoad();
      });
    }

    resetCurve();
    generate();
    renderAll();

    $('#btn-gen').onclick = function () { generate(); renderAll(); toast('已按 ' + PRESETS[state.tpl].name + ' 重新编排 ' + state.weeks + ' 周'); };
    $('#btn-push').onclick = pushPlan;
    $('#btn-exp').onclick = exportJson;
  }

  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', boot); else boot();
})();
