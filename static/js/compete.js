/* FIT-TWIN · 成绩与竞技分析 */
(function () {
  var FT = window.FitTwin, $ = function (i) { return document.getElementById(i); };
  var CY = '#2BF0B4', LM = '#6BFFD0', OR = '#FF6B3D', DIM = '#8B9095';
  var charts = {};
  /* 技术统计（球类对抗，PRD technical_stats） */
  var TECH = [
    { d: '09-13', fg: 44.4, pts: 12, ast: 3, reb: 5, to: 2 },
    { d: '09-27', fg: 47.1, pts: 15, ast: 4, reb: 4, to: 3 },
    { d: '10-11', fg: 52.4, pts: 18, ast: 6, reb: 6, to: 1 },
    { d: '10-25', fg: 41.7, pts: 9, ast: 2, reb: 3, to: 4 },
    { d: '11-01', fg: 55.0, pts: 21, ast: 5, reb: 7, to: 2 },
    { d: '11-08', fg: 50.0, pts: 17, ast: 7, reb: 5, to: 2 }
  ];

  function toast(m) { var t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(function () { t.classList.remove('on'); }, 1900); }
  function axis(extra) { return Object.assign({ axisLine: { lineStyle: { color: 'rgba(255,255,255,.12)' } }, axisLabel: { color: DIM, fontSize: 10 }, splitLine: { lineStyle: { color: 'rgba(255,255,255,.05)' } } }, extra || {}); }
  function mk(id) { var el = $(id); if (!el || !window.echarts) return null; if (charts[id]) charts[id].dispose(); charts[id] = echarts.init(el); return charts[id]; }

  function ptsOf(rank) { return rank <= 3 ? [100, 85, 72][rank - 1] : Math.max(30, 72 - (rank - 3) * 6); }

  function drawKpi() {
    var list = FT.competeList();
    var best = list.slice().sort(function (a, b) { return a.rank - b.rank; })[0];
    var pts = list.reduce(function (s, x) { return s + ptsOf(x.rank); }, 0);
    var tests = FT.fitnessTests();
    var up = tests.filter(function (t) { return t.lowBetter ? t.cur < t.prev : t.cur > t.prev; }).length;
    $('k-n').textContent = list.length;
    $('k-best').textContent = best ? '第 ' + best.rank + ' 名' : '—';
    $('k-pts').textContent = pts;
    $('k-up').textContent = up;
    $('k-tech').textContent = TECH.length;
  }

  function drawSeasonKv() {
    var list = FT.competeList();
    var byLevel = {};
    list.forEach(function (x) { byLevel[x.level] = (byLevel[x.level] || 0) + 1; });
    var top3 = list.filter(function (x) { return x.rank <= 3; }).length;
    var bestItem = {};
    list.forEach(function (x) { if (!bestItem[x.item] || x.rank < bestItem[x.item].rank) bestItem[x.item] = x; });
    var first = list.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; })[0];
    $('season-kv').innerHTML =
      '<span>赛季起算</span><b>' + (first ? first.date.slice(0, 10) : '—') + '</b>' +
      '<span>参赛项目</span><b>' + Object.keys(bestItem).length + ' 项</b>' +
      '<span>前三名次数</span><b>' + top3 + ' 次</b>' +
      Object.keys(byLevel).map(function (k) { return '<span>' + k + '赛事</span><b>' + byLevel[k] + ' 场</b>'; }).join('') +
      '<span>最佳单项</span><b>' + (function () {
        var arr = Object.keys(bestItem).map(function (k) { return bestItem[k]; }).sort(function (a, b) { return a.rank - b.rank; });
        return arr[0] ? arr[0].item + '（' + arr[0].value + arr[0].unit + ' · 第' + arr[0].rank + '）' : '—';
      })() + '</b>';
  }

  function drawRadar() {
    var c = mk('c-radar'); if (!c) return;
    var t = FT.fitnessTests();
    c.setOption({
      tooltip: { backgroundColor: 'rgba(8,14,24,.94)', borderColor: 'rgba(43,240,178,.3)', textStyle: { color: '#F0F2F2', fontSize: 11 } },
      legend: { bottom: 0, textStyle: { color: DIM, fontSize: 10 }, itemWidth: 12, itemHeight: 8 },
      radar: {
        center: ['50%', '46%'], radius: '62%',
        indicator: t.map(function (x) { return { name: x.k, max: 100 }; }),
        axisName: { color: DIM, fontSize: 10 },
        splitLine: { lineStyle: { color: 'rgba(43,240,178,.14)' } },
        splitArea: { areaStyle: { color: ['rgba(43,240,178,.02)', 'rgba(43,240,178,.055)'] } },
        axisLine: { lineStyle: { color: 'rgba(43,240,178,.14)' } }
      },
      series: [{
        type: 'radar', symbolSize: 4,
        data: [
          {
            name: '本期', value: t.map(function (x) { return pct(x.cur, x); }),
            lineStyle: { color: CY, width: 2 }, itemStyle: { color: CY },
            areaStyle: { color: 'rgba(43,240,178,.22)' }
          },
          {
            name: '上期', value: t.map(function (x) { return pct(x.prev, x); }),
            lineStyle: { color: OR, width: 1.6, type: 'dashed' }, itemStyle: { color: OR },
            areaStyle: { color: 'rgba(255,107,61,.10)' }
          }
        ]
      }]
    });
  }
  function pct(v, t) {
    /* 统一归一化到 0-100：低值更优项转负向 */
    var r = t.lowBetter ? (t.max * 0.8) / v : v / t.max;
    return Math.round(Math.min(100, Math.max(10, r * 100)));
  }

  function drawLift() {
    var c = mk('c-lift'); if (!c) return;
    var t = FT.fitnessTests().filter(function (x) { return /1RM/.test(x.k); });
    c.setOption({
      grid: { left: 46, right: 16, top: 30, bottom: 24 },
      legend: { right: 0, top: 0, textStyle: { color: DIM, fontSize: 10 }, itemWidth: 12, itemHeight: 8 },
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, backgroundColor: 'rgba(8,14,24,.94)', borderColor: 'rgba(43,240,178,.3)', textStyle: { color: '#F0F2F2', fontSize: 11 } },
      xAxis: axis({ type: 'category', data: t.map(function (x) { return x.k.replace(' 1RM', ''); }) }),
      yAxis: axis({ type: 'value', name: 'kg', nameTextStyle: { color: DIM, fontSize: 9 } }),
      series: [
        { name: '上期', type: 'bar', barWidth: '26%', data: t.map(function (x) { return x.prev; }), itemStyle: { color: 'rgba(255,107,61,.55)', borderRadius: [3, 3, 0, 0] } },
        {
          name: '本期', type: 'bar', barWidth: '26%', data: t.map(function (x) { return x.cur; }),
          itemStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: CY }, { offset: 1, color: 'rgba(43,240,178,.28)' }]), borderRadius: [3, 3, 0, 0] },
          label: { show: true, position: 'top', color: LM, fontSize: 10, formatter: function (p) { return '+' + (p.value - t[p.dataIndex].prev).toFixed(1); } }
        }
      ]
    });
  }

  function drawTable() {
    var list = FT.competeList().slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    $('tbl-count').textContent = list.length + ' 条 · 最近在前';
    var h = '<thead><tr><th>日期</th><th>赛事</th><th>项目</th><th class="num">成绩</th><th class="num">名次</th><th class="num">积分</th></tr></thead><tbody>';
    list.forEach(function (x) {
      var cls = x.rank === 1 ? 'ok' : x.rank <= 3 ? 'cyan' : '';
      h += '<tr><td>' + x.date.slice(0, 10) + '</td><td class="mu">' + x.event + '<br><span class="tag">' + x.level + '</span></td>' +
        '<td>' + x.item + '</td><td class="num">' + x.value + ' ' + x.unit + '</td>' +
        '<td class="num"><span class="tag ' + cls + '">第 ' + x.rank + ' 名</span></td>' +
        '<td class="num">' + ptsOf(x.rank) + '</td></tr>';
    });
    $('tbl').innerHTML = h + '</tbody>';
  }

  function drawTech() {
    var c = mk('c-tech'); if (!c) return;
    c.setOption({
      grid: { left: 36, right: 40, top: 26, bottom: 22 },
      legend: { right: 0, top: 0, textStyle: { color: DIM, fontSize: 10 }, itemWidth: 10, itemHeight: 7 },
      tooltip: { trigger: 'axis', backgroundColor: 'rgba(8,14,24,.94)', borderColor: 'rgba(43,240,178,.3)', textStyle: { color: '#F0F2F2', fontSize: 11 } },
      xAxis: axis({ type: 'category', data: TECH.map(function (x) { return x.d; }) }),
      yAxis: [axis({ type: 'value', name: '分' }), axis({ type: 'value', name: '%', max: 70, splitLine: { show: false } })],
      series: [
        { name: '得分', type: 'bar', barWidth: '40%', data: TECH.map(function (x) { return x.pts; }), itemStyle: { color: 'rgba(43,240,178,.6)', borderRadius: [3, 3, 0, 0] } },
        { name: '命中率', type: 'line', yAxisIndex: 1, smooth: true, symbolSize: 5, data: TECH.map(function (x) { return x.fg; }), lineStyle: { color: LM, width: 2 }, itemStyle: { color: LM } }
      ]
    });
    var avg = function (k) { return (TECH.reduce(function (s, x) { return s + x[k]; }, 0) / TECH.length).toFixed(1); };
    $('tech-kv').innerHTML =
      '<span>场均得分</span><b>' + avg('pts') + '</b>' +
      '<span>场均助攻</span><b>' + avg('ast') + '</b>' +
      '<span>场均篮板</span><b>' + avg('reb') + '</b>' +
      '<span>命中率</span><b>' + avg('fg') + '%</b>' +
      '<span>场均失误</span><b class="down">' + avg('to') + '</b>';
  }

  function drawPts() {
    var c = mk('c-pts'); if (!c) return;
    var list = FT.competeList().slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    var acc = 0;
    var data = list.map(function (x) { acc += ptsOf(x.rank); return { d: x.date.slice(5), v: acc, item: x.item, rank: x.rank, single: ptsOf(x.rank) }; });
    c.setOption({
      grid: { left: 42, right: 16, top: 24, bottom: 24 },
      tooltip: {
        trigger: 'axis', backgroundColor: 'rgba(8,14,24,.94)', borderColor: 'rgba(43,240,178,.3)', textStyle: { color: '#F0F2F2', fontSize: 11 },
        formatter: function (ps) { var d = data[ps[0].dataIndex]; return d.d + ' · ' + d.item + ' 第' + d.rank + '名<br>本场 +' + d.single + ' · 累计 ' + d.v; }
      },
      xAxis: axis({ type: 'category', data: data.map(function (x) { return x.d; }), boundaryGap: false }),
      yAxis: axis({ type: 'value', name: 'pts' }),
      series: [{
        type: 'line', step: 'end', smooth: false, symbolSize: 6, data: data.map(function (x) { return x.v; }),
        lineStyle: { color: OR, width: 2 }, itemStyle: { color: OR },
        areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: 'rgba(255,107,61,.26)' }, { offset: 1, color: 'rgba(255,107,61,0)' }]) }
      }]
    });
  }

  function refresh() { drawKpi(); drawSeasonKv(); drawRadar(); drawLift(); drawTable(); drawTech(); drawPts(); }

  $('btn-add').onclick = function () {
    var date = $('c-date').value || FT.full(new Date()).slice(0, 10);
    var event = ($('c-event').value || '').trim();
    var item = ($('c-item').value || '').trim();
    var value = parseFloat($('c-value').value);
    if (!event || !item || isNaN(value)) { toast('请填写赛事、项目与成绩'); return; }
    FT.addCompete({
      date: date + 'T00:00:00', event: event, item: item, value: value,
      unit: ($('c-unit').value || '').trim() || 'kg',
      rank: parseInt($('c-rank').value, 10) || 5,
      level: $('c-level').value
    });
    $('c-event').value = ''; $('c-item').value = ''; $('c-value').value = '';
    refresh(); toast('已保存：' + item + ' ' + value);
  };

  window.addEventListener('resize', function () { Object.keys(charts).forEach(function (k) { if (charts[k]) charts[k].resize(); }); });
  FT.on(refresh);
  $('c-date').value = FT.full(new Date()).slice(0, 10);
  refresh();
})();
