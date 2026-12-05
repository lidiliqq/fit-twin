/* FIT-TWIN · 单页系统外壳：视图挂载 + 样式隔离 + 脚本按需执行 */
(function () {
  'use strict';
  /* 个人版：只保留「自己练」真正用得上的模块 */
  var VIEWS = {
    dashboard:{ t: '总览',       s: '今日训练 · 身体恢复 · 快捷入口',        css: ['v2.css', 'personal.css', 'dashboard.css'], js: ['personal.js', 'dashboard.js'] },
    home:     { t: '今日训练',   s: '今天练什么 · 逐组打勾 · 结束保存',      css: ['v2.css', 'personal.css'], js: ['personal.js', 'home.js'] },
    library:  { t: '动作手册',   s: '3D 标准示范 + 1324 个动作全量库',        css: ['library.css', 'exercises.css'], js: ['personal.js', 'library.js', 'exercises.js'] },
    muscle:   { t: '肌肉图谱',   s: '点击肌群 · 查看状态与训练计划',          css: ['musclemap.css'],          js: ['musclemap.js'] },
    log:      { t: '训练记录',   s: '按天回看 · 补录与修改',                 css: ['v2.css', 'personal.css'], js: ['personal.js', 'log.js'] },
    progress: { t: '力量进度',   s: 'e1RM 曲线 · PR · 部位分布',             css: ['v2.css', 'personal.css'], js: ['personal.js', 'progress.js'] },
    body:     { t: '身体数据',   s: '体重体脂 · 围度 · 恢复状态',             css: ['v2.css'],                 js: ['personal.js', 'body.js'] },
    ai:       { t: 'AI 教练',    s: '基于我的真实训练数据给建议',             css: ['v2.css'],                 js: ['personal.js', 'ai-llm.js', 'ai.js'] },
    stage:    { t: '3D 训练室',  s: '我的训练空间 · 3D 实时视图',              css: ['style.css'],              js: ['app.js'] }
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
  var bTitle = document.getElementById('sh-btitle'), bSub = document.getElementById('sh-bsub');
  var fPage = document.getElementById('sh-fpage');
  var links = [].slice.call(document.querySelectorAll('#sh-menu a'));
  var cur = null;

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
    s.src = 'static/js/' + list[i];
    s.async = false;
    s.onload = s.onerror = function () { runScripts(list, i + 1, done); };
    document.body.appendChild(s);
  }

  function mount(name) {
    var v = VIEWS[name];
    teardown();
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
    });
  }

  function go(name, push) {
    if (!VIEWS[name]) name = 'dashboard';
    if (name === cur) return;
    cur = name;
    var v = VIEWS[name];
    links.forEach(function (a) { a.classList.toggle('on', a.dataset.page === name); });
    bTitle.textContent = v.t; bSub.textContent = v.s; fPage.textContent = v.t;
    document.title = '我的训练台 · ' + v.t;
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
})();
