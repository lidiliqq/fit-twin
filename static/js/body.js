/* FIT-TWIN · 身体指标与恢复 */
(function () {
  var FT = window.FitTwin;
  var CY = '#00E5FF', LM = '#7CFF3D', OR = '#FF6B3D', DIM = '#7D93AB';
  var $ = function (id) { return document.getElementById(id); };
  var charts = {};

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
    var c = mk('c-main'); if (!c) return;
    var b = FT.bodyList().slice(-21);
    var xs = b.map(function (x) { return x.date.slice(5); });
    c.setOption({
      grid: { left: 46, right: 48, top: 34, bottom: 26 },
      tooltip: { trigger: 'axis', backgroundColor: 'rgba(8,14,24,.94)', borderColor: 'rgba(0,229,255,.3)', textStyle: { color: '#E8F4FF', fontSize: 11 } },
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
          areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: 'rgba(0,229,255,.28)' }, { offset: 1, color: 'rgba(0,229,255,0)' }]) },
          markLine: { silent: true, symbol: 'none', label: { color: DIM, fontSize: 9, formatter: '均值 {c}' }, lineStyle: { color: 'rgba(0,229,255,.35)', type: 'dashed' }, data: [{ type: 'average' }] }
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
    var rv = FT.recovery(), R = 56, C = 2 * Math.PI * R;
    var col = rv.score >= 80 ? LM : rv.score >= 65 ? CY : rv.score >= 50 ? '#FFD84D' : OR;
    $('dial').innerHTML =
      '<svg width="132" height="132" viewBox="0 0 132 132">' +
      '<circle cx="66" cy="66" r="' + R + '" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="9"/>' +
      '<circle cx="66" cy="66" r="' + R + '" fill="none" stroke="' + col + '" stroke-width="9" stroke-linecap="round" ' +
      'stroke-dasharray="' + C + '" stroke-dashoffset="' + (C * (1 - rv.score / 100)).toFixed(1) + '" style="filter:drop-shadow(0 0 8px ' + col + '88)"/>' +
      '</svg><div class="val"><b style="color:' + col + '">' + rv.score + '</b><i>' + rv.level + '</i></div>';
    $('rec-day').textContent = (rv.body && rv.body.date ? rv.body.date.slice(0, 10) : '—');
    $('rec-kv').innerHTML =
      '<span>HRV</span><b>' + rv.hrv + ' ms</b>' +
      '<span>睡眠</span><b>' + rv.sleep + ' h</b>' +
      '<span>静息心率</span><b>' + rv.rhr + ' bpm</b>' +
      '<span>ACWR</span><b>' + rv.acwr.toFixed(2) + '</b>' +
      '<span>平均 RPE</span><b>' + rv.avgRpe + '</b>' +
      '<span>体重变化</span><b class="' + (rv.delta < 0 ? 'up' : rv.delta > 0 ? 'down' : 'mu') + '">' + (rv.delta > 0 ? '+' : '') + rv.delta + ' kg</b>';

    var c = mk('c-rec'); if (!c) return;
    var tr = rv.trend;
    c.setOption({
      grid: { left: 32, right: 10, top: 14, bottom: 20 },
      tooltip: { trigger: 'axis', backgroundColor: 'rgba(8,14,24,.94)', borderColor: 'rgba(0,229,255,.3)', textStyle: { color: '#E8F4FF', fontSize: 11 } },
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
    var c = mk('c-girth'); if (!c) return;
    var b = FT.bodyList().slice(-14);
    var xs = b.map(function (x) { return x.date.slice(5); });
    var line = function (name, key, col) {
      return { name: name, type: 'line', smooth: true, symbol: 'none', data: b.map(function (x) { return x[key]; }), lineStyle: { width: 1.8, color: col }, itemStyle: { color: col } };
    };
    c.setOption({
      grid: { left: 40, right: 12, top: 34, bottom: 24 },
      tooltip: { trigger: 'axis', backgroundColor: 'rgba(8,14,24,.94)', borderColor: 'rgba(0,229,255,.3)', textStyle: { color: '#E8F4FF', fontSize: 11 } },
      legend: { right: 4, top: 0, textStyle: { color: DIM, fontSize: 10 }, itemWidth: 12, itemHeight: 8 },
      xAxis: axis({ type: 'category', data: xs, boundaryGap: false }),
      yAxis: axis({ type: 'value', scale: true }),
      series: [line('腰围', 'waist', OR), line('胸围', 'chest', CY), line('上臂', 'arm', LM), line('大腿', 'thigh', '#9B8BFF')]
    });
  }

  /* ---------- 生理 ---------- */
  function drawPhys() {
    if (!FT.bodyList().length) { emptyTip('c-phys', '记录后显示静息心率 / HRV / 睡眠'); return; }
    var c = mk('c-phys'); if (!c) return;
    var b = FT.bodyList().slice(-14);
    var xs = b.map(function (x) { return x.date.slice(5); });
    c.setOption({
      grid: { left: 40, right: 44, top: 34, bottom: 24 },
      tooltip: { trigger: 'axis', backgroundColor: 'rgba(8,14,24,.94)', borderColor: 'rgba(0,229,255,.3)', textStyle: { color: '#E8F4FF', fontSize: 11 } },
      legend: { right: 4, top: 0, textStyle: { color: DIM, fontSize: 10 }, itemWidth: 12, itemHeight: 8 },
      xAxis: axis({ type: 'category', data: xs }),
      yAxis: [
        axis({ type: 'value', name: 'bpm/ms', nameTextStyle: { color: DIM, fontSize: 9 } }),
        axis({ type: 'value', name: 'h', min: 4, max: 10, nameTextStyle: { color: DIM, fontSize: 9 }, splitLine: { show: false } })
      ],
      series: [
        { name: '静息心率', type: 'line', smooth: true, symbol: 'none', data: b.map(function (x) { return x.rhr; }), lineStyle: { width: 1.8, color: OR }, itemStyle: { color: OR } },
        { name: 'HRV', type: 'line', smooth: true, symbol: 'none', data: b.map(function (x) { return x.hrv; }), lineStyle: { width: 1.8, color: CY }, itemStyle: { color: CY } },
        { name: '睡眠', type: 'bar', yAxisIndex: 1, barWidth: '42%', data: b.map(function (x) { return x.sleep; }), itemStyle: { color: 'rgba(124,255,61,.42)', borderRadius: [3, 3, 0, 0] } }
      ]
    });
  }

  /* ---------- 表格 + 频次 ---------- */
  function drawTable() {
    var b = FT.bodyList().slice().reverse().slice(0, 30);
    $('tbl-count').textContent = '共 ' + FT.bodyList().length + ' 条';
    var h = '<thead><tr><th>日期</th><th class="num">体重</th><th class="num">体脂</th><th class="num">腰围</th>' +
      '<th class="num">上臂</th><th class="num">静息心率</th><th class="num">睡眠</th><th class="num">HRV</th><th></th></tr></thead><tbody>';
    b.forEach(function (x) {
      h += '<tr><td>' + x.date.slice(0, 10) + '</td>' +
        '<td class="num">' + x.weight + ' kg</td><td class="num">' + x.fat + '%</td>' +
        '<td class="num">' + x.waist + '</td><td class="num">' + x.arm + '</td>' +
        '<td class="num">' + x.rhr + '</td><td class="num">' + x.sleep + 'h</td><td class="num">' + x.hrv + '</td>' +
        '<td class="num"><button class="ghost del" data-d="' + x.date + '" style="padding:2px 8px;font-size:10px">删除</button></td></tr>';
    });
    $('tbl').innerHTML = h + '</tbody>';
    Array.prototype.forEach.call(document.querySelectorAll('.del'), function (btn) {
      btn.onclick = function () {
        var d = btn.getAttribute('data-d');
        localStorage.setItem('fittwin_body', JSON.stringify(FT.bodyList().filter(function (x) { return x.date !== d; })));
        refresh(); toast('已删除 ' + d.slice(0, 10) + ' 记录');
      };
    });

    var list = FT.bodyList(), m = FT.metrics();
    var last7 = list.filter(function (x) { return (Date.now() - new Date(x.date)) / 86400000 <= 7; }).length;
    $('freq').innerHTML =
      '<span>累计记录</span><b>' + list.length + ' 条</b>' +
      '<span>近 7 天</span><b>' + last7 + ' 条</b>' +
      '<span>近 7 天训练</span><b>' + (m.count7 || 0) + ' 次</b>' +
      '<span>最近训练</span><b>' + (m.last ? String(m.last.date || '').slice(0, 10) : '—') + '</b>';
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
      date: date.length === 10 ? date + 'T00:00:00' : date,
      weight: num('weight'), fat: num('fat'), waist: num('waist'), chest: num('chest'),
      arm: num('arm'), thigh: num('thigh'), rhr: num('rhr', 58), sleep: num('sleep', 7), hrv: num('hrv', 60)
    };
    if (o.weight == null && o.fat == null && o.waist == null) { toast('请至少填写体重 / 体脂 / 腰围之一'); return; }
    /* 缺失项用上一次值补齐，保证曲线连续 */
    var last = FT.bodyList().slice(-1)[0] || {};
    ['weight', 'fat', 'waist', 'chest', 'arm', 'thigh', 'rhr', 'sleep', 'hrv'].forEach(function (k) {
      if (o[k] == null) o[k] = last[k];
    });
    FT.addBody(o);
    refresh(); toast('已保存 ' + date.slice(0, 10) + ' 身体指标');
  }

  function refresh() { drawKpi(); drawMain(); drawRing(); drawGirth(); drawPhys(); drawTable(); }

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
