/* FIT-TWIN · 会员档案与订阅 */
(function () {
  var FT = window.FitTwin, $ = function (i) { return document.getElementById(i); };
  var CY = '#2BF0B4', LM = '#6BFFD0', OR = '#FF6B3D', DIM = '#8B9095';
  var PLANS = ['免费版', 'Pro 会员', '教练版', '企业版'];
  var COACHES = ['张教练', '李教练', '王教练'];
  var sel = null, chart = null;

  function toast(m) { var t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(function () { t.classList.remove('on'); }, 1900); }
  function days(exp) { return Math.round((new Date(exp) - new Date(FT.full(new Date()))) / 86400000); }

  function initSelects() {
    var opts = function (arr, all) {
      return (all ? '<option value="">全部</option>' : '') + arr.map(function (x) { return '<option>' + x + '</option>'; }).join('');
    };
    $('f-plan').innerHTML = opts(PLANS, true);
    $('f-coach').innerHTML = opts(COACHES, true);
    $('n-plan').innerHTML = opts(PLANS, false);
    $('n-coach').innerHTML = opts(COACHES.concat(['—']), false);
  }

  function filtered() {
    var kw = ($('q').value || '').trim(), p = $('f-plan').value, c = $('f-coach').value, st = $('f-status').value;
    return FT.memberList().filter(function (m) {
      if (kw && m.name.indexOf(kw) < 0 && (m.phone || '').indexOf(kw) < 0) return false;
      if (p && m.plan !== p) return false;
      if (c && m.coach !== c) return false;
      if (st === 'exp' && days(m.expire) >= 7) return false;
      if (st === 'free' && m.plan !== '免费版') return false;
      return true;
    });
  }

  function drawKpi() {
    var r = FT.revenue();
    $('k-total').textContent = r.total;
    $('k-active').textContent = r.active;
    $('k-mrr').textContent = r.mrr.toLocaleString();
    $('k-arr').textContent = r.arr.toLocaleString();
    $('k-arpu').textContent = r.arpu;
    $('k-exp').textContent = r.expiring;
  }

  function drawList() {
    var list = filtered();
    $('list-count').textContent = list.length + ' / ' + FT.memberList().length + ' 人';
    $('mcards').innerHTML = list.map(function (m) {
      var d = days(m.expire);
      var cls = m.plan === '免费版' ? 'mu' : m.plan === '企业版' ? 'ok' : 'cyan';
      var exp = d < 0 ? '<span class="tag warn">已过期 ' + (-d) + ' 天</span>' : d < 7 ? '<span class="tag warn">剩 ' + d + ' 天</span>' : '<span class="tag">剩 ' + d + ' 天</span>';
      return '<div class="mcard' + (sel === m.id ? ' sel' : '') + '" data-id="' + m.id + '">' +
        '<div class="nm">' + m.name + '<span class="tag ' + cls + '">' + m.plan.replace(' 会员', '') + '</span></div>' +
        '<div class="meta">' + m.gender + ' · ' + m.age + ' 岁 · ' + m.phone + '</div>' +
        '<div class="meta">教练：' + m.coach + ' · 累计 ' + m.sessions + ' 节</div>' +
        '<div class="pl"><span class="mu">' + (m.price ? m.price + ' 元/月' : '免费') + '</span>' + exp + '</div>' +
        '</div>';
    }).join('') || '<p class="mu" style="font-size:12px">无匹配会员</p>';
    Array.prototype.forEach.call(document.querySelectorAll('.mcard'), function (el) {
      el.onclick = function () { sel = el.getAttribute('data-id'); drawList(); drawDetail(); };
    });
  }

  function drawDetail() {
    var m = FT.memberList().filter(function (x) { return x.id === sel; })[0];
    if (!m) { $('det-name').textContent = '未选择'; $('detail').innerHTML = '<span>提示</span><b class="mu">点击左侧档案卡查看详情</b>'; $('det-acts').innerHTML = ''; return; }
    $('det-name').textContent = m.name;
    var d = days(m.expire);
    var m2 = FT.metrics();
    $('detail').innerHTML =
      '<span>会员编号</span><b>' + m.id.toUpperCase() + '</b>' +
      '<span>性别 / 年龄</span><b>' + m.gender + ' / ' + m.age + ' 岁</b>' +
      '<span>联系方式</span><b>' + m.phone + '</b>' +
      '<span>当前套餐</span><b>' + m.plan + '（' + (m.price || 0) + ' 元/月）</b>' +
      '<span>到期时间</span><b class="' + (d < 7 ? 'down' : '') + '">' + m.expire.slice(0, 10) + (d < 0 ? '（已过期）' : '（剩 ' + d + ' 天）') + '</b>' +
      '<span>责任教练</span><b>' + m.coach + '</b>' +
      '<span>入会日期</span><b>' + m.joinDate.slice(0, 10) + '</b>' +
      '<span>累计课时</span><b>' + m.sessions + ' 节</b>' +
      '<span>团队近期负荷</span><b>' + (m2.weekAu || 0).toLocaleString() + ' AU · ACWR ' + (m2.acwr || 0).toFixed(2) + '</b>' +
      '<span>生命周期价值</span><b>' + (m.price * 12).toLocaleString() + ' 元/年</b>';
    var acts = ['<button class="primary" data-act="renew">续费 30 天</button>'];
    PLANS.forEach(function (p) {
      if (p !== m.plan) acts.push('<button data-act="plan" data-p="' + p + '">改为' + p.replace(' 会员', '') + '</button>');
    });
    $('det-acts').innerHTML = acts.join('');
    Array.prototype.forEach.call($('det-acts').querySelectorAll('button'), function (b) {
      b.onclick = function () {
        var act = b.getAttribute('data-act');
        if (act === 'renew') {
          var base = new Date(m.expire) > new Date() ? new Date(m.expire) : new Date();
          base.setDate(base.getDate() + 30);
          FT.updateMember(m.id, { expire: FT.full(base) });
          toast(m.name + ' 已续费 30 天，新到期 ' + FT.full(base).slice(0, 10));
        } else {
          var p2 = b.getAttribute('data-p');
          FT.updateMember(m.id, { plan: p2, price: FT.PLANS_PRICE[p2] });
          toast(m.name + ' 套餐已变更为 ' + p2);
        }
        refresh();
      };
    });
  }

  function drawPlanChart() {
    var el = $('c-plan'); if (!el || !window.echarts) return;
    if (chart) chart.dispose();
    chart = echarts.init(el);
    var list = FT.memberList(), agg = {};
    PLANS.forEach(function (p) { agg[p] = { n: 0, v: 0 }; });
    list.forEach(function (m) { agg[m.plan].n++; agg[m.plan].v += m.price || 0; });
    var data = PLANS.map(function (p) { return { name: p, value: agg[p].v, n: agg[p].n }; });
    chart.setOption({
      tooltip: {
        trigger: 'item', backgroundColor: 'rgba(8,14,24,.94)', borderColor: 'rgba(43,240,178,.3)',
        textStyle: { color: '#F0F2F2', fontSize: 11 },
        formatter: function (p) { return p.name + '<br/>MRR ' + p.value + ' 元 · ' + p.data.n + ' 人 · ' + p.percent + '%'; }
      },
      legend: { bottom: 0, textStyle: { color: DIM, fontSize: 10 }, itemWidth: 10, itemHeight: 8 },
      color: [ '#4E5256', CY, LM, OR],
      series: [{
        type: 'pie', radius: ['46%', '70%'], center: ['50%', '44%'], avoidLabelOverlap: true,
        itemStyle: { borderColor: '#060608', borderWidth: 2 },
        label: { color: DIM, fontSize: 10, formatter: '{b}\n{c} 元' },
        labelLine: { lineStyle: { color: 'rgba(255,255,255,.2)' } },
        data: data
      }]
    });
  }

  function drawExpTable() {
    var list = FT.memberList().slice().sort(function (a, b) { return days(a.expire) - days(b.expire); }).slice(0, 12);
    var h = '<thead><tr><th>会员</th><th>套餐</th><th>到期</th><th class="num">剩余</th><th class="num">月费</th></tr></thead><tbody>';
    list.forEach(function (m) {
      var d = days(m.expire);
      h += '<tr><td>' + m.name + '</td><td><span class="tag">' + m.plan.replace(' 会员', '') + '</span></td>' +
        '<td>' + m.expire.slice(5, 10) + '</td>' +
        '<td class="num ' + (d < 0 ? 'down' : d < 7 ? 'down' : '') + '">' + (d < 0 ? '过期 ' + (-d) + '天' : d + ' 天') + '</td>' +
        '<td class="num">' + (m.price || 0) + '</td></tr>';
    });
    $('tbl-exp').innerHTML = h + '</tbody>';
  }

  function drawBillTable() {
    var list = FT.memberList().slice().sort(function (a, b) { return (b.price || 0) - (a.price || 0); });
    var h = '<thead><tr><th>会员</th><th>套餐</th><th class="num">月费</th><th class="num">年化</th><th>计费状态</th></tr></thead><tbody>';
    var sum = 0;
    list.forEach(function (m) {
      sum += m.price || 0;
      var st = (m.price || 0) === 0 ? '<span class="tag">不计费</span>' : days(m.expire) < 0 ? '<span class="tag warn">已过期·待续费</span>' : '<span class="tag ok">正常扣费</span>';
      h += '<tr><td>' + m.name + '</td><td>' + m.plan + '</td><td class="num">' + (m.price || 0) + '</td>' +
        '<td class="num">' + ((m.price || 0) * 12).toLocaleString() + '</td><td>' + st + '</td></tr>';
    });
    h += '<tr><td colspan="2" class="mu">合计</td><td class="num" style="color:' + CY + '">' + sum + '</td><td class="num">' + (sum * 12).toLocaleString() + '</td><td class="mu">本月应收</td></tr>';
    $('tbl-bill').innerHTML = h + '</tbody>';
  }

  /* ---------- 流失预警（近14天未到店，口径同方案 §3.3） ---------- */
  function drawChurn() {
    var el = $('tbl-churn');
    if (!el) return;
    var list = FT.churnList();
    var badge = $('churn-count');
    if (badge) badge.textContent = list.length + ' 人';
    if (!list.length) {
      el.innerHTML = '<thead><tr><th>会员</th><th>套餐</th></tr></thead><tbody><tr><td colspan="2" class="mu">近 ' + (FT.CHURN_DAYS || 14) + ' 天全员均有到店，无流失风险</td></tr></tbody>';
      return;
    }
    var h = '<thead><tr><th>会员</th><th>套餐</th><th>责任教练</th><th>最近到店</th><th>未到店</th><th>30天到店</th></tr></thead><tbody>';
    list.forEach(function (r) {
      var sev = r.daysAbsent >= 28 ? 'down' : (r.daysAbsent >= 21 ? 'warn' : '');
      h += '<tr>' +
        '<td><b>' + r.name + '</b></td>' +
        '<td>' + (r.plan || '—') + '</td>' +
        '<td>' + (r.coach || '—') + '</td>' +
        '<td>' + (r.lastVisit || '从未到店') + '</td>' +
        '<td><b class="' + sev + '">' + (r.daysAbsent >= 999 ? '30+ 天' : r.daysAbsent + ' 天') + '</b></td>' +
        '<td>' + r.visits30 + ' 次</td>' +
        '</tr>';
    });
    el.innerHTML = h + '</tbody>';
  }

  function refresh() { drawKpi(); drawList(); drawDetail(); drawPlanChart(); drawExpTable(); drawBillTable(); drawChurn(); }

  $('btn-add').onclick = function () {
    var name = ($('n-name').value || '').trim();
    if (!name) { toast('请填写姓名'); return; }
    var plan = $('n-plan').value;
    var age = parseInt($('n-age').value, 10) || 22;
    var nm = {
      id: 'm' + Date.now(), name: name, gender: $('n-gender').value, age: age,
      phone: $('n-phone').value || '138****0000', plan: plan, price: FT.PLANS_PRICE[plan],
      expire: FT.full(FT.addDaysDate(30)), coach: $('n-coach').value || '—',
      sessions: 0, joinDate: FT.full(new Date()), status: 'active'
    };
    var l = FT.memberList(); l.push(nm);
    FT.pushMembers(l);
    sel = nm.id; $('n-name').value = '';
    refresh(); toast('已为 ' + name + ' 建档，套餐 ' + plan);
  };

  ['q', 'f-plan', 'f-coach', 'f-status'].forEach(function (id) {
    $(id).addEventListener('input', drawList);
    $(id).addEventListener('change', drawList);
  });
  window.addEventListener('resize', function () { if (chart) chart.resize(); });
  FT.on(refresh);

  initSelects();
  sel = (FT.memberList()[0] || {}).id || null;
  refresh();
})();
