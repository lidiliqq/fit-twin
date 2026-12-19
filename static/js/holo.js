/* FIT-TWIN · 3D 训练室人体肌群高亮小窗
   ─────────────────────────────────────────────────────────────
   用途：在 3D 训练室右侧面板里显示一个人体模型，点击器械或动作时
        按「肌群库 region 坐标」高亮对应肌群，让器械—动作—肌群
        三角关系可点击、可核对。
   数据：肌群区域来自 window.FT_MUSCLE_CONFIG（肌肉图谱唯一数据源），
        模型复用 static/models/human-muscles-rigged.glb，
        高亮位置按 region = [x, y, z, 半径] 渲染（x 自动左右镜像）。
   该小窗不做动态姿态，只做肌群高亮。
   ───────────────────────────────────────────────────────────── */
(function () {
  'use strict';
  if (window.FT_HOLO) return;

  var state = { ready: false, loading: false, cur: null, spin: true, drag: false, raf: 0 };

  function cfgMuscles() {
    var c = window.FT_MUSCLE_CONFIG;
    return (c && c.muscles) || [];
  }

  function regionOf(id) {
    var list = cfgMuscles();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function init() {
    if (state.ready || state.loading) return;
    var cv = document.getElementById('mh-cv');
    if (!cv || !window.THREE) return;
    state.loading = true;

    var w = cv.clientWidth || 236, h = cv.clientHeight || 300;
    var renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: false, alpha: true });
    /* 小窗只有 236×300，2× 像素比在软件渲染/集成显卡下白白翻 4 倍像素负担；
       1.25× 肉眼几乎无差，但加载与旋转明显更顺。 */
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    renderer.setSize(w, h, false);

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(32, w / h, 0.1, 40);
    camera.position.set(0, 1.15, 3.05);

    scene.add(new THREE.AmbientLight(0x3d6b66, 1.9));
    var d1 = new THREE.DirectionalLight(0x9ff8e6, 1.5); d1.position.set(-2.2, 3.2, 2.6); scene.add(d1);
    var d2 = new THREE.DirectionalLight(0x2bf0b4, 0.9); d2.position.set(2.4, 1.8, -2.4); scene.add(d2);

    var root = new THREE.Group();
    scene.add(root);

    /* 发光球用「正常混合 + 低透明」而非 Additive：
       主动肌集中时（如肩推的三角肌三束）多球叠加，Additive 会累积成一团白光，
       看不到肌群边界。NormalBlending + 低 opacity 让相邻球各自可辨、不爆白。 */
    var glowMat = new THREE.MeshBasicMaterial({
      color: 0x2bf0b4, transparent: true, opacity: 0.16,
      blending: THREE.NormalBlending, depthWrite: false
    });
    var glowMainMat = new THREE.MeshBasicMaterial({
      color: 0x6bffd0, transparent: true, opacity: 0.30,
      blending: THREE.NormalBlending, depthWrite: false
    });
    var glowGroup = new THREE.Group();
    root.add(glowGroup);

    /* 发光球分段 20×16→12×10：小窗里球很小，分段减半肉眼无差，但顶点数少 60% */
    var sphereGeo = new THREE.SphereGeometry(1, 12, 10);

    /* r128 里 Box3.setFromObject 对蒙皮网格给的是「未蒙皮的原始几何盒」（一个 2.35 的方盒），
       与本身体型完全不符；骨骼蒙皮后的真实位置要按顶点逐个 boneTransform 采样。
       注意：r128 的 boneTransform() 内部已使用骨骼世界矩阵，输出即世界坐标，不能再次乘 matrixWorld。 */
    function bodyBox(mesh) {
      if (!mesh || !mesh.geometry || !mesh.geometry.attributes.position) return null;
      mesh.updateMatrixWorld(true);
      if (mesh.skeleton && mesh.skeleton.update) { try { mesh.skeleton.update(); } catch (e) {} }
      var p = mesh.geometry.attributes.position;
      var bb = new THREE.Box3();
      var v = new THREE.Vector3();
      /* 采样点 400→200：测身高/中心够用，boneTransform 开销减半 */
      var step = Math.max(1, Math.floor(p.count / 200));
      for (var i = 0; i < p.count; i += step) {
        v.fromBufferAttribute(p, i);
        if (mesh.boneTransform) { try { mesh.boneTransform(i, v); } catch (e) { continue; } }
        if (isFinite(v.x) && isFinite(v.y) && isFinite(v.z)) bb.expandByPoint(v);
      }
      return bb.isEmpty() ? null : bb;
    }

    var loader = new THREE.GLTFLoader();
    var GLB_URL = 'static/models/human-muscles-rigged.glb';
    function onModel(g) {
      var model = g.scene;
      /* 炭黑人体：底色压暗但保留可见轮廓（纯 0x1b262b 在炭黑面板上等于隐形），
         高亮仍交给区域球，只把轮廓与微弱骨骼面光提亮到「看得见人」的程度 */
      model.traverse(function (o) {
        if (!o.isMesh) return;
        var mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach(function (mt) {
          if (!mt) return;
          if (mt.color) mt.color.setHex(0x2e4a52);
          if (mt.emissive) { mt.emissive.setHex(0x123a40); mt.emissiveIntensity = 0.85; }
          if ('roughness' in mt) mt.roughness = 0.62;
          if ('metalness' in mt) mt.metalness = 0.14;
          mt.side = THREE.FrontSide;
          mt.needsUpdate = true;
        });
      });
      root.add(model);
      var skinned = null;
      model.traverse(function (o) { if (o.isMesh && o.isSkinnedMesh && !skinned) skinned = o; });
      if (!skinned) model.traverse(function (o) { if (o.isMesh && !skinned) skinned = o; });
      var body = skinned || model;
      /* 先把整具身体按实测世界身高归一到 1.7 单位（与肌群库 region 的身高口径一致），
         再把脚底对齐 y=0、身体中线对齐 x=0/z=0，这样 region 坐标可直接当世界坐标用。 */
      /* 蒙皮网格的骨骼矩阵要到渲染时才更新，加载瞬间量到的高度并不可信，
         因此交给渲染循环里 fitBody() 逐帧校正（最多 5 次），收敛后再亮出小窗。 */
      state.pending = { model: model, body: body, tries: 0 };
    }
    function onModelErr() {
      state.loading = false;
      var ld = document.getElementById('mh-loader');
      if (ld) ld.style.display = 'none';
      var tip = document.getElementById('mh-tip');
      if (tip) tip.textContent = '人体模型未加载，肌群高亮暂不可用';
    }
    /* 优先复用 shell 空闲预热的 ArrayBuffer（省一次下载），否则常规 load */
    if (window.__FT_GLB_BUF) {
      try { loader.parse(window.__FT_GLB_BUF, '', onModel, onModelErr); }
      catch (e) { loader.load(GLB_URL, onModel, undefined, onModelErr); }
    } else {
      loader.load(GLB_URL, onModel, undefined, onModelErr);
    }

    /* 鼠标拖拽水平旋转 */
    var lastX = 0;
    cv.addEventListener('pointerdown', function (e) { state.drag = true; lastX = e.clientX; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointerup', function (e) { state.drag = false; try { cv.releasePointerCapture(e.pointerId); } catch (_) {} });
    cv.addEventListener('pointermove', function (e) {
      if (!state.drag) return;
      var dx = e.clientX - lastX; lastX = e.clientX;
      root.rotation.y += dx * 0.01;
    });

    /* 把蒙皮身体量成世界尺度（boneTransform 输出网格局部坐标，需乘世界缩放） */
    function measureBody(body) {
      var bb = bodyBox(body);
      if (!bb) return null;
      var ws = new THREE.Vector3();
      body.getWorldScale(ws);
      var u = ws.y || 1;
      return {
        h: Math.max(bb.max.y - bb.min.y, 1e-9) * u,
        minY: bb.min.y * u,
        cx: ((bb.min.x + bb.max.x) / 2) * u,
        cz: ((bb.min.z + bb.max.z) / 2) * u
      };
    }

    /* 逐帧校正：身高归一到 1.7 → region 坐标可直接当世界坐标用，取景也固定不变 */
    function fitBody() {
      var pd = state.pending;
      if (!pd) return;
      var m = measureBody(pd.body);
      if (!m) return;
      var need = 1.7 / m.h;
      /* 阈值 0.02→0.06、最多 5→3 次：一次缩放即可收敛，少等 2 帧渲染。
         小窗尺度误差 6% 视觉上无感，但能显著缩短「高亮加载中…」的等待。 */
      if (Math.abs(need - 1) > 0.06 && pd.tries < 3) {
        pd.model.scale.multiplyScalar(need);
        pd.tries++;
        root.updateMatrixWorld(true);
        return;
      }
      state.k = 1;
      state.off = { x: m.cx, y: m.minY, z: m.cz };
      camera.fov = 32;
      camera.near = 0.05;
      camera.position.set(0, 1.02, 3.30);
      camera.lookAt(0, 0.94, 0);
      camera.updateProjectionMatrix();
      state.centerY = 0.94;
      state.pending = null;
      state.ready = true;
      state.loading = false;
      var ld = document.getElementById('mh-loader');
      if (ld) ld.style.display = 'none';
      clearGlow();
      applyPending();
    }

    function resize() {
      var cw = cv.clientWidth || w, ch = cv.clientHeight || h;
      if (!cw || !ch) return;
      renderer.setSize(cw, ch, false);
      camera.aspect = cw / ch; camera.updateProjectionMatrix();
    }
    window.addEventListener('resize', resize);

    state.api = { root: root, glow: glowGroup, geo: sphereGeo, matSub: glowMat, matMain: glowMainMat, renderer: renderer };
    state.scene = scene; state.camera = camera; state.frames = 0;   /* 调试与自检用 */

    /* 小窗节流到 ~30fps：自动旋转 30fps 肉眼已足够顺滑，
       但渲染调用减半，能与主场景 3D 争用 GPU 时明显减负。
       文档隐藏时完全停帧，切回来自动恢复。 */
    var lastDraw = 0;
    (function loop(ts) {
      if (!state.api || state.api.renderer !== renderer) { state.raf = 0; return; }   /* 已销毁则停止 */
      state.raf = window.requestAnimationFrame(loop);
      if (document.hidden) return;
      if (ts - lastDraw < 32) return;   /* ~30fps */
      lastDraw = ts;
      if (state.spin && !state.drag) root.rotation.y += 0.009;  /* 频率减半→步长加倍，转速不变 */
      if (state.pending) fitBody();   /* 骨骼矩阵更新后再逐帧校正身高与脚底对齐 */
      renderer.render(scene, camera);
      state.frames++;
    })();
  }

  function clearGlow() {
    if (!state.api) return;
    var g = state.api.glow;
    while (g.children.length) {
      var c = g.children.pop();
      if (c.geometry && c.geometry !== state.api.geo) c.geometry.dispose();
    }
  }

  function highlight(ids, opts) {
    state.last = { ids: ids || [], opts: opts || {} };
    if (!state.ready) { init(); applyPending(); if (!state.ready) retryApply(12); return; }
    applyNow();
  }
  /* 模型/渲染器异步就绪后再补一次高亮（最多重试 12 次约 4.8s） */
  function retryApply(n) {
    if (state.ready) { applyNow(); return; }
    if (n <= 0) return;
    setTimeout(function () { if (state.ready) applyNow(); else retryApply(n - 1); }, 400);
  }

  function applyPending() { if (state.ready) applyNow(); }

  function applyNow() {
    var spec = state.last || { ids: [], opts: {} };
    clearGlow();
    var main = spec.opts.main || spec.ids || [];
    var sub = spec.opts.sub || [];
    var api = state.api;
    if (!api) return;
    var tip = document.getElementById('mh-tip');
    var names = [];
    function add(id, isMain) {
      var m = regionOf(id);
      if (!m || !m.region) return;
      /* 肌群库 region 为「区域球数组」[[x,y,z,半径], ...]，同时兼容单段 [x,y,z,半径] */
      var segs = (m.region.length && typeof m.region[0] === 'object') ? m.region : [m.region];
      var drew = 0;
      segs.forEach(function (r) {
        if (!r || r.length < 4) return;
        var x = Number(r[0]), y = Number(r[1]), z = Number(r[2]), rad = Number(r[3]);
        if (!isFinite(x) || !isFinite(y) || !isFinite(z) || !isFinite(rad) || rad <= 0) return;
        drew++;
        var k = state.k || 1;
        var off = state.off || { x: 0, y: 0, z: 0 };
        [1, -1].forEach(function (sx) {
          var mesh = new THREE.Mesh(api.geo, isMain ? api.matMain : api.matSub);
          /* 半径收敛：主肌 0.82、次级 0.6，避免相邻肌群（三角肌三束/胸肩交界）大面积重叠 */
          mesh.scale.setScalar(rad * k * (isMain ? 0.82 : 0.60));
          mesh.position.set(off.x + sx * x * k, off.y + y * k, off.z + z * k);
          mesh.renderOrder = 3;
          api.glow.add(mesh);
        });
      });
      if (drew) names.push(m.name);
    }
    main.forEach(function (id) { add(id, true); });
    sub.forEach(function (id) { add(id, false); });
    var label = document.getElementById('mh-name');
    if (!api.glow.children.length && spec.opts.emptyText) {
      if (tip) tip.textContent = spec.opts.emptyText;
      if (label) label.textContent = spec.opts.label || '无目标肌群';
      return;
    }
    if (tip) tip.textContent = names.length ? ('高亮肌群：' + names.join('、')) : '点击器械或动作查看目标肌群';
    if (label) label.textContent = spec.opts.label || (names.length ? names.slice(0, 4).join(' · ') : '未选中');
  }

  function clear() {
    state.last = { ids: [], opts: {} };
    clearGlow();
    var tip = document.getElementById('mh-tip'); if (tip) tip.textContent = '点击器械或动作查看目标肌群';
    var label = document.getElementById('mh-name'); if (label) label.textContent = '未选中';
  }

  /* 页面切换时释放 WebGL 上下文与模型资源，避免多次进出 3D 训练室累积显存 */
  function dispose() {
    if (state.raf) { cancelAnimationFrame(state.raf); state.raf = 0; }
    if (!state.api) { clearGlow(); state.ready = false; return; }
    clearGlow();
    try {
      state.api.renderer.dispose();
      if (state.api.geo) state.api.geo.dispose();
      if (state.api.matSub) state.api.matSub.dispose();
      if (state.api.matMain) state.api.matMain.dispose();
      if (state.api.root) {
        state.api.root.traverse(function (o) {
          if (o.isMesh && o.geometry) o.geometry.dispose();
        });
      }
      if (state.api.renderer.forceContextLoss) state.api.renderer.forceContextLoss();
    } catch (e) {}
    state.api = null;
    state.ready = false;
    state.loading = false;
  }

  window.FT_HOLO = {
    init: init,
    highlight: highlight,
    clear: clear,
    dispose: dispose,
    isReady: function () { return state.ready; },
    debug: function () { return state; }
  };
})();
