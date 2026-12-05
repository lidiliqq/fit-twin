/* ============================================================
   FIT-TWIN 个人版 · 力量进度 progress.js
   单动作 e1RM 曲线 / PR 榜 / 周容量 / 部位分布
   ============================================================ */
(function () {
  'use strict';
  var P = window.FT_P;
  if (!P) return;

  var CY = '#00E5FF', LM = '#7CFF3D', OR = '#FF6B3D', DIM = '#7D93AB', PU = '#9B8BFF';
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  var charts = {};
  function mk(id) {
    var el = $(id);
    if (!el || !window.echarts) return null;
    if (charts[id]) { charts[id].dispose(); }
    var c = window.echarts.init(el); charts[id] = c; return c;
  }
  function axis(extra) {
    return Object.assign({
      axisLine: { lineStyle: { color: 'rgba(255,255,255,.12)' } },
      axisLabel: { color: DIM, fontSize: 10 },
      splitLine: { lineStyle: { color: 'rgba(255,255,255,.05)' } }
    }, extra || {});
  }
  var TIP = { trigger: 'axis', backgroundColor: 'rgba(8,14,24,.94)', borderColor: 'rgba(0,229,255,.3)', textStyle: { color: '#E8F4FF', fontSize: 11 } };

  var curEx = 'squat', curPart = '全部';

  /* ---------- KPI ---------- */
  function kpis() {
    var wk = P.weeklyVolume(1)[0] || { vol: 0, sessions: 0 };
    var total = P.all().reduce(function (a, b) { return a + P.volOf(b); }, 0);
    $('p-vol').textContent = wk.vol >= 1000 ? (wk.vol / 1000).toFixed(1) : wk.vol;
    $('p-vol-unit').textContent = wk.vol >= 1000 ? 't' : 'kg';
    $('p-n').textContent = wk.sessions;
    $('p-pr').textContent = P.allPR().length;
    $('p-total').textContent = (total / 1000).toFixed(1);
  }

  /* ---------- 部位 + 动作选择 ---------- */
  function renderPicker() {
    var parts = ['全部', '下肢', '上肢推', '上肢拉', '核心'];
    $('p-parts').innerHTML = parts.map(function (p) {
      return '<span class="chip' + (p === curPart ? ' on' : '') + '" data-p="' + p + '">' + p + '</span>';
    }).join('');
    Array.prototype.forEach.call(document.querySelectorAll('#p-parts .chip'), function (el) {
      el.onclick = function () { curPart = el.getAttribute('data-p'); renderPicker(); };
    });

    var list = P.CAT.filter(function (a) { return curPart === '全部' || a.part === curPart; });
    $('p-exlist').innerHTML = list.map(function (a) {
      var pr = P.prOf(a.id);
      var n = P.historyOf(a.id).length;
      return '<a data-ex="' + a.id + '" style="' + (a.id === curEx ? 'border-color:' + CY + ';background:rgba(0,229,255,.1)' : '') + '">' +
        esc(a.name) + '<span>' + (pr.w ? 'PR ' + pr.w + 'kg · ' + n + ' 次' : '未记录') + '</span></a>';
    }).join('');
    Array.prototype.forEach.call(document.querySelectorAll('#p-exlist a'), function (el) {
      el.onclick = function () { curEx = el.getAttribute('data-ex'); renderPicker(); drawMain(); drawDetail(); };
    });
  }

  /* ---------- 主曲线 ---------- */
  function drawMain() {
    var a = P.ex(curEx);
    $('p-title').textContent = a.name;
    var h = P.historyOf(curEx);
    $('p-sub').textContent = h.length ? (h.length + ' 次记录 · ' + h[0].date.slice(5) + ' 至 ' + h[h.length - 1].date.slice(5)) : '还没有记录';
    var c = mk('p-main'); if (!c) return;
    if (!h.length) {
      c.setOption({ title: { text: '还没有这个动作的记录', left: 'center', top: 'middle', textStyle: { color: DIM, fontSize: 12, fontWeight: 400 } } });
      return;
    }
    var xs = h.map(function (e) { return e.date.slice(5); });
    var e1s = h.map(function (e) { return Math.round(P.bestE1(e) * 10) / 10; });
    var tops = h.map(function (e) { return P.topW(e); });
    var vols = h.map(function (e) { return Math.round(P.volOf(e)); });

    c.setOption({
      grid: { left: 48, right: 54, top: 36, bottom: 28 },
      tooltip: TIP,
      legend: { data: ['e1RM 估算', '最大重量', '容量'], right: 6, top: 0, textStyle: { color: DIM, fontSize: 10 }, itemWidth: 12, itemHeight: 8 },
      xAxis: axis({ type: 'category', data: xs, boundaryGap: false }),
      yAxis: [
        axis({ type: 'value', name: 'kg', scale: true, nameTextStyle: { color: DIM, fontSize: 10 } }),
        axis({ type: 'value', name: 'kg·次', scale: true, nameTextStyle: { color: DIM, fontSize: 10 }, splitLine: { show: false } })
      ],
      series: [
        {
          name: '容量', type: 'bar', yAxisIndex: 1, barWidth: '46%', data: vols,
          itemStyle: { color: 'rgba(0,229,255,.16)', borderRadius: [3, 3, 0, 0] }, z: 1
        },
        {
          name: 'e1RM 估算', type: 'line', smooth: true, symbolSize: 6, data: e1s, z: 3,
          lineStyle: { width: 2.4, color: LM }, itemStyle: { color: LM },
          areaStyle: { color: new window.echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: 'rgba(124,255,61,.24)' }, { offset: 1, color: 'rgba(124,255,61,0)' }]) },
          markLine: { silent: true, symbol: 'none', label: { color: DIM, fontSize: 9, formatter: '最高 {c}' }, lineStyle: { color: 'rgba(124,255,61,.35)', type: 'dashed' }, data: [{ type: 'max' }] }
        },
        {
          name: '最大重量', type: 'line', smooth: true, symbolSize: 4, data: tops, z: 2,
          lineStyle: { width: 1.6, color: CY, type: 'dashed' }, itemStyle: { color: CY }
        }
      ]
    });
  }

  /* ---------- 周容量 ---------- */
  function drawWeek() {
    var c = mk('p-week'); if (!c) return;
    var w = P.weeklyVolume(12);
    c.setOption({
      grid: { left: 44, right: 12, top: 18, bottom: 26 },
      tooltip: TIP,
      xAxis: axis({ type: 'category', data: w.map(function (x) { return x.label; }) }),
      yAxis: axis({ type: 'value', name: 'kg', nameTextStyle: { color: DIM, fontSize: 9 } }),
      series: [{
        type: 'bar', data: w.map(function (x) { return x.vol; }), barWidth: '54%',
        itemStyle: {
          borderRadius: [4, 4, 0, 0],
          color: function (p) { return p.dataIndex === w.length - 1 ? LM : 'rgba(0,229,255,.55)'; }
        },
        label: { show: true, position: 'top', color: DIM, fontSize: 9, formatter: function (p) { return p.value >= 1000 ? (p.value / 1000).toFixed(1) + 't' : p.value; } }
      }]
    });
  }

  /* ---------- 部位分布 ---------- */
  function drawPart() {
    var c = mk('p-part'); if (!c) return;
    var d = P.byPart(30);
    if (!d.length) {
      c.setOption({ title: { text: '近 30 天还没有训练', left: 'center', top: 'middle', textStyle: { color: DIM, fontSize: 12, fontWeight: 400 } } });
      return;
    }
    var col = { '下肢': CY, '上肢推': OR, '上肢拉': LM, '核心': PU };
    c.setOption({
      grid: { left: 52, right: 46, top: 14, bottom: 22 },
      tooltip: TIP,
      xAxis: axis({ type: 'value', name: 'kg', nameTextStyle: { color: DIM, fontSize: 9 } }),
      yAxis: axis({ type: 'category', data: d.map(function (x) { return x.part; }), splitLine: { show: false } }),
      series: [{
        type: 'bar', data: d.map(function (x) { return x.vol; }), barWidth: '48%',
        itemStyle: { borderRadius: [0, 4, 4, 0], color: function (p) { return col[d[p.dataIndex].part] || CY; } },
        label: { show: true, position: 'right', color: DIM, fontSize: 9, formatter: function (p) { return p.value >= 1000 ? (p.value / 1000).toFixed(1) + 't' : p.value + 'kg'; } }
      }]
    });
  }

  /* ---------- PR 榜 ---------- */
  function drawPR() {
    var list = P.allPR();
    $('p-prlist').innerHTML = list.length ? list.map(function (x) {
      return '<div class="pr-row" data-ex="' + x.id + '">' +
        '<span>' + esc(x.name) + '</span>' +
        '<span class="pv">' + (x.top ? x.top.w + '×' + x.top.r : x.w + 'kg') + '</span>' +
        '<span class="pd">e1RM ' + x.e1rm + '</span></div>';
    }).join('') : '<div class="hint" style="border:none;margin:0"><p>还没有 PR，练一次就有了。</p>' +
      '<p style="margin-top:10px"><a href="#home" style="color:#00E5FF;text-decoration:none;font-size:12.5px">去今日训练 →</a></p></div>';
    Array.prototype.forEach.call(document.querySelectorAll('#p-prlist .pr-row'), function (el) {
      el.style.cursor = 'pointer';
      el.onclick = function () {
        curEx = el.getAttribute('data-ex'); curPart = '全部';
        renderPicker(); drawMain(); drawDetail();
      };
    });
  }

  /* ---------- 明细表 ---------- */
  function drawDetail() {
    var h = P.historyOf(curEx).slice().reverse().slice(0, 10);
    $('p-detail-sub').textContent = '近 ' + h.length + ' 次 · ' + P.ex(curEx).name;
    if (!h.length) { $('p-detail').innerHTML = '<p class="hint" style="border:none">暂无数据</p>'; return; }
    var rows = h.map(function (e) {
      var pe = P.bestE1(e);
      return '<tr><td>' + e.date.slice(5) + '</td>' +
        '<td class="num">' + e.sets.length + ' × ' + (P.repsOf(e) / Math.max(1, e.sets.length)).toFixed(0) + '</td>' +
        '<td class="num">' + (P.topW(e) || '自重') + '</td>' +
        '<td class="num">' + (Math.round(pe * 10) / 10) + '</td>' +
        '<td class="num">' + Math.round(P.volOf(e)).toLocaleString() + '</td></tr>';
    }).join('');
    $('p-detail').innerHTML =
      '<table><thead><tr><th>日期</th><th class="num">组 × 次</th><th class="num">最大重量</th><th class="num">e1RM</th><th class="num">容量 kg</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table>';
  }

  function renderAll() {
    kpis(); renderPicker(); drawMain(); drawWeek(); drawPart(); drawPR(); drawDetail();
  }

  window.addEventListener('resize', function () {
    Object.keys(charts).forEach(function (k) { if (charts[k]) charts[k].resize(); });
  });

  /* 默认选中 PR 最高的动作 */
  var prs = P.allPR();
  if (prs.length) curEx = prs[0].id;
  renderAll();
  setTimeout(function () { P.sync(); renderAll(); }, 900);
  var gT = 0;
  window.addEventListener('fittwin:change', function () {
    clearTimeout(gT); gT = setTimeout(function () { try { renderAll(); } catch (e) {} }, 60);
  });
})();
