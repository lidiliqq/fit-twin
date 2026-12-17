/* FIT-TWIN · IIFE 作用域包裹（SPA 化改造） */
(function () {
'use strict';
/* ===== FIT-TWIN 教练后台 · 数据层 ===== */

const ATHLETES = [
  { id:'a1', name:'林远', ini:'林', sport:'力量举', level:'中级', age:21,
    acwr:1.12, week:4280, compliance:92, last:'2026-11-14', risk:false,
    acute:610, chronic:545, days:[420,560,380,700,610,0,300],
    logs:[['11-14','深蹲 5×5 @100kg','5,000 kg'],['11-12','卧推 5×5 @70kg','3,500 kg'],['11-10','硬拉 3×5 @130kg','3,900 kg']] },
  { id:'a2', name:'周敏', ini:'周', sport:'力量举', level:'中级', age:20,
    acwr:1.58, week:5120, compliance:100, last:'2026-11-15', risk:true,
    acute:780, chronic:494, days:[560,680,720,860,780,640,880],
    logs:[['11-15','深蹲 5×5 @85kg','4,250 kg'],['11-13','硬拉 3×5 @120kg','3,600 kg'],['11-11','卧推 5×5 @58kg','2,900 kg']] },
  { id:'a3', name:'许嘉', ini:'许', sport:'举重', level:'初级', age:19,
    acwr:0.76, week:2140, compliance:64, last:'2026-11-09', risk:false,
    acute:310, chronic:408, days:[380,420,0,0,300,260,200],
    logs:[['11-09','高翻 6×2 @70kg','840 kg'],['11-06','抓举技术 8×2','1,120 kg']] },
  { id:'a4', name:'陈曦', ini:'陈', sport:'力量举', level:'高级', age:23,
    acwr:1.34, week:6040, compliance:96, last:'2026-11-15', risk:false,
    acute:860, chronic:642, days:[720,940,880,760,900,820,720],
    logs:[['11-15','深蹲 3×3 @155kg','4,185 kg'],['11-13','卧推 3×3 @112kg','2,016 kg']] },
  { id:'a5', name:'吴桐', ini:'吴', sport:'体能', level:'中级', age:22,
    acwr:1.71, week:3680, compliance:88, last:'2026-11-15', risk:true,
    acute:690, chronic:404, days:[520,480,760,880,690,740,600],
    logs:[['11-15','箱式跳 6×5','—'],['11-14','冲刺 10×30m','—']] },
  { id:'a6', name:'郑一', ini:'郑', sport:'力量举', level:'初级', age:19,
    acwr:0.92, week:2860, compliance:80, last:'2026-11-12', risk:false,
    acute:420, chronic:456, days:[380,0,440,520,300,420,0],
    logs:[['11-12','深蹲 5×5 @75kg','1,875 kg'],['11-10','卧推 5×5 @50kg','1,250 kg']] },
  { id:'a7', name:'黄子昂', ini:'黄', sport:'举重', level:'中级', age:21,
    acwr:1.04, week:3960, compliance:92, last:'2026-11-14', risk:false,
    acute:540, chronic:519, days:[480,560,620,0,540,580,500],
    logs:[['11-14','抓举 8×2 @82kg','1,312 kg'],['11-12','挺举 6×2 @100kg','1,200 kg']] },
  { id:'a8', name:'林书妍', ini:'林', sport:'康复', level:'初级', age:20,
    acwr:0.42, week:960, compliance:48, last:'2026-11-06', risk:false,
    acute:180, chronic:428, days:[220,180,0,0,260,180,0],
    logs:[['11-06','髋关节 90/90 3×8','—'],['11-03','猫牛式 3×10','—']] }
];

const FEEDBACKS = [
  { id:'f1', ath:'a2', time:'今天 18:42', type:'训练反馈', short:'深蹲最后一组腰部有酸胀感，第二天晨起略有僵硬',
    text:'今天深蹲 5×5 @85kg 最后一组下背有明显酸胀，动作做到第 4 组开始有点塌腰。第二天早晨起床腰有点僵，活动十分钟后缓解。是否需要降低负荷或者改动作？',
    snap:{ acwr:1.58, vol:5120, rpe:9, hr:'—' }, status:'pending' },
  { id:'f2', ath:'a5', time:'今天 16:10', type:'训练反馈', short:'连续三天高强度，感觉恢复不过来，睡眠只有 6 小时',
    text:'这周连续三天做了爆发力训练，今天下肢沉，跳起来腿软。睡眠只有 6 小时左右，白天注意力不太集中。想请教练看一下是不是练多了。',
    snap:{ acwr:1.71, vol:3680, rpe:9, hr:'—' }, status:'pending' },
  { id:'f3', ath:'a8', time:'昨天 20:05', type:'康复记录', short:'髋关节活动度较上周提升 8 度，疼痛评分下降',
    text:'髋关节 90/90 训练第 12 天，右侧外旋角度从 32 度到 40 度，做的时候不再有刺痛。疼痛评分从 4 分降到 2 分。',
    snap:{ acwr:0.42, vol:960, rpe:5, hr:'—' }, status:'pending' },
  { id:'f4', ath:'a4', time:'昨天 19:30', type:'训练反馈', short:'深蹲 3×3 @155kg 完成，动作速度比上周快',
    text:'今天深蹲 3×3 @155kg 全部完成，最后一组杠速比上周快 0.08 秒，杠铃轨迹稳定。卧推 3×3 @112kg 最后组稍有粘滞但能过。',
    snap:{ acwr:1.34, vol:6040, rpe:8, hr:'—' }, status:'pending' },
  { id:'f5', ath:'a3', time:'11-09 21:15', type:'缺勤说明', short:'流感发烧请假三天，今天开始恢复',
    text:'上周发烧 38.5 度，请了三天假，今天体温正常但还有点咳嗽。想先从轻量技术课开始。',
    snap:{ acwr:0.76, vol:2140, rpe:0, hr:'—' }, status:'pending' }
];
FEEDBACKS[4].snap.rpe = 0;

const VIDEOS = [
  { f:'squat_a2_1115.mp4', ath:'a2', act:'杠铃深蹲', dur:'00:42', st:'已完成', conf:'94%',
    concl:'第 4、5 组出现明显骨盆后倾（腰椎屈曲约 18°），杠铃重心前移 6cm。建议先降负荷至 80kg 并加做核心抗屈曲训练。' },
  { f:'deadlift_a4_1113.mp4', ath:'a4', act:'硬拉', dur:'00:38', st:'已完成', conf:'96%',
    concl:'起拉阶段髋膝同步良好，锁定阶段腰椎中立，无过度伸展。动作质量评分 88/100，可维持当前负荷。' },
  { f:'squat_a7_1114.mp4', ath:'a7', act:'抓举', dur:'00:26', st:'已完成', conf:'89%',
    concl:'接杠时肘部下沉偏慢，导致第 3、4 次试举前倾。建议加强接杠速度训练，暂不增加重量。' },
  { f:'sprint_a5_1115.mp4', ath:'a5', act:'冲刺跑', dur:'01:12', st:'分析中', conf:'—',
    concl:'' },
  { f:'bench_a1_1112.mp4', ath:'a1', act:'卧推', dur:'00:51', st:'已完成', conf:'92%',
    concl:'肩胛后缩保持稳定，杠铃触胸位置一致（第 4 肋）。左右推力差 3%，在可接受范围。' },
  { f:'clean_a3_1109.mp4', ath:'a3', act:'高翻', dur:'00:33', st:'待处理', conf:'—',
    concl:'' }
];

const PLAN_TEMPLATES = [
  { id:'linear', name:'线性周期', desc:'强度线性上升，容量逐周递减。适合初级运动员建立基础。' },
  { id:'wave',   name:'波浪负荷', desc:'强度在周内高低交替（重-轻-中），适合中级运动员突破平台。' },
  { id:'block',  name:'块状周期', desc:'按能力块依次编排（积累→转化→实现），适合赛前冲刺。' }
];

const state = { view:'roster', picked:new Set(['a1','a2']), tpl:'wave',
  weeks:4, rvCur:null, vidCur:null, status:{}, vid:{} };

/* 工具 */
function acwrTag(v){
  if(v>1.5) return { t:'高风险', cls:'w', fg:'#FF6B3D' };
  if(v>1.3) return { t:'偏高', cls:'', fg:'#FFB13D' };
  if(v<0.5) return { t:'负荷不足', cls:'', fg:'#868B90' };
  if(v<0.8) return { t:'偏低', cls:'', fg:'#868B90' };
  return { t:'正常', cls:'g', fg:'#6BFFD0' };
}
function athOf(id){ return ATHLETES.find(a=>a.id===id) || ATHLETES[0]; }
function statusOf(id){ return state.status[id] || 'pending'; }
function toast(msg){
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('on');
  clearTimeout(t._h); t._h = setTimeout(()=>t.classList.remove('on'), 2400);
}
function todayStr(){
  const d = new Date();
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+
    String(d.getDate()).padStart(2,'0');
}

/* ===== 名册 ===== */
function renderRoster(){
  const box = document.getElementById('roster');
  box.innerHTML = ATHLETES.map(a=>{
    const t = acwrTag(a.acwr);
    return '<div class="ath'+(a.risk?' risk':'')+'" data-ath="'+a.id+'">'+
      '<div class="ath-top"><div class="ath-av">'+a.ini+'</div><div>'+
        '<div class="ath-nm">'+a.name+'</div>'+
        '<div class="ath-sub">'+a.sport+' · '+a.level+' · '+a.age+' 岁</div></div></div>'+
      '<div class="ath-nums">'+
        '<div><span>ACWR</span><b class="'+(a.acwr>1.3?'warn':a.acwr>=0.8?'ok':'')+'">'+a.acwr.toFixed(2)+'</b></div>'+
        '<div><span>周负荷</span><b>'+a.week.toLocaleString()+'</b></div>'+
        '<div><span>合规率</span><b>'+a.compliance+'%</b></div></div>'+
      '<div class="ath-bar"><i class="'+(a.compliance<70?'warn':'')+'" style="width:'+a.compliance+'%"></i></div>'+
      '<div class="ath-foot"><span>最近训练 '+a.last+'</span><span style="color:'+t.fg+'">'+t.t+'</span></div>'+
    '</div>';
  }).join('');
  box.querySelectorAll('.ath').forEach(el=>{
    el.onclick = ()=> openDrawer(el.dataset.ath);
  });
}
function renderKPI(){
  const done = ATHLETES.filter(a=>a.compliance>=80).length;
  const risk = ATHLETES.filter(a=>a.risk).length;
  const pend = FEEDBACKS.filter(f=>statusOf(f.id)==='pending').length;
  document.getElementById('k-total').textContent = ATHLETES.length;
  document.getElementById('k-done').textContent = done;
  document.getElementById('k-review').textContent = pend;
  document.getElementById('k-risk').textContent = risk;
  document.getElementById('k-risk').style.color = risk>0 ? '#FF6B3D' : '#2BF0B4';
  document.getElementById('sf-todo').textContent = pend + VIDEOS.filter(v=>v.st!=='已完成').length;
  document.getElementById('sf-risk').textContent = risk;
}
function openDrawer(id){
  const a = athOf(id), t = acwrTag(a.acwr);
  document.getElementById('dr-name').textContent = a.name + ' · ' + a.sport;
  const max = Math.max(...a.days, 1);
  const bars = a.days.map(v=>'<div style="height:'+Math.max(4, Math.round(v/max*100))+'%"></div>').join('');
  document.getElementById('dr-body').innerHTML =
    '<div class="dr-sec"><b>核心指标</b><div class="dr-kv">'+
      '<div><span>ACWR</span><b class="'+(a.acwr>1.3?'warn':a.acwr>=0.8?'ok':'')+'">'+a.acwr.toFixed(2)+'</b></div>'+
      '<div><span>状态</span><b style="color:'+t.fg+';font-size:13px">'+t.t+'</b></div>'+
      '<div><span>急性负荷</span><b>'+a.acute+'</b></div>'+
      '<div><span>慢性负荷</span><b>'+a.chronic+'</b></div>'+
      '<div><span>本周容量</span><b>'+a.week.toLocaleString()+'</b></div>'+
      '<div><span>合规率</span><b>'+a.compliance+'%</b></div>'+
    '</div></div>'+
    '<div class="dr-sec"><b>近 7 日负荷</b><div class="dr-bar">'+bars+'</div></div>'+
    '<div class="dr-sec"><b>最近训练</b><div class="dr-list">'+
      a.logs.map(l=>'<div class="dr-li"><span>'+l[0]+' · '+l[1]+'</span><b>'+l[2]+'</b></div>').join('')+
    '</div></div>'+
    (a.risk ? '<div class="dr-sec"><b>系统建议</b><p style="font-size:12.5px;color:#BEC3C7;line-height:1.75">'+
      'ACWR 已超 1.5，建议本周容量下调 25%，取消力竭组，安排一次完整的低强度恢复日。</p></div>' : '');
  document.getElementById('drawer').classList.add('on');
  document.getElementById('drawer-mask').classList.add('on');
}
function closeDrawer(){
  document.getElementById('drawer').classList.remove('on');
  document.getElementById('drawer-mask').classList.remove('on');
}

/* ===== 计划下发 ===== */
function renderPick(){
  document.getElementById('pick-list').innerHTML = ATHLETES.map(a=>
    '<div class="pick'+(state.picked.has(a.id)?' on':'')+'" data-pick="'+a.id+'">'+
      '<div class="box">'+(state.picked.has(a.id)?'✓':'')+'</div>'+
      '<div><div>'+a.name+'</div>'+
      '<div style="font-size:10px;color:#868B90;margin-top:2px">'+a.sport+' · '+a.level+'</div></div>'+
      '<div class="pm">A'+a.acwr.toFixed(2)+'</div></div>'
  ).join('');
  document.querySelectorAll('.pick').forEach(el=>{
    el.onclick = ()=>{
      const id = el.dataset.pick;
      if(state.picked.has(id)) state.picked.delete(id); else state.picked.add(id);
      renderPick();
    };
  });
  document.getElementById('pick-count').textContent = '已选 '+state.picked.size;
}
function renderTemplates(){
  document.getElementById('tpl-row').innerHTML = PLAN_TEMPLATES.map(t=>
    '<div class="tpl'+(state.tpl===t.id?' on':'')+'" data-tpl="'+t.id+'">'+
      '<b>'+t.name+'</b><span>'+t.desc+'</span></div>'
  ).join('');
  document.querySelectorAll('.tpl').forEach(el=>{
    el.onclick = ()=>{ state.tpl = el.dataset.tpl; renderTemplates(); renderWeekCfg(); };
  });
}
function weekPreset(){
  const base = { linear:[78,84,90,62], wave:[88,70,92,65], block:[82,86,94,60] };
  const arr = base[state.tpl] || base.wave;
  const out = [];
  for(let i=0;i<state.weeks;i++) out.push(arr[i % 4]);
  return out;
}
function renderWeekCfg(){
  const presets = weekPreset();
  const cfg = document.getElementById('week-cfg');
  cfg.innerHTML = presets.map((p,i)=>
    '<div class="wc-row"><div class="wn">W'+(i+1)+'</div>'+
      '<input type="range" min="40" max="105" value="'+p+'" data-wk="'+i+'">'+
      '<div class="wv" id="wv-'+i+'">'+p+'%</div>'+
      '<div class="wt">'+(p>=95?'冲击':p>=85?'强化':p>=75?'适应':'减量')+'</div></div>'
  ).join('');
  cfg.querySelectorAll('input[type=range]').forEach(el=>{
    el.oninput = e=>{
      const v = +e.target.value, i = el.dataset.wk;
      document.getElementById('wv-'+i).textContent = v+'%';
      const row = el.closest('.wc-row');
      row.querySelector('.wt').textContent = v>=95?'冲击':v>=85?'强化':v>=75?'适应':'减量';
    };
  });
}
function submitPlan(){
  if(state.picked.size===0){ toast('请先选择至少一名运动员'); return; }
  const tpl = PLAN_TEMPLATES.find(t=>t.id===state.tpl);
  const names = [...state.picked].map(id=>athOf(id).name).join('、');
  toast('已向 '+state.picked.size+' 名运动员下发「'+tpl.name+'」· '+state.weeks+' 周计划');
  setTimeout(()=>{
    toast('下发对象：'+names);
  }, 2600);
}

/* ===== 反馈审阅 ===== */
function renderRvList(){
  const list = FEEDBACKS.filter(f=>statusOf(f.id)==='pending');
  const box = document.getElementById('rv-list');
  document.getElementById('rv-count').textContent = list.length+' 条待审';
  if(list.length===0){
    box.innerHTML = '<div class="empty">全部反馈已处理</div>';
    return;
  }
  box.innerHTML = list.map(f=>{
    const a = athOf(f.ath);
    return '<div class="rv'+(state.rvCur===f.id?' on':'')+'" data-rv="'+f.id+'">'+
      '<div class="rt"><b>'+a.name+' · '+f.type+'</b><span>'+f.time+'</span></div>'+
      '<div class="rs">'+f.short+'</div></div>';
  }).join('');
  box.querySelectorAll('.rv').forEach(el=>{
    el.onclick = ()=> showFeedback(el.dataset.rv);
  });
}
function showFeedback(id){
  state.rvCur = id;
  renderRvList();
  const f = FEEDBACKS.find(x=>x.id===id); if(!f) return;
  const a = athOf(f.ath);
  document.getElementById('rv-empty').style.display = 'none';
  document.getElementById('rv-body').style.display = 'block';
  document.getElementById('rv-id').textContent = f.id.toUpperCase()+' · '+f.time;
  document.getElementById('rv-ath').innerHTML =
    '<div class="ath-av">'+a.ini+'</div><div><div style="font-size:13.5px;font-weight:600">'+
    a.name+'</div><div style="font-size:10.5px;color:#868B90;margin-top:3px">'+
    a.sport+' · '+a.level+' · 最近训练 '+a.last+'</div></div>';
  document.getElementById('rv-text').textContent = f.text;
  document.getElementById('rv-data').innerHTML =
    '<div class="rv-data">'+
      '<div><span>ACWR</span><b style="color:'+(f.snap.acwr>1.3?'#FF6B3D':'#2BF0B4')+'">'+
        f.snap.acwr.toFixed(2)+'</b></div>'+
      '<div><span>周容量 kg</span><b>'+f.snap.vol.toLocaleString()+'</b></div>'+
      '<div><span>主观 RPE</span><b>'+f.snap.rpe+'</b></div>'+
      '<div><span>静息心率</span><b style="font-size:13px">'+f.snap.hr+'</b></div>'+
    '</div>';
  document.getElementById('rv-note').value = '';
}
function handleReview(pass){
  if(!state.rvCur){ toast('请先选择一条反馈'); return; }
  const note = document.getElementById('rv-note').value.trim();
  state.status[state.rvCur] = pass ? 'passed' : 'rejected';
  const f = FEEDBACKS.find(x=>x.id===state.rvCur);
  toast(pass ? ('已通过 '+athOf(f.ath).name+' 的反馈'+(note?'，意见已同步':'')
    ) : ('已打回 '+athOf(f.ath).name+' 的反馈'+(note?'，意见已发出':'')
    ));
  state.rvCur = null;
  document.getElementById('rv-body').style.display = 'none';
  document.getElementById('rv-empty').style.display = 'block';
  document.getElementById('rv-id').textContent = '--';
  renderRvList(); renderKPI();
}

/* ===== 视频队列 ===== */
function renderVideoTable(){
  const tb = document.querySelector('#vid-table tbody');
  tb.innerHTML = VIDEOS.map((v,i)=>{
    const st = state.vid[i] || v.st;
    const cls = st==='已完成' ? 'g' : st==='分析中' ? '' : 'w';
    return '<tr data-vid="'+i+'" class="'+(state.vidCur===i?'on':'')+'">'+
      '<td class="mono" style="font-size:11.5px;color:#9A9FA3">'+v.f+'</td>'+
      '<td>'+athOf(v.ath).name+'</td>'+
      '<td>'+v.act+'</td>'+
      '<td class="mono">'+v.dur+'</td>'+
      '<td><span class="tag '+cls+'">'+st+'</span></td>'+
      '<td class="mono">'+v.conf+'</td>'+
      '<td style="color:#868B90;font-size:11px">'+(v.concl? v.concl.slice(0,18)+'…' : '待生成')+'</td></tr>';
  }).join('');
  tb.querySelectorAll('tr').forEach(tr=>{
    tr.onclick = ()=> showVideo(+tr.dataset.vid);
  });
}
function showVideo(i){
  state.vidCur = i;
  renderVideoTable();
  const v = VIDEOS[i];
  const st = state.vid[i] || v.st;
  document.getElementById('vid-cur').textContent = v.f;
  const box = document.getElementById('vid-detail');
  box.className = '';
  if(!v.concl){
    box.innerHTML = '<div class="empty" style="padding:18px 0">该任务尚未生成分析结论，状态：'+st+'</div>';
    return;
  }
  box.innerHTML = '<div class="vd-grid">'+
    '<div class="vd-box"><b>运动员 / 动作</b><p>'+athOf(v.ath).name+' · '+v.act+'</p></div>'+
    '<div class="vd-box"><b>姿态置信度</b><p>'+v.conf+'</p></div>'+
    '<div class="vd-box"><b>时长</b><p>'+v.dur+'</p></div>'+
    '</div><div class="vd-box" style="margin-top:12px"><b>分析结论</b><p>'+v.concl+'</p></div>'+
    '<div class="vd-box" style="margin-top:12px"><b>建议动作</b><p>'+
    (v.concl.indexOf('骨盆后倾')>=0
      ? '① 负荷下调至 80kg；② 加做死虫式 3×10；③ 拍摄侧面视频复检腰椎曲度'
      : v.concl.indexOf('肘部下沉')>=0
      ? '① 接杠速度训练 5×3；② 暂不加重；③ 下次训练复拍对比'
      : '① 维持当前强度；② 每两周复拍一次建立基线')+'</p></div>';
}
/* 模拟分析推进 */
function tickVideo(){
  VIDEOS.forEach((v,i)=>{
    if((state.vid[i]||v.st)==='分析中'){
      state.vid[i] = '已完成';
      VIDEOS[i].conf = '91%';
      VIDEOS[i].concl = '下肢缓冲良好，落地膝角 138°，两侧对称性差 2%。整体质量评分 84/100，可继续当前强度。';
      if(state.view==='video'){ renderVideoTable(); }
      renderKPI();
    }
  });
}

/* ===== 团队负荷 ===== */
const WEEKS = ['W-3','W-2','W-1','本周'];
function renderHeat(){
  const allWeek = ATHLETES.flatMap(a=>{
    const base = a.week / 4;
    const f = [0.86, 0.94, 1.06, 1.14];
    return f.map((x,i)=> Math.round(base*x));
  });
  const max = Math.max(...allWeek, 1);
  const head = '<div class="heat-row hd"><div class="hn">运动员</div>'+
    WEEKS.map(w=>'<div class="heat-cell">'+w+'</div>').join('')+
    '<div class="hv">合计</div></div>';
  const rows = ATHLETES.map(a=>{
    const base = a.week / 4;
    const f = [0.86, 0.94, 1.06, 1.14];
    const vals = f.map(x=> Math.round(base*x));
    const cells = vals.map(v=>{
      const r = v / max;
      const col = r>0.72 ? 'rgba(255,107,61,'+(0.25+r*0.6)+')'
                : r>0.45 ? 'rgba(43,240,178,'+(0.2+r*0.55)+')'
                : 'rgba(43,240,178,'+(0.08+r*0.3)+')';
      return '<div class="heat-cell" style="background:'+col+'">'+v+'</div>';
    }).join('');
    return '<div class="heat-row"><div class="hn">'+a.name+'</div>'+cells+
      '<div class="hv">'+a.week.toLocaleString()+'</div></div>';
  }).join('');
  document.getElementById('heat').innerHTML = head + rows;
  const l = document.querySelectorAll('.heat-legend i');
  const cs = ['rgba(43,240,178,.15)','rgba(43,240,178,.4)','rgba(43,240,178,.7)','rgba(255,107,61,.85)'];
  l.forEach((el,i)=> el.style.background = cs[i]);
}
function renderRank(){
  const sorted = [...ATHLETES].sort((a,b)=> b.acwr - a.acwr);
  const max = Math.max(...ATHLETES.map(a=>a.acwr), 2);
  document.getElementById('rank').innerHTML = sorted.map(a=>{
    const w = Math.round(a.acwr / max * 100);
    const warn = a.acwr > 1.5;
    return '<div class="rk"><div style="font-size:11.5px;color:#A3A8AC">'+a.name+'</div>'+
      '<div class="bar"><i class="'+(warn?'warn':'')+'" style="width:'+w+'%"></i></div>'+
      '<div class="v'+(warn?' warn':'')+'">'+a.acwr.toFixed(2)+'</div></div>';
  }).join('');
}

/* ===== 视图切换 ===== */
const TITLES = {
  roster:['运动员名册','队伍负荷与训练合规总览'],
  assign:['计划下发','周期模板 → 周强度配置 → 批量下发'],
  review:['反馈审阅','运动员主观反馈 · 系统数据对照 · 教练裁定'],
  video:['视频分析队列','姿态识别任务状态与动作质量结论'],
  team:['团队负荷','负荷热力矩阵与 ACWR 横向对比']
};
function switchView(v){
  state.view = v;
  document.querySelectorAll('.nav-item').forEach(n=>n.classList.toggle('on', n.dataset.view===v));
  document.querySelectorAll('.view').forEach(s=>s.classList.toggle('on', s.id==='v-'+v));
  document.getElementById('view-title').textContent = TITLES[v][0];
  document.getElementById('view-sub').textContent = TITLES[v][1];
  document.getElementById('main').scrollTop = 0;
  if(v==='assign'){ renderPick(); renderTemplates(); renderWeekCfg(); }
  if(v==='review'){
    renderRvList();
    const first = FEEDBACKS.find(f=>statusOf(f.id)==='pending');
    if(first && !state.rvCur) showFeedback(first.id);
  }
  if(v==='video'){ renderVideoTable(); }
  if(v==='team'){ renderHeat(); renderRank(); }
  if(v==='roster'){ renderRoster(); renderKPI(); }
}

/* ===== 初始化 ===== */
function boot(){
  /* 数据打通：移动端提交的反馈进入「反馈审阅」队列 */
  if(window.FitTwin){
    var pullFb = function(){
      var ext = window.FitTwin.asCoachFeedbacks().filter(function(f){
        return !FEEDBACKS.some(function(x){ return x.short === f.short && x.ath === f.ath; });
      });
      if(ext.length){ FEEDBACKS.push.apply(FEEDBACKS, ext); return true; }
      return false;
    };
    pullFb();
    window.FitTwin.on(function(){ if(pullFb()){ renderRvList(); renderKPI(); } });
  }
  document.getElementById('today-txt').textContent = todayStr();
  document.getElementById('dr-close').onclick = closeDrawer;
  document.getElementById('drawer-mask').onclick = closeDrawer;
  document.getElementById('a-submit').onclick = submitPlan;
  document.getElementById('a-start').value = todayStr();
  document.getElementById('rv-pass').onclick = ()=> handleReview(true);
  document.getElementById('rv-reject').onclick = ()=> handleReview(false);

  document.querySelectorAll('.nav-item').forEach(n=>{
    n.onclick = ()=> switchView(n.dataset.view);
  });
  document.querySelectorAll('#a-weeks span').forEach(el=>{
    el.onclick = ()=>{
      document.querySelectorAll('#a-weeks span').forEach(x=>x.classList.remove('on'));
      el.classList.add('on');
      state.weeks = +el.dataset.n;
      renderWeekCfg();
    };
  });
  renderKPI();
  renderRoster();
  switchView('roster');
  setTimeout(tickVideo, 6000);
}
if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', boot); else boot();

})();
