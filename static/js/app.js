/* FIT-TWIN · 3D 数字孪生大屏 · 沉浸视角 v2
   场景：室内训练馆 / 第一人称 3D 视角 / 数据巨幕 / 实时设备绑定 */
(function () {
  'use strict';

  /* ---------- 基础尺寸 ---------- */
  var __V = window.__FT_VIEW || null;
  function VW() { return __V && __V.clientWidth ? __V.clientWidth : window.innerWidth; }
  function VH() { return __V && __V.clientHeight ? __V.clientHeight : window.innerHeight; }

  var loader = document.getElementById('loader');
  if (typeof THREE === 'undefined') {
    if (loader) loader.innerHTML = '<span>three.js 加载失败，请刷新页面</span>';
    return;
  }

  var canvas = document.getElementById('scene');
  var IS_MOBILE = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
    (window.screen && Math.min(window.screen.width || 9e9, window.screen.height || 9e9) < 600);
  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: !IS_MOBILE, powerPreference: 'high-performance' });
  } catch (err) {
    if (loader) loader.innerHTML = '<span>当前浏览器不支持 WebGL 3D 渲染<br>请改用手机自带浏览器打开本页</span>';
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, IS_MOBILE ? 1 : 1.5));
  renderer.setSize(VW(), VH());
  if ('outputEncoding' in renderer) renderer.outputEncoding = THREE.sRGBEncoding;
  if ('toneMapping' in renderer) renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = !IS_MOBILE;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0x04070c);
  scene.fog = new THREE.FogExp2(0x050b11, 0.0135);

  var camera = new THREE.PerspectiveCamera(52, VW() / VH(), 0.08, 140);
  camera.position.set(2.4, 5.8, 13.1);

  var Y_AXIS = new THREE.Vector3(0, 1, 0);
  var clock = new THREE.Clock();
  var time = 0;
  var disposed = false;
  var rafId = 0;

  /* ---------- 工具 ---------- */
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function damp(lambda, dt) { return 1 - Math.exp(-lambda * dt); }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function circleDist(a, b) { var d = Math.abs(a - b); return Math.min(d, 1 - d); }

  var listeners = [];
  function on(target, type, fn, opts) {
    target.addEventListener(type, fn, opts || false);
    listeners.push([target, type, fn, opts || false]);
  }

  /* ---------- 环境反射 ---------- */
  function buildEnvMap() {
    var S = 1024, c = document.createElement('canvas');
    c.width = S; c.height = S / 2;
    var g = c.getContext('2d'), W = S, H = S / 2;

    var top = g.createLinearGradient(0, 0, 0, H);
    top.addColorStop(0, '#060a10');
    top.addColorStop(0.36, '#111a22');
    top.addColorStop(0.72, '#2b3540');
    top.addColorStop(1, '#5C6165');
    g.fillStyle = top; g.fillRect(0, 0, W, H);

    var bot = g.createLinearGradient(0, H, 0, H * 2);
    bot.addColorStop(0, '#12181e');
    bot.addColorStop(1, '#05080c');
    g.fillStyle = bot; g.fillRect(0, H, W, H);

    /* 顶部灯带：金属高光的主要来源 */
    for (var i = 0; i < 6; i++) {
      var x = W * (0.08 + i * 0.168);
      var lg = g.createLinearGradient(x - 34, 0, x + 34, 0);
      lg.addColorStop(0, 'rgba(255,242,220,0)');
      lg.addColorStop(0.5, 'rgba(255,244,224,0.92)');
      lg.addColorStop(1, 'rgba(255,242,220,0)');
      g.fillStyle = lg;
      g.fillRect(x - 40, H * 0.10, 80, H * 0.24);
    }

    /* 左侧冷光窗，右侧青色数据墙 */
    var win = g.createLinearGradient(0, H * 0.4, W * 0.22, H);
    win.addColorStop(0, 'rgba(46,150,128,0)');
    win.addColorStop(0.55, 'rgba(72,190,158,0.32)');
    win.addColorStop(1, 'rgba(40,132,112,0)');
    g.fillStyle = win; g.fillRect(0, H * 0.35, W * 0.28, H * 0.6);

    var cyan = g.createRadialGradient(W * 0.78, H * 0.68, 6, W * 0.78, H * 0.68, W * 0.2);
    cyan.addColorStop(0, 'rgba(43,240,178,0.30)');
    cyan.addColorStop(1, 'rgba(43,240,178,0)');
    g.fillStyle = cyan; g.fillRect(0, H * 0.25, W, H * 0.75);

    var tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }
  if ('PMREMGenerator' in THREE) {
    try {
      var pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromEquirectangular(buildEnvMap()).texture;
      pmrem.dispose();
    } catch (e) { /* 无环境贴图降级 */ }
  }

  /* ---------- 灯光 ---------- */
  scene.add(new THREE.AmbientLight(0x3a332b, 0.42));
  scene.add(new THREE.HemisphereLight(0x9cc4db, 0x2b1d12, 0.60));

  var key = new THREE.DirectionalLight(0xfff2e2, 1.35);
  key.position.set(7, 12, 9);
  key.castShadow = true;
  key.shadow.mapSize.set(1536, 1536);
  key.shadow.camera.left = -27; key.shadow.camera.right = 27;
  key.shadow.camera.top = 20; key.shadow.camera.bottom = -20;
  key.shadow.camera.near = 1; key.shadow.camera.far = 46;
  key.shadow.bias = -0.00055;
  scene.add(key);

  var fill = new THREE.DirectionalLight(0x72c6ff, 0.28);
  fill.position.set(-12, 7, -9); scene.add(fill);

  var rim = new THREE.DirectionalLight(0x9fe8ff, 0.22);
  rim.position.set(4, 5, -13); scene.add(rim);

  var warmLights = [];
  [[-12, 6.2, -5, 1.25], [0, 6.2, 1, 1.15], [12, 6.2, 6, 1.05], [-12, 6.2, 9, 0.95], [0, 6.2, -11, 1.0]].forEach(function (p) {
    var l = new THREE.PointLight(0xffe2c0, p[3], 28, 2);
    l.position.set(p[0], p[1], p[2]);
    scene.add(l); warmLights.push(l);
  });
  function addSpot(x, y, z, tx, tz, color, intensity, dist, angle) {
    var s = new THREE.SpotLight(color, intensity, dist, angle, 0.6, 1.1);
    s.position.set(x, y, z);
    s.target.position.set(tx, 0, tz);
    scene.add(s); scene.add(s.target);
    return s;
  }
  /* 使用点光 + 环境光，避免地面出现硬光斑 */
  var cy1 = new THREE.PointLight(0x33d8ff, 0.7, 24, 2); cy1.position.set(18, 3.6, 0); scene.add(cy1);
  var cy2 = new THREE.PointLight(0x33d8ff, 0.55, 20, 2); cy2.position.set(0, 4.5, -12.5); scene.add(cy2);
  var winLight = new THREE.PointLight(0x7fd4ff, 0.5, 20, 2); winLight.position.set(-19, 4.3, 0); scene.add(winLight);

  /* ---------- 纹理与 PBR ---------- */
  var texMgr = new THREE.LoadingManager();
  var texLoader = new THREE.TextureLoader(texMgr);
  var TEX = {
    floor:  { color: 'static/textures/concrete/Concrete034_1K-JPG_Color.jpg', normal: 'static/textures/concrete/Concrete034_1K-JPG_NormalGL.jpg', rough: 'static/textures/concrete/Concrete034_1K-JPG_Roughness.jpg' },
    rubber: { color: 'static/textures/rubber/Rubber001_1K-JPG_Color.jpg', normal: 'static/textures/rubber/Rubber001_1K-JPG_NormalGL.jpg', rough: 'static/textures/rubber/Rubber001_1K-JPG_Roughness.jpg' },
    steel:  { color: 'static/textures/metal032/Metal032_1K-JPG_Color.jpg', normal: 'static/textures/metal032/Metal032_1K-JPG_NormalGL.jpg', rough: 'static/textures/metal032/Metal032_1K-JPG_Roughness.jpg', metal: 'static/textures/metal032/Metal032_1K-JPG_Metalness.jpg' },
    dark:   { color: 'static/textures/metal_dark/Metal033_1K-JPG_Color.jpg', normal: 'static/textures/metal_dark/Metal033_1K-JPG_NormalGL.jpg', rough: 'static/textures/metal_dark/Metal033_1K-JPG_Roughness.jpg', metal: 'static/textures/metal_dark/Metal033_1K-JPG_Metalness.jpg' }
  };
  var maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 4);

  function tex(path, rx, ry, srgb) {
    var t = texLoader.load(path);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx || 1, ry || 1);
    t.anisotropy = maxAniso;
    if (srgb) t.encoding = THREE.sRGBEncoding;
    return t;
  }
  function pbr(def, repeat, opt) {
    opt = opt || {};
    var m = new THREE.MeshStandardMaterial();
    if (def.color) m.map = tex(def.color, repeat || 1, repeat || 1, true);
    if (def.normal) m.normalMap = tex(def.normal, repeat || 1, repeat || 1, false);
    if (def.rough) m.roughnessMap = tex(def.rough, repeat || 1, repeat || 1, false);
    if (def.metal) m.metalnessMap = tex(def.metal, repeat || 1, repeat || 1, false);
    m.color.set(opt.color !== undefined ? opt.color : 0xffffff);
    m.metalness = opt.metalness !== undefined ? opt.metalness : (def.metal ? 1 : 0);
    m.roughness = opt.roughness !== undefined ? opt.roughness : 0.72;
    m.envMapIntensity = opt.env !== undefined ? opt.env : 1.0;
    return m;
  }

  var M_FLOOR = pbr(TEX.floor, 9, { color: 0x141a1f, metalness: 0.08, roughness: 0.85, env: 0.20 });
  var M_WALL = new THREE.MeshStandardMaterial({ color: 0x0e1317, metalness: 0.26, roughness: 0.88, envMapIntensity: 0.22 });
  var M_CEIL = new THREE.MeshStandardMaterial({ color: 0x090d12, metalness: 0.35, roughness: 0.82 });
  var M_PANEL = new THREE.MeshStandardMaterial({ color: 0x080c10, metalness: 0.55, roughness: 0.5 });
  var M_STEEL = pbr(TEX.steel, 1, { color: 0xf6f8f9, metalness: 0.38, roughness: 0.40, env: 0.85 });
  var M_DARK = pbr(TEX.dark, 1, { color: 0xaab1b5, metalness: 0.50, roughness: 0.48, env: 0.70 });
  var M_RUBBER = pbr(TEX.rubber, 1, { color: 0x9aa2a6, metalness: 0.0, roughness: 0.82, env: 0.30 });
  var M_MAT = new THREE.MeshStandardMaterial({ color: 0x0b0f13, metalness: 0.15, roughness: 0.92 });
  var M_GLASS = new THREE.MeshStandardMaterial({ color: 0x11303b, metalness: 0.9, roughness: 0.08, envMapIntensity: 2.2, transparent: true, opacity: 0.36 });
  var M_CYAN = new THREE.MeshBasicMaterial({ color: 0x22d6f2 });
  var M_WARM = new THREE.MeshBasicMaterial({ color: 0xffefd2 });
  var M_BLACK = new THREE.MeshStandardMaterial({ color: 0x05070a, metalness: 0.2, roughness: 0.8 });

  function steelMat() { var m = M_STEEL.clone(); m.color.set(0xdde2e4); return m; }
  function darkMat() { var m = M_DARK.clone(); m.color.set(0xbcc2c5); return m; }
  function rubberMat() { var m = M_RUBBER.clone(); return m; }
  function glowMat(color) {
    return new THREE.MeshStandardMaterial({
      color: 0x10161b, metalness: 0.35, roughness: 0.3,
      emissive: new THREE.Color(color), emissiveIntensity: 1.7
    });
  }

  /* ---------- 画布纹理工具 ---------- */
  function canvasTex(w, h, draw, srgb) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var g = c.getContext('2d');
    draw(g, w, h);
    var t = new THREE.CanvasTexture(c);
    t.anisotropy = maxAniso;
    if (srgb !== false) t.encoding = THREE.sRGBEncoding;
    return t;
  }
  function roundRect(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
  }

  /* ---------- 场景构建工具 ---------- */
  function meshBox(w, h, d, mat, x, y, z, cast, receive) {
    var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = !!cast; m.receiveShadow = receive !== false;
    return m;
  }
  function addBox(parent, w, h, d, mat, x, y, z, cast, receive) {
    var m = meshBox(w, h, d, mat, x, y, z, cast, receive);
    parent.add(m); return m;
  }
  function addPlane(w, h, mat, x, y, z, rx, ry, rz) {
    var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z);
    if (rx) m.rotation.x = rx;
    if (ry) m.rotation.y = ry;
    if (rz) m.rotation.z = rz;
    return m;
  }

  /* ---------- 房间常量 ---------- */
  var RX = 22, RZ = 15, CEIL = 7.4;

  /* 地面 */
  var floor = addPlane(RX * 2, RZ * 2, M_FLOOR, 0, 0, 0, -Math.PI / 2, 0, 0);
  floor.receiveShadow = true;
  scene.add(floor);

  /* 四周墙体 */
  var backWall = addPlane(RX * 2, CEIL, M_WALL, 0, CEIL / 2, -RZ, 0, 0, 0);
  backWall.receiveShadow = true; scene.add(backWall);
  var frontWall = addPlane(RX * 2, CEIL, M_WALL, 0, CEIL / 2, RZ, 0, Math.PI, 0);
  frontWall.receiveShadow = true; scene.add(frontWall);
  var leftWall = addPlane(RZ * 2, CEIL, M_WALL, -RX, CEIL / 2, 0, 0, Math.PI / 2, 0);
  leftWall.receiveShadow = true; scene.add(leftWall);
  var rightWall = addPlane(RZ * 2, CEIL, M_WALL, RX, CEIL / 2, 0, 0, -Math.PI / 2, 0);
  rightWall.receiveShadow = true; scene.add(rightWall);

  /* 墙板竖缝 */
  (function () {
    for (var x = -20; x <= 20; x += 4) {
      scene.add(addBox(scene, 0.045, CEIL, 0.06, M_PANEL, x, CEIL / 2, -RZ + 0.035, false));
      scene.add(addBox(scene, 0.045, CEIL, 0.06, M_PANEL, x, CEIL / 2, RZ - 0.035, false));
    }
    for (var z = -12; z <= 12; z += 4) {
      scene.add(addBox(scene, 0.06, CEIL, 0.045, M_PANEL, -RX + 0.035, CEIL / 2, z, false));
      scene.add(addBox(scene, 0.06, CEIL, 0.045, M_PANEL, RX - 0.035, CEIL / 2, z, false));
    }
    /* 墙脚灯带 */
    [['x', -RZ + 0.06, 0], ['x', RZ - 0.06, 0]].forEach(function (p) {
      scene.add(addBox(scene, RX * 2 - 0.4, 0.035, 0.035, M_CYAN, 0, 0.10, p[1], false));
    });
    scene.add(addBox(scene, 0.035, 0.035, RZ * 2 - 0.4, M_CYAN, -RX + 0.06, 0.10, 0, false));
    scene.add(addBox(scene, 0.035, 0.035, RZ * 2 - 0.4, M_CYAN, RX - 0.06, 0.10, 0, false));
    /* 中段腰线 */
    scene.add(addBox(scene, RX * 2 - 0.4, 0.028, 0.028, M_CYAN, 0, 3.15, -RZ + 0.055, false));
    scene.add(addBox(scene, 0.028, 0.028, RZ * 2 - 0.4, M_CYAN, -RX + 0.055, 3.15, 0, false));
    scene.add(addBox(scene, 0.028, 0.028, RZ * 2 - 0.4, M_CYAN, RX - 0.055, 3.15, 0, false));
  })();

  /* 天花板与结构 */
  var ceiling = addPlane(RX * 2, RZ * 2, M_CEIL, 0, CEIL, 0, Math.PI / 2, 0, 0);
  scene.add(ceiling);
  for (var bz = -12; bz <= 12; bz += 4) {
    scene.add(addBox(scene, RX * 2, 0.34, 0.24, M_PANEL, 0, CEIL - 0.28, bz, false));
  }
  /* 顶部 LED 灯带与柔光 */
  var glowBandTex = canvasTex(64, 256, function (g, w, h) {
    var gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, 'rgba(255,240,215,0)');
    gr.addColorStop(0.5, 'rgba(255,242,220,0.55)');
    gr.addColorStop(1, 'rgba(255,240,215,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  for (var lx = -15; lx <= 15; lx += 6) {
    scene.add(addBox(scene, 0.16, 0.05, 27, M_WARM, lx, CEIL - 0.45, 0, false));
    var bandMat = new THREE.MeshBasicMaterial({ map: glowBandTex, transparent: true, opacity: 0.20, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    var band = addPlane(2.2, 27, bandMat, lx, CEIL - 0.48, 0, Math.PI / 2, 0, 0);
    scene.add(band);
  }
  /* 顶部设备管 / 桥架 */
  [ -19.2, 19.2 ].forEach(function (x) {
    scene.add(addBox(scene, 1.05, 0.62, 27, M_PANEL, x, CEIL - 0.65, 0, false));
    scene.add(addBox(scene, 1.10, 0.05, 27, M_DARK, x, CEIL - 0.32, 0, false));
  });

  /* 立柱 */
  [-21.35, 21.35].forEach(function (x) {
    [-9, 0, 9].forEach(function (z) {
      scene.add(addBox(scene, 0.52, CEIL, 0.52, M_PANEL, x, CEIL / 2, z, true));
      scene.add(addBox(scene, 0.035, CEIL - 0.8, 0.035, M_CYAN, x + (x < 0 ? 0.27 : -0.27), CEIL / 2, z, false));
    });
  });

  /* 左侧窗景 */
  var cityTex = canvasTex(1024, 512, function (g, w, h) {
    var sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#02060d');
    sky.addColorStop(0.55, '#071a27');
    sky.addColorStop(0.86, '#0d3244');
    sky.addColorStop(1, '#23423A');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    /* 远景楼体 */
    for (var i = 0; i < 46; i++) {
      var bw = rand(10, 50), bh = rand(35, 170), bx = rand(0, w), by = h - bh;
      g.fillStyle = 'rgba(4,14,22,' + rand(0.35, 0.8).toFixed(2) + ')';
      g.fillRect(bx, by, bw, bh);
      for (var j = 0; j < 8; j++) {
        if (Math.random() > 0.55) {
          g.fillStyle = 'rgba(150,230,205,' + rand(0.12, 0.5).toFixed(2) + ')';
          g.fillRect(bx + rand(2, bw - 3), by + rand(4, bh - 4), 1.5, 2.2);
        }
      }
    }
    /* 城市光晕 */
    var glow = g.createLinearGradient(0, h * 0.62, 0, h);
    glow.addColorStop(0, 'rgba(38,152,124,0)');
    glow.addColorStop(1, 'rgba(38,160,130,0.35)');
    g.fillStyle = glow; g.fillRect(0, h * 0.62, w, h * 0.38);
  });
  var winMat = new THREE.MeshBasicMaterial({ map: cityTex, fog: false });
  scene.add(addPlane(27, 3.6, winMat, -RX + 0.16, 4.5, 0, 0, Math.PI / 2, 0));
  /* 窗框 */
  for (var wz = -13.5; wz <= 13.5; wz += 3) {
    scene.add(addBox(scene, 0.10, 3.75, 0.10, M_PANEL, -RX + 0.24, 4.5, wz, false));
  }
  [2.62, 4.5, 6.38].forEach(function (y) {
    scene.add(addBox(scene, 0.10, 0.10, 27.2, M_PANEL, -RX + 0.24, y, 0, false));
  });

  /* 入口玻璃门 */
  (function () {
    var z = RZ - 0.12;
    [-14.1, -9.9].forEach(function (x) {
      scene.add(addBox(scene, 0.16, 3.1, 0.18, M_STEEL, x, 1.55, z, false));
    });
    scene.add(addBox(scene, 4.36, 0.18, 0.18, M_STEEL, -12, 3.1, z, false));
    scene.add(addPlane(1.92, 2.9, M_GLASS, -13.02, 1.5, z - 0.05, 0, Math.PI, 0));
    scene.add(addPlane(1.92, 2.9, M_GLASS, -10.98, 1.5, z - 0.05, 0, Math.PI, 0));
    scene.add(addBox(scene, 0.05, 0.9, 0.05, M_STEEL, -12.18, 1.4, z - 0.10, false));
    scene.add(addBox(scene, 0.05, 0.9, 0.05, M_STEEL, -11.82, 1.4, z - 0.10, false));
    var entTex = canvasTex(1024, 192, function (g, w, h) {
      g.fillStyle = 'rgba(4,10,15,0.88)'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(43,240,178,0.65)'; g.lineWidth = 3; g.strokeRect(2, 2, w - 4, h - 4);
      g.fillStyle = '#93F2DA'; g.font = '600 62px "Microsoft YaHei",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.shadowColor = '#2BF0B4'; g.shadowBlur = 22;
      g.fillText('ENTRANCE  /  入口', w / 2, h / 2 + 2);
      g.shadowBlur = 0; g.fillStyle = 'rgba(107,255,208,0.8)'; g.font = '500 22px "Consolas",monospace';
      g.fillText('MY TRAINING DESK  ·  TRAINING SPACE', w / 2, h - 28);
    });
    scene.add(addPlane(4.4, 0.82, new THREE.MeshBasicMaterial({ map: entTex, transparent: true }), -12, 3.62, z - 0.15, 0, Math.PI, 0));
  })();

  /* ---------- 地面分区 / 标识 ---------- */
  function floorText(en, cn, x, z, w, h, color, alpha) {
    var t = canvasTex(1024, 384, function (g, cw, ch) {
      g.clearRect(0, 0, cw, ch);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = color || 'rgba(200,238,224,0.75)';
      g.font = '700 150px "Arial Black","Microsoft YaHei",sans-serif';
      g.fillText(en, cw / 2, 142);
      g.font = '500 52px "Microsoft YaHei",sans-serif';
      g.fillStyle = 'rgba(130,182,168,0.55)';
      g.fillText(cn, cw / 2, 262);
      g.strokeStyle = 'rgba(43,240,178,0.35)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(cw / 2 - 170, 312); g.lineTo(cw / 2 + 170, 312); g.stroke();
    });
    var mat = new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: alpha === undefined ? 0.5 : alpha, depthWrite: false, blending: THREE.AdditiveBlending });
    var m = addPlane(w, h, mat, x, 0.025, z, -Math.PI / 2, 0, 0);
    m.renderOrder = 2; scene.add(m);
    return m;
  }
  floorText('CARDIO', '有氧训练区', -18, 1.2, 6.0, 2.6, 'rgba(128,228,205,0.8)', 0.42);
  floorText('STRENGTH', '力量训练区', -4.4, 1.4, 7.6, 3.0, 'rgba(160,255,185,0.65)', 0.36);
  floorText('CYCLE', '单车训练区', 13, 1.5, 5.6, 2.4, 'rgba(128,228,205,0.75)', 0.36);
  floorText('FREE WEIGHT', '自由重量区', 0, -11.3, 7.2, 2.4, 'rgba(255,225,170,0.65)', 0.34);

  /* 入口地垫 */
  (function () {
    var t = canvasTex(768, 384, function (g, w, h) {
      g.fillStyle = 'rgba(7,16,22,0.92)'; roundRect(g, 4, 4, w - 8, h - 8, 14); g.fill();
      g.strokeStyle = 'rgba(43,240,178,0.55)'; g.lineWidth = 3; roundRect(g, 10, 10, w - 20, h - 20, 10); g.stroke();
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#e6fbff'; g.font = '700 92px "Arial Black","Microsoft YaHei",sans-serif';
      g.shadowColor = '#2BF0B4'; g.shadowBlur = 26;
      g.fillText('FIT-TWIN', w / 2, h / 2 - 12);
      g.shadowBlur = 0; g.fillStyle = 'rgba(43,240,178,0.8)'; g.font = '500 30px "Consolas",monospace';
      g.fillText('DIGITAL TWIN ARENA · A-01', w / 2, h / 2 + 68);
    });
    var m = addPlane(4.6, 2.3, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }), -12, 0.03, 12.7, -Math.PI / 2, 0, 0);
    m.renderOrder = 3; scene.add(m);
  })();

  /* 走道边缘引导线 */
  [-13.25, -10.75].forEach(function (x) {
    scene.add(addBox(scene, 0.035, 0.012, 24.5, M_CYAN, x, 0.018, 1.0, false));
  });
  for (var dz = 11; dz >= -9; dz -= 2.5) {
    scene.add(addBox(scene, 0.6, 0.012, 0.05, M_CYAN, -12, 0.018, dz, false));
  }

  /* 地面灯光光晕 */
  var poolTex = canvasTex(256, 256, function (g, w, h) {
    var r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    r.addColorStop(0, 'rgba(255,238,210,0.55)');
    r.addColorStop(0.45, 'rgba(255,230,195,0.18)');
    r.addColorStop(1, 'rgba(255,228,190,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, h);
  });
  [[-12, -5, 8], [0, 1, 9], [12, 6, 8], [-12, 9, 7], [0, -11, 7]].forEach(function (p) {
    var mm = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, opacity: 0.065, blending: THREE.AdditiveBlending, depthWrite: false });
    var pl = addPlane(p[2], p[2], mm, p[0], 0.035, p[1], -Math.PI / 2, 0, 0);
    pl.renderOrder = 1; scene.add(pl);
  });

  /* ---------- 数据与设备 ---------- */
  /* 器械与「器械 → 动作」关系一律来自器械库配置 static/config/equipment.js，
     本页面只负责把配置实例化成 3D 物件，不再写死器械清单与动作映射。
     对应动作由 动作库 equipTags 与器械类别 equipTags 求交集得出（见 muscle-link.js）。 */
  var EQ_CFG = (window.FT_EQUIP_CONFIG && window.FT_EQUIP_CONFIG.cats) ? window.FT_EQUIP_CONFIG : { cats: {}, machines: [] };
  var machines = (EQ_CFG.machines || []).map(function (c) {
    return {
      id: c.id, name: c.name, type: c.cat,
      x: c.x, z: c.z, rot: c.rot || 0,
      status: 'idle', user: '空闲', load: 0, hr: 0, reps: '—'
    };
  });
  /* 兼容旧逻辑：器械类别显示名取自器械库 */
  var TYPE_ACTS = {};
  Object.keys(EQ_CFG.cats || {}).forEach(function (k) {
    var c = EQ_CFG.cats[k];
    TYPE_ACTS[k] = { label: c.name + ' · ' + (c.zone || ''), acts: [] };
  });
  var pickables = [];
  var meshes4pick = [];

  /* ---------- 器械构建辅助 ---------- */
  var _rboxGeo = {};
  function rbox(w, h, d, mat, x, y, z, r) {
    r = r || Math.min(w, h, d) * 0.14;
    var k = w + '|' + h + '|' + d + '|' + r;
    if (!_rboxGeo[k]) {
      _rboxGeo[k] = THREE.RoundedBoxGeometry ? new THREE.RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d);
    }
    var m = new THREE.Mesh(_rboxGeo[k], mat);
    m.position.set(x, y, z);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }
  function tube(r, len, mat, x, y, z, axis) {
    var m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 16), mat);
    m.position.set(x, y, z);
    if (axis === 'x') m.rotation.z = Math.PI / 2;
    else if (axis === 'z') m.rotation.x = Math.PI / 2;
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }
  function disc(r, th, mat, x, y, z, axis) {
    var g = new THREE.Group();
    var body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, th, 28), mat);
    body.castShadow = true; body.receiveShadow = true; g.add(body);
    var hole = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.22, r * 0.22, th + 0.012, 16), M_BLACK);
    hole.castShadow = true; hole.receiveShadow = true; g.add(hole);
    if (axis === 'x') g.rotation.z = Math.PI / 2;
    else if (axis === 'y') g.rotation.x = Math.PI / 2;
    g.position.set(x, y, z);
    return g;
  }
  function makeConsole(m, w, h, label) {
    var t = canvasTex(320, 160, function (g, cw, ch) {
      drawConsole(g, cw, ch, label, m);
    });
    var mat = new THREE.MeshBasicMaterial({ map: t });
    var mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    /* 保存屏幕重绘句柄，供 syncMachines 实时刷新心率/负载 */
    m.anim = m.anim || {};
    m.anim.console = { ctx: t.image.getContext('2d'), w: t.image.width, h: t.image.height, label: label, tex: t, mat: mat };
    return mesh;
  }

  function drawConsole(g, cw, ch, label, m) {
    g.fillStyle = '#061018'; g.fillRect(0, 0, cw, ch);
    g.strokeStyle = 'rgba(43,240,178,0.5)'; g.lineWidth = 3; g.strokeRect(4, 4, cw - 8, ch - 8);
    g.fillStyle = '#c9f7ff'; g.font = '700 30px "Consolas",monospace'; g.textAlign = 'left';
    g.fillText(label || 'RUN', 18, 46);
    g.fillStyle = m.status === 'alarm' ? '#FF6B3D' : '#6BFFD0'; g.font = '700 44px "Consolas",monospace';
    g.fillText(m.hr ? String(m.hr) : '--', 18, 100);
    g.fillStyle = '#5B7873'; g.font = '500 18px "Consolas",monospace';
    g.fillText('BPM', 128, 98);
    g.fillStyle = 'rgba(43,240,178,0.22)'; g.fillRect(18, 118, cw - 36, 8);
    g.fillStyle = '#2BF0B4'; g.fillRect(18, 118, (cw - 36) * clamp(m.load || 0.1, 0.05, 1), 8);
  }

  /* 器械屏幕实时重绘（同步数据后刷新心率/负载/状态色） */
  function redrawConsole(m) {
    if (!m.anim || !m.anim.console) return;
    var c = m.anim.console;
    drawConsole(c.ctx, c.w, c.h, c.label, m);
    if (c.tex) c.tex.needsUpdate = true;
  }

  /* ---------- 跑步机 ---------- */
  function buildTreadmill(m, g) {
    var sm = steelMat(), dm = darkMat(), rm = rubberMat();
    g.add(rbox(2.25, 0.32, 4.05, dm, 0, 0.16, 0, 0.06));
    g.add(rbox(1.82, 0.09, 3.45, rm, 0, 0.33, 0.05, 0.02));
    g.add(rbox(0.15, 0.075, 3.48, rm, -0.96, 0.33, 0.05, 0.02));
    g.add(rbox(0.15, 0.075, 3.48, rm, 0.96, 0.33, 0.05, 0.02));
    g.add(tube(0.105, 1.8, dm, 0, 0.30, -1.76, 'x'));
    g.add(tube(0.105, 1.8, dm, 0, 0.30, 1.82, 'x'));
    var cl = tube(0.062, 1.55, sm, -0.86, 0.96, -1.5, 'y'); cl.rotation.x = 0.22; g.add(cl);
    var cr = tube(0.062, 1.55, sm, 0.86, 0.96, -1.5, 'y'); cr.rotation.x = 0.22; g.add(cr);
    g.add(tube(0.052, 2.0, sm, 0, 1.47, -1.55, 'x'));
    g.add(rbox(1.48, 0.40, 0.16, dm, 0, 1.62, -1.85, 0.05));
    var screen = makeConsole(m, 0.82, 0.41, 'RUN'); screen.position.set(0, 1.66, -1.755); g.add(screen);
    g.add(rbox(0.34, 0.05, 0.10, glowMat(0x00E5FF), 0, 1.44, -1.94, 0.02));
    g.add(tube(0.035, 0.26, sm, 0.72, 1.30, -1.42, 'y'));
    /* 跑带横条 */
    var slats = [];
    for (var i = 0; i < 10; i++) {
      var s = rbox(1.78, 0.028, 0.27, rm, 0, 0.385, -1.42 + i * 0.31, 0.01);
      s.castShadow = false; g.add(s); slats.push(s);
    }
    m.anim = m.anim || {};
    m.anim.slats = slats;
    m.anim.speed = 2.2;
  }

  /* ---------- 深蹲架 ---------- */
  function buildRack(m, g) {
    var sm = steelMat(), rm = rubberMat();
    [-1, 1].forEach(function (x) {
      [-1.08, 1.08].forEach(function (z) {
        g.add(tube(0.088, 2.76, sm, x, 1.38, z, 'y'));
      });
    });
    g.add(tube(0.068, 2.2, sm, 0, 2.73, -1.08, 'x'));
    g.add(tube(0.068, 2.2, sm, 0, 2.73, 1.08, 'x'));
    g.add(tube(0.065, 2.22, sm, -0.6, 2.73, 0, 'z'));
    g.add(tube(0.065, 2.22, sm, 0.6, 2.73, 0, 'z'));
    g.add(boxOn(g, 0.12, 0.06, 0.18, sm, -1.04, 1.86, -1.14));
    g.add(boxOn(g, 0.12, 0.06, 0.18, sm, 1.04, 1.86, -1.14));
    g.add(tube(0.034, 2.62, sm, 0, 1.73, -1.08, 'x'));
    [-1.16, -1.31, 1.16, 1.31].forEach(function (x, i) {
      g.add(disc(i % 2 === 0 ? 0.30 : 0.24, 0.07, sm, x, 1.73, -1.08, 'x'));
    });
    g.add(rbox(2.42, 0.09, 2.55, rm, 0, 0.045, 0, 0.03));
    /* 顶部状态灯 */
    m.statusLight = rbox(0.30, 0.05, 0.15, glowMat(m.status === 'alarm' ? 0xFF5A36 : (m.status === 'running' ? 0x7CFF3D : 0x33424a)), 1.0, 2.91, -1.08, 0.02);
    g.add(m.statusLight);
    /* 配重片收纳 */
    [-1.28, 1.28].forEach(function (x) {
      [1.1, 0.72, 0.34].forEach(function (y) {
        g.add(disc(0.24, 0.05, sm, x, y, 1.05, 'x'));
      });
    });
  }

  /* ---------- 卧推凳 ---------- */
  function buildBench(m, g) {
    var sm = steelMat(), rm = rubberMat();
    g.add(rbox(0.94, 0.16, 2.25, rm, 0, 0.61, 0, 0.05));
    g.add(rbox(0.94, 0.13, 0.56, rm, 0, 0.80, -1.0, 0.04));
    [-0.40, 0.40].forEach(function (x) {
      [-0.85, 0.85].forEach(function (z) {
        g.add(tube(0.05, 0.55, sm, x, 0.28, z, 'y'));
      });
    });
    g.add(tube(0.04, 1.0, sm, 0, 0.06, -0.85, 'x'));
    g.add(tube(0.04, 1.0, sm, 0, 0.06, 0.85, 'x'));
    g.add(tube(0.05, 2.0, sm, -0.68, 1.05, 0, 'z'));
    g.add(tube(0.05, 2.0, sm, 0.68, 1.05, 0, 'z'));
    g.add(tube(0.035, 2.1, sm, 0, 1.34, -1.0, 'x'));
    [-0.94, -1.08, 0.94, 1.08].forEach(function (x, i) {
      g.add(disc(i % 2 === 0 ? 0.28 : 0.22, 0.06, sm, x, 1.34, -1.0, 'x'));
    });
    g.add(rbox(0.18, 0.06, 0.10, sm, -0.68, 1.22, 0.9, 0.02));
    g.add(rbox(0.18, 0.06, 0.10, sm, 0.68, 1.22, 0.9, 0.02));
    g.add(rbox(0.22, 0.05, 0.14, glowMat(0x00E5FF), 0, 0.69, 1.0, 0.02));
  }

  function boxOn(g, w, h, d, mat, x, y, z) {
    var m = meshBox(w, h, d, mat, x, y, z, true, true); g.add(m); return m;
  }

  /* ---------- 哑铃架 ---------- */
  function buildDumbbell(m, g) {
    var sm = steelMat(), dm = darkMat();
    g.add(rbox(2.5, 0.22, 0.95, dm, 0, 0.11, 0, 0.04));
    [[-1.1, -0.42], [-1.1, 0.42], [1.1, -0.42], [1.1, 0.42]].forEach(function (p) {
      g.add(tube(0.06, 1.02, sm, p[0], 0.62, p[1], 'y'));
    });
    g.add(tube(0.04, 2.38, sm, 0, 1.10, -0.42, 'x'));
    g.add(tube(0.04, 2.38, sm, 0, 1.10, 0.42, 'x'));
    for (var i = 0; i < 6; i++) {
      var x = -1.0 + i * 0.4;
      g.add(tube(0.045, 0.42, sm, x, 0.96, -0.42, 'x'));
      g.add(tube(0.045, 0.42, sm, x, 0.96, 0.42, 'x'));
      [ -0.30, 0.30 ].forEach(function (dx, j) {
        g.add(disc(j === 0 ? 0.13 : 0.11, 0.085, sm, x + dx, 0.96, -0.42, 'x'));
        g.add(disc(j === 0 ? 0.13 : 0.11, 0.085, sm, x + dx, 0.96, 0.42, 'x'));
      });
    }
    g.add(rbox(0.92, 0.05, 0.12, glowMat(0x7CFF3D), 0, 0.33, 0.47, 0.02));
    /* 顶部小标牌 */
    var t = canvasTex(512, 96, function (gg, w, h) {
      gg.fillStyle = 'rgba(5,12,17,0.9)'; gg.fillRect(0, 0, w, h);
      gg.fillStyle = '#93F2DA'; gg.font = '600 38px "Consolas",monospace'; gg.textAlign = 'center'; gg.textBaseline = 'middle';
      gg.fillText('5 – 50 KG', w / 2, h / 2);
    });
    var sign = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.36), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
    sign.position.set(0, 1.52, 0.18); g.add(sign);
    var sign2 = sign.clone(); sign2.rotation.y = Math.PI; sign2.position.z = -0.18; g.add(sign2);
  }

  /* ---------- 动感单车 ---------- */
  function buildBike(m, g) {
    var sm = steelMat(), rm = rubberMat(), dm = darkMat();
    g.add(tube(0.055, 2.0, sm, 0, 0.42, 0, 'z'));
    g.add(tube(0.06, 1.0, sm, 0, 0.82, -0.5, 'y'));
    g.add(tube(0.05, 0.8, sm, 0, 0.78, 0.55, 'y'));
    g.add(tube(0.05, 0.9, sm, 0, 1.32, -0.55, 'x'));
    g.add(rbox(0.34, 0.08, 0.06, rm, -0.45, 1.32, -0.55, 0.02));
    g.add(rbox(0.34, 0.08, 0.06, rm, 0.45, 1.32, -0.55, 0.02));
    g.add(rbox(0.44, 0.10, 0.58, rm, 0, 1.12, 0.60, 0.04));
    g.add(rbox(0.16, 0.10, 0.9, rm, 0, 0.05, 0.95, 0.04));
    g.add(rbox(0.16, 0.10, 0.9, rm, 0, 0.05, -0.95, 0.04));
    /* 飞轮 */
    var wheel = new THREE.Group();
    var rim = new THREE.Mesh(new THREE.TorusGeometry(0.50, 0.055, 12, 40), sm);
    wheel.add(rim);
    var hub = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.14, 20), sm);
    hub.rotation.z = Math.PI / 2; wheel.add(hub);
    for (var i = 0; i < 5; i++) {
      var sp = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.035, 0.035), sm);
      sp.rotation.z = Math.PI / 2 + i * Math.PI / 5; wheel.add(sp);
    }
    wheel.position.set(0, 0.62, 0.62); wheel.rotation.y = Math.PI / 2;
    wheel.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    g.add(wheel);
    /* 曲柄 */
    g.add(tube(0.03, 0.34, sm, 0.16, 0.40, 0.28, 'x'));
    g.add(rbox(0.10, 0.05, 0.28, sm, 0.20, 0.37, 0.28, 0.02));
    g.add(rbox(0.10, 0.05, 0.28, sm, -0.20, 0.37, 0.28, 0.02));
    var screen = makeConsole(m, 0.56, 0.28, 'RIDE'); screen.position.set(0, 1.30, -0.425); screen.rotation.x = -0.22; g.add(screen);
    g.add(rbox(0.18, 0.13, 0.05, glowMat(0x00E5FF), 0, 1.24, -0.60, 0.02));
    m.anim = m.anim || {};
    m.anim.wheel = wheel;
  }

  var BUILDERS = { treadmill: buildTreadmill, rack: buildRack, bench: buildBench, dumbbell: buildDumbbell, bike: buildBike };


  /* ---------- 实例化器械 ---------- */
  machines.forEach(function (m) {
    var g = new THREE.Group();
    BUILDERS[m.type](m, g);
    g.position.set(m.x, 0, m.z);
    g.rotation.y = m.rot;
    g.userData.machine = m;
    m.group = g;
    m.meshes = [];
    m.anim = m.anim || {};
    g.traverse(function (o) {
      if (o.isMesh) {
        o.userData.machine = m;
        m.meshes.push(o);
        if (o.material && o.material.emissive) {
          o.userData._e = o.material.emissive.getHex();
          o.userData._ei = o.material.emissiveIntensity !== undefined ? o.material.emissiveIntensity : 1;
        }
      }
    });
    scene.add(g);
    pickables.push(g);
    meshes4pick.push(g);
  });

  /* ---------- 跑步机上的训练者（已移除，仅保留器械） ---------- */

  /* 单车区补一台静态备用车，让右侧阵列更完整（不参与数据绑定） */
  (function spareBike() {
    var dummy = { id: 'BK-S1', name: '备用单车', type: 'bike', x: 13, z: 7.0, rot: -Math.PI / 2, status: 'idle', user: '空闲', load: 0, hr: 0, reps: '—' };
    var g = new THREE.Group();
    buildBike(dummy, g);
    g.position.set(dummy.x, 0, dummy.z);
    g.rotation.y = dummy.rot;
    g.userData.machine = null;
    scene.add(g);
  })();

  /* ---------- 前台 / 绿植 / 工作人员 ---------- */
  (function reception() {
    var g = new THREE.Group();
    g.position.set(-2.6, 0, 13.05);
    var white = new THREE.MeshStandardMaterial({ color: 0xd7e0e3, metalness: 0.25, roughness: 0.45 });
    var dark = new THREE.MeshStandardMaterial({ color: 0x0b1116, metalness: 0.7, roughness: 0.35 });
    g.add(addBox(g, 3.6, 1.02, 0.72, white, 0, 0.51, 0));
    g.add(addBox(g, 3.8, 0.08, 0.86, dark, 0, 1.06, 0));
    g.add(addBox(g, 3.6, 0.60, 0.28, M_PANEL, 0, 1.38, 0.20));
    var logo = canvasTex(768, 192, function (gg, w, h) {
      gg.clearRect(0, 0, w, h);
      gg.fillStyle = 'rgba(4,12,18,0.92)'; roundRect(gg, 2, 2, w - 4, h - 4, 12); gg.fill();
      gg.fillStyle = '#e9fdff'; gg.font = '700 76px "Arial Black","Microsoft YaHei",sans-serif'; gg.textAlign = 'center'; gg.textBaseline = 'middle';
      gg.shadowColor = '#2BF0B4'; gg.shadowBlur = 24; gg.fillText('CHECK-IN', w / 2, h / 2);
    });
    var panel = addPlane(3.3, 0.82, new THREE.MeshBasicMaterial({ map: logo, transparent: true }), 0, 0.68, -0.365);
    panel.rotation.y = Math.PI; g.add(panel);
    var mon = addBox(g, 0.52, 0.34, 0.05, dark, 1.05, 1.28, 0.05);
    mon.rotation.x = -0.18; g.add(mon);
    var monScreen = addPlane(0.45, 0.28, new THREE.MeshBasicMaterial({ map: canvasTex(256, 160, function (gg, w, h) {
      gg.fillStyle = '#07121a'; gg.fillRect(0, 0, w, h);
      gg.fillStyle = '#2BF0B4'; gg.font = '700 28px "Consolas",monospace'; gg.fillText('FIT-TWIN', 16, 40);
      gg.fillStyle = '#6BFFD0'; gg.font = '700 46px "Consolas",monospace'; gg.fillText('A-01', 16, 100);
      gg.fillStyle = '#5C7A75'; gg.font = '400 16px "Consolas",monospace'; gg.fillText('FRONT DESK / ONLINE', 16, 132);
    }) }), 1.05, 1.315, 0.078); monScreen.rotation.x = -0.18; g.add(monScreen);
    scene.add(g);
  })();

  function plant(x, z) {
    var g = new THREE.Group(); g.position.set(x, 0, z);
    var pot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.55, 14), new THREE.MeshStandardMaterial({ color: 0x1a2025, roughness: 0.75, metalness: 0.2 }));
    pot.position.y = 0.275; pot.castShadow = true; g.add(pot);
    var trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 1.05, 8), new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 0.9 }));
    trunk.position.y = 1.02; g.add(trunk);
    var leafMat = new THREE.MeshStandardMaterial({ color: 0x183b2a, roughness: 0.85, metalness: 0.02 });
    for (var i = 0; i < 5; i++) {
      var leaf = new THREE.Mesh(new THREE.SphereGeometry(rand(0.34, 0.48), 10, 8), leafMat);
      leaf.position.set(rand(-0.32, 0.32), 1.42 + rand(-0.10, 0.30), rand(-0.25, 0.25));
      leaf.scale.y = 0.72; leaf.castShadow = true; g.add(leaf);
    }
    scene.add(g);
  }
  /* 场馆角落留白，避免卡通植物抢镜 */

  /* ---------- 功能训练区（低矮道具，避免遮挡视线） ---------- */
  (function functionalZone() {
    var matMat = new THREE.MeshStandardMaterial({ color: 0x050a08, roughness: 0.99, metalness: 0.0, envMapIntensity: 0.05 });
    var mat = addPlane(2.9, 3.8, matMat, 3.4, 0.012, 1.7, -Math.PI / 2, 0, 0);
    mat.receiveShadow = true; scene.add(mat);
    var lineMat = new THREE.MeshBasicMaterial({ color: 0x1e5a4c, transparent: true, opacity: 0.22 });
    [[3.4, -0.22, 2.9, 0.03], [3.4, 3.62, 2.9, 0.03], [1.96, 1.7, 0.03, 3.8], [4.84, 1.7, 0.03, 3.8]].forEach(function (p) {
      scene.add(addBox(scene, p[2], 0.012, p[3], lineMat, p[0], 0.022, p[1], false));
    });

    var sm = steelMat(), dm = darkMat();
    /* 壶铃 */
    [[2.75, 1.1, 0.17], [3.15, 1.4, 0.14], [2.85, 1.8, 0.20], [3.35, 1.95, 0.12]].forEach(function (k) {
      var bell = new THREE.Mesh(new THREE.SphereGeometry(k[2], 14, 10), dm);
      bell.position.set(k[0], k[2] + 0.02, k[1]); bell.scale.y = 1.15; bell.castShadow = true; scene.add(bell);
      var handle = new THREE.Mesh(new THREE.TorusGeometry(k[2] * 0.58, 0.022, 8, 18), sm);
      handle.position.set(k[0], k[2] * 2.25, k[1]); handle.castShadow = true; scene.add(handle);
    });
    /* 划船机 */
    var rower = new THREE.Group();
    rower.position.set(4.6, 0, 5.0); rower.rotation.y = -0.22;
    rower.add(rbox(0.36, 0.12, 2.7, dm, 0, 0.26, 0, 0.04));
    rower.add(rbox(0.44, 0.10, 0.42, new THREE.MeshStandardMaterial({ color: 0x0c1013, roughness: 0.8 }), 0, 0.37, 0.35, 0.04));
    var fly = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.16, 24), dm);
    fly.rotation.z = Math.PI / 2; fly.position.set(0, 0.40, -1.12); fly.castShadow = true; rower.add(fly);
    rower.add(tube(0.035, 0.44, sm, 0, 0.46, -0.62, 'y'));
    rower.add(tube(0.025, 0.34, sm, -0.20, 0.78, -1.22, 'z'));
    rower.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    scene.add(rower);
    /* 拉伸垫 + 跳箱 */
    var stretch = addPlane(1.1, 2.0, new THREE.MeshStandardMaterial({ color: 0x0b141c, roughness: 0.92 }), 3.1, 0.018, 4.2, -Math.PI / 2, 0, 0);
    stretch.receiveShadow = true; scene.add(stretch);
    scene.add(addBox(scene, 0.6, 0.5, 0.6, dm, 6.0, 0.25, 1.0, true));
    floorText('FUNCTIONAL', '功能训练区', 4.5, 5.1, 3.6, 1.5, 'rgba(120,220,190,0.45)', 0.16);
  })();

  /* 器械指示灯 / 地面状态环 */
  var ringGeo = new THREE.RingGeometry(0.94, 1.0, 64);
  ringGeo.rotateX(-Math.PI / 2);
  machines.forEach(function (m, i) {
    var color = m.status === 'running' ? 0x2ed9ff : (m.status === 'alarm' ? 0xff4b2f : 0x2b6678);
    var mat = new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    var ring = new THREE.Mesh(ringGeo, mat);
    var size = m.type === 'treadmill' ? 2.1 : (m.type === 'rack' ? 1.9 : (m.type === 'dumbbell' ? 1.5 : 1.15));
    ring.scale.setScalar(size);
    ring.position.set(m.x, 0.045, m.z);
    ring.userData.phase = i * 0.8;
    ring.userData.status = m.status;
    scene.add(ring);
    m.ring = ring;
    if (m.status === 'alarm') {
      var beacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSpriteTex(0xff5a36), color: 0xffffff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
      beacon.position.set(m.x, 2.95, m.z);
      beacon.scale.set(0.75, 0.75, 1);
      scene.add(beacon);
      m.beacon = beacon;
    }
  });

  function glowSpriteTex(color) {
    return canvasTex(128, 128, function (g, w, h) {
      var c = new THREE.Color(color);
      var hex = 'rgba(' + Math.round(c.r * 255) + ',' + Math.round(c.g * 255) + ',' + Math.round(c.b * 255) + ',';
      var rg = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      rg.addColorStop(0, hex + '1)');
      rg.addColorStop(0.25, hex + '0.55)');
      rg.addColorStop(1, hex + '0)');
      g.fillStyle = rg; g.fillRect(0, 0, w, h);
    });
  }

  var selRing = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.02, 72),
    new THREE.MeshBasicMaterial({ color: 0x7CFF3D, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  selRing.geometry.rotateX(-Math.PI / 2);
  selRing.visible = false;
  scene.add(selRing);

  /* ---------- 区域标签 ---------- */
  function zoneSprite(zno, title, sub, x, y, z, w) {
    var t = canvasTex(640, 176, function (g, cw, ch) {
      g.clearRect(0, 0, cw, ch);
      g.fillStyle = 'rgba(3,10,16,0.54)'; roundRect(g, 6, 14, cw - 12, ch - 28, 8); g.fill();
      g.strokeStyle = 'rgba(43,240,178,0.26)'; g.lineWidth = 1.5; roundRect(g, 6, 14, cw - 12, ch - 28, 8); g.stroke();
      g.fillStyle = '#2BF0B4'; g.fillRect(6, 14, 3, ch - 28);
      g.fillStyle = 'rgba(126,216,196,0.9)'; g.font = '600 19px "Consolas",monospace'; g.fillText(zno, 24, 47);
      g.fillStyle = '#F2FDFF'; g.font = '600 44px "Microsoft YaHei",sans-serif'; g.fillText(title, 24, 100);
      g.fillStyle = 'rgba(120,162,150,0.9)'; g.font = '500 17px "Consolas",monospace'; g.fillText(sub, 24, 138);
    });
    var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: true }));
    sp.position.set(x, y, z);
    sp.scale.set(w, w * 0.275, 1);
    scene.add(sp);
    return sp;
  }
  zoneSprite('ZONE 01 / CARDIO', '有氧训练区', '04 TREADMILLS · LIVE', -18, 3.55, 0.5, 4.8);

  /* ---------- 右墙品牌霓虹 ---------- */
  (function rightNeon() {
    var t = canvasTex(2048, 512, function (g, w, h) {
      g.clearRect(0, 0, w, h);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.shadowColor = '#2BF0B4'; g.shadowBlur = 48;
      g.fillStyle = 'rgba(214,250,255,0.95)';
      g.font = '800 226px "Arial Black","Microsoft YaHei",sans-serif';
      g.fillText('FIT-TWIN', w / 2, 222);
      g.shadowBlur = 16;
      g.fillStyle = 'rgba(107,255,208,0.85)';
      g.font = '500 42px "Consolas",monospace';
      g.fillText('DIGITAL TWIN ARENA  ·  A-01', w / 2, 382);
      g.shadowBlur = 0;
      g.strokeStyle = 'rgba(43,240,178,0.5)'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(w / 2 - 400, 334); g.lineTo(w / 2 + 400, 334); g.stroke();
    });
    var mat = new THREE.MeshBasicMaterial({ map: t, transparent: true, fog: false, depthWrite: false });
    var m = addPlane(15, 3.75, mat, RX - 0.14, 4.85, 0.5, 0, -Math.PI / 2, 0);
    scene.add(m);
    scene.add(addBox(scene, 0.04, 0.03, 13.6, M_CYAN, RX - 0.22, 2.72, 0.5, false));
    scene.add(addBox(scene, 0.04, 0.03, 13.6, M_CYAN, RX - 0.22, 6.98, 0.5, false));
  })();

  /* 右墙单车区竖版海报 */
  (function sidePoster() {
    var t = canvasTex(512, 640, function (g, w, h) {
      g.fillStyle = '#081018'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(43,240,178,0.35)'; g.lineWidth = 3; g.strokeRect(14, 14, w - 28, h - 28);
      g.fillStyle = 'rgba(43,240,178,0.55)'; g.font = '500 18px "Consolas",monospace';
      g.fillText('FIT-TWIN / CYCLE ZONE', 34, 54);
      g.strokeStyle = 'rgba(43,240,178,0.18)'; g.beginPath(); g.moveTo(34, 72); g.lineTo(w - 34, 72); g.stroke();
      g.fillStyle = 'rgba(214,250,255,0.94)'; g.font = '800 230px "Arial Black","Microsoft YaHei",sans-serif'; g.textAlign = 'center';
      g.fillText('04', w / 2, 300);
      g.fillStyle = '#6BFFD0'; g.font = '600 42px "Consolas",monospace';
      g.fillText('CYCLE', w / 2, 388);
      g.fillStyle = 'rgba(196,232,218,0.82)'; g.font = '500 38px "Microsoft YaHei",sans-serif';
      g.fillText('单车 · 耐力', w / 2, 450);
      g.fillStyle = 'rgba(43,240,178,0.35)'; g.fillRect(80, 494, w - 160, 2);
      g.fillStyle = 'rgba(100,147,134,0.75)'; g.font = '400 16px "Consolas",monospace';
      g.fillText('A-01  ·  CARDIO SERIES', w / 2, 536);
    });
    var frame = addBox(scene, 0.07, 4.0, 3.2, M_PANEL, RX - 0.10, 3.55, 10.6, false);
    frame.receiveShadow = false;
    var p = addPlane(3.0, 3.8, new THREE.MeshBasicMaterial({ map: t }), RX - 0.155, 3.55, 10.6, 0, -Math.PI / 2, 0);
    scene.add(p);
    scene.add(addBox(scene, 0.03, 0.03, 3.4, M_CYAN, RX - 0.19, 5.62, 10.6, false));
  })();

  /* ---------- 后墙右侧训练海报 ---------- */
  function wallPoster(no, en, cn, x) {
    var t = canvasTex(512, 640, function (g, w, h) {
      g.fillStyle = '#081018'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(43,240,178,0.35)'; g.lineWidth = 3; g.strokeRect(14, 14, w - 28, h - 28);
      g.fillStyle = 'rgba(43,240,178,0.55)'; g.font = '500 19px "Consolas",monospace';
      g.fillText('FIT-TWIN / TRAINING ZONE', 34, 56);
      g.strokeStyle = 'rgba(43,240,178,0.18)'; g.beginPath(); g.moveTo(34, 74); g.lineTo(w - 34, 74); g.stroke();
      g.fillStyle = 'rgba(214,250,255,0.94)'; g.font = '800 250px "Arial Black","Microsoft YaHei",sans-serif'; g.textAlign = 'center';
      g.fillText(no, w / 2, 315);
      g.fillStyle = '#6BFFD0'; g.font = '600 44px "Consolas",monospace';
      g.fillText(en, w / 2, 402);
      g.fillStyle = 'rgba(196,232,218,0.8)'; g.font = '500 40px "Microsoft YaHei",sans-serif';
      g.fillText(cn, w / 2, 466);
      g.fillStyle = 'rgba(43,240,178,0.35)'; g.fillRect(80, 510, w - 160, 2);
      g.fillStyle = 'rgba(100,147,134,0.75)'; g.font = '400 17px "Consolas",monospace';
      g.fillText('A-01  ·  CONDITIONING', w / 2, 552);
    });
    var frame = addBox(scene, 3.15, 3.95, 0.07, M_PANEL, x, 3.62, -RZ + 0.13, false);
    frame.receiveShadow = false;
    var p = addPlane(2.95, 3.72, new THREE.MeshBasicMaterial({ map: t }), x, 3.62, -RZ + 0.175, 0, 0, 0);
    scene.add(p);
    return p;
  }
  wallPoster('01', 'POWER', '力量 · 爆发', -15.2);
  wallPoster('02', 'ENDURANCE', '耐力 · 心肺', -10.6);
  scene.add(addBox(scene, 8.6, 0.03, 0.04, M_CYAN, -12.9, 5.92, -RZ + 0.22, false));

  /* ---------- 前墙训练宣言墙 ---------- */
  (function frontMural() {
    var t = canvasTex(2048, 640, function (g, w, h) {
      g.fillStyle = '#071018'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(43,240,178,0.10)'; g.lineWidth = 1;
      for (var x = 0; x < w; x += 96) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
      for (var y = 0; y < h; y += 96) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
      g.fillStyle = 'rgba(43,240,178,0.55)'; g.font = '500 26px "Consolas",monospace';
      g.fillText('FIT-TWIN / TRAINING PHILOSOPHY', 52, 66);
      g.textAlign = 'right'; g.fillStyle = 'rgba(107,255,208,0.65)';
      g.fillText('EST. 2026  ·  A-01', w - 52, 66);
      g.textAlign = 'left';
      g.fillStyle = 'rgba(238,252,255,0.95)';
      g.font = '800 132px "Arial Black","Microsoft YaHei",sans-serif';
      g.fillText('TRAIN', 52, 244);
      g.fillStyle = 'rgba(43,240,178,0.88)';
      g.fillText('RECOVER', 52, 386);
      g.fillStyle = 'rgba(107,255,208,0.86)';
      g.fillText('REPEAT', 52, 528);
      g.fillStyle = 'rgba(120,162,150,0.75)'; g.font = '500 30px "Microsoft YaHei",sans-serif';
      g.fillText('训练 · 恢复 · 重复   /   用数据看见每一次进步', 58, 596);
      g.strokeStyle = 'rgba(43,240,178,0.55)'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(52, 556); g.lineTo(w - 52, 556); g.stroke();
    });
    var frame = addBox(scene, 11.6, 3.9, 0.08, M_PANEL, -1.5, 4.05, RZ - 0.13, false);
    frame.receiveShadow = false;
    var p = addPlane(11.2, 3.5, new THREE.MeshBasicMaterial({ map: t }), -1.5, 4.05, RZ - 0.175, 0, Math.PI, 0);
    scene.add(p);
    scene.add(addBox(scene, 0.03, 3.0, 0.03, M_CYAN, -7.1, 4.05, RZ - 0.22, false));
    scene.add(addBox(scene, 0.03, 3.0, 0.03, M_CYAN, 4.1, 4.05, RZ - 0.22, false));
  })();

  /* ---------- 后墙数据巨幕 ---------- */
  var screenCanvas = document.createElement('canvas');
  screenCanvas.width = 1280; screenCanvas.height = 512;
  var screenCtx = screenCanvas.getContext('2d');
  var screenTex = new THREE.CanvasTexture(screenCanvas);
  screenTex.encoding = THREE.sRGBEncoding;
  screenTex.anisotropy = maxAniso;
  var screenMat = new THREE.MeshBasicMaterial({ map: screenTex, fog: false });
  var screenMesh = addPlane(11.0, 4.4, screenMat, 0, 4.85, -RZ + 0.20, 0, 0, 0);
  scene.add(screenMesh);
  /* 边框 */
  scene.add(addBox(scene, 11.7, 0.18, 0.16, M_PANEL, 0, 7.12, -RZ + 0.16, false));
  scene.add(addBox(scene, 11.7, 0.18, 0.16, M_PANEL, 0, 2.58, -RZ + 0.16, false));
  scene.add(addBox(scene, 0.18, 4.7, 0.16, M_PANEL, -5.7, 4.85, -RZ + 0.16, false));
  scene.add(addBox(scene, 0.18, 4.7, 0.16, M_PANEL, 5.7, 4.85, -RZ + 0.16, false));
  scene.add(addBox(scene, 0.03, 4.3, 0.03, M_CYAN, -5.58, 4.85, -RZ + 0.30, false));
  scene.add(addBox(scene, 0.03, 4.3, 0.03, M_CYAN, 5.58, 4.85, -RZ + 0.30, false));
  var scanBar = addPlane(10.6, 0.045, new THREE.MeshBasicMaterial({ color: 0x65f4ff, transparent: true, opacity: 0.36, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 3.0, -RZ + 0.28, 0, 0, 0);
  scene.add(scanBar);

  /* ---------- 悬浮尘埃 ---------- */
  var dustCount = 360;
  var dustPos = new Float32Array(dustCount * 3);
  var dustVel = [];
  for (var di = 0; di < dustCount; di++) {
    dustPos[di * 3] = rand(-21, 21);
    dustPos[di * 3 + 1] = rand(0.3, 7.0);
    dustPos[di * 3 + 2] = rand(-14, 14);
    dustVel.push({ x: rand(-0.03, 0.03), y: rand(0.02, 0.08), z: rand(-0.03, 0.03) });
  }
  var dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  var dustMat = new THREE.PointsMaterial({ color: 0x9fdcff, size: 0.045, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true });
  var dust = new THREE.Points(dustGeo, dustMat);
  scene.add(dust);

  /* ---------- 数据 ---------- */
  var STATUS_TXT = { running: '运行中 RUNNING', idle: '空闲 IDLE', alarm: '告警 ALARM' };
  var stats = { occ: 0, members: 0, volume: 0, hr: 0, run: 0, idle: 0, alarm: 0 };

  function computeStats() {
    var P = window.FT_P, FT = window.FitTwin;
    var pct = 0, sess = 0, vol = 0, rec = 0, doneN = 0, todoN = 0;
    if (P) {
      var sg = P.session(), pg = P.sessionProgress(sg);
      pct = pg.pct;
      doneN = sg ? sg.items.filter(function (x) { return x.done.length >= x.sets; }).length : 0;
      todoN = sg ? sg.items.length - doneN : 0;
      var wk = P.weeklyVolume(1)[0] || { vol: 0, sessions: 0 };
      sess = wk.sessions; vol = wk.vol;
      rec = P.allPR().length;
    }
    if (FT && FT.recovery) {
      var rv = FT.recovery();
      if (rv && !rec) rec = P ? P.allPR().length : 0;
    }
    return { occ: pct, members: sess, volume: vol, hr: rec, run: doneN, idle: todoN, alarm: rec };
  }

  function refreshStats() {
    /* 仅 3D 训练室实例化 tpl-stage：#m-occ 等节点在其他视图不存在，
       定时器或历史订阅触发时直接跳过，避免访问 null 抛 TypeError */
    var elOcc = document.getElementById('m-occ');
    if (!elOcc) return;
    stats = computeStats();
    var occ = clamp(stats.occ, 0, 100);
    elOcc.innerHTML = occ + '<i>%</i>';
    var elBarOcc = document.getElementById('bar-occ'); if (elBarOcc) elBarOcc.style.width = occ + '%';
    var elMembers = document.getElementById('m-members'); if (elMembers) elMembers.innerHTML = stats.members + '<i>次</i>';
    var elVolume = document.getElementById('m-volume');
    if (elVolume) elVolume.innerHTML = (stats.volume >= 1000 ? (stats.volume / 1000).toFixed(1) : stats.volume) + '<i>' + (stats.volume >= 1000 ? 't' : 'kg') + '</i>';
    var elHr = document.getElementById('m-hr'); if (elHr) elHr.innerHTML = stats.hr + '<i>个</i>';
    var elBarHr = document.getElementById('bar-hr'); if (elBarHr) elBarHr.style.width = Math.min(100, stats.hr * 12) + '%';
    var elRun = document.getElementById('d-run'); if (elRun) elRun.textContent = stats.run;
    var elIdle = document.getElementById('d-idle'); if (elIdle) elIdle.textContent = stats.idle;
    var elAlarm = document.getElementById('d-alarm'); if (elAlarm) elAlarm.textContent = stats.alarm;
    var elOnline = document.getElementById('m-online'); if (elOnline) elOnline.textContent = stats.run;
    var co = document.getElementById('cine-online'); if (co) co.textContent = stats.members;
    if (selected) fillDetail(selected);
    drawScreen(stats);
  }

  /* ---------- 器械数据实时同步 ----------
     从真实数据源（今日训练记录 + 场内人流 + 器械 IoT 网关）推导每台器械的
     使用状态 / 负载 / 心率 / 次数，并同步驱动场景可视化（状态环、告警灯、屏幕、动画速度）。
     数据源优先服务端（/api/state），无后端时回退 localStorage 与按时段模拟。 */
  var MACHINE_SPORT = {
    treadmill: '跑步',   /* 跑步机 */
    bike: '骑行',        /* 动感单车 / 椭圆机 */
    rack: '力量训练',    /* 深蹲架 */
    bench: '力量训练',   /* 卧推凳 */
    dumbbell: '力量训练' /* 哑铃架 */
  };
  var RING_COLOR = { running: 0x2ed9ff, alarm: 0xff4b2f, idle: 0x2b6678 };

  function syncMachines() {
    /* 同上：3D 场景节点不存在时不做无意义刷新 */
    if (!document.getElementById('scene')) return;
    var FT = window.FitTwin;
    var today = FT && FT.full ? FT.full(new Date()) : null;
    var recs = (FT && FT.records) ? FT.records() : [];
    var todayRecs = recs.filter(function (r) { return !today || r.d === today; });

    /* 今日各运动类型聚合：{ sport: { count, dur, rpe, vol } } */
    var agg = {};
    todayRecs.forEach(function (r) {
      var k = r.sport || '其他';
      if (!agg[k]) agg[k] = { count: 0, dur: 0, rpe: 0, vol: 0 };
      agg[k].count++;
      agg[k].dur += r.dur || 0;
      agg[k].rpe += r.rpe || 0;
      agg[k].vol += r.vol || 0;
    });

    /* 器械 IoT 网关在线状态（离线 → 告警） */
    var gateways = {};
    var gOffline = false;
    try {
      var devs = (FT && FT.deviceList) ? FT.deviceList() : [];
      devs.forEach(function (d) {
        if (d.type === '器械 IoT') {
          gateways[d.id] = d.status;
          if (d.status === 'offline') gOffline = true;
        }
      });
    } catch (e) {}

    /* 场内人流：分区占用，用于决定"使用中"器械规模 */
    var visits = null;
    try { visits = (FT && FT.visits) ? FT.visits() : null; } catch (e) {}

    machines.forEach(function (m, i) {
      var sport = MACHINE_SPORT[m.type] || '力量训练';
      var a = agg[sport];
      var wasStatus = m.status;

      if (a && a.count > 0) {
        /* 该类器械今日有训练记录 → 使用中，负载/心率/次数由记录推导 */
        var avgRpe = a.rpe / a.count;
        m.status = 'running';
        m.user = '使用中';
        m.load = clamp(0.45 + (a.vol / (a.count * 1200)) + (avgRpe - 6) * 0.06, 0.28, 0.97);
        m.hr = Math.round(clamp(112 + avgRpe * 8 + (i % 3) * 4, 96, 184));
        if (m.type === 'treadmill') m.reps = (a.dur / 10).toFixed(1) + ' km';
        else if (m.type === 'bike') m.reps = (a.dur / 8).toFixed(1) + ' km';
        else if (m.type === 'dumbbell') m.reps = (a.count * 16) + ' 次';
        else m.reps = (a.count * 8) + ' 组';
      } else {
        /* 无今日记录 → 空闲 */
        m.status = 'idle';
        m.user = '空闲';
        m.load = 0;
        m.hr = 0;
        m.reps = '—';
      }

      /* 器械 IoT 网关离线 → 该区器械标记告警（覆盖 running/idle） */
      if (gOffline && m.status === 'running') {
        m.status = 'alarm';
        m.user = '告警 · 网关离线';
      }

      /* 同步状态环颜色 */
      if (m.ring) {
        m.ring.material.color.setHex(RING_COLOR[m.status] || RING_COLOR.idle);
        m.ring.userData.status = m.status;
      }

      /* 同步告警灯（仅 alarm 显示） */
      if (m.status === 'alarm' && !m.beacon) {
        var beacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSpriteTex(0xff5a36), color: 0xffffff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
        beacon.position.set(m.x, 2.95, m.z);
        beacon.scale.set(0.75, 0.75, 1);
        scene.add(beacon);
        m.beacon = beacon;
      } else if (m.status !== 'alarm' && m.beacon) {
        scene.remove(m.beacon);
        if (m.beacon.material && m.beacon.material.map) m.beacon.material.map.dispose();
        m.beacon = null;
      }

      /* 同步器械屏幕（心率 / 负载 / 状态色） */
      if (wasStatus !== m.status || m.status === 'running') redrawConsole(m);

      /* 顶部状态灯（深蹲架等 build 阶段按 status 上色，这里仅对存在的刷新） */
      if (m.statusLight) m.statusLight.material.color.setHex(m.status === 'alarm' ? 0xFF5A36 : (m.status === 'running' ? 0x7CFF3D : 0x33424a));
    });

    /* 若当前选中器械，刷新右侧详情 */
    if (selected) fillDetail(selected);
  }

  function fillDetail(m) {
    document.getElementById('dt-id').textContent = 'DEVICE / ' + m.id;
    document.getElementById('dt-name').textContent = m.name;
    document.getElementById('dt-status').textContent = STATUS_TXT[m.status] || m.status;
    document.getElementById('dt-user').textContent = m.user;
    document.getElementById('dt-load').textContent = Math.round(m.load * 100) + ' %';
    document.getElementById('dt-hr').textContent = m.hr ? m.hr + ' bpm' : '—';
    document.getElementById('dt-reps').textContent = m.reps;
    fillActs(m);
  }

  /* 器械对应动作 / 目标肌群 / 使用注意事项
     · 对应动作：动作库 equipTags ∩ 器械类别 equipTags（见 static/js/muscle-link.js）
     · 目标肌群：动作库 muscles + 肌群库 plan.exercises[].libId 反查；高亮坐标取肌群库 region
     · 使用注意事项：器械库 note + 动作库常见错误
     · 使用情况：训练记录（本机 SQLite）近 30 天真实次数与最佳 e1RM
     以上数据均来自动作库 / 器械库 / 肌群库，本页面不写死器械与动作关系。 */
  var dtActId = null;   /* 器械详情内当前展开的动作；null 表示按整台器械统计 */

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function catLabelOf(type) {
    var ML = window.FT_MLINK;
    var c = (ML && ML.catOf) ? ML.catOf(type) : null;
    return c ? (c.name + ' · ' + (c.zone || '')) : '通用训练区';
  }

  function fillActs(m) {
    var P = window.FT_P, ML = window.FT_MLINK;
    var box = document.getElementById('dt-acts');
    var use = document.getElementById('dt-usage');
    var catLabel = catLabelOf(m.type);
    var list = (ML && ML.actionsOfCat) ? ML.actionsOfCat(m.type) : [];
    var since = P && P.daysAgo ? P.daysAgo(30) : '';
    var actHtml = '', useHtml = '', total = 0, lastAll = '';

    list.forEach(function (a) {
      var h = (P && P.historyOf) ? P.historyOf(a.id).filter(function (x) { return !since || x.date >= since; }) : [];
      var meta, best = 0;
      if (h.length) {
        total += h.length;
        h.forEach(function (x) { var e = P.bestE1 ? P.bestE1(x) : 0; if (e > best) best = e; });
        if (h[h.length - 1].date > lastAll) lastAll = h[h.length - 1].date;
        meta = '近 30 天 ' + h.length + ' 次' + (best ? ' · 最佳 e1RM ' + best.toFixed(1) + ' kg' : '');
      } else {
        meta = '近 30 天无记录';
      }
      actHtml += '<button type="button" class="dt-act' + (dtActId === a.id ? ' on' : '') + '" data-act="' + esc(a.id) + '">' +
                 '<b>' + esc(a.name) + ' <em>' + esc(a.part) + ' · ' + esc(a.mode) + '</em></b>' +
                 '<span>' + esc(meta) + '</span></button>';
    });
    if (!actHtml) {
      actHtml = '<div class="dt-empty">' + esc(catLabel) + '不承担力量动作，用于热身与心肺区间训练。</div>';
    }

    useHtml = '<div class="dt-u"><span>器械类别</span><b>' + esc(catLabel) + '</b></div>';
    if (list.length) {
      useHtml += '<div class="dt-u"><span>关联动作</span><b>' + list.length + ' 个</b></div>' +
                 '<div class="dt-u"><span>近 30 天累计</span><b>' + total + ' 次' + (lastAll ? ' · 最近 ' + lastAll.slice(5) : '') + '</b></div>';
    }
    useHtml += '<div class="dt-u"><span>当前状态</span><b>' + esc(m.status === 'running' ? '正在使用' : (STATUS_TXT[m.status] || m.status)) + '</b></div>';

    if (box) {
      box.innerHTML = actHtml;
      Array.prototype.forEach.call(box.querySelectorAll('.dt-act'), function (btn) {
        btn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          var id = btn.getAttribute('data-act');
          dtActId = (dtActId === id) ? null : id;   /* 再次点击取消，回到整台器械 */
          fillActs(m);
        });
      });
    }
    if (use) use.innerHTML = useHtml;

    var src = document.getElementById('dt-acts-src');
    if (src) src.textContent = '取自动作库 · ' + list.length + ' 个';
    fillMuscleBlock(m);
  }

  /* 目标肌群 + 使用注意事项（随「整台器械 / 单个动作」切换） */
  function fillMuscleBlock(m) {
    var ML = window.FT_MLINK;
    var musBox = document.getElementById('dt-muscles');
    var cauBox = document.getElementById('dt-caution');
    if (!ML) return;

    var act = dtActId ? ML.action(dtActId) : null;
    var ids = dtActId ? ML.muscleIdsOfAction(dtActId) : ML.muscleIdsOfCat(m.type);
    var cau = dtActId ? ML.cautionOfAction(dtActId) : ML.cautionOfCat(m.type);

    var html = '';
    ids.main.forEach(function (id) {
      html += '<button type="button" class="mus-chip main" data-mid="' + esc(id) + '">' + esc(ML.muscleName(id)) + ' · 主要</button>';
    });
    ids.sub.forEach(function (id) {
      html += '<button type="button" class="mus-chip" data-mid="' + esc(id) + '">' + esc(ML.muscleName(id)) + '</button>';
    });
    if (!html) html = '<div class="dt-empty">该类器械以心肺训练为主，无力量目标肌群。</div>';
    else html += '<div class="mus-hint">点击肌群可跳到肌肉图谱查看状态与计划</div>';

    var cauHtml = '';
    cau.forEach(function (t) { cauHtml += '<div class="dt-cau">' + esc(t) + '</div>'; });
    if (!cauHtml) cauHtml = '<div class="dt-empty">暂无注意事项。</div>';

    if (musBox) {
      musBox.innerHTML = html;
      Array.prototype.forEach.call(musBox.querySelectorAll('.mus-chip'), function (chip) {
        chip.addEventListener('click', function (ev) {
          ev.stopPropagation();
          try { sessionStorage.setItem('fittwin_muscle_focus', chip.getAttribute('data-mid')); } catch (e) {}
          setStatus('已定位 ' + chip.textContent + ' · 正在打开肌肉图谱');
          location.hash = '#muscle';
        });
      });
    }
    if (cauBox) cauBox.innerHTML = cauHtml;

    var msrc = document.getElementById('dt-mus-src');
    if (msrc) msrc.textContent = act ? ('动作：' + act.name) : '取自肌群库';
    var csrc = document.getElementById('dt-cau-src');
    if (csrc) csrc.textContent = act ? ('动作：' + act.name) : '取自器械库';

    /* 器械风险 + 动作禁忌（文案取自 FT_SAFETY，不在页面写死） */
    fillSafety(m, act);

    /* 人体小窗跟随高亮 */
    if (window.FT_HOLO) {
      window.FT_HOLO.highlight(ids.main, {
        sub: ids.sub,
        label: act ? (act.name + ' · 目标肌群') : (catLabelOf(m.type) + ' · 可训练肌群'),
        emptyText: '该类器械不承担力量动作，无目标肌群'
      });
      setHoloShow(true);
    }
  }

  /* 器械风险（按器械标签取 FT_SAFETY.EQ）+ 动作禁忌/风险（按动作 id 取 FT_SAFETY.EX） */
  function fillSafety(m, act) {
    var box = document.getElementById('dt-risk');
    if (!box) return;
    var src = document.getElementById('dt-risk-src');
    var S = window.FT_SAFETY;
    if (!S) {
      box.innerHTML = '<div class="dt-empty">安全文案数据源未加载</div>';
      if (src) src.textContent = '未加载';
      return;
    }
    var html = '';
    if (act) {
      var info = S.ex(act.id);
      if (info) {
        html += '<div class="dt-risk-row taboo"><b>禁忌人群 · ' + esc(act.name) + '</b><p>' + esc(info.taboo) + '</p></div>';
        html += '<div class="dt-risk-row risk"><b>常见风险 · ' + esc(act.name) + '</b><p>' + esc(info.risk) + '</p></div>';
      }
    }
    var tags = eqTagsOf(m && m.type);
    tags.forEach(function (tag) {
      var t = S.eq(tag);
      if (t) html += '<div class="dt-risk-row eq"><b>器械风险 · ' + esc(tag) + '</b><p>' + esc(t) + '</p></div>';
    });
    if (!html) html = '<div class="dt-empty">该类器械暂无单独安全条目。</div>';
    box.innerHTML = html;
    if (src) src.textContent = act ? ('安全库 · 器械 + 动作：' + act.name) : '取自安全库';
  }

  /* 器械类别 → 安全库器械标签（equipment.js 的 equipTags） */
  function eqTagsOf(type) {
    var cfg = window.FT_EQUIP_CONFIG;
    var c = cfg && cfg.cats ? cfg.cats[type] : null;
    return (c && c.equipTags) ? c.equipTags.slice() : [];
  }

  /* 人体肌群小窗显隐：有器械选中或训练台动作时显示，避免空窗遮挡 3D 场景 */
  function setHoloShow(on) {
    var el = document.getElementById('mh');
    if (el) el.classList.toggle('show', !!on);
  }

  /* 动作库/肌肉配置异步就绪后，刷新当前选中器械的联动信息 */
  function refreshLinkData() {
    if (selected) fillActs(selected);
    else { stageActId = ''; syncStageAction(); }   /* 数据就绪后强制重算，避免缓存住空结果 */
  }

  /* 训练台（今日训练页）选中动作 → 3D 训练室肌群跟随高亮。
     训练台点击动作时把动作 id 写入 fittwin_cur_action，本页读取后高亮其目标肌群；
     已选中器械时以器械详情为准，取消选中后回落到训练台动作。 */
  var stageActId = '';

  function curStageAction() {
    try { return localStorage.getItem('fittwin_cur_action') || ''; } catch (e) { return ''; }
  }

  function syncStageAction() {
    var ML = window.FT_MLINK, HOLO = window.FT_HOLO, P = window.FT_P;
    if (!ML || !HOLO) return;
    if (selected) return;                  /* 器械详情优先 */
    var id = curStageAction();
    if (!id) { HOLO.clear(); stageActId = ''; setHoloShow(false); return; }
    var dbm = ML.db ? ML.db() : null;
    if (!dbm || !Object.keys(dbm).length) return;   /* 动作库未就绪：留给 load 回调刷新，避免提前判空漏高亮 */
    if (id === stageActId) return;
    var act = ML.action(id);
    var nm = act ? act.name : (P && P.exName ? P.exName(id) : id);
    if (!act && !(P && P.ex && P.ex(id))) { HOLO.clear(); stageActId = ''; setHoloShow(false); return; }
    var ids = ML.muscleIdsOfAction(id);
    stageActId = id;
    var holoReady = HOLO.isReady ? HOLO.isReady() : true;
    HOLO.highlight(ids.main, {
      sub: ids.sub,
      label: '训练台当前动作：' + nm,
      emptyText: '该动作在肌群库中暂无对应高亮区域'
    });
    setHoloShow(true);
    if (!holoReady) {
      /* 小窗模型重新加载期间先给出可读反馈，就绪后自动切换到“已高亮” */
      var mn = document.getElementById('mh-name');
      if (mn) mn.textContent = '训练台当前动作：' + nm;
      var mt = document.getElementById('mh-tip');
      if (mt) mt.textContent = '目标肌群高亮加载中…';
      setStatus('训练台当前动作：' + nm + ' · 目标肌群高亮加载中…');
      (function waitHolo(n) {
        if (window.FT_HOLO && window.FT_HOLO.isReady && window.FT_HOLO.isReady()) {
          if (stageActId === id && !selected) setStatus('训练台当前动作：' + nm + ' · 目标肌群已高亮');
          return;
        }
        if (n <= 0) return;
        setTimeout(function () { waitHolo(n - 1); }, 400);
      })(30);
      return;
    }
    setStatus('训练台当前动作：' + nm + ' · 目标肌群已高亮');
  }

  function tickClock() {
    var d = new Date();
    function p(n) { return (n < 10 ? '0' : '') + n; }
    var s = p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
    var a = document.getElementById('m-clock'); if (a) a.textContent = s;
    var b = document.getElementById('cine-clock'); if (b) b.textContent = s;
  }

  /* ---------- 数据巨幕绘制 ---------- */
  function drawScreen(s) {
    if (!screenCtx || !screenTex) return;
    var g = screenCtx, W = 1280, H = 512;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.textAlign = 'left'; g.shadowBlur = 0;
    var bg = g.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#061018'); bg.addColorStop(0.55, '#07141d'); bg.addColorStop(1, '#040b11');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    /* 网格 */
    g.strokeStyle = 'rgba(43,240,178,0.055)'; g.lineWidth = 1;
    for (var x = 0; x < W; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    for (var y = 0; y < H; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    /* 顶栏 */
    g.fillStyle = 'rgba(43,240,178,0.08)'; g.fillRect(0, 0, W, 76);
    g.strokeStyle = 'rgba(43,240,178,0.34)'; g.beginPath(); g.moveTo(0, 76); g.lineTo(W, 76); g.stroke();
    g.fillStyle = '#93F2DA'; g.font = '600 27px "Consolas","Microsoft YaHei",monospace';
    g.fillText('FIT-TWIN  /  LIVE DIGITAL TWIN', 32, 48);
    g.fillStyle = 'rgba(107,255,208,0.95)'; g.font = '500 20px "Consolas",monospace';
    g.fillText('● ONLINE', 1010, 46);
    g.fillStyle = '#5E8079'; g.font = '400 17px "Consolas",monospace';
    g.fillText('AREA A-01 · 力量 / 有氧', 800, 46);

    /* 左：使用率 */
    g.fillStyle = '#5E8079'; g.font = '500 22px "Consolas","Microsoft YaHei",monospace';
    g.fillText('器械使用率 / OCCUPANCY', 40, 128);
    var occ = s.occ || 0;
    g.fillStyle = '#EAFBFF'; g.font = '800 138px "Arial Black","Consolas",sans-serif';
    g.fillText(String(occ), 36, 264);
    var nw = g.measureText(String(occ)).width;
    g.fillStyle = '#2BF0B4'; g.font = '700 54px "Consolas",monospace'; g.fillText('%', 44 + nw, 258);
    g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(40, 292, 390, 12);
    g.fillStyle = '#2BF0B4'; g.fillRect(40, 292, 390 * occ / 100, 12);
    g.fillStyle = '#6E8A86'; g.font = '400 18px "Consolas",monospace';
    g.fillText('RUNNING ' + s.run + '  ·  IDLE ' + s.idle + '  ·  ALARM ' + s.alarm, 40, 338);

    /* 环形仪表 */
    var cx = 1000, cy = 250, r = 112;
    g.lineWidth = 18; g.strokeStyle = 'rgba(255,255,255,0.08)';
    g.beginPath(); g.arc(cx, cy, r, Math.PI * 0.75, Math.PI * 2.25); g.stroke();
    g.strokeStyle = '#2BF0B4'; g.shadowColor = '#2BF0B4'; g.shadowBlur = 18;
    g.beginPath(); g.arc(cx, cy, r, Math.PI * 0.75, Math.PI * 0.75 + Math.PI * 1.5 * occ / 100); g.stroke();
    g.shadowBlur = 0;
    g.fillStyle = '#EAFBFF'; g.font = '700 54px "Consolas",monospace'; g.textAlign = 'center';
    g.fillText(occ + '%', cx, cy + 8);
    g.fillStyle = '#5E8079'; g.font = '400 17px "Consolas",monospace'; g.textAlign = 'center';
    g.fillText('REAL-TIME LOAD', cx, cy + 44);

    /* 右侧下：本周训练 / PR / 容量 */
    g.textAlign = 'left';
    var cards = [
      ['SESSIONS', s.members + ' 次', 780, 400],
      ['PR', s.hr + ' 个', 940, 400],
      ['VOLUME', (s.volume >= 1000 ? (s.volume / 1000).toFixed(1) + ' t' : s.volume + ' kg'), 1100, 400]
    ];
    cards.forEach(function (c) {
      g.fillStyle = 'rgba(43,240,178,0.05)'; g.fillRect(c[2], 370, 140, 88);
      g.strokeStyle = 'rgba(43,240,178,0.16)'; g.strokeRect(c[2], 370, 140, 88);
      g.fillStyle = '#5E8079'; g.font = '400 13px "Consolas",monospace'; g.fillText(c[0], c[2] + 12, 394);
      g.fillStyle = '#D9FBFF'; g.font = '600 24px "Consolas","Microsoft YaHei",monospace'; g.fillText(c[1], c[2] + 12, 432);
    });
    /* 底栏 */
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 470, W, 42);
    g.fillStyle = '#476663'; g.font = '400 15px "Consolas",monospace';
    g.fillText('LOCAL DATA · 30s SYNC · MY TRAINING DESK', 32, 497);
    g.textAlign = 'right'; g.fillStyle = 'rgba(43,240,178,0.65)';
    g.fillText('MY TRAINING DESK  ·  PERSONAL BUILD', W - 32, 497);
    screenTex.needsUpdate = true;
  }

  /* ---------- 相机与控制 ---------- */
  var orbit = { theta: Math.PI / 2 - 0.18, phi: 1.26, radius: 13.8, target: new THREE.Vector3(0, 1.6, -1.5) };
  var tourActive = true;
  var mode = 'tour';
  var savedOrbit = null;
  var flight = null;
  var currentLook = new THREE.Vector3(0, 1.6, -1.5);
  var selected = null;
  var hoverMachine = null;
  var lastInteract = performance.now();
  var cinema = false;

  var walk = {
    t: 0, speed: 1.0, dist: 0, eye: 1.68,
    yaw: 0, pitch: 0, lookTouched: 0,
    focus: null, curve: null, length: 1
  };

  var pathPts = [
    new THREE.Vector3(-12, 1.68, 11.2),
    new THREE.Vector3(-12, 1.68, 8.2),
    new THREE.Vector3(-12, 1.72, 2.4),
    new THREE.Vector3(-12, 1.72, -4.0),
    new THREE.Vector3(-12, 1.72, -9.1),
    new THREE.Vector3(-9.4, 1.68, -10.4),
    new THREE.Vector3(-3.8, 1.68, -10.6),
    new THREE.Vector3(1.2, 1.68, -10.4),
    new THREE.Vector3(8.6, 1.68, -9.0),
    new THREE.Vector3(7.2, 1.68, -5.0),
    new THREE.Vector3(6.9, 1.68, 0.4),
    new THREE.Vector3(6.9, 1.68, 6.1),
    new THREE.Vector3(6.9, 1.68, 9.6),
    new THREE.Vector3(7.5, 1.68, 11.8),
    new THREE.Vector3(4.2, 1.68, 12.1),
    new THREE.Vector3(-1.8, 1.72, 12.2),
    new THREE.Vector3(-7.0, 1.72, 12.5),
    new THREE.Vector3(-10.4, 1.72, 13.2)
  ];
  walk.curve = new THREE.CatmullRomCurve3(pathPts, true, 'catmullrom', 0.38);
  walk.length = Math.max(1, walk.curve.getLength());

  var POIS = [
    { t: 0.018, pos: new THREE.Vector3(0, 4.25, -14.6), w: 0.042 },
    { t: 0.165, pos: new THREE.Vector3(-17.8, 1.40, -8.5), w: 0.042 },
    { t: 0.300, pos: new THREE.Vector3(-7.0, 1.55, -2.0), w: 0.044 },
    { t: 0.430, pos: new THREE.Vector3(0, 2.35, -13.0), w: 0.038 },
    { t: 0.640, pos: new THREE.Vector3(13.4, 1.60, 8.5), w: 0.050 },
    { t: 0.900, pos: new THREE.Vector3(-12.0, 2.60, 14.5), w: 0.042 }
  ];

  function orbitPose() {
    var sp = Math.sin(orbit.phi);
    var pos = new THREE.Vector3(
      orbit.target.x + orbit.radius * sp * Math.cos(orbit.theta),
      orbit.target.y + orbit.radius * Math.cos(orbit.phi),
      orbit.target.z + orbit.radius * sp * Math.sin(orbit.theta)
    );
    pos.x = clamp(pos.x, -RX + 1.2, RX - 1.2);
    pos.z = clamp(pos.z, -RZ + 1.2, RZ - 1.2);
    pos.y = clamp(pos.y, 2.1, CEIL - 0.5);
    return { pos: pos, look: orbit.target.clone() };
  }

  function pathPose(t) {
    t = ((t % 1) + 1) % 1;
    var p = walk.curve.getPointAt(t).clone();
    var tan = walk.curve.getTangentAt(t).normalize();
    p.y = walk.eye;
    var dir = tan.clone();
    var best = 0, bestPos = null;
    for (var i = 0; i < POIS.length; i++) {
      var d = circleDist(t, POIS[i].t);
      if (d < POIS[i].w) {
        var w = smooth(1 - d / POIS[i].w);
        if (w > best) { best = w; bestPos = POIS[i].pos; }
      }
    }
    if (bestPos) {
      var tmp = bestPos.clone().sub(p).normalize();
      dir.lerp(tmp, best * 0.82).normalize();
    }
    if (walk.focus) {
      var fp = new THREE.Vector3(walk.focus.x, 1.18, walk.focus.z);
      var fd = fp.sub(p).normalize();
      dir.lerp(fd, 0.72).normalize();
    }
    var baseYaw = Math.atan2(dir.x, dir.z);
    var basePitch = Math.asin(clamp(dir.y, -1, 1));
    var yaw = baseYaw + walk.yaw;
    var pitch = clamp(basePitch + walk.pitch, -0.95, 0.95);
    var cosP = Math.cos(pitch);
    var look = new THREE.Vector3(
      p.x + Math.sin(yaw) * cosP * 10,
      p.y + Math.sin(pitch) * 10,
      p.z + Math.cos(yaw) * cosP * 10
    );
    /* 步行呼吸感 */
    p.y += Math.sin(walk.dist * 2.6) * 0.024 + Math.sin(walk.dist * 0.8) * 0.008;
    /* 轻微横向摆动 */
    p.x += Math.cos(yaw) * Math.sin(walk.dist * 1.3) * 0.035;
    p.z += -Math.sin(yaw) * Math.sin(walk.dist * 1.3) * 0.035;
    return { pos: p, look: look, yaw: yaw };
  }

  function flyTo(pos, look, dur, nextMode, done, fov) {
    flight = {
      fromPos: camera.position.clone(),
      fromLook: currentLook.clone(),
      toPos: pos.clone(),
      toLook: look.clone(),
      fromFov: camera.fov,
      toFov: fov || 52,
      start: performance.now(),
      dur: Math.max(0.2, dur), next: nextMode, done: done || null
    };
    mode = 'flight';
    setButtons(nextMode);
  }

  function updateFlight() {
    if (!flight) return;
    var e = easeInOut(clamp((performance.now() - flight.start) / (flight.dur * 1000), 0, 1));
    camera.position.lerpVectors(flight.fromPos, flight.toPos, e);
    currentLook.lerpVectors(flight.fromLook, flight.toLook, e);
    camera.fov = flight.fromFov + (flight.toFov - flight.fromFov) * e;
    camera.updateProjectionMatrix();
    camera.lookAt(currentLook);
    if (e >= 1) {
      var f = flight; flight = null;
      mode = f.next;
      if (mode === 'walk') { walk.t = 0.0001; walk.dist = 0; setStatus('3D 视角 · 自动漫游中 · 拖动画面环视 / 滚轮调整视线'); }
      if (mode === 'tour') { tourActive = true; }
      setButtons(mode);
      if (f.done) f.done();
    }
  }

  function updateOrbit(dt) {
    if (tourActive) orbit.theta += dt * 0.016;
    if (!tourActive && mode === 'tour' && performance.now() - lastInteract > 9000) {
      tourActive = true; setButtons('tour');
    }
    var pose = orbitPose();
    camera.position.lerp(pose.pos, damp(2.4, dt));
    currentLook.lerp(pose.look, damp(2.8, dt));
    camera.lookAt(currentLook);
    if (Math.abs(camera.fov - 52) > 0.01) {
      camera.fov += (52 - camera.fov) * damp(3, dt);
      camera.updateProjectionMatrix();
    }
  }

  function updateWalk(dt) {
    var speed = walk.focus ? 0.34 : walk.speed;
    walk.dist += speed * dt;
    walk.t = (walk.t + speed * dt / walk.length) % 1;
    var pose = pathPose(walk.t);
    camera.position.lerp(pose.pos, damp(7.5, dt));
    currentLook.lerp(pose.look, damp(5.2, dt));
    camera.lookAt(currentLook);
    if (Math.abs(camera.fov - 60) > 0.01) {
      camera.fov += (60 - camera.fov) * damp(3, dt);
      camera.updateProjectionMatrix();
    }
    if (!dragging && performance.now() - walk.lookTouched > 2600) {
      walk.yaw *= Math.exp(-1.1 * dt);
      walk.pitch *= Math.exp(-1.1 * dt);
    }
    updateCinemaHUD();
  }

  function updateClose() {
    camera.lookAt(currentLook);
  }

  /* ---------- 键盘 / 指针 ---------- */
  var dragging = false, movedPx = 0, lastX = 0, lastY = 0;

  function raycastAt(cx, cy) {
    var r = canvas.getBoundingClientRect();
    var pointer = new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    var hits = raycaster.intersectObjects(pickables, true);
    for (var i = 0; i < hits.length; i++) {
      var m = hits[i].object.userData.machine;
      if (m) return m;
    }
    return null;
  }
  var raycaster = new THREE.Raycaster();

  on(canvas, 'pointerdown', function (e) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    dragging = true; movedPx = 0; lastX = e.clientX; lastY = e.clientY;
    lastInteract = performance.now();
    if (mode === 'tour') { tourActive = false; setButtons(null); }
    if (canvas.setPointerCapture) { try { canvas.setPointerCapture(e.pointerId); } catch (err) {} }
  });

  on(window, 'pointermove', function (e) {
    if (!dragging) return;
    var dx = e.clientX - lastX, dy = e.clientY - lastY;
    movedPx += Math.abs(dx) + Math.abs(dy);
    lastX = e.clientX; lastY = e.clientY;
    lastInteract = performance.now();
    if (mode === 'walk') {
      walk.yaw -= dx * 0.0034;
      walk.pitch = clamp(walk.pitch - dy * 0.0026, -0.62, 0.62);
      walk.lookTouched = performance.now();
      var ret = document.getElementById('cine-reticle');
      if (ret) ret.style.opacity = '0.15';
    } else if (mode === 'tour' || mode === 'orbit') {
      orbit.theta -= dx * 0.005;
      orbit.phi = clamp(orbit.phi - dy * 0.004, 1.16, 1.48);
    }
  });

  on(window, 'pointerup', function (e) {
    if (dragging && movedPx < 7) {
      var m = raycastAt(e.clientX, e.clientY);
      if (m) {
        selectMachine(m);
      } else if (mode === 'close') {
        clearSelection();
        var pose = orbitPose();
        flyTo(pose.pos, pose.look, 1.3, 'tour', function () { tourActive = true; }, 52);
      } else {
        clearSelection();
      }
    }
    dragging = false;
    var ret = document.getElementById('cine-reticle');
    if (ret) ret.style.opacity = '';
  });

  on(canvas, 'wheel', function (e) {
    e.preventDefault();
    lastInteract = performance.now();
    if (mode === 'walk') {
      walk.eye = clamp(walk.eye + e.deltaY * 0.0009, 1.38, 2.25);
    } else if (mode === 'tour' || mode === 'orbit') {
      tourActive = false;
      orbit.radius = clamp(orbit.radius + e.deltaY * 0.006, 8.2, 13.8);
    }
  }, { passive: false });

  on(window, 'keydown', function (e) {
    if (e.key === 'Escape') {
      if (cinema) { exitWalk(); }
      else if (selected) { clearSelection(); }
    }
    if (e.key === '3' && !cinema && mode !== 'flight') enterWalk();
  });

  /* ---------- 悬浮标签 ---------- */
  var hoverTag = document.getElementById('hover-tag');
  var tag3d = document.getElementById('tag3d');
  var hoverTimer = 0;
  on(canvas, 'pointermove', function (e) {
    if (dragging || mode === 'flight') return;
    var now = performance.now();
    if (now - hoverTimer < 90) return;
    hoverTimer = now;
    if (e.pointerType === 'touch') return;
    var m = raycastAt(e.clientX, e.clientY);
    if (m !== hoverMachine) {
      hoverMachine = m;
      if (!m || (selected && m === selected)) {
        hoverTag.classList.remove('show');
      } else {
        hoverTag.innerHTML = '<b>' + m.name + '</b><span><i>' + m.id + '</i> · ' + (STATUS_TXT[m.status] || m.status) + '</span>';
        hoverTag.classList.add('show');
      }
    }
    if (hoverMachine && (!selected || hoverMachine !== selected)) positionTag(hoverTag, hoverMachine, 2.75);
  });
  on(canvas, 'pointerleave', function () {
    hoverMachine = null; hoverTag.classList.remove('show');
  });

  function positionTag(el, m, y) {
    if (!el) return;
    var p = new THREE.Vector3(m.x, y, m.z);
    camera.updateMatrixWorld();
    p.project(camera);
    if (p.z > 1 || p.z < -1) { el.classList.remove('show'); return; }
    var x = (p.x * 0.5 + 0.5) * VW();
    var yy = (-p.y * 0.5 + 0.5) * VH();
    if (x < 60 || x > VW() - 60 || yy < 30 || yy > VH() - 30) { el.classList.remove('show'); return; }
    el.style.left = x + 'px';
    el.style.top = (yy - 10) + 'px';
  }

  /* ---------- 选中 / 高亮 ---------- */
  function highlight(m, on) {
    if (!m) return;
    m.meshes.forEach(function (mesh) {
      var mat = mesh.material;
      if (!mat || !mat.emissive) return;
      if (on) {
        mat.emissive.setHex(0x001216);
        mat.emissiveIntensity = 0.24;
      } else {
        mat.emissive.setHex(mesh.userData._e !== undefined ? mesh.userData._e : 0x000000);
        mat.emissiveIntensity = mesh.userData._ei !== undefined ? mesh.userData._ei : 1;
      }
    });
  }

  function selectMachine(m, opts) {
    if (!m) return;
    if (selected && selected !== m) highlight(selected, false);
    selected = m;
    dtActId = null;                 /* 换器械时回到整台器械视角 */
    highlight(m, true);
    fillDetail(m);
    document.getElementById('detail').classList.add('show');
    tag3d.innerHTML = '<b>' + m.name + '</b><span><i>' + m.id + '</i> · LOAD ' + Math.round(m.load * 100) + '% · ' + (STATUS_TXT[m.status] || m.status) + '</span>';
    tag3d.classList.add('show');
    selRing.visible = true;
    var size = m.type === 'treadmill' ? 2.3 : (m.type === 'rack' ? 2.1 : 1.7);
    selRing.position.set(m.x, 0.055, m.z);
    selRing.scale.setScalar(size);
    if (mode === 'walk') { walk.focus = m; }
    hoverTag.classList.remove('show');
    setStatus('已选中 ' + m.name + '（' + m.id + '）· 实时数据已同步');
    var shouldFly = (opts && opts.fly) || mode === 'close';
    if (shouldFly && mode !== 'walk' && mode !== 'flight') {
      var pose = focusPose(m);
      flyTo(pose.pos, pose.look, 1.35, 'close', null, 50);
    }
  }

  function focusPose(m) {
    var toCenter = new THREE.Vector3(-m.x, 0, -m.z);
    if (toCenter.lengthSq() < 0.2) toCenter.set(0, 0, 1);
    toCenter.normalize();
    var perp = new THREE.Vector3(-toCenter.z, 0, toCenter.x).multiplyScalar(1.6);
    var pos = new THREE.Vector3(m.x, 2.15, m.z).add(toCenter.multiplyScalar(6.0)).add(perp);
    pos.x = clamp(pos.x, -RX + 1.3, RX - 1.3);
    pos.z = clamp(pos.z, -RZ + 1.3, RZ - 1.3);
    pos.y = clamp(pos.y, 1.4, 4.5);
    var look = new THREE.Vector3(m.x, 1.22, m.z);
    return { pos: pos, look: look };
  }

  function clearSelection() {
    if (selected) highlight(selected, false);
    selected = null;
    dtActId = null;
    document.getElementById('detail').classList.remove('show');
    tag3d.classList.remove('show');
    selRing.visible = false;
    walk.focus = null;
    stageActId = '';                /* 回到训练台动作 / 清空高亮 */
    syncStageAction();
  }

  document.getElementById('dt-close').addEventListener('click', function () {
    var wasClose = mode === 'close';
    clearSelection();
    if (wasClose) {
      var pose = orbitPose();
      flyTo(pose.pos, pose.look, 1.3, 'tour', function () { tourActive = true; }, 52);
    }
  });

  /* ---------- 沉浸模式 ---------- */
  function enterCinema() {
    if (cinema) return;
    cinema = true;
    document.body.classList.add('ft-cinema');
    setTimeout(resize, 40);
  }
  function exitCinema() {
    if (!cinema) return;
    cinema = false;
    document.body.classList.remove('ft-cinema');
    setTimeout(resize, 40);
  }

  function enterWalk() {
    if (mode === 'walk' || flight) return;
    savedOrbit = { theta: orbit.theta, phi: orbit.phi, radius: orbit.radius, target: orbit.target.clone() };
    clearSelection();
    enterCinema();
    walk.t = 0.0001; walk.dist = 0; walk.eye = 1.68;
    walk.yaw = 0; walk.pitch = 0; walk.focus = null; walk.lookTouched = 0;
    var pose = pathPose(0.0001);
    flyTo(pose.pos, pose.look, 2.7, 'walk', function () {
      tourActive = false;
      updateCinemaHUD(true);
      setStatus('3D 视角已开启 · 拖动画面环视 · 滚轮调整视线高度 · ESC 退出');
    }, 60);
    setButtons('walk');
    setStatus('正在进入 3D 视角…');
  }

  function exitWalk() {
    if (mode !== 'walk' && !(flight && flight.next === 'walk')) return;
    var pose = orbitPose();
    if (savedOrbit) {
      orbit.theta = savedOrbit.theta; orbit.phi = savedOrbit.phi; orbit.radius = savedOrbit.radius; orbit.target.copy(savedOrbit.target);
      pose = orbitPose();
    }
    clearSelection();
    flyTo(pose.pos, pose.look, 1.7, 'tour', function () {
      exitCinema();
      tourActive = true;
      setButtons('tour');
      setStatus('已退出 3D 视角 · 返回总览巡演');
    }, 52);
    setStatus('正在退出 3D 视角…');
  }

  function resetOrbit() {
    orbit.theta = Math.PI / 2 - 0.18;
    orbit.phi = 1.26;
    orbit.radius = 13.8;
    orbit.target.set(0, 1.6, -1.5);
    tourActive = true;
  }

  function startTour() {
    if (flight) return;
    if (mode === 'walk') { exitWalk(); return; }
    if (mode === 'close') {
      var pose = orbitPose();
      clearSelection();
      flyTo(pose.pos, pose.look, 1.3, 'tour', function () { tourActive = true; }, 52);
      return;
    }
    tourActive = true;
    setButtons('tour');
    setStatus('自动巡演已启动 · 缓慢环视全场');
  }

  function resetView() {
    if (flight) return;
    clearSelection();
    resetOrbit();
    if (mode === 'walk') { savedOrbit = null; exitWalk(); return; }
    var pose = orbitPose();
    flyTo(pose.pos, pose.look, 1.4, 'tour', function () {
      tourActive = true;
      setStatus('视角已重置 · 全景总览');
    }, 52);
    setStatus('正在重置视角…');
  }

  /* ---------- 按钮 ---------- */
  var buttons = Array.prototype.slice.call(document.querySelectorAll('#toolbar button'));
  function setButtons(active) {
    buttons.forEach(function (b) {
      var want = b.getAttribute('data-mode');
      var on = want === active || (active === 'orbit' && want === 'tour');
      b.classList.toggle('on', on);
    });
    var cam = document.getElementById('s-cam');
    if (cam) {
      cam.textContent = active === 'walk' ? 'FPV' : (active === 'close' ? 'FOCUS' : (active === 'tour' || active === 'orbit' ? 'AUTO' : (active === 'flight' ? 'MOVE' : 'ORBIT')));
    }
  }

  buttons.forEach(function (b) {
    b.addEventListener('click', function () {
      var m = b.getAttribute('data-mode');
      if (m === 'walk') enterWalk();
      else if (m === 'tour') startTour();
      else if (m === 'close') {
        var target = selected || machines.filter(function (x) { return x.status === 'running'; })[0] || machines[0];
        selectMachine(target, { fly: true });
      } else if (m === 'reset') resetView();
    });
  });

  document.getElementById('cine-exit').addEventListener('click', exitWalk);
  /* 轨迹节点：快速跳转到对应巡游段 */
  Array.prototype.slice.call(document.querySelectorAll('#cine-rail .rail-stops span')).forEach(function (s) {
    s.style.pointerEvents = 'auto';
    s.style.cursor = 'pointer';
    s.addEventListener('click', function () {
      if (mode !== 'walk') return;
      var idx = parseInt(s.getAttribute('data-at'), 10) || 0;
      var targets = [0.018, 0.17, 0.36, 0.66, 0.87];
      walk.t = targets[idx] || 0;
      walk.lookTouched = 0; walk.yaw = 0; walk.pitch = 0;
      setStatus('已跳转至巡游节点 ' + (idx + 1));
    });
  });

  /* ---------- 沉浸 HUD ---------- */
  var ZONES = [
    { max: 0.10, no: 'ZONE 01', name: '入口大厅', desc: 'ENTRANCE · 自动漫游中', rail: 0 },
    { max: 0.33, no: 'ZONE 02', name: '有氧训练区', desc: 'CARDIO · 04 台跑步机', rail: 1 },
    { max: 0.56, no: 'ZONE 03', name: '力量训练区', desc: 'STRENGTH · 深蹲架 / 卧推凳', rail: 2 },
    { max: 0.78, no: 'ZONE 04', name: '单车训练区', desc: 'CYCLE · 动感单车 / 椭圆机', rail: 3 },
    { max: 1.01, no: 'ZONE 05', name: '入口回环', desc: 'RETURN · 自由重量区掠影', rail: 4 }
  ];
  var curZone = -1;
  function updateCinemaHUD(force) {
    var t = walk.t;
    var idx = 0;
    for (var i = 0; i < ZONES.length; i++) { if (t <= ZONES[i].max) { idx = i; break; } }
    if (idx !== curZone || force) {
      curZone = idx;
      var z = ZONES[idx];
      var a = document.getElementById('cine-zno'), b = document.getElementById('cine-zone'), c = document.getElementById('cine-zdesc');
      if (a) a.textContent = z.no;
      if (b) b.textContent = z.name;
      if (c) c.textContent = z.desc;
      Array.prototype.slice.call(document.querySelectorAll('#cine-rail .rail-stops span')).forEach(function (s) {
        s.classList.toggle('on', parseInt(s.getAttribute('data-at'), 10) === z.rail);
      });
    }
    var p = document.getElementById('cine-progress');
    if (p) p.style.width = (t * 100).toFixed(2) + '%';
    if (selected) positionTag(tag3d, selected, 2.75); else tag3d.classList.remove('show');
    if (hoverMachine && !selected) positionTag(hoverTag, hoverMachine, 2.75);
  }

  function setStatus(msg) {
    var s = document.getElementById('s-msg');
    if (s) s.textContent = msg;
  }

  /* ---------- 自适应 ---------- */
  var composer = null, bloomPass = null, fxaaPass = null, vigPass = null;
  function buildComposer() {
    if (IS_MOBILE) return; /* 移动端跳过重型后处理，避免 GPU 带不动导致黑屏 */
    if (!THREE.EffectComposer || !THREE.RenderPass || !THREE.UnrealBloomPass || !THREE.ShaderPass) return;
    try {
      composer = new THREE.EffectComposer(renderer);
      composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
      composer.setSize(VW(), VH());
      composer.addPass(new THREE.RenderPass(scene, camera));
      bloomPass = new THREE.UnrealBloomPass(new THREE.Vector2(VW(), VH()), 0.40, 0.55, 0.80);
      composer.addPass(bloomPass);
      vigPass = new THREE.ShaderPass({
        uniforms: {
          tDiffuse: { value: null },
          exposure: { value: 0.98 },
          vig: { value: 0.22 },
          ab: { value: 0.0009 },
          time: { value: 0 },
          resolution: { value: new THREE.Vector2(VW(), VH()) }
        },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: [
          'uniform sampler2D tDiffuse; uniform float exposure; uniform float vig; uniform float ab; uniform float time; uniform vec2 resolution; varying vec2 vUv;',
          'vec3 aces(vec3 x){ float a=2.51,b=0.03,c=2.43,d=0.59,e=0.14; return clamp((x*(a*x+b))/(x*(c*x+d)+e),0.0,1.0); }',
          'float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }',
          'void main(){',
          '  vec2 p = vUv - 0.5;',
          '  vec3 col;',
          '  col.r = texture2D(tDiffuse, vUv + p * ab).r;',
          '  col.g = texture2D(tDiffuse, vUv).g;',
          '  col.b = texture2D(tDiffuse, vUv - p * ab).b;',
          '  col = aces(col * exposure);',
          '  float v = smoothstep(0.92, 0.24, length(p));',
          '  col *= mix(1.0 - vig, 1.0, v);',
          '  float grain = hash(vUv * resolution + time) - 0.5;',
          '  col += grain * 0.012;',
          '  float scan = sin(vUv.y * resolution.y * 1.35) * 0.0035;',
          '  col -= scan;',
          '  gl_FragColor = vec4(pow(max(col, vec3(0.0)), vec3(1.0 / 2.2)), 1.0);',
          '}'
        ].join('\n')
      });
      composer.addPass(vigPass);
      if (THREE.FXAAShader) {
        fxaaPass = new THREE.ShaderPass(THREE.FXAAShader);
        var pr = renderer.getPixelRatio();
        fxaaPass.material.uniforms.resolution.value.set(1 / (VW() * pr), 1 / (VH() * pr));
        composer.addPass(fxaaPass);
      }
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.toneMappingExposure = 1;
    } catch (e) { composer = null; }
  }

  function resize() {
    var w = VW(), h = VH();
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    if (composer) composer.setSize(w, h);
    if (fxaaPass) {
      var pr = renderer.getPixelRatio();
      fxaaPass.material.uniforms.resolution.value.set(1 / (w * pr), 1 / (h * pr));
    }
    if (vigPass) vigPass.material.uniforms.resolution.value.set(w, h);
  }
  on(window, 'resize', resize);

  /* ---------- 场景动画 ---------- */
  function updateScene(dt) {
    /* 跑带 */
    machines.forEach(function (m) {
      /* 器械动画速度随实时负载联动：空闲器械近乎静止，使用中按负荷转动 */
      var liveSpeed = m.status === 'running' ? (0.4 + (m.load || 0) * 3.0) : 0;
      var liveWheel = m.status === 'running' ? (0.2 + (m.load || 0) * 6.0) : 0;
      if (m.anim && m.anim.slats) {
        for (var i = 0; i < m.anim.slats.length; i++) {
          var s = m.anim.slats[i];
          s.position.z += dt * liveSpeed;
          if (s.position.z > 1.62) s.position.z -= 3.1;
        }
      }
      if (m.anim && m.anim.wheel) m.anim.wheel.rotation.x += dt * liveWheel;
      if (m.ring) {
        var pulse = 0.5 + 0.5 * Math.sin(time * (m.status === 'alarm' ? 4.2 : 1.4) + m.ring.userData.phase);
        m.ring.material.opacity = m.status === 'alarm' ? 0.28 + pulse * 0.35 : 0.16 + pulse * 0.16;
      }
      if (m.beacon) {
        var bp = 0.5 + 0.5 * Math.sin(time * 5 + m.ring.userData.phase);
        m.beacon.material.opacity = 0.35 + bp * 0.55;
        m.beacon.scale.setScalar(0.65 + bp * 0.18);
      }
    });

    /* 选中环 */
    if (selected && selRing.visible) {
      var k = 1 + Math.sin(time * 2.6) * 0.045;
      selRing.scale.setScalar((selected.type === 'treadmill' ? 2.3 : (selected.type === 'rack' ? 2.1 : 1.7)) * k);
      selRing.material.opacity = 0.42 + Math.sin(time * 2.6) * 0.14;
      positionTag(tag3d, selected, 2.72);
    }

    /* 天花板灯带轻微呼吸 */
    for (var i = 0; i < warmLights.length; i++) {
      warmLights[i].intensity = 0.82 + Math.sin(time * 0.7 + i * 1.3) * 0.06;
    }
    cy1.intensity = 0.62 + Math.sin(time * 1.1) * 0.08;

    /* 屏幕扫描条 */
    if (scanBar) scanBar.position.y = 2.75 + ((time * 0.22) % 4.10);

    /* 尘埃 */
    var arr = dustGeo.attributes.position.array;
    for (var d = 0; d < dustCount; d++) {
      var v = dustVel[d];
      arr[d * 3] += v.x * dt;
      arr[d * 3 + 1] += v.y * dt;
      arr[d * 3 + 2] += v.z * dt;
      if (arr[d * 3 + 1] > 7.1) { arr[d * 3 + 1] = 0.25; arr[d * 3] = rand(-21, 21); arr[d * 3 + 2] = rand(-14, 14); }
    }
    dustGeo.attributes.position.needsUpdate = true;

    /* 屏幕里的数据每 2.6 秒刷新，扫描线每帧更新 uniform */
    if (vigPass) vigPass.material.uniforms.time.value = time;
  }

  /* ---------- 渲染循环 ---------- */
  var frames = 0, fpsAcc = 0, lowFpsSec = 0, degraded = false;
  function maybeDegrade(fps) {
    if (degraded) return;
    /* 连续 3 秒 FPS<26 判定为 GPU 吃紧：关掉后处理(bloom/FXAA/暗角)、降像素比到 1，
       用画质换流畅。降级不可逆，避免来回抖动。 */
    if (fps < 26) lowFpsSec++; else lowFpsSec = 0;
    if (lowFpsSec >= 3) {
      degraded = true;
      composer = null;
      renderer.setPixelRatio(1);
      resize();
      var sf2 = document.getElementById('s-fps'); if (sf2) sf2.title = '已自动降级画质以保证流畅';
    }
  }
  function loop() {
    if (disposed) return;
    rafId = requestAnimationFrame(loop);
    var dt = Math.min(clock.getDelta(), 0.1);
    time += dt;
    if (mode === 'flight') updateFlight();
    else if (mode === 'walk') updateWalk(dt);
    else if (mode === 'tour' || mode === 'orbit') updateOrbit(dt);
    else if (mode === 'close') updateClose();
    updateScene(dt);
    if (!cinema && selected) positionTag(tag3d, selected, 2.72);
    if (composer) composer.render(); else renderer.render(scene, camera);
    frames++; fpsAcc += dt;
    if (fpsAcc >= 1) {
      var fps = Math.round(frames / fpsAcc);
      var sf = document.getElementById('s-fps'); if (sf) sf.textContent = fps;
      maybeDegrade(fps);
      frames = 0; fpsAcc = 0;
    }
  }


  /* ---------- 初始化 ---------- */
  refreshStats();
  syncMachines();
  tickClock();
  drawScreen(stats);
  /* 句柄留存，供 __FT_DISPOSE 在离开 3D 训练室时清理，避免定时器残留到其他视图 */
  var ivStats = setInterval(refreshStats, 2600);
  var ivSync = setInterval(syncMachines, 5000);
  var ivClock = setInterval(tickClock, 1000);
  /* 训练记录 / 设备数据变化时，即时同步器械状态 */
  if (window.FitTwin) {
    window.FitTwin.on(syncMachines);
    window.FitTwin.on(refreshStats);
  }

  window.__FT_DEBUG = {
    enterWalk: enterWalk,
    exitWalk: exitWalk,
    jump: function (t) {
      if (mode !== 'walk') return false;
      walk.t = clamp(t, 0, 0.999);
      walk.yaw = 0; walk.pitch = 0; walk.lookTouched = 0;
      return true;
    },
    selectById: function (id, fly) {
      var m = machines.filter(function (x) { return x.id === id; })[0];
      if (m) { selectMachine(m, { fly: !!fly }); return true; }
      return false;
    },
    pathAt: function (t) { return walk.curve.getPointAt(clamp(t, 0, 0.999)).toArray(); },
    project: function (x, y, z) { var v = new THREE.Vector3(x, y, z); v.project(camera); return [v.x, v.y, v.z]; },
    state: function () {
      return { mode: mode, cinema: cinema, t: walk.t, pos: camera.position.toArray(), look: currentLook.toArray(), dir: camera.getWorldDirection(new THREE.Vector3()).toArray() };
    }
  };

  buildComposer();
  resize();
  camera.lookAt(currentLook);
  setButtons('tour');
  if (/(?:^|[?&])probe=1(?:&|$)/.test(location.search)) {
    document.title = 'BOOT-OK|machines=' + machines.length;
    return;
  }
  loop();

  var autoWalk = /(?:^|[?&])view=3d(?:&|$)/.test(location.search) || /(?:^|[?&])3d=1(?:&|$)/.test(location.search);
  if (autoWalk) setTimeout(function () { enterWalk(); }, 1100);

  /* 加载态与就绪态互斥：仅当纹理全部完成（或失败）才隐藏 loader，
     期间显示真实进度；不再 setTimeout 定时强关导致「正在构建 / 已加载」同时出现 */
  var loaderDone = false;
  function hideLoader() {
    if (!loader || loaderDone) return;
    loaderDone = true;
    loader.classList.add('hide');
    setStatus('训练空间已就绪 · 器械状态实时同步');
    /* 若训练台已选动作，就绪文案不应覆盖「动作 → 肌群高亮」的联动状态 */
    if (!selected) { stageActId = ''; syncStageAction(); }
  }
  texMgr.onProgress = function (url, loaded, total) {
    if (!loader || loaderDone) return;
    var span = loader.querySelector('span');
    if (span) span.textContent = '正在构建 3D 数字孪生… ' + (total ? Math.round(loaded / total * 100) : 0) + '%';
  };
  texMgr.onLoad = hideLoader;
  texMgr.onError = hideLoader;
  /* 兜底：极端网络下最多等 12s，避免永远卡在加载页 */
  setTimeout(hideLoader, 12000);

  /* ---------- 器械—动作—肌群联动（数据取自动作库 / 器械库 / 肌群库） ---------- */
  if (window.FT_HOLO) {
    window.FT_HOLO.init();
    /* 人体小窗异步就绪后补一次同步，保证「训练台已选动作」进页面就能看到高亮 */
    (function waitHolo(n) {
      if (!window.FT_HOLO) return;
      if (window.FT_HOLO.isReady()) { stageActId = ''; syncStageAction(); return; }
      if (n <= 0) return;
      setTimeout(function () { waitHolo(n - 1); }, 400);
    })(20);
  }
  if (window.FT_MLINK) {
    window.FT_MLINK.load().then(function () { refreshLinkData(); }).catch(function () {});
  }
  /* 训练台切换动作（另一页面写入 localStorage）→ 本页跟随高亮 */
  on(window, 'storage', function (e) {
    if (e.key === 'fittwin_cur_action') { stageActId = ''; syncStageAction(); }
  });
  syncStageAction();

  /* ---------- 回收 ---------- */
  window.__FT_DISPOSE = function () {
    disposed = true;
    if (ivStats) { clearInterval(ivStats); ivStats = null; }
    if (ivSync) { clearInterval(ivSync); ivSync = null; }
    if (ivClock) { clearInterval(ivClock); ivClock = null; }
    if (rafId) cancelAnimationFrame(rafId);
    listeners.forEach(function (l) { l[0].removeEventListener(l[1], l[2], l[3]); });
    listeners.length = 0;
    document.body.classList.remove('ft-cinema');
    if (window.FT_HOLO && window.FT_HOLO.dispose) window.FT_HOLO.dispose();
    if (scene.environment && scene.environment.dispose) scene.environment.dispose();
    var geoSet = {}, matSet = {}, texSet = {};
    scene.traverse(function (o) {
      if (o.geometry && !geoSet[o.geometry.uuid]) { geoSet[o.geometry.uuid] = 1; o.geometry.dispose(); }
      if (o.material) {
        var mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach(function (m) {
          if (!matSet[m.uuid]) {
            matSet[m.uuid] = 1;
            ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap'].forEach(function (k) {
              if (m[k] && !texSet[m[k].uuid]) { texSet[m[k].uuid] = 1; m[k].dispose(); }
            });
            m.dispose();
          }
        });
      }
    });
    if (screenTex) screenTex.dispose();
    if (glowBandTex) glowBandTex.dispose();
    if (poolTex) poolTex.dispose();
    if (cityTex) cityTex.dispose();
    if (composer) {
      try {
        if (composer.renderTarget1) composer.renderTarget1.dispose();
        if (composer.renderTarget2) composer.renderTarget2.dispose();
        if (bloomPass && bloomPass.dispose) bloomPass.dispose();
        composer.passes.length = 0;
      } catch (e) {}
      composer = null;
    }
    renderer.dispose();
  };
})();
