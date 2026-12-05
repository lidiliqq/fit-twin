/* ============================================================
   FIT-TWIN 个人版 · 今日训练 home.js
   打开就知道今天练什么 → 每组点一下 → 结束保存。
   练某个动作前先看 3D 示范（跳动作手册），不用再去网上找教程。
   ============================================================ */
(function () {
  'use strict';
  var P = window.FT_P, FT = window.FitTwin;
  if (!P) return;

  var CY = '#00E5FF', LM = '#7CFF3D', DIM = '#7D93AB';
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function toast(m) {
    var t = $('toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; document.body.appendChild(t); }
    t.textContent = m; t.classList.add('on');
    clearTimeout(t._tm); t._tm = setTimeout(function () { t.classList.remove('on'); }, 2100);
  }
  var WD = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

  function fmtDate(iso) {
    var p = String(iso).split('-');
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    return (+p[1]) + '月' + (+p[2]) + '日 ' + WD[d.getDay()];
  }
  function daysBetween(a, b) {
    return Math.round((new Date(b) - new Date(a)) / 86400000);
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

  /* ---------------- KPI ---------------- */
  function kpis() {
    var s = P.session(), pg = P.sessionProgress(s);
    var wk = P.weeklyVolume(1)[0] || { sessions: 0, vol: 0 };
    $('h-pct').textContent = pg.pct;
    $('h-week').textContent = wk.sessions;
    $('h-vol').textContent = wk.vol >= 1000 ? (wk.vol / 1000).toFixed(1) : wk.vol;
    $('h-vol-unit').textContent = wk.vol >= 1000 ? 't' : 'kg';
    $('h-streak').textContent = streak();
    $('h-date').textContent = fmtDate(P.today());
  }

  /* ---------------- 模板 ---------------- */
  function renderRoutines() {
    var s = P.session(), cur = s ? s.routineId : null;
    var rs = P.routines();
    $('h-routines').innerHTML = rs.map(function (r) {
      var names = r.items.map(function (it) { return P.exName(it.ex); }).join(' · ');
      return '<div class="routine' + (r.id === cur ? ' on' : '') + '" data-r="' + r.id + '">' +
        '<div class="rn"><b>' + esc(r.name) + '</b><span class="tag' + (r.id === cur ? ' ok' : '') + '">' +
        (r.id === cur ? '进行中' : r.items.length + ' 个动作') + '</span></div>' +
        '<div class="rl">' + esc(names) + '</div></div>';
    }).join('') +
      '<p class="hint">点模板即可切换今天的训练内容；进度会保留已打勾的组。</p>';

    Array.prototype.forEach.call(document.querySelectorAll('#h-routines .routine'), function (el) {
      el.onclick = function () {
        var rid = el.getAttribute('data-r');
        var s2 = P.session();
        if (s2) {
          if (s2.routineId === rid) return;
          if (!confirm('切换到「' + P.routineOf(rid).name + '」？已打勾的组会清空。')) return;
        }
        P.startSession(rid);
        renderAll(); toast('已开始 ' + P.routineOf(rid).name);
      };
    });
  }

  /* ---------------- 加动作 ---------------- */
  function renderAdd() {
    var s = P.session();
    var has = {};
    if (s) s.items.forEach(function (it) { has[it.ex] = 1; });
    var list = P.CAT.filter(function (a) { return !has[a.id]; });
    $('h-addlist').innerHTML = list.length ? list.map(function (a) {
      return '<a data-add="' + a.id + '">' + esc(a.name) + '<span>' + esc(a.part) + ' · ' + esc(a.equip) + '</span></a>';
    }).join('') : '<p class="hint" style="border:none;margin:0">今天的清单已经包含全部 12 个动作。</p>';

    Array.prototype.forEach.call(document.querySelectorAll('#h-addlist a'), function (el) {
      el.onclick = function () {
        P.addToSession(el.getAttribute('data-add'));
        renderAll(); toast('已加入今天');
      };
    });
  }

  /* ---------------- 今日清单 ---------------- */
  function renderItems() {
    var s = P.session();
    if (!s) {
      var rec = P.routineOf(P.nextRoutineId());
      var last = P.all().slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; })[0];
      var gap = last ? daysBetween(last.date, P.today()) : null;
      $('h-items').innerHTML =
        '<div class="done-banner" style="margin-bottom:12px">' +
        '还没有开始今天的训练。<b>建议：' + esc(rec.name) + '</b>（' +
        esc(rec.items.map(function (it) { return P.exName(it.ex); }).join('、')) + '）' +
        (gap != null ? '<br>距上次训练 <b>' + gap + ' 天</b>' + (gap >= 3 ? '，今天重量先降一档找感觉。' : '，状态应该还在，按计划推进。') : '') +
        '</div>' +
        '<div class="btnrow"><button class="primary" id="h-start">开始 ' + esc(rec.name) + '</button>' +
        '<span style="font-size:11px;color:' + DIM + ';align-self:center">或从左侧选其它模板</span></div>';
      $('h-start').onclick = function () { P.startSession(rec.id); renderAll(); toast('开始训练'); };
      $('h-progress').textContent = '待开始';
      return;
    }

    var pg = P.sessionProgress(s);
    $('h-progress').textContent = pg.done + ' / ' + pg.total + ' 组 · ' + pg.pct + '%';

    var banner = s.finished
      ? '<div class="done-banner" style="margin-bottom:10px">今天这次训练已保存（' + (s.dur || 45) + ' 分钟 · RPE ' + (s.rpe || 7) + '）。' +
        '想加练就继续打勾，再点结束会覆盖同一天的记录。' +
        '<div class="btnrow" style="margin-top:8px"><button class="primary" data-go="progress">看力量进度</button>' +
        '<button class="ghost" data-go="log">训练记录</button></div></div>'
      : '';

    $('h-items').innerHTML = banner + s.items.map(function (it, i) {
      var a = P.ex(it.ex);
      var last = P.lastOf(it.ex), pr = P.prOf(it.ex);
      var lastTxt = last ? ('上次 ' + (P.topW(last) || '自重') + (P.topW(last) ? 'kg' : '') + ' × ' + (P.repsOf(last) / Math.max(1, last.sets.length)).toFixed(0) + '次') : '首次训练';
      var dots = '';
      for (var k = 0; k < Math.max(it.sets, it.done.length); k++) {
        dots += '<div class="setdot' + (k < it.done.length ? ' on' : '') + '" data-i="' + i + '" data-s="' + k + '">' +
          (k < it.done.length ? (it.done[k].w || '') : (k + 1)) + '</div>';
      }
      if (it.done.length >= it.sets) dots += '<div class="setdot add" data-i="' + i + '" data-s="' + it.done.length + '">+</div>';
      var allDone = it.done.length >= it.sets;
      return '<div class="ex-row' + (allDone ? ' done-all' : '') + '" data-row="' + i + '">' +
        '<div class="ex-hd"><div class="ex-nm"><b>' + esc(a.name) + '</b>' +
        '<span class="tag cyan">' + esc(a.part) + '</span>' +
        (pr.w ? '<span class="tag">PR ' + pr.w + 'kg</span>' : '') + '</div>' +
        '<div class="ex-best">' + esc(lastTxt) + '</div></div>' +
        '<div class="ex-body"><div class="setdots">' + dots + '</div>' +
        '<div class="ex-in"><input class="w" type="number" step="2.5" data-i="' + i + '" value="' + (it.w || '') + '" placeholder="kg">kg' +
        ' × <input class="r" type="number" data-i="' + i + '" value="' + (it.reps || '') + '" placeholder="次数"></div>' +
        '<div class="ex-ops"><button data-demo="' + a.id + '">看 3D 示范</button>' +
        '<button class="ghost" data-del="' + i + '">移除</button></div></div></div>';
    }).join('');

    /* 组打勾 */
    Array.prototype.forEach.call(document.querySelectorAll('#h-items .setdot'), function (el) {
      el.onclick = function () {
        P.toggleSet(+el.getAttribute('data-i'), +el.getAttribute('data-s'));
        renderItems(); kpis();
      };
    });
    /* 重量 / 次数修改 */
    Array.prototype.forEach.call(document.querySelectorAll('#h-items input'), function (el) {
      el.onchange = function () {
        var i = +el.getAttribute('data-i'), s2 = P.session();
        if (!s2 || !s2.items[i]) return;
        if (el.classList.contains('w')) s2.items[i].w = +el.value || 0;
        else s2.items[i].reps = +el.value || 0;
        P.saveSession(s2); kpis();
      };
    });
    /* 3D 示范 */
    Array.prototype.forEach.call(document.querySelectorAll('#h-items [data-demo]'), function (el) {
      el.onclick = function () {
        try { localStorage.setItem('fittwin_lib_ex', el.getAttribute('data-demo')); } catch (e) { }
        location.hash = 'library';
      };
    });
    /* 移除 */
    Array.prototype.forEach.call(document.querySelectorAll('#h-items [data-del]'), function (el) {
      el.onclick = function () {
        var i = +el.getAttribute('data-del'), s2 = P.session();
        if (!s2) return;
        s2.items.splice(i, 1); P.saveSession(s2); renderAll();
      };
    });
    Array.prototype.forEach.call(document.querySelectorAll('#h-items [data-go]'), function (el) {
      el.onclick = function () { location.hash = el.getAttribute('data-go'); };
    });

    $('h-finish').style.display = '';
    $('h-finish').disabled = pg.done === 0;
    $('h-finish').textContent = pg.done === 0 ? '先完成至少一组' : '结束训练并保存（' + pg.done + ' 组）';
  }

  /* ---------------- 最近训练 + 建议 ---------------- */
  function renderRecent() {
    var seen = {}, days = [];
    P.all().slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; }).forEach(function (e) {
      if (!seen[e.date]) { seen[e.date] = []; days.push(e.date); }
      seen[e.date].push(e);
    });
    var recent = days.slice(0, 4);
    $('h-recent').innerHTML = recent.length ? recent.map(function (d) {
      var list = seen[d];
      var vol = Math.round(list.reduce(function (a, b) { return a + P.volOf(b); }, 0));
      return '<div class="mini"><div class="l"><b>' + d.slice(5) + ' · ' + list.map(function (x) { return P.exName(x.ex); }).join('、') +
        '</b><span>' + list.length + ' 个动作 · ' + list.reduce(function (a, b) { return a + b.sets.length; }, 0) + ' 组</span></div>' +
        '<div class="r">' + vol.toLocaleString() + ' kg</div></div>';
    }).join('') : '<p class="hint" style="border:none;margin:0">还没有训练记录，从今天开始。</p>';

    /* 建议：部位覆盖 + 间隔 + 增量 */
    var tips = [];
    var last = P.all().slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; })[0];
    if (last) {
      var gap = daysBetween(last.date, P.today());
      if (gap === 0) tips.push('今天已经练过了，注意补蛋白和睡眠。');
      else if (gap === 1) tips.push('昨天刚练，今天可以安排不同部位或直接休息。');
      else if (gap >= 4) tips.push('距上次训练 ' + gap + ' 天，今天重量建议回到上次的 90% 找感觉。');
      else tips.push('间隔正常，按计划推进，主项结束后再做辅助动作。');
    }
    var parts = P.byPart(7);
    var have = {}; parts.forEach(function (p) { have[p.part] = 1; });
    var miss = ['下肢', '上肢推', '上肢拉', '核心'].filter(function (p) { return !have[p]; });
    if (miss.length) tips.push('本周还没练：' + miss.join(' / ') + '，可以从左侧模板快速补齐。');
    else tips.push('本周四个部位都覆盖到了，保持这个节奏。');

    /* 增量建议：上次动作若全部完成，提示 +2.5kg */
    var s = P.session();
    if (s) {
      var i = s.items.filter(function (it) { return it.done.length >= it.sets && it.sets > 0; })[0];
      if (i) tips.push(P.exName(i.ex) + ' 上次全部完成，下次可以试 ' + ((+i.w || 0) + 2.5) + 'kg。');
    }
    $('h-tips').innerHTML = tips.map(function (t) { return '<div class="mini"><div class="l"><span style="font-size:12px;color:#B9CBDC;white-space:normal">' + esc(t) + '</span></div></div>'; }).join('');
  }

  /* ---------------- 本周小结（后端 /api/weekly 统计） ---------------- */
  function renderWeekly() {
    fetch('/api/weekly').then(function (r) { return r.ok ? r.json() : null; }).then(function (w) {
      var box = $('h-weekly'); if (!box) return;
      if (!w) { box.innerHTML = '<span style="font-size:11px;color:' + DIM + '">后端统计暂不可用（离线模式，数据仍保存在本机）</span>'; return; }
      var tw = w.thisWeek;
      var maxVol = 1;
      w.weeks.forEach(function (x) { maxVol = Math.max(maxVol, x.volume); });
      var prTxt = tw.prs > 0
        ? Object.keys(tw.prNames).map(function (ex) { return '<b style="color:' + LM + '">' + esc(P.exName ? P.exName(ex) : ex) + ' ' + tw.prNames[ex] + '</b>'; }).join('、')
        : '<span style="color:' + DIM + '">本周暂无新 PR</span>';
      var bars = w.weeks.map(function (x) {
        var pct = Math.round(x.volume / maxVol * 100);
        return '<div style="flex:1;min-width:0;text-align:center">' +
          '<div style="height:52px;display:flex;align-items:flex-end"><div style="width:100%;height:' + Math.max(pct, 2) + '%;border-radius:3px 3px 0 0;background:' + (x.start === w.thisWeek.start ? CY : 'rgba(0,229,255,.28)') + '"></div></div>' +
          '<div style="font-size:9px;color:' + DIM + ';margin-top:4px">' + x.start.slice(5).replace('-', '/') + '</div></div>';
      }).join('');
      var exs = (w.exercises || []).slice(0, 6).map(function (e) {
        return '<div class="mini"><div class="l"><span style="font-size:12px">' + esc(P.exName ? P.exName(e.ex) : e.ex) +
          '</span><i style="font-style:normal;font-size:10.5px;color:' + DIM + '">最佳 ' + e.bestW + 'kg · e1RM ' + e.bestE1rm + ' · 容量 ' + e.volume.toLocaleString() + 'kg</i></div></div>';
      }).join('');
      box.innerHTML =
        '<div class="mini"><div class="l"><span style="font-size:12px">本周训练 <b style="color:' + CY + '">' + tw.sessions + ' 次</b> · ' +
          tw.sets + ' 组 · 容量 <b style="color:' + CY + '">' + tw.volume.toLocaleString() + ' kg</b> · 连续打卡 <b style="color:' + LM + '">' + w.streak + ' 天</b></span></div></div>' +
        '<div class="mini"><div class="l"><span style="font-size:12px">本周 PR：' + prTxt + '</span></div></div>' +
        '<div style="display:flex;gap:6px;align-items:flex-end;margin:10px 0 4px">' + bars + '</div>' +
        exs;
    }).catch(function () {});
  }

  function renderAll() {
    kpis(); renderRoutines(); renderAdd(); renderItems(); renderRecent(); renderWeekly();
  }

  /* ---------------- 结束训练 ---------------- */
  function openFinish() {
    var s = P.session(); if (!s) return;
    var pg = P.sessionProgress(s);
    $('h-finish-panel').style.display = '';
    $('h-finish-panel').innerHTML =
      '<div class="done-banner" style="margin-bottom:10px">今天完成 <b>' + pg.done + ' 组</b>，累计容量 <b>' + pg.vol.toLocaleString() + ' kg</b>。' +
      '确认后写入训练记录，PR 会自动更新。</div>' +
      '<div class="rowflex" style="gap:12px">' +
      '<label style="font-size:11px;color:' + DIM + '">训练时长 <input id="h-dur" type="number" value="45" style="width:66px;display:inline-block;margin-left:4px"> 分钟</label>' +
      '<label style="font-size:11px;color:' + DIM + '">整体 RPE <input id="h-rpe" type="number" value="7" min="1" max="10" style="width:56px;display:inline-block;margin-left:4px"></label>' +
      '<button class="primary" id="h-confirm">确认保存</button>' +
      '<button class="ghost" id="h-cancel">再练一会儿</button></div>';
    $('h-cancel').onclick = function () { $('h-finish-panel').style.display = 'none'; };
    $('h-confirm').onclick = function () {
      var r = P.finishSession(+$('h-dur').value || 45, +$('h-rpe').value || 7);
      $('h-finish-panel').innerHTML =
        '<div class="done-banner">已保存：<b>' + r.written + ' 个动作</b>，总容量 <b>' + r.vol.toLocaleString() + ' kg</b>。' +
        '去「力量进度」看看曲线，或直接开始明天的计划。</div>' +
        '<div class="btnrow"><button class="primary" onclick="location.hash=\'progress\'">查看力量进度</button>' +
        '<button class="ghost" onclick="location.hash=\'log\'">训练记录</button></div>';
      renderAll();
      toast('训练已保存');
    };
  }

  $('h-finish').onclick = function () { openFinish(); };
  P.sync();

  /* 每次进入页面刷新（先从服务端同步一次再画） */
  renderAll();
  setTimeout(function () { P.sync(); renderAll(); }, 900);

  /* 服务端水合 / 跨设备同步完成后重绘（避免先渲染出 0 值与 --） */
  var redrawT = 0;
  window.addEventListener('fittwin:change', function () {
    clearTimeout(redrawT);
    redrawT = setTimeout(function () { try { renderAll(); } catch (e) {} }, 60);
  });
})();
