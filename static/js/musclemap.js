/* FIT-TWIN · 肌肉图谱：可点击交互的 3D 解剖模型
   交互：左键拖动旋转 / 滚轮缩放 / 悬停高亮+名称提示 / 点击弹出状态与训练计划面板
   数据：全部来自 static/config/muscles.js（window.FT_MUSCLE_CONFIG） */
(function () {
  'use strict';
  var CFG = window.FT_MUSCLE_CONFIG || { muscles: [], camera: {} };

  /* 云端内容覆盖：管理面板保存的 muscles 配置（/api/content/get）优先于本地文件 */
  fetch('/api/content/get?name=muscles', { credentials: 'same-origin' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) {
      if (!j || !j.exists || !j.data || !Array.isArray(j.data.muscles)) return;
      Object.keys(CFG).forEach(function (k) { delete CFG[k]; });
      Object.assign(CFG, j.data);
      /* 若相机参数有变，实时应用 */
      var c = j.data.camera || {};
      if (c.target) TARGET.fromArray(c.target);
      if (c.radius) { radius = goalRadius = c.radius; }
      if (c.minR) minR = c.minR;
      if (c.maxR) maxR = c.maxR;
      updateCamera();
      if (window.__MM_REFRESH) window.__MM_REFRESH();
    })
    .catch(function () { /* 离线或未登录时静默回退本地配置 */ });

  var P = window.FT_P;
  var view = window.__FT_VIEW;
  var $ = function (id) { return document.getElementById(id); };

  /* ---------- 相机参数 ---------- */
  var CAM = CFG.camera || {};
  var TARGET = new THREE.Vector3().fromArray(CAM.target || [0, 0.92, 0]);
  var radius = CAM.radius || 3.1, minR = CAM.minR || 1.7, maxR = CAM.maxR || 5.5;
  var theta = -0.35, phi = 1.32;            /* 默认微侧前方视角 */
  var goalTheta = theta, goalPhi = phi, goalRadius = radius;
  var PHI_MIN = 0.25, PHI_MAX = 2.7;

  /* ---------- 场景 ---------- */
  var canvas = $('mm-cv');
  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  var scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x050A12, 6, 16);

  var camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);

  /* 全息冷青灯光 */
  scene.add(new THREE.HemisphereLight(0x9FD8E0, 0x0A141C, 0.75));
  var key = new THREE.DirectionalLight(0xBFE9EE, 0.7);
  key.position.set(2.6, 4.2, 3.2);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  scene.add(key);
  var fill = new THREE.DirectionalLight(0x6FD0D4, 0.35);
  fill.position.set(-3, 2.4, -2.6);
  scene.add(fill);
  var rim = new THREE.DirectionalLight(0x5BC4C9, 0.5);
  rim.position.set(0, 1.2, -3.5);
  scene.add(rim);

  /* 网格圆盘底座（全息投影台） */
  var pedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.8, 0.88, 0.02, 64),
    new THREE.MeshStandardMaterial({ color: 0x0B1A24, metalness: 0.5, roughness: 0.4, emissive: 0x00343E, emissiveIntensity: 0.5 })
  );
  pedestal.position.y = -0.02;
  pedestal.receiveShadow = true;
  scene.add(pedestal);
  var ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.9, 0.008, 10, 80),
    new THREE.MeshBasicMaterial({ color: 0x6FD0D4, transparent: true, opacity: 0.5 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.01;
  scene.add(ring);
  var ring2 = new THREE.Mesh(
    new THREE.TorusGeometry(1.05, 0.005, 10, 80),
    new THREE.MeshBasicMaterial({ color: 0x5BC4C9, transparent: true, opacity: 0.28 })
  );
  ring2.rotation.x = Math.PI / 2;
  ring2.position.y = 0.005;
  scene.add(ring2);

  /* 粒子光点 */
  var pGeo = new THREE.BufferGeometry();
  var pCount = 120, pPos = new Float32Array(pCount * 3);
  for (var pi = 0; pi < pCount; pi++) {
    var pa = Math.random() * Math.PI * 2, prr = 0.4 + Math.random() * 1.6;
    pPos[pi * 3] = Math.cos(pa) * prr;
    pPos[pi * 3 + 1] = Math.random() * 2.8 - 0.1;
    pPos[pi * 3 + 2] = Math.sin(pa) * prr;
  }
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  var particles = new THREE.Points(pGeo, new THREE.PointsMaterial({
    color: 0x8FE8DF, size: 0.016, transparent: true, opacity: 0.6, depthWrite: false
  }));
  scene.add(particles);

  /* ---------- 高亮着色器（与动作手册同一套区域球机制） ---------- */
  var hlU = {
    uHlHover: { value: [] }, uHlSel: { value: [] },
    uHlHoverCol: { value: new THREE.Color(0xFF8A4D) },
    uHlSelCol: { value: new THREE.Color(0xFFC96B) }
  };
  for (var i = 0; i < 8; i++) {
    hlU.uHlHover.value.push(new THREE.Vector4(0, 0, 0, 0));
    hlU.uHlSel.value.push(new THREE.Vector4(0, 0, 0, 0));
  }
  function fillRegions(u, m) {
    var arr = u.value;
    for (var j = 0; j < 8; j++) arr[j].set(0, 0, 0, 0);
    if (!m) return;
    var n = 0;
    (m.region || []).forEach(function (b) { if (n < 8) { arr[n].set(b[0], b[1], b[2], b[3]); n++; } });
  }

  var anatomy = null, anatomyMesh = null;
  var loader = new THREE.GLTFLoader();
  loader.load('static/models/human-muscles-rigged.glb', function (gltf) {
    var model = gltf.scene;
    var mat = null, normalMap = null;
    var meshList = [];
    model.traverse(function (o) {
      if (!o.isMesh) return;
      meshList.push(o);
    });
    meshList.forEach(function (o) {
      var src = o.material;
      normalMap = src && src.normalMap ? src.normalMap : null;
      if (!mat) {
        mat = new THREE.MeshStandardMaterial({
          color: 0x1F4450, roughness: 0.55, metalness: 0.15,
          emissive: 0x2E7D86, emissiveIntensity: 0.30,
          normalMap: normalMap, normalScale: new THREE.Vector2(1.0, 1.0), skinning: true,
          transparent: true, opacity: 0.92
        });
        mat.onBeforeCompile = function (shader) {
          shader.uniforms.uShorts = { value: new THREE.Color(0x0B121A) };
          shader.uniforms.uShoe = { value: new THREE.Color(0x080C11) };
          shader.uniforms.uHlHover = hlU.uHlHover;
          shader.uniforms.uHlSel = hlU.uHlSel;
          shader.uniforms.uHlHoverCol = hlU.uHlHoverCol;
          shader.uniforms.uHlSelCol = hlU.uHlSelCol;
          shader.vertexShader = 'varying vec3 vObjPos;\n' + shader.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\nvObjPos = position;'
          );
          shader.fragmentShader = [
            'varying vec3 vObjPos;',
            'uniform vec3 uShorts;',
            'uniform vec3 uShoe;',
            'uniform vec4 uHlHover[8];',
            'uniform vec4 uHlSel[8];',
            'uniform vec3 uHlHoverCol;',
            'uniform vec3 uHlSelCol;'
          ].join('\n') + '\n' + shader.fragmentShader.replace(
            'vec4 diffuseColor = vec4( diffuse, opacity );',
            [
              'vec4 diffuseColor = vec4( diffuse, opacity );',
              'float shortsMask = step(0.58, vObjPos.y) * step(vObjPos.y, 0.93) * step(abs(vObjPos.x), 0.29);',
              'diffuseColor.rgb = mix(diffuseColor.rgb, uShorts, shortsMask);',
              'float shoeMask = step(vObjPos.y, 0.115);',
              'diffuseColor.rgb = mix(diffuseColor.rgb, uShoe, shoeMask);',
              'float hlH = 0.0; float hlS = 0.0;',
              'for (int i = 0; i < 8; i++) {',
              '  vec4 b1 = uHlHover[i];',
              '  if (b1.w > 0.001) { float d1 = length(vec3(abs(vObjPos.x) - b1.x, vObjPos.y - b1.y, vObjPos.z - b1.z)); hlH = max(hlH, 1.0 - smoothstep(b1.w * 0.62, b1.w, d1)); }',
              '  vec4 b2 = uHlSel[i];',
              '  if (b2.w > 0.001) { float d2 = length(vec3(abs(vObjPos.x) - b2.x, vObjPos.y - b2.y, vObjPos.z - b2.z)); hlS = max(hlS, 1.0 - smoothstep(b2.w * 0.62, b2.w, d2)); }',
              '}',
              'diffuseColor.rgb = mix(diffuseColor.rgb, uHlHoverCol, hlH * 0.85);',
              'diffuseColor.rgb = mix(diffuseColor.rgb, uHlSelCol, hlS * 0.80);'
            ].join('\n')
          );
          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <emissivemap_fragment>',
            '#include <emissivemap_fragment>\ntotalEmissiveRadiance += (uHlHoverCol * hlH + uHlSelCol * hlS) * 0.42;'
          );
        };
      }
      o.material = mat;
      o.castShadow = true;
      o.frustumCulled = false;
      anatomyMesh = o;
      /* 叠加青蓝线框层 */
      var wire = new THREE.Mesh(o.geometry, new THREE.MeshBasicMaterial({
        color: 0x7FE8DF, wireframe: true, transparent: true, opacity: 0.16
      }));
      wire.scale.setScalar(1.001);
      o.add(wire);
    });
    model.position.set(0, 0, 0);
    scene.add(model);
    anatomy = model;
    updateCamera();
    if (/[?&]mmtest=1/.test(location.search)) {
      (function selfCheck() {
        try {
          updateCamera();
          var r = canvas.getBoundingClientRect();
          function probePoint(b) {
            var v = new THREE.Vector3(b[0], b[1], b[2]).project(camera);
            return pickMuscle(r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height);
          }
          var q = CFG.muscles[0], lat = null, pec = null;
          CFG.muscles.forEach(function (m) { if (m.id === 'lats') lat = m; if (m.id === 'pecs') pec = m; });
          var pick = '|pick1=' + (probePoint(q.region[0]) || { id: 'miss' }).id;
          goalTheta = Math.PI; theta = Math.PI - 0.05; updateCamera();
          pick += '|pick2=' + (probePoint(lat.region[0]) || { id: 'miss' }).id;
          goalTheta = -0.35; theta = -0.35; updateCamera();
          pick += '|pick3=' + (probePoint(pec.region[0]) || { id: 'miss' }).id;
          var cf = null;
          CFG.muscles.forEach(function (m) { if (m.id === 'calf') cf = m; });
          if (cf) pick += '|pick4=' + (probePoint(cf.region[0]) || { id: 'miss' }).id;
          document.title = 'MM-SELFCHECK' + pick;
        } catch (e) {
          document.title = 'MM-SELFCHECK-FAIL|' + e.message.slice(0, 60);
        }
      })();
    }
    if (/[?&]mmshot=1/.test(location.search)) {
      requestAnimationFrame(function () { requestAnimationFrame(function () { window.__MM_CAPTURE && window.__MM_CAPTURE(); }); });
    }
    if (/[?&]mmdemo=1/.test(location.search)) {
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          try {
            var pec = null;
            CFG.muscles.forEach(function (m) { if (m.id === 'pecs') pec = m; });
            if (pec) openPanel(pec);
            document.title = 'MM-DEMO|panel=' + ($('mm-panel').classList.contains('on') ? 1 : 0);
          } catch (e) {
            document.title = 'MM-DEMO-FAIL|' + (e.message || e).slice(0, 80).replace(/[|\s]/g, '_');
          }
          window.__MM_CAPTURE && window.__MM_CAPTURE();
        });
      });
    }
  }, undefined, function (err) {
    window.__MM_ERR = (err && err.message) || String(err).slice(0, 120);
    if (/[?&]mmtest=1/.test(location.search)) document.title = 'MM-LOADFAIL|' + window.__MM_ERR.replace(/[|\s]/g, '_').slice(0, 100);
  });

  /* ---------- 轨道相机 ---------- */
  function updateCamera() {
    theta += (goalTheta - theta) * 0.14;
    phi += (goalPhi - phi) * 0.14;
    radius += (goalRadius - radius) * 0.16;
    var sp = Math.sin(phi), y = TARGET.y + radius * Math.cos(phi);
    camera.position.set(
      TARGET.x + radius * sp * Math.sin(theta),
      Math.max(0.12, y),
      TARGET.z + radius * sp * Math.cos(theta)
    );
    camera.lookAt(TARGET);
    camera.updateMatrixWorld(true);   /* 保证拾取/投影用到的矩阵即时生效 */
  }
  /* 视角：球坐标 theta 决定绕 Y 轴方位（0 = 模特正面，π = 背面），
     phi 决定俯仰；两者都相对同一个 TARGET 结算，lookAt 始终对准模型中心 */
  function applyView(name) {
    if (name === 'front') { goalTheta = 0; goalPhi = 1.42; }
    else if (name === 'back') { goalTheta = Math.PI; goalPhi = 1.42; }
    else { name = 'reset'; goalTheta = -0.35; goalPhi = 1.32; goalRadius = CAM.radius || 3.1; }
    ['mm-front', 'mm-back', 'mm-reset'].forEach(function (id) {
      var b = $(id);
      if (b) b.classList.toggle('on', id === 'mm-' + name);
    });
  }
  function viewFront() { applyView('front'); }
  function viewBack() { applyView('back'); }
  function viewReset() { applyView('reset'); }

  /* ---------- 拾取：射线 × 区域球（模型固定于原点，物体空间=世界空间） ---------- */
  var ray = new THREE.Raycaster();
  var ndc = new THREE.Vector2();
  var _pp = new THREE.Vector3();
  function pickMuscle(clientX, clientY) {
    if (!anatomyMesh) return null;
    var r = canvas.getBoundingClientRect();
    var px = clientX - r.left, py = clientY - r.top;
    var halfH = r.height / 2;
    var fovTan = Math.tan(camera.fov * Math.PI / 360);
    var best = null, bestScore = Infinity;
    CFG.muscles.forEach(function (m) {
      (m.region || []).forEach(function (b) {
        var cx = b[0], cy = b[1], cz = b[2], rr = b[3];
        /* x 镜像：两颗球都测，取屏幕上更贴近点击点者 */
        [cx, -cx].forEach(function (bx) {
          _pp.set(bx, cy, cz);
          var dist = _pp.distanceTo(camera.position);
          _pp.project(camera);
          if (_pp.z > 1 || _pp.z < -1) return;
          var sx = (_pp.x * 0.5 + 0.5) * r.width;
          var sy = (-_pp.y * 0.5 + 0.5) * r.height;
          var rpx = rr * halfH / (Math.max(dist, 0.01) * fovTan);
          var d = Math.sqrt((sx - px) * (sx - px) + (sy - py) * (sy - py));
          if (d > rpx) return;
          var score = d / rpx;
          if (score < bestScore) { bestScore = score; best = m; }
        });
      });
    });
    return best;
  }

  /* ---------- 悬停提示 ---------- */
  var tip = $('mm-tip');
  var hoverM = null;
  function setHover(m, x, y) {
    if (hoverM !== m) {
      hoverM = m;
      fillRegions(hlU.uHlHover, m);
      canvas.style.cursor = m ? 'pointer' : 'grab';
    }
    if (m) {
      tip.innerHTML = '<b>' + m.name + '</b><span>' + (m.en || '') + '</span>';
      tip.style.display = 'block';
      var wr = view.getBoundingClientRect();
      tip.style.left = (x - wr.left + 14) + 'px';
      tip.style.top = (y - wr.top + 16) + 'px';
    } else {
      tip.style.display = 'none';
    }
  }

  /* ---------- 选中面板 ---------- */
  var selM = null;
  function fillRegionsSel() { fillRegions(hlU.uHlSel, selM); }

  var LEVEL_TONE = { '充沛': 'good', '良好': 'good', '轻度疲劳': 'mid', '需要恢复': 'warn' };
  function openPanel(m) {
    selM = m;
    fillRegionsSel();
    $('mm-p-name').textContent = m.name;
    $('mm-p-en').textContent = m.en || '';
    var st = m.status || {};
    $('mm-p-level').textContent = st.level || '—';
    $('mm-p-level').className = 'lv ' + (LEVEL_TONE[st.level] || 'good');
    var fat = Math.max(0, Math.min(100, +st.fatigue || 0));
    $('mm-p-fat').style.width = Math.max(3, fat) + '%';
    var fatv = $('mm-p-fatv');
    if (fatv) fatv.textContent = fat;
    $('mm-p-note').textContent = st.note || '';

    /* 真实训练数据（来自训练记录，配置之外的事实补充） */
    var real = $('mm-p-real');
    var rows = [];
    if (P) {
      var seen = {};
      (m.plan && m.plan.exercises || []).forEach(function (ex) {
        if (!ex.libId || seen[ex.libId]) return;
        seen[ex.libId] = 1;
        var h = P.historyOf(ex.libId);
        if (h && h.length) {
          var best = h.reduce(function (mx, x) { return Math.max(mx, P.bestE1(x)); }, 0);
          rows.push('<span>' + P.exName(ex.libId) + '</span><b>已练 ' + h.length + ' 次 · 最近 ' +
            (h[h.length - 1].date || '').slice(5) + (best > 0 ? ' · 最佳 e1RM ' + best.toFixed(1) + ' kg' : '') + '</b>');
        }
      });
    }
    real.innerHTML = rows.length ? rows.join('') : '';

    /* 训练计划 */
    var list = (m.plan && m.plan.exercises) || [];
    $('mm-p-exs').innerHTML = list.length ? list.map(function (ex, i) {
      return '<div class="mm-ex">' +
        '<div class="mm-ex-t"><b>' + ex.name + '</b>' +
        (ex.libId ? '<a href="#library" data-lib="' + ex.libId + '">示范 →</a>' : '') + '</div>' +
        '<div class="mm-ex-kv"><span>' + ex.sets + '</span><span>' + (ex.weight || '') + '</span><span>' + (ex.rest || '') + '</span></div>' +
        (ex.tips ? '<p>' + ex.tips + '</p>' : '') +
        '</div>';
    }).join('') : '<p class="mm-empty">暂无训练计划，可在配置文件中添加。</p>';

    $('mm-panel').classList.add('on');
  }
  function closePanel() {
    selM = null;
    fillRegionsSel();
    $('mm-panel').classList.remove('on');
  }

  /* ---------- 指针事件 ---------- */
  var dragging = false, moved = 0, lx = 0, ly = 0;
  canvas.addEventListener('pointerdown', function (e) {
    dragging = true; moved = 0; lx = e.clientX; ly = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', function (e) {
    if (dragging) {
      var dx = e.clientX - lx, dy = e.clientY - ly;
      moved += Math.abs(dx) + Math.abs(dy);
      goalTheta -= dx * 0.0072;
      goalPhi = Math.max(PHI_MIN, Math.min(PHI_MAX, goalPhi - dy * 0.006));
      lx = e.clientX; ly = e.clientY;
      tip.style.display = 'none';
      /* 手动旋转后取消「正面/背面」选中态（角度已不是预设值） */
      ['mm-front', 'mm-back', 'mm-reset'].forEach(function (id) {
        var b = $(id); if (b && b.classList.contains('on')) b.classList.remove('on');
      });
    } else {
      setHover(pickMuscle(e.clientX, e.clientY), e.clientX, e.clientY);
    }
  });
  canvas.addEventListener('pointerup', function (e) {
    dragging = false;
    if (moved < 6) {
      var m = pickMuscle(e.clientX, e.clientY);
      if (m) openPanel(m); else closePanel();
    }
  });
  canvas.addEventListener('pointerleave', function () { setHover(null, 0, 0); });
  canvas.addEventListener('wheel', function (e) {
    e.preventDefault();
    goalRadius = Math.max(minR, Math.min(maxR, goalRadius * (1 + e.deltaY * 0.0011)));
  }, { passive: false });

  $('mm-front').onclick = viewFront;
  $('mm-back').onclick = viewBack;
  $('mm-reset').onclick = viewReset;
  $('mm-p-close').onclick = closePanel;
  $('mm-p-exs').addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href="#library"]');
    if (a) {
      /* 联动动作手册：把目标动作 id 交给手册，进入后自动定位并展开示范 */
      var libId = a.getAttribute('data-lib') || '';
      try { sessionStorage.setItem('fittwin_lib_focus', JSON.stringify({ id: libId, from: 'muscle', ts: Date.now() })); } catch (e2) {}
      location.hash = 'library';
    }
  });

  /* ---------- 尺寸与渲染循环 ---------- */
  /* 泛光后处理（如果 UnrealBloomPass 可用） */
  var composer = null;
  if (window.THREE && THREE.UnrealBloomPass && THREE.EffectComposer) {
    try {
      composer = new THREE.EffectComposer(renderer);
      composer.addPass(new THREE.RenderPass(scene, camera));
      var bloom = new THREE.UnrealBloomPass(new THREE.Vector2(800, 600), 0.7, 0.5, 0.85);
      bloom.threshold = 0.4; bloom.strength = 0.35; bloom.radius = 0.5;
      composer.addPass(bloom);
    } catch (e) { composer = null; }
  }

  function resize() {
    if (!view) return;
    var w = view.clientWidth || canvas.parentElement.clientWidth || 800;
    var h = view.clientHeight || 600;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (composer) composer.setSize(w, h);
  }
  window.addEventListener('resize', resize);
  resize();

  var clock = new THREE.Clock();
  (function loop() {
    requestAnimationFrame(loop);
    var t = clock.getElapsedTime();
    updateCamera();
    ring.material.opacity = 0.42 + 0.12 * Math.sin(t * 1.6);
    ring2.material.opacity = 0.22 + 0.08 * Math.sin(t * 1.3 + 1.2);
    particles.rotation.y += 0.0012;
    if (composer) composer.render(); else renderer.render(scene, camera);
  })();

  /* ---------- 资源回收 ---------- */
  window.__FT_DISPOSE = function () {
    try {
      if (anatomy) scene.remove(anatomy);
      renderer.dispose();
    } catch (e) {}
  };

  /* ---------- 诊断探针：?mmtest=1 → 标题写入加载状态；mmshot=1 → 4 秒后把画面 base64 写入 DOM ---------- */
  if (/[?&]mmtest=1/.test(location.search)) {
    setTimeout(function () {
      var ok = anatomy && anatomyMesh;
      var pick = '';
      if (ok) {
        /* 拾取自检：区域球中心 → 屏幕坐标 → pickMuscle 应命中同一块肌肉 */
        var r = canvas.getBoundingClientRect();
        function probePoint(b) {
          var v = new THREE.Vector3(b[0], b[1], b[2]).project(camera);
          return pickMuscle(r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height);
        }
        var q = CFG.muscles[0], lat = null, pec = null;
        CFG.muscles.forEach(function (m) { if (m.id === 'lats') lat = m; if (m.id === 'pecs') pec = m; });
        var r1 = probePoint(q.region[0]);
        pick = '|pick1=' + (r1 ? r1.id : 'miss');
        /* 背面视角测背阔肌 */
        goalTheta = Math.PI; theta = Math.PI - 0.05; updateCamera();
        var r2 = probePoint(lat.region[0]);
        pick += '|pick2=' + (r2 ? r2.id : 'miss');
        goalTheta = 0; theta = 0.05; updateCamera();
        var r3 = probePoint(pec.region[0]);
        pick += '|pick3=' + (r3 ? r3.id : 'miss');
      }
      document.title = 'MM-' + (ok ? 'OK' : 'WAIT') + '|muscles=' + CFG.muscles.length +
        '|cfg=' + (window.FT_MUSCLE_CONFIG ? 1 : 0) + '|three=' + (window.THREE ? 1 : 0) +
        '|tri=' + (renderer.info.render.triangles || 0) +
        '|geo=' + (anatomyMesh && anatomyMesh.geometry ? anatomyMesh.geometry.attributes.position.count : -1) +
        pick +
        (window.__MM_ERR ? '|err=' + window.__MM_ERR.replace(/[|\s]/g, '_') : '');
    }, 8000);
  }
  if (/[?&]mmshot=1/.test(location.search)) {
    window.__MM_CAPTURE = function () {
      try {
        updateCamera();
        renderer.render(scene, camera);
        var d = document.createElement('div');
        d.id = 'mm-shot';
        d.textContent = canvas.toDataURL('image/png').slice(0, 2000000);
        document.body.appendChild(d);
        document.title = 'MM-SHOT|ready|mesh=' + (anatomyMesh ? 1 : 0);
      } catch (e) {
        document.title = 'MM-SHOT|fail|' + e.message;
      }
    };
  }
})();
