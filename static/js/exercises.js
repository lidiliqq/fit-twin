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
  var state = { part: '全部', equip: '全部', shown: PAGE, page: 1 };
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
      b.addEventListener('click', function () { state.part = p; state.page = 1; renderChips(); renderList(); });
      box.appendChild(b);
    });
  }

  /* ---------------- 列表（页码分页 + 跳转） ---------------- */
  function pagerBtn(text, disabled, fn) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'ex-pg';
    b.textContent = text;
    if (disabled) b.disabled = true; else b.addEventListener('click', fn);
    return b;
  }
  function renderList() {
    var box = el('#list');
    if (!box) return;
    var list = DB.filter(match);
    var cnt = el('#lib-cnt');
    if (cnt) cnt.textContent = list.length;

    var total = list.length;
    var pages = Math.max(1, Math.ceil(total / PAGE));
    if (!state.page || state.page < 1) state.page = 1;
    if (state.page > pages) state.page = pages;
    var from = (state.page - 1) * PAGE;
    var head = list.slice(from, from + PAGE);
    box.innerHTML = '';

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

    if (!total) {
      var e = document.createElement('div');
      e.className = 'grp';
      e.textContent = '没有匹配的动作';
      box.appendChild(e);
      return;
    }

    /* 分页条：首页 / 上一页 / 页码信息 / 下一页 / 末页 / 跳转 */
    var bar = document.createElement('div');
    bar.className = 'ex-pager';
    bar.appendChild(pagerBtn('首页', state.page === 1, function () { state.page = 1; renderList(); }));
    bar.appendChild(pagerBtn('上一页', state.page === 1, function () { state.page -= 1; renderList(); }));
    var info = document.createElement('span');
    info.className = 'ex-pg-info';
    info.textContent = state.page + ' / ' + pages + ' 页 · 共 ' + total + ' 个 · 本页 ' +
      (from + 1) + '-' + (from + head.length);
    bar.appendChild(info);
    bar.appendChild(pagerBtn('下一页', state.page === pages, function () { state.page += 1; renderList(); }));
    bar.appendChild(pagerBtn('末页', state.page === pages, function () { state.page = pages; renderList(); }));

    var jump = document.createElement('span');
    jump.className = 'ex-jump';
    var inp = document.createElement('input');
    inp.type = 'number'; inp.min = '1'; inp.max = String(pages); inp.value = String(state.page);
    inp.className = 'ex-pg-input';
    inp.setAttribute('aria-label', '跳转到第几页');
    var go = document.createElement('button');
    go.type = 'button'; go.className = 'ex-pg'; go.textContent = '跳转';
    function doJump() {
      var v = parseInt(inp.value, 10);
      if (!v || v < 1) v = 1;
      if (v > pages) v = pages;
      state.page = v;
      renderList();
    }
    go.addEventListener('click', doJump);
    inp.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); doJump(); } });
    jump.appendChild(inp);
    jump.appendChild(go);
    bar.appendChild(jump);
    box.appendChild(bar);

    try { box.scrollTop = 0; } catch (e2) {}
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
    /* 后台允许填本地动图/图片地址，这里按图片渲染，避免塞进 iframe 变成碎图 */
    if (/\.(webp|gif|png|jpe?g)(\?|$)/i.test(u) || /^(static|\.{0,2}\/|\/)/.test(u) && !/^https?:/i.test(u)) {
      return '<img src="' + u.replace(/"/g, '&quot;') + '" alt="示范图" ' +
        'style="width:100%;border-radius:10px;display:block;background:rgba(255,255,255,.04)">';
    }
    return '<iframe src="' + u.replace(/"/g, '&quot;') + '" frameborder="0" allowfullscreen="true"></iframe>';
  }
  /* 动图来源标注：Gymvisual 仅为版权出处标注，不作授权断言 */
  function gifCreditHtml(x) {
    var attr = (x && x.attribution) ? String(x.attribution) : '';
    if (!attr) return '';
    var txt = attr;
    var m = attr.match(/https?:\/\/\S+/);
    var url = '';
    var label = '';
    if (m) {
      url = m[0].replace(/[）)]+$/, '');
      label = url.replace(/^https?:\/\//, '').replace(/\/$/, '');
      txt = attr.replace(url, '').replace(/[—–-]\s*$/, '').trim();
    }
    return '<div class="exd-credit">动图来源：' + txt +
      (url ? ' <a href="' + url + '" target="_blank" rel="noopener">' + label + ' ↗</a>' : '') + '</div>';
  }
  /* ---------------- 与 3D 精选动作的双向关联 ---------------- */
  /* 反向查询：当前全量库动作在精选动作里是「退阶」还是「进阶」，
     复用 library.js 的 rolesOfEx，保证正反两侧同一套数据逻辑。 */
  function rolesBlock(x) {
    var L = window.__LIB;
    if (!L || !L.rolesOfEx) return '';
    var roles = [];
    try { roles = L.rolesOfEx(x.id) || []; } catch (e) { roles = []; }
    if (!roles.length) return '';
    var html = '<h3>与 3D 精选动作的关系</h3><div class="exd-roles">';
    roles.forEach(function (r) {
      html += '<button type="button" class="role-chip" data-pro="' + r.pro.id + '">' +
        '<em>' + r.role + '</em>' + r.pro.name + ' ↗</button>';
    });
    html += '</div>';
    return html;
  }

  /* 按器械筛选：从器械标签点击进入，供 library.js 同器械区调用 */
  function filterEquip(zh) {
    setMode('all');
    state.part = '全部';
    state.equip = zh || '全部';
    state.page = 1;
    state.shown = PAGE;
    var sel = el('#ex-equip');
    if (sel) sel.value = state.equip;
    renderChips();
    renderList();
  }

  function openById(id) {
    if (!DB) return false;
    var x = DB.filter(function (v) { return v.id === id; })[0];
    if (!x) return false;
    openDetail(x);
    return true;
  }

  window.__EXLIB = {
    db: function () { return DB; },
    open: openById,
    equipOf: equipOf,
    equipZh: equipZh,
    filterEquip: filterEquip,
    setMode: setMode
  };

  function openDetail(x) {
    var box = el('#exdetail');
    if (!box) return;
    var v = EXVID[x.id];
    box.innerHTML =
      '<div class="exd-card">' +
      '<button class="exd-close" title="关闭">×</button>' +
      '<div class="exd-media"><img src="' + BASE + x.gif + '" alt="' + (x.zh || x.name) + '">' +
        gifCreditHtml(x) + '</div>' +
      '<div class="exd-info">' +
      '<h2>' + (x.zh || x.name) + '</h2>' +
      '<p class="exd-en">' + x.name + '</p>' +
      '<div class="exd-tags">' +
      '<span class="tag">' + (PART_ZH[x.part] || x.part) + '</span>' +
      '<button type="button" class="tag tag-equip" data-equip="' + equipOf(x) + '">' + equipZh(x.equip) + ' ↗</button>' +
      '<span class="tag">' + (TARGET_ZH[x.target] || x.target || '') + '</span>' +
      '</div>' +
      '<h3>目标肌群</h3>' +
      '<div class="exd-mus"><b>' + (TARGET_ZH[x.target] || x.target || '—') + '</b>' +
      ((x.secondary || []).map(function (m) { return '<i>' + (TARGET_ZH[m] || m) + '</i>'; }).join('') || '') +
      '</div>' +
      rolesBlock(x) +
      (v ? '<h3>视频示范</h3><div class="exd-video">' + vidEmbed(v.url) + '</div>' : '') +
      '<h3>动作说明</h3>' +
      '<p class="exd-desc">' + (x.desc || '—').split(/(?<=[。.])\s*/).filter(Boolean).map(function (s) { return '· ' + s; }).join('<br>') + '</p>' +
      '</div></div>';
    box.classList.add('on');
    var c = box.querySelector('.exd-close');
    if (c) c.addEventListener('click', hideDetail);
    box.addEventListener('click', function (ev) { if (ev.target === box) hideDetail(); });
    /* 器械标签 → 全量库按该器械筛选（器械双向关联的正向入口） */
    box.querySelectorAll('.tag-equip').forEach(function (b) {
      b.addEventListener('click', function () {
        filterEquip(b.getAttribute('data-equip'));
        hideDetail();
      });
    });
    /* 反向入口：回到对应的 3D 精选动作详情 */
    box.querySelectorAll('.role-chip').forEach(function (b) {
      b.addEventListener('click', function () {
        var pid = b.getAttribute('data-pro');
        hideDetail();
        /* 先切回 3D 精选模式，保证标签页高亮、布局与详情三者一致 */
        setMode('pro');
        if (window.__LIB && window.__LIB.select) window.__LIB.select(pid);
      });
    });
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
      sel.addEventListener('change', function () { state.equip = sel.value; state.page = 1; renderList(); });
      search.appendChild(sel);
    }

    /* 搜索框：全量库模式时接管（本监听在 library.js 之后注册，后写覆盖） */
    var inp = el('#q');
    if (inp) {
      inp.addEventListener('input', function () {
        if (mode !== 'all') return;
        state.q = inp.value.trim();
        state.page = 1;
        renderList();
      });
    }

    fetch(BASE + 'exercises-slim.json')
      .then(function (r) { return r.json(); })
      .then(function (j) {
        DB = j;
        if (mode === 'all') { renderChips(); renderList(); }
        /* 通知动作手册回填退阶 / 进阶 / 同器械联动 */
        try { document.dispatchEvent(new CustomEvent('ft:exdb')); } catch (e) { }
      })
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
