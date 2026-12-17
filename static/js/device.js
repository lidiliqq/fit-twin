/* FIT-TWIN · 穿戴与器械接入 */
(function () {
  var FT = window.FitTwin, $ = function (i) { return document.getElementById(i); };
  var CY = '#2BF0B4', LM = '#6BFFD0', OR = '#FF6B3D', DIM = '#8B9095';
  var chart = null, timer = null, hourTimer = null;

  function toast(m) { var t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(function () { t.classList.remove('on'); }, 1900); }
  function axis(extra) { return Object.assign({ axisLine: { lineStyle: { color: 'rgba(255,255,255,.12)' } }, axisLabel: { color: DIM, fontSize: 9 }, splitLine: { lineStyle: { color: 'rgba(255,255,255,.05)' } } }, extra || {}); }
  function clock() { var d = new Date(); return [d.getHours(), d.getMinutes(), d.getSeconds()].map(function (x) { return FT.pad(x); }).join(':'); }
  function agoMin(m) { return m < 1 ? '刚刚' : m < 60 ? Math.round(m) + ' 分钟前' : Math.round(m / 60) + ' 小时前'; }

  function drawKpi() {
    var l = FT.deviceList();
    var on = l.filter(function (d) { return d.status === 'connected'; }).length;
    var batch = l.filter(function (d) { return d.battery; });
    var bat = batch.length ? Math.round(batch.reduce(function (s, d) { return s + d.battery; }, 0) / batch.length) : 0;
    var step = l.filter(function (d) { return d.type === '穿戴'; }).reduce(function (s, d) { return s + (d.today || 0); }, 0);
    var minLast = Math.min.apply(null, l.map(function (d) { return d.lastSync; }));
    $('k-on').textContent = on;
    $('k-all').textContent = l.length;
    $('k-sync').textContent = l.reduce(function (s, d) { return s + (d.today || 0); }, 0);
    $('k-last').textContent = FT.deviceLog().length ? '刚刚' : Math.round(minLast);
    $('k-bat').textContent = bat;
    $('k-step').textContent = step.toLocaleString();
  }

  function drawDevices() {
    var l = FT.deviceList();
    $('devgrid').innerHTML = l.map(function (d) {
      var stMap = { connected: ['on', '已连接', LM], idle: ['idle', '待机', CY], offline: ['off', '离线', '#94989C'] };
      var st = stMap[d.status] || stMap.offline;
      var batTxt = d.battery == null ? '市电供电' : d.battery + '%';
      var batCls = d.battery != null && d.battery < 25 ? 'down' : '';
      return '<div class="dev">' +
        '<div class="hd"><b>' + d.name + '</b><span class="st" style="color:' + st[2] + '"><i class="dot ' + st[0] + '"></i>' + st[1] + '</span></div>' +
        '<div class="kv">' +
        '<span>类型</span><b>' + d.type + '</b>' +
        '<span>协议</span><b>' + d.proto + '</b>' +
        '<span>序列号</span><b>' + d.sn + '</b>' +
        '<span>电量</span><b class="' + batCls + '">' + batTxt + '</b>' +
        '<span>最近同步</span><b>' + agoMin(d.lastSync) + '</b>' +
        '<span>今日上报</span><b>' + (d.today || 0) + ' 次</b>' +
        '</div>' +
        '<div class="btnrow"><button class="sync" data-id="' + d.id + '">立即同步</button>' +
        (d.status === 'offline' ? '<button class="wake ghost" data-id="' + d.id + '">唤醒</button>' : '') +
        '</div></div>';
    }).join('');
    Array.prototype.forEach.call(document.querySelectorAll('.sync'), function (b) {
      b.onclick = function () { doSync(b.getAttribute('data-id')); };
    });
    Array.prototype.forEach.call(document.querySelectorAll('.wake'), function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-id');
        var l2 = FT.deviceList().map(function (d) { return d.id === id ? Object.assign({}, d, { status: 'connected' }) : d; });
        localStorage.setItem('fittwin_devices', JSON.stringify(l2));
        FT.pushDeviceLog({ t: clock(), dev: id, msg: '已唤醒并重建连接', lv: 'ok' });
        refresh(); toast('设备已唤醒');
      };
    });
  }

  function drawLog() {
    var l = FT.deviceLog();
    $('log-count').textContent = l.length + ' 条';
    if (!l.length) {
      $('logbox').innerHTML = '<p class="mu" style="font-size:11px">暂无日志，点击「全量同步」开始</p>';
      return;
    }
    $('logbox').innerHTML = l.map(function (x) {
      var col = x.lv === 'ok' ? LM : x.lv === 'warn' ? OR : CY;
      var dev = (FT.deviceList().filter(function (d) { return d.id === x.dev; })[0] || {}).name || x.dev;
      return '<div><span class="mu">' + x.t + '</span> <span style="color:' + col + '">●</span> ' +
        '<span style="color:#BFC4C8">[' + dev + ']</span> ' + x.msg + '</div>';
    }).join('');
  }

  function drawToday() {
    var l = FT.deviceList();
    var gw = l.filter(function (d) { return d.type === '器械 IoT'; });
    var wear = l.filter(function (d) { return d.type === '穿戴'; })[0] || {};
    var scale = l.filter(function (d) { return d.type === '体成分'; })[0] || {};
    $('today-kv').innerHTML =
      '<span>手环步数</span><b>' + (wear.today || 0).toLocaleString() + ' 步</b>' +
      '<span>网关器械上报</span><b>' + gw.reduce(function (s, d) { return s + (d.today || 0); }, 0) + ' 组</b>' +
      '<span>体成分测量</span><b>' + (scale.today || 0) + ' 次</b>' +
      '<span>离线设备</span><b class="down">' + l.filter(function (d) { return d.status === 'offline'; }).length + ' 台</b>';

    var el = $('c-hour'); if (!el || !window.echarts) return;
    if (chart) chart.dispose();
    chart = echarts.init(el);
    var hours = [], data = [];
    for (var i = 11; i >= 0; i--) {
      hours.push(FT.pad(new Date(Date.now() - i * 3600000).getHours()) + ':00');
      data.push(2 + Math.round(Math.random() * 7));
    }
    chart.setOption({
      grid: { left: 30, right: 10, top: 18, bottom: 22 },
      tooltip: { trigger: 'axis', backgroundColor: 'rgba(8,14,24,.94)', borderColor: 'rgba(43,240,178,.3)', textStyle: { color: '#F0F2F2', fontSize: 11 } },
      xAxis: axis({ type: 'category', data: hours, axisLabel: { color: DIM, fontSize: 9, interval: 1 } }),
      yAxis: axis({ type: 'value', name: '次' }),
      series: [{
        type: 'bar', data: data, barWidth: '54%',
        itemStyle: {
          borderRadius: [3, 3, 0, 0],
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: CY }, { offset: 1, color: 'rgba(43,240,178,.2)' }])
        }
      }]
    });
  }

  function doSync(id) {
    var d = FT.deviceList().filter(function (x) { return x.id === id; })[0];
    if (!d) return;
    if (d.status === 'offline') { toast(d.name + ' 当前离线，请先唤醒'); return; }
    var msgs = d.type === '穿戴' ? ['拉取步数 / 心率曲线', '同步睡眠分期 1 段', '上传 HRV 采样 24 点']
      : d.type === '体成分' ? ['读取体重 74.1kg', '读取体脂 19.8%', '写入身体指标库']
        : d.type === '心率' ? ['建立 BLE 心率流', '采样 60s 平均 132bpm']
          : ['读取器械计数 3 组', '上报平均功率与次数', '校验组间间歇'];
    msgs.forEach(function (m, i) {
      setTimeout(function () {
        FT.pushDeviceLog({ t: clock(), dev: id, msg: m, lv: i === msgs.length - 1 ? 'ok' : 'info' });
        if (i === msgs.length - 1) { FT.syncDevice(id); refresh(); toast(d.name + ' 同步完成'); }
      }, i * 180);
    });
  }

  function syncAll() {
    var list = FT.deviceList().filter(function (d) { return d.status !== 'offline'; });
    FT.pushDeviceLog({ t: clock(), dev: 'gateway', msg: '开始全量同步，共 ' + list.length + ' 台在线设备', lv: 'warn' });
    list.forEach(function (d, i) { setTimeout(function () { doSync(d.id); }, i * 320); });
    setTimeout(refresh, list.length * 320 + 900);
  }

  function refresh() { drawKpi(); drawDevices(); drawLog(); drawToday(); }

  $('btn-all').onclick = syncAll;
  $('btn-auto').onclick = function () {
    var r = parseInt($('auto-range').value, 10);
    if (timer) {
      clearInterval(timer); timer = null; $('auto-tip').textContent = '关闭';
      $('btn-auto').textContent = '开启自动同步'; $('btn-auto').classList.remove('primary');
      toast('已关闭自动同步');
    } else {
      timer = setInterval(syncAll, r * 1000);
      $('auto-tip').textContent = r + ' 秒';
      $('btn-auto').textContent = '停止自动同步'; $('btn-auto').classList.add('primary');
      toast('自动同步已开启，每 ' + r + ' 秒一次');
    }
  };
  $('auto-range').oninput = function () {
    $('auto-tip').textContent = timer ? $('auto-range').value + ' 秒' : '关闭';
    if (timer) { clearInterval(timer); timer = setInterval(syncAll, parseInt($('auto-range').value, 10) * 1000); }
  };

  window.addEventListener('resize', function () { if (chart) chart.resize(); });
  FT.on(function () { drawKpi(); drawLog(); });
  refresh();
})();
