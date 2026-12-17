/* FIT-TWIN · IIFE 作用域包裹（SPA 化改造） */
(function () {
'use strict';
/* ===== FIT-TWIN 训练分析视图 · 数据层 ===== */
const C = { cyan:'#2BF0B4', green:'#6BFFD0', warn:'#FF6B3D', dim:'#868B90', txt:'#E7E9EA' };

/* --- 六类运动目录 Category --- */
const CATEGORIES = [
  { id:'strength', cn:'力量训练', en:'STRENGTH', desc:'以抗阻负荷为主，容量与强度可量化', metric:'容量 kg / 1RM 百分比' },
  { id:'endurance', cn:'耐力有氧', en:'ENDURANCE', desc:'长时间稳态供能，关注配速与心率区间', metric:'距离 km / 配速 / TRIMP' },
  { id:'hiit', cn:'高强度间歇', en:'HIIT', desc:'短时高功率输出，负荷波动剧烈', metric:'区间时长 / 峰值功率' },
  { id:'mobility', cn:'柔韧康复', en:'MOBILITY', desc:'关节活动度与软组织恢复', metric:'ROM 角度 / 疼痛评分' },
  { id:'ball', cn:'球类对抗', en:'BALL GAME', desc:'技战术与对抗并存，负荷不可线性折算', metric:'上场时间 / 冲刺次数' },
  { id:'skill', cn:'专项技能', en:'SKILL', desc:'技术动作打磨，主观质量评分优先', metric:'动作评分 / 成功率' }
];

/* --- 项目定义 Sport：record_template / metric_rules / visualization --- */
const SPORTS = [
  { id:'squat',    name:'杠铃深蹲', en:'BACK SQUAT', cat:'strength',  viz:'肌群热力',
    fields:[{k:'weight',l:'重量 kg',t:'number',v:100},{k:'sets',l:'组数',t:'number',v:5},{k:'reps',l:'次数',t:'number',v:5}],
    rule:'容量 = 重量 × 组数 × 次数；1RM% 反查强度区间' },
  { id:'bench',    name:'卧推', en:'BENCH PRESS', cat:'strength',  viz:'肌群热力',
    fields:[{k:'weight',l:'重量 kg',t:'number',v:70},{k:'sets',l:'组数',t:'number',v:5},{k:'reps',l:'次数',t:'number',v:5}],
    rule:'容量 = 重量 × 组数 × 次数' },
  { id:'deadlift', name:'硬拉', en:'DEADLIFT', cat:'strength',  viz:'肌群热力',
    fields:[{k:'weight',l:'重量 kg',t:'number',v:130},{k:'sets',l:'组数',t:'number',v:3},{k:'reps',l:'次数',t:'number',v:5}],
    rule:'容量 = 重量 × 组数 × 次数；腰背负荷加权 1.2' },
  { id:'run',      name:'跑步', en:'RUNNING', cat:'endurance', viz:'轨迹路线',
    fields:[{k:'dist',l:'距离 km',t:'number',v:6},{k:'pace',l:'配速 分/km',t:'text',v:'5:20'}],
    rule:'TRIMP = 时长 × 心率储备比；配速换算等效负荷' },
  { id:'cycle',    name:'骑行', en:'CYCLING', cat:'endurance', viz:'轨迹路线',
    fields:[{k:'dist',l:'距离 km',t:'number',v:25},{k:'np',l:'标准化功率 W',t:'number',v:180}],
    rule:'TSS = (时长 × NP × IF) / (FTP × 3600) × 100' },
  { id:'swim',     name:'游泳', en:'SWIMMING', cat:'endurance', viz:'轨迹路线',
    fields:[{k:'dist',l:'距离 m',t:'number',v:1500},{k:'pace',l:'配速 分/100m',t:'text',v:'2:05'}],
    rule:'按泳姿加权 MET，自由泳 1.0 / 蛙泳 0.9' },
  { id:'hiit',     name:'HIIT 循环', en:'HIIT CIRCUIT', cat:'hiit',      viz:'节奏波形',
    fields:[{k:'rounds',l:'轮数',t:'number',v:6},{k:'per',l:'单轮秒',t:'number',v:40}],
    rule:'负荷 = 时长 × RPE × 1.15（间歇加权）' },
  { id:'mobility', name:'活动度训练', en:'MOBILITY', cat:'mobility',  viz:'无',
    fields:[{k:'rom',l:'平均 ROM 度',t:'number',v:95}],
    rule:'负荷轻微衰减 0.6，不计入急慢性负荷主曲线' },
  { id:'basket',   name:'篮球对抗', en:'BASKETBALL', cat:'ball',      viz:'轨迹路线',
    fields:[{k:'minutes',l:'上场分钟',t:'number',v:40},{k:'sprint',l:'冲刺次数',t:'number',v:18}],
    rule:'负荷 = 上场分钟 × RPE；冲刺次数单独统计' },
  { id:'form',     name:'技术动作打磨', en:'FORM DRILL', cat:'skill',     viz:'节奏波形',
    fields:[{k:'score',l:'动作评分',t:'number',v:82}],
    rule:'以评分与视频分析结论为主，负荷按 RPE 折算' }
];

/* --- 训练记录 Session --- */
const state = { records:[], sport:null, view:'overview', charts:{} };

function pad(n){ return n<10 ? '0'+n : ''+n; }
function dayStr(d){ return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()); }
function addDays(d,n){ const x=new Date(d); x.setDate(x.getDate()+n); return x; }
function sportOf(id){ return SPORTS.find(s=>s.id===id) || SPORTS[0]; }
function catOf(id){ return CATEGORIES.find(c=>c.id===id) || CATEGORIES[0]; }

/* 单条记录负荷 / 容量 */
function calcLoad(r){
  const base = r.dur * r.rpe;
  if(r.sport==='hiit') return Math.round(base*1.15);
  if(r.sport==='mobility') return Math.round(base*0.6);
  if(r.sport==='deadlift') return Math.round(base*1.2);
  return Math.round(base);
}
function calcVolume(r){
  if(r.extra && r.extra.weight && r.extra.sets && r.extra.reps)
    return r.extra.weight * r.extra.sets * r.extra.reps;
  return 0;
}
function volLabel(r){
  const v = calcVolume(r);
  if(v>0) return v.toLocaleString()+' kg';
  if(r.extra && r.extra.dist) return r.extra.dist + (r.sport==='swim'?' m':' km');
  if(r.extra && r.extra.rounds) return r.extra.rounds+' 轮';
  if(r.extra && r.extra.minutes) return r.extra.minutes+' min';
  return '—';
}

/* 生成 28 天模拟数据 */
function seedData(){
  const today = new Date();
  const pool = ['squat','squat','bench','deadlift','run','run','hiit','cycle','mobility','form','basket'];
  const out = [];
  for(let i=27;i>=0;i--){
    // 每周 5 练（含真实打卡日会被覆盖）
    if(i%7===3 || i%7===6) continue;
    const sid = pool[Math.floor(Math.random()*pool.length)];
    const sp = sportOf(sid);
    const d = addDays(today,-i);
    const rpe = 6 + Math.floor(Math.random()*4);
    const dur = sid==='run'? 35+Math.floor(Math.random()*30)
              : sid==='mobility'? 20
              : sid==='hiit'? 30 : 60;
    const extra = {};
    sp.fields.forEach(f=>{ extra[f.k] = f.t==='number'
      ? Math.round(f.v * (0.88+Math.random()*0.28)) : f.v; });
    const rec = { id:'r'+i, date:dayStr(d), sport:sid, dur, rpe, extra, note:'' };
    rec.load = calcLoad(rec);
    out.push(rec);
  }
  return out;
}

/* ===== 指标计算 ===== */
function daysBack(n){
  const today = new Date(), arr = [];
  for(let i=n-1;i>=0;i--) arr.push(dayStr(addDays(today,-i)));
  return arr;
}
function loadByDay(days){
  const m = {}; days.forEach(d=>m[d]=0);
  state.records.forEach(r=>{ if(m[r.date]!==undefined) m[r.date]+=r.load; });
  return days.map(d=>m[d]);
}
function sum(a){ return a.reduce((x,y)=>x+y,0); }
function avg(a){ return a.length? sum(a)/a.length : 0; }

function metrics(){
  const d28 = daysBack(28);
  const daily = loadByDay(d28);
  const acute   = Math.round(avg(daily.slice(-7)));
  const chronic = Math.round(avg(daily));
  const acwr = chronic>0 ? +(acute/chronic).toFixed(2) : 0;
  const weekStart = 7;
  const vol = state.records.reduce((s,r)=>{
    const d = new Date(r.date);
    return (new Date()-d)/86400000 <= 7 ? s + calcVolume(r) : s;
  },0);
  return { daily, d28, acute, chronic, acwr, vol };
}
function acwrTag(v){
  if(v===0) return {txt:'无数据', cls:''};
  if(v<0.8)  return {txt:'负荷偏低', cls:'g'};
  if(v<=1.3) return {txt:'安全区', cls:'g'};
  if(v<=1.5) return {txt:'偏高', cls:'w'};
  return {txt:'损伤风险', cls:'w'};
}

/* ===== 图表公共配置 ===== */
const gridBase = { left:46, right:18, top:26, bottom:32 };
const axisStyle = {
  axisLine:{ lineStyle:{ color:'rgba(43,240,178,.2)' } },
  axisLabel:{ color:C.dim, fontSize:10, fontFamily:'Consolas' },
  splitLine:{ lineStyle:{ color:'rgba(43,240,178,.07)' } }
};
function initChart(id){
  const el = document.getElementById(id);
  if(!el) return null;
  if(state.charts[id]) state.charts[id].dispose();
  const c = echarts.init(el, null, { renderer:'canvas' });
  state.charts[id] = c;
  return c;
}

/* ===== 渲染：总览 ===== */
function renderKPI(){
  const m = metrics();
  document.getElementById('k-acute').textContent   = m.acute;
  document.getElementById('k-chronic').textContent = m.chronic;
  const t = acwrTag(m.acwr);
  const el = document.getElementById('k-acwr');
  el.textContent = m.acwr || '--';
  el.style.color = m.acwr>1.3 ? C.warn : C.cyan;
  const tag = document.getElementById('k-acwr-tag');
  tag.textContent = t.txt;
  tag.style.color = m.acwr>1.3 ? C.warn : C.green;
  document.getElementById('k-vol').textContent = m.vol.toLocaleString();
  document.getElementById('sf-vol').textContent = m.vol.toLocaleString()+' kg';
  document.getElementById('sf-acwr').textContent = m.acwr || '--';
  document.getElementById('sf-acwr').style.color = m.acwr>1.3 ? C.warn : C.green;
  document.getElementById('range-txt').textContent = m.d28[0]+' ~ '+m.d28[27];
}

function renderVolChart(){
  const m = metrics(), c = initChart('chart-vol'); if(!c) return;
  c.setOption({
    grid:{ ...gridBase, left:52 },
    tooltip:{ trigger:'axis', backgroundColor:'rgba(5,10,18,.94)',
      borderColor:'rgba(43,240,178,.35)', textStyle:{ color:C.txt, fontSize:11 } },
    xAxis:{ type:'category', data:m.d28.map(d=>d.slice(5)), ...axisStyle, boundaryGap:false,
      axisLabel:{ ...axisStyle.axisLabel, interval:3 } },
    yAxis:{ type:'value', ...axisStyle },
    series:[{
      name:'日负荷 AU', type:'line', data:m.daily, smooth:true, symbol:'circle', symbolSize:4,
      lineStyle:{ width:2, color:C.cyan, shadowColor:'rgba(43,240,178,.6)', shadowBlur:10 },
      itemStyle:{ color:C.cyan },
      areaStyle:{ color:new echarts.graphic.LinearGradient(0,0,0,1,[
        { offset:0, color:'rgba(43,240,178,.34)' },{ offset:1, color:'rgba(43,240,178,0)' }]) }
    },{
      name:'7日均线', type:'line', smooth:true, symbol:'none',
      data:m.daily.map((_,i,a)=>{
        const s = a.slice(Math.max(0,i-6), i+1); return Math.round(avg(s));
      }),
      lineStyle:{ width:1.5, color:C.green, type:'dashed' }
    }]
  });
}

function renderAcwrChart(){
  const m = metrics(), c = initChart('chart-acwr'); if(!c) return;
  const daily = m.daily;
  const acwrSeries = daily.map((_,i)=>{
    if(i<7) return null;
    const a = avg(daily.slice(i-6,i+1));
    const ch = avg(daily.slice(Math.max(0,i-27),i+1));
    return ch>0 ? +(a/ch).toFixed(2) : null;
  });
  c.setOption({
    grid:{ ...gridBase, left:44 },
    tooltip:{ trigger:'axis', backgroundColor:'rgba(5,10,18,.94)',
      borderColor:'rgba(43,240,178,.35)', textStyle:{ color:C.txt, fontSize:11 } },
    xAxis:{ type:'category', data:m.d28.map(d=>d.slice(5)), ...axisStyle,
      axisLabel:{ ...axisStyle.axisLabel, interval:3 } },
    yAxis:{ type:'value', min:0, max:2, ...axisStyle },
    series:[{
      name:'ACWR', type:'line', data:acwrSeries, smooth:true, connectNulls:true,
      symbol:'circle', symbolSize:3,
      lineStyle:{ width:2, color:C.green, shadowColor:'rgba(107,255,208,.55)', shadowBlur:12 },
      itemStyle:{ color:C.green },
      markArea:{ silent:true, itemStyle:{ color:'rgba(107,255,208,.07)' },
        data:[[{ yAxis:0.8 },{ yAxis:1.3 }]] },
      markLine:{ silent:true, symbol:'none',
        lineStyle:{ color:'rgba(255,107,61,.65)', type:'dashed', width:1 },
        label:{ color:C.warn, fontSize:9, formatter:'高危 1.5' },
        data:[{ yAxis:1.5 }] }
    }]
  });
}

function renderMuscleChart(){
  const c = initChart('chart-muscle'); if(!c) return;
  const groups = { '股四头':'squat', '臀腿后链':'deadlift', '胸肩':'bench', '心肺':'run', '全身代谢':'hiit' };
  const data = Object.entries(groups).map(([k,sid])=>{
    return state.records.filter(r=>r.sport===sid).reduce((s,r)=>s+r.load,0);
  });
  const max = Math.max(...data, 1);
  c.setOption({
    grid:{ left:66, right:26, top:14, bottom:22 },
    tooltip:{ backgroundColor:'rgba(5,10,18,.94)', borderColor:'rgba(43,240,178,.35)',
      textStyle:{ color:C.txt, fontSize:11 } },
    xAxis:{ type:'value', ...axisStyle, splitLine:{ show:false } },
    yAxis:{ type:'category', data:Object.keys(groups), ...axisStyle,
      axisLine:{ show:false }, splitLine:{ show:false } },
    series:[{
      type:'bar', data:data.map(v=>({ value:v,
        itemStyle:{ color:new echarts.graphic.LinearGradient(0,0,1,0,[
          { offset:0, color:'rgba(43,240,178,.35)' },{ offset:1, color:C.cyan }]) } })),
      barWidth:12, itemStyle:{ borderRadius:[0,6,6,0] },
      label:{ show:true, position:'right', color:C.dim, fontSize:10, fontFamily:'Consolas' },
      showBackground:true,
      backgroundStyle:{ color:'rgba(255,255,255,.03)', borderRadius:6 }
    }]
  });
}

function renderCatChart(){
  const c = initChart('chart-cat'); if(!c) return;
  const map = {};
  CATEGORIES.forEach(k=>map[k.id]=0);
  state.records.forEach(r=>{ const sp = sportOf(r.sport); map[sp.cat] += r.load; });
  const data = CATEGORIES.map(k=>({ name:k.cn, value: map[k.id] })).filter(d=>d.value>0);
  c.setOption({
    tooltip:{ backgroundColor:'rgba(5,10,18,.94)', borderColor:'rgba(43,240,178,.35)',
      textStyle:{ color:C.txt, fontSize:11 }, valueFormatter:v=>v+' AU' },
    legend:{ bottom:0, textStyle:{ color:C.dim, fontSize:10 }, itemWidth:9, itemHeight:9 },
    color:[C.cyan, C.green, '#E8B45C', '#F2A15C', '#FFB13D', '#FF6B3D'],
    series:[{
      type:'pie', radius:['46%','70%'], center:['50%','44%'], avoidLabelOverlap:true,
      itemStyle:{ borderColor:'#060608', borderWidth:2 },
      label:{ color:C.dim, fontSize:10, formatter:'{b}\n{d}%' },
      labelLine:{ lineStyle:{ color:'rgba(43,240,178,.3)' }, length:8, length2:8 },
      data
    }]
  });
}

function renderRecent(){
  const box = document.getElementById('recent-list');
  const list = [...state.records].sort((a,b)=> b.date<a.date?-1:1).slice(-5).reverse();
  box.innerHTML = list.map(r=>{
    const sp = sportOf(r.sport);
    return '<div class="rec-item"><div><div class="n">'+sp.name+
      ' <span class="tag">'+catOf(sp.cat).cn+'</span></div>'+
      '<div class="d">'+r.date+' · '+r.dur+'min · RPE '+r.rpe+'</div></div>'+
      '<div class="v">'+volLabel(r)+'</div></div>';
  }).join('') || '<div class="d" style="color:#868B90;font-size:12px">暂无记录</div>';
}

/* ===== 渲染：训练记录 ===== */
function buildSportOptions(){
  const sel = document.getElementById('f-sport');
  sel.innerHTML = CATEGORIES.map(cat=>{
    const items = SPORTS.filter(s=>s.cat===cat.id);
    return '<optgroup label="'+cat.cn+'">'+
      items.map(s=>'<option value="'+s.id+'">'+s.name+'</option>').join('')+'</optgroup>';
  }).join('');
}
function buildExtraFields(){
  const sid = document.getElementById('f-sport').value;
  const sp = sportOf(sid);
  state.sport = sid;
  const box = document.getElementById('extra-fields');
  box.innerHTML = sp.fields.map(f=>
    '<label>'+f.l+'</label><input type="'+(f.t==='number'?'number':'text')+
    '" id="x-'+f.k+'" value="'+f.v+'">'
  ).join('');
  document.getElementById('f-dur').value =
    sid==='run'?45 : sid==='mobility'?25 : sid==='hiit'?30 : 60;
}
function addRecord(){
  const sid = document.getElementById('f-sport').value;
  const sp = sportOf(sid);
  const dur = +document.getElementById('f-dur').value || 60;
  const rpe = +document.getElementById('f-rpe').value;
  const date = document.getElementById('f-date').value || dayStr(new Date());
  const note = document.getElementById('f-note').value;
  const extra = {};
  sp.fields.forEach(f=>{
    const el = document.getElementById('x-'+f.k);
    if(el) extra[f.k] = f.t==='number' ? (+el.value||0) : el.value;
  });
  const rec = { id:'r'+Date.now(), date, sport:sid, dur, rpe, extra, note };
  rec.load = calcLoad(rec);
  state.records.push(rec);
  document.getElementById('f-note').value = '';
  document.getElementById('f-date').value = dayStr(new Date());
  renderAll();
  return rec;
}

function renderLogTable(){
  const tb = document.querySelector('#log-table tbody');
  const list = [...state.records].sort((a,b)=> b.date<a.date?-1:1);
  document.getElementById('log-count').textContent = list.length+' 条';
  tb.innerHTML = list.map(r=>{
    const sp = sportOf(r.sport);
    const tagCls = r.load>=700 ? 'w' : r.load>=400 ? '' : 'g';
    return '<tr><td class="mono" style="font-size:11.5px;color:#9A9FA3">'+r.date+'</td>'+
      '<td>'+sp.name+'</td>'+
      '<td class="mono">'+r.dur+'′</td>'+
      '<td class="mono">'+r.rpe+'</td>'+
      '<td>'+volLabel(r)+'</td>'+
      '<td><span class="tag '+tagCls+'">'+r.load+'</span></td></tr>';
  }).join('');
}

/* ===== 渲染：负荷监控 ===== */
function renderLoadCharts(){
  const m = metrics();
  const c1 = initChart('chart-load2');
  if(c1){
    const ewma = (arr, span)=>{
      const a = 2/(span+1); let prev = arr[0], out = [];
      arr.forEach(v=>{ prev = a*v + (1-a)*prev; out.push(Math.round(prev)); });
      return out;
    };
    c1.setOption({
      grid:{ ...gridBase, left:52 },
      tooltip:{ trigger:'axis', backgroundColor:'rgba(5,10,18,.94)',
        borderColor:'rgba(43,240,178,.35)', textStyle:{ color:C.txt, fontSize:11 } },
      legend:{ top:0, right:0, textStyle:{ color:C.dim, fontSize:10 }, itemWidth:10, itemHeight:8 },
      xAxis:{ type:'category', data:m.d28.map(d=>d.slice(5)), ...axisStyle,
        boundaryGap:false, axisLabel:{ ...axisStyle.axisLabel, interval:3 } },
      yAxis:{ type:'value', name:'AU', nameTextStyle:{ color:C.dim, fontSize:10 }, ...axisStyle },
      series:[
        { name:'急性负荷 EWMA-7', type:'line', data:ewma(m.daily,7), smooth:true, symbol:'none',
          lineStyle:{ width:2.2, color:C.cyan, shadowColor:'rgba(43,240,178,.6)', shadowBlur:10 } },
        { name:'慢性负荷 EWMA-28', type:'line', data:ewma(m.daily,28), smooth:true, symbol:'none',
          lineStyle:{ width:2, color:C.green, type:'dashed' } },
        { name:'日负荷', type:'bar', data:m.daily, barWidth:'45%',
          itemStyle:{ color:'rgba(43,240,178,.22)', borderRadius:[3,3,0,0] } }
      ]
    });
  }

  const c2 = initChart('chart-week');
  if(c2){
    const catLoad = {};
    CATEGORIES.forEach(k=>catLoad[k.id] = {});
    state.records.forEach(r=>{
      const wk = weekIndex(r.date, m.d28);
      if(wk<0) return;
      const sp = sportOf(r.sport);
      catLoad[sp.cat][wk] = (catLoad[sp.cat][wk]||0) + r.load;
    });
    const wks = ['W1','W2','W3','W4'];
    const active = CATEGORIES.filter(k=>{
      return wks.some((_,i)=> Object.values(catLoad[k.id]).some(v=>v));
    });
    c2.setOption({
      grid:{ ...gridBase, left:48, bottom:44 },
      tooltip:{ trigger:'axis', axisPointer:{ type:'shadow' },
        backgroundColor:'rgba(5,10,18,.94)', borderColor:'rgba(43,240,178,.35)',
        textStyle:{ color:C.txt, fontSize:11 } },
      legend:{ bottom:0, textStyle:{ color:C.dim, fontSize:9.5 }, itemWidth:9, itemHeight:8 },
      color:[C.cyan, C.green, '#E8B45C', '#F2A15C', '#FFB13D', '#FF6B3D'],
      xAxis:{ type:'category', data:wks, ...axisStyle, splitLine:{ show:false } },
      yAxis:{ type:'value', ...axisStyle },
      series: active.map(k=>({
        name:k.cn, type:'bar', stack:'l', barWidth:'46%',
        itemStyle:{ borderColor:'#060608', borderWidth:1 },
        data: wks.map((_,i)=> catLoad[k.id][i]||0)
      }))
    });
  }
  renderAlerts(m);
}
function weekIndex(dateStr, d28){
  const idx = d28.indexOf(dateStr);
  if(idx<0) return -1;
  return Math.floor(idx/7);
}

function renderAlerts(m){
  const box = document.getElementById('alerts');
  const out = [];
  const t = acwrTag(m.acwr);
  if(m.acwr>1.5){
    out.push({ cls:'warn', t:'ACWR 超出高危阈值',
      s:'当前比值 '+m.acwr+'，高于 1.5。建议本周下调容量 20–30%，取消力竭组，先补睡眠与蛋白摄入。' });
  } else if(m.acwr>1.3){
    out.push({ cls:'warn', t:'负荷快速爬升',
      s:'比值 '+m.acwr+' 已进入 1.3–1.5 偏高区。本周新增负荷不宜再叠加，维持现状观察 3–5 天。' });
  } else if(m.acwr<0.8 && m.acwr>0){
    out.push({ cls:'info', t:'负荷低于维持区间',
      s:'比值 '+m.acwr+'，低于 0.8。若处于减量周属正常；若为常态，可上调 10–15% 容量以维持适应。' });
  } else {
    out.push({ cls:'ok', t:'负荷处于安全区间',
      s:'比值 '+m.acwr+'，落在 0.8–1.3 最优区间，急性与慢性负荷匹配良好，可按计划推进。' });
  }
  const strengthLoad = state.records.filter(r=>sportOf(r.sport).cat==='strength')
    .reduce((s,r)=>s+r.load,0);
  const total = state.records.reduce((s,r)=>s+r.load,0) || 1;
  const pct = Math.round(strengthLoad/total*100);
  out.push({ cls:'info', t:'训练结构',
    s:'力量类项目占总负荷 '+pct+'%，共 '+state.records.length+' 次训练记录；有氧与专项占比 '+(100-pct)+'%。' });
  const last7 = state.records.filter(r=>{
    return (new Date() - new Date(r.date))/86400000 <= 7;
  }).length;
  out.push({ cls: last7>=3?'ok':'warn', t:'训练频次',
    s:'近 7 天完成 '+last7+' 次训练。'+(last7>=4?'频次达标，注意单次容量不要过度堆积。':
      '低于建议的 3–5 次，恢复充足但适应刺激偏少。') });

  box.innerHTML = out.map(o=>
    '<div class="alert '+o.cls+'"><div><b>'+o.t+'</b><span>'+o.s+'</span></div></div>'
  ).join('');
}

/* ===== 渲染：周期化计划 ===== */
const PLAN = [
  { wk:'W1 适应', ttl:'解剖适应 · 中等容量', sub:'深蹲/卧推 5×5 @70% · 容量基准周', pct:72, au:'VD 基准' },
  { wk:'W2 强化', ttl:'负荷递进 · 强度上行', sub:'主项 +5kg 或 +1 组 · 引入硬拉 3×5', pct:88, au:'+18%' },
  { wk:'W3 冲击', ttl:'峰值刺激 · 接近极限',  sub:'主项 @82% 3×3 · 减少辅助动作', pct:100, au:'+32%' },
  { wk:'W4 减量', ttl:'超量恢复 · DELOAD',  sub:'容量降至 55% · 保留技术练习', pct:55, au:'-45%' }
];
function renderPlan(){
  const box = document.getElementById('plan-body');
  box.innerHTML = PLAN.map((p,i)=>{
    const cur = i===1;
    return '<div class="plan-row">'+
      '<div class="wk">'+p.wk+(cur?' <span class="tag g" style="margin-left:4px">当前</span>':'')+'</div>'+
      '<div class="ttl">'+p.ttl+'<small>'+p.sub+'</small></div>'+
      '<div class="bar-wrap"><i style="width:'+p.pct+'%"></i></div>'+
      '<div class="au">'+p.au+'</div></div>';
  }).join('');
}

/* ===== 渲染：运动种类 ===== */
function renderSports(){
  document.getElementById('cat-list').innerHTML = CATEGORIES.map(k=>{
    const n = SPORTS.filter(s=>s.cat===k.id).length;
    return '<div class="cat-card" data-cat="'+k.id+'">'+
      '<div class="cn">'+k.cn+'</div><div class="ce">'+k.en+'</div>'+
      '<div class="cd">'+k.desc+'</div>'+
      '<div class="cm">'+n+' 个项目 · '+k.metric+'</div></div>';
  }).join('');
  document.querySelectorAll('.cat-card').forEach(el=>{
    el.onclick = ()=>{ renderSportList(el.dataset.cat); };
  });

  document.getElementById('sport-list').innerHTML = SPORTS.map(s=>{
    const cat = catOf(s.cat);
    return '<div class="sport-item"><div class="sn">'+s.name+
      '<em>'+s.en+'</em> <span class="tag" style="font-size:9.5px">'+cat.cn+'</span></div>'+
      '<div class="sd"><b>记录模板</b>：'+s.fields.map(f=>f.l).join(' / ')+
      ' &nbsp;|&nbsp; <b>可视化</b>：'+s.viz+'<br><b>指标规则</b>：'+s.rule+'</div></div>';
  }).join('');
}
function renderSportList(catId){
  const list = SPORTS.filter(s=>s.cat===catId);
  const cat = catOf(catId);
  document.getElementById('sport-list').innerHTML = list.map(s=>
    '<div class="sport-item"><div class="sn">'+s.name+'<em>'+s.en+'</em></div>'+
    '<div class="sd"><b>记录模板</b>：'+s.fields.map(f=>f.l).join(' / ')+
    ' &nbsp;|&nbsp; <b>可视化</b>：'+s.viz+'<br><b>指标规则</b>：'+s.rule+'</div></div>'
  ).join('') || '<div style="color:#868B90;font-size:12px">该类下暂无项目</div>';
  const opt = document.getElementById('f-sport');
  if(opt) opt.value = list[0].id;
}

/* ===== 渲染：动作库 ===== */
const LIB = [
  { n:'杠铃深蹲', m:'股四头 · 臀', t:'力量', d:'膝髋同步屈伸，杠位斜方肌上部' },
  { n:'罗马尼亚硬拉', m:'腘绳肌 · 竖脊肌', t:'力量', d:'髋铰链主导，杠贴腿下行' },
  { n:'卧推', m:'胸大肌 · 三角肌前束', t:'力量', d:'肩胛后缩下沉，杠触胸中下段' },
  { n:'引体向上', m:'背阔肌 · 肱二头', t:'力量', d:'肩胛先下沉再屈肘' },
  { n:'保加利亚分腿蹲', m:'臀 · 股四头', t:'力量', d:'后腿抬高，重心落在前脚中足' },
  { n:'悬垂举腿', m:'腹直肌 · 髂腰肌', t:'力量', d:'骨盆后倾卷腹，避免甩腿' },
  { n:'箱式跳', m:'下肢爆发', t:'爆发', d:'落地缓冲屈髋屈膝，膝不内扣' },
  { n:'高翻', m:'全身 · 后链', t:'爆发', d:'三关节伸展后快速接杠' },
  { n:'农夫行走', m:'前臂 · 斜方肌 · 核心', t:'功能', d:'躯干直立，步幅稳定不晃' },
  { n:'死虫式', m:'核心抗伸展', t:'康复', d:'腰部贴地，对侧手脚缓慢伸展' },
  { n:'猫牛式', m:'脊柱活动度', t:'康复', d:'呼吸驱动节段性屈伸' },
  { n:'髋关节 90/90', m:'髋内外旋', t:'康复', d:'骨盆中立下完成旋转切换' }
];
function renderLib(){
  document.getElementById('lib-list').innerHTML = LIB.map(x=>
    '<div class="lib-item"><div class="ln">'+x.n+'</div>'+
    '<div class="lm">'+x.m+'</div>'+
    '<div class="lt">'+x.t+'</div>'+
    '<div class="lm" style="font-size:10.5px">'+x.d+'</div></div>'
  ).join('');
}

/* ===== 视图切换 ===== */
const TITLES = {
  overview:['训练分析总览','运动员训练数据驾驶舱 · 数据来源：手动录入 / 穿戴同步'],
  record:['训练记录录入','按运动种类动态生成记录模板 · Session 统一外壳 + extra 扩展'],
  load:['负荷监控','急性/慢性负荷平衡 · ACWR 损伤风险预警'],
  plan:['周期化计划','三层周期结构 · 训练量与强度自动分配'],
  sport:['运动种类体系','Category 六类目录 · Sport 项目定义三属性'],
  library:['动作库','标准化动作库 · 供训练录入与视频分析共用']
};
function switchView(v){
  state.view = v;
  document.querySelectorAll('.nav-item').forEach(n=>n.classList.toggle('on', n.dataset.view===v));
  document.querySelectorAll('.view').forEach(s=>s.classList.toggle('on', s.id==='v-'+v));
  document.getElementById('view-title').textContent = TITLES[v][0];
  document.getElementById('view-sub').textContent = TITLES[v][1];
  setTimeout(()=>{ renderCharts(); }, 30);
  const sc = document.getElementById('main'); sc.scrollTop = 0;
}

function renderCharts(){
  if(state.view==='overview'){
    renderVolChart(); renderAcwrChart(); renderMuscleChart(); renderCatChart();
  }
  if(state.view==='load'){ renderLoadCharts(); }
  Object.values(state.charts).forEach(c=>{ try{ c.resize(); }catch(e){} });
}

function renderAll(){
  renderKPI(); renderLogTable(); renderRecent(); renderPlan(); renderCharts();
  if(state.view==='load') renderAlerts(metrics());
}

/* ===== 初始化 ===== */
function boot(){
  state.records = seedData();
  /* 数据打通：并入移动端打卡记录，并跟随其它标签页实时刷新 */
  if(window.FitTwin){
    var mergeStore = function(){
      var real = window.FitTwin.asAnalysisRecords();
      var hit = {}; real.forEach(function(r){ hit[r.date] = 1; });
      /* 真实打卡优先：同一天已由移动端上报的，替换掉演示种子记录，避免重复计数 */
      var demo = seedData().filter(function(r){ return !hit[r.date]; });
      state.records = demo.concat(real);
    };
    mergeStore();
    window.FitTwin.on(function(){ mergeStore(); renderAll(); });
  }
  buildSportOptions();
  buildExtraFields();
  renderSports();
  renderLib();
  renderPlan();
  document.getElementById('f-date').value = dayStr(new Date());
  document.getElementById('f-rpe').oninput = e=>{
    document.getElementById('f-rpe-val').textContent = e.target.value;
  };
  document.getElementById('f-sport').onchange = buildExtraFields;
  document.getElementById('f-submit').onclick = ()=>{ addRecord(); };
  document.querySelectorAll('.nav-item').forEach(n=>{
    n.onclick = ()=> switchView(n.dataset.view);
  });
  renderKPI(); renderLogTable(); renderRecent();
  switchView('overview');
  window.addEventListener('resize', ()=>{
    Object.values(state.charts).forEach(c=>{ try{ c.resize(); }catch(e){} });
  });
}
if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', boot); else boot();

})();
