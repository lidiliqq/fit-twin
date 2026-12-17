/*!
 * gifplayer.js — 本地 WebP 动图可控帧率播放器
 * 解决：原生 <img> 播放动图无法调速、源图 180px 被拉伸到 700px 导致模糊
 * 用法：
 *   window.GifPlayer.show('static/exercises/videos/0043-qXTaZnJ.webp');
 *   window.GifPlayer.setSpeed(0.5);   // 0.25 / 0.5 / 0.75 / 1 / 1.5 / 2
 *   window.GifPlayer.hide();
 */
(function () {
  'use strict';

  var MAX_UPSCALE = 2;      // 最大放大倍数（相对源图），超过即变模糊
  var DPR_CAP = 2;          // 画布备份像素上限倍率
  var CACHE_LIMIT = 4;      // 最多缓存 4 组帧序列

  var state = {
    url: null,
    frames: null,      // [{ image: VideoFrame, dur: ms }]
    w: 180,
    h: 180,
    idx: 0,
    speed: 1,          // 默认 1x：1 秒/帧（约为原生播放观感的一半）
    paused: false,
    acc: 0,
    lastTs: 0,
    raf: 0,
    ready: false,
    native: false      // 回退到原生 <img> 播放
  };

  var cache = new Map();   // url -> { frames, w, h }
  var el = {};             // DOM 引用
  var currentToken = 0;

  function $(id) { return document.getElementById(id); }

  function pickEls() {
    el.wrap = $('demo-gif-wrap');
    el.canvas = $('demo-gif-canvas');
    el.img = $('demo-gif');
    el.bar = $('vp-speed');
    el.hint = $('vp-speed-hint');
    el.meta = $('vp-speed-meta');
    if (el.canvas && !el.ctx) el.ctx = el.canvas.getContext('2d', { alpha: true });
  }

  /* ---------------- 解码 ---------------- */
  function decode(url) {
    if (cache.has(url)) {
      var hit = cache.get(url);
      cache.delete(url); cache.set(url, hit);   // LRU 提权
      return Promise.resolve(hit);
    }
    if (typeof window.ImageDecoder !== 'function') return Promise.resolve(null);

    return fetch(url, { cache: 'force-cache' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.arrayBuffer();
      })
      .then(function (buf) {
        var dec = new ImageDecoder({ data: buf, type: 'image/webp', preferAnimation: true });
        return dec.tracks.ready.then(function () {
          var track = dec.tracks.selectedTrack;
          var n = (track && track.frameCount) || 1;
          var frames = [];
          var chain = Promise.resolve();
          for (var i = 0; i < n; i++) {
            (function (i) {
              chain = chain.then(function () {
                return dec.decode({ frameIndex: i }).then(function (res) {
                  var img = res.image;
                  var dur = (img.duration || 0) / 1000;   // µs -> ms
                  if (!dur || dur <= 0) dur = 1000;         // 文件未写延迟时按 1s/帧
                  if (dur < 20) dur = 20;                   // 防止浏览器把极小延迟压到 0
                  frames.push({ image: img, dur: dur });
                });
              });
            })(i);
          }
          return chain.then(function () {
            var item = { frames: frames, w: frames[0].image.displayWidth, h: frames[0].image.displayHeight };
            cache.set(url, item);
            if (cache.size > CACHE_LIMIT) {
              var oldestKey = cache.keys().next().value;
              var old = cache.get(oldestKey);
              cache.delete(oldestKey);
              if (old && old !== item) old.frames.forEach(function (f) { try { f.image.close(); } catch (e) {} });
            }
            return item;
          });
        });
      })
      .catch(function () { return null; });
  }

  /* ---------------- 尺寸：限制在源尺寸 MAX_UPSCALE 倍以内 ---------------- */
  function fitCanvas() {
    if (!el.canvas || !el.wrap) return;
    var box = el.wrap.getBoundingClientRect();
    var availW = Math.max(80, box.width - 8);
    var availH = Math.max(80, box.height - 8);
    var dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
    var capCss = state.w * MAX_UPSCALE;                 // 180 -> 360
    var css = Math.min(availW, availH, capCss);
    el.canvas.style.width = Math.round(css) + 'px';
    el.canvas.style.height = Math.round(css) + 'px';
    el.canvas.width = Math.min(Math.round(css * dpr), state.w * MAX_UPSCALE * DPR_CAP);
    el.canvas.height = el.canvas.width;
    if (el.ctx) el.ctx.imageSmoothingEnabled = true;
    if (el.ctx) el.ctx.imageSmoothingQuality = 'high';
    draw();
  }

  /* ---------------- 绘制 ---------------- */
  function draw() {
    if (!el.ctx || !state.frames || !state.ready) return;
    var f = state.frames[state.idx];
    if (!f) return;
    var cv = el.canvas;
    try {
      el.ctx.clearRect(0, 0, cv.width, cv.height);
      el.ctx.drawImage(f.image, 0, 0, cv.width, cv.height);
    } catch (e) {}
  }

  function updateMeta() {
    if (!el.meta) return;
    if (!state.frames) { el.meta.textContent = ''; return; }
    var total = state.frames.reduce(function (a, f) { return a + f.dur; }, 0);
    var real = total / state.speed;
    el.meta.textContent = '第 ' + (state.idx + 1) + '/' + state.frames.length +
      ' 帧 · 单圈 ' + (real / 1000).toFixed(1) + 's · 源图 ' + state.w + '×' + state.h + 'px';
  }

  /* ---------------- 播放循环（时间驱动，速度可调） ---------------- */
  function tick(ts) {
    if (!state.ready || !state.frames || state.paused) { state.raf = 0; return; }
    if (!state.lastTs) state.lastTs = ts;
    var dt = ts - state.lastTs;
    state.lastTs = ts;
    if (dt > 500) dt = 500;                 // 切后台回来不要一次跳很多帧
    state.acc += dt * state.speed;
    var guard = 0;
    while (state.frames && state.acc >= state.frames[state.idx].dur && guard++ < 60) {
      state.acc -= state.frames[state.idx].dur;
      state.idx = (state.idx + 1) % state.frames.length;
      draw();
      updateMeta();
    }
    state.raf = requestAnimationFrame(tick);
  }

  function play() {
    state.paused = false;
    state.lastTs = 0;
    if (!state.raf) state.raf = requestAnimationFrame(tick);
    var btn = $('vp-pause'); if (btn) btn.textContent = '暂停';
  }

  function pause() {
    state.paused = true;
    var btn = $('vp-pause'); if (btn) btn.textContent = '播放';
  }

  /* ---------------- 对外 ---------------- */
  function show(url) {
    pickEls();
    if (!el.canvas) return;
    if (state.url === url && state.ready) { play(); return; }
    state.url = url;
    state.ready = false;
    state.frames = null;
    state.idx = 0;
    state.acc = 0;
    var token = ++currentToken;

    if (el.wrap) el.wrap.style.display = '';
    if (el.bar) el.bar.style.display = '';
    if (el.img) el.img.style.display = 'none';

    decode(url).then(function (item) {
      if (token !== currentToken) return;
      if (!item) {                      // 不支持 ImageDecoder 或无动图帧
        state.native = true;
        state.ready = false;
        if (el.wrap) el.wrap.style.display = 'none';
        if (el.bar) el.bar.style.display = 'none';
        if (el.img) { el.img.src = url; el.img.style.display = ''; }
        return;
      }
      state.native = false;
      state.frames = item.frames;
      state.w = item.w; state.h = item.h;
      state.ready = true;
      state.idx = 0; state.acc = 0;
      fitCanvas();
      updateMeta();
      play();
    });
  }

  function hide() {
    currentToken++;
    state.ready = false;
    if (state.raf) { cancelAnimationFrame(state.raf); state.raf = 0; }
    if (el.wrap) el.wrap.style.display = 'none';
    if (el.bar) el.bar.style.display = 'none';
    if (el.img) el.img.style.display = 'none';
  }

  function setSpeed(s) {
    state.speed = s;
    state.lastTs = 0;
    var btns = document.querySelectorAll('#vp-speed .sp-btn[data-speed]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle('is-on', parseFloat(btns[i].getAttribute('data-speed')) === s);
    }
    updateMeta();
  }

  function step(delta) {
    if (!state.frames) return;
    pause();
    state.idx = (state.idx + delta + state.frames.length) % state.frames.length;
    state.acc = 0;
    draw();
    updateMeta();
  }

  function bindControls() {
    pickEls();
    if (!el.bar || el.bar.dataset.bound) return;
    el.bar.dataset.bound = '1';
    el.bar.addEventListener('click', function (ev) {
      var t = ev.target;
      if (!t || t.tagName !== 'BUTTON') return;
      var sp = t.getAttribute('data-speed');
      if (sp) { setSpeed(parseFloat(sp)); if (state.paused && state.ready) play(); return; }
      if (t.id === 'vp-pause') { state.paused ? play() : pause(); return; }
      if (t.id === 'vp-prev') { step(-1); return; }
      if (t.id === 'vp-next') { step(1); return; }
    });
    if (window.ResizeObserver && el.wrap) {
      var ro = new ResizeObserver(function () { fitCanvas(); });
      ro.observe(el.wrap);
    }
    window.addEventListener('resize', fitCanvas);
  }

  window.GifPlayer = {
    show: function (url) { bindControls(); show(url); },
    hide: hide,
    setSpeed: setSpeed,
    step: step,
    play: play,
    pause: pause,
    speed: function () { return state.speed; },
    info: function () {
      return {
        url: state.url, ready: state.ready, native: state.native,
        frames: state.frames ? state.frames.length : 0,
        durs: state.frames ? state.frames.map(function (f) { return f.dur; }) : [],
        idx: state.idx, speed: state.speed, paused: state.paused,
        w: state.w, h: state.h,
        cssW: el.canvas ? el.canvas.clientWidth : 0,
        cssH: el.canvas ? el.canvas.clientHeight : 0
      };
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindControls);
  } else {
    bindControls();
  }
})();
