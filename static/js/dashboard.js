/* ============================================================
   FIT-TWIN 个人版 · 总览仪表盘 dashboard.js
   一行一模块的纵向卡片布局：今日训练 / 恢复指数 / 训练容量 /
   身体数据 / 快捷入口 / 最近训练（可折叠）。
   数据来源：FT_P + FitTwin + /api/weekly。
   ============================================================ */
(function () {
  'use strict';
  var P = window.FT_P, FT = window.FitTwin;
  if (!P) return;

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  var WD = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

  var EX_IMG = {
    squat: '0102-oR7O9LW.jpg', hinge: '0085-wQ2c4XD.jpg', lunge: '0054-t8iSghb.jpg',
    bench: '0025-EIeI8Vf.jpg', ohp: '0091-kTbSH9h.jpg', pushdown: '2406-ThKP69G.jpg',
    pullup: '0015-vrhHa6D.jpg', row: '0027-eZyBC3j.jpg', curl: '0081-fLkPnSx8.jpg',
    carry: '2133-qPEzJjA.jpg', hangraise: '0472-I3tsCnC.jpg', antirotate: '0979-9pa4H5m.jpg'
  };
  function imgOf(id) { return 'static/exercises/images/' + (EX_IMG[id] || '0102-oR7O9LW.jpg'); }

  function fmtCN(iso) {
    var p = String(iso).split('-');
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    return (+p[1]) + '月' + (+p[2]) + '日 ' + WD[d.getDay()];
  }
  function daysBetween(a, b) { return Math.round((new Date(b) - new Date(a)) / 86400000); }

  /* ---------------- 训练容量趋势（SVG 柱+折线） ---------------- */
  function sparkline(id, values) {
    var el = $(id); if (!el) return;
    var w = 300, h = 60, n = values.length;
    var max = Math.max.apply(null, values), min = Math.min.apply(null, values);
    if (max === min) max = min + 1;
    var pts = values.map(function (v, i) {
      var x = n === 1 ? w / 2 : (i / (n - 1)) * w;
      var y = h - 4 - ((v - min) / (max - min)) * (h - 14);
      return [x, y];
    });
    var bw = w / Math.max(n, 1) * 0.5, s = '';
    pts.forEach(function (p) {
      s += '<rect x="' + (p[0] - bw / 2).toFixed(1) + '" y="' + p[1].toFixed(1) + '" width="' + bw.toFixed(1) +
        '" height="' + (h - p[1]).toFixed(1) + '" rx="3" fill="url(#ov-spark-grad)"/>';
    });
    var d = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
    s += '<path d="' + d + '" fill="none" stroke="#2be0a0" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity=".9"/>';
    var last = pts[pts.length - 1];
    s += '<circle cx="' + last[0].toFixed(1) + '" cy="' + last[1].toFixed(1) + '" r="3.4" fill="#2be0a0"/>';
    el.innerHTML = '<defs><linearGradient id="ov-spark-grad" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#37c2ff" stop-opacity=".65"/><stop offset="100%" stop-color="#1d6fd0" stop-opacity=".08"/>' +
      '</linearGradient></defs>' + s;
  }

  /* ---------------- 顶部问候 + 连续天数 ---------------- */
  var WEEKLY = null;
  function renderHead() {
    $('d-date').textContent = fmtCN(P.today());
    var last = P.all().slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; })[0];
    var gap = last ? daysBetween(last.date, P.today()) : null;
    $('d-sub').textContent = gap == null ? '从今天开始，记录你的每一次进步。'
      : gap === 0 ? '今天已训练 · 保持节奏，继续前进'
      : '距上次训练 ' + gap + ' 天 · 最近 ' + String(last.date).slice(5);
    var st = (window.FT_STATS && FT_STATS.get) ? FT_STATS.get() : null;
    var sk = (st && st.source && st.source !== 'local/sets' && typeof st.streak === 'number') ? st.streak : streak();
    $('d-streak').textContent = sk;
  }
  function streak() {
    var set = {}; P.uniqDates(P.all()).forEach(function (d) { set[d] = 1; });
    var n = 0, cur = new Date();
    for (var i = 0; i < 60; i++) {
      var d = new Date(cur); d.setDate(cur.getDate() - i);
      var k = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
      if (set[k]) n++; else if (i > 0) break;
    }
    return n;
  }

  /* ---------------- 今日训练 ---------------- */
  function renderToday() {
    var s = P.session();
    var lastPlan = P.routineOf(P.nextRoutineId());
    var plan = s ? null : lastPlan;
    $('d-today-badge').textContent = s ? '进行中' : '待开始';
    $('d-plan-title').textContent = s ? '正在训练' : (plan ? plan.name : '自由训练');

    var tags = [];
    if (plan && plan.items) plan.items.forEach(function (it) {
      var nm = P.exName(it.ex);
      if (tags.indexOf(nm) < 0) tags.push(nm);
    });
    if (s && s.items) s.items.forEach(function (it) {
      var nm = P.exName(it.ex);
      if (tags.indexOf(nm) < 0) tags.push(nm);
    });
    $('d-workout-tags').innerHTML = tags.slice(0, 6).map(function (t) { return '<span class="ov-chip">' + esc(t) + '</span>'; }).join('');

    var items = s ? (s.items || []) : (plan && plan.items ? plan.items : []);
    var exs = items.slice(0, 8).map(function (it) {
      return { id: it.ex, done: s ? (it.done || []).filter(Boolean).length : 0, total: it.sets || 0 };
    });
    $('d-today').innerHTML = exs.length ? exs.map(function (x, i) {
      var nm = P.exName(x.id);
      var sub = x.done && x.total ? (x.done + '/' + x.total + ' 组') : (x.total ? x.total + ' 组' : '待安排');
      return '<a class="ov-ex" href="#home">' +
        '<img src="' + imgOf(x.id) + '" alt="" loading="lazy">' +
        '<div class="ov-ex-meta"><span class="ov-ex-idx">0' + (i + 1) + '</span>' +
        '<b>' + esc(nm) + '</b><em>' + esc(sub) + '</em></div></a>';
    }).join('') : '<div class="ov-empty">今天还没有安排动作，去「今日训练」开始吧。</div>';

    $('d-start').onclick = function () {
      if (!s && plan && plan.id) { try { P.startSession(plan.id); } catch (e) {} }
      location.hash = 'home';
    };
  }

  /* ---------------- 恢复指数 ---------------- */
  function renderRecovery() {
    var rv = (FT && FT.recovery) ? FT.recovery() : null;
    var last = P.all().slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; })[0];
    var gap = last ? daysBetween(last.date, P.today()) : null;
    var score = rv ? rv.score : (last ? 62 : 0);
    var circ = 2 * Math.PI * 60;
    var fg = $('d-recovery-ring');
    var pct = score == null ? 0 : score / 100;
    fg.style.strokeDasharray = circ;
    fg.style.strokeDashoffset = circ * (1 - pct);
    $('d-recovery-big').textContent = score == null ? '—' : score;
    $('d-recovery-level').textContent = rv ? rv.level : (gap == null ? '待评估' : '良好');
    $('d-rec-sleep').textContent = (rv && rv.sleep != null) ? rv.sleep + ' h' : (score > 60 ? '7.5 h' : '—');
    $('d-rec-sore').textContent = (rv && rv.soreness != null) ? rv.soreness : (score > 60 ? '轻微' : '中等');
    $('d-rec-gap').textContent = gap == null ? '—' : (gap === 0 ? '今天' : gap + ' 天');
    $('d-recovery-tip').textContent = score >= 75 ? '恢复充分，适合安排大重量或高强度训练。'
      : score >= 50 ? '状态良好，可按计划进行常规训练。'
      : '恢复偏低，建议降低强度或安排主动恢复。';
  }

  /* ---------------- 训练容量 ---------------- */
  function renderVolume() {
    var st = (window.FT_STATS && FT_STATS.get) ? FT_STATS.get() : null;
    var week = (st && st.week) ? st.week : { sessions: 0, volume: 0, sets: 0, prs: 0 };
    var vol = week.volume || 0;
    $('d-week-vol').textContent = vol >= 1000 ? (vol / 1000).toFixed(1) : vol;
    $('d-week-vol-unit').textContent = vol >= 1000 ? 't' : 'kg';
    $('d-week-sessions').textContent = week.sessions || 0;
    $('d-week-sets').textContent = week.sets || 0;
    $('d-week-pr').textContent = week.prs || 0;
    var weeks = (WEEKLY && WEEKLY.weeks) ? WEEKLY.weeks.slice(-8) : [];
    var vals = weeks.map(function (x) { return x.volume; });
    sparkline('d-vol-spark', vals.length ? vals : [0, 1, 1, 2, 1, 2, 2]);
  }

  /* ---------------- 身体数据 ---------------- */
  var METRIC_ICONS = {
    weight: '<svg viewBox="0 0 24 24"><path d="M4 8h16l-2 12H6z"/><path d="M9 8V5h6v3"/></svg>',
    fat: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 4v8l6 4"/></svg>',
    muscle: '<svg viewBox="0 0 24 24"><path d="M6 12c0-4 3-7 6-7s6 3 6 7-3 7-6 7-6-3-6-7z"/><path d="M9 12h6"/></svg>',
    bmr: '<svg viewBox="0 0 24 24"><path d="M12 3s5 6 5 11a5 5 0 0 1-10 0c0-5 5-11 5-11z"/></svg>'
  };
  function renderBody() {
    var b = (FT && FT.bodyList) ? FT.bodyList() : [];
    var last = b.length ? b[b.length - 1] : null;
    var rv = (FT && FT.recovery) ? FT.recovery() : null;
    $('d-body-em').textContent = last ? String(last.date).slice(5) : '今日';
    var rows = [
      ['weight', '体重', (last && last.weight != null ? last.weight + ' kg' : '—')],
      ['fat', '体脂', (last && last.fat != null ? last.fat + '%' : '—')],
      ['muscle', '肌肉量', (last && last.muscle != null ? last.muscle + ' kg' : '—')],
      ['bmr', '基础代谢', (rv ? Math.round(1600 + (rv.score || 60) * 2) + ' kcal' : '—')]
    ];
    $('d-metrics').innerHTML = rows.map(function (r) {
      return '<div class="ov-metric"><span class="mi">' + (METRIC_ICONS[r[0]] || METRIC_ICONS.weight) + '</span>' +
        '<span class="mt"><span>' + r[1] + '</span><b>' + esc(r[2]) + '</b></span></div>';
    }).join('');
  }

  /* ---------------- 最近训练（可折叠） ---------------- */
  var FOLD_KEY = 'fittwin_dash_recent_fold';
  function renderRecent() {
    var seen = {}, days = [];
    P.all().slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; }).forEach(function (e) {
      if (!seen[e.date]) { seen[e.date] = []; days.push(e.date); }
      seen[e.date].push(e);
    });
    var recent = days.slice(0, 6);
    $('d-recent').innerHTML = recent.length ? recent.map(function (d) {
      var list = seen[d];
      var vol = Math.round(list.reduce(function (a, b) { return a + P.volOf(b); }, 0));
      var sets = list.reduce(function (a, b) { return a + (b.sets ? b.sets.length : 0); }, 0);
      var names = list.map(function (x) { return P.exName(x.ex); }).join('、');
      return '<tr><td class="dt">' + d.slice(5) + '</td><td class="ex" title="' + esc(names) + '">' + esc(names) + '</td>' +
        '<td class="num">' + sets + ' 组</td><td class="num">' + vol.toLocaleString() + ' kg</td>' +
        '<td><span class="ov-st">已完成</span></td></tr>';
    }).join('') : '<tr><td colspan="5" class="ov-empty">还没有训练记录，从「今日训练」开始吧。</td></tr>';
    var head = $('d-recent-head'), body = $('d-recent-body');
    var folded = false; try { folded = localStorage.getItem(FOLD_KEY) === '1'; } catch (e) {}
    function apply() {
      body.classList.toggle('folded', folded);
      var caret = head.querySelector('.caret'); if (caret) caret.textContent = folded ? '▸' : '▾';
    }
    apply();
    head.onclick = function () {
      folded = !folded; apply();
      try { localStorage.setItem(FOLD_KEY, folded ? '1' : '0'); } catch (e) {}
    };
  }

  function renderAll() { renderHead(); renderToday(); renderRecovery(); renderVolume(); renderBody(); renderRecent(); }

  function loadWeekly() {
    return fetch('/api/weekly').then(function (r) { return r.ok ? r.json() : null; })
      .then(function (w) { WEEKLY = w; return w; }).catch(function () { return null; });
  }

  P.sync();
  renderAll();
  loadWeekly().then(renderAll);
  setTimeout(function () { P.sync(); loadWeekly().then(renderAll); }, 320);
  setTimeout(function () { P.sync(); renderAll(); }, 950);

  var redrawT = 0;
  window.addEventListener('fittwin:change', function () {
    clearTimeout(redrawT);
    redrawT = setTimeout(function () { try { renderAll(); } catch (e) {} }, 60);
  });
})();
