/* FIT-TWIN · 运营后台：门店 / 器械台账 / 组织架构 / 成就 */

/* ============================================================
   鉴权：本模块所有 /api/admin/* 请求统一附加 Authorization: Bearer <token>
   （原 post()/write() 只写 localStorage、不带任何凭据，服务端 401 形同虚设）
   命中 401 时清空本地 token，交由 admin.html 的登录遮罩接管
   ============================================================ */
var FT_ADMIN_TOKEN_KEY = 'fittwin_admin_token';
function ftAdminToken() { try { return localStorage.getItem(FT_ADMIN_TOKEN_KEY) || ''; } catch (e) { return ''; } }
(function () {
  if (!window.fetch || window.__ftAuthPatched) return;
  window.__ftAuthPatched = true;
  var rawFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    var url = (typeof input === 'string') ? input : ((input && input.url) || '');
    var isAdminApi = url.indexOf('/api/admin/') !== -1;
    if (isAdminApi) {
      init = init || {};
      var tk = ftAdminToken();
      var h = init.headers;
      if (h && typeof h.set === 'function') {           /* Headers 实例 */
        if (tk) h.set('Authorization', 'Bearer ' + tk);
      } else {
        h = Object.assign({}, h || {});
        if (tk) h['Authorization'] = 'Bearer ' + tk;
        init.headers = h;
      }
    }
    return rawFetch(input, init).then(function (r) {
      if (isAdminApi && r.status === 401) {
        try { localStorage.removeItem(FT_ADMIN_TOKEN_KEY); } catch (e) {}
      }
      return r;
    });
  };
})();

