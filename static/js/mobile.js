/* ============================================================
   FIT-TWIN · 移动端录入页  mobile.js
   窄屏适配 / 快速打卡 / 训练后主观反馈
   数据口径与 analysis.js、coach.js 保持一致
   ============================================================ */
(function () {
  'use strict';

  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };

  /* ---------- 常量 ---------- */
  var RING_C = 2 * Math.PI * 33;          // 环形图周长 ≈ 207.3

  // 运动种类：与训练分析视图的 6 类 Category 对齐，负荷加权系数同源
  var SPORTS = [
    { k: '力量训练', cat: 'strength',  f: 1.00, tag: 'STR' },
    { k: '跑步',     cat: 'endurance', f: 1.00, tag: 'RUN' },
    { k: '骑行',     cat: 'endurance', f: 1.00, tag: 'BIK' },
    { k: '游泳',     cat: 'endurance', f: 1.00, tag: 'SWM' },
    { k: 'HIIT',     cat: 'hiit',      f: 1.15, tag: 'HIT' },
    { k: '球类',     cat: 'ball',      f: 1.05, tag: 'BAL' },
    { k: '活动度',   cat: 'mobility',  f: 0.60, tag: 'MOB' },
    { k: '专项技能', cat: 'skill',     f: 1.00, tag: 'SKL' }
  ];

  // 训练量输入项随运动种类切换
  var FIELDS = {
    strength:  [{ n: '组数', id: 'sets',   v: 5,   st: 1,  u: '' },
                { n: '次数', id: 'reps',   v: 5,   st: 1,  u: '' },
                { n: '重量', id: 'weight', v: 100, st: 5,  u: 'kg' }],
    endurance: [{ n: '距离', id: 'dist',   v: 5,   st: 1,  u: 'km' },
                { n: '爬升', id: 'climb',  v: 0,   st: 50, u: 'm'  }],
    hiit:      [{ n: '轮数', id: 'rounds', v: 6,   st: 1,  u: '' },
                { n: '动作', id: 'moves',  v: 4,   st: 1,  u: '个' }],
    ball:      [{ n: '局数', id: 'sets',   v: 3,   st: 1,  u: '' }],
    mobility:  [{ n: '动作', id: 'moves',  v: 6,   st: 1,  u: '个' }],
    skill:     [{ n: '组数', id: 'sets',   v: 5,   st: 1,  u: '' }]
  };

  var FEELS = ['精力充沛', '轻度疲劳', '肌肉酸痛', '睡眠不足', '关节不适', '情绪紧张'];

  var RPE_LABEL = { 1: '极轻', 2: '很轻', 3: '轻', 4: '中等', 5: '稍吃力',
                    6: '吃力', 7: '较吃力', 8: '很吃力', 9: '接近极限', 10: '力竭' };

  var LS_R = 'fittwin_mobile_records';
  var LS_F = 'fittwin_mobile_feedbacks';

  /* ---------- 状态 ---------- */
  var state = {
    sport: '力量训练',
    vals: {},
    records: [],
    feedbacks: [],
    rpeFb: 0,
    feels: [],
    submit: '1'
  };

  // 近 7 天种子数据（与训练分析视图同口径）
  var SEED = [
    { d: '11-09', sport: '力量训练', dur: 65, rpe: 7, vol: 4000, note: '深蹲 5×5 / 卧推 5×5' },
    { d: '11-10', sport: '跑步',     dur: 45, rpe: 6, vol: 0,    note: '有氧 Z2 慢跑 7.2km' },
    { d: '11-11', sport: '力量训练', dur: 75, rpe: 8, vol: 4300, note: '硬拉 3×5 / 引体 4×8' },
    { d: '11-12', sport: '活动度',   dur: 30, rpe: 4, vol: 0,    note: '髋踝活动度 + 泡沫轴' },
    { d: '11-13', sport: 'HIIT',     dur: 35, rpe: 9, vol: 0,    note: '划船机 30s/30s × 12' },
    { d: '11-14', sport: '力量训练', dur: 70, rpe: 8, vol: 4100, note: '深蹲 5×5 100kg' },
    { d: '11-15', sport: '力量训练', dur: 70, rpe: 8, vol: 0,    note: '今日待完成' }
  ];

  /* ---------- 工具函数 ---------- */
  function factorOf(k) {
    var s = SPORTS.filter(function (x) { return x.k === k; })[0];
    return s ? s.f : 1.0;
  }
  function catOf(k) {
    var s = SPORTS.filter(function (x) { return x.k === k; })[0];
    return s ? s.cat : 'strength';
  }
  // 负荷 AU = 时长 × RPE × 种类加权 × 1.5（与总览 KPI 折算一致）
  function auc(dur, rpe, k) {
    return Math.round(dur * rpe * factorOf(k) * 1.5);
  }
  function fmt(n) {
    return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(t._tid);
    t._tid = setTimeout(function () { t.classList.remove('on'); }, 2200);
  }
  function store(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {}
  }
  function load(k, dft) {
    try {
      var raw = localStorage.getItem(k);
      return raw ? JSON.parse(raw) : dft;
    } catch (e) { return dft; }
  }

  /* ---------- 状态栏时钟 ---------- */
  function clock() {
    var d = new Date();
    var h = String(d.getHours()).padStart(2, '0');
    var m = String(d.getMinutes()).padStart(2, '0');
    $('#sb-time').textContent = h + ':' + m;
  }

  /* ---------- 今日页 ---------- */
  var planItems = [];
  function renderPlan() {
    planItems = $$('#p-today .plan-item');
    planItems.forEach(function (el) {
      el.querySelector('.pi-c').addEventListener('click', function () {
        el.classList.toggle('done');
        var c = el.querySelector('.pi-c');
        c.textContent = el.classList.contains('done') ? '✓' : '';
        syncPlan();
      });
    });
    syncPlan();
  }
  function syncPlan() {
    var done = $$('#p-today .plan-item.done').length;
    var all = $$('#p-today .plan-item').length || 1;
    var p = done / all;
    $('#plan-prog').style.width = (p * 100) + '%';
    $('#plan-done').textContent = '已完成 ' + done + '/' + all;
  }
  function renderRing() {
    var cur = 4, tot = 5;
    $('#ring-txt').textContent = cur + '/' + tot;
    $('#rg-fg').style.strokeDasharray = RING_C;
    $('#rg-fg').style.strokeDashoffset = RING_C * (1 - cur / tot);
  }

  /* ---------- 顶部标题 ---------- */
  var TITLES = {
    today:    ['今日训练', '11 月 15 日 · 星期日'],
    record:   ['记录训练', '一次打卡 ≈ 20 秒'],
    feedback: ['训练反馈', '告诉教练这次的身体信号'],
    me:       ['我的', '近 7 天训练概览']
  };

  /* ---------- Tab 切换 ---------- */
  function go(tab) {
    $$('.tab').forEach(function (t) {
      t.classList.toggle('on', t.getAttribute('data-tab') === tab);
    });
    $$('.page').forEach(function (p) {
      p.classList.toggle('on', p.id === 'p-' + tab);
    });
    var ti = TITLES[tab] || TITLES.today;
    $('#pg-title').textContent = ti[0];
    $('#pg-sub').textContent = ti[1];
    $('#content').scrollTop = 0;
    if (tab === 'me') renderMe();
  }
  function bindTabs() {
    $$('.tab').forEach(function (t) {
      t.addEventListener('click', function () { go(t.getAttribute('data-tab')); });
    });
    $('#go-record').addEventListener('click', function () {
      go('record');
      toast('已切换至记录页，可直接打卡');
    });
  }

  /* ---------- 记录页 ---------- */
  function renderSports() {
    var box = $('#chips-sport');
    box.innerHTML = '';
    SPORTS.forEach(function (s) {
      var el = document.createElement('div');
      el.className = 'chip' + (s.k === state.sport ? ' on' : '');
      el.textContent = s.k;
      el.addEventListener('click', function () {
        state.sport = s.k;
        renderSports();
        renderInputs();
      });
      box.appendChild(el);
    });
  }

  function renderInputs() {
    var cat = catOf(state.sport);
    var list = FIELDS[cat] || FIELDS.strength;
    var box = $('#inputs');
    box.innerHTML = '';
    state.vals = {};

    list.forEach(function (f, i) {
      state.vals[f.id] = f.v;
      var row = document.createElement('div');
      row.className = 'in-row';
      var item = document.createElement('div');
      item.className = 'in-item';
      item.innerHTML = '<span>' + f.n + (f.u ? ' (' + f.u + ')' : '') + '</span>' +
        '<div class="stepper"><button type="button" data-op="-1">−</button>' +
        '<b data-v>' + f.v + '</b>' +
        '<button type="button" data-op="1">+</button></div>';
      var b = item.querySelector('b');
      Array.prototype.forEach.call(item.querySelectorAll('button'), function (btn) {
        btn.addEventListener('click', function () {
          var op = parseInt(btn.getAttribute('data-op'), 10);
          var nv = state.vals[f.id] + op * f.st;
          if (nv < 0) nv = 0;
          if (f.id === 'rpe') nv = Math.min(10, nv);
          state.vals[f.id] = nv;
          b.textContent = nv;
        });
      });
      row.appendChild(item);
      box.appendChild(row);
    });
  }

  function bindSliders() {
    var dur = $('#dur'), rpe = $('#rpe');
    dur.addEventListener('input', function () { $('#dur-val').textContent = dur.value; });
    rpe.addEventListener('input', function () { $('#rpe-val').textContent = rpe.value; });
  }

  function saveRecord() {
    var dur = parseInt($('#dur').value, 10);
    var rpe = parseInt($('#rpe').value, 10);
    var v = state.vals;
    var vol = 0;
    if (catOf(state.sport) === 'strength' && v.sets && v.reps && v.weight) {
      vol = v.sets * v.reps * v.weight;
    }
    var detail = [];
    Object.keys(v).forEach(function (k) {
      if (!v[k]) return;
      var f = (FIELDS[catOf(state.sport)] || []).filter(function (x) { return x.id === k; })[0];
      if (f) detail.push(f.n + ' ' + v[k] + (f.u || ''));
    });

    var now = new Date();
    var rec = {
      d: String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0'),
      sport: state.sport,
      dur: dur,
      rpe: rpe,
      vol: vol,
      au: auc(dur, rpe, state.sport),
      note: detail.join(' · ') || '快速打卡'
    };
    state.records.push(rec);
    store(LS_R, state.records);

    // 今日计划自动勾选一项
    var undone = $$('#p-today .plan-item').filter(function (el) {
      return !el.classList.contains('done');
    })[0];
    if (undone) {
      undone.classList.add('done');
      undone.querySelector('.pi-c').textContent = '✓';
      syncPlan();
    }

    toast('已保存：' + rec.sport + ' ' + dur + ' 分钟 · 负荷 ' + rec.au + ' AU');
    renderMe();
    setTimeout(function () { go('feedback'); }, 700);
  }

  /* ---------- 反馈页 ---------- */
  function renderRpeGrid() {
    var box = $('#rpe-grid');
    box.innerHTML = '';
    for (var i = 1; i <= 10; i++) {
      (function (n) {
        var cell = document.createElement('div');
        cell.className = 'rpe-cell';
        cell.innerHTML = n + '<small>' + RPE_LABEL[n] + '</small>';
        cell.addEventListener('click', function () {
          state.rpeFb = n;
          Array.prototype.forEach.call(box.children, function (c) { c.classList.remove('on'); });
          cell.classList.add('on');
          // 低分偏绿、高分偏橙，直观反映强度
          cell.style.background = n <= 4 ? 'linear-gradient(160deg,#7CFF3D,#4BC71F)'
            : n <= 7 ? 'linear-gradient(160deg,#00E5FF,#0090B8)'
            : 'linear-gradient(160deg,#FFB13D,#FF6B3D)';
        });
        box.appendChild(cell);
      })(i);
    }
  }

  function renderFeels() {
    var box = $('#chips-feel');
    box.innerHTML = '';
    FEELS.forEach(function (f) {
      var el = document.createElement('div');
      el.className = 'chip';
      el.textContent = f;
      el.addEventListener('click', function () {
        var i = state.feels.indexOf(f);
        if (i >= 0) {
          state.feels.splice(i, 1);
          el.classList.remove('on');
        } else {
          state.feels.push(f);
          el.classList.add('on');
        }
      });
      box.appendChild(el);
    });
  }

  function bindRadio() {
    $$('.radio-row span').forEach(function (sp) {
      sp.addEventListener('click', function () {
        $$('.radio-row span').forEach(function (x) { x.classList.remove('on'); });
        sp.classList.add('on');
        state.submit = sp.getAttribute('data-r');
      });
    });
  }

  function saveFeedback() {
    if (!state.rpeFb) { toast('请先选择本次训练的 RPE'); return; }

    var short = state.feels.length ? state.feels[0] : (state.rpeFb >= 8 ? '强度偏高' : '状态平稳');
    var text = $('#fb-text').value.trim() ||
      ('RPE ' + state.rpeFb + '，' + (state.feels.join('、') || '无异常感受'));

    var fb = {
      ath: '林',
      type: '主观反馈',
      short: short,
      text: text,
      snap: 'RPE ' + state.rpeFb + (state.feels.length ? ' · ' + state.feels.join('/') : ''),
      submit: state.submit === '1',
      d: '11-15'
    };
    state.feedbacks.unshift(fb);
    store(LS_F, state.feedbacks);

    if (fb.submit) {
      toast('已提交教练审阅，将同步至教练后台「反馈审阅」队列');
    } else {
      toast('已保存为仅自己可见，未进入教练审核队列');
    }

    state.rpeFb = 0;
    state.feels = [];
    $('#fb-text').value = '';
    $$('#rpe-grid .rpe-cell').forEach(function (c) {
      c.classList.remove('on');
      c.style.background = '';
    });
    $$('#chips-feel .chip').forEach(function (c) { c.classList.remove('on'); });
  }

  /* ---------- 我的页 ---------- */
  function renderMe() {
    var rs = state.records.slice(-7);
    var maxAu = Math.max.apply(null, rs.map(function (r) { return r.au; }).concat([1]));

    var bars = $('#me-bars');
    bars.innerHTML = '';
    rs.forEach(function (r) {
      var h = document.createElement('div');
      var bar = document.createElement('i');
      bar.style.height = Math.max(6, Math.round(r.au / maxAu * 82)) + 'px';
      if (r.au / maxAu > 0.85) bar.className = 'hi';
      var lab = document.createElement('span');
      lab.textContent = r.d.slice(3);
      h.appendChild(bar);
      h.appendChild(lab);
      h.title = r.sport + ' · ' + r.au + ' AU';
      bars.appendChild(h);
    });
    $('#me-range').textContent = rs.length ? (rs[0].d + ' ~ ' + rs[rs.length - 1].d) : '--';

    var cnt = state.records.length;
    var tvol = state.records.reduce(function (a, r) { return a + (r.vol || 0); }, 0);
    var arpe = cnt ? state.records.reduce(function (a, r) { return a + r.rpe; }, 0) / cnt : 0;
    $('#me-cnt').textContent = cnt;
    $('#me-tvol').textContent = fmt(tvol / 1000 * 1000);
    $('#me-rpe').textContent = arpe.toFixed(1);

    // 今日页汇总同步
    var wk = state.records.slice(-7);
    $('#m-load').textContent = fmt(wk.reduce(function (a, r) { return a + r.au; }, 0));
    $('#m-vol').textContent = (wk.reduce(function (a, r) { return a + (r.vol || 0); }, 0) / 1000).toFixed(1);

    var list = $('#me-list');
    list.innerHTML = '';
    $('#me-rcnt').textContent = cnt + ' 条';
    state.records.slice().reverse().forEach(function (r) {
      var el = document.createElement('div');
      el.className = 'rec';
      el.innerHTML = '<div class="rl"><b>' + r.sport + '</b><span>' + r.d + ' · ' +
        r.dur + ' 分钟 · RPE ' + r.rpe + '</span></div>' +
        '<div class="rv">' + fmt(r.au) + ' AU<em>' +
        (r.vol ? (r.vol / 1000).toFixed(1) + ' t' : '—') + '</em></div>';
      list.appendChild(el);
    });
  }

  /* ---------- 初始化 ---------- */
  function init() {
    clock();
    setInterval(clock, 30000);

    var saved = load(LS_R, null);
    if (saved && saved.length) {
      state.records = saved;
    } else {
      state.records = SEED.map(function (s) {
        return {
          d: s.d, sport: s.sport, dur: s.dur, rpe: s.rpe,
          vol: s.vol, au: auc(s.dur, s.rpe, s.sport), note: s.note
        };
      });
      store(LS_R, state.records);
    }
    state.feedbacks = load(LS_F, []);

    bindTabs();
    renderPlan();
    renderRing();
    renderSports();
    renderInputs();
    bindSliders();
    renderRpeGrid();
    renderFeels();
    bindRadio();
    renderMe();

    $('#save-record').addEventListener('click', saveRecord);
    $('#save-fb').addEventListener('click', saveFeedback);

    // 首屏提示：给出最短操作路径
    setTimeout(function () {
      toast('点任意计划项即可勾选完成，或去「记录」快速打卡');
    }, 900);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    setTimeout(init, 0);
  }
})();
