/* ============================================================
   FIT-TWIN 个人版 · 训练记录 log.js
   按天回看练了什么、容量多少；支持补录、编辑、删除。
   ============================================================ */
(function () {
  'use strict';
  var P = window.FT_P;
  if (!P) return;

  var DIM = '#8B9095', CY = '#2BF0B4';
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

  /* ---------- 组级明细：优先用 detail（含未完成/休息中/备注/RPE），旧记录回退到 sets ---------- */
  var ST_TXT = { done: '完成', undone: '未完成', rest: '休息中', todo: '未记录' };
  function detailOf(e) {
    if (e.detail && e.detail.length) {
      return e.detail.map(function (x) {
        var st = x.st || 'todo';
        /* 未练（todo）的组丢弃模板预填值，避免与真实录入混淆 */
        var blank = (st === 'todo');
        return {
          n: x.n, w: blank ? 0 : (+x.w || 0), r: blank ? 0 : (+x.r || 0),
          rpe: +x.rpe || 0, note: x.note || '', st: st
        };
      });
    }
    return (e.sets || []).map(function (x, i) {
      return { n: i + 1, w: +x.w || 0, r: +x.r || 0, rpe: +x.rpe || 0, note: x.note || '', st: 'done' };
    });
  }
  function setChips(e) {
    return detailOf(e).map(function (x) {
      var cls = x.st === 'done' ? ' on' : (x.st === 'undone' ? ' off' : (x.st === 'rest' ? ' mid' : ' todo'));
      /* 未练组不展示重量次数，只标注未练，保证记录里只有真实录入的数据 */
      var body = x.st === 'todo'
        ? '<i>' + x.n + '</i>未练'
        : '<i>' + x.n + '</i>' + (x.w ? x.w + 'kg' : '自重') + '×' + x.r +
          (x.st === 'done' ? '' : '<em>' + ST_TXT[x.st] + '</em>');
      return '<span class="gchip' + cls + '" title="第 ' + x.n + ' 组 · ' + ST_TXT[x.st] + '">' +
        body +
        (x.rpe ? '<em>RPE' + x.rpe + '</em>' : '') +
        (x.note ? '<u>' + esc(x.note) + '</u>' : '') + '</span>';
    }).join('');
  }

  /* ---------- 区间统计（本周 / 本月 / 全部）：次数、组数、容量、平均单次容量、动作频率 ---------- */
  var range = 'week';
  function dayStr(d) {
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function rangeFrom(r) {
    var t = P.today(), p = t.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]);
    if (r === 'week') { d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return dayStr(d); }
    if (r === 'month') { return t.slice(0, 7) + '-01'; }
    return '0000-00-00';
  }
  function rangeName(r) {
    var f = rangeFrom(r);
    if (r === 'week') return '本周 · ' + f + ' 起';
    if (r === 'month') return '本月 · ' + f + ' 起';
    return '全部时间';
  }
  function isSeed(e) { return /^seed-/.test(String((e && e.id) || '')); }
  function doneOf(e) { return detailOf(e).filter(function (x) { return x.st === 'done'; }); }
  function srcTag(e) {
    return isSeed(e)
      ? '<span class="tag warn" title="演示数据（seed-），可在训练历史顶部隐藏或清空，不计入真实记录">演示</span>'
      : '<span class="tag cyan" title="真实记录，已写入本机 SQLite（data/fittwin.db）">本机</span>';
  }

  function renderRange() {
    var box = $('l-range');
    if (!box) return;
    Array.prototype.forEach.call(box.querySelectorAll('.chip'), function (el) {
      el.classList.toggle('on', el.getAttribute('data-r') === range);
      el.onclick = function () { range = el.getAttribute('data-r'); render(); };
    });
  }

  function renderAgg() {
    var box = $('l-agg');
    if (!box) return;
    var from = rangeFrom(range);
    var hit = P.all().filter(function (e) { return String(e.date) >= from; });
    var days = P.uniqDates(hit);
    var sets = 0, reps = 0, vol = 0, freq = {};
    hit.forEach(function (e) {
      var ds = doneOf(e), v = P.volOf(e);
      sets += ds.length;
      reps += ds.reduce(function (a, x) { return a + (+x.r || 0); }, 0);
      vol += v;
      if (ds.length) {
        var k = e.ex;
        if (!freq[k]) freq[k] = { n: 0, sets: 0, vol: 0 };
        freq[k].n++; freq[k].sets += ds.length; freq[k].vol += v;
      }
    });
    var avg = days.length ? vol / days.length : 0;
    box.innerHTML =
      '<span>训练次数</span><b>' + days.length + ' 次</b>' +
      '<span>总组数</span><b>' + sets + ' 组</b>' +
      '<span>总容量</span><b>' + Math.round(vol).toLocaleString() + ' kg</b>' +
      '<span>平均单次容量</span><b>' + Math.round(avg).toLocaleString() + ' kg/次</b>' +
      '<span>完成总次数</span><b>' + reps + ' 次</b>' +
      '<span>动作种类</span><b>' + Object.keys(freq).length + ' 个</b>';
    var rt = $('l-range-txt'); if (rt) rt.textContent = rangeName(range);

    var list = Object.keys(freq).map(function (k) {
      return { k: k, n: freq[k].n, sets: freq[k].sets, vol: freq[k].vol };
    }).sort(function (a, b) { return b.n - a.n || b.vol - a.vol; }).slice(0, 6);
    var fbox = $('l-freq');
    if (fbox) {
      fbox.innerHTML = list.length
        ? '<table><thead><tr><th>动作频率</th><th class="num">训练次数</th><th class="num">组数</th><th class="num">容量</th></tr></thead><tbody>' +
          list.map(function (x) {
            return '<tr><td>' + esc(P.exName(x.k)) + '</td><td class="num">' + x.n + '</td><td class="num">' +
              x.sets + '</td><td class="num">' + Math.round(x.vol).toLocaleString() + ' kg</td></tr>';
          }).join('') + '</tbody></table>'
        : '<div class="hint" style="border:none;padding:0">该区间还没有完成的训练组，换个区间或去今日训练记录一次。</div>';
    }

    var demoN = hit.filter(isSeed).length, realN = hit.length - demoN;
    var sr = $('l-src');
    if (sr) sr.textContent = '区间内记录 ' + hit.length + ' 条：本机 SQLite 真实记录 ' + realN + ' 条 · 演示数据 ' + demoN +
      ' 条。标注「本机」= 已写入 data/fittwin.db 并由服务端返回；「演示」= seed- 演示数据，可隐藏或清空，不写入真实统计。';
  }

  /* ---------- 时间线 ---------- */
  var openDays = null;   /* null=默认只展开最近一天；对象=记录用户手动展开/收起 {date:bool} */

  /* 从进度页 PR 榜跳转过来时携带的目标日期（sessionStorage: fittwin_log_focus） */
  var focusDate = null, focusEx = null, focusScrolled = false;
  function takeFocus() {
    try {
      var raw = sessionStorage.getItem('fittwin_log_focus');
      if (!raw) return;
      sessionStorage.removeItem('fittwin_log_focus');
      var o = JSON.parse(raw);
      if (!o || !o.date) return;
      if (Date.now() - (+o.ts || 0) > 10 * 60 * 1000) return;
      focusDate = String(o.date);
      focusEx = o.ex || null;
      focusScrolled = false;
      filter = '全部';                               /* 保证目标日期一定在列表里 */
      openDays = {}; openDays[focusDate] = true;     /* 只展开目标日期，便于定位 */
    } catch (e) {}
  }
  function markFocus() {
    if (!focusDate) return;
    var fd = document.querySelector('#l-list .log-day[data-day="' + focusDate + '"]');
    if (!fd) return;
    fd.classList.add('focus');
    if (focusEx && fd.querySelector) {
      Array.prototype.forEach.call(fd.querySelectorAll('.log-ex[data-ex]'), function (el) {
        if (el.getAttribute('data-ex') === focusEx) el.classList.add('focus-ex');
      });
    }
    if (!focusScrolled) {
      focusScrolled = true;
      setTimeout(function () {
        try { fd.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
        catch (e) { try { fd.scrollIntoView(); } catch (e2) {} }
      }, 80);
    }
  }

  function renderList() {
    var all = P.all().filter(function (e) {
      return filter === '全部' || P.ex(e.ex).part === filter;
    }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });

    if (!all.length) {
      $('l-list').innerHTML = '<div class="hint" style="border:none"><p>还没有记录。</p>' +
        '<p style="margin-top:10px"><a href="#home" class="btn" style="display:inline-block;padding:10px 18px;border-radius:10px;' +
        'border:1px solid rgba(43,240,178,.4);color:#2BF0B4;text-decoration:none;font-size:12.5px">去今日训练练一次 →</a></p></div>';
      return;
    }
    /* 按日期分组 */
    var groups = [], map = {};
    all.forEach(function (e) {
      if (!map[e.date]) { map[e.date] = []; groups.push(e.date); }
      map[e.date].push(e);
    });

    var isFirstDay = true;
    $('l-list').innerHTML = groups.map(function (d) {
      var list = map[d], nd = niceDate(d);
      var isOpen = (openDays && typeof openDays[d] === 'boolean') ? openDays[d] : isFirstDay;
      isFirstDay = false;
      var dayVol = Math.round(list.reduce(function (a, b) { return a + P.volOf(b); }, 0));
      var dayReps = list.reduce(function (a, b) {
        return a + doneOf(b).reduce(function (c, x) { return c + (+x.r || 0); }, 0);
      }, 0);
      var dayDemo = list.filter(isSeed).length;
      var daySets = list.reduce(function (a, b) { return a + detailOf(b).filter(function (x) { return x.st === 'done'; }).length; }, 0);
      /* 本次训练汇总：来自结束训练时写入的 sess 字段 */
      var sess = null;
      list.forEach(function (e) { if (!sess && e.sess) sess = e.sess; });
      var sumHtml = '';
      if (sess) {
        sumHtml = '<div class="log-sum">' +
          '<span>本次汇总</span><b>' + (sess.sets || 0) + ' 组</b>' +
          '<b>' + Math.round(sess.vol || 0).toLocaleString() + ' kg</b>' +
          (sess.prs && sess.prs.length ? '<b class="ok">PR 刷新 ' + sess.prs.length + ' 项</b>' : '<b>未刷新 PR</b>') +
          (sess.load ? '<b class="' + (sess.load.level === '偏高' ? 'warn' : '') + '">负荷' + esc(sess.load.level) + '</b>' : '') +
          (sess.dur ? '<b>' + sess.dur + ' 分钟</b>' : '') +
          (sess.rpe ? '<b>RPE ' + sess.rpe + '</b>' : '') + '</div>' +
          (sess.load && sess.load.text ? '<div class="log-note">' + esc(sess.load.text) + '</div>' : '') +
          (sess.prs && sess.prs.length ? '<div class="log-note">PR 明细：' +
            sess.prs.map(function (p) { return esc(p.name) + ' ' + esc(String(p.txt).replace(/原\s*0kg/g, '首次记录')); }).join('；') + '</div>' : '') +
          (sess.mods && sess.mods.length ? '<div class="log-note">训练中改动：' +
            sess.mods.map(function (m) {
              if (m.t === 'swap') {
                return '替换动作 ' + esc(P.exName(m.ex)) + ' → ' + esc(P.exName(m.to)) + (m.reason ? '（' + esc(m.reason) + '）' : '（未填原因）');
              }
              return (m.t === 'add' ? '加组' : '减组') + ' ' + esc(P.exName(m.ex)) + (m.reason ? '（' + esc(m.reason) + '）' : '（未填原因）');
            }).join('；') + '</div>' : '');
      }
      return '<div class="log-day' + (isOpen ? ' open' : '') + '" data-day="' + d + '">' +
        '<div class="log-date"><b>' + nd.main + ' ' + nd.wd + '</b>' +
        (nd.rel ? '<span class="tag">' + nd.rel + '</span>' : '') +
        '<span class="line"></span>' +
        '<span>' + list.length + ' 动作 · ' + daySets + ' 组 · ' + dayReps + ' 次 · ' + dayVol.toLocaleString() + 'kg</span>' +
        '<span class="tag ' + (dayDemo === list.length ? 'warn' : (dayDemo ? 'key' : 'cyan')) + '">' +
          (dayDemo === list.length ? '演示' : (dayDemo ? '混合' : '本机')) + '</span>' +
        '<span class="log-caret">▾</span></div>' +
        '<div class="log-day-body">' + sumHtml +
        list.map(function (e) {
          var a = P.ex(e.ex);
          var best = Math.round(P.bestE1(e) * 10) / 10;
          return '<div class="log-ex" data-ex="' + esc(e.ex) + '">' +
            '<div><div class="nm"><b>' + esc(a.name) + '</b><span class="tag cyan">' + esc(a.part) + '</span>' +
            srcTag(e) +
            (best ? '<span class="tag">e1RM ' + best + '</span>' : '') + '</div>' +
            '<div class="sets gsets">' + setChips(e) + '</div></div>' +
            '<div class="vol">' + Math.round(P.volOf(e)).toLocaleString() + ' kg</div>' +
            '<div class="ops"><button data-edit="' + e.id + '">改</button>' +
            '<button class="ghost" data-del="' + e.id + '">删</button></div></div>';
        }).join('') +
        '</div></div>';
    }).join('');

    /* 折叠：点日期行展开/收起当天明细，记住用户手动状态 */
    Array.prototype.forEach.call(document.querySelectorAll('#l-list .log-day'), function (el) {
      var head = el.querySelector('.log-date');
      if (!head) return;
      head.onclick = function () {
        var d = el.getAttribute('data-day');
        var nowOpen = !el.classList.contains('open');
        el.classList.toggle('open', nowOpen);
        if (!openDays) openDays = {};
        openDays[d] = nowOpen;
        /* 用户手动操作后不再保留跳转高亮 */
        if (focusDate) {
          focusDate = null;
          Array.prototype.forEach.call(document.querySelectorAll('#l-list .log-day.focus'), function (x) { x.classList.remove('focus'); });
        }
      };
    });

    markFocus();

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

  /* ---------- 演示数据入口（标记为 demo，可开关，不影响真实记录） ---------- */
  function renderSeedActions() {
    var box = $('l-seed-actions');
    if (!box) return;
    var FT = window.FitTwin || {};
    var d = (FT.demo && FT.demo()) || { enabled: true, hasDemo: false, demoCount: 0, realCount: 0, active: false };
    var has = (P.hasSeed && P.hasSeed()) || (d.demoCount || 0) > 0;
    var state = d.active ? '演示数据展示中' : (has ? '演示数据已隐藏' : '无演示数据');
    var html = '<div class="hint" style="border:none;padding:0 0 8px">' +
      state + '（' + (d.demoCount || 0) + ' 条）· 真实记录 ' + (d.realCount || 0) + ' 条' +
      (d.realCount > 0 ? ' · 已有真实数据，演示值不再渲染' : '') + '</div>';
    if (has) {
      html += '<button class="ghost" id="l-toggle-seed">' + (d.active ? '隐藏演示数据' : '显示演示数据') + '</button>' +
        '<button class="ghost" id="l-clear-seed">清空演示数据</button>';
    } else {
      html += '<button class="ghost" id="l-fill-seed">填充演示数据</button>';
    }
    box.innerHTML = html;

    var tg = $('l-toggle-seed');
    if (tg) tg.onclick = function () {
      FT.setDemo(d.active ? 'hide' : 'show');
      toast(d.active ? '已隐藏演示数据' : '已恢复展示演示数据');
      setTimeout(function () { try { render(); } catch (e) {} }, 400);
    };
    var cl = $('l-clear-seed');
    if (cl) cl.onclick = function () {
      if (!confirm('清空所有演示数据？你的真实记录不受影响。')) return;
      if (FT.setDemo) FT.setDemo('clear');
      if (P.clearSeed) P.clearSeed();
      render(); toast('演示数据已清空');
      setTimeout(function () { try { render(); } catch (e) {} }, 500);
    };
    var fl = $('l-fill-seed');
    if (fl) fl.onclick = function () {
      P.seedDemo();
      if (FT.setDemo) FT.setDemo('show');
      render(); toast('已生成 4 周演示训练记录');
    };
  }

  function render() { takeFocus(); kpis(); renderRange(); renderAgg(); renderChips(); renderList(); renderSeedActions(); }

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
