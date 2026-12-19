/* FIT-TWIN · 单页系统外壳：视图挂载 + 样式隔离 + 脚本按需执行 */
(function () {
  'use strict';
  /* 个人版：只保留「自己练」真正用得上的模块 */
  var VIEWS = {
    dashboard:{ t: '总览',       s: '今日训练 · 身体恢复 · 快捷入口',        css: ['v2.css', 'personal.css', 'dashboard.css'], js: ['personal.js', 'dashboard.js'] },
    home:     { t: '今日训练',   s: '今天练什么 · 逐组打勾 · 结束保存',      css: ['v2.css', 'personal.css'], js: ['safety.js', 'personal.js', 'ai-llm.js', 'ai-plan.js', 'home.js'] },
    library:  { t: '动作手册',   s: '3D 标准示范 + 1324 个动作全量库',        css: ['library.css', 'exercises.css'], js: ['safety.js', 'personal.js', 'gifplayer.js', 'library.js', 'exercises.js'] },
    muscle:   { t: '肌肉图谱',   s: '点击肌群 · 查看状态与训练计划',          css: ['musclemap.css'],          js: ['musclemap.js'] },
    log:      { t: '训练记录',   s: '按天回看 · 补录与修改',                 css: ['v2.css', 'personal.css'], js: ['personal.js', 'log.js'] },
    progress: { t: '力量进度',   s: 'e1RM 曲线 · PR · 部位分布',             css: ['v2.css', 'personal.css'], js: ['personal.js', 'progress.js'] },
    body:     { t: '身体数据',   s: '体重体脂 · 围度 · 恢复状态',             css: ['v2.css'],                 js: ['safety.js', 'personal.js', 'body.js'] },
    ai:       { t: 'AI 教练',    s: '基于我的真实训练数据给建议',             css: ['v2.css'],                 js: ['safety.js', 'personal.js', 'ai-llm.js', 'coach-next.js', 'ai.js'] },
    stage:    { t: '3D 训练室',  s: '我的训练空间 · 3D 实时视图',              css: ['style.css'],              js: ['safety.js', 'personal.js', 'muscle-link.js', 'holo.js', 'app.js'] }
  };
  var KEY = 'fittwin_shell_route', FOLD = 'fittwin_shell_fold';

  /* ---- 动画与定时器追踪：切换模块时统一回收，避免旧页循环残留 ---- */
  var rafSet = new Set(), timSet = new Set();
  var rawRaf = window.requestAnimationFrame.bind(window);
  var rawCancel = window.cancelAnimationFrame.bind(window);
  var rawSI = window.setInterval.bind(window);
  var rawCI = window.clearInterval.bind(window);
  var rawST = window.setTimeout.bind(window);
  var rawCT = window.clearTimeout.bind(window);
  var toSet = new Set();
  window.requestAnimationFrame = function (cb) { var id = rawRaf(cb); rafSet.add(id); return id; };
  window.cancelAnimationFrame = function (id) { rafSet.delete(id); return rawCancel(id); };
  window.setInterval = function () { var id = rawSI.apply(null, arguments); timSet.add(id); return id; };
  window.clearInterval = function (id) { timSet.delete(id); return rawCI(id); };
  window.setTimeout = function () { var id = rawST.apply(null, arguments); toSet.add(id); return id; };
  window.clearTimeout = function (id) { toSet.delete(id); return rawCT(id); };
  function teardown() {
    /* 3D 页面自建回收钩子：composer / renderTarget / 程序化纹理 */
    if (typeof window.__FT_DISPOSE === 'function') {
      try { window.__FT_DISPOSE(); } catch (e) {}
    }
    window.__FT_DISPOSE = null;
    rafSet.forEach(function (id) { rawCancel(id); }); rafSet.clear();
    timSet.forEach(function (id) { rawCI(id); }); timSet.clear();
    toSet.forEach(function (id) { rawCT(id); }); toSet.clear();
  }

  var view = document.getElementById('sh-view');
  var shell = document.getElementById('sh-shell');
  /* 静态资源版本戳：JS/CSS 改动后改这里，避免浏览器读到旧缓存 */
  var BUILD = '20261218a';
  var bTitle = document.getElementById('sh-btitle'), bSub = document.getElementById('sh-bsub');
  var fPage = document.getElementById('sh-fpage');
  var links = [].slice.call(document.querySelectorAll('#sh-menu a'));
  var cur = null;
  var grpData = document.getElementById('grp-data');
  var grpToggle = document.getElementById('grp-data-toggle');

  function applyCss(list) {
    Object.keys(VIEWS).forEach(function () {});
    ['style.css', 'analysis.css', 'coach.css', 'mobile.css', 'library.css', 'plan.css', 'v2.css', 'personal.css', 'musclemap.css', 'exercises.css', 'dashboard.css']
      .forEach(function (f) {
        var l = document.getElementById('css-' + f);
        if (l) l.media = list.indexOf(f) >= 0 ? 'all' : 'not all';
      });
  }

  function fixSize() {
    window.dispatchEvent(new Event('resize'));
    if (window.echarts) {
      [].forEach.call(view.querySelectorAll('div'), function (el) {
        var ins = window.echarts.getInstanceByDom(el);
        if (ins) ins.resize();
      });
    }
  }

  function runScripts(list, i, done) {
    if (i >= list.length) { done(); return; }
    var s = document.createElement('script');
    s.src = 'static/js/' + list[i] + '?v=' + BUILD;
    s.async = false;
    s.onload = s.onerror = function () { runScripts(list, i + 1, done); };
    document.body.appendChild(s);
  }

  function mount(name) {
    var v = VIEWS[name];
    teardown();
    try { view.dataset.page = name; } catch (e) {}
    applyCss(v.css);
    var t = document.getElementById('tpl-' + name);
    var ld = document.getElementById('sh-loading');
    if (ld) ld.classList.add('on');
    window.__FT_VIEW = view;
    view.innerHTML = t ? t.innerHTML : '';
    void view.offsetHeight;
    view.classList.remove('in');
    runScripts(v.js, 0, function () {
      view.classList.add('in');
      if (ld) ld.classList.remove('on');
      fixSize();
      setTimeout(fixSize, 120);
      setTimeout(fixSize, 400);
      /* 跨模块联动：肌肉图谱/3D器械点动作后，动作手册进入时自动定位该动作 */
      if (name === 'library') {
        try {
          var fg = JSON.parse(sessionStorage.getItem('fittwin_lib_focus') || 'null');
          if (fg && fg.id) {
            sessionStorage.removeItem('fittwin_lib_focus');
            setTimeout(function () {
              var done = false;
              if (window.__EXLIB && window.__EXLIB.open) { try { window.__EXLIB.open(fg.id); done = true; } catch (e) {} }
              if (!done && window.__EXLIB && window.__EXLIB.select) { try { window.__EXLIB.select(fg.id); } catch (e) {} }
            }, 260);
          }
        } catch (e) {}
      }
    });
  }

  function go(name, push) {
    if (!VIEWS[name]) name = 'dashboard';
    if (name === cur) return;
    cur = name;
    var v = VIEWS[name];
    links.forEach(function (a) { a.classList.toggle('on', a.dataset.page === name); });
    bTitle.textContent = v.t; bSub.textContent = v.s; fPage.textContent = v.t;
    /* 站点名取「站点设置」配置（site.js 暴露 window.FT_BRAND），无配置时回落默认「我的训练台」 */
    document.title = (window.FT_BRAND ? window.FT_BRAND() : '我的训练台') + ' · ' + v.t;
    /* 进入「我的数据」分组页面时自动展开该组 */
    if (grpData && ['log', 'progress', 'body'].indexOf(name) >= 0) grpData.classList.add('open');
    mount(name);
    try { localStorage.setItem(KEY, name); } catch (e) {}
    if (push && location.hash !== '#' + name) location.hash = name;
  }

  function fromHash() {
    var h = (location.hash || '').replace('#', '');
    go(VIEWS[h] ? h : 'dashboard', false);
  }

  window.addEventListener('hashchange', fromHash);

  document.getElementById('sh-btn-reload').onclick = function () { if (cur) mount(cur); };
  document.getElementById('sh-btn-full').onclick = function () {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen();
  };
  document.getElementById('sh-btn-fold').onclick = function () {
    shell.classList.toggle('fold');
    try { localStorage.setItem(FOLD, shell.classList.contains('fold') ? '1' : '0'); } catch (e) {}
    fixSize();
  };
  try { if (localStorage.getItem(FOLD) === '1') shell.classList.add('fold'); } catch (e) {}

  /* 我的数据分组折叠：默认收起，点击展开/收起（记忆状态） */
  var DATA_FOLD_KEY = 'fittwin_shell_data_fold';
  function dataFold(open) {
    if (grpData) grpData.classList.toggle('open', !!open);
    if (grpToggle) {
      var caret = grpToggle.querySelector('.caret');
      if (caret) caret.textContent = open ? '▾' : '▸';
    }
    try { localStorage.setItem(DATA_FOLD_KEY, open ? '1' : '0'); } catch (e) {}
  }
  if (grpToggle) {
    grpToggle.onclick = function () {
      dataFold(!grpData.classList.contains('open'));
    };
    try {
      var df = localStorage.getItem(DATA_FOLD_KEY);
      /* 默认收起；若当前正在访问某个数据页，则自动展开 */
      var isDataPage = cur && ['log', 'progress', 'body'].indexOf(cur) >= 0;
      dataFold(df === '1' || isDataPage);
    } catch (e) { dataFold(false); }
  }

  /* 登录功能已移除：不再显示「退出登录」按钮 */

  var order = Object.keys(VIEWS);
  document.addEventListener('keydown', function (e) {
    if (!e.altKey) return;
    var i = order.indexOf(cur);
    if (e.key === 'ArrowDown') { e.preventDefault(); go(order[(i + 1) % order.length], true); }
    if (e.key === 'ArrowUp') { e.preventDefault(); go(order[(i - 1 + order.length) % order.length], true); }
  });

  /* 初始化：有 hash 走 hash，否则强制进首页（不记忆上次停留页） */
  if (location.hash && VIEWS[location.hash.replace('#', '')]) fromHash();
  else {
    go('dashboard', false);
  }

  /* 空闲时预热人体 GLB：3D 训练室/动作库/肌肉图谱共用同一个 13MB 模型，
     首次进入时常因下载+解析卡十几秒。这里在浏览器空闲、且网络不忙时提前拉到
     HTTP 缓存，用户真正进入 3D 视图时直接命中缓存，明显缩短等待。
     用 low 优先级 fetch，不阻塞首屏关键资源。 */
  try {
    var warm = function () {
      if (window.fetch) {
        fetch('static/models/human-muscles-rigged.glb', { credentials: 'same-origin' })
          .then(function (r) { return r.ok ? r.arrayBuffer() : null; })
          .then(function (buf) { if (buf) window.__FT_GLB_BUF = buf; })
          .catch(function () {});
      }
    };
    if (window.requestIdleCallback) requestIdleCallback(warm, { timeout: 4000 });
    else setTimeout(warm, 1500);
  } catch (e) {}
})();
