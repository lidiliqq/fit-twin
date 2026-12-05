/* ============================================================
   全量动作库（1324 个动作，数据源 static/exercises/exercises-slim.json）
   与动作手册共用左栏列表；「全量库」模式下接管 #list / #chips-part，
   切回「3D 精选」时通过 window.__LIB.render() 恢复。
   ============================================================ */
(function () {
  'use strict';

  var PART_ZH = {
    'chest': '胸部', 'back': '背部', 'upper arms': '手臂', 'upper legs': '腿部',
    'waist': '腰腹', 'shoulders': '肩部', 'lower legs': '小腿', 'lower arms': '前臂',
    'cardio': '有氧', 'neck': '颈部'
  };
  var PART_ORDER = ['chest', 'back', 'upper legs', 'upper arms', 'waist', 'shoulders', 'lower arms', 'lower legs', 'cardio', 'neck'];
  var EQUIP_ZH = {
    'body weight': '自重', 'barbell': '杠铃', 'olympic barbell': '杠铃', 'trap bar': '杠铃',
    'dumbbell': '哑铃', 'cable': '绳索', 'kettlebell': '壶铃', 'band': '弹力带',
    'resistance band': '弹力带', 'leverage machine': '器械', 'smith machine': '器械',
    'assisted': '器械', 'sled machine': '器械', 'medicine ball': '药球', 'stability ball': '瑜伽球',
    'bosu ball': '瑜伽球', 'ez barbell': '曲杆', 'rope': '绳索', 'weighted': '负重',
    'roller': '泡沫轴', 'wheel roller': '健腹轮', 'tire': '轮胎', 'hammer': '锤',
    'upper body ergometer': '有氧器械', 'stationary bike': '动感单车',
    'elliptical machine': '椭圆机', 'stepmill machine': '踏步机', 'skierg machine': '滑雪机'
  };
  var EQUIP_FILTER = ['全部', '自重', '杠铃', '哑铃', '绳索', '壶铃', '弹力带', '器械', '其他'];
  var TARGET_ZH = {
    'abs': '腹肌', 'quads': '股四头肌', 'lats': '背阔肌', 'calves': '小腿',
    'pectorals': '胸大肌', 'glutes': '臀大肌', 'hamstrings': '腘绳肌',
    'adductors': '内收肌', 'triceps': '肱三头肌', 'cardiovascular system': '心肺',
    'spine': '脊柱', 'upper back': '上背', 'biceps': '肱二头肌', 'delts': '三角肌',
    'forearms': '前臂', 'traps': '斜方肌', 'serratus anterior': '前锯肌',
    'abductors': '外展肌', 'levator scapulae': '肩胛提肌'
  };

  var PAGE = 60;
  var DB = null;
  var mode = 'pro';               // pro = 3D 精选 | all = 全量库
  var state = { part: '全部', equip: '全部', shown: PAGE };
  var BASE = 'static/exercises/';

  function el(s) { return document.querySelector(s); }

  function equipZh(x) { return EQUIP_ZH[x] || '其他'; }
  function equipOf(x) {
    var z = equipZh(x.equip);
    return EQUIP_FILTER.indexOf(z) >= 0 ? z : '其他';
  }

  function match(x) {
    if (state.part !== '全部' && x.part !== state.part) return false;
    if (state.equip !== '全部' && equipOf(x) !== state.equip) return false;
    if (!state.q) return true;
    var hay = [(x.zh || ''), x.name, x.part, PART_ZH[x.part] || '', x.equip,
      equipZh(x.equip), x.target, TARGET_ZH[x.target] || '', x.muscles || '']
      .join(' ').toLowerCase();
    return hay.indexOf(state.q.toLowerCase()) >= 0;
  }

  /* ---------------- 标签页 ---------------- */
  function setMode(m) {
    mode = m;
    var app = document.getElementById('app');
    app.classList.toggle('ex-mode', m === 'all');
    document.querySelectorAll('.lib-tab').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-tab') === m);
    });
    if (m === 'all') { renderChips(); renderList(); }
    else {
      hideDetail();
      if (window.__LIB && window.__LIB.render) window.__LIB.render();
    }
  }

  /* ---------------- 筛选 chips ---------------- */
  function renderChips() {
    var box = el('#chips-part');
    if (!box) return;
    box.innerHTML = '';
    var items = ['全部'].concat(PART_ORDER);
    items.forEach(function (p) {
      var n = p === '全部' ? DB.length : DB.filter(function (x) { return x.part === p; }).length;
      var b = document.createElement('div');
      b.className = 'chip' + (state.part === p ? ' on' : '');
      b.innerHTML = (p === '全部' ? '全部' : PART_ZH[p]) + '<i>' + n + '</i>';
      b.addEventListener('click', function () { state.part = p; state.shown = PAGE; renderChips(); renderList(); });
      box.appendChild(b);
    });
  }

  /* ---------------- 列表（分页窗口） ---------------- */
  function renderList() {
    var box = el('#list');
    if (!box) return;
    var list = DB.filter(match);
    var cnt = el('#lib-cnt');
    if (cnt) cnt.textContent = list.length;
    box.innerHTML = '';

    var head = list.slice(0, state.shown);
    head.forEach(function (x) {
      var d = document.createElement('div');
      d.className = 'item ex-item' + (state.cur === x.id ? ' on' : '');
      d.innerHTML =
        '<img class="ex-thumb" loading="lazy" src="' + BASE + x.img + '" alt="">' +
        '<div class="ex-meta"><b>' + (x.zh || x.name) + '</b>' +
        '<span>' + (PART_ZH[x.part] || x.part) + ' · ' + equipZh(x.equip) +
        (x.target ? ' · ' + (TARGET_ZH[x.target] || x.target) : '') + '</span></div>';
      d.addEventListener('click', function () { state.cur = x.id; openDetail(x); renderList(); });
      box.appendChild(d);
    });

    if (list.length > state.shown) {
      var more = document.createElement('div');
      more.className = 'ex-more';
      more.textContent = '加载更多（剩 ' + (list.length - state.shown) + ' 个）';
      more.addEventListener('click', function () { state.shown += PAGE * 2; renderList(); });
      box.appendChild(more);
    }
    if (!list.length) {
      var e = document.createElement('div');
      e.className = 'grp';
      e.textContent = '没有匹配的动作';
      box.appendChild(e);
    }
  }

  /* ---------------- 详情浮层 ---------------- */
  var EXVID = {};               /* 动作ID → { url, ts } 后台导入的外部视频 */
  function vidEmbed(url) {
    var u = (url || '').trim(), m;
    if ((m = u.match(/bilibili\.com\/video\/(BV[\w]+)/i))) {
      return '<iframe src="https://player.bilibili.com/player.html?bvid=' + m[1] + '&autoplay=0&danmaku=0" ' +
        'scrolling="no" frameborder="0" allowfullscreen="true"></iframe>';
    }
    if ((m = u.match(/youtube\.com\/watch\?v=([\w-]+)/i)) || (m = u.match(/youtu\.be\/([\w-]+)/i))) {
      return '<iframe src="https://www.youtube.com/embed/' + m[1] + '" frameborder="0" allowfullscreen="true"></iframe>';
    }
    if (/\.(mp4|webm|ogg|mov)(\?|$)/i.test(u)) {
      return '<video src="' + u.replace(/"/g, '&quot;') + '" controls preload="metadata"></video>';
    }
    return '<iframe src="' + u.replace(/"/g, '&quot;') + '" frameborder="0" allowfullscreen="true"></iframe>';
  }
  function openDetail(x) {
    var box = el('#exdetail');
    if (!box) return;
    var v = EXVID[x.id];
    box.innerHTML =
      '<div class="exd-card">' +
      '<button class="exd-close" title="关闭">×</button>' +
      '<div class="exd-media"><img src="' + BASE + x.gif + '" alt="' + (x.zh || x.name) + '"></div>' +
      '<div class="exd-info">' +
      '<h2>' + (x.zh || x.name) + '</h2>' +
      '<p class="exd-en">' + x.name + '</p>' +
      '<div class="exd-tags">' +
      '<span class="tag">' + (PART_ZH[x.part] || x.part) + '</span>' +
      '<span class="tag">' + equipZh(x.equip) + '</span>' +
      '<span class="tag">' + (TARGET_ZH[x.target] || x.target || '') + '</span>' +
      '</div>' +
      '<h3>目标肌群</h3>' +
      '<div class="exd-mus"><b>' + (TARGET_ZH[x.target] || x.target || '—') + '</b>' +
      ((x.secondary || []).map(function (m) { return '<i>' + (TARGET_ZH[m] || m) + '</i>'; }).join('') || '') +
      '</div>' +
      (v ? '<h3>视频示范</h3><div class="exd-video">' + vidEmbed(v.url) + '</div>' : '') +
      '<h3>动作说明</h3>' +
      '<p class="exd-desc">' + (x.desc || '—').split(/(?<=[。.])\s*/).filter(Boolean).map(function (s) { return '· ' + s; }).join('<br>') + '</p>' +
      '</div></div>';
    box.classList.add('on');
    var c = box.querySelector('.exd-close');
    if (c) c.addEventListener('click', hideDetail);
    box.addEventListener('click', function (ev) { if (ev.target === box) hideDetail(); });
  }

  function hideDetail() {
    var box = el('#exdetail');
    if (box) { box.classList.remove('on'); box.innerHTML = ''; }
  }

  /* ---------------- 启动 ---------------- */
  function boot() {
    var tabBox = document.querySelector('.lib-head');
    if (!tabBox) return;
    var tabs = document.createElement('div');
    tabs.className = 'lib-tabs';
    tabs.innerHTML =
      '<button class="lib-tab on" data-tab="pro">3D 精选</button>' +
      '<button class="lib-tab" data-tab="all">全量库</button>';
    tabs.querySelectorAll('.lib-tab').forEach(function (b) {
      b.addEventListener('click', function () { setMode(b.getAttribute('data-tab')); });
    });
    tabBox.appendChild(tabs);

    /* 器械筛选（仅全量库模式显示） */
    var search = document.querySelector('.search');
    if (search) {
      var sel = document.createElement('select');
      sel.id = 'ex-equip';
      sel.className = 'ex-equip';
      sel.innerHTML = EQUIP_FILTER.map(function (e) { return '<option>' + e + '</option>'; }).join('');
      sel.addEventListener('change', function () { state.equip = sel.value; state.shown = PAGE; renderList(); });
      search.appendChild(sel);
    }

    /* 搜索框：全量库模式时接管（本监听在 library.js 之后注册，后写覆盖） */
    var inp = el('#q');
    if (inp) {
      inp.addEventListener('input', function () {
        if (mode !== 'all') return;
        state.q = inp.value.trim();
        state.shown = PAGE;
        renderList();
      });
    }

    fetch(BASE + 'exercises-slim.json')
      .then(function (r) { return r.json(); })
      .then(function (j) { DB = j; if (mode === 'all') { renderChips(); renderList(); } })
      .catch(function (e) {
        window.__EX_ERR = 1;
        var box = el('#list');
        if (box && mode === 'all') box.innerHTML = '<div class="grp">动作库数据加载失败，请刷新重试</div>';
      });

    /* 后台导入的外部视频（失败静默，不阻塞主数据） */
    fetch('/api/content/get?name=exvideos', { credentials: 'same-origin' })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (j && j.exists && j.data) EXVID = j.data; })
      .catch(function () {});
  }

  /* ---------------- 诊断钩子 ---------------- */
  function probe() {
    if (!/[?&]extest=1|[?&]exshot=1/.test(location.search)) return;
    var wait = setInterval(function () {
      if (!DB) return;
      clearInterval(wait);
      setMode('all');
      setTimeout(function () {
        var n = DB.filter(match).length;
        var first = DB.filter(match)[0];
        if (/[?&]exshot=1/.test(location.search) && first) openDetail(first);
        setTimeout(function () {
          var imgs = document.querySelectorAll('.ex-item .ex-thumb').length;
          var gifOk = 0;
          var gi = document.querySelector('#exdetail .exd-media img');
          if (gi && gi.complete && gi.naturalWidth > 0) gifOk = 1;
          var t0 = document.querySelector('.ex-item .ex-thumb');
          var thumbOk = t0 && t0.complete && t0.naturalWidth > 0 ? 1 : 0;
          document.title = 'EX-' + (DB ? 'OK' : 'WAIT') + '|db=' + DB.length +
            '|shown=' + n + '|imgs=' + imgs +
            '|thumb=' + thumbOk + '|gif=' + gifOk +
            '|json=' + (window.__EX_ERR || 0);
        }, 1200);
      }, 400);
    }, 200);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', probe);
  } else {
    probe();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
