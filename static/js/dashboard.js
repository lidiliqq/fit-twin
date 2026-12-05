/* ============================================================
   FIT-TWIN 个人版 · 总览仪表盘 dashboard.js
   打开第一屏：聚合今日训练 + 本周数据 + 身体恢复 + 快捷入口。
   数据来源：FT_P（个人训练组）+ FitTwin（身体/恢复/周报）+ /api/weekly（后端统计）。
   ============================================================ */
(function () {
  'use strict';
  var P = window.FT_P, FT = window.FitTwin;
  if (!P) return;

  var CY = '#00E5FF', LM = '#7CFF3D', OR = '#FF6B3D', DIM = '#7D93AB';
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  var WD = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

  function fmtCN(iso) {
    var p = String(iso).split('-');
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    return (+p[1]) + '月' + (+p[2]) + '日 ' + WD[d.getDay()];
  }
  function daysBetween(a, b) { return Math.round((new Date(b) - new Date(a)) / 86400000); }

  /* ---------------- 顶部问候 + 数据源 ---------------- */
  function renderHero() {
    var now = new Date();
    var h = now.getHours(), hello = h < 6 ? '夜深了' : h < 12 ? '早上好' : h < 18 ? '下午好' : '晚上好';
    $('d-date').textContent = fmtCN(P.today());
    $('d-hello').textContent = hello;
    var gap = null, last = P.all().slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; })[0];
    if (last) gap = daysBetween(last.date, P.today());
    $('d-sub').textContent = gap == null ? '欢迎回来，从今天开始建立你的训练节奏。'
      : gap === 0 ? '今天已经练过了，注意补充蛋白质和睡眠。'
      : gap === 1 ? '昨天刚练，今天可以换个部位或安排恢复。'
      : '距上次训练 ' + gap + ' 天，是时候活动一下了。';

    var ds = (FT && FT.datasource) ? FT.datasource() : 'local';
    $('d-ds').textContent = ds === 'server' ? '数据源 · 云端已同步' : '数据源 · 本机模式';
    $('d-ds').className = 'dash-ds' + (ds === 'server' ? ' on' : '');
  }

  /* ---------------- KPI ---------------- */
  function renderKpis() {
    var w = null;
    try {
      // 后端周统计优先
    } catch (e) {}
    var week = P.weeklyVolume(1)[0] || { sessions: 0, vol: 0 };
    $('d-week-sessions').textContent = week.sessions;
    var vol = week.vol || 0;
    $('d-week-vol').textContent = vol >= 1000 ? (vol / 1000).toFixed(1) : vol;
    $('d-week-vol-unit').textContent = vol >= 1000 ? 't' : 'kg';
    $('d-streak').textContent = streak();
  }

  function streak() {
    var dates = {};
    P.all().forEach(function (x) { dates[x.date] = 1; });
    var n = 0, d = new Date();
    function f(dd) { return dd.getFullYear() + '-' + ('0' + (dd.getMonth() + 1)).slice(-2) + '-' + ('0' + dd.getDate()).slice(-2); }
    if (!dates[f(d)]) d.setDate(d.getDate() - 1);
    while (dates[f(d)]) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }

  /* ---------------- 今日训练状态卡 ---------------- */
  function renderToday() {
    var s = P.session();
    var box = $('d-today');
    if (!s) {
      var rec = P.routineOf(P.nextRoutineId());
      var names = rec.items.map(function (it) { return P.exName(it.ex); }).join('、');
      $('d-today-em').textContent = '待开始';
      box.innerHTML =
        '<div class="dash-today-idle">' +
        '<div class="dt-name">' + esc(rec.name) + '</div>' +
        '<div class="dt-acts">' + esc(names) + '</div>' +
        '<div class="btnrow" style="margin-top:12px"><button class="primary" id="d-start">开始今天训练</button></div>' +
        '</div>';
      $('d-start').onclick = function () { P.startSession(rec.id); location.hash = 'home'; };
      return;
    }
    var pg = P.sessionProgress(s);
    $('d-today-em').textContent = pg.done + ' / ' + pg.total + ' 组 · ' + pg.pct + '%';
    var items = s.items.map(function (it, i) {
      var a = P.ex(it.ex);
      var done = it.done.length >= it.sets;
      return '<div class="dt-row' + (done ? ' done' : '') + '">' +
        '<span class="dt-dot" style="' + (done ? 'background:' + LM : '') + '"></span>' +
        '<b>' + esc(a.name) + '</b>' +
        '<span class="dt-cnt">' + it.done.length + '/' + it.sets + ' 组</span></div>';
    }).join('');
    box.innerHTML = items +
      '<div class="btnrow" style="margin-top:12px"><button class="primary" data-go="home">继续训练</button></div>';
    Array.prototype.forEach.call(box.querySelectorAll('[data-go]'), function (el) {
      el.onclick = function () { location.hash = el.getAttribute('data-go'); };
    });
  }

  /* ---------------- 快捷入口（线性简约图标） ---------------- */
  var ICONS = {
    home:    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 7v9a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1v-9z"/></svg>',
    library: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16v16H4z"/><path d="M8 9h8M8 13h8M8 17h5"/></svg>',
    muscle:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><path d="M12 4v16M4 12h16"/></svg>',
    stage:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l8 4v6c0 5-3.5 8-8 10-4.5-2-8-5-8-10V6z"/><path d="M12 12l8-6M12 12L4 6"/></svg>',
    ai:      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 5V3M12 21v-2M5 12H3M21 12h-2M6.5 6.5L5 5M18.5 18.5L19 20M18.5 5.5L19 4M6.5 17.5L5 19"/></svg>'
  };
  var ENTRIES = [
    { page: 'home',     ic: ICONS.home,    name: '今日训练', d: '今天练什么 · 逐组打勾' },
    { page: 'library',  ic: ICONS.library, name: '动作手册', d: '3D 示范 · 动作库' },
    { page: 'muscle',   ic: ICONS.muscle,  name: '肌肉图谱', d: '点击肌群看状态' },
    { page: 'stage',    ic: ICONS.stage,   name: '3D 训练室', d: '器械实时同步' },
    { page: 'ai',       ic: ICONS.ai,      name: 'AI 教练',  d: '真实数据给建议' }
  ];
  function renderEntries() {
    $('d-entries').innerHTML = ENTRIES.map(function (e) {
      return '<a class="dash-entry" data-go="' + e.page + '">' +
        '<i>' + e.ic + '</i><div class="de-bd"><b>' + e.name + '</b><span>' + e.d + '</span></div>' +
        '<span class="de-arrow">›</span></a>';
    }).join('');
    Array.prototype.forEach.call($('d-entries').querySelectorAll('[data-go]'), function (el) {
      el.onclick = function () { location.hash = el.getAttribute('data-go'); };
    });
  }

  /* ---------------- 身体与恢复 ---------------- */
  function renderBody() {
    var rv = (FT && FT.recovery) ? FT.recovery() : null;
    var b = (FT && FT.bodyList) ? FT.bodyList() : [];
    var last = b.length ? b[b.length - 1] : null;
    var score = rv ? rv.score : (last ? Math.round(60) : null);

    // 恢复环（统一低饱和青蓝系：高分亮青，低分降饱和偏灰）
    var circ = 2 * Math.PI * 60;
    var fg = $('d-ring');
    var pct = score == null ? 0 : score / 100;
    fg.style.strokeDasharray = circ;
    fg.style.strokeDashoffset = circ * (1 - pct);
    var ringCol = score == null ? '#54667a' : (score >= 80 ? '#7dd0e0' : score >= 60 ? '#5cc4d8' : '#3f7d8c');
    fg.style.stroke = ringCol;
    $('d-recovery-big').textContent = score == null ? '—' : score;
    $('d-recovery-big').style.color = ringCol;

    $('d-body-em').textContent = rv ? rv.level : '—';

    var rows = [];
    if (last && last.weight != null) rows.push(['体重', last.weight + ' kg', '']);
    if (last && last.fat != null) rows.push(['体脂', last.fat + '%', '']);
    if (rv) {
      rows.push(['睡眠', rv.sleep + ' h', '']);
      rows.push(['静息心率', rv.rhr + ' bpm', '']);
      rows.push(['HRV', rv.hrv + ' ms', '']);
      rows.push(['ACWR', rv.acwr.toFixed(2), '']);
    }
    if (!rows.length) rows.push(['暂无数据', '去「身体数据」录入', '']);
    $('d-metrics').innerHTML = rows.map(function (r) {
      return '<div class="dash-metric"><span>' + r[0] + '</span><b>' + esc(r[1]) + '</b></div>';
    }).join('');
  }

  /* ---------------- 最近训练 ---------------- */
  function renderRecent() {
    var seen = {}, days = [];
    P.all().slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; }).forEach(function (e) {
      if (!seen[e.date]) { seen[e.date] = []; days.push(e.date); }
      seen[e.date].push(e);
    });
    var recent = days.slice(0, 4);
    $('d-recent').innerHTML = recent.length ? recent.map(function (d) {
      var list = seen[d];
      var vol = Math.round(list.reduce(function (a, b) { return a + P.volOf(b); }, 0));
      return '<div class="mini"><div class="l"><b>' + d.slice(5) + ' · ' + list.map(function (x) { return P.exName(x.ex); }).join('、') +
        '</b><span>' + list.length + ' 个动作 · ' + list.reduce(function (a, b) { return a + b.sets.length; }, 0) + ' 组</span></div>' +
        '<div class="r">' + vol.toLocaleString() + ' kg</div></div>';
    }).join('') : '<p class="hint" style="border:none;margin:0">还没有训练记录，从「今日训练」开始吧。</p>';
  }

  /* ---------------- 本周小结（后端 /api/weekly） ---------------- */
  function renderWeekly() {
    fetch('/api/weekly').then(function (r) { return r.ok ? r.json() : null; }).then(function (w) {
      var box = $('d-weekly'); if (!box) return;
      if (!w) { box.innerHTML = '<span style="font-size:11px;color:' + DIM + '">后端统计暂不可用（离线模式，数据仍保存在本机）</span>'; return; }
      var tw = w.thisWeek;
      var maxVol = 1;
      w.weeks.forEach(function (x) { maxVol = Math.max(maxVol, x.volume); });
      var bars = w.weeks.map(function (x) {
        var pct = Math.round(x.volume / maxVol * 100);
        return '<div style="flex:1;min-width:0;text-align:center">' +
          '<div style="height:52px;display:flex;align-items:flex-end"><div style="width:100%;height:' + Math.max(pct, 2) + '%;border-radius:3px 3px 0 0;background:' + (x.start === w.thisWeek.start ? CY : 'rgba(0,229,255,.28)') + '"></div></div>' +
          '<div style="font-size:9px;color:' + DIM + ';margin-top:4px">' + x.start.slice(5).replace('-', '/') + '</div></div>';
      }).join('');
      var prTxt = tw.prs > 0
        ? Object.keys(tw.prNames).map(function (ex) { return '<b style="color:' + LM + '">' + esc(P.exName ? P.exName(ex) : ex) + ' ' + tw.prNames[ex] + '</b>'; }).join('、')
        : '<span style="color:' + DIM + '">本周暂无新 PR</span>';
      box.innerHTML =
        '<div class="mini"><div class="l"><span style="font-size:12px">本周训练 <b style="color:' + CY + '">' + tw.sessions + ' 次</b> · ' +
          tw.sets + ' 组 · 容量 <b style="color:' + CY + '">' + tw.volume.toLocaleString() + ' kg</b> · 连续打卡 <b style="color:' + LM + '">' + w.streak + ' 天</b></span></div></div>' +
        '<div class="mini"><div class="l"><span style="font-size:12px">本周 PR：' + prTxt + '</span></div></div>' +
        '<div style="display:flex;gap:6px;align-items:flex-end;margin:10px 0 4px">' + bars + '</div>';
    }).catch(function () {});
  }

  function renderAll() {
    renderHero(); renderKpis(); renderToday(); renderEntries(); renderBody(); renderRecent(); renderWeekly();
  }

  P.sync();
  renderAll();
  setTimeout(function () { P.sync(); renderAll(); }, 900);

  var redrawT = 0;
  window.addEventListener('fittwin:change', function () {
    clearTimeout(redrawT);
    redrawT = setTimeout(function () { try { renderAll(); } catch (e) {} }, 60);
  });
})();
