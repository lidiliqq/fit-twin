/* ============================================================
   FIT-TWIN 个人版 · 今日训练 home.js
   打开就知道今天练什么 → 每组点一下 → 结束保存。
   练某个动作前先看 3D 示范（跳动作手册），不用再去网上找教程。
   ============================================================ */
(function () {
  'use strict';
  var P = window.FT_P, FT = window.FitTwin;
  if (!P) return;

  var CY = '#2BF0B4', LM = '#6BFFD0', DIM = '#8B9095';
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function toast(m) {
    var t = $('toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; document.body.appendChild(t); }
    t.textContent = m; t.classList.add('on');
    clearTimeout(t._tm); t._tm = setTimeout(function () { t.classList.remove('on'); }, 2100);
  }
  var WD = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  var swapFor = -1;   /* 正在替换动作的清单序号，-1 表示未在替换 */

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
    /* 统一口径：本周次数 / 容量来自 FT_STATS.week（与总览、身体页、AI 周报同源） */
    var st = (window.FT_STATS && FT_STATS.get) ? FT_STATS.get() : null;
    var wk = (st && st.week) ? { sessions: st.week.sessions || 0, vol: st.week.volume || 0 }
      : (P.weeklyVolume(1)[0] || { sessions: 0, vol: 0 });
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
      /* 动作名最多显示 3 个，超出省略，让模板卡更简洁 */
      var names = r.items.map(function (it) { return P.exName(it.ex); });
      var brief = names.slice(0, 3).join(' · ') + (names.length > 3 ? ' 等' : '');
      return '<div class="routine' + (r.id === cur ? ' on' : '') + '" data-r="' + r.id + '">' +
        '<div class="rn"><b>' + esc(r.name) + '</b><span class="tag' + (r.id === cur ? ' ok' : '') + '">' +
        (r.id === cur ? '进行中' : r.items.length + ' 个动作') + '</span></div>' +
        '<div class="rl">' + esc(brief) + '</div></div>';
    }).join('') +
      '<p class="hint">点模板开始今天的训练；已打勾的组会保留。</p>';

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

  /* 组间倒计时：只更新秒数，不整页重绘；到点提示并清除计时 */
  var restTimer = 0;
  function startRestTick() {
    clearInterval(restTimer);
    var s = P.session();
    if (!s || !s.restEnd || s.restEnd <= Date.now()) return;
    restTimer = setInterval(function () {
      var el = document.getElementById('h-rest-t');
      if (!el) { clearInterval(restTimer); return; }
      var left = Math.ceil((s.restEnd - Date.now()) / 1000);
      if (left <= 0) {
        clearInterval(restTimer);
        P.clearRest();
        el.textContent = '休息结束';
        var bar = document.getElementById('h-rest');
        if (bar) bar.className = 'rest-bar due';
        toast('休息结束，可以上下一组');
        return;
      }
      el.textContent = left + 's';
    }, 500);
  }

  /* ---------------- 今日清单 ---------------- */
  /* 统一单位口径：负重行走类按「米」计，其余按「次」计。
     优先进/出 session 时写入的 it.unit；旧 session 无 unit 时按动作模式兜底推断，保证旧数据可读 */
  function itemUnit(it) {
    if (it && (it.unit === '米' || it.unit === '次')) return it.unit;
    var a = P.ex(it && it.ex);
    var m = (a && a.mode) ? String(a.mode) : '';
    return /负重行走|负重走|农夫/.test(m) ? '米' : '次';
  }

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

    /* 训练台当前动作：点击动作标题切换，3D 训练室读取后高亮其目标肌群 */
    var curAct = '';
    try { curAct = localStorage.getItem('fittwin_cur_action') || ''; } catch (e) { }
    var curIds = s.items.map(function (it) { return it.ex; });
    if (!curAct || curIds.indexOf(curAct) < 0) {
      curAct = curIds[0] || '';
      try { localStorage.setItem('fittwin_cur_action', curAct); } catch (e) { }
    }

    var banner = s.finished
      ? '<div class="done-banner" style="margin-bottom:10px">今天这次训练已保存（' + (s.dur || 45) + ' 分钟 · RPE ' + (s.rpe || 7) + '）。' +
        '想加练就继续打勾，再点结束会覆盖同一天的记录。' +
        '<div class="btnrow" style="margin-top:8px"><button class="primary" data-go="progress">看力量进度</button>' +
        '<button class="ghost" data-go="log">训练记录</button></div></div>'
      : '';

    /* 组间倒计时条：默认 120 秒（可用区间 90—180），可改；计时状态存在服务端会话里，刷新继续 */
    var restSec = s.restSec || 120;
    var restHtml;
    if (s.restEnd && s.restEnd > Date.now()) {
      restHtml = '<div class="rest-bar on" id="h-rest"><span class="rb-l">组间休息</span>' +
        '<b id="h-rest-t">' + Math.ceil((s.restEnd - Date.now()) / 1000) + 's</b>' +
        '<button class="ghost" data-rest="add">+30 秒</button>' +
        '<button class="ghost" data-rest="skip">跳过</button></div>';
    } else {
      restHtml = '<div class="rest-bar" id="h-rest"><span class="rb-l">组间计时</span>' +
        '<label>每组休息 <input id="h-rest-sec" type="number" min="0" max="600" step="15" value="' + restSec + '"> 秒</label>' +
        '<button class="ghost" data-rest="start">开始计时</button></div>';
    }

    /* 训练中加组/减组的改动原因记录 */
    var mods = s.mods || [];
    var modsHtml = mods.length ? '<div class="mods-box"><b>训练中改动记录（' + mods.length + '）</b>' +
      mods.map(function (m) {
        var n = m.t === 'add' ? '加组' : (m.t === 'del' ? '减组' : (m.t === 'swap' ? '替换动作' : '改动'));
        var who = m.t === 'swap'
          ? esc(P.exName(m.ex)) + ' → ' + esc(P.exName(m.to))
          : esc(P.exName(m.ex)) + (m.k ? ' 第 ' + m.k + ' 组' : '');
        return '<div class="mod-line"><span>' + n + '</span>' + who +
          ' · 原因：' + esc(m.reason || '未填写') + '</div>';
      }).join('') + '</div>' : '';

    $('h-items').innerHTML = banner + restHtml + s.items.map(function (it, i) {
      var a = P.ex(it.ex);
      var last = P.lastOf(it.ex), pr = P.prOf(it.ex);
      /* seed 演示数据不算"上次成绩"，避免新手看到"上次 57.5kg"而困惑 */
      var lastIsSeed = !!(last && String(last.id || '').indexOf('seed-') === 0);
      var u = itemUnit(it);
      var lastTxt = (last && !lastIsSeed) ? ('上次 ' + (P.topW(last) || '自重') + (P.topW(last) ? 'kg' : '') + ' × ' + (P.repsOf(last) / Math.max(1, last.sets.length)).toFixed(0) + u) : '首次训练';
      var log = it.log || [];
      var doneN = 0, volIt = 0;
      log.forEach(function (x) {
        if (x.st === 'done') { doneN++; volIt += (+x.w || 0) * (+x.r || 0); }
      });
      var trs = log.map(function (row, k) {
        var st = row.st || 'todo';
        var cls = st === 'done' ? ' is-done' : (st === 'undone' ? ' is-undone' : (st === 'rest' ? ' is-rest' : ''));
        return '<tr class="srow' + cls + '">' +
          '<td class="sn">' + (k + 1) + '</td>' +
          '<td><input class="sg-w" type="number" step="2.5" min="0" data-i="' + i + '" data-k="' + k + '" data-f="w" value="' + (row.w || '') + '" placeholder="0"></td>' +
          '<td><input class="sg-r" type="number" min="0" data-i="' + i + '" data-k="' + k + '" data-f="r" value="' + (row.r || '') + '" placeholder="0"></td>' +
          '<td><input class="sg-rpe" type="number" min="0" max="10" step="0.5" data-i="' + i + '" data-k="' + k + '" data-f="rpe" value="' + (row.rpe || '') + '" placeholder="-"></td>' +
          '<td><input class="sg-note" type="text" maxlength="40" data-i="' + i + '" data-k="' + k + '" data-f="note" value="' + esc(row.note || '') + '" placeholder="备注"></td>' +
          '<td class="sg-st">' +
          ['done', 'undone', 'rest'].map(function (v) {
            var lb = v === 'done' ? '完成' : (v === 'undone' ? '未完成' : '休息中');
            return '<button class="stb ' + v + (st === v ? ' on' : '') + '" data-i="' + i + '" data-k="' + k + '" data-st="' + v + '">' + lb + '</button>';
          }).join('') +
          '<button class="stx" data-i="' + i + '" data-k="' + k + '" data-delrow="1" title="减这一组">×</button>' +
          '</td></tr>';
      }).join('');
      return '<div class="ex-row' + (curAct === a.id ? ' cur' : '') + (log.length && doneN >= log.length ? ' done-all' : '') + '" data-row="' + i + '" data-act="' + a.id + '">' +
        '<div class="ex-hd"><div class="ex-nm"><b>' + esc(a.name) + '</b>' +
        '<span class="tag cyan">' + esc(a.part) + '</span>' +
        '<span class="tag">' + esc(a.equip) + '</span>' +
        (pr.w && !lastIsSeed ? '<span class="tag">PR ' + pr.w + 'kg</span>' : '') + '</div>' +
        '<div class="ex-sum">' + doneN + '/' + log.length + ' 组 · ' + Math.round(volIt).toLocaleString() + ' kg</div></div>' +
        '<table class="setgrid"><thead><tr><th>组</th><th>重量 kg</th><th>' + (u === '米' ? '距离 m' : '次数') + '</th><th>RPE</th><th>备注</th><th>状态</th></tr></thead>' +
        '<tbody>' + trs + '</tbody></table>' +
        '<div class="ex-foot"><div class="ex-best">' + esc(lastTxt) + '</div>' +
        '<div class="ex-ops"><button data-addrow="' + i + '">+ 加一组</button>' +
        '<button data-demo="' + a.id + '">看 3D 示范</button>' +
        '<button class="ghost" data-stage="' + a.id + '">3D 训练室</button>' +
        '<button class="ghost" data-swap="' + i + '">替换动作</button>' +
        '<button class="ghost" data-del="' + i + '">移除动作</button></div></div>' +
        (swapFor === i ? '<div class="swap-box">' +
          '<div class="swap-hd"><b>把「' + esc(a.name) + '」换成</b>' +
          '<input id="h-swap-reason" class="swap-reason" type="text" maxlength="40" placeholder="替换原因（可留空：器械被占 / 关节不适 / 教练调整）">' +
          '<button class="ghost" data-swapcancel="1">取消</button></div>' +
          '<div class="swap-list">' + P.CAT.filter(function (x) { return x.id !== a.id; }).map(function (x) {
            return '<button class="ghost" data-swapgo="' + x.id + '">' + esc(x.name) +
              '<i>' + esc(x.part) + ' · ' + esc(x.equip) + '</i></button>';
          }).join('') + '</div></div>' : '') +
        '</div>';
    }).join('') + modsHtml;

    /* 组间计时条 */
    Array.prototype.forEach.call(document.querySelectorAll('#h-items [data-rest]'), function (el) {
      el.onclick = function () {
        var act = el.getAttribute('data-rest');
        if (act === 'start') P.startRest();
        else if (act === 'skip') P.clearRest();
        else if (act === 'add') P.addRest(30);
        renderItems();
      };
    });
    var secIn = $('h-rest-sec');
    if (secIn) secIn.onchange = function () { P.setRestSec(+secIn.value || 0); renderItems(); };

    /* 每组状态：完成 / 未完成 / 休息中 */
    Array.prototype.forEach.call(document.querySelectorAll('#h-items .stb'), function (el) {
      el.onclick = function () {
        var i = +el.getAttribute('data-i'), k = +el.getAttribute('data-k'), st = el.getAttribute('data-st');
        P.setRow(i, k, { st: st });
        if (st === 'done' || st === 'rest') P.startRest();   /* 完成后自动开始组间倒计时 */
        renderItems(); kpis();
      };
    });
    /* 组次字段：重量 / 次数 / RPE / 备注 */
    Array.prototype.forEach.call(document.querySelectorAll('#h-items .setgrid input'), function (el) {
      el.onchange = function () {
        var i = +el.getAttribute('data-i'), k = +el.getAttribute('data-k'), f = el.getAttribute('data-f');
        var patch = {}; patch[f] = el.value;
        P.setRow(i, k, patch);
        kpis();
        if (f === 'note' || f === 'rpe') return;   /* 不重绘，避免打断连续输入 */
        renderItems();
      };
    });
    /* 加一组 / 减一组：记录原因 */
    Array.prototype.forEach.call(document.querySelectorAll('#h-items [data-addrow]'), function (el) {
      el.onclick = function () {
        var i = +el.getAttribute('data-addrow');
        var r = prompt('加一组的原因（可留空：状态好 / 教练要求 / 补容量）', '状态好');
        if (r === null) return;
        P.addRow(i, r);
        renderItems(); kpis(); toast('已加一组');
      };
    });
    Array.prototype.forEach.call(document.querySelectorAll('#h-items [data-delrow]'), function (el) {
      el.onclick = function () {
        var i = +el.getAttribute('data-i'), k = +el.getAttribute('data-k');
        var r = prompt('减掉第 ' + (k + 1) + ' 组的原因（可留空：时间不够 / 太累 / 器械被占）', '');
        if (r === null) return;
        P.delRow(i, k, r);
        renderItems(); kpis(); toast('已减一组');
      };
    });
    /* 训练台选中动作：写入当前动作，3D 训练室据此高亮目标肌群 */
    Array.prototype.forEach.call(document.querySelectorAll('#h-items .ex-hd'), function (el) {
      el.onclick = function () {
        var row = el.parentNode;
        var id = row ? row.getAttribute('data-act') : '';
        if (!id) return;
        try { localStorage.setItem('fittwin_cur_action', id); } catch (e) { }
        Array.prototype.forEach.call(document.querySelectorAll('#h-items .ex-row'), function (r) {
          r.classList.toggle('cur', r === row);
        });
        toast('已选中「' + P.exName(id) + '」· 3D 训练室将高亮其目标肌群');
      };
    });
    /* 3D 训练室：带当前动作进入，人体高亮其目标肌群 */
    Array.prototype.forEach.call(document.querySelectorAll('#h-items [data-stage]'), function (el) {
      el.onclick = function () {
        try { localStorage.setItem('fittwin_cur_action', el.getAttribute('data-stage')); } catch (e) { }
        location.hash = 'stage';
      };
    });
    /* 3D 示范 */
    Array.prototype.forEach.call(document.querySelectorAll('#h-items [data-demo]'), function (el) {
      el.onclick = function () {
        try { localStorage.setItem('fittwin_lib_ex', el.getAttribute('data-demo')); } catch (e) { }
        location.hash = 'library';
      };
    });
    /* 替换动作：选新动作 + 记录原因 */
    Array.prototype.forEach.call(document.querySelectorAll('#h-items [data-swap]'), function (el) {
      el.onclick = function () {
        var i = +el.getAttribute('data-swap');
        swapFor = (swapFor === i ? -1 : i);
        renderItems(); kpis();
      };
    });
    Array.prototype.forEach.call(document.querySelectorAll('#h-items [data-swapgo]'), function (el) {
      el.onclick = function () {
        var ri = document.getElementById('h-swap-reason');
        var reason = ri ? ri.value : '';
        var idx = swapFor;
        P.swapInSession(idx, el.getAttribute('data-swapgo'), reason);
        swapFor = -1;
        renderAll(); toast('已替换动作，原因已记录');
      };
    });
    Array.prototype.forEach.call(document.querySelectorAll('#h-items [data-swapcancel]'), function (el) {
      el.onclick = function () { swapFor = -1; renderItems(); kpis(); };
    });
    /* 移除动作 */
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

    startRestTick();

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
    $('h-tips').innerHTML = tips.map(function (t) { return '<div class="mini"><div class="l"><span style="font-size:12px;color:#BFC4C8;white-space:normal">' + esc(t) + '</span></div></div>'; }).join('');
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
          '<div style="height:52px;display:flex;align-items:flex-end"><div style="width:100%;height:' + Math.max(pct, 2) + '%;border-radius:3px 3px 0 0;background:' + (x.start === w.thisWeek.start ? CY : 'rgba(43,240,178,.28)') + '"></div></div>' +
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

  /* ---------------- 训练前自检（文案全部取自 FT_SAFETY.PREP / DISCLAIM） ---------------- */
  function safetyCol(title, arr) {
    if (!arr || !arr.length) return '';
    return '<div class="sp-col"><b>' + esc(title) + '</b><ul>' +
      arr.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></div>';
  }
  function renderSafety() {
    var box = $('h-prep'); if (!box) return;
    var S = window.FT_SAFETY;
    if (!S || !S.PREP) { box.innerHTML = '<div class="sp-empty">安全文案数据源未加载</div>'; return; }
    box.innerHTML =
      safetyCol('热身', S.PREP.warm) +
      safetyCol('关节活动', S.PREP.joint) +
      safetyCol('不适即停', S.PREP.stop);
    var n = $('h-prep-note');
    if (n) n.textContent = (S.DISCLAIM && S.DISCLAIM.exercise) || '';
  }

  function renderAll() {
    renderSafety();
    kpis(); renderRoutines(); renderAdd(); renderItems(); renderRecent(); renderWeekly();
  }

  /* ---------------- 结束训练 ---------------- */
  function openFinish() {
    var s = P.session(); if (!s) return;
    var sum = P.sessionSummary(s);
    $('h-finish-panel').style.display = '';
    var prHtml = sum.prs.length
      ? '<div class="sum-row"><span>PR</span><em class="ok">刷新 ' + sum.prs.length + ' 项</em></div>' +
        sum.prs.map(function (p) { return '<div class="mod-line"><span>PR</span>' + esc(p.name) + '：' + esc(p.txt) + '</div>'; }).join('')
      : '<div class="sum-row"><span>PR</span><em>本次未刷新（历史最好成绩保持不变）</em></div>';
    var exHtml = sum.exs.map(function (e) {
      return '<div class="mod-line"><span>' + e.sets + '组</span>' + esc(e.name) +
        ' · 容量 ' + e.vol.toLocaleString() + 'kg' + (e.maxW ? ' · 最大 ' + e.maxW + 'kg' : '') +
        (e.avgRpe ? ' · 平均 RPE ' + e.avgRpe : '') + '</div>';
    }).join('');
    $('h-finish-panel').innerHTML =
      '<div class="done-banner" style="margin-bottom:10px">今天完成 <b>' + sum.sets + ' 组</b>，累计容量 <b>' + sum.vol.toLocaleString() + ' kg</b>。' +
      '确认后写入训练记录（SQLite 持久化），PR 会自动更新。</div>' +
      '<div class="sum-box"><b>本次汇总</b>' +
      '<div class="sum-row"><span>组数</span><em>' + sum.sets + ' 组</em></div>' +
      '<div class="sum-row"><span>总容量</span><em>' + sum.vol.toLocaleString() + ' kg</em></div>' +
      prHtml +
      '<div class="sum-row"><span>身体负荷</span><em class="' + (sum.load.level === '偏高' ? 'warn' : '') + '">' + esc(sum.load.level) + '</em></div>' +
      '<div class="mod-line" style="border:none"><span>提示</span>' + esc(sum.load.text) + '</div>' +
      (exHtml ? '<div style="margin-top:6px">' + exHtml + '</div>' : '') +
      (sum.mods && sum.mods.length ? '<div class="mod-line" style="border:none"><span>改动</span>训练中加/减组 ' + sum.mods.length + ' 次，原因已记入记录</div>' : '') +
      '</div>' +
      '<div class="rowflex" style="gap:12px">' +
      '<label style="font-size:11px;color:' + DIM + '">训练时长 <input id="h-dur" type="number" value="45" style="width:66px;display:inline-block;margin-left:4px"> 分钟</label>' +
      '<label style="font-size:11px;color:' + DIM + '">整体 RPE <input id="h-rpe" type="number" value="7" min="1" max="10" style="width:56px;display:inline-block;margin-left:4px"></label>' +
      '<button class="primary" id="h-confirm">确认保存</button>' +
      '<button class="ghost" id="h-cancel">再练一会儿</button></div>';
    $('h-cancel').onclick = function () { $('h-finish-panel').style.display = 'none'; };
    $('h-confirm').onclick = function () {
      var r = P.finishSession(+$('h-dur').value || 45, +$('h-rpe').value || 7);
      var sm = (r && r.summary) || sum;
      $('h-finish-panel').innerHTML =
        '<div class="done-banner">已保存：<b>' + r.written + ' 个动作</b> / <b>' + sm.sets + ' 组</b>，总容量 <b>' + r.vol.toLocaleString() + ' kg</b>。' +
        (sm.prs.length ? '刷新 PR <b>' + sm.prs.length + '</b> 项。' : '本次未刷新 PR。') +
        '负荷判断：<b>' + esc(sm.load.level) + '</b>。刷新页面或退出重进，记录仍在。</div>' +
        '<div class="btnrow"><button class="primary" onclick="location.hash=\'log\'">看本次组级明细</button>' +
        '<button class="ghost" onclick="location.hash=\'progress\'">力量进度</button></div>';
      renderAll();
      toast('训练已保存');
    };
  }

  $('h-finish').onclick = function () { openFinish(); };

  /* ---------------- 辅助板块折叠 ----------------
     核心「今天练这些」始终展开；自检 / 加动作 / 信息复盘默认收起，
     点标题展开，状态记本地（ft-home-fold-<key>）。 */
  function setupFolds() {
    var boxes = document.querySelectorAll('#app .card.fold[data-fold], #app .panel.fold-panel[data-fold]');
    Array.prototype.forEach.call(boxes, function (box) {
      var key = box.getAttribute('data-fold');
      if (!key || box.dataset.foldReady) return;
      box.dataset.foldReady = '1';
      var head = box.querySelector(':scope > h4, :scope > h3');
      if (!head) return;
      var open = false;
      try { open = localStorage.getItem('ft-home-fold-' + key) === '1'; } catch (e) {}
      box.classList.toggle('open', open);
      head.setAttribute('role', 'button');
      head.setAttribute('tabindex', '0');
      function toggle() {
        var now = box.classList.toggle('open');
        try { localStorage.setItem('ft-home-fold-' + key, now ? '1' : '0'); } catch (e) {}
        window.dispatchEvent(new Event('resize'));
      }
      head.onclick = toggle;
      head.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } };
    });
  }
  setupFolds();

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
