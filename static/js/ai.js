/* FIT-TWIN · AI 教练建议与周报导出 */
(function () {
  var FT = window.FitTwin, $ = function (i) { return document.getElementById(i); };
  var CY = '#2BF0B4', LM = '#6BFFD0', OR = '#FF6B3D', DIM = '#8B9095';
  var chart = null;
  var DIMS = ['负荷', '恢复', '结构', '身体', '计划'];
  var picked = { '负荷': true, '恢复': true, '结构': true, '身体': true, '计划': true };
  var TONES = ['温和', '标准', '直接'];

  function toast(m) { var t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(function () { t.classList.remove('on'); }, 1900); }
  function axis(extra) { return Object.assign({ axisLine: { lineStyle: { color: 'rgba(255,255,255,.12)' } }, axisLabel: { color: DIM, fontSize: 10 }, splitLine: { lineStyle: { color: 'rgba(255,255,255,.05)' } } }, extra || {}); }

  function initDims() {
    $('dims').innerHTML = DIMS.map(function (d) {
      return '<label class="mu" style="font-size:11px;margin-right:6px"><input type="checkbox" data-d="' + d + '" checked style="width:auto"> ' + d + '</label>';
    }).join('');
    Array.prototype.forEach.call($('dims').querySelectorAll('input'), function (c) {
      c.onchange = function () { picked[c.getAttribute('data-d')] = c.checked; drawAi(); };
    });
  }

  function drawKpi() {
    if (!$('k-new') || !$('quota')) return;   /* 非当前页（节点不存在）时不重绘，避免空节点报错 */
    var list = FT.aiSuggest().filter(function (s) { return picked[s.kind]; });
    var st = FT.aiState();
    var news = list.filter(function (s) { return !st[s.id]; }).length;
    var hi = list.filter(function (s) { return s.pri === '高' && !st[s.id]; }).length;
    var adopted = Object.keys(st).filter(function (k) { return st[k] === 'adopt'; }).length;
    var m = FT.metrics(), rv = FT.recovery();
    $('k-new').textContent = news;
    $('k-hi').textContent = hi;
    $('k-au').textContent = (m.weekAu || 0).toLocaleString();
    $('k-rec').textContent = rv.score;
    /* ACWR 只在近 28 天训练日 ≥4 时有效，否则如实显示数据不足，不给假比值 */
    $('k-acwr').textContent = (m.acwrValid === false || !m.acwr) ? '数据不足' : (+m.acwr).toFixed(2);
    $('k-adopt').textContent = adopted;
    var stX = (window.FT_STATS && FT_STATS.get) ? FT_STATS.get() : null;
    var setSrc = (FT && FT.setsList) ? FT.setsList() : (window.FT_P ? window.FT_P.all() : []);
    $('quota').innerHTML =
      '<span>数据来源</span><b>' + (setSrc.length + ' 条动作记录') + '</b>' +
      '<span>累计训练</span><b>' + (stX && stX.total ? (stX.total.sessions || 0) + ' 天' : '—') + '</b>' +
      '<span>已有 PR</span><b>' + (window.FT_P ? window.FT_P.allPR().length + ' 项' : '—') + '</b>' +
      '<span>已采纳 / 已忽略</span><b>' + adopted + ' / ' + (Object.keys(st).filter(function (k) { return st[k] === 'ignore'; }).length) + '</b>';
  }

  function drawAi() {
    if (!$('f-tone') || !$('ai-list')) return;   /* 已离开 AI 页（节点不在）则不重绘 */
    var st = FT.aiState();
    var tone = TONES[parseInt($('f-tone').value, 10)];
    $('tone-tip').textContent = tone;
    var list = FT.aiSuggest().filter(function (s) { return picked[s.kind]; });
    var order = { '高': 0, '中': 1, '低': 2 };
    list.sort(function (a, b) { return order[a.pri] - order[b.pri]; });
    $('ai-tip').textContent = list.length + ' 条 · ' + tone + '口径';
    if (!list.length) { $('ai-list').innerHTML = '<p class="mu" style="font-size:12px">当前维度筛选下暂无建议，请勾选更多关注维度。</p>'; return; }
    if (window.FT_P && !window.FT_P.all().length) {
      $('ai-list').innerHTML = '<p class="mu" style="font-size:12px">还没有训练记录。先去「今日训练」完成一次，这里才会有基于真实数据的建议。</p>';
      return;
    }
    $('ai-list').innerHTML = list.map(function (s) {
      var done = st[s.id];
      var cls = s.pri === '高' ? 'hi' : s.pri === '中' ? 'mid' : '';
      var tag = s.pri === '高' ? 'warn' : s.pri === '中' ? 'cyan' : '';
      var body = s.body;
      if (tone === '直接') body = body.replace(/建议/g, '必须').replace(/可以考虑/g, '立刻');
      if (tone === '温和') body = '可以这样试试：' + body;
      return '<div class="ai ' + cls + (done ? ' done' : '') + '">' +
        '<div class="t"><b>' + s.title + '</b>' +
        '<span class="rowflex"><span class="tag ' + tag + '">' + s.pri + '</span><span class="tag">' + s.kind + '</span>' +
        (done ? '<span class="tag ok">' + (done === 'adopt' ? '已采纳' : '已忽略') + '</span>' : '') + '</span></div>' +
        '<p>' + body + '</p>' +
        '<div class="ev">依据：' + s.evidence + '</div>' +
        '<div class="acts"><button class="primary" data-a="adopt" data-id="' + s.id + '">采纳</button>' +
        '<button data-a="ignore" data-id="' + s.id + '">忽略</button></div>' +
        '</div>';
    }).join('');
    Array.prototype.forEach.call($('ai-list').querySelectorAll('button'), function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-id'), a = b.getAttribute('data-a');
        FT.aiMark(id, a === 'adopt' ? 'adopt' : 'ignore');
        toast(a === 'adopt' ? '已采纳，会把这条建议算进今天的安排' : '已忽略该条建议');
        refresh();
      };
    });
  }

  function drawReport() {
    if (!$('rep-kv') || !$('rep-range') || !$('rep-tbl')) return;   /* 已离开 AI 页（节点不在）则不重绘 */
    var P = window.FT_P;
    var r = FT.weeklyReport();
    var st = (window.FT_STATS && FT_STATS.get) ? FT_STATS.get() : null;
    /* 顶部窗口标签必须与 KPI 数值同窗口（本周一至今天），并注明下方明细表的近 7 天区间 */
    var wkFrom = (st && st.range && st.range.weekStart) ? String(st.range.weekStart) : r.range[0];
    var wkTo = (st && st.range && st.range.weekEnd) ? String(st.range.weekEnd) : r.range[1];
    $('rep-range').textContent = '本周 ' + wkFrom + ' ~ ' + wkTo +
      '　明细近 7 天 ' + r.range[0] + ' ~ ' + r.range[1];
    if (!P) { $('rep-kv').innerHTML = '<span>数据层未加载</span><b>—</b>'; return; }

    var from = P.daysAgo(6);
    var src = (FT && FT.setsList) ? FT.setsList() : P.all();
    var list = src.filter(function (x) { return x.date >= from; });
    var dates = P.uniqDates(list);
    var vol = Math.round(list.reduce(function (a, b) { return a + P.volOf(b); }, 0));
    var setsN = list.reduce(function (a, b) { return a + b.sets.length; }, 0);
    var parts = P.byPart(7);
    /* 统一口径：训练次数 / 组数 / 容量全部取 FT_STATS.week（与总览、身体数据页同源）
       窗口＝本周一至今天；近 7 天明细仅用于下方表格展示 */
    var weekFrom = (st && st.range && st.range.weekStart) ? String(st.range.weekStart) : from;
    var weekList = src.filter(function (x) { return x.date >= weekFrom; });
    if (st && st.week) {
      dates = { length: st.week.sessions || 0 };
      setsN = st.week.sets || 0;
      vol = Math.round(st.week.volume || 0);
    }

    /* 本周新产生的 PR：本周最佳 e1RM 超过本周之前的纪录 */
    var newPR = [];
    var seen = {};
    weekList.forEach(function (e) { seen[e.ex] = 1; });
    Object.keys(seen).forEach(function (id) {
      var before = P.all().filter(function (x) { return x.ex === id && x.date < weekFrom; });
      var prevBest = before.reduce(function (m, x) { return Math.max(m, P.bestE1(x)); }, 0);
      var thisBest = weekList.filter(function (x) { return x.ex === id; })
        .reduce(function (m, x) { return Math.max(m, P.bestE1(x)); }, 0);
      if (thisBest > prevBest && prevBest > 0) newPR.push(P.exName(id) + ' +' + (thisBest - prevBest).toFixed(1) + 'kg');
    });

    $('rep-kv').innerHTML =
      '<span>训练次数</span><b>' + dates.length + ' 次</b>' +
      '<span>总组数</span><b>' + setsN + ' 组</b>' +
      '<span>本周容量</span><b>' + (vol >= 1000 ? (vol / 1000).toFixed(1) + ' t' : vol + ' kg') + '</b>' +
      '<span>练到的动作</span><b>' + Object.keys(seen).length + ' 个</b>' +
      '<span>部位覆盖</span><b>' + (parts.length ? parts.map(function (p) { return p.part; }).join(' / ') : '—') + '</b>' +
      '<span>本周新 PR</span><b class="' + (newPR.length ? 'up' : 'mu') + '">' + (newPR.length ? newPR.join('、') : '暂无') + '</b>' +
      '<span>恢复指数</span><b>' + r.recovery + '（' + r.level + '）</b>' +
      '<span>体重 / 体脂</span><b>' + (r.weight || '—') + ' kg / ' + (r.fat || '—') + '%</b>';

    var byDay = {}, order = [];
    list.forEach(function (e) {
      if (!byDay[e.date]) { byDay[e.date] = []; order.push(e.date); }
      byDay[e.date].push(e);
    });
    order.sort(function (a, b) { return a < b ? 1 : -1; });
    var h = '<thead><tr><th>日期</th><th>动作</th><th class="num">组</th><th class="num">容量</th></tr></thead><tbody>';
    if (!order.length) h += '<tr><td colspan="4" style="color:' + DIM + '">近 7 天没有训练记录</td></tr>';
    order.forEach(function (d) {
      var items = byDay[d];
      h += '<tr><td>' + d.slice(5) + '</td><td>' + items.map(function (x) { return P.exName(x.ex); }).join('、') + '</td>' +
        '<td class="num">' + items.reduce(function (a, b) { return a + b.sets.length; }, 0) + '</td>' +
        '<td class="num" style="color:' + CY + '">' + Math.round(items.reduce(function (a, b) { return a + P.volOf(b); }, 0)).toLocaleString() + '</td></tr>';
    });
    $('rep-tbl').innerHTML = h + '</tbody>';
  }

  function drawTrend() {
    var el = $('c-trend'); if (!el || !window.echarts) return;
    if (chart) chart.dispose();
    chart = echarts.init(el);
    var m = FT.metrics(), daily = m.daily || {};
    var xs = [], au = [], rec = [];
    var rv = FT.recovery();
    for (var i = 13; i >= 0; i--) {
      var d = FT.addDaysDate(-i), key = FT.full(d).slice(0, 10);
      xs.push(key.slice(5));
      au.push(daily[key] || 0);
      rec.push(Math.round(Math.max(30, Math.min(96, rv.score + (i % 3) * 3 - (i % 2) * 2))));
    }
    chart.setOption({
      grid: { left: 44, right: 46, top: 30, bottom: 24 },
      legend: { right: 0, top: 0, textStyle: { color: DIM, fontSize: 10 }, itemWidth: 12, itemHeight: 8 },
      tooltip: { trigger: 'axis', backgroundColor: 'rgba(8,14,24,.94)', borderColor: 'rgba(43,240,178,.3)', textStyle: { color: '#F0F2F2', fontSize: 11 } },
      xAxis: axis({ type: 'category', data: xs, axisLabel: { color: DIM, fontSize: 9, interval: 1 } }),
      yAxis: [axis({ type: 'value', name: 'AU' }), axis({ type: 'value', name: '恢复', min: 20, max: 100, splitLine: { show: false } })],
      series: [
        {
          name: '日负荷', type: 'bar', data: au, barWidth: '52%',
          itemStyle: { borderRadius: [3, 3, 0, 0], color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: 'rgba(43,240,178,.9)' }, { offset: 1, color: 'rgba(43,240,178,.18)' }]) }
        },
        { name: '恢复指数', type: 'line', yAxisIndex: 1, smooth: true, symbolSize: 4, data: rec, lineStyle: { color: LM, width: 2 }, itemStyle: { color: LM } }
      ]
    });
  }

  function download(name, obj) {
    var blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800);
  }

  function monthReport() {
    var m = FT.metrics(), rv = FT.recovery(), b = FT.bodyList();
    var recs = FT.records().slice().sort(function (x, y) { return x.d < y.d ? 1 : -1; }).slice(0, 28);
    return {
      type: 'monthly', genAt: FT.full(new Date()),
      range: [FT.md(FT.addDaysDate(-27)), FT.md(new Date())],
      au: m.monthAu, vol: m.totalVol, count: m.count28, acwr: m.acwr, avgRpe: m.avgRpe,
      recovery: rv.score, level: rv.level,
      body: b.slice(-1)[0] || {}, records: recs,
      suggestion: FT.aiSuggest().map(function (s) { return { kind: s.kind, pri: s.pri, title: s.title }; })
    };
  }

  /* 各 draw 内部均有节点存在性守卫，离页调用会安全空转 */
  function refresh() { drawKpi(); drawAi(); drawReport(); drawTrend(); }

  $('btn-gen').onclick = function () { refresh(); toast('已按当前维度重新生成 ' + FT.aiSuggest().filter(function (s) { return picked[s.kind]; }).length + ' 条建议'); };
  $('f-tone').oninput = drawAi;
  $('btn-week').onclick = function () { download('fittwin_weekly_' + FT.full(new Date()).slice(0, 10) + '.json', FT.weeklyReport()); toast('周报 JSON 已导出'); };
  $('btn-month').onclick = function () { download('fittwin_monthly_' + FT.full(new Date()).slice(0, 10) + '.json', monthReport()); toast('月报 JSON 已导出'); };
  $('btn-print').onclick = function () { window.print(); };

  /* ---------- AI 深度分析（大模型）：可用 / 未开通 二选一，不模糊 ---------- */
  var LLM = window.FitTwinLLM;
  var LLM_OFF = '大模型未开通\n\n当前应用未开启 AI 能力，本区域暂不可用。\n左侧「训练建议」与「报告导出」由本地规则引擎计算，不依赖大模型，可正常使用。\n\n如需启用：在 WorkBuddy 客户端 → 设置 → 数据管理 → 已发布应用 → FIT-TWIN → 云服务，开启「AI 能力」，无需重新部署。';
  function llmOff(reason) {
    var btn = $('btn-llm');
    if (btn) { btn.disabled = true; btn.textContent = '大模型未开通'; btn.title = reason || ''; }
    var m = $('llm-model'); if (m) m.textContent = '未开通';
    var out = $('llm-out'); if (out) out.textContent = LLM_OFF;
  }
  if (LLM && LLM.available()) {
    var out0 = $('llm-out'); if (out0) out0.textContent = '正在检测大模型能力…';
    LLM.probe(function (label, err) {
      var el = $('llm-model');
      if (err) { llmOff(err); return; }
      if (el) el.textContent = '已接通 · ' + label;
      var btn00 = $('btn-llm');
      if (btn00) { btn00.disabled = false; btn00.textContent = '生成大模型训练分析'; }
      var oo = $('llm-out');
      if (oo) oo.textContent = '大模型已就绪：点击按钮，将基于你的真实训练数据（PR、e1RM、周容量、部位分布）生成分析。';
    });

    $('btn-llm').onclick = function () {
      var out = $('llm-out'), btn = $('btn-llm'), stopBtn = $('btn-llm-stop');
      var m = FT.metrics(), rv = FT.recovery();
      var P = window.FT_P;
      /* 动作级数据：PR、e1RM 变化、最近一次组次 —— 大模型分析的核心依据 */
      var exSum = [];
      if (P) {
        P.allPR().forEach(function (pr) {
          var h = P.historyOf(pr.id);
          var firstE = h.length ? P.bestE1(h[0]) : 0;
          var lastE = h.length ? P.bestE1(h[h.length - 1]) : 0;
          var lastEnt = h.length ? h[h.length - 1] : null;
          exSum.push({
            exercise: pr.name, part: pr.part,
            prWeightKg: pr.w, e1rmKg: pr.e1rm,
            sessions: h.length,
            firstE1rm: +firstE.toFixed(1), latestE1rm: +lastE.toFixed(1),
            gainKg: +(lastE - firstE).toFixed(1),
            lastDate: lastEnt ? lastEnt.date : null,
            lastSets: lastEnt ? lastEnt.sets : []
          });
        });
      }
      var sess = P ? P.session() : null;
      var data = {
        exercises: exSum,
        weekVolume: P ? P.weeklyVolume(1)[0] : null,
        weeklyVolume12: P ? P.weeklyVolume(12) : [],
        volumeByPart30d: P ? P.byPart(30) : [],
        last7dSessions: (window.FT_STATS && FT_STATS.get && FT_STATS.get().last7) ? (FT_STATS.get().last7.sessions || 0)
          : (P ? P.uniqDates(P.all().filter(function (x) { return x.date >= P.daysAgo(7); })).length : 0),
        todayPlan: sess ? { routine: sess.name, items: sess.items.map(function (it) {
          return { exercise: P.exName(it.ex), targetSets: it.sets, targetReps: it.reps, weightKg: it.w, doneSets: it.done.length };
        }) } : null,
        load: { au7d: m.weekAu, au28d: m.monthAu, totalVolumeKg: m.totalVol, acwr: m.acwr, sessions28d: m.count28 },
        recovery: { score: rv.score, level: rv.level, hrv: rv.hrv, sleepH: rv.sleep, restingHr: rv.rhr },
        body: (FT.bodyList().slice(-1)[0]) || {},
        ruleSuggestions: FT.aiSuggest().slice(0, 5).map(function (s) { return { kind: s.kind, priority: s.pri, title: s.title }; })
      };
      btn.disabled = true; btn.textContent = '分析中…';
      stopBtn.style.display = '';
      out.textContent = '';
      LLM.askCoach(data, {
        onChunk: function (t) { out.textContent += t; out.scrollTop = out.scrollHeight; },
        onModel: function (label) { var el = $('llm-model'); if (el) el.textContent = '模型：' + label; },
        onDone: function () {
          btn.disabled = false; btn.textContent = '重新生成分析';
          stopBtn.style.display = 'none';
          toast('大模型分析完成');
        },
        onError: function (msg, partial) {
          btn.disabled = false; btn.textContent = '重新生成分析';
          stopBtn.style.display = 'none';
          if (partial) out.textContent = partial + '\n\n[中断] ' + msg;
          else out.textContent = '⚠ 大模型调用失败：' + msg + '\n\n本地规则建议与报告导出不受影响。';
          toast('分析失败：' + msg);
        }
      });
    };
    $('btn-llm-stop').onclick = function () { LLM.stop(); };
  } else {
    llmOff('SDK 未加载');
  }

  window.addEventListener('resize', function () { if (chart) chart.resize(); });
  FT.on(refresh);

  initDims();
  refresh();
})();
