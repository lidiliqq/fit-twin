/* 站点品牌（后台「站点设置 / 公告」）前台渲染 —— 2026-12-11 P0c
 *
 * 修复缺陷：后台 setings 已保存 siteName「fit-twin-3d 训练中心」、slogan「数据驱动训练」，
 * 但前台页眉/侧栏/浏览器标题仍硬编码「我的训练台 / MY TRAINING DESK」，标了「已配置」却看不到。
 *
 * 数据源：GET /api/site  ->  { ok, notice:{exists,data}, settings:{exists,data:{siteName,slogan,contact,demoHidden}} }
 * 渲染范围：
 *   1) 侧栏 logo          #sh-side .logo .txt b / span
 *   2) 页内页眉           .brand b（右侧追加 .site-slogan 标语）
 *   3) 沉浸层品牌         .cb-brand b / span
 *   4) 浏览器标题         document.title（替换默认名，页面名部分保留）+ 初始 <title>
 *   5) 首页公告           #site-notice（sn-title / sn-body）
 * 回落规则：接口无数据（settings.exists 为假）或字段为空时，一律保留页面原有默认文案，不清空、不改写。
 * 动态视图：shell.js 每次 go() 都会重新 mount 模板，用 MutationObserver + hashchange 重新套用。
 */
(function () {
  var DEF_NAME = '我的训练台';
  var DEF_SUB_SIDE = 'MY TRAINING DESK';
  var DEF_SUB_CINE = 'MY TRAINING SPACE';

  var cache = null, timer = 0;

  function siteCfg() {
    var s = cache && cache.settings;
    return (s && s.exists && s.data) ? s.data : null;
  }
  function brandName() {
    var st = siteCfg();
    var nm = st ? (st.siteName || st.name || '') : '';
    return String(nm == null ? '' : nm).trim();
  }
  function brandSlogan() {
    var st = siteCfg();
    var sg = st ? st.slogan : '';
    return String(sg == null ? '' : sg).trim();
  }
  /* 供 shell.js 写 document.title 时取用 */
  window.FT_BRAND = function () { return brandName() || DEF_NAME; };

  function setText(el, txt) {
    if (el && el.textContent !== txt) el.textContent = txt;
  }

  function applyBrand() {
    var nm = brandName() || DEF_NAME;
    var sg = brandSlogan();

    /* 1) 侧栏 logo：b = 站点名，span = 标语（无标语保留默认副标题） */
    var side = document.querySelector('#sh-side .logo .txt');
    if (side) {
      setText(side.querySelector('b'), nm);
      setText(side.querySelector('span'), sg || DEF_SUB_SIDE);
    }

    /* 2) 页内页眉 .brand：b = 站点名，标语作为 .site-slogan 追加 */
    var brands = document.querySelectorAll('.brand');
    for (var i = 0; i < brands.length; i++) {
      var br = brands[i];
      setText(br.querySelector('b'), nm);
      var em = br.querySelector('.site-slogan');
      if (sg) {
        if (!em) {
          em = document.createElement('em');
          em.className = 'site-slogan';
          br.appendChild(em);
        }
        setText(em, sg);
        em.style.display = '';
      } else if (em) {
        em.style.display = 'none';      /* 无标语时不留空壳 */
      }
    }

    /* 3) 沉浸层品牌 */
    var cb = document.querySelector('.cb-brand');
    if (cb) {
      setText(cb.querySelector('b'), nm);
      setText(cb.querySelector('span'), sg || DEF_SUB_CINE);
    }

    /* 4) 浏览器标题：把默认名换成站点名，'· 页面名' 部分由 shell.js 维护；无配置时保持默认文案 */
    var t = String(document.title || '');
    if (nm !== DEF_NAME) {
      if (t.indexOf(DEF_NAME) === 0) document.title = nm + t.slice(DEF_NAME.length);
      else if (t.indexOf(DEF_NAME) > 0) document.title = t.replace(DEF_NAME, nm);
    }
  }

  function applyNotice() {
    var box = document.getElementById('site-notice');
    if (!box) return;                      /* 当前视图没有公告模块，不影响品牌渲染 */
    var n = (cache && cache.notice && cache.notice.exists) ? cache.notice.data : null;
    var has = !!(n && (n.title || n.body) && n.on !== false);
    var tEl = document.getElementById('sn-title'), bEl = document.getElementById('sn-body');
    if (has) {
      if (tEl) tEl.textContent = n.title || '站点公告';
      if (bEl) bEl.textContent = n.body || '';
      box.hidden = false;
    } else {
      box.hidden = true;
    }
  }

  function apply() {
    if (!cache) return;
    applyBrand();
    applyNotice();
  }

  function load() {
    fetch('/api/site', { credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (j && j.ok) { cache = j; apply(); } })
      .catch(function () {});
  }

  load();
  window.addEventListener('hashchange', function () { setTimeout(apply, 60); });

  var mo = new MutationObserver(function () {
    clearTimeout(timer);
    timer = setTimeout(apply, 100);
  });
  if (document.body) mo.observe(document.body, { childList: true, subtree: true });

  /* 后台保存后如需前台立即套用（同页调试用） */
  window.FT_SITE = { reload: load, apply: apply };
})();
