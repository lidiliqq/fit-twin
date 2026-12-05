/* FIT-TWIN · AI 深度分析（WorkBuddy 云服务免密钥大模型）
   规范：仅用官方 SDK 调 /.cloud/llm，stream 必开，system 消息置首，限流防刷 */
(function () {
  var CFG = window.FT_CLOUD_CONFIG;
  var READY = false, cloud = null, MODEL = null, lastCall = 0, ctrl = null;
  var MIN_INTERVAL = 30000; /* 简单限流：两次调用至少间隔 30 秒 */

  function init() {
    if (!CFG || !window.WorkBuddyCloud || !window.WorkBuddyCloud.createWorkBuddyCloud) return false;
    try {
      cloud = window.WorkBuddyCloud.createWorkBuddyCloud({
        endpoint: CFG.endpoint,
        publishableKey: CFG.publishableKey
      });
      READY = true;
      return true;
    } catch (e) { return false; }
  }

  function pickModel(models) {
    for (var i = 0; i < models.length; i++) {
      if (models[i] && models[i].disabled !== true) return models[i];
    }
    return null;
  }

  /* 可用性探测：初始化 + 拉模型列表，成功后回调 (modelLabel, modelName) */
  function probe(cb) {
    if (!READY && !init()) { cb(null, 'SDK 不可用'); return; }
    cloud.llm.models.list().then(function (models) {
      var m = pickModel(models || []);
      if (!m) { cb(null, '暂无可用模型'); return; }
      MODEL = m.id;
      cb(m.name || m.id, null);
    }).catch(function (err) {
      var stack = (err && err.stack || '').split('\n').slice(0, 3).join(' <= ').replace(/[|\s]+/g, '_').slice(0, 160);
      cb(null, (err && err.message || '未知错误') + '|stack:' + stack);
    });
  }

  function describeErr(err) {
    var code = err && err.error && err.error.code || '';
    if (code.indexOf('quota_') === 0) return '额度不足或被限流，请稍后再试';
    if (code.indexOf('auth_') === 0) return '云服务鉴权未通过（Origin 校验）';
    if (code.indexOf('gateway_') === 0 || code.indexOf('model_') === 0) return '模型服务暂不可用，可点击重试';
    if (code.indexOf('request_') === 0) return '请求参数有误：' + ((err.error && err.error.message) || '');
    return (err && err.message) || '未知错误';
  }

  function buildPrompt(data) {
    return [
      '以下是我自己的健身训练数据（含每个动作的重量/组次、个人纪录 PR、周容量、部位分布与恢复指标）。请据此给出一份专业、具体、可执行的训练分析：',
      '1) 先用 2-3 句话概括当前状态；2) 指出 2-4 个最重要的问题或亮点（必须引用具体数字）；',
      '3) 给出未来一周的具体安排（哪个动作加多少重量、哪块补上、哪天休息）；',
      '4) 如果某个动作长期没进步，直接说清原因和改法；5) 语言精炼，总长 400 字以内，用简体中文。',
      '',
      '【我的训练数据】',
      JSON.stringify(data)
    ].join('\n');
  }

  /* 主入口：askCoach(data, { onChunk, onDone, onError, onStart }) */
  function askCoach(data, hooks) {
    if (!READY && !init()) { hooks.onError('云服务 SDK 未加载'); return null; }
    var now = Date.now();
    if (now - lastCall < MIN_INTERVAL) {
      hooks.onError('调用太频繁，请 ' + Math.ceil((MIN_INTERVAL - (now - lastCall)) / 1000) + ' 秒后再试');
      return null;
    }
    lastCall = now;
    ctrl = new AbortController();
    if (!MODEL) {
      /* 先探测模型再调用 */
      probe(function (label, err) {
        if (err) { hooks.onError(err); return; }
        hooks.onModel && hooks.onModel(label);
        run(data, hooks);
      });
    } else {
      run(data, hooks);
    }
    return ctrl;
  }

  async function run(data, hooks) {
    var acc = '';
    try {
      var stream = cloud.llm.chat.completions.create({
        model: MODEL,
        messages: [
          { role: 'system', content: '你是一位专业体能教练，擅长基于动作级训练数据（重量×次数、e1RM、PR、周容量、部位分布）、负荷（AU）、ACWR 与恢复指标给出循证、安全的训练建议。不要编造数据中不存在的信息；数据不足时直接说"数据还不够判断"。' },
          { role: 'user', content: buildPrompt(data) }
        ],
        stream: true,
        stream_options: { include_usage: true },
        signal: ctrl.signal
      });
      for await (var chunk of stream) {
        var delta = chunk.choices && chunk.choices[0] && chunk.choices[0].delta;
        if (delta && delta.content) {
          acc += delta.content;
          hooks.onChunk(delta.content);
        }
      }
      hooks.onDone(acc);
    } catch (err) {
      hooks.onError(describeErr(err), acc);
    }
  }

  function stop() { if (ctrl) ctrl.abort(); }

  window.FitTwinLLM = { probe: probe, askCoach: askCoach, stop: stop, available: function () { return !!window.WorkBuddyCloud; } };

  /* 诊断探针：?llmtest=1 自动跑一次最小调用，结果写进 document.title */
  if (/[?&]llmtest=1/.test(location.search)) {
    lastCall = 0;
    probe(function (label, err) {
      if (err) { document.title = 'LLM-FAIL|probe:' + err; return; }
      document.title = 'LLM-PROBE|model=' + label;
      askCoach({ test: true, note: '这是一次连通性测试，请回复"连接正常"四个字' }, {
        onChunk: function () { if (!document.title.match(/LLM-OK/)) document.title = 'LLM-STREAMING|model=' + label; },
        onDone: function (txt) { document.title = 'LLM-OK|model=' + label + '|len=' + txt.length + '|head=' + txt.slice(0, 30).replace(/[|\s]/g, '_'); },
        onError: function (msg) { document.title = 'LLM-FAIL|' + msg.replace(/[|\s]/g, '_'); }
      });
    });
  }
})();
