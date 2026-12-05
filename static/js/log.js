/* ============================================================
   FIT-TWIN 个人版 · 训练记录 log.js
   按天回看练了什么、容量多少；支持补录、编辑、删除。
   ============================================================ */
(function () {
  'use strict';
  var P = window.FT_P;
  if (!P) return;

  var DIM = '#7D93AB', CY = '#00E5FF';
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function toast(m) {
    var t = $('toast'); if (!t) return;
    t.textContent = m; t.classList.add('on');
    clearTimeout(t._tm); t._tm = setTimeout(function () { t.classList.remove('on'); }, 1900);
  }
  var WD = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  function niceDate(iso) {
    var p = String(iso).split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]);
    var t = P.today();
    var diff = Math.round((new Date(t) - d) / 86400000);
    var rel = diff === 0 ? '今天' : diff === 1 ? '昨天' : diff === 2 ? '前天' : (diff > 0 ? diff + ' 天前' : '');
    return { main: (+p[1]) + '月' + (+p[2]) + '日', wd: WD[d.getDay()], rel: rel };
  }

  var filter = '全部';
  var editingId = null;

  /* ---------- 侧栏：动作选择 ---------- */
  function fillExSelect() {
    var sel = $('l-ex');
    if (!sel) return;
    sel.innerHTML = P.CAT.map(function (a) {
      return '<option value="' + a.id + '">' + esc(a.name) + '（' + esc(a.part) + '）</option>';
    }).join('');
    sel.onchange = function () {
      var last = P.lastOf(sel.value);
      if (last) {
        $('l-w').value = P.topW(last) || '';
        var n = last.sets.length || 1;
        $('l-reps').value = (P.repsOf(last) / n).toFixed(0);
      }
    };
    sel.onchange();
  }

  /* ---------- 筛选 ---------- */
  function renderChips() {
    var parts = ['全部', '下肢', '上肢推', '上肢拉', '核心'];
    $('l-chips').innerHTML = parts.map(function (p) {
      return '<span class="chip' + (p === filter ? ' on' : '') + '" data-p="' + p + '">' + p + '</span>';
    }).join('');
    Array.prototype.forEach.call(document.querySelectorAll('#l-chips .chip'), function (el) {
      el.onclick = function () { filter = el.getAttribute('data-p'); render(); };
    });
  }

  /* ---------- KPI ---------- */
  function kpis() {
    var all = P.all();
    var vol = all.reduce(function (a, b) { return a + P.volOf(b); }, 0);
    var dates = P.uniqDates(all);
    var m30 = P.daysAgo(30);
    var n30 = P.uniqDates(all.filter(function (x) { return x.date >= m30; })).length;
    var prs = P.allPR();
    $('l-total').textContent = dates.length;
    $('l-vol').textContent = vol >= 10000 ? (vol / 1000).toFixed(1) : Math.round(vol);
    $('l-vol-unit').textContent = vol >= 10000 ? 't' : 'kg';
    $('l-30').textContent = n30;
    $('l-pr').textContent = prs.length;
  }

  /* ---------- 时间线 ---------- */
  function renderList() {
    var all = P.all().filter(function (e) {
      return filter === '全部' || P.ex(e.ex).part === filter;
    }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });

    if (!all.length) {
      $('l-list').innerHTML = '<div class="hint" style="border:none"><p>还没有记录。</p>' +
        '<p style="margin-top:10px"><a href="#home" class="btn" style="display:inline-block;padding:10px 18px;border-radius:10px;' +
        'border:1px solid rgba(0,229,255,.4);color:#00E5FF;text-decoration:none;font-size:12.5px">去今日训练练一次 →</a></p></div>';
      return;
    }
    /* 按日期分组 */
    var groups = [], map = {};
    all.forEach(function (e) {
      if (!map[e.date]) { map[e.date] = []; groups.push(e.date); }
      map[e.date].push(e);
    });

    $('l-list').innerHTML = groups.map(function (d) {
      var list = map[d], nd = niceDate(d);
      var dayVol = Math.round(list.reduce(function (a, b) { return a + P.volOf(b); }, 0));
      var daySets = list.reduce(function (a, b) { return a + b.sets.length; }, 0);
      return '<div class="log-day">' +
        '<div class="log-date"><b>' + nd.main + ' ' + nd.wd + '</b>' +
        (nd.rel ? '<span class="tag">' + nd.rel + '</span>' : '') +
        '<span class="line"></span>' +
        '<span>' + list.length + ' 动作 · ' + daySets + ' 组 · ' + dayVol.toLocaleString() + 'kg</span></div>' +
        list.map(function (e) {
          var a = P.ex(e.ex);
          var setsTxt = e.sets.map(function (s) { return (s.w || '自重') + '×' + s.r; }).join('  ');
          var best = Math.round(P.bestE1(e) * 10) / 10;
          return '<div class="log-ex">' +
            '<div><div class="nm"><b>' + esc(a.name) + '</b><span class="tag cyan">' + esc(a.part) + '</span>' +
            (best ? '<span class="tag">e1RM ' + best + '</span>' : '') + '</div>' +
            '<div class="sets">' + esc(setsTxt) + '</div></div>' +
            '<div class="vol">' + Math.round(P.volOf(e)).toLocaleString() + ' kg</div>' +
            '<div class="ops"><button data-edit="' + e.id + '">改</button>' +
            '<button class="ghost" data-del="' + e.id + '">删</button></div></div>';
        }).join('') +
        '</div>';
    }).join('');

    Array.prototype.forEach.call(document.querySelectorAll('#l-list [data-del]'), function (el) {
      el.onclick = function () {
        if (!confirm('删除这条记录？')) return;
        P.remove(el.getAttribute('data-del'));
        render(); toast('已删除');
      };
    });
    Array.prototype.forEach.call(document.querySelectorAll('#l-list [data-edit]'), function (el) {
      el.onclick = function () { edit(el.getAttribute('data-edit')); };
    });
  }

  /* ---------- 表单 ---------- */
  function clearForm() {
    editingId = null;
    $('l-date').value = P.today();
    $('l-sets').value = 3;
    $('l-reps').value = 5;
    $('l-rpe').value = 7;
    $('l-note').value = '';
    $('l-save').textContent = '保存记录';
    $('l-cancel').style.display = 'none';
  }
  function edit(id) {
    var e = P.all().filter(function (x) { return x.id === id; })[0];
    if (!e) return;
    editingId = id;
    $('l-date').value = e.date;
    $('l-ex').value = e.ex;
    $('l-sets').value = e.sets.length;
    $('l-reps').value = e.sets.length ? e.sets[0].r : 5;
    $('l-w').value = e.sets.length ? e.sets[0].w : '';
    $('l-rpe').value = e.rpe || 7;
    $('l-note').value = e.note || '';
    $('l-save').textContent = '保存修改';
    $('l-cancel').style.display = '';
    window.scrollTo({ top: 0, behavior: 'smooth' });
    toast('编辑中：' + P.exName(e.ex));
  }
  function save() {
    var w = +$('l-w').value || 0, r = +$('l-reps').value || 0, n = +$('l-sets').value || 1;
    if (!r) { toast('请填写每组的次数'); return; }
    var sets = [];
    for (var i = 0; i < n; i++) sets.push({ w: w, r: r });
    var o = {
      id: editingId || undefined,
      date: $('l-date').value || P.today(),
      ex: $('l-ex').value,
      sets: sets, rpe: +$('l-rpe').value || 0,
      note: $('l-note').value || ''
    };
    P.upsert(o);
    render();
    toast(editingId ? '已更新' : '已补录 ' + P.exName(o.ex));
    clearForm();
  }

  function render() { kpis(); renderChips(); renderList(); }

  $('l-save').onclick = save;
  $('l-cancel').onclick = function () { clearForm(); toast('已取消编辑'); };
  clearForm();
  fillExSelect();
  render();
  setTimeout(function () { P.sync(); render(); }, 900);
  var lT = 0;
  window.addEventListener('fittwin:change', function () {
    clearTimeout(lT); lT = setTimeout(function () { try { render(); } catch (e) {} }, 60);
  });
})();
