/* FIT-TWIN · 视频动作分析（参数化姿态 + 计数 + 标准度评分） */
(function () {
  var FT = window.FitTwin, $ = function (i) { return document.getElementById(i); };
  var CY = '#2BF0B4', LM = '#6BFFD0', OR = '#FF6B3D', DIM = '#8B9095';
  var cv = $('stage'), ctx = cv.getContext('2d');
  var W = cv.width, H = cv.height;

  var MOVES = {
    squat: { name: '深蹲', reps: 8, knee: [72, 172], hip: [58, 168], torso: [18, 34], vel: [0.9, 2.0], range: [80, 110] },
    deadlift: { name: '硬拉', reps: 6, knee: [120, 176], hip: [52, 170], torso: [12, 46], vel: [0.7, 1.6], range: [140, 165] },
    bench: { name: '卧推', reps: 8, knee: [0, 0], hip: [0, 0], torso: [0, 0], vel: [0.6, 1.4], range: [70, 95] },
    pullup: { name: '引体', reps: 7, knee: [0, 0], hip: [0, 0], torso: [0, 0], vel: [0.8, 1.8], range: [55, 80] }
  };
  var cur = 'squat', playing = true, speed = 1, phase = 0, frames = 0, repIdx = 0;
  var repsData = [], curveData = [], trace = [];

  function toast(m) { var t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(function () { t.classList.remove('on'); }, 1800); }
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var lerp = function (a, b, u) { return a + (b - a) * u; };
  var rad = function (d) { return d * Math.PI / 180; };
  /* 每个 rep 的确定性偏差（伪随机但可复现） */
  function devOf(i) {
    var seeds = [0.18, 0.42, 0.72, 0.35, 0.86, 0.26, 0.55, 0.63, 0.31, 0.48];
    var s = seeds[i % seeds.length];
    return {
      kneeIn: +(6 + s * 12).toFixed(1),
      heel: +(4 + s * 9).toFixed(1),
      depth: +(3 + (1 - s) * 13).toFixed(1),
      tempo: +(2 + ((i % 3) / 3) * 14).toFixed(1),
      balance: +(2 + ((i % 4) / 4) * 11).toFixed(1)
    };
  }

  /* ---------- 生成一次动作的指标 ---------- */
  function build() {
    var m = MOVES[cur];
    repsData = []; curveData = []; trace = [];
    var total = m.reps;
    for (var i = 0; i < total; i++) {
      var dv = devOf(i);
      var score = Math.round(clamp(100 - (dv.kneeIn * 0.9 + dv.heel * 0.7 + dv.depth * 1.0 + dv.tempo * 0.8 + dv.balance * 0.8), 42, 99));
      var kneeMin = cur === 'squat' ? Math.round(lerp(m.knee[0], m.knee[0] + 26, 1 - score / 100))
        : cur === 'deadlift' ? Math.round(lerp(118, 96, 1 - score / 100)) : 0;
      repsData.push({
        i: i + 1,
        kneeMin: kneeMin,
        hip: cur === 'squat' ? Math.round(lerp(56, 86, 1 - score / 100)) : cur === 'deadlift' ? Math.round(lerp(50, 78, 1 - score / 100)) : 0,
        torso: cur === 'squat' ? Math.round(lerp(20, 38, 1 - score / 100)) : cur === 'deadlift' ? Math.round(lerp(16, 44, 1 - score / 100)) : 0,
        vel: +(0.8 + (1 - score / 100) * 1.1).toFixed(2),
        score: score,
        ok: score >= 80,
        tag: score >= 88 ? '标准' : score >= 78 ? '轻微偏差' : '明显偏差',
        dv: dv
      });
    }
    var N = repsData.length * 30;
    for (var f = 0; f <= N; f++) {
      var r = repsData[Math.min(repsData.length - 1, Math.floor(f / 30))];
      var u = (f % 30) / 30;
      var wave = (1 - Math.cos(u * Math.PI * 2)) / 2;
      var lo = cur === 'squat' ? r.kneeMin : cur === 'deadlift' ? 100 : 62;
      var hi = cur === 'squat' ? 172 : cur === 'deadlift' ? 176 : 150;
      curveData.push({ f: f, rep: r.i, v: Math.round(lerp(hi, lo, wave)), u: u, score: r.score });
    }
    return N;
  }

  /* ---------- 火柴人绘制 ---------- */
  function pose(u) {
    /* u: 0 站立 → 1 最低点（三角波） */
    var a = Math.acos(clamp(1 - 2 * Math.abs(u - 0.5) * 2, -1, 1));
    var d = (1 - Math.cos(Math.PI * Math.min(1, Math.abs(u) * 2))) / 2;
    var knee = cur === 'squat' ? lerp(172, 74, d) : cur === 'deadlift' ? lerp(176, 108, d) : lerp(150, 62, d);
    var hip = cur === 'squat' ? lerp(168, 58, d) : cur === 'deadlift' ? lerp(170, 54, d) : lerp(170, 96, d);
    var torso = cur === 'squat' ? lerp(6, 30, d) : cur === 'deadlift' ? lerp(6, 40, d) : lerp(10, 40, d);
    return { knee: knee, hip: hip, torso: torso, depth: d };
  }
  function drawSkeleton(x, y, p, col) {
    var th = rad(p.torso);
    var hipY = y;
    var shY = hipY - 118 * Math.cos(th);
    var shX = x + 118 * Math.sin(th);
    var seg = 74;
    var kneeD = rad(180 - p.knee) * 0.38;
    var lx = x - Math.sin(rad(p.knee * 0.34)) * seg * 0.55, ly = hipY + seg * 0.55;
    var fx = lx + Math.sin(rad(p.knee * 0.12)) * seg * 0.3, fy = ly + seg * 0.62;
    var rx = 2 * x - lx, ry = ly, rfx = 2 * x - fx, rfy = fy;
    var headY = shY - Math.cos(th) * 22, headX = shX + Math.sin(th) * 22;
    var armLx = shX - 42, armLy = shY + 56, armRx = shX + 42, armRy = shY + 56;

    ctx.lineWidth = 5; ctx.strokeStyle = col; ctx.lineCap = 'round';
    var L = function (x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
    L(shX, shY, x, hipY);            /* 躯干 */
    L(x, hipY, lx, ly); L(lx, ly, fx, fy);   /* 左腿 */
    L(x, hipY, rx, ry); L(rx, ry, rfx, rfy); /* 右腿 */
    L(shX, shY, armLx, armLy); L(shX, shY, armRx, armRy); /* 手臂 */
    ctx.beginPath(); ctx.arc(headX, headY, 17, 0, Math.PI * 2); ctx.stroke();

    /* 关节点 */
    ctx.fillStyle = CY;
    [[shX, shY], [x, hipY], [lx, ly], [rx, ry], [fx, fy], [rfx, rfy]].forEach(function (pt) {
      ctx.beginPath(); ctx.arc(pt[0], pt[1], 4.5, 0, Math.PI * 2); ctx.fill();
    });
    return { shX: shX, shY: shY, hipX: x, hipY: hipY, lx: lx, ly: ly, knee: p.knee, hip: p.hip, torso: p.torso };
  }

  function render() {
    frames++;
    ctx.clearRect(0, 0, W, H);
    /* 地面网格 */
    ctx.strokeStyle = 'rgba(43,240,178,.10)'; ctx.lineWidth = 1;
    for (var i = 0; i < 9; i++) { ctx.beginPath(); ctx.moveTo(0, 60 + i * 52); ctx.lineTo(W, 60 + i * 52); ctx.stroke(); }
    for (var j = 0; j < 13; j++) { ctx.beginPath(); ctx.moveTo(j * 80, 0); ctx.lineTo(j * 80, H); ctx.stroke(); }
    /* 地面线 */
    ctx.strokeStyle = 'rgba(107,255,208,.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, H - 66); ctx.lineTo(W, H - 66); ctx.stroke();

    var d = curveData[Math.floor(phase) % curveData.length] || { v: 172, u: 0, rep: 1, score: 90 };
    var p = pose(d.u);
    var cx = W / 2 - 30, cy = H - 66;
    var col = d.score >= 82 ? CY : d.score >= 70 ? '#FFD84D' : OR;

    /* 轨迹 */
    if ($('f-trace').checked) {
      trace.push({ x: cx, y: cy - p.depth * 96 });
      if (trace.length > 90) trace.shift();
      ctx.beginPath();
      trace.forEach(function (t, i) { i ? ctx.lineTo(t.x, t.y) : ctx.moveTo(t.x, t.y); });
      ctx.strokeStyle = 'rgba(107,255,208,.5)'; ctx.lineWidth = 2; ctx.stroke();
    }

    var j = drawSkeleton(cx, cy - p.depth * 96, p, col);

    /* 角度标注 */
    if ($('f-angle').checked && cur !== 'bench' && cur !== 'pullup') {
      ctx.fillStyle = '#F0F2F2'; ctx.font = '12px ui-monospace,Consolas,monospace';
      ctx.fillText('膝 ' + Math.round(p.knee) + '°', j.lx + 12, j.ly + 4);
      ctx.fillText('髋 ' + Math.round(p.hip) + '°', j.hipX - 92, j.hipY - 4);
      ctx.fillText('躯干 ' + Math.round(p.torso) + '°', j.shX + 14, j.shY + 34);
    }
    if ($('f-skel').checked) {
      ctx.strokeStyle = 'rgba(43,240,178,.4)'; ctx.setLineDash([4, 5]); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(cx - 150, H - 66); ctx.lineTo(cx + 150, H - 66); ctx.stroke();
      ctx.setLineDash([]);
    }

    /* HUD / 数值 */
    $('frame-tip').textContent = '帧 ' + Math.floor(phase) + ' / ' + (curveData.length - 1) + ' · REP ' + d.rep;
    $('rep-num').textContent = Math.min(repsData.length, Math.floor(phase / 30) + 1) - (phase >= curveData.length - 2 ? 1 : 0);
    $('s-knee').textContent = cur === 'bench' || cur === 'pullup' ? '—' : Math.round(p.knee) + '°';
    $('s-hip').textContent = cur === 'bench' || cur === 'pullup' ? '—' : Math.round(p.hip) + '°';
    $('s-torso').textContent = Math.round(p.torso) + '°';
    $('s-vel').textContent = (0.8 + (100 - d.score) / 100 * 1.1).toFixed(2) + ' s';
    $('s-score').textContent = d.score;
    $('s-score').style.color = col;

    if (playing) {
      phase += 0.65 * speed;
      if (phase >= curveData.length - 1) phase = 0, trace = [];
    }
    requestAnimationFrame(render);
  }

  /* ---------- 时间轴 ---------- */
  function drawTimeline() {
    var n = repsData.length, html = '';
    var colors = { '标准': 'rgba(107,255,208,.55)', '轻微偏差': 'rgba(255,216,77,.55)', '明显偏差': 'rgba(255,107,61,.6)' };
    repsData.forEach(function (r, i) {
      html += '<div class="seg" data-i="' + i + '" style="left:' + (i / n * 100) + '%;width:' + (100 / n - 0.4) + '%;background:' + colors[r.tag] + '"></div>';
    });
    html += '<div class="cursor" id="cur"></div>';
    $('timeline').innerHTML = html;
    Array.prototype.forEach.call($('timeline').querySelectorAll('.seg'), function (s) {
      s.onclick = function () {
        var i = parseInt(s.getAttribute('data-i'), 10);
        phase = i * 30; trace = []; playing = false;
        $('btn-play').textContent = '播放';
        toast('跳到第 ' + (i + 1) + ' 次 · 标准度 ' + repsData[i].score);
      };
    });
  }

  /* ---------- 表格 / 偏差 / 曲线 ---------- */
  function drawTable() {
    var h = '<thead><tr><th>#</th><th class="num">最低膝角</th><th class="num">髋角</th><th class="num">躯干前倾</th>' +
      '<th class="num">下放速度</th><th class="num">标准度</th><th>判定</th></tr></thead><tbody>';
    repsData.forEach(function (r) {
      var cls = r.score >= 88 ? 'ok' : r.score >= 78 ? 'cyan' : 'warn';
      h += '<tr><td>' + r.i + '</td><td class="num">' + (r.kneeMin || '—') + '</td><td class="num">' + (r.hip || '—') + '</td>' +
        '<td class="num">' + (r.torso || '—') + '°</td><td class="num">' + r.vel + 's</td>' +
        '<td class="num" style="color:' + (r.score >= 88 ? LM : r.score >= 78 ? CY : OR) + '">' + r.score + '</td>' +
        '<td><span class="tag ' + cls + '">' + r.tag + '</span></td></tr>';
    });
    $('tbl').innerHTML = h + '</tbody>';
  }

  function avgDev() {
    var keys = ['kneeIn', 'heel', 'depth', 'tempo', 'balance'];
    var out = {};
    keys.forEach(function (k) {
      out[k] = +(repsData.reduce(function (s, r) { return s + r.dv[k]; }, 0) / repsData.length).toFixed(1);
    });
    return out;
  }

  function drawDevChart() {
    var el = $('c-dev'); if (!el || !window.echarts) return;
    if (chartDev) chartDev.dispose();
    chartDev = echarts.init(el);
    var a = avgDev();
    var labels = ['膝内扣', '重心前移 / 脚跟抬起', '深度不足', '节奏过快', '左右不平衡'];
    var vals = [a.kneeIn, a.heel, a.depth, a.tempo, a.balance];
    chartDev.setOption({
      grid: { left: 108, right: 42, top: 14, bottom: 18 },
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, backgroundColor: 'rgba(8,14,24,.94)', borderColor: 'rgba(43,240,178,.3)', textStyle: { color: '#F0F2F2', fontSize: 11 }, formatter: function (p) { return p[0].name + '<br>偏差分 ' + p[0].value + '（越低越好）'; } },
      xAxis: { type: 'value', max: 20, axisLabel: { color: DIM, fontSize: 9 }, splitLine: { lineStyle: { color: 'rgba(255,255,255,.05)' } }, axisLine: { lineStyle: { color: 'rgba(255,255,255,.12)' } } },
      yAxis: { type: 'category', data: labels, axisLabel: { color: DIM, fontSize: 10 }, axisLine: { lineStyle: { color: 'rgba(255,255,255,.12)' } } },
      series: [{
        type: 'bar', data: vals, barWidth: '52%',
        itemStyle: {
          borderRadius: [0, 4, 4, 0],
          color: function (p) { return p.value > 12 ? OR : p.value > 8 ? '#FFD84D' : CY; }
        },
        label: { show: true, position: 'right', color: '#BFC4C8', fontSize: 10, formatter: '{c}' }
      }]
    });
    $('dev-kv').innerHTML = labels.map(function (l, i) {
      return '<span>' + l + '</span><b class="' + (vals[i] > 12 ? 'down' : '') + '">' + vals[i] + '</b>';
    }).join('');
  }

  function drawCurveChart() {
    var el = $('c-curve'); if (!el || !window.echarts) return;
    if (chartCurve) chartCurve.dispose();
    chartCurve = echarts.init(el);
    var m = MOVES[cur];
    chartCurve.setOption({
      grid: { left: 44, right: 14, top: 22, bottom: 22 },
      tooltip: { trigger: 'axis', backgroundColor: 'rgba(8,14,24,.94)', borderColor: 'rgba(43,240,178,.3)', textStyle: { color: '#F0F2F2', fontSize: 11 }, formatter: function (p) { var d = curveData[p[0].dataIndex]; return '帧 ' + d.f + ' · REP ' + d.rep + '<br>膝角 ' + d.v + '° · 标准度 ' + d.score; } },
      xAxis: { type: 'category', data: curveData.map(function (x) { return x.f; }), axisLabel: { color: DIM, fontSize: 9, interval: 29 }, axisLine: { lineStyle: { color: 'rgba(255,255,255,.12)' } } },
      yAxis: { type: 'value', min: 40, max: 190, axisLabel: { color: DIM, fontSize: 9 }, splitLine: { lineStyle: { color: 'rgba(255,255,255,.05)' } } },
      series: [{
        type: 'line', data: curveData.map(function (x) { return x.v; }), symbol: 'none', smooth: true,
        lineStyle: { color: CY, width: 2 },
        areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: 'rgba(43,240,178,.24)' }, { offset: 1, color: 'rgba(43,240,178,0)' }]) },
        markArea: {
          silent: true,
          itemStyle: { color: 'rgba(107,255,208,.10)' },
          data: [[{ yAxis: m.range[0] }, { yAxis: m.range[1] }]]
        }
      }]
    });
    $('curve-tip').textContent = '标准区间 ' + m.range[0] + '–' + m.range[1] + '°（绿色带）';
  }

  var chartDev = null, chartCurve = null;

  function refresh() {
    var m = MOVES[cur];
    $('k-move').textContent = m.name;
    $('k-reps').textContent = repsData.length;
    $('k-good').textContent = repsData.filter(function (r) { return r.ok; }).length;
    var avg = Math.round(repsData.reduce(function (s, r) { return s + r.score; }, 0) / repsData.length);
    $('k-score').textContent = avg;
    var knees = repsData.filter(function (r) { return r.kneeMin; }).map(function (r) { return r.kneeMin; });
    $('k-knee').textContent = knees.length ? Math.min.apply(null, knees) : '—';
    var a = avgDev();
    var worst = Object.keys(a).sort(function (x, y) { return a[y] - a[x]; })[0];
    var wmap = { kneeIn: '膝内扣', heel: '重心前移', depth: '深度不足', tempo: '节奏过快', balance: '左右不平衡' };
    $('k-issue').textContent = wmap[worst];
  }

  function rebuild() {
    build(); drawTimeline(); drawTable(); refresh(); drawDevChart(); drawCurveChart();
    phase = 0; trace = [];
  }

  $('f-move').onchange = function () { cur = $('f-move').value; rebuild(); toast('已切换模板：' + MOVES[cur].name); };
  $('f-spd').oninput = function () { speed = parseFloat($('f-spd').value); $('spd-tip').textContent = speed.toFixed(1) + '×'; };
  $('btn-play').onclick = function () { playing = !playing; $('btn-play').textContent = playing ? '暂停' : '播放'; };
  $('btn-reset').onclick = function () { phase = 0; trace = []; toast('已回到起点'); };
  window.addEventListener('resize', function () {
    if (chartDev) chartDev.resize(); if (chartCurve) chartCurve.resize();
  });

  rebuild();
  requestAnimationFrame(render);
})();