(function () {
  var FT = window.FitTwin, $ = function (i) { return document.getElementById(i); };
  var CY = '#00E5FF', LM = '#7CFF3D', OR = '#FF6B3D', DIM = '#7D93AB';
  var KEY = 'fittwin_admin', chart = null;

  var SEED = {
    stores: [
      { id: 's1', name: '福州大学城旗舰店', city: '福州', area: 860, dev: 42, opened: '2024-03' },
      { id: 's2', name: '福州五四北店', city: '福州', area: 520, dev: 26, opened: '2024-09' },
      { id: 's3', name: '厦门软件园店', city: '厦门', area: 640, dev: 31, opened: '2025-01' },
      { id: 's4', name: '泉州东海店', city: '泉州', area: 410, dev: 20, opened: '2025-06' },
      { id: 's5', name: '福州闽侯校区店', city: '福州', area: 300, dev: 14, opened: '2026-02' }
    ],
    org: [
      { dep: '总部', roles: [{ name: '总经理', n: 1 }, { name: '运营总监', n: 1 }, { name: '市场 / 品牌', n: 3 }, { name: '财务 / 人事', n: 4 }] },
      { dep: '教练部', roles: [{ name: '教练主管', n: 2 }, { name: '私教（Pro 认证）', n: 9 }, { name: '体测师', n: 4 }, { name: '实习教练', n: 6 }] },
      { dep: '技术部', roles: [{ name: '器械运维', n: 3 }, { name: '数据 / 算法', n: 2 }] },
      { dep: '门店运营', roles: [{ name: '店长', n: 5 }, { name: '前台 / 会籍', n: 11 }] }
    ],
    devices: [
      { n: '力量龙门架', t: '力量', life: 72 }, { n: '史密斯机', t: '力量', life: 64 },
      { n: '深蹲架', t: '力量', life: 81 }, { n: '跑步机 T900', t: '有氧', life: 45 },
      { n: '划船机', t: '有氧', life: 58 }, { n: '风阻单车', t: '有氧', life: 66 },
      { n: '体成分秤 S400', t: '体测', life: 88 }, { n: '等速肌力台', t: '测试', life: 39 },
      { n: '药球 / 悬吊带', t: '功能', life: 74 }, { n: '六角杠铃', t: '力量', life: 92 }
    ]
  };

  function read() {
    try { var v = JSON.parse(localStorage.getItem(KEY) || 'null'); return v && v.stores ? v : null; } catch (e) { return null; }
  }
  function write(v) { localStorage.setItem(KEY, JSON.stringify(v)); }
  function data() {
    var d = read();
    if (!d) { d = { stores: SEED.stores.slice(), org: SEED.org, devices: SEED.devices.slice() }; write(d); }
    return d;
  }
  function toast(m) { var t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(function () { t.classList.remove('on'); }, 1900); }
  function axis(extra) { return Object.assign({ axisLine: { lineStyle: { color: 'rgba(255,255,255,.12)' } }, axisLabel: { color: DIM, fontSize: 9 }, splitLine: { lineStyle: { color: 'rgba(255,255,255,.05)' } } }, extra || {}); }

  /* ---------- 器械按门店展开 ---------- */
  function devRows() {
    var d = data(), out = [], seq = 0;
    d.stores.forEach(function (s, si) {
      for (var i = 0; i < 4; i++) {
        var tpl = d.devices[(si * 4 + i) % d.devices.length];
        seq++;
        var seedv = (si * 7 + i * 13) % 100;
        out.push({
          code: 'FT-' + s.city.charAt(0) + FT.pad(seq) ,
          name: tpl.n + ' #' + String.fromCharCode(65 + i),
          store: s.name,
          type: tpl.t,
          state: seedv < 8 ? '维护中' : seedv < 22 ? '空闲' : '使用中',
          life: tpl.life - i,
          use: 42 + (seedv % 51)
        });
      }
    });
    return out;
  }

  function drawKpi() {
    var d = data(), dev = devRows();
    var online = dev.filter(function (x) { return x.state !== '维护中'; }).length;
    var staff = d.org.reduce(function (s, o) { return s + o.roles.reduce(function (a, r) { return a + r.n; }, 0); }, 0);
    var members = FT.memberList();
    var rev = d.stores.reduce(function (s, st) { return s + estRev(st, members); }, 0);
    $('k-store').textContent = d.stores.length;
    $('k-online').textContent = Math.round(online / dev.length * 100);
    $('k-dev').textContent = dev.length;
    $('k-staff').textContent = staff;
    $('k-rev').textContent = rev.toLocaleString();
    $('k-badge').textContent = badges().filter(function (b) { return b.on; }).length;
    $('store-tip').textContent = d.stores.length + ' 家';
  }

  function estRev(store, members) {
    var base = store.area * 12 + store.dev * 90;
    var share = members.filter(function (m) { return m.store === store.name; }).length;
    return base + share * 49;
  }

  function drawStores() {
    var d = data(), members = FT.memberList();
    $('store-count').textContent = d.stores.length + ' 家 · 在册会员 ' + members.length + ' 人';
    var h = '<thead><tr><th>门店</th><th>城市</th><th class="num">面积 ㎡</th><th class="num">器械</th><th class="num">会员</th><th class="num">月营收预估</th><th>开业</th></tr></thead><tbody>';
    d.stores.forEach(function (s) {
      var mc = members.filter(function (m) { return m.store === s.name; }).length;
      h += '<tr><td>' + s.name + '</td><td>' + s.city + '</td><td class="num">' + s.area + '</td>' +
        '<td class="num">' + s.dev + '</td><td class="num">' + mc + '</td>' +
        '<td class="num" style="color:' + CY + '">¥' + estRev(s, members).toLocaleString() + '</td><td class="mu">' + s.opened + '</td></tr>';
    });
    $('tbl-store').innerHTML = h + '</tbody>';
  }

  function drawDevices() {
    var rows = devRows();
    $('dev-count').textContent = rows.length + ' 条台账';
    var h = '<thead><tr><th>编号</th><th>器械</th><th>门店</th><th class="num">使用率</th><th class="num">寿命</th><th>状态</th></tr></thead><tbody>';
    rows.forEach(function (r) {
      var cls = r.state === '使用中' ? 'ok' : r.state === '空闲' ? 'cyan' : 'warn';
      h += '<tr><td class="mu">' + r.code + '</td><td>' + r.name + '</td><td class="mu" style="font-size:11px">' + r.store + '</td>' +
        '<td class="num">' + r.use + '%</td><td class="num" style="color:' + (r.life < 50 ? OR : LM) + '">' + r.life + '%</td>' +
        '<td><span class="tag ' + cls + '">' + r.state + '</span></td></tr>';
    });
    $('tbl-dev').innerHTML = h + '</tbody>';

    /* 饼图 */
    var el = $('c-state'); if (!el || !window.echarts) return;
    if (chart) chart.dispose();
    chart = echarts.init(el);
    var cnt = { '使用中': 0, '空闲': 0, '维护中': 0 };
    rows.forEach(function (r) { cnt[r.state]++; });
    chart.setOption({
      tooltip: { trigger: 'item', backgroundColor: 'rgba(8,14,24,.94)', borderColor: 'rgba(0,229,255,.3)', textStyle: { color: '#E8F4FF', fontSize: 11 } },
      legend: { bottom: 0, textStyle: { color: DIM, fontSize: 10 }, itemWidth: 10, itemHeight: 7 },
      series: [{
        type: 'pie', radius: ['48%', '70%'], center: ['50%', '44%'], avoidLabelOverlap: true,
        label: { show: false }, labelLine: { show: false },
        itemStyle: { borderColor: '#05080F', borderWidth: 2 },
        data: [
          { name: '使用中', value: cnt['使用中'], itemStyle: { color: LM } },
          { name: '空闲', value: cnt['空闲'], itemStyle: { color: CY } },
          { name: '维护中', value: cnt['维护中'], itemStyle: { color: OR } }
        ]
      }]
    });
    $('state-kv').innerHTML = Object.keys(cnt).map(function (k) {
      return '<span>' + k + '</span><b>' + cnt[k] + ' 台</b>';
    }).join('');
  }

  function drawOrg() {
    var d = data();
    $('org').innerHTML = d.org.map(function (o) {
      var total = o.roles.reduce(function (a, r) { return a + r.n; }, 0);
      return '<div class="orgdep"><div class="dept"><b>' + o.dep + '</b><span class="tag cyan">' + total + ' 人</span></div>' +
        o.roles.map(function (r) {
          return '<div class="orgrow"><span>' + r.name + '</span><div class="bar"><i style="width:' + Math.min(100, r.n * 7) + '%"></i></div><b>' + r.n + '</b></div>';
        }).join('') + '</div>';
    }).join('');
  }

  function badges() {
    var m = FT.metrics(), rv = FT.recovery(), b = FT.bodyList();
    var days = Object.keys(m.daily || {}).length;
    var devs = FT.deviceList(), plans = localStorage.getItem('fittwin_plans');
    var last = b.length ? b[b.length - 1] : {};
    var first = b.length ? b[0] : {};
    var fatDrop = (first.fat || 20) - (last.fat || 20);
    return [
      { n: '首次打卡', i: '01', on: m.count > 0, d: '完成第一条训练记录' },
      { n: '连续 7 天', i: '02', on: days >= 7, d: '7 个训练日打卡' },
      { n: '周负荷 3000', i: '03', on: (m.weekAu || 0) >= 3000, d: '单周负荷突破 3000 AU' },
      { n: 'ACWR 达标', i: '04', on: (m.acwr || 0) >= 0.8 && (m.acwr || 0) <= 1.3, d: '负荷比落在安全区 0.8–1.3' },
      { n: '体脂 -2%', i: '05', on: fatDrop >= 2, d: '体脂率下降 2 个百分点' },
      { n: '恢复满格', i: '06', on: rv.score >= 85, d: '恢复指数达到 85 以上' },
      { n: '设备接入', i: '07', on: devs.length > 0, d: '成功接入首台穿戴或器械' },
      { n: '全设备在线', i: '08', on: devs.length > 0 && devs.every(function (x) { return x.status === 'connected'; }), d: '所有设备同时在线' },
      { n: '计划下发', i: '09', on: !!plans, d: '为运动员下发周期化计划' },
      { n: '动作库探索', i: '10', on: true, d: '浏览动作库 12 个动作' },
      { n: '竞技完赛', i: '11', on: FT.competeList().length > 0, d: '录入首场赛事成绩' },
      { n: '会员满 10', i: '12', on: FT.memberList().length >= 10, d: '在册会员达到 10 人' }
    ];
  }

  function drawBadges() {
    var bs = badges(), on = bs.filter(function (b) { return b.on; }).length;
    $('badge-tip').textContent = on + ' / ' + bs.length + ' 已解锁';
    $('badges').innerHTML = bs.map(function (b) {
      return '<div class="badge' + (b.on ? ' on' : '') + '" title="' + b.d + '">' +
        '<div class="ico">' + b.i + '</div><b>' + b.n + '</b><p>' + b.d + '</p>' +
        '<span class="tag ' + (b.on ? 'ok' : '') + '">' + (b.on ? '已解锁' : '未解锁') + '</span></div>';
    }).join('');
  }

  function refresh() { drawKpi(); drawStores(); drawDevices(); drawOrg(); drawBadges(); }

  $('btn-addstore').onclick = function () {
    var n = $('f-store').value.trim(), c = $('f-city').value.trim() || '福州', cnt = parseInt($('f-count').value, 10) || 24;
    if (!n) { toast('请填写门店名称'); return; }
    var d = data();
    if (d.stores.some(function (s) { return s.name === n; })) { toast('门店已存在'); return; }
    d.stores.push({ id: 's' + (d.stores.length + 1), name: n, city: c, area: cnt * 18, dev: cnt, opened: FT.full(new Date()).slice(0, 7) });
    write(d); $('f-store').value = '';
    refresh(); toast('已写入门店：' + n);
  };
  window.addEventListener('resize', function () { if (chart) chart.resize(); });
  FT.on(function () { drawKpi(); drawStores(); drawBadges(); });

  refresh();
})();
