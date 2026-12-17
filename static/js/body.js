/* FIT-TWIN · 身体指标与恢复 */
(function () {
  var FT = window.FitTwin;
  var CY = '#2BF0B4', LM = '#6BFFD0', OR = '#FF6B3D', DIM = '#8B9095';
  var $ = function (id) { return document.getElementById(id); };
  var charts = {};

  /* ---------- 时间窗（近 4 / 6 / 8 周）与来源标注 ---------- */
  var WEEKS = 4;
  function winFrom(w) {
    var d = new Date();
    d.setDate(d.getDate() - ((w || WEEKS) * 7 - 1));
    return FT.full ? FT.full(d) : d.toISOString().slice(0, 10);
  }
  function windowed() {
    var from = winFrom(WEEKS);
    return FT.bodyList().filter(function (x) { return String(x.date || '').slice(0, 10) >= from; });
  }
  function isSeedRow(x) {
    if (!x) return false;
    if (/^seed-/.test(String(x.id || ''))) return true;
    return x.demo === true || x.src === 'demo';
  }
  function srcTag(x) {
    return isSeedRow(x)
      ? '<span class="tag warn" title="来自 seed- 演示数据，可清空，不计入真实记录">演示估算值</span>'
      : '<span class="tag cyan" title="本机录入，已写入 data/fittwin.db">本机记录</span>';
  }
  function markWin() {
    ['b-win', 'b-win-g', 'b-win-p'].forEach(function (id) {
      var el = $(id); if (el) el.textContent = '近 ' + WEEKS + ' 周';
    });
    var box = $('b-win-chips');
    if (!box) return;
    Array.prototype.forEach.call(box.querySelectorAll('.chip'), function (el) {
      el.classList.toggle('on', +el.getAttribute('data-w') === WEEKS);
      el.onclick = function () { WEEKS = +el.getAttribute('data-w'); refresh(); };
    });
  }

  function axis(extra) {
    return Object.assign({
      axisLine: { lineStyle: { color: 'rgba(255,255,255,.12)' } },
      axisLabel: { color: DIM, fontSize: 10 },
      splitLine: { lineStyle: { color: 'rgba(255,255,255,.05)' } }
    }, extra || {});
  }
  function mk(id) {
    var el = $(id); if (!el || !window.echarts) return null;
    if (charts[id]) { charts[id].dispose(); }
    var c = echarts.init(el); charts[id] = c; return c;
  }
  function toast(m) {
    var t = $('toast'); t.textContent = m; t.classList.add('on');
    clearTimeout(t._tm); t._tm = setTimeout(function () { t.classList.remove('on'); }, 2000);
  }

  /* ---------- KPI ---------- */
  function drawKpi() {
    if (!$('k-w') || !$('k-rec')) return;   /* 非当前页（节点不存在）时不重绘，避免空节点报错 */
    var b = FT.bodyList(), last = b[b.length - 1] || {}, rv = FT.recovery(), m = FT.metrics();
    $('k-w').textContent = last.weight != null ? last.weight.toFixed(1) : '—';
    $('k-f').textContent = last.fat != null ? last.fat.toFixed(1) : '—';
    $('k-waist').textContent = last.waist != null ? last.waist.toFixed(1) : '—';
    $('k-rec').textContent = rv.score;
    $('k-acwr').textContent = (m.acwr || 0).toFixed(2);
    $('k-au').textContent = (m.weekAu || 0).toLocaleString();
  }

  /* ---------- 主趋势：体重 + 体脂 ---------- */
  function emptyTip(id, txt) {
    var c = mk(id); if (!c) return;
    c.setOption({ title: { text: txt, left: 'center', top: 'middle', textStyle: { color: DIM, fontSize: 12, fontWeight: 400 } } });
  }

  function drawMain() {
    if (!FT.bodyList().length) { emptyTip('c-main', '还没有身体数据，在左侧填第一条（体重必填）'); return; }
    var b = windowed();
    if (!b.length) { emptyTip('c-main', '近 ' + WEEKS + ' 周还没有记录，换 6 周或 8 周看看'); return; }
    var c = mk('c-main'); if (!c) return;
    var xs = b.map(function (x) { return x.date.slice(5); });
    c.setOption({
      grid: { left: 46, right: 48, top: 34, bottom: 26 },
      tooltip: { trigger: 'axis', backgroundColor: 'rgba(8,14,24,.94)', borderColor: 'rgba(43,240,178,.3)', textStyle: { color: '#F0F2F2', fontSize: 11 } },
      legend: { data: ['体重', '体脂率'], right: 6, top: 0, textStyle: { color: DIM, fontSize: 10 }, itemWidth: 12, itemHeight: 8 },
      xAxis: axis({ type: 'category', data: xs, boundaryGap: false }),
      yAxis: [
        axis({ type: 'value', name: 'kg', nameTextStyle: { color: DIM, fontSize: 10 }, scale: true, splitLine: { lineStyle: { color: 'rgba(255,255,255,.05)' } } }),
        axis({ type: 'value', name: '%', nameTextStyle: { color: DIM, fontSize: 10 }, scale: true, splitLine: { show: false } })
      ],
      series: [
        {
          name: '体重', type: 'line', smooth: true, symbolSize: 5, data: b.map(function (x) { return x.weight; }),
          lineStyle: { width: 2, color: CY }, itemStyle: { color: CY },
          areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: 'rgba(43,240,178,.28)' }, { offset: 1, color: 'rgba(43,240,178,0)' }]) },
          markLine: { silent: true, symbol: 'none', label: { color: DIM, fontSize: 9, formatter: '均值 {c}' }, lineStyle: { color: 'rgba(43,240,178,.35)', type: 'dashed' }, data: [{ type: 'average' }] }
        },
        {
          name: '体脂率', type: 'line', smooth: true, yAxisIndex: 1, symbolSize: 5,
          data: b.map(function (x) { return x.fat; }), lineStyle: { width: 2, color: LM }, itemStyle: { color: LM }
        }
      ]
    });
  }

  /* ---------- 恢复环 ---------- */
  function drawRing() {
    if (!$('dial') || !$('rec-kv')) return;   /* 已离开身体页（节点不在）则不重绘 */
    var rv = FT.recovery(), R = 56, C = 2 * Math.PI * R;
    var col = rv.score >= 80 ? LM : rv.score >= 65 ? CY : rv.score >= 50 ? '#FFD84D' : OR;
    $('dial').innerHTML =
      '<svg width="132" height="132" viewBox="0 0 132 132">' +
      '<circle cx="66" cy="66" r="' + R + '" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="9"/>' +
      '<circle cx="66" cy="66" r="' + R + '" fill="none" stroke="' + col + '" stroke-width="9" stroke-linecap="round" ' +
      'stroke-dasharray="' + C + '" stroke-dashoffset="' + (C * (1 - rv.score / 100)).toFixed(1) + '" style="filter:drop-shadow(0 0 8px ' + col + '88)"/>' +
      '</svg><div class="val"><b style="color:' + col + '">' + rv.score + '</b><i>' + rv.level + '</i></div>';
    $('rec-day').textContent = (rv.body && rv.body.date ? String(rv.body.date).slice(0, 10) : '—');
    var sbox = $('rec-src');
    if (sbox) sbox.innerHTML = rv.body ? srcTag(rv.body) : '';
    $('rec-kv').innerHTML =
      '<span>HRV</span><b>' + rv.hrv + ' ms</b>' +
      '<span>睡眠</span><b>' + rv.sleep + ' h</b>' +
      '<span>静息心率</span><b>' + rv.rhr + ' bpm</b>' +
      '<span>ACWR</span><b>' + rv.acwr.toFixed(2) + '</b>' +
      '<span>平均 RPE</span><b>' + rv.avgRpe + '</b>' +
      '<span>体重变化</span><b class="' + (rv.delta < 0 ? 'up' : rv.delta > 0 ? 'down' : 'mu') + '">' + (rv.delta > 0 ? '+' : '') + rv.delta + ' kg</b>';

    var note = $('rec-note');
    if (note) {
      note.innerHTML = '恢复指数 = 100 − 负荷扣分（ACWR 超 1 的幅度 × 60，平均 RPE 超 6 的幅度 × 4）'
        + ' + HRV 加分（相对 60 ms）+ 睡眠加分（相对 7 h）− 静息心率扣分（超 56 bpm），结果截断在 18—98。'
        + 'ACWR 0.8—1.3 为安全区，高于 1.5 受伤风险明显升高；HRV 只看个人趋势（与个人近 4 周基线比），不与别人横向比较。'
        + (rv.body ? ' 本次数据来源：' + (isSeedRow(rv.body) ? '演示估算值（seed- 演示数据）' : '本机录入（SQLite body 表）') : '')
        + " <span class=\"sf-inline\">" + safetyText('recovery') + '</span>';
    }

    var c = mk('c-rec'); if (!c) return;
    var tr = rv.trend;
    c.setOption({
      grid: { left: 32, right: 10, top: 14, bottom: 20 },
      tooltip: { trigger: 'axis', backgroundColor: 'rgba(8,14,24,.94)', borderColor: 'rgba(43,240,178,.3)', textStyle: { color: '#F0F2F2', fontSize: 11 } },
      xAxis: axis({ type: 'category', data: tr.map(function (x) { return x.date.slice(5); }), axisLine: { lineStyle: { color: 'rgba(255,255,255,.12)' } } }),
      yAxis: axis({ type: 'value', min: 20, max: 100 }),
      series: [{
        type: 'bar', data: tr.map(function (x) { return x.score; }), barWidth: '52%',
        itemStyle: { borderRadius: [3, 3, 0, 0], color: function (p) { return p.value >= 65 ? CY : OR; } }
      }]
    });
  }

  /* ---------- 围度 ---------- */
  function drawGirth() {
    if (!FT.bodyList().length) { emptyTip('c-girth', '记录后显示腰 / 胸 / 臂 / 腿围度变化'); return; }
    var b = windowed();
    if (!b.length) { emptyTip('c-girth', '近 ' + WEEKS + ' 周没有围度数据，换更长的时间窗试试'); return; }
    var c = mk('c-girth'); if (!c) return;
    var xs = b.map(function (x) { return x.date.slice(5); });
    var line = function (name, key, col) {
      return { name: name, type: 'line', smooth: true, symbol: 'none', data: b.map(function (x) { return x[key]; }), lineStyle: { width: 1.8, color: col }, itemStyle: { color: col } };
    };
    c.setOption({
      grid: { left: 40, right: 12, top: 34, bottom: 24 },
      tooltip: { trigger: 'axis', backgroundColor: 'rgba(8,14,24,.94)', borderColor: 'rgba(43,240,178,.3)', textStyle: { color: '#F0F2F2', fontSize: 11 } },
      legend: { right: 4, top: 0, textStyle: { color: DIM, fontSize: 10 }, itemWidth: 12, itemHeight: 8 },
      xAxis: axis({ type: 'category', data: xs, boundaryGap: false }),
      yAxis: axis({ type: 'value', scale: true }),
      series: [line('腰围', 'waist', OR), line('胸围', 'chest', CY), line('上臂', 'arm', LM), line('大腿', 'thigh', '#F2A15C')]
    });
  }

  /* ---------- 生理 ---------- */
  function drawPhys() {
    if (!FT.bodyList().length) { emptyTip('c-phys', '记录后显示静息心率 / HRV / 睡眠'); return; }
    var b = windowed();
    if (!b.length) { emptyTip('c-phys', '近 ' + WEEKS + ' 周没有生理数据，换更长的时间窗试试'); return; }
    var c = mk('c-phys'); if (!c) return;
    var xs = b.map(function (x) { return x.date.slice(5); });
    c.setOption({
      grid: { left: 40, right: 44, top: 34, bottom: 24 },
      tooltip: { trigger: 'axis', backgroundColor: 'rgba(8,14,24,.94)', borderColor: 'rgba(43,240,178,.3)', textStyle: { color: '#F0F2F2', fontSize: 11 } },
      legend: { right: 4, top: 0, textStyle: { color: DIM, fontSize: 10 }, itemWidth: 12, itemHeight: 8 },
      xAxis: axis({ type: 'category', data: xs }),
      yAxis: [
        axis({ type: 'value', name: 'bpm/ms', nameTextStyle: { color: DIM, fontSize: 9 } }),
        axis({ type: 'value', name: 'h', min: 4, max: 10, nameTextStyle: { color: DIM, fontSize: 9 }, splitLine: { show: false } })
      ],
      series: [
        { name: '静息心率', type: 'line', smooth: true, symbol: 'none', data: b.map(function (x) { return x.rhr; }), lineStyle: { width: 1.8, color: OR }, itemStyle: { color: OR } },
        { name: 'HRV', type: 'line', smooth: true, symbol: 'none', data: b.map(function (x) { return x.hrv; }), lineStyle: { width: 1.8, color: CY }, itemStyle: { color: CY } },
        { name: '睡眠', type: 'bar', yAxisIndex: 1, barWidth: '42%', data: b.map(function (x) { return x.sleep; }), itemStyle: { color: 'rgba(107,255,208,.42)', borderRadius: [3, 3, 0, 0] } }
      ]
    });
  }

  /* ---------- 表格 + 频次 ---------- */
  function drawTable() {
    var all = FT.bodyList();
    var b = all.slice().reverse().slice(0, 30);
    $('tbl-count').textContent = '共 ' + all.length + ' 条';
    var h = '<thead><tr><th>日期</th><th class="num">体重</th><th class="num">体脂</th><th class="num">腰围</th>' +
      '<th class="num">上臂</th><th class="num">静息心率</th><th class="num">睡眠</th><th class="num">HRV</th><th>来源</th><th></th></tr></thead><tbody>';
    b.forEach(function (x) {
      var v = function (val, unit, key) {
        if (val == null || val === '' || isNaN(val)) return '—';
        var est = x.est && x.est.indexOf && x.est.indexOf(key) >= 0;
        return val + (unit || '') + (est ? '<sup title="沿用上一条记录补齐的估算值">*</sup>' : '');
      };
      h += '<tr><td>' + String(x.date || '').slice(0, 10) + '</td>' +
        '<td class="num">' + v(x.weight, ' kg', 'weight') + '</td><td class="num">' + v(x.fat, '%', 'fat') + '</td>' +
        '<td class="num">' + v(x.waist, '', 'waist') + '</td><td class="num">' + v(x.arm, '', 'arm') + '</td>' +
        '<td class="num">' + v(x.rhr, '', 'rhr') + '</td><td class="num">' + v(x.sleep, 'h', 'sleep') + '</td>' +
        '<td class="num">' + v(x.hrv, '', 'hrv') + '</td><td>' + srcTag(x) + '</td>' +
        '<td class="num"><button class="ghost del" data-d="' + x.date + '" style="padding:2px 8px;font-size:10px">删除</button></td></tr>';
    });
    $('tbl').innerHTML = h + '</tbody>';
    Array.prototype.forEach.call(document.querySelectorAll('.del'), function (btn) {
      btn.onclick = function () {
        var d = btn.getAttribute('data-d');
        FT.removeBody(d);   /* 统一走数据层，同步服务端 body 表 */
        refresh(); toast('已删除 ' + d.slice(0, 10) + ' 记录');
      };
    });
    var list = FT.bodyList(), m = FT.metrics();
    /* 训练次数统一口径：FT_STATS.week（本周）/ FT_STATS.last7（近 7 天），与总览、AI 周报同源 */
    var st = (window.FT_STATS && FT_STATS.get) ? FT_STATS.get() : null;
    var weekN = (st && st.week) ? (st.week.sessions || 0) : (m.count || 0);
    var n7 = (st && st.last7) ? (st.last7.sessions || 0)
      : (window.FT_P ? FT_P.uniqDates(FT_P.all().filter(function (x) { return x.date >= FT_P.daysAgo(7); })).length : (m.count7 || 0));
    /* 近 7 天身体记录条数：与统计口径同一区间（last7From = 含今天的 7 个自然日） */
    var from7 = (st && st.range && st.range.last7From) ? st.range.last7From
      : (window.FT_P ? FT_P.daysAgo(7) : '0000-00-00');
    var last7 = list.filter(function (x) { return String(x.date || '').slice(0, 10) >= from7; }).length;
    /* 最近训练：取训练记录（sets 快照）里最新的日期，而不是依赖 metrics.last */
    var setsL = (FT.setsList ? FT.setsList() : (window.FT_P ? FT_P.all() : []));
    var lastTrain = setsL.reduce(function (acc, x) {
      var d = String((x && x.date) || '').slice(0, 10);
      return d > acc ? d : acc;
    }, '');
    $('freq').innerHTML =
      '<span>累计记录</span><b>' + list.length + ' 条</b>' +
      '<span>本周训练</span><b>' + weekN + ' 次</b>' +
      '<span>近 7 天</span><b>' + last7 + ' 条</b>' +
      '<span>近 7 天训练</span><b>' + n7 + ' 次</b>' +
      '<span>最近训练</span><b>' + (lastTrain || '—') + '</b>';
  }

  /* ---------- 表单 ---------- */
  function fillForm(useLast) {
    var list = FT.bodyList(), last = list[list.length - 1] || {};
    if (!$('f-date').value) $('f-date').value = FT.full(new Date());
    if (useLast) {
      ['weight', 'fat', 'waist', 'chest', 'arm', 'thigh', 'rhr', 'sleep', 'hrv'].forEach(function (k) {
        if (last[k] != null) $('f-' + k).value = last[k];
      });
      $('f-date').value = FT.full(new Date());
    }
  }
  function save() {
    var num = function (k, def) { var v = parseFloat($('f-' + k).value); return isNaN(v) ? (def === undefined ? null : def) : v; };
    var date = $('f-date').value || FT.full(new Date());
    var o = {
      date: String(date).slice(0, 10),   /* 主键统一 YYYY-MM-DD，与服务端一致 */
      weight: num('weight'), fat: num('fat'), waist: num('waist'), chest: num('chest'),
      arm: num('arm'), thigh: num('thigh'), rhr: num('rhr', 58), sleep: num('sleep', 7), hrv: num('hrv', 60)
    };
    if (o.weight == null && o.fat == null && o.waist == null) { toast('请至少填写体重 / 体脂 / 腰围之一'); return; }
    /* 缺失项用上一次值补齐，保证曲线连续 */
    var last = FT.bodyList().slice(-1)[0] || {};
    var est = [];
    ['weight', 'fat', 'waist', 'chest', 'arm', 'thigh', 'rhr', 'sleep', 'hrv'].forEach(function (k) {
      if (o[k] == null && last[k] != null) { o[k] = last[k]; est.push(k); }
    });
    if (est.length) o.est = est;
    FT.addBody(o);
    refresh(); toast('已保存 ' + date.slice(0, 10) + ' 身体指标');
  }

  /* 安全与免责文案统一取自 FT_SAFETY（不在页面写死） */
  function safetyText(key) {
    var S = window.FT_SAFETY;
    return (S && S.DISCLAIM && S.DISCLAIM[key]) ? S.DISCLAIM[key] : '';
  }
  function renderSafetyNotes() {
    var bf = $('b-bf-note'); if (bf) bf.textContent = safetyText('bodyfat');
    var ref = $('body-ref-note'); if (ref) ref.textContent = safetyText('bodyfat');
    var pv = $('privacy-note'); if (pv) pv.textContent = safetyText('privacy');
  }

  function refresh() {
    if (!$('freq') || !$('tbl')) return;   /* 已切走身体页：整块跳过，避免对已卸载节点写值 */
    renderSafetyNotes();
    markWin(); drawKpi(); drawMain(); drawRing(); drawGirth(); drawPhys(); drawTable();
  }

  window.addEventListener('resize', function () {
    Object.keys(charts).forEach(function (k) { if (charts[k]) charts[k].resize(); });
  });
  FT.on(refresh);

  $('btn-save').onclick = save;
  $('btn-fill').onclick = function () { fillForm(true); toast('已沿用上次数据，可直接修改'); };
  $('f-date').value = FT.full(new Date());
  $('f-date').addEventListener('change', function () {
    var cur = FT.bodyList().filter(function (x) { return x.date.slice(0, 10) === $('f-date').value; })[0];
    if (cur) {
      ['weight', 'fat', 'waist', 'chest', 'arm', 'thigh', 'rhr', 'sleep', 'hrv'].forEach(function (k) {
        if (cur[k] != null) $('f-' + k).value = cur[k];
      });
      toast('该日期已有记录，保存将覆盖');
    }
  });

  refresh();
  var bT = 0;
  window.addEventListener('fittwin:change', function () {
    clearTimeout(bT); bT = setTimeout(function () { try { refresh(); } catch (e) {} }, 60);
  });
})();

/* 历史记录折叠 */
(function () {
  var card = document.getElementById('body-hist');
  if (!card) return;
  var key = 'ft-fold-body-hist';
  var saved = null;
  try { saved = localStorage.getItem(key); } catch (e) {}
  if (saved === '1') card.classList.add('open');
  var head = card.querySelector('h4');
  if (head) head.addEventListener('click', function () {
    card.classList.toggle('open');
    try { localStorage.setItem(key, card.classList.contains('open') ? '1' : '0'); } catch (e) {}
  });
})();
