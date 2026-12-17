/* 登录 / 注册门：未登录时全屏遮罩，注册后才能使用系统。
   - 校验：localStorage.fittwin_user_token + /api/auth/me
   - 登录成功：存 token 后 reload，应用以登录态重新初始化（数据按用户隔离） */
(function () {
  var TK = 'fittwin_user_token';
  function getTk() { try { return localStorage.getItem(TK) || ''; } catch (e) { return ''; } }
  function setTk(t) { try { localStorage.setItem(TK, t); } catch (e) {} }
  function jpost(path, body) {
    return fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); }).catch(function () { return { ok: false, error: '网络错误，请重试' }; });
  }
  function jget(path) {
    var url = path + (path.indexOf('?') >= 0 ? '&' : '?') + 'token=' + encodeURIComponent(getTk());
    return fetch(url, { cache: 'no-store' }).then(function (r) { return r.json(); }).catch(function () { return null; });
  }

  var gate = document.createElement('div');
  gate.id = 'auth-gate';
  gate.innerHTML = '<div class="ag-card">' +
    '<div class="ag-logo">FIT-TWIN · 训练中心</div>' +
    '<div class="ag-tabs"><button data-t="login" class="on">登录</button><button data-t="reg">注册</button></div>' +
    '<div class="ag-field"><label>姓名</label><input id="ag-name" autocomplete="username" maxlength="20" placeholder="你的姓名"></div>' +
    '<div class="ag-field"><label>密码</label><input id="ag-pw" type="password" autocomplete="current-password" placeholder="至少 4 位"></div>' +
    '<button class="ag-submit" id="ag-go">登录</button>' +
    '<div class="ag-msg" id="ag-msg"></div>' +
    '<div class="ag-tip">首次使用请先注册；管理员账号登录后可进入管理后台查看所有成员。</div>' +
    '</div>';
  var st = document.createElement('style');
  st.textContent = '#auth-gate{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 28%,#0d1b2e,#05080f 72%);font-family:system-ui,-apple-system,"Segoe UI","Microsoft YaHei",sans-serif;color:#e6eef7}' +
    '#auth-gate .ag-card{width:340px;max-width:92vw;background:rgba(14,24,40,.94);border:1px solid rgba(55,194,255,.28);border-radius:16px;padding:26px 24px;box-shadow:0 24px 70px rgba(0,0,0,.65)}' +
    '#auth-gate .ag-logo{font-weight:800;letter-spacing:.1em;font-size:14px;color:#37c2ff;text-align:center;margin-bottom:18px}' +
    '#auth-gate .ag-tabs{display:flex;gap:8px;margin-bottom:16px}' +
    '#auth-gate .ag-tabs button{flex:1;padding:9px;border-radius:9px;border:1px solid rgba(255,255,255,.1);background:transparent;color:#8fa6bd;font-size:13px;cursor:pointer}' +
    '#auth-gate .ag-tabs button.on{background:rgba(55,194,255,.16);border-color:rgba(55,194,255,.5);color:#e6f6ff}' +
    '#auth-gate .ag-field{margin-bottom:12px}#auth-gate .ag-field label{display:block;font-size:11px;color:#8fa6bd;margin-bottom:5px}' +
    '#auth-gate .ag-field input{width:100%;box-sizing:border-box;padding:11px 12px;border-radius:9px;border:1px solid rgba(255,255,255,.12);background:rgba(0,0,0,.3);color:#e6eef7;font-size:14px;outline:none}' +
    '#auth-gate .ag-field input:focus{border-color:rgba(55,194,255,.6)}' +
    '#auth-gate .ag-submit{width:100%;padding:12px;border-radius:10px;border:none;background:linear-gradient(135deg,#37c2ff,#2be0a0);color:#04121d;font-weight:700;font-size:14px;cursor:pointer;margin-top:6px}' +
    '#auth-gate .ag-submit:disabled{opacity:.7;cursor:default}' +
    '#auth-gate .ag-msg{min-height:18px;margin-top:10px;font-size:12px;color:#ff8b8b;text-align:center}' +
    '#auth-gate .ag-tip{margin-top:12px;font-size:11px;color:#5c7088;text-align:center;line-height:1.6}' +
    'body.ag-lock{overflow:hidden}';
  document.head.appendChild(st);
  document.body.appendChild(gate);
  document.body.classList.add('ag-lock');

  var mode = 'login';
  var tabs = gate.querySelectorAll('.ag-tabs button');
  var go = gate.querySelector('#ag-go');
  var msg = gate.querySelector('#ag-msg');
  function setMode(m) {
    mode = m;
    for (var i = 0; i < tabs.length; i++) tabs[i].classList.toggle('on', tabs[i].getAttribute('data-t') === m);
    go.textContent = m === 'login' ? '登录' : '注册';
    gate.querySelector('#ag-pw').setAttribute('autocomplete', m === 'reg' ? 'new-password' : 'current-password');
    msg.textContent = '';
  }
  for (var i = 0; i < tabs.length; i++) (function (b) { b.onclick = function () { setMode(b.getAttribute('data-t')); }; })(tabs[i]);

  function submit() {
    var name = (gate.querySelector('#ag-name').value || '').trim();
    var pw = gate.querySelector('#ag-pw').value || '';
    if (!name) { msg.textContent = '请输入姓名'; return; }
    if (pw.length < 4) { msg.textContent = '密码至少 4 位'; return; }
    go.disabled = true; msg.style.color = '#8fa6bd'; msg.textContent = '处理中…';
    jpost(mode === 'login' ? '/api/auth/login' : '/api/auth/register', { name: name, password: pw }).then(function (j) {
      if (j && j.ok && j.token) {
        setTk(j.token);
        msg.style.color = '#2be0a0'; msg.textContent = '成功，正在进入…';
        location.reload();
      } else {
        go.disabled = false;
        msg.style.color = '#ff8b8b';
        msg.textContent = (j && j.error) || '操作失败';
      }
    });
  }
  go.onclick = submit;
  gate.querySelector('#ag-pw').addEventListener('keydown', function (e) { if (e.key === 'Enter') submit(); });
  gate.querySelector('#ag-name').addEventListener('keydown', function (e) { if (e.key === 'Enter') gate.querySelector('#ag-pw').focus(); });

  /* 右下角用户条（显示当前姓名 + 退出） */
  function showUserBar(u) {
    if (document.getElementById('auth-userbar')) return;
    var bar = document.createElement('div');
    bar.id = 'auth-userbar';
    bar.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:9000;display:flex;align-items:center;gap:8px;padding:6px 10px;border-radius:10px;background:rgba(10,18,30,.9);border:1px solid rgba(55,194,255,.25);font-size:12px;color:#cfe4f5;font-family:system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.4)';
    bar.innerHTML = '<span>' + (u.name || '') + (u.role === 'admin' ? ' · 管理员' : '') + '</span><button id="auth-logout" style="border:1px solid rgba(255,255,255,.18);background:transparent;color:#9fb4c8;border-radius:7px;padding:3px 8px;font-size:11px;cursor:pointer">退出</button>';
    document.body.appendChild(bar);
    bar.querySelector('#auth-logout').onclick = function () { try { localStorage.removeItem(TK); } catch (e) {} location.reload(); };
  }
  /* 已登录则隐藏遮罩 */
  if (getTk()) {
    jget('/api/auth/me').then(function (j) {
      if (j && j.authed) { gate.style.display = 'none'; document.body.classList.remove('ag-lock'); showUserBar(j.user); }
    });
  }

  window.FT_AUTH = {
    token: getTk,
    logout: function () { try { localStorage.removeItem(TK); } catch (e) {} location.reload(); }
  };
})();
