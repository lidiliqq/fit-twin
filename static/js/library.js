/* ============================================================
   FIT-TWIN · 动作库与 3D 动作示范  library.js
   Part 1 / 3 : 动作数据 + 左栏列表 + 右栏详情
   ============================================================ */
(function () {
  'use strict';

  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };

  /* ---------------- 动作数据 ---------------- */
  var ACTIONS = [
    {
      id: 'squat', name: '杠铃深蹲', en: 'Barbell Back Squat',
      part: '下肢', mode: '蹲', anim: 'squat', equip: '杠铃 · 深蹲架', dyn: true,
      muscles: { main: ['股四头肌', '臀大肌'], sub: ['腘绳肌', '竖脊肌', '核心'] },
      points: [
        '杠铃置于斜方肌上部，双手与肩同宽，肘部略向后下方收紧',
        '双脚与肩同宽，脚尖外展 15-30 度，重心落在足中',
        '屈髋屈膝同步下蹲，膝盖沿脚尖方向推开，不内扣',
        '下蹲至髋关节低于膝盖（大腿略低于水平）',
        '起身由髋膝共同伸展完成，全程脊柱保持刚性中立'
      ],
      faults: ['膝盖内扣，内侧副韧带受力过大', '屁股先起、躯干过度前倾变成早安式', '底部骨盆翻转（腰段屈曲）', '重心前移到脚尖，脚跟离地'],
      rx: { sets: '5 组 × 5 次', load: '75-85% 1RM', rpe: 'RPE 7-8', rest: '休息 180s' },
      alt: ['lunge', 'hinge', 'carry']
    },
    {
      id: 'hinge', name: '罗马尼亚硬拉', en: 'Romanian Deadlift',
      part: '下肢', mode: '铰链', anim: 'hinge', equip: '杠铃', dyn: true,
      muscles: { main: ['腘绳肌', '臀大肌'], sub: ['竖脊肌', '背阔肌', '前臂'] },
      points: [
        '站距与髋同宽，杠铃贴大腿，膝微屈约 15 度并锁定不变',
        '屈髋把臀部向后推，躯干刚性前倾，杠铃沿大腿下滑',
        '下至腘绳肌明显牵拉（通常膝盖下方），不追求触地',
        '伸髋收臀起身，杠铃贴腿返回，全程背部中立'
      ],
      faults: ['用腰椎弯曲代替屈髋（圆背）', '把动作做成深蹲，膝盖来回屈伸', '杠铃离身体太远，腰椎剪切力剧增', '顶部过度后仰顶髋'],
      rx: { sets: '4 组 × 8 次', load: '60-70% 1RM', rpe: 'RPE 6-7', rest: '休息 120s' },
      alt: ['squat', 'row', 'carry']
    },
    {
      id: 'lunge', name: '保加利亚分腿蹲', en: 'Bulgarian Split Squat',
      part: '下肢', mode: '蹲', anim: 'lunge', equip: '哑铃 · 训练凳', dyn: true,
      muscles: { main: ['股四头肌', '臀中肌'], sub: ['臀大肌', '核心', '内收肌'] },
      points: [
        '后脚脚背搭凳，前脚往前迈出约一大步距离',
        '躯干保持直立微前倾，重心压在前脚足中',
        '垂直下沉至前腿大腿接近水平，膝盖不超脚尖过多',
        '前脚全掌蹬地起身，顶点不完全锁死膝盖'
      ],
      faults: ['前脚离凳太近，膝盖前移压力过大', '骨盆左右倾斜、重心跑到后腿', '下沉幅度不足，臀中肌刺激不够', '躯干过度前倾变成单腿硬拉'],
      rx: { sets: '3 组 × 10 次/侧', load: '体重或 20-24kg', rpe: 'RPE 7', rest: '休息 90s' },
      alt: ['squat', 'hinge', 'carry']
    },
    {
      id: 'bench', name: '杠铃卧推', en: 'Barbell Bench Press',
      part: '上肢', mode: '水平推', anim: 'press', equip: '杠铃 · 卧推凳', dyn: true,
      muscles: { main: ['胸大肌', '肱三头肌'], sub: ['三角肌前束', '前锯肌'] },
      points: [
        '五点支撑：后脑、上背、臀部贴凳，双脚踩实地面',
        '肩胛骨后缩下沉，形成稳定上背平台',
        '杠铃下放至乳线附近，前臂垂直地面',
        '推起时肘部沿 45-70 度夹角发力，不完全外展'
      ],
      faults: ['肩胛骨松散前伸，肩前侧压力过大', '杠铃弹胸借力', '臀部离凳形成过度反弓', '手腕过度后折'],
      rx: { sets: '5 组 × 5 次', load: '70-80% 1RM', rpe: 'RPE 7-8', rest: '休息 150s' },
      alt: ['ohp', 'pushdown', 'curl'],
      note: '示范为站姿力线示意，重点看肩肘轨迹'
    },
    {
      id: 'ohp', name: '站姿杠铃肩推', en: 'Overhead Press',
      part: '上肢', mode: '垂直推', anim: 'press', equip: '杠铃', dyn: true,
      muscles: { main: ['三角肌前束', '肱三头肌'], sub: ['上斜方肌', '核心', '前锯肌'] },
      points: [
        '杠铃置于锁骨上方，握距略宽于肩',
        '收紧臀部与腹部，肋骨不外翻',
        '杠铃沿面部前方垂直上推，头部略后让位',
        '过顶后头部穿回，杠铃落在头顶正上方'
      ],
      faults: ['腰部过度反弓代偿', '推举轨迹绕道向前，力线断掉', '肘部过度外展成 90 度', '顶部耸肩借力'],
      rx: { sets: '4 组 × 6 次', load: '60-70% 1RM', rpe: 'RPE 7-8', rest: '休息 120s' },
      alt: ['bench', 'pushdown', 'antirotate']
    },
    {
      id: 'pushdown', name: '绳索三头下压', en: 'Cable Triceps Pushdown',
      part: '上肢', mode: '垂直推', anim: 'ext', equip: '龙门架 · 绳索', dyn: true,
      muscles: { main: ['肱三头肌'], sub: ['肘肌', '前臂'] },
      points: [
        '站距与肩同宽，上身微前倾约 10 度',
        '上臂夹紧躯干两侧并固定，仅前臂运动',
        '下压至肘关节接近伸直，顶峰收缩 1 秒',
        '回程控制，前臂回到约 90 度'
      ],
      faults: ['肘部前后摆动，变成肩伸', '躯干大幅前倾用体重压', '回程放得太快失去张力', '手腕塌陷'],
      rx: { sets: '3 组 × 12 次', load: '20-30kg', rpe: 'RPE 7', rest: '休息 60s' },
      alt: ['bench', 'ohp', 'curl']
    },
    {
      id: 'pullup', name: '引体向上', en: 'Pull-up',
      part: '上肢', mode: '垂直拉', anim: 'pull', equip: '单杠', dyn: true,
      muscles: { main: ['背阔肌', '肱二头肌'], sub: ['菱形肌', '下斜方肌', '核心'] },
      points: [
        '正握与肩略宽，悬垂时肩胛先下沉后收',
        '想象用肘部向下拉，胸口靠向横杆',
        '上拉至下巴过杆或胸口接近杆，肩胛充分下沉',
        '下放控制 2 秒，回到完全悬垂但不松肩'
      ],
      faults: ['靠摆腿惯性甩上去', '只做半程，背阔肌刺激不足', '耸肩状态下拉，斜方肌代偿', '下放过快导致肩关节冲击'],
      rx: { sets: '4 组 × 6-8 次', load: '体重 / 负重 +5kg', rpe: 'RPE 8', rest: '休息 150s' },
      alt: ['row', 'curl', 'hangraise']
    },
    {
      id: 'row', name: '杠铃俯身划船', en: 'Barbell Bent-over Row',
      part: '上肢', mode: '水平拉', anim: 'row', equip: '杠铃', dyn: true,
      muscles: { main: ['背阔肌', '菱形肌'], sub: ['后三角肌', '肱二头肌', '竖脊肌'] },
      points: [
        '屈髋前倾至躯干约 45 度，膝盖微屈',
        '杠铃自然下垂于膝盖前，背部保持中立刚性',
        '肘部沿身体两侧向后拉，杠铃拉向肚脐',
        '肩胛在顶点后缩挤压，再控制下放'
      ],
      faults: ['起身借力把重量甩起来', '圆背状态下拉，腰椎风险高', '拉向胸口导致肩前侧受力', '下放时肩胛完全松散'],
      rx: { sets: '4 组 × 8 次', load: '60-70% 1RM', rpe: 'RPE 7-8', rest: '休息 120s' },
      alt: ['pullup', 'hinge', 'curl']
    },
    {
      id: 'curl', name: '哑铃交替弯举', en: 'Dumbbell Curl',
      part: '上肢', mode: '肘屈', anim: 'curl', equip: '哑铃', dyn: true,
      muscles: { main: ['肱二头肌'], sub: ['肱肌', '肱桡肌', '前臂'] },
      points: [
        '站姿稳定，上臂贴紧躯干两侧不摆动',
        '弯举时前臂旋后，掌心转向上方',
        '顶峰收缩 1 秒，感受肱二头肌峰',
        '离心下放 3 秒，肘部不完全锁死'
      ],
      faults: ['摆动躯干借力', '肘部前移变成肩屈', '下放太快免疫离心刺激', '手腕过度屈曲'],
      rx: { sets: '3 组 × 12 次', load: '10-14kg/侧', rpe: 'RPE 7', rest: '休息 60s' },
      alt: ['pullup', 'row', 'pushdown']
    },
    {
      id: 'carry', name: '农夫行走', en: 'Farmer Carry',
      part: '核心', mode: '负重行走', anim: 'carry', equip: '哑铃 / 六角杠', dyn: true,
      muscles: { main: ['腹斜肌', '竖脊肌'], sub: ['斜方肌', '前臂', '臀中肌'] },
      points: [
        '双手各持一只重量，站直挺胸',
        '肩胛下沉，肋骨下压，腹部持续张力',
        '小步幅平稳前进，骨盆不左右晃',
        '全程呼吸不憋气，重量不贴大腿借力'
      ],
      faults: ['肩膀耸起、斜方肌代偿', '躯干左右摇摆', '步幅过大导致失衡', '含胸低头'],
      rx: { sets: '4 组 × 40m', load: '体重 40-50%', rpe: 'RPE 7-8', rest: '休息 90s' },
      alt: ['antirotate', 'hangraise', 'squat']
    },
    {
      id: 'hangraise', name: '悬垂举腿', en: 'Hanging Leg Raise',
      part: '核心', mode: '屈髋', anim: 'hangraise', equip: '单杠', dyn: true,
      muscles: { main: ['腹直肌', '髂腰肌'], sub: ['腹斜肌', '前臂', '背阔肌'] },
      points: [
        '悬垂握杠，肩胛轻微下沉稳定肩带',
        '先做骨盆后倾，再抬腿，避免只靠髋屈肌',
        '双腿抬至水平以上，膝盖可微屈',
        '下放控制，避免摆荡'
      ],
      faults: ['靠身体前后摆荡借力', '只抬腿不后倾骨盆，腹直肌参与低', '下放过快腰部代偿', '耸肩悬挂'],
      rx: { sets: '3 组 × 10 次', load: '体重', rpe: 'RPE 7', rest: '休息 75s' },
      alt: ['carry', 'pullup', 'antirotate']
    },
    {
      id: 'antirotate', name: '帕洛夫抗旋推', en: 'Pallof Press',
      part: '核心', mode: '抗旋', anim: 'antirotate', equip: '龙门架', dyn: true,
      muscles: { main: ['腹斜肌', '腹横肌'], sub: ['臀中肌', '竖脊肌', '后三角肌'] },
      points: [
        '侧对滑轮站立，双脚与肩同宽',
        '双手在胸前握住把手，先把阻力控制住',
        '向前伸直双臂，躯干保持正对前方不被拉转',
        '顶峰保持 2 秒，再收回到胸前'
      ],
      faults: ['躯干被拉转，抗旋失效', '身体侧倾借力', '手臂伸出过快失去控制', '憋气完成'],
      rx: { sets: '3 组 × 12 次/侧', load: '12-18kg', rpe: 'RPE 6-7', rest: '休息 60s' },
      alt: ['carry', 'hangraise', 'ohp']
    }
  ];

  /* ---------------- 动作指导深度数据（步骤 / 呼吸 / 握距站距） ----------------
     仅补充指导字段，不改动既有 points / faults / rx / alt。
     步骤按「准备 → 发力 → 结束」三段，便于用户按阶段照做。 */
  var GUIDE = {
    squat: {
      steps: {
        prep: ['杠铃架高度设在锁骨下方约一拳，钻杆置于斜方肌上部（高杠）或三角肌后束（低杠）',
          '双手对称握杠，握距略宽于肩，肩胛后缩收紧上背',
          '双脚与肩同宽，脚尖外展 15–30 度，足中踩实',
          '吸气收腹、肋骨下压，形成刚性躯干后离架，退两步站稳'],
        go: ['屈髋屈膝同步启动，膝盖沿脚尖方向推开，不内扣',
          '杠铃始终在足中垂线上，躯干角度全程保持恒定',
          '下蹲至髋关节低于膝盖，底部不停顿、不卸掉张力',
          '由髋膝同步伸展起身，脚掌前后受力均匀，不要只用脚跟或脚尖'],
        end: ['起身站直后先不锁死膝盖，保持躯干张力',
          '完全站直后呼气，确认杠铃在上背稳定',
          '走回架前，杠铃同时落回两侧挂钩',
          '确认挂稳后再松手放松，避免回架时松背']
      },
      breath: { inhale: '下蹲前吸气入腹，屏气收紧核心（瓦氏呼吸）', exhale: '起身过最难段（约三分之二站高）后呼气', rhythm: '一次动作一次呼吸：吸气 → 下蹲 → 屏气起身 → 顶点呼气' },
      grip: '闭握（拇指扣杠），握距略宽于肩；肩胛后缩把杠铃压在上背，不靠双手托举',
      stance: '与肩同宽，脚尖外展 15–30 度；足中受力，脚跟与脚掌前部同时贴地'
    },
    hinge: {
      steps: {
        prep: ['站距与髋同宽，杠铃贴近胫骨，脚尖朝前',
          '屈膝约 15 度并锁定，肩线落在杠铃正上方',
          '肩胛下沉、背阔肌收紧把杠铃夹住，背部保持中立',
          '收腹吸气建立腹压后再启动屈髋'],
        go: ['以髋为轴把臀部向后推，躯干刚性前倾',
          '杠铃贴大腿、小腿前侧上下滑，不远离身体',
          '下至腘绳肌明显牵拉（约膝下 5–10cm），骨盆不前倾翻转',
          '伸髋收臀起身，顶点夹臀但不过度后仰'],
        end: ['最后一组结束把杠铃放回地面或架上，先屈髋再屈膝',
          '站直后呼气，再松开握力',
          '检查腰部有无代偿酸痛，再整理器械']
      },
      breath: { inhale: '屈髋下放前吸气入腹，屏气维持腹压', exhale: '伸髋站直后呼气', rhythm: '一次动作一次呼吸；大重量全程屏气，回顶部小口换气' },
      grip: '双正握与肩同宽，拇指绕杠防滚动；握力先力竭时用锁握或助力带',
      stance: '与髋同宽，脚尖朝前；膝盖微屈锁定，全程角度不变'
    },
    lunge: {
      steps: {
        prep: ['训练凳高度约膝下 5–10cm，背对凳子站立',
          '后脚脚背搭凳，前脚向前迈出一大步（约小腿长度）',
          '前脚全掌踩实，后脚只作支撑不发力',
          '躯干直立微前倾，收腹，双手持哑铃于体侧'],
        go: ['垂直下沉，前腿髋膝同时屈曲',
          '膝盖沿脚尖方向前移，不内扣、不过度超过脚尖',
          '下沉至前腿大腿接近水平或略低',
          '前脚全掌蹬地起身，顶点前腿不完全锁死'],
        end: ['完成一侧先站稳，再把后脚收回落地',
          '换侧前重新调整凳距，避免前脚离凳太近',
          '两侧做完再放下哑铃，先屈髋再屈膝']
      },
      breath: { inhale: '下沉时吸气', exhale: '蹬地起身过最难段时呼气', rhythm: '每侧下沉一次呼吸一次；左右两侧节奏保持一致' },
      grip: '双手持哑铃自然下垂于体侧，掌心相对；握紧但手腕中立，不靠握力代偿',
      stance: '前后开立：前脚距凳约一大步，全掌踩实；两脚横向保持与髋同宽，不踩成一条线'
    },
    bench: {
      steps: {
        prep: ['调整卧推凳角度使杠铃下放能触到乳线，眼睛位于杠铃正下方',
          '五点支撑：后脑、上背、臀部贴凳，双脚踩实地面',
          '肩胛骨后缩下沉形成稳定上背平台，胸部微挺',
          '握距以最低点时前臂垂直地面为准，闭握扣拇指'],
        go: ['出杠后把杠铃移到肩关节正上方，手臂微屈锁定',
          '吸气屏气，杠铃控制下放至乳线附近',
          '前臂垂直地面，肘部与躯干约 45–70 度夹角',
          '推起先推胸再伸肘，杠铃回到肩正上方'],
        end: ['最后一次推起后把杠铃移向立柱挂钩',
          '确认两侧都挂稳再松手',
          '松手后小口呼气，肩胛先放松再坐起']
      },
      breath: { inhale: '下放前吸气并屏气', exhale: '推过最难段（行程中后段）后呼气', rhythm: '一次动作一次呼吸；组内维持腹压，不频繁换气' },
      grip: '闭握拇指扣杠，握距约 1.5 倍肩宽；手腕中立不后折，杠铃压在掌根',
      stance: '双脚踩实地面，膝与髋大致同高或略低；臀部全程贴凳，不做过度反弓'
    },
    ohp: {
      steps: {
        prep: ['杠铃置于锁骨前上方，握距略宽于肩',
          '前臂垂直地面，肘部略在杠铃前下方',
          '双脚与肩同宽，收臀收腹，肋骨下压不外翻',
          '深吸气建立腹压，视线平视前方'],
        go: ['杠铃沿面部前方垂直上推，头部略后让位',
          '杠铃过额后头部穿回，杠铃走头顶正上方',
          '躯干全程刚性，腰不反弓代偿',
          '过顶后肩胛上旋，把杠铃锁定在头顶'],
        end: ['最后一次过顶锁定后控制下放回锁骨',
          '杠铃落到锁骨后再放松握力，肩部下沉',
          '放下杠铃后呼气，不要立刻松背']
      },
      breath: { inhale: '上推前吸气屏气', exhale: '过顶锁定后呼气', rhythm: '一次动作一次呼吸；过顶期间保持腹压、不塌腰' },
      grip: '闭握，握距略宽于肩（以前臂垂直地面为准）；手腕中立，杠铃落在掌根',
      stance: '与肩同宽，脚尖朝前；臀部与股四头肌收紧，膝盖不锁死'
    },
    pushdown: {
      steps: {
        prep: ['龙门架滑轮调至高位，装绳索或直杆',
          '面向器械站立，双脚与肩同宽',
          '上臂夹紧躯干两侧，肘部固定在体侧',
          '上身微前倾约 10 度，收腹'],
        go: ['仅前臂下压，肘部位置全程不变',
          '下压至肘接近伸直，顶峰收缩 1 秒',
          '手腕保持中立，不塌腕',
          '回程控制至前臂约 90 度，保持绳索张力'],
        end: ['最后一次下压后把绳索挂回挂钩',
          '松手前先让配重片落稳',
          '肩部下沉放松，避免长时间耸肩']
      },
      breath: { inhale: '回程（前臂抬起）时吸气', exhale: '下压发力时呼气', rhythm: '一次动作一次呼吸，与下压节奏同步' },
      grip: '双手握绳索两端掌心相对、拇指绕握；直杆则与肩同宽正握，手腕中立',
      stance: '与肩同宽，双膝微屈，重心在前脚掌；身体前倾不超过 15 度，不用体重压'
    },
    pullup: {
      steps: {
        prep: ['正握单杠，握距略宽于肩，拇指绕杠',
          '完全悬垂，肩胛先下沉后收，不松散',
          '核心收紧，双腿并拢微屈，脚尖朝下',
          '深吸气准备上拉'],
        go: ['想象用肘部向下拉，胸骨靠近横杆',
          '上拉至下巴过杆或胸口接近杆',
          '肩胛充分下沉后缩，不耸肩',
          '下放控制 2 秒，回到完全悬垂但不松肩'],
        end: ['最后一次下放后保持悬垂 1 秒再落地',
          '落地屈膝缓冲，避免直腿硬落',
          '松杠后活动肩关节，不立即负重']
      },
      breath: { inhale: '悬垂时吸气', exhale: '上拉过最难段时呼气', rhythm: '一次动作一次呼吸；组内不憋气，节奏均匀' },
      grip: '正握，握距约 1.2–1.5 倍肩宽；拇指绕杠闭握，握在掌根与指根之间',
      stance: '双腿并拢自然下垂，膝微屈；核心收紧防摆荡，脚尖朝下'
    },
    row: {
      steps: {
        prep: ['双脚与髋同宽，杠铃贴胫骨，屈髋前倾至躯干约 45 度',
          '膝盖微屈、臀部向后，背部中立刚性',
          '双手正握略宽于肩，杠铃自然下垂于膝前',
          '收腹吸气建立腹压'],
        go: ['肘部沿身体两侧向后拉，杠铃拉向肚脐',
          '顶点肩胛后缩挤压，肩不耸',
          '躯干角度全程不变，不靠起身借力',
          '控制下放至手臂伸直，保持背部张力'],
        end: ['最后一次把杠铃放回地面，先屈髋再屈膝',
          '站直后呼气，再松开握力',
          '放下杠铃避免弯腰甩放']
      },
      breath: { inhale: '下放（离心）时吸气', exhale: '拉起发力时呼气', rhythm: '一次动作一次呼吸；大重量可在拉起前屏气' },
      grip: '正握略宽于肩，拇指绕杠；握紧防滚动，握力先力竭时用助力带',
      stance: '与髋同宽，膝盖微屈锁定；重心在足中，臀部持续向后，不塌腰'
    },
    curl: {
      steps: {
        prep: ['站直，双脚与肩同宽，哑铃自然下垂于体侧',
          '上臂贴紧躯干两侧，肩部下沉',
          '掌心相对（中立握）起始，手腕中立',
          '收腹，避免用腰摆动'],
        go: ['前臂弯举同时旋后，掌心转向上方',
          '肘部固定不前后移动，仅前臂运动',
          '顶峰收缩 1 秒，感受肱二头肌峰',
          '离心下放 3 秒，肘部不完全锁死'],
        end: ['最后一次下放后把哑铃放回架上',
          '放回时屈髋屈膝，避免弯腰甩放',
          '两侧做完再放松肩部，不立即过度拉伸']
      },
      breath: { inhale: '下放时吸气', exhale: '弯举发力时呼气', rhythm: '一次动作一次呼吸；交替做时左右节奏保持一致' },
      grip: '中立握起始，弯举过程旋后至掌心向上；手腕中立不后折，握在掌根',
      stance: '与肩同宽，脚尖朝前；膝盖微屈不锁死，躯干直立不前后晃动'
    },
    carry: {
      steps: {
        prep: ['双手各持一只哑铃或提六角杠，左右重量一致',
          '站直挺胸，肩胛下沉，肋骨下压',
          '手腕中立，握紧但不耸肩',
          '收腹建立腹压，视线平视前方'],
        go: ['小步幅平稳前进，步频稳定',
          '骨盆保持水平，躯干不左右晃',
          '手臂自然下垂，不贴大腿借力',
          '全程维持腹压，不长时间憋气'],
        end: ['到达终点先站稳，再屈髋屈膝放下重量',
          '左右同时落地，避免单侧先松手',
          '放下后站直深呼吸，放松握力']
      },
      breath: { inhale: '起步前吸气', exhale: '行进中保持浅而稳的呼吸', rhythm: '按步频呼吸：2–3 步一吸、2–3 步一呼' },
      grip: '双手闭握握在把手中央；手腕中立，以握力可持续为限，力竭前先降重量',
      stance: '与髋同宽站立，脚尖朝前；行进时步幅小而稳，脚跟到前掌滚动落地'
    },
    hangraise: {
      steps: {
        prep: ['正握单杠，握距与肩同宽，完全悬垂',
          '肩胛轻微下沉稳定肩带，不松垮',
          '双腿并拢，核心收紧',
          '呼气后先做骨盆后倾'],
        go: ['先骨盆后倾再抬腿，避免只靠髋屈肌',
          '双腿抬至水平以上，膝盖可微屈',
          '顶点短暂停顿，腹直肌持续收缩',
          '下放控制 2–3 秒，避免摆荡'],
        end: ['最后一次下放后保持悬垂稳定再落地',
          '落地屈膝缓冲，活动肩与髋',
          '松杠后不立刻弯腰，先站直放松']
      },
      breath: { inhale: '下放（双腿下落）时吸气', exhale: '抬腿发力时呼气', rhythm: '一次动作一次呼吸；组内不憋气，避免摆荡' },
      grip: '正握与肩同宽，拇指绕杠闭握；握在掌根，悬垂时肩不耸',
      stance: '双腿并拢自然下垂，膝微屈；脚尖朝下，核心收紧防止前后摆'
    },
    antirotate: {
      steps: {
        prep: ['龙门架滑轮调至胸高，侧对器械站立',
          '双脚与肩同宽，膝盖微屈，重心均匀',
          '双手在胸前握住把手，先把阻力控制住',
          '收腹、肋骨下压，肩胛稳定'],
        go: ['双臂向前伸直，躯干保持正对前方',
          '躯干不被拉转，骨盆与肩线始终朝前',
          '顶峰保持 2 秒，呼吸不憋',
          '控制收回到胸前，全程无侧倾'],
        end: ['最后一次收回后把绳索挂回挂钩',
          '先让配重落稳再松手，避免回弹',
          '两侧做完再放松躯干旋转肌群']
      },
      breath: { inhale: '伸直双臂前吸气', exhale: '顶峰抗旋 2 秒期间缓慢呼气', rhythm: '一次动作一次呼吸，配合顶峰 2 秒的缓慢呼气' },
      grip: '双手掌心相对握把手，拇指绕握；手腕中立，肘部微屈不锁死',
      stance: '与肩同宽侧对器械，双脚平行；膝微屈，重心均匀，不做侧向蹬地'
    }
  };

  ACTIONS.forEach(function (a) {
    var g = GUIDE[a.id];
    if (!g) return;
    a.steps = g.steps;
    a.breath = g.breath;
    a.grip = g.grip;
    a.stance = g.stance;
  });

  /* ---------------- 状态 ---------------- */
  var state = { part: '全部', q: '', cur: ACTIONS[0].id };
  var PARTS = ['全部', '下肢', '上肢', '核心'];
  /* 从「今日训练」点「看 3D 示范」跳过来时，直接打开对应动作 */
  try {
    var __wantEx = localStorage.getItem('fittwin_lib_ex');
    if (__wantEx && byId(__wantEx).id === __wantEx) {
      state.cur = __wantEx;
      localStorage.removeItem('fittwin_lib_ex');
    }
  } catch (e) { }

  function byId(id) {
    for (var i = 0; i < ACTIONS.length; i++) if (ACTIONS[i].id === id) return ACTIONS[i];
    return ACTIONS[0];
  }

  /* ---------------- 左栏 ---------------- */
  function renderChips() {
    var box = $('#chips-part');
    box.innerHTML = '';
    PARTS.forEach(function (p) {
      var el = document.createElement('div');
      el.className = 'chip' + (p === state.part ? ' on' : '');
      el.textContent = p;
      el.addEventListener('click', function () {
        state.part = p;
        renderChips();
        renderList();
      });
      box.appendChild(el);
    });
  }

  function match(a) {
    if (state.part !== '全部' && a.part !== state.part) return false;
    if (!state.q) return true;
    var hay = [a.name, a.en, a.part, a.mode, a.equip,
      a.muscles.main.join(' '), a.muscles.sub.join(' ')].join(' ').toLowerCase();
    return hay.indexOf(state.q.toLowerCase()) >= 0;
  }

  function renderList() {
    var box = $('#list');
    box.innerHTML = '';
    var list = ACTIONS.filter(match);
    $('#lib-cnt').textContent = list.length;

    var groups = {};
    list.forEach(function (a) { (groups[a.part] = groups[a.part] || []).push(a); });

    ['下肢', '上肢', '核心'].forEach(function (g) {
      if (!groups[g] || !groups[g].length) return;
      var h = document.createElement('div');
      h.className = 'grp';
      h.textContent = g.toUpperCase() + ' · ' + groups[g].length;
      box.appendChild(h);

      groups[g].forEach(function (a) {
        var el = document.createElement('div');
        el.className = 'item' + (a.id === state.cur ? ' on' : '');
        var pr = window.FT_P ? window.FT_P.prOf(a.id) : null;
        var prTxt = pr && pr.w ? ' · <em class="pr">PR ' + pr.w + '</em>' : '';
        el.innerHTML = '<b>' + a.name +
          '<span class="badge ' + (a.dyn ? 'dyn' : 'sta') + '">' +
          (a.dyn ? '动态' : '静态') + '</span></b>' +
          '<span>' + a.mode + ' · ' + a.equip + prTxt + '</span>';
        el.addEventListener('click', function () { select(a.id); });
        box.appendChild(el);
      });
    });

    if (!list.length) {
      var e = document.createElement('div');
      e.className = 'grp';
      e.textContent = '没有匹配的动作';
      box.appendChild(e);
    }
  }

  /* ---------------- 右栏 ---------------- */
  /* 我的记录：上次成绩 / PR / 近几次，直接从个人数据层取 */
  function renderMine(id) {
    var P = window.FT_P;
    var box = document.getElementById('d-mine');
    var btn = document.getElementById('d-add-today');
    if (!box) return;
    if (!P) { box.innerHTML = '<div class="mu">数据层未加载</div>'; return; }

    var pr = P.prOf(id), last = P.lastOf(id), h = P.historyOf(id);
    var s = P.session();
    var inToday = !!(s && s.items.some(function (x) { return x.ex === id; }));

    if (!h.length) {
      box.innerHTML = '<div class="mu">还没练过这个动作。看完示范可以直接加入今天的训练。</div>';
    } else {
      var rows = h.slice(-5).reverse().map(function (e) {
        var v = Math.round(P.bestE1(e) * 10) / 10;
        return '<div class="dm-row"><span>' + e.date.slice(5) + '</span>' +
          '<b>' + e.sets.map(function (x) { return (x.w || '自重') + '×' + x.r; }).join(' ') + '</b>' +
          '<i>' + v + '</i></div>';
      }).join('');
      box.innerHTML =
        '<div class="dm-kv">' +
        '<div><span>最近一次</span><b>' + (last ? (P.topW(last) || '自重') + (P.topW(last) ? 'kg' : '') + ' × ' + (P.repsOf(last) / Math.max(1, last.sets.length)).toFixed(0) + '次' : '—') + '</b></div>' +
        '<div><span>个人纪录</span><b>' + (pr.w ? pr.w + 'kg' : '—') + '</b></div>' +
        '<div><span>e1RM 估算</span><b>' + (pr.e1rm || '—') + '</b></div>' +
        '<div><span>累计训练</span><b>' + h.length + ' 次</b></div>' +
        '</div>' +
        '<div class="dm-list"><div class="dm-hd"><span>日期</span><span>组×次</span><span>e1RM</span></div>' + rows + '</div>';
    }

    if (btn) {
      btn.textContent = inToday ? '已在今日清单 · 去打卡' : '加入今日训练';
      btn.className = inToday ? '' : 'primary';
      btn.onclick = function () {
        if (inToday) { location.hash = 'home'; return; }
        P.addToSession(id);
        btn.textContent = '已加入 ✓';
        btn.className = '';
        setTimeout(function () { location.hash = 'home'; }, 420);
      };
    }
  }

  /* ---------------- 全量动作库联动：退阶 / 进阶 / 同器械（不写死动作清单） ----------------
     退阶与进阶都不在页面里写死动作名，而是按全量动作库现有字段
     （target 目标肌群 + equip 器械难度档）动态计算：
       退阶 = 同目标肌群、器械难度低于当前动作
       进阶 = 同目标肌群、器械难度高于当前动作
     全量库详情页通过 window.__LIB.rolesOfEx 反查同一套逻辑，形成双向联系。 */
  var EQUIP_LEVEL = { '自重': 1, '弹力带': 1.6, '器械': 2, '绳索': 2.5, '哑铃': 3, '壶铃': 3, '杠铃': 4, '其他': 2.5 };
  var TARGET_MAP = {
    '股四头肌': 'quads', '臀大肌': 'glutes', '臀中肌': 'glutes', '腘绳肌': 'hamstrings',
    '内收肌': 'adductors', '竖脊肌': 'spine', '核心': 'abs', '腹直肌': 'abs',
    '腹斜肌': 'abs', '腹横肌': 'abs', '髂腰肌': 'abs',
    '胸大肌': 'pectorals', '肱三头肌': 'triceps', '三角肌前束': 'delts', '后三角肌': 'delts',
    '前锯肌': 'serratus anterior', '背阔肌': 'lats', '菱形肌': 'upper back',
    '肱二头肌': 'biceps', '肱肌': 'biceps', '肱桡肌': 'forearms', '前臂': 'forearms',
    '斜方肌': 'traps', '上斜方肌': 'traps', '肘肌': 'triceps'
  };
  var LINK_CACHE = {};

  function exdb() {
    return (window.__EXLIB && window.__EXLIB.db) ? window.__EXLIB.db() : null;
  }
  function equipCat(t) {
    var s = String(t || '');
    if (/哑铃/.test(s)) return '哑铃';
    if (/壶铃/.test(s)) return '壶铃';
    if (/杠铃|曲杆|六角杠/.test(s)) return '杠铃';
    if (/绳索|龙门架|滑轮/.test(s)) return '绳索';
    if (/弹力带/.test(s)) return '弹力带';
    if (/单杠|自重|训练凳|地面/.test(s)) return '自重';
    return '其他';
  }
  function lvlOf(cat) { return EQUIP_LEVEL[cat] || 2.5; }
  function targetsOf(a) {
    var out = [];
    a.muscles.main.concat(a.muscles.sub || []).forEach(function (zh) {
      var t = TARGET_MAP[zh];
      if (t && out.indexOf(t) < 0) out.push(t);
    });
    return out;
  }
  function neighborsOf(a) {
    if (LINK_CACHE[a.id]) return LINK_CACHE[a.id];
    var res = { ready: false, cat: equipCat(a.equip), lvl: 0, reg: [], prog: [], same: [] };
    res.lvl = lvlOf(res.cat);
    var db = exdb();
    if (!db) { return res; }
    var ts = targetsOf(a);
    var mainT = TARGET_MAP[a.muscles.main[0]] || '';
    function score(x) {
      var s = 0;
      if (x.target === mainT) s += 2;
      if (ts.indexOf(x.target) >= 0) s += 1;
      (x.secondary || []).forEach(function (m) { if (ts.indexOf(m) >= 0) s += 0.5; });
      return s;
    }
    var pool = db.map(function (x) {
      return { id: x.id, name: x.zh || x.name, equip: (window.__EXLIB.equipOf ? window.__EXLIB.equipOf(x) : equipCat(x.equip)), lvl: lvlOf((window.__EXLIB.equipOf ? window.__EXLIB.equipOf(x) : equipCat(x.equip))), sc: score(x) };
    }).filter(function (x) { return x.sc > 0; });

    var lower = pool.filter(function (x) { return x.lvl < res.lvl; })
      .sort(function (p, q) { return (q.lvl - p.lvl) || (q.sc - p.sc); });
    var higher = pool.filter(function (x) { return x.lvl > res.lvl; })
      .sort(function (p, q) { return (p.lvl - q.lvl) || (q.sc - p.sc); });
    res.regExact = lower.length > 0;
    res.progExact = higher.length > 0;
    /* 边界情况兜底：自重动作没有更低器械档、杠铃动作没有更高档时，
       退而取同目标肌群中器械档最接近的动作，避免出现空面板 */
    if (!lower.length) lower = pool.filter(function (x) { return x.lvl <= res.lvl; }).sort(function (p, q) { return (q.sc - p.sc) || (p.lvl - q.lvl); });
    if (!higher.length) higher = pool.filter(function (x) { return x.lvl >= res.lvl; }).sort(function (p, q) { return (q.sc - p.sc) || (p.lvl - q.lvl); });

    var seen = {};
    res.reg = lower.filter(function (x) { if (seen[x.id]) return false; seen[x.id] = 1; return true; }).slice(0, 4);
    res.prog = higher.filter(function (x) { if (seen[x.id]) return false; seen[x.id] = 1; return true; }).slice(0, 4);
    /* 同器械动作：同一器械分类下的其它动作，用于器械双向关联 */
    res.same = pool.filter(function (x) { return x.equip === res.cat; }).slice(0, 6);
    res.ready = true;
    LINK_CACHE[a.id] = res;
    return res;
  }
  function rolesOfEx(dbId) {
    var out = [];
    if (!exdb()) return out;
    ACTIONS.forEach(function (a) {
      var n = neighborsOf(a);
      if (!n.ready) return;
      if (n.reg.some(function (x) { return x.id === dbId; })) out.push({ pro: a, role: n.regExact ? '退阶' : '同档' });
      else if (n.prog.some(function (x) { return x.id === dbId; })) out.push({ pro: a, role: n.progExact ? '进阶' : '同档' });
    });
    return out;
  }
  function clearLinkCache() { LINK_CACHE = {}; }

  function chipEl(text, sub, onclick) {
    var s = document.createElement('span');
    s.className = 'lk-chip';
    s.innerHTML = '<b>' + text + '</b>' + (sub ? '<i>' + sub + '</i>' : '');
    if (onclick) s.addEventListener('click', onclick);
    return s;
  }
  /* 只刷新「退阶/进阶」「同器械」两个联动分区，供全量库数据就绪后回填 */
  function renderLinks(a) {
    a = a || byId(state.cur);
    var n = neighborsOf(a);
    var pg = $('#d-prog');
    if (pg) {
      pg.innerHTML = '';
      if (!n.ready) {
        pg.innerHTML = '<p class="lk-wait">全量动作库加载中，稍后自动补齐退阶 / 进阶…</p>';
      } else {
        [['退阶', 'reg', 'regExact', '器械降档 · 更容易完成', '同档备选', '全量库无更低器械档，列同目标肌群备选'],
         ['进阶', 'prog', 'progExact', '器械升档 · 增加难度', '同档加强', '已是最高器械档，进阶靠加重 / 加组 / 降速']].forEach(function (cfg) {
          var item = n[cfg[1]];
          var exact = n[cfg[2]];
          var row = document.createElement('div');
          row.className = 'lk-row';
          var h = document.createElement('div');
          h.className = 'lk-h';
          h.innerHTML = '<em>' + (exact ? cfg[0] : cfg[4]) + '</em><span>' + (exact ? cfg[3] : cfg[5]) + '</span>';
          row.appendChild(h);
          var box = document.createElement('div');
          box.className = 'lk-chips';
          if (!item.length) {
            box.innerHTML = '<span class="lk-none">全量库中暂无同目标肌群的动作</span>';
          } else {
            item.forEach(function (x) {
              box.appendChild(chipEl(x.name, x.equip, function () {
                if (window.__EXLIB && window.__EXLIB.open) window.__EXLIB.open(x.id);
              }));
            });
          }
          row.appendChild(box);
          pg.appendChild(row);
        });
      }
    }
    var eq = $('#d-equip');
    if (eq) {
      eq.innerHTML = '';
      var head = document.createElement('div');
      head.className = 'lk-h';
      head.innerHTML = '<em>' + n.cat + '</em><span>与当前动作同器械的全量库动作</span>';
      eq.appendChild(head);
      var box2 = document.createElement('div');
      box2.className = 'lk-chips';
      if (!n.ready) {
        box2.innerHTML = '<span class="lk-none">全量动作库加载中…</span>';
      } else if (!n.same.length) {
        box2.innerHTML = '<span class="lk-none">同器械暂无关联动作</span>';
      } else {
        n.same.forEach(function (x) {
          box2.appendChild(chipEl(x.name, '', function () {
            if (window.__EXLIB && window.__EXLIB.open) window.__EXLIB.open(x.id);
          }));
        });
      }
      eq.appendChild(box2);
      if (n.ready && window.__EXLIB && window.__EXLIB.filterEquip) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'lk-more';
        btn.textContent = '在全量库中筛选「' + n.cat + '」→';
        btn.addEventListener('click', function () { window.__EXLIB.filterEquip(n.cat); });
        eq.appendChild(btn);
      }
    }
  }

  function renderDetail(id) {
    var a = byId(id);
    $('#d-name').textContent = a.name;
    $('#d-sub').textContent = a.en;
    $('#st-name').textContent = a.name;
    $('#st-mode').textContent = a.part + ' · ' + a.mode;
    renderMine(id);

    var tg = $('#d-tags');
    tg.innerHTML = '';
    [a.part, a.mode, a.equip].forEach(function (t, i) {
      var s = document.createElement('span');
      s.textContent = t;
      if (i === 2) s.className = 'gray';
      tg.appendChild(s);
    });

    var mu = $('#d-muscles');
    mu.innerHTML = '';
    a.muscles.main.forEach(function (m) {
      var s = document.createElement('span');
      s.className = 'main';
      s.textContent = m;
      mu.appendChild(s);
    });
    a.muscles.sub.forEach(function (m) {
      var s = document.createElement('span');
      s.textContent = m;
      mu.appendChild(s);
    });

    var pt = $('#d-points');
    pt.innerHTML = '';
    a.points.forEach(function (t) {
      var li = document.createElement('li');
      li.textContent = t;
      pt.appendChild(li);
    });

    var ft = $('#d-faults');
    ft.innerHTML = '';
    a.faults.forEach(function (t) {
      var li = document.createElement('li');
      li.textContent = t;
      ft.appendChild(li);
    });

    /* 动作步骤：准备 / 发力 / 结束 */
    var st = $('#d-steps');
    if (st) {
      st.innerHTML = '';
      var stDef = [['prep', '准备'], ['go', '发力'], ['end', '结束']];
      stDef.forEach(function (kv) {
        var arr = (a.steps && a.steps[kv[0]]) || [];
        var blk = document.createElement('div');
        blk.className = 'step-blk step-' + kv[0];
        var h = document.createElement('div');
        h.className = 'step-h';
        h.innerHTML = '<em>' + kv[1] + '</em><span>' + arr.length + ' 步</span>';
        blk.appendChild(h);
        var ol = document.createElement('ol');
        arr.forEach(function (t) {
          var li = document.createElement('li');
          li.textContent = t;
          ol.appendChild(li);
        });
        blk.appendChild(ol);
        st.appendChild(blk);
      });
    }

    /* 呼吸节奏 · 握距 · 站距 */
    var gp = $('#d-grip');
    if (gp) {
      gp.innerHTML = '';
      var rows = [
        ['握距 / 握法', a.grip],
        ['站距 / 站位', a.stance],
        ['吸气时机', a.breath && a.breath.inhale],
        ['呼气时机', a.breath && a.breath.exhale],
        ['呼吸节奏', a.breath && a.breath.rhythm]
      ];
      rows.forEach(function (kv) {
        if (!kv[1]) return;
        var d = document.createElement('div');
        d.innerHTML = '<span>' + kv[0] + '</span><b>' + kv[1] + '</b>';
        gp.appendChild(d);
      });
    }

    var rx = $('#d-rx');
    rx.innerHTML = '';
    [['组数次数', a.rx.sets], ['负荷', a.rx.load], ['强度', a.rx.rpe], ['间歇', a.rx.rest]]
      .forEach(function (kv) {
        var d = document.createElement('div');
        d.innerHTML = '<span>' + kv[0] + '</span><b>' + kv[1] + '</b>';
        rx.appendChild(d);
      });

    var al = $('#d-alt');
    al.innerHTML = '';
    a.alt.forEach(function (aid) {
      var s = document.createElement('span');
      s.textContent = byId(aid).name;
      s.addEventListener('click', function () { select(aid); });
      al.appendChild(s);
    });

    /* 退阶 / 进阶 / 同器械联动（依赖全量动作库，未就绪时显示占位） */
    renderLinks(a);

    /* 禁忌人群与常见风险（文案取自 FT_SAFETY，不在页面写死） */
    renderSafety(a);

    /* 填充真人示范视频（独立于 3D） */
    syncVideo(a);
  }

  /* 动作级安全信息：FT_SAFETY.ex(id) → 禁忌 / 风险；FT_SAFETY.eq(器械) → 器械风险 */
  function renderSafety(a) {
    var box = $('#d-safety');
    if (!box) return;
    var S = window.FT_SAFETY;
    box.innerHTML = '';
    if (!S) { box.innerHTML = '<div class="sf-empty">安全文案数据源未加载</div>'; return; }
    var info = (a && S.ex(a.id)) || null;
    function row(label, txt, cls) {
      if (!txt) return;
      var d = document.createElement('div');
      d.className = 'sf-row' + (cls ? ' ' + cls : '');
      d.innerHTML = '<b>' + label + '</b><p>' + txt + '</p>';
      box.appendChild(d);
    }
    if (info) {
      row('禁忌人群', info.taboo, 'sf-taboo');
      row('常见风险', info.risk, 'sf-risk');
    } else {
      var d0 = document.createElement('div');
      d0.className = 'sf-empty';
      d0.textContent = '该动作暂无单独安全条目';
      box.appendChild(d0);
    }
    var eqTxt = (a && a.equip) ? a.equip : '';
    if (eqTxt) {
      /* equip 是组合文案（如「杠铃 · 深蹲架」），按安全库器械键逐项匹配 */
      Object.keys(S.EQ || {}).forEach(function (k) {
        if (eqTxt.indexOf(k) >= 0) row('器械风险 · ' + k, S.EQ[k], 'sf-eq');
      });
    }
    var note = $('#d-safety-note');
    if (note) note.textContent = (S.DISCLAIM && S.DISCLAIM.exercise) || '';
  }

  function select(id) {
    state.cur = id;
    renderList();
    renderDetail(id);
    if (window.__setAction) window.__setAction(byId(id));
  }

  /* ---------------- 真人示范视频：本地动图优先，在线 mp4 手动点播 ---------------- */
  function syncVideo(a) {
    a = a || {};
    var v = VIDEOS[a.id];
    var gif = LOCAL_GIF[a.id];
    var vp = document.getElementById('vp-title');
    var va = document.getElementById('vp-author');
    var vl = document.getElementById('vp-link');
    var vv = document.getElementById('demo-video');
    var gi = document.getElementById('demo-gif');
    var pb = document.getElementById('vp-playmp4');
    var gcr = document.getElementById('gif-credit');
    var gct = document.getElementById('gif-credit-text');
    var gcl = document.getElementById('gif-credit-link');
    var lic = document.getElementById('vp-license');
    if (!vp || !va || !vl) return;

    /* 动图来源标注：Gymvisual 仅为版权出处，不作授权声明 */
    if (gcr) gcr.style.display = gif ? '' : 'none';
    if (gct) gct.textContent = '© Gym visual';
    if (gcl) { gcl.href = 'https://gymvisual.com/'; gcl.textContent = 'gymvisual.com ↗'; }

    /* 本地动图为主演示：即时可见、离线可用；改用可控帧率播放器（可调速 / 逐帧） */
    if (window.GifPlayer) {
      if (gif) window.GifPlayer.show(gif);
      else window.GifPlayer.hide();
    } else if (gi) {
      if (gif) { if (gi.getAttribute('src') !== gif) gi.src = gif; gi.style.display = ''; }
      else gi.style.display = 'none';
    }
    /* 在线 mp4 默认不加载（外网 4K 直链易长期 readyState=0 黑屏），改为手动点播 */
    if (vv) {
      vv.removeAttribute('src');
      vv.style.display = 'none';
      if (v && v.mp4) vv.dataset.mp4 = v.mp4; else delete vv.dataset.mp4;
      try { vv.load(); } catch (e) {}
    }
    if (pb) {
      pb.style.display = v && v.mp4 ? '' : 'none';
      pb.onclick = function () {
        var m = vv && vv.dataset.mp4;
        if (!m) return;
        /* 先在本地动图继续播放，等 mp4 真正出画面再切换，避免外网卡住变黑屏 */
        pb.textContent = '在线视频加载中…';
        var watchdog = setTimeout(function () {
          if (vv.readyState === 0) {
            pb.textContent = '在线视频加载超时（外网受限），继续播放本地动图';
            vv.style.display = 'none';
            try { vv.removeAttribute('src'); vv.load(); } catch (e) {}
            if (window.GifPlayer && gif) window.GifPlayer.show(gif);
          }
        }, 9000);
        vv.onloadeddata = function () {
          clearTimeout(watchdog);
          pb.textContent = '已切换为在线视频';
          vv.style.display = '';
          if (window.GifPlayer) window.GifPlayer.hide();
          if (gi) gi.style.display = 'none';
        };
        vv.onerror = function () {
          clearTimeout(watchdog);
          pb.textContent = '在线视频加载失败（外网受限），继续播放本地动图';
          vv.style.display = 'none';
          if (window.GifPlayer && gif) window.GifPlayer.show(gif);
        };
        vv.src = m;
        try { vv.load(); } catch (e) {}
        var pr = vv.play(); if (pr && pr.catch) pr.catch(function () {});
      };
    }

    if (v) {
      vp.textContent = v.title;
      va.textContent = '动作示意：本地动图 · 离线可播　|　在线高清作者：' + v.author;
      vl.href = v.url;
      vl.textContent = '在 Pexels 观看原视频 ↗';
      if (lic) lic.style.display = '';
    } else {
      vp.textContent = gif ? '本地动作示意' : '暂无视频示范';
      va.textContent = gif ? '本地动图 · 离线可播' : '';
      vl.href = '#';
      vl.textContent = '';
      if (lic) lic.style.display = 'none';
    }
  }
  /* 供 3D 舞台模块复用，保证全站只有一套视频同步逻辑 */
  window.__VIDEO_SYNC = syncVideo;

  /* ---------------- 搜索 ---------------- */
  function bindSearch() {
    var inp = $('#q');
    inp.addEventListener('input', function () {
      state.q = inp.value.trim();
      renderList();
    });
  }

  /* ---------------- 真人示范视频（Pexels 素材 · 遵循 Pexels License，非授权声明） ---------------- */
  var VIDEOS = {
    squat:      { mp4: 'https://videos.pexels.com/video-files/35585587/15079495_1080_1920_30fps.mp4', url: 'https://www.pexels.com/video/man-performing-squats-at-a-modern-gym-35585587/', title: '杠铃深蹲示范', author: 'khezez | خزاز' },
    hinge:      { mp4: 'https://videos.pexels.com/video-files/9778003/9778003-uhd_3840_2160_25fps.mp4', url: 'https://www.pexels.com/video/young-man-lifting-bar-in-deadlift-9778003/', title: '罗马尼亚硬拉示范', author: 'Kakhraman Nazarov' },
    lunge:      { mp4: 'https://videos.pexels.com/video-files/35585592/15079414_1080_1920_30fps.mp4', url: 'https://www.pexels.com/video/man-performing-dumbbell-squats-in-gym-35585592/', title: '保加利亚分腿蹲示范', author: 'khezez | خزاز' },
    bench:      { mp4: 'https://videos.pexels.com/video-files/5320001/5320001-uhd_3840_2160_25fps.mp4', url: 'https://www.pexels.com/video/a-person-doing-bench-press-exercise-5320001/', title: '杠铃卧推示范', author: 'Tima Miroshnichenko' },
    ohp:        { mp4: 'https://videos.pexels.com/video-files/4367541/4367541-hd_1920_1080_30fps.mp4', url: 'https://www.pexels.com/video/a-man-doing-dumbbell-shoulder-press-4367541/', title: '站姿肩推示范', author: 'Pavel Danilyuk' },
    pushdown:   { mp4: 'https://videos.pexels.com/video-files/5319423/5319423-uhd_3840_2160_25fps.mp4', url: 'https://www.pexels.com/video/man-doing-push-down-exercise-5319423/', title: '绳索三头下压示范', author: 'Tima Miroshnichenko' },
    pullup:     { mp4: 'https://videos.pexels.com/video-files/6388430/6388430-uhd_3840_2160_25fps.mp4', url: 'https://www.pexels.com/video/man-standing-holding-bars-in-a-gym-6388430/', title: '引体向上示范', author: 'Tima Miroshnichenko' },
    row:        { mp4: 'https://videos.pexels.com/video-files/35585654/15079810_1080_1920_30fps.mp4', url: 'https://www.pexels.com/video/man-exercising-on-cable-machine-in-gym-35585654/', title: '俯身划船（坐姿划船）示范', author: 'khezez | خزاز' },
    curl:       { mp4: 'https://videos.pexels.com/video-files/5319426/5319426-uhd_2160_3840_25fps.mp4', url: 'https://www.pexels.com/video/man-doing-arm-workout-at-gym-5319426/', title: '哑铃弯举示范', author: 'Tima Miroshnichenko' },
    carry:      { mp4: 'https://videos.pexels.com/video-files/10483846/10483846-uhd_4096_2160_25fps.mp4', url: 'https://www.pexels.com/video/a-person-using-dumbbells-10483846/', title: '农夫行走（负重）示范', author: 'Ron Lach' },
    hangraise:  { mp4: 'https://videos.pexels.com/video-files/8520528/8520528-uhd_4096_1680_25fps.mp4', url: 'https://www.pexels.com/video/woman-lifting-her-legs-while-holding-on-parallel-bars-8520528/', title: '悬垂举腿示范', author: 'KoolShooters' },
    antirotate: { mp4: 'https://videos.pexels.com/video-files/6296482/6296482-hd_1920_1080_25fps.mp4', url: 'https://www.pexels.com/video/a-man-working-out-using-resistance-band-on-a-gym-6296482/', title: '抗旋推（阻力带核心）示范', author: 'Pavel Danilyuk' }
  };

  /* 本地动作示意动图：随站点已内置 1324 个动作动画 WebP，作为主演示源，不依赖外网 */
  var LOCAL_GIF = {
    squat:      'static/exercises/videos/0043-qXTaZnJ.webp',
    hinge:      'static/exercises/videos/0085-wQ2c4XD.webp',
    lunge:      'static/exercises/videos/0054-t8iSghb.webp',
    bench:      'static/exercises/videos/0025-EIeI8Vf.webp',
    ohp:        'static/exercises/videos/1457-Kyd9Rz5.webp',
    pushdown:   'static/exercises/videos/0201-3ZflifB.webp',
    pullup:     'static/exercises/videos/0652-lBDjFxJ.webp',
    row:        'static/exercises/videos/0027-eZyBC3j.webp',
    curl:       'static/exercises/videos/0031-25GPyDY.webp',
    carry:      'static/exercises/videos/2133-qPEzJjA.webp',
    hangraise:  'static/exercises/videos/0472-I3tsCnC.webp',
    antirotate: 'static/exercises/videos/0979-9pa4H5m.webp'
  };

  window.__LIB = {
    ACTIONS: ACTIONS, VIDEOS: VIDEOS, LOCAL_GIF: LOCAL_GIF, state: state, byId: byId,
    render: function () {
      renderChips();
      renderList();
      renderDetail(state.cur);
    },
    bindSearch: bindSearch,
    select: select,
    equipCat: equipCat,
    neighborsOf: neighborsOf,
    rolesOfEx: rolesOfEx,
    renderLinks: renderLinks,
    clearLinkCache: clearLinkCache
  };

  /* 全量动作库加载完成后回填退阶 / 进阶与同器械联动 */
  document.addEventListener('ft:exdb', function () {
    clearLinkCache();
    try { renderLinks(byId(state.cur)); } catch (e) { }
  });

  /* 自执行初始化：不再依赖 3D 的 boot()，列表/详情/视频直接渲染 */
  try {
    renderChips();
    renderList();
    renderDetail(state.cur);
    bindSearch();
  } catch (e) {
    if (window.console) console.warn('library init', e);
  }
})();

/* ============================================================
   Part 2 / 3 : Three.js 场景 + 简化人体骨骼
   ============================================================ */
(function () {
  'use strict';
  if (typeof THREE === 'undefined') {
    return;
  }

  var $ = function (s) { return document.querySelector(s); };

  /* ---------------- 渲染基础 ---------------- */
  var canvas = $('#cv');
  /* 3D 示范画布已被移除时，跳过整个 Three.js 场景初始化（仅保留真人视频） */
  if (!canvas) return;
  var stage = $('#stage');

  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x05080F, 1);
  if ('outputEncoding' in renderer) renderer.outputEncoding = THREE.sRGBEncoding;
  if ('toneMapping' in renderer) renderer.toneMapping = THREE.ACESFilmicToneMapping;
  if ('toneMappingExposure' in renderer) renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  var scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x05080F, 8, 18);

  var camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);

  /* ---------------- 程序化环境贴图（金属人体需要有反射内容） ---------------- */
  function buildEnvMap() {
    var S = 1024, c = document.createElement('canvas');
    c.width = S; c.height = S / 2;
    var g = c.getContext('2d');
    var top = g.createLinearGradient(0, 0, 0, S / 2);
    top.addColorStop(0, '#0b2230');
    top.addColorStop(0.45, '#12313f');
    top.addColorStop(1, '#1b3a46');
    g.fillStyle = top; g.fillRect(0, 0, S, S / 2);
    var bot = g.createLinearGradient(0, S / 2, 0, S);
    bot.addColorStop(0, '#0a1a22');
    bot.addColorStop(1, '#060608');
    g.fillStyle = bot; g.fillRect(0, S / 2, S, S / 2);
    var cyan = g.createRadialGradient(S * 0.28, S * 0.18, 0, S * 0.28, S * 0.18, S * 0.26);
    cyan.addColorStop(0, 'rgba(43,240,178,0.85)');
    cyan.addColorStop(1, 'rgba(43,240,178,0)');
    g.fillStyle = cyan; g.fillRect(0, 0, S, S);
    var green = g.createRadialGradient(S * 0.76, S * 0.72, 0, S * 0.76, S * 0.72, S * 0.24);
    green.addColorStop(0, 'rgba(107,255,208,0.55)');
    green.addColorStop(1, 'rgba(107,255,208,0)');
    g.fillStyle = green; g.fillRect(0, 0, S, S);
    g.fillStyle = 'rgba(214,246,234,0.35)';
    g.fillRect(0, S * 0.47, S, S * 0.02);
    var tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    return tex;
  }
  var envTex = null;
  if ('PMREMGenerator' in THREE) {
    try {
      var pmrem = new THREE.PMREMGenerator(renderer);
      envTex = buildEnvMap();
      scene.environment = pmrem.fromEquirectangular(envTex).texture;
      pmrem.dispose();
    } catch (e) { /* 降级：无环境贴图仍可渲染 */ }
  }


  /* ---------------- 轨道（球坐标，自建） ---------------- */
  var orbit = { theta: 0.70, phi: 1.30, radius: 3.9, target: new THREE.Vector3(0, 0.93, 0) };

  function applyCam() {
    var t = orbit.target;
    camera.position.set(
      t.x + orbit.radius * Math.sin(orbit.phi) * Math.sin(orbit.theta),
      t.y + orbit.radius * Math.cos(orbit.phi),
      t.z + orbit.radius * Math.sin(orbit.phi) * Math.cos(orbit.theta)
    );
    camera.lookAt(t);
  }

  var drag = { on: false, x: 0, y: 0, vx: 0, vy: 0 };
  canvas.addEventListener('pointerdown', function (e) {
    drag.on = true; drag.x = e.clientX; drag.y = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!drag.on) return;
    var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX; drag.y = e.clientY;
    drag.vx = -dx * 0.006;
    drag.vy = -dy * 0.005;
    orbit.theta += drag.vx;
    orbit.phi = Math.max(0.45, Math.min(1.62, orbit.phi + drag.vy));
    applyCam();
  });
  canvas.addEventListener('pointerup', function (e) {
    drag.on = false;
    drag.vx *= 1.4; drag.vy *= 1.4;
    try { canvas.releasePointerCapture(e.pointerId); } catch (err) {}
  });
  canvas.addEventListener('wheel', function (e) {
    e.preventDefault();
    drag.vx = 0; drag.vy = 0;
    orbit.radius = Math.max(2.4, Math.min(7.6, orbit.radius + e.deltaY * 0.0022));
    applyCam();
  }, { passive: false });

  /* ---------------- 灯光（真实皮肤需要暖主光 + 柔和补光） ---------------- */
  scene.add(new THREE.HemisphereLight(0x6F8EA8, 0x1A100B, 0.38));

  var key = new THREE.DirectionalLight(0xFFE9D6, 1.12);
  key.position.set(2.6, 4.2, 3.2);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -1.8;
  key.shadow.camera.right = 1.8;
  key.shadow.camera.top = 2.4;
  key.shadow.camera.bottom = -1.0;
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 12;
  key.shadow.bias = -0.0008;
  key.shadow.normalBias = 0.02;
  scene.add(key);

  var fill = new THREE.PointLight(0xFFC9A8, 0.16, 7, 2);
  fill.position.set(-1.3, 1.8, 3.4);
  scene.add(fill);

  var rimC = new THREE.PointLight(0x21CFFF, 0.52, 9, 2);
  rimC.position.set(-2.6, 2.5, -1.8);
  scene.add(rimC);

  var rimG = new THREE.PointLight(0x7CFF3D, 0.24, 8, 2);
  rimG.position.set(2.2, 1.8, -1.6);
  scene.add(rimG);

  /* ---------------- 地面 ---------------- */
  var floor = new THREE.Mesh(
    new THREE.CircleGeometry(3.4, 64),
    new THREE.MeshStandardMaterial({ color: 0x070C14, metalness: 0.35, roughness: 0.80, envMapIntensity: 0.8 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  function ring(r, color, op) {
    var m = new THREE.Mesh(
      new THREE.RingGeometry(r, r + 0.012, 96),
      new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: op, side: THREE.DoubleSide })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.004;
    scene.add(m);
    return m;
  }
  var ringA = ring(1.05, 0x00E5FF, 0.42);
  ring(1.55, 0x00E5FF, 0.16);
  ring(2.25, 0x00E5FF, 0.07);

  // 脚下柔光
  (function () {
    var c = document.createElement('canvas');
    c.width = c.height = 128;
    var g = c.getContext('2d');
    var rad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    rad.addColorStop(0, 'rgba(43,240,178,.55)');
    rad.addColorStop(0.5, 'rgba(35,170,140,.16)');
    rad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rad;
    g.fillRect(0, 0, 128, 128);
    var tex = new THREE.CanvasTexture(c);
    var sp = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 1.5),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
    );
    sp.rotation.x = -Math.PI / 2;
    sp.position.y = 0.008;
    scene.add(sp);
  })();

  /* ---------------- 视频工坊布景（默认隐藏） ---------------- */
  var reelSet = new THREE.Group();
  reelSet.visible = false;
  scene.add(reelSet);

  (function buildReelSet() {
    var dark = new THREE.MeshStandardMaterial({ color: 0x070B11, metalness: 0.35, roughness: 0.72 });
    var dark2 = new THREE.MeshStandardMaterial({ color: 0x0D141D, metalness: 0.55, roughness: 0.48 });
    var steel = new THREE.MeshStandardMaterial({ color: 0x3A4A56, metalness: 0.92, roughness: 0.28 });
    var cyan = new THREE.MeshBasicMaterial({ color: 0x1ED8F2, transparent: true, opacity: 0.65 });

    var wall = new THREE.Mesh(new THREE.PlaneGeometry(11, 5.8), dark);
    wall.position.set(0, 2.9, -4.8);
    wall.receiveShadow = true;
    reelSet.add(wall);

    var frontWall = new THREE.Mesh(new THREE.PlaneGeometry(11, 5.8), dark);
    frontWall.position.set(0, 2.9, 4.8);
    frontWall.rotation.y = Math.PI;
    frontWall.receiveShadow = true;
    reelSet.add(frontWall);

    for (var sx = -4.5; sx <= 4.5; sx += 1.5) {
      var seam = new THREE.Mesh(new THREE.BoxGeometry(0.025, 5.6, 0.02), dark2);
      seam.position.set(sx, 2.8, -4.76);
      reelSet.add(seam);
    }
    var strip = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.025, 0.03), cyan);
    strip.position.set(0, 0.12, -4.72);
    reelSet.add(strip);
    var strip2 = strip.clone(); strip2.position.y = 5.55; reelSet.add(strip2);

    /* 背景霓虹字 */
    var c = document.createElement('canvas');
    c.width = 1024; c.height = 256;
    var g = c.getContext('2d');
    g.clearRect(0, 0, 1024, 256);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = '#2BF0B4'; g.shadowBlur = 32;
    g.fillStyle = 'rgba(235,252,255,.92)';
    g.font = '800 94px "Arial Black","Microsoft YaHei",sans-serif';
    g.fillText('FIT-TWIN', 512, 104);
    g.shadowBlur = 12;
    g.fillStyle = 'rgba(107,255,208,.68)';
    g.font = '500 24px "Consolas",monospace';
    g.fillText('3D FITNESS REEL  ·  MUSCLE / MOTION', 512, 178);
    var logoTex = new THREE.CanvasTexture(c);
    logoTex.encoding = THREE.sRGBEncoding;
    var logo = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 0.95),
      new THREE.MeshBasicMaterial({ map: logoTex, transparent: true, depthWrite: false }));
    logo.position.set(0, 2.35, -4.73);
    reelSet.add(logo);

    var logo2 = logo.clone();
    logo2.position.set(0, 2.35, 4.73);
    logo2.rotation.y = Math.PI;
    reelSet.add(logo2);

    [-2.6, 2.6].forEach(function (x) {
      var bar = new THREE.Mesh(new THREE.BoxGeometry(0.035, 4.4, 0.035), cyan);
      bar.position.set(x, 2.55, -4.7);
      reelSet.add(bar);
      var bar2 = bar.clone();
      bar2.position.z = 4.7;
      reelSet.add(bar2);
    });

    /* 地面 */
    var floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshStandardMaterial({
      color: 0x080D13, metalness: 0.5, roughness: 0.55, envMapIntensity: 0.5
    }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.012;
    floor.receiveShadow = true;
    reelSet.add(floor);

    /* 背后光环 */
    var halo = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.012, 8, 96),
      new THREE.MeshBasicMaterial({ color: 0x20D7F2, transparent: true, opacity: 0.30, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.position.set(0, 1.22, -2.65);
    reelSet.add(halo);

    /* 侧顶灯：暖主光 + 冷轮廓 + 侧向擦光 */
    var spotA = new THREE.SpotLight(0xFFD9B8, 2.6, 10, 0.62, 0.55, 1.35);
    spotA.position.set(2.4, 3.7, 2.8);
    spotA.target.position.set(0, 1.05, 0);
    reelSet.add(spotA); reelSet.add(spotA.target);
    var spotB = new THREE.SpotLight(0x24D8FF, 1.7, 9, 0.72, 0.6, 1.2);
    spotB.position.set(-2.6, 2.9, -2.2);
    spotB.target.position.set(0, 1.15, 0);
    reelSet.add(spotB); reelSet.add(spotB.target);
    var spotC = new THREE.SpotLight(0xFFD2B2, 1.5, 7, 0.55, 0.6, 1.4);
    spotC.position.set(-2.4, 2.1, 1.6);
    spotC.target.position.set(0, 1.15, 0);
    reelSet.add(spotC); reelSet.add(spotC.target);
  })();

  /* ---------------- 写实肌肉角色（CC0 / Grab3D） ---------------- */
  var anatomyChar = { model: null, mixer: null, actions: {}, ready: false, loading: false, current: null, error: false };

  function loadMuscleCharacter() {
    if (anatomyChar.ready || anatomyChar.loading || !THREE.GLTFLoader) return;
    anatomyChar.loading = true;
    /* 肌群高亮 uniform（写实模型用区域掩码代替分网格高亮） */
    var hlU = {
      uHlMain: { value: [] }, uHlSub: { value: [] },
      uHlMainCol: { value: new THREE.Color(0xFF6B3D) },
      uHlSubCol: { value: new THREE.Color(0x00E5FF) },
      uHlMainStr: { value: 0 }, uHlSubStr: { value: 0 }
    };
    for (var hi = 0; hi < 8; hi++) {
      hlU.uHlMain.value.push(new THREE.Vector4(0, 0, 0, 0));
      hlU.uHlSub.value.push(new THREE.Vector4(0, 0, 0, 0));
    }
    anatomyChar.hl = hlU;
    var loader = new THREE.GLTFLoader();
    loader.load('static/models/human-muscles-rigged.glb', function (gltf) {
      var model = gltf.scene;
      var skinMat = null;
      var normalMap = null;

      model.traverse(function (o) {
        if (!o.isMesh) return;
        var src = o.material;
        normalMap = src && src.normalMap ? src.normalMap : null;
        if (!skinMat) {
          skinMat = new THREE.MeshStandardMaterial({
            color: 0x5F3B29,
            roughness: 0.52,
            metalness: 0.08,
            normalMap: normalMap,
            normalScale: new THREE.Vector2(0.9, 0.9),
            skinning: true
          });
          skinMat.onBeforeCompile = function (shader) {
            shader.uniforms.uShorts = { value: new THREE.Color(0x0B121A) };
            shader.uniforms.uBand = { value: new THREE.Color(0x1B2A36) };
            shader.uniforms.uHelmet = { value: new THREE.Color(0x070C12) };
            shader.uniforms.uVisor = { value: new THREE.Color(0x00D7F2) };
            shader.uniforms.uShoe = { value: new THREE.Color(0x080C11) };
            shader.uniforms.uHlMain = hlU.uHlMain;
            shader.uniforms.uHlSub = hlU.uHlSub;
            shader.uniforms.uHlMainCol = hlU.uHlMainCol;
            shader.uniforms.uHlSubCol = hlU.uHlSubCol;
            shader.uniforms.uHlMainStr = hlU.uHlMainStr;
            shader.uniforms.uHlSubStr = hlU.uHlSubStr;
            shader.vertexShader = 'varying vec3 vObjPos;\n' + shader.vertexShader.replace(
              '#include <begin_vertex>',
              '#include <begin_vertex>\nvObjPos = position;'
            );
            shader.fragmentShader = [
              'varying vec3 vObjPos;',
              'uniform vec3 uShorts;',
              'uniform vec3 uBand;',
              'uniform vec3 uHelmet;',
              'uniform vec3 uVisor;',
              'uniform vec3 uShoe;',
              'uniform vec4 uHlMain[8];',
              'uniform vec4 uHlSub[8];',
              'uniform vec3 uHlMainCol;',
              'uniform vec3 uHlSubCol;',
              'uniform float uHlMainStr;',
              'uniform float uHlSubStr;'
            ].join('\n') + '\n' + shader.fragmentShader.replace(
              'vec4 diffuseColor = vec4( diffuse, opacity );',
              [
                'vec4 diffuseColor = vec4( diffuse, opacity );',
                'float shortsMask = step(0.58, vObjPos.y) * step(vObjPos.y, 0.93) * step(abs(vObjPos.x), 0.29);',
                'diffuseColor.rgb = mix(diffuseColor.rgb, uShorts, shortsMask);',
                'float bandMask = step(0.925, vObjPos.y) * step(vObjPos.y, 0.965) * step(abs(vObjPos.x), 0.24);',
                'diffuseColor.rgb = mix(diffuseColor.rgb, uBand, bandMask);',
                'float helmetMask = step(1.47, vObjPos.y) * step(length(vObjPos.xz), 0.17);',
                'diffuseColor.rgb = mix(diffuseColor.rgb, uHelmet, helmetMask);',
                'float visorMask = step(1.625, vObjPos.y) * step(vObjPos.y, 1.69) * step(0.04, vObjPos.z) * step(abs(vObjPos.x), 0.12);',
                'diffuseColor.rgb = mix(diffuseColor.rgb, uVisor, visorMask);',
                'float shoeMask = step(vObjPos.y, 0.115);',
                'diffuseColor.rgb = mix(diffuseColor.rgb, uShoe, shoeMask);',
                'float hlMainM = 0.0;',
                'float hlSubM = 0.0;',
                'for (int i = 0; i < 8; i++) {',
                '  vec4 b1 = uHlMain[i];',
                '  if (b1.w > 0.001) {',
                '    float d1 = length(vec3(abs(vObjPos.x) - b1.x, vObjPos.y - b1.y, vObjPos.z - b1.z));',
                '    hlMainM = max(hlMainM, 1.0 - smoothstep(b1.w * 0.65, b1.w, d1));',
                '  }',
                '  vec4 b2 = uHlSub[i];',
                '  if (b2.w > 0.001) {',
                '    float d2 = length(vec3(abs(vObjPos.x) - b2.x, vObjPos.y - b2.y, vObjPos.z - b2.z));',
                '    hlSubM = max(hlSubM, 1.0 - smoothstep(b2.w * 0.65, b2.w, d2));',
                '  }',
                '}',
                'hlMainM = clamp(hlMainM * uHlMainStr, 0.0, 1.0);',
                'hlSubM = clamp(hlSubM * uHlSubStr, 0.0, 1.0);',
                'diffuseColor.rgb = mix(diffuseColor.rgb, uHlMainCol, hlMainM);',
                'diffuseColor.rgb = mix(diffuseColor.rgb, uHlSubCol, hlSubM);'
              ].join('\n')
            );
            shader.fragmentShader = shader.fragmentShader.replace(
              '#include <emissivemap_fragment>',
              '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uVisor * visorMask * 0.65;\ntotalEmissiveRadiance += (uHlMainCol * hlMainM + uHlSubCol * hlSubM) * 0.45;'
            );
          };
        }
        o.material = skinMat;
        o.castShadow = true;
        o.receiveShadow = true;
        o.frustumCulled = false;
      });

      model.visible = false;
      model.position.set(0, 0, 0);
      model.rotation.y = 0;
      scene.add(model);
      model.updateMatrixWorld(true);

      /* ---------- 12 个健身动作：Mixamo 骨骼 2-bone IK ---------- */
      var boneNames = [
        'Hips', 'Spine', 'Spine01', 'Spine02', 'neck', 'Head',
        'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot',
        'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand'
      ];
      var bones = {}, restBones = {};
      boneNames.forEach(function (n) {
        var b = model.getObjectByName(n);
        if (!b) return;
        bones[n] = b;
        restBones[n] = { p: b.position.clone(), q: b.quaternion.clone() };
      });

      var legData = [
        { up: bones.LeftUpLeg, low: bones.LeftLeg, foot: bones.LeftFoot },
        { up: bones.RightUpLeg, low: bones.RightLeg, foot: bones.RightFoot }
      ];
      var armData = [
        { up: bones.LeftArm, low: bones.LeftForeArm, hand: bones.LeftHand },
        { up: bones.RightArm, low: bones.RightForeArm, hand: bones.RightHand }
      ];
      var restAnkles = [], restHands = [], restFootQ = [], restHandQ = [];
      legData.forEach(function (d) {
        if (!d.up || !d.low || !d.foot) return;
        var ankle = d.foot.getWorldPosition(new THREE.Vector3());
        var pUp = d.up.getWorldPosition(new THREE.Vector3());
        var pLow = d.low.getWorldPosition(new THREE.Vector3());
        d.L1 = pUp.distanceTo(pLow);
        d.L2 = pLow.distanceTo(ankle);
        restAnkles.push(ankle.clone());
        restFootQ.push(d.foot.getWorldQuaternion(new THREE.Quaternion()));
      });
      armData.forEach(function (d) {
        if (!d.up || !d.low || !d.hand) return;
        var hand = d.hand.getWorldPosition(new THREE.Vector3());
        var pUp = d.up.getWorldPosition(new THREE.Vector3());
        var pLow = d.low.getWorldPosition(new THREE.Vector3());
        d.L1 = pUp.distanceTo(pLow);
        d.L2 = pLow.distanceTo(hand);
        restHands.push(hand.clone());
        restHandQ.push(d.hand.getWorldQuaternion(new THREE.Quaternion()));
      });

      function smooth01(x) {
        x = Math.max(0, Math.min(1, x));
        return x * x * (3 - 2 * x);
      }
      function aimBone(bone, dir) {
        if (!bone || dir.lengthSq() < 1e-8) return;
        var parentQ = new THREE.Quaternion();
        bone.parent.getWorldQuaternion(parentQ);
        var curQ = new THREE.Quaternion();
        bone.getWorldQuaternion(curQ);
        var curY = new THREE.Vector3(0, 1, 0).applyQuaternion(curQ);
        var align = new THREE.Quaternion().setFromUnitVectors(curY, dir.clone().normalize());
        var desired = new THREE.Quaternion().multiplyQuaternions(align, curQ);
        var local = parentQ.clone().invert().multiply(desired);
        bone.quaternion.copy(local);
        bone.updateMatrixWorld(true);
      }
      function setWorldQ(bone, q) {
        if (!bone) return;
        var parentQ = new THREE.Quaternion();
        bone.parent.getWorldQuaternion(parentQ);
        bone.quaternion.copy(parentQ.invert().multiply(q));
        bone.updateMatrixWorld(true);
      }
      function solveLeg(index, target, poleDir) {
        var d = legData[index];
        if (!d || !d.up) return;
        var R = d.up.getWorldPosition(new THREE.Vector3());
        var to = target.clone().sub(R);
        var D = Math.max(0.05, Math.min(to.length(), d.L1 + d.L2 - 0.002));
        var dir = to.normalize();
        var a = (d.L1 * d.L1 - d.L2 * d.L2 + D * D) / (2 * D);
        var h = Math.sqrt(Math.max(0, d.L1 * d.L1 - a * a));
        var base = R.clone().add(dir.clone().multiplyScalar(a));
        var pole = R.clone().add(poleDir ? new THREE.Vector3(poleDir[0], poleDir[1], poleDir[2]) : new THREE.Vector3(0, 0, 1));
        var perp = pole.sub(base);
        perp.sub(dir.clone().multiplyScalar(perp.dot(dir)));
        if (perp.lengthSq() < 1e-6) perp.set(0, 0, 1);
        perp.normalize();
        var K = base.add(perp.multiplyScalar(h));
        aimBone(d.up, K.clone().sub(R));
        aimBone(d.low, target.clone().sub(K));
        if (restFootQ[index]) setWorldQ(d.foot, restFootQ[index]);
      }
      function solveArm(index, target, poleMode) {
        var d = armData[index];
        if (!d || !d.up) return;
        var R = d.up.getWorldPosition(new THREE.Vector3());
        var to = target.clone().sub(R);
        var D = Math.max(0.05, Math.min(to.length(), d.L1 + d.L2 - 0.002));
        var dir = to.normalize();
        var a = (d.L1 * d.L1 - d.L2 * d.L2 + D * D) / (2 * D);
        var h = Math.sqrt(Math.max(0, d.L1 * d.L1 - a * a));
        var base = R.clone().add(dir.clone().multiplyScalar(a));
        var side = index === 0 ? 1 : -1;
        var off;
        if (poleMode === 'down') off = new THREE.Vector3(side * 0.10, -0.80, -0.10);
        else if (poleMode === 'back') off = new THREE.Vector3(side * 0.22, -0.35, -0.55);
        else if (poleMode === 'forward') off = new THREE.Vector3(side * 0.30, -0.25, 0.45);
        else off = new THREE.Vector3(side * 0.35, -0.45, -0.15);
        var pole = R.clone().add(off);
        var perp = pole.sub(base);
        perp.sub(dir.clone().multiplyScalar(perp.dot(dir)));
        if (perp.lengthSq() < 1e-6) perp.set(side, -1, 0);
        perp.normalize();
        var K = base.add(perp.multiplyScalar(h));
        aimBone(d.up, K.clone().sub(R));
        aimBone(d.low, target.clone().sub(K));
        if (restHandQ[index]) {
          var gt = GRIP_PER_HAND ? GRIP_PER_HAND[index]
            : (GRIP_OVERRIDE != null ? GRIP_OVERRIDE : gripTwist);
          if (gt) {
            /* 绕前臂轴（肘→腕）扭转手腕，模拟握杆（双手同向，实测双手 rest 朝向已镜像） */
            var ew = d.low.getWorldPosition(new THREE.Vector3());
            var hw = d.hand.getWorldPosition(new THREE.Vector3());
            var ax = hw.clone().sub(ew);
            if (ax.lengthSq() > 1e-8) {
              ax.normalize();
              var tq = new THREE.Quaternion().setFromAxisAngle(ax, gt);
              setWorldQ(d.hand, tq.multiply(restHandQ[index]));
            } else setWorldQ(d.hand, restHandQ[index]);
          } else setWorldQ(d.hand, restHandQ[index]);
        }
      }

      var baseFeet = restAnkles.map(function (p) { return p.toArray(); });
      /* 手部起始/默认位置用真实骨骼 rest 坐标，避免手从身体里拔出的穿模 */
      var baseHands = restHands.length === 2
        ? restHands.map(function (p) { return p.toArray(); })
        : [[0.42, 0.97, 0.03], [-0.42, 0.97, 0.03]];

      /* 握杆扭转：手骨世界朝向绕前臂轴扭转 gripTwist 弧度，让手掌包住杠铃杆 */
      var gripTwist = 0;
      var GRIP_OVERRIDE = (function () {
        var m = (typeof location !== 'undefined' && location.search || '').match(/[?&]grip=(-?\d+)/);
        return m ? parseFloat(m[1]) * Math.PI / 180 : null;
      })();
      var GRIP_PER_HAND = (function () {
        var s = (typeof location !== 'undefined' && location.search || '');
        var ml = s.match(/[?&]gripL=(-?\d+)/), mr = s.match(/[?&]gripR=(-?\d+)/);
        if (!ml && !mr) return null;
        return [
          ml ? parseFloat(ml[1]) * Math.PI / 180 : null,
          mr ? parseFloat(mr[1]) * Math.PI / 180 : null
        ];
      })();

      /* ---------- 动作道具：卧推凳 + 杠铃 + 引体架 + 绳索 + 哑铃 ---------- */
      var BAR_POSES = { squat: 1, hinge: 1, bench: 1, ohp: 1, row: 1 };
      var ROPE_POSES = { pushdown: 1, antirotate: 1 };
      var DUMB_POSES = { curl: 1, carry: 1, lunge: 1 };
      var propBench = new THREE.Group();
      (function () {
        var padMat = new THREE.MeshStandardMaterial({ color: 0x151d26, roughness: 0.8 });
        var steelMat = new THREE.MeshStandardMaterial({ color: 0x2b3540, roughness: 0.45, metalness: 0.7 });
        /* 卧推凳：凳面收到「后脑 → 髋部」范围内（z -1.33 ~ -0.33），宽度收到 0.34，
           这样从默认 3/4 机位看，凳面不会挡在躯干前面造成"人陷进凳子/上半身没了"的错觉 */
        var pad = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.10, 1.00), padMat);
        pad.position.set(0, 0.42, -0.83);
        pad.castShadow = true;
        propBench.add(pad);
        var legGeo = new THREE.BoxGeometry(0.07, 0.37, 0.07);
        [[-0.13, -0.42], [0.13, -0.42], [-0.13, 0.42], [0.13, 0.42]].forEach(function (o) {
          var l = new THREE.Mesh(legGeo, steelMat);
          l.position.set(o[0], 0.185, -0.83 + o[1]);
          propBench.add(l);
        });
        propBench.visible = false;
        scene.add(propBench);
      })();
      var propBar = new THREE.Group();
      (function () {
        var barMat = new THREE.MeshStandardMaterial({ color: 0xc4ced6, roughness: 0.25, metalness: 0.92 });
        var bar = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1.66, 12), barMat);
        bar.rotation.z = Math.PI / 2;
        propBar.add(bar);
        var plateMat = new THREE.MeshStandardMaterial({ color: 0x0d1116, roughness: 0.5, metalness: 0.35 });
        [-0.52, 0.52].forEach(function (x) {
          var p = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.06, 24), plateMat);
          p.rotation.z = Math.PI / 2;
          p.position.x = x;
          propBar.add(p);
        });
        propBar.visible = false;
        scene.add(propBar);
      })();
      /* 引体架：横杆 + 两根立柱（引体向上 / 悬垂举腿） */
      var propPullBar = new THREE.Group();
      (function () {
        var barMat2 = new THREE.MeshStandardMaterial({ color: 0xc4ced6, roughness: 0.25, metalness: 0.92 });
        var postMat = new THREE.MeshStandardMaterial({ color: 0x243040, roughness: 0.5, metalness: 0.6 });
        /* 引体架整体前移 0.12：身体悬在杆后，横杆停在脸前，不再从头部穿过去 */
        var bar2 = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.50, 12), barMat2);
        bar2.rotation.z = Math.PI / 2;
        bar2.position.set(0, 2.04, 0.16);
        bar2.castShadow = true;
        propPullBar.add(bar2);
        [-0.72, 0.72].forEach(function (x) {
          var post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 2.04, 10), postMat);
          post.position.set(x, 1.02, 0.16);
          post.castShadow = true;
          propPullBar.add(post);
          var foot2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.30), postMat);
          foot2.position.set(x, 0.03, 0.16);
          propPullBar.add(foot2);
        });
        propPullBar.visible = false;
        scene.add(propPullBar);
      })();
      /* 绳索道具：细索从锚点连到双手中点 + 握把（下压/帕洛夫） */
      var propCable = new THREE.Group();
      (function () {
        var ropeMat = new THREE.MeshStandardMaterial({ color: 0x1a2430, roughness: 0.85 });
        var rope = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 1, 8), ropeMat);
        rope.castShadow = false;
        propCable.userData.rope = rope;
        propCable.add(rope);
        var hMat = new THREE.MeshStandardMaterial({ color: 0x0d1116, roughness: 0.55, metalness: 0.3 });
        var handle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.28, 10), hMat);
        handle.rotation.z = Math.PI / 2;
        propCable.userData.handle = handle;
        propCable.add(handle);
        var knot = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), hMat);
        propCable.userData.knot = knot;
        propCable.add(knot);
        propCable.visible = false;
        scene.add(propCable);
      })();
      /* 哑铃 ×2（弯举 / 农夫行走） */
      var propDumb = [];
      (function () {
        var hMat2 = new THREE.MeshStandardMaterial({ color: 0x39434e, roughness: 0.35, metalness: 0.85 });
        var wMat2 = new THREE.MeshStandardMaterial({ color: 0x11161d, roughness: 0.5, metalness: 0.4 });
        [-1, 1].forEach(function (side) {
          var g = new THREE.Group();
          /* 哑铃尺寸收窄：柄 0.30→0.22、片距 ±0.105。原来单只宽 0.385m，
             手持 x=±0.28 时内侧配重片正好埋进大腿里，正面看像一根杠铃横穿身体 */
          var rod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 10), hMat2);
          rod.rotation.z = Math.PI / 2;   /* 沿 X 轴（握把左右横置） */
          g.add(rod);
          [-0.105, 0.105].forEach(function (o) {
            var w = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.07, 18), wMat2);
            w.rotation.z = Math.PI / 2;
            w.position.x = o;
            w.castShadow = true;
            g.add(w);
          });
          g.visible = false;
          scene.add(g);
          propDumb.push({ group: g, side: side });
        });
      })();
      /* 绳索两点拉直更新：rope 圆柱从 a 到 b */
      var _rv = new THREE.Vector3(), _rv2 = new THREE.Vector3(), _YAXIS = new THREE.Vector3(0, 1, 0), _rq = new THREE.Quaternion();
      function updateRope(ropeMesh, a, b) {
        _rv.copy(b).sub(a);
        var len = Math.max(_rv.length(), 0.01);
        ropeMesh.position.copy(a).addScaledVector(_rv, 0.5);
        ropeMesh.quaternion.setFromUnitVectors(_YAXIS, _rv2.copy(_rv).normalize());
        ropeMesh.scale.set(1, len, 1);
      }

      var DEG = Math.PI / 180;
      var POSE_DEFS = {
        /* 本骨架约定：脊柱 +X 旋转 = 前倾（实测校正，祖先骨骼均分角度） */
        /* grip: 手腕绕前臂轴扭转角（弧度），让手掌包住杠铃/哑铃杆 */
        /* 杠铃深蹲：髋部后坐下蹲 + 躯干前倾约31°，杠铃全程扛在颈后肩上随身体移动 */
        squat: {
          anim: true, hip: [0, -0.44, -0.16], spine: 0.55, pole: 'back',
          feet: [[-0.17, 0.085, 0.06], [0.17, 0.085, 0.06]],
          handsFrom: [[0.34, 1.46, -0.12], [-0.34, 1.46, -0.12]],
          hands: [[0.34, 0.98, -0.10], [-0.34, 0.98, -0.10]],
          grip: 65 * DEG
        },
        /* 硬拉/髋铰链：髋部大幅后推，躯干前倾约49°、背部保持平直（RDL 标准：脊柱中立）
           悬挂握：手腕不扭转，杆落在掌心（低于腕骨） */
        hinge: {
          anim: true, hip: [0, -0.16, -0.34], spine: 0.85,
          feet: baseFeet,
          handsFrom: [[0.26, 0.92, 0.04], [-0.26, 0.92, 0.04]],
          hands: [[0.24, 0.66, 0.07], [-0.24, 0.66, 0.07]],
          grip: 40 * DEG, barOff: -0.03
        },
        lunge: {
          /* 后脚架到训练凳上（凳顶 0.35，踝 0.43 正好让脚底落在凳面），前脚承重；
             原来后脚与地面齐平，看起来只是普通弓步。再加往返动画：髋 0.86 → 0.60 */
          anim: true, grip: 85 * DEG, pole: 'down', hipFrom: [0, -0.14, 0], hip: [0, -0.40, 0],
          feetFrom: [[-0.14, 0.085, 0.34], [0.14, 0.46, -0.44]],
          feet: [[-0.14, 0.085, 0.34], [0.14, 0.46, -0.44]],
          handsFrom: [[0.28, 0.98, 0.05], [-0.28, 0.98, 0.05]],
          hands: [[0.28, 0.86, 0.05], [-0.28, 0.86, 0.05]]
        },
        /* 杠铃卧推：仰卧凳上，杠触胸 ↔ 顶部锁定（标准：杠在中胸正上方，眼睛在杆下）
           手腕扭转 90°，掌心朝头顶方向包住杆 */
        bench: {
          /* 躺平校正：髋 +0.14（0.48→0.62），让背部 0.48 正好落在凳面 0.49 上，
             不再"陷进凳子"；脚位收近（z 0.50→0.32）保持屈膝踩地；
             手位按臂长 0.52 重算：顶端 1.10 接近锁定，触胸 0.80（原 1.16 超出臂展会被 IK 截断） */
          anim: true, pole: 'out', hipRot: -Math.PI / 2, legPole: [0, 0.95, 0.40],
          hipFrom: [0, -0.38, -0.30], hip: [0, -0.38, -0.30],
          spineFrom: 0.06, spine: 0.06,
          feetFrom: [[-0.14, 0.085, 0.32], [0.14, 0.085, 0.32]],
          feet: [[-0.14, 0.085, 0.32], [0.14, 0.085, 0.32]],
          handsFrom: [[0.26, 0.80, -0.66], [-0.26, 0.80, -0.66]],
          hands: [[0.24, 1.10, -0.62], [-0.24, 1.10, -0.62]],
          grip: -90 * DEG, barOff: -0.02
        },
        /* 站姿杠铃推举：肩上启动 ↔ 顶部锁定，躯干微伸（后仰）不塌腰；掌心朝前握杆 */
        ohp: {
          anim: true, hip: [0, 0, 0], spineFrom: -0.08, spine: -0.13,
          feet: baseFeet,
          handsFrom: [[0.28, 1.32, 0.10], [-0.28, 1.32, 0.10]],
          hands: [[0.22, 2.02, 0.04], [-0.22, 2.02, 0.04]],
          grip: 90 * DEG, barOff: 0
        },
        /* 绳索下压：大臂贴体、肘部固定，前臂从胸口下压至大腿前，掌心朝下握绳 */
        pushdown: {
          anim: true, pole: 'down', hip: [0, 0, 0],
          feet: baseFeet,
          handsFrom: [[0.20, 1.24, 0.26], [-0.20, 1.24, 0.26]],
          hands: [[0.17, 0.74, 0.26], [-0.17, 0.74, 0.26]],
          grip: 45 * DEG
        },
        /* 引体向上：悬垂 ↔ 拉过杠，肩胛下沉；双手全程固定在杆上，身体上升
           标准：末端脚在身后屈膝，身体贴近杆 */
        pullup: {
          /* 只改两处：① 横杆与手位 z 0.04→0.16，身体悬在杆后，杆停在脸前不再穿头；
             ② 上升量保持 0.42（顶端下巴过杠）。宽握上位肘部外展是正常形变，不改 */
          anim: true, pole: 'out', hipFrom: [0, 0.02, 0], hip: [0, 0.42, 0.02], legPole: [0, 0.35, -1],
          feetFrom: [[-0.13, 0.12, -0.05], [0.13, 0.12, -0.05]],
          feet: [[-0.14, 0.78, -0.40], [0.14, 0.78, -0.40]],
          handsFrom: [[0.24, 2.04, 0.16], [-0.24, 2.04, 0.16]],
          hands: [[0.24, 2.04, 0.16], [-0.24, 2.04, 0.16]],
          grip: 90 * DEG
        },
        /* 杠铃划船：俯身约46°背部平直，杠从膝前悬挂拉到腹部前（悬挂握同硬拉） */
        row: {
          anim: true, pole: 'back', hip: [0, -0.18, -0.30], spine: 0.80,
          feet: baseFeet,
          handsFrom: [[0.24, 0.58, 0.07], [-0.24, 0.58, 0.07]],
          hands: [[0.20, 0.88, 0.20], [-0.20, 0.88, 0.20]],
          grip: 40 * DEG, barOff: -0.03
        },
        /* 哑铃弯举：大臂固定贴体，前臂从体侧卷到肩前，掌心朝上（旋后） */
        curl: {
          anim: true, pole: 'down', hip: [0, 0, 0],
          feet: baseFeet,
          handsFrom: [[0.32, 0.92, 0.06], [-0.32, 0.92, 0.06]],
          hands: [[0.19, 1.30, 0.16], [-0.19, 1.30, 0.16]],
          grip: 115 * DEG
        },
        /* 农夫行走：双臂垂直持重于体侧，肩背稳定；掌心朝内扣住哑铃 */
        carry: {
          /* stride：双脚反相前后摆 + 抬脚，做出迈步动作（原来 anim:false 是完全静止的站桩） */
          anim: false, pole: 'down', hip: [0, 0, 0],
          feet: baseFeet, stride: 0.17,
          handsFrom: [[0.28, 0.92, 0.03], [-0.28, 0.92, 0.03]],
          hands: [[0.28, 0.92, 0.03], [-0.28, 0.92, 0.03]],
          grip: 85 * DEG
        },
        /* 悬垂举腿：悬垂（手恒握杠顶）↔ 双腿伸直举至水平略上，膝盖朝前不外撇 */
        hangraise: {
          /* 髋 +0.06（0.02→0.08）把肩上抬到 1.52，臂长 0.52 才够得着 2.04 的横杆
             （原来差 4.5cm，手与杆之间有空隙）；双腿目标同步上移 0.06 */
          anim: true, pole: 'down', hipFrom: [0, 0.08, 0], hip: [0, 0.08, 0], legPole: [0, 0.25, 1],
          feetFrom: [[-0.12, 0.12, -0.05], [0.12, 0.12, -0.05]],
          feet: [[-0.12, 1.12, 0.85], [0.12, 1.12, 0.85]],
          handsFrom: [[0.24, 2.04, 0.16], [-0.24, 2.04, 0.16]],
          hands: [[0.24, 2.04, 0.16], [-0.24, 2.04, 0.16]],
          grip: 90 * DEG
        },
        /* 帕洛夫推举（抗旋转）：双臂伸直向前推压，核心对抗侧向拉力 */
        antirotate: {
          /* 双手并拢在胸前（原两手相隔 0.28m 抓同一把手），并加"前推—收回"往返动画 */
          anim: true, pole: 'down', hip: [0, 0, 0],
          feet: baseFeet,
          handsFrom: [[0.055, 1.28, 0.16], [-0.055, 1.28, 0.16]],
          hands: [[0.055, 1.32, 0.50], [-0.055, 1.32, 0.50]],
          grip: 90 * DEG
        }
      };

      function resetMusclePose() {
        boneNames.forEach(function (n) {
          if (!bones[n]) return;
          bones[n].quaternion.copy(restBones[n].q);
          bones[n].position.copy(restBones[n].p);
        });
        model.position.y = 0;
        model.updateMatrixWorld(true);
      }

      function lerpArr(a, b, u) {
        return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
      }

      function applyMusclePose(name, phase) {
        var def = POSE_DEFS[name];
        if (!def) return false;
        gripTwist = def.grip || 0;
        resetMusclePose();
        var u = def.anim ? smooth01(phase) : 1;
        var hips = bones.Hips;
        if (hips && restBones.Hips) {
          var hipFrom = def.hipFrom || [0, 0, 0];
          var hp = lerpArr(hipFrom, def.hip, u);
          hips.position.copy(restBones.Hips.p);
          hips.position.x += hp[0] * 100;
          hips.position.y += hp[1] * 100;
          hips.position.z += hp[2] * 100;
          if (def.hipRot) {
            hips.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), def.hipRot));
          }
        }
        /* 躯干前倾：只对真正驱动肩部的脊柱祖先骨骼施加，均分角度
           （本骨架脊柱链不全互为祖先，静态按 50/32/18 分担会失真） */
        var spineFrom = def.spineFrom || 0;
        var spineTo = def.spine || 0;
        var ang = spineFrom + (spineTo - spineFrom) * u;
        if (ang) {
          function isAncestorOf(bone, target) {
            var p = target && target.parent;
            while (p) { if (p === bone) return true; p = p.parent; }
            return false;
          }
          var spineNames = ['Spine', 'Spine01', 'Spine02'];
          var eff = spineNames.filter(function (n) {
            return bones[n] && isAncestorOf(bones[n], bones.LeftArm);
          });
          if (!eff.length) eff = spineNames.filter(function (n) { return bones[n]; });
          /* 实测校准：本骨架三节脊柱局部轴向不一致（同一角度交付 44%/30%/15% 前倾），
             每节都转会让躯干弯成 S 形。正确做法是只转最靠髋的 Spine02（整条脊柱绕髋铰链，
             躯干保持挺直），按实测比例放大角度补偿交付损失 */
          var SPINE_GAIN = 1.30;
          var rootSpine = eff[eff.length - 1]; /* eff 按 ['Spine','Spine01','Spine02'] 过滤，末位即最靠髋的骨骼 */
          bones[rootSpine].quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), ang * SPINE_GAIN));
          /* 颈椎补偿：躯干前倾时头部后仰，让视线保持平视、背部观感挺直不驼背 */
          if (bones.neck && ang > 0.2) {
            bones.neck.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -ang * 0.52));
          }
        }
        model.updateMatrixWorld(true);
        for (var i = 0; i < 2; i++) {
          var f = def.feet[i] || baseFeet[i];
          var fFrom = (def.feetFrom && def.feetFrom[i]) || baseFeet[i];
          var ft = lerpArr(fFrom, f, u);
          /* 行走类动作：双脚反相前后摆 + 抬脚，做出迈步（只在落位后叠加，不改基准姿态） */
          if (def.stride) {
            var swS = Math.sin(phase * Math.PI * 2) * def.stride;
            var dirS = i === 0 ? 1 : -1;
            ft[2] += swS * dirS;
            ft[1] += Math.max(0, swS * dirS) * 0.40;
          }
          solveLeg(i, new THREE.Vector3(ft[0], ft[1], ft[2]), def.legPole || null);
          var h = def.hands[i] || baseHands[i];
          var hFrom = (def.handsFrom && def.handsFrom[i]) || baseHands[i];
          var ht = lerpArr(hFrom, h, u);
          solveArm(i, new THREE.Vector3(ht[0], ht[1], ht[2]), def.pole || 'out');
        }
        model.updateMatrixWorld(true);
        /* 落地校正：站立/蹲类动作把最低踝关节拉回 rest 高度，避免脚陷进地面 */
        if (name !== 'bench' && name !== 'pullup' && name !== 'hangraise') {
          var minY = Infinity;
          ['LeftFoot', 'RightFoot'].forEach(function (fn2) {
            var fb = bones[fn2];
            if (fb) {
              var fv = fb.getWorldPosition(new THREE.Vector3());
              minY = Math.min(minY, fv.y);
            }
          });
          if (isFinite(minY) && restAnkles.length) {
            var restAnkleY = restAnkles[0].y;
            model.position.y = Math.max(-0.06, Math.min(0.10, restAnkleY - minY));
            model.updateMatrixWorld(true);
          }
        } else {
          model.position.y = 0;
        }
        /* 道具联动：卧推凳只在卧推时出现，杠铃跟随双手中点（barOff 让杆落在掌心/指根而非腕骨） */
        if (propBench) propBench.visible = (name === 'bench');
        if (propBar) {
          propBar.visible = !!BAR_POSES[name];
          if (propBar.visible && bones.LeftHand && bones.RightHand) {
            var lw = bones.LeftHand.getWorldPosition(new THREE.Vector3());
            var rw = bones.RightHand.getWorldPosition(new THREE.Vector3());
            var bOff = def.barOff != null ? def.barOff : 0.02;
            var boOv = (location.search.match(/[?&]bo=(-?[\d.]+)/) || [])[1];
            if (boOv != null) bOff = parseFloat(boOv);
            propBar.position.set((lw.x + rw.x) / 2, (lw.y + rw.y) / 2 + bOff, (lw.z + rw.z) / 2);
          }
        }
        /* 引体架（引体向上 / 悬垂举腿） */
        if (propPullBar) propPullBar.visible = (name === 'pullup' || name === 'hangraise');
        /* 绳索：下压（高位锚点在正前上方） / 帕洛夫（侧向锚点） */
        if (propCable) {
          propCable.visible = !!ROPE_POSES[name];
          if (propCable.visible && bones.LeftHand && bones.RightHand) {
            var cw = bones.LeftHand.getWorldPosition(new THREE.Vector3());
            var cw2 = bones.RightHand.getWorldPosition(new THREE.Vector3());
            var mid2 = cw.clone().add(cw2).multiplyScalar(0.5);
            var anchor = (name === 'pushdown') ? new THREE.Vector3(0, 2.34, 0.34) : new THREE.Vector3(1.10, 1.24, 0.48);
            updateRope(propCable.userData.rope, anchor, mid2);
            propCable.userData.handle.position.copy(mid2);
            propCable.userData.handle.rotation.set(0, 0, Math.PI / 2);
            propCable.userData.knot.position.copy(mid2).addScaledVector(_rv2, -0.05);
          }
        }
        /* 哑铃：跟随每只手，随前臂方向横置（握把朝前后） */
        if (propDumb.length && bones.LeftHand) {
          var showDumb = !!DUMB_POSES[name];
          ['LeftHand', 'RightHand'].forEach(function (hn, di) {
            var item = propDumb[di];
            if (!item) return;
            item.group.visible = showDumb;
            if (showDumb) {
              var hb = bones[hn];
              var hp2 = hb.getWorldPosition(new THREE.Vector3());
              item.group.position.copy(hp2);
              item.group.position.y -= 0.045;   /* 哑铃握把挂在手指下方 */
              /* 朝向跟随前臂轴，握把保持水平横置 */
              var el = bones[di === 0 ? 'LeftForeArm' : 'RightForeArm'] || bones[di === 0 ? 'LeftLowArm' : 'RightLowArm'];
              if (el) {
                var eW = el.getWorldPosition(new THREE.Vector3());
                _rv.copy(hp2).sub(eW);
                if (_rv.lengthSq() > 1e-8) {
                  _rq.setFromUnitVectors(new THREE.Vector3(0, 1, 0), _rv.normalize());
                  item.group.quaternion.copy(_rq);
                }
              }
            }
          });
        }
        return true;
      }

      anatomyChar.resetPose = resetMusclePose;
      anatomyChar.applyPose = applyMusclePose;
      anatomyChar.poseNames = Object.keys(POSE_DEFS);
      anatomyChar.bones = bones;
      anatomyChar.landmarks = {
        restHands: restHands.map(function (p) { return p.toArray(); }),
        restFeet: restAnkles.map(function (p) { return p.toArray(); }),
        baseHands: baseHands, baseFeet: baseFeet
      };
      anatomyChar.propBench = propBench;
      anatomyChar.propBar = propBar;
      anatomyChar.propPullBar = propPullBar;
      anatomyChar.propCable = propCable;
      anatomyChar.propDumb = propDumb;
      anatomyChar.hideProps = function () {
        propBench.visible = false;
        propBar.visible = false;
        propPullBar.visible = false;
        propCable.visible = false;
        propDumb.forEach(function (d) { d.group.visible = false; });
      };
      anatomyChar.model = model;
      anatomyChar.mixer = new THREE.AnimationMixer(model);
      (gltf.animations || []).forEach(function (clip) {
        var key = String(clip.name || '').toLowerCase();
        var action = anatomyChar.mixer.clipAction(clip);
        action.setLoop(THREE.LoopRepeat);
        anatomyChar.actions[key] = action;
      });
      anatomyChar.ready = true;
      anatomyChar.loading = false;
      if (typeof window.__ON_MUSCLE_READY === 'function') window.__ON_MUSCLE_READY();
      console.log('MUSCLE READY', Object.keys(anatomyChar.actions));
    }, function (xhr) {
      if (xhr && xhr.total) anatomyChar.progress = Math.round(xhr.loaded / xhr.total * 100);
    }, function (err) {
      anatomyChar.error = true;
      anatomyChar.loading = false;
      console.warn('muscle asset failed', err);
    });
  }

  /* ---------------- 皮肤 / 运动服材质 ---------------- */
  var SKIN = { base: 0x8C5D47, light: 0x9C6A50, mid: 0x80533F, dark: 0x6C4535 };

  var SKIN_BUMP = (function () {
    var c = document.createElement('canvas');
    c.width = c.height = 256;
    var g = c.getContext('2d');
    g.fillStyle = '#808080';
    g.fillRect(0, 0, 256, 256);
    for (var i = 0; i < 2400; i++) {
      var v = 118 + Math.floor(Math.random() * 22);
      g.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',0.18)';
      g.fillRect(Math.random() * 256, Math.random() * 256, 1.2, 1.2);
    }
    for (var j = 0; j < 90; j++) {
      g.strokeStyle = 'rgba(140,140,140,0.10)';
      g.lineWidth = 1;
      g.beginPath();
      var x = Math.random() * 256, y = Math.random() * 256;
      g.moveTo(x, y);
      g.lineTo(x + Math.random() * 18 - 9, y + 18 + Math.random() * 18);
      g.stroke();
    }
    var t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 3);
    return t;
  })();

  var SKIN_TEX = (function () {
    var c = document.createElement('canvas');
    c.width = c.height = 512;
    var g = c.getContext('2d');
    g.fillStyle = '#e8ddd5';
    g.fillRect(0, 0, 512, 512);
    for (var i = 0; i < 90; i++) {
      var x = Math.random() * 512, y = Math.random() * 512, r = 16 + Math.random() * 70;
      var rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, 'rgba(150,92,74,' + (0.04 + Math.random() * 0.05).toFixed(3) + ')');
      rg.addColorStop(1, 'rgba(150,92,74,0)');
      g.fillStyle = rg;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (var p = 0; p < 4200; p++) {
      g.fillStyle = 'rgba(92,55,43,' + (0.04 + Math.random() * 0.09).toFixed(3) + ')';
      g.fillRect(Math.random() * 512, Math.random() * 512, 1.1, 1.1);
    }
    for (var v = 0; v < 18; v++) {
      g.strokeStyle = 'rgba(126,74,68,0.07)';
      g.lineWidth = 1;
      g.beginPath();
      var vx = Math.random() * 512, vy = Math.random() * 512;
      g.moveTo(vx, vy);
      g.bezierCurveTo(vx + 20, vy + 8, vx + 40, vy - 10, vx + 70, vy + 4);
      g.stroke();
    }
    var t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 2);
    t.encoding = THREE.sRGBEncoding;
    return t;
  })();

  var MUSCLE_BUMP = (function () {
    var c = document.createElement('canvas');
    c.width = c.height = 256;
    var g = c.getContext('2d');
    g.fillStyle = '#808080';
    g.fillRect(0, 0, 256, 256);
    for (var i = 0; i < 240; i++) {
      var x = Math.random() * 256, y = Math.random() * 256;
      g.strokeStyle = 'rgba(118,118,118,0.20)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 10 + Math.random() * 18, y + 5 + Math.random() * 10);
      g.stroke();
    }
    var t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 3);
    return t;
  })();

  function skinMaterial(tone, rough, clear) {
    return new THREE.MeshPhysicalMaterial({
      color: tone,
      metalness: 0.0,
      roughness: rough === undefined ? 0.58 : rough,
      clearcoat: clear === undefined ? 0.10 : clear,
      clearcoatRoughness: 0.64,
      envMapIntensity: 0.35,
      map: SKIN_TEX,
      bumpMap: SKIN_BUMP,
      bumpScale: 0.0018,
      emissive: 0x120604,
      emissiveIntensity: 0.03
    });
  }
  function muscleMaterial(tone) {
    var m = skinMaterial(tone || SKIN.base, 0.54, 0.16);
    m.bumpMap = MUSCLE_BUMP;
    m.bumpScale = 0.0030;
    m.emissive.setHex(0x120604);
    m.emissiveIntensity = 0.04;
    return m;
  }

  var MAT = {
    skin:      skinMaterial(SKIN.base, 0.58, 0.12),
    skinLight: skinMaterial(SKIN.light, 0.56, 0.14),
    skinMid:   skinMaterial(SKIN.mid, 0.59, 0.10),
    skinDark:  skinMaterial(SKIN.dark, 0.62, 0.08),
    shorts:    new THREE.MeshStandardMaterial({ color: 0x0A1017, metalness: 0.12, roughness: 0.72 }),
    shortsHi:  new THREE.MeshStandardMaterial({ color: 0x0A1118, metalness: 0.08, roughness: 0.74 }),
    hair:      new THREE.MeshStandardMaterial({ color: 0x17100C, metalness: 0.05, roughness: 0.92 }),
    shoe:      new THREE.MeshStandardMaterial({ color: 0x0A0E13, metalness: 0.18, roughness: 0.62 }),
    sole:      new THREE.MeshStandardMaterial({ color: 0x1A2B31, metalness: 0.25, roughness: 0.50, emissive: 0x003A44, emissiveIntensity: 0.22 }),
    eyeW:      new THREE.MeshStandardMaterial({ color: 0xD9D3C7, roughness: 0.35 }),
    eye:       new THREE.MeshStandardMaterial({ color: 0x0F0C0A, roughness: 0.30 }),
    mouth:     new THREE.MeshStandardMaterial({ color: 0x5A2D26, roughness: 0.70 })
  };

  /* ---------------- 人体网格工具 + 肌肉注册表 ---------------- */
  var SPHERE = new THREE.SphereGeometry(1, 28, 20);
  var MUSCLES = {};

  function reg(key, mesh) {
    if (!key) return mesh;
    var keys = Array.isArray(key) ? key : [key];
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (!MUSCLES[k]) MUSCLES[k] = [];
      MUSCLES[k].push(mesh);
    }
    if (!mesh.userData.baseScale) mesh.userData.baseScale = mesh.scale.clone();
    return mesh;
  }

  function ell(parent, x, y, z, sx, sy, sz, mat, rx, ry, rz) {
    var m = new THREE.Mesh(SPHERE, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    if (rx || ry || rz) m.rotation.set(rx || 0, ry || 0, rz || 0);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  function muscle(parent, key, x, y, z, sx, sy, sz, tone, rx, ry, rz, mat) {
    var useMat = mat ? mat.clone() : muscleMaterial(tone);
    var m = ell(parent, x, y, z, sx, sy, sz, useMat, rx, ry, rz);
    return reg(key, m);
  }

  function capsule(len, rad, mat) {
    var g;
    if (typeof THREE.CapsuleGeometry === 'function') {
      g = new THREE.CapsuleGeometry(rad, Math.max(0.001, len), 6, 18);
    } else {
      g = new THREE.CylinderGeometry(rad * 0.92, rad, len, 20, 1);
    }
    var m = new THREE.Mesh(g, mat);
    m.position.y = -len / 2;
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  /* ---------------- 骨骼层级 + 解剖肌肉 ---------------- */
  var rootPivot = new THREE.Group();
  rootPivot.position.y = 0.86;
  scene.add(rootPivot);

  /* 骨盆与运动短裤 */
  var pelvis = ell(rootPivot, 0, 0.045, 0, 0.148, 0.095, 0.105, MAT.shorts);
  var shorts = new THREE.Group();
  rootPivot.add(shorts);
  ell(shorts, 0, 0.045, 0, 0.152, 0.098, 0.112, MAT.shorts);
  var waistband = new THREE.Mesh(new THREE.CylinderGeometry(0.148, 0.158, 0.050, 24), MAT.shortsHi);
  waistband.position.y = 0.120;
  waistband.castShadow = true;
  waistband.receiveShadow = true;
  shorts.add(waistband);

  /* 短裤下的臀肌轮廓（布料材质，保留激活高亮） */
  ell(rootPivot, 0.066, 0.020, -0.082, 0.072, 0.078, 0.048, MAT.shorts);
  ell(rootPivot, -0.066, 0.020, -0.082, 0.072, 0.078, 0.048, MAT.shorts);
  ell(rootPivot, 0.106, 0.070, -0.025, 0.034, 0.052, 0.032, MAT.shorts);
  ell(rootPivot, -0.106, 0.070, -0.025, 0.034, 0.052, 0.032, MAT.shorts);

  /* 躯干 */
  var spine = new THREE.Group();
  spine.position.y = 0.10;
  rootPivot.add(spine);

  var chest = ell(spine, 0, 0.295, 0, 0.178, 0.205, 0.105, MAT.skin);
  ell(spine, 0, 0.130, 0, 0.138, 0.115, 0.092, MAT.skinMid);
  ell(spine, 0, 0.385, 0, 0.165, 0.045, 0.075, MAT.skinMid);
  ell(spine, 0.060, 0.375, 0.105, 0.072, 0.0035, 0.004, MAT.skinDark, 0, 0, 0.10);
  ell(spine, -0.060, 0.375, 0.105, 0.072, 0.0035, 0.004, MAT.skinDark, 0, 0, -0.10);

  /* 胸大肌 */
  muscle(spine, 'pecR', 0.078, 0.313, 0.094, 0.095, 0.055, 0.020, SKIN.light, 0, 0.10, -0.08);
  muscle(spine, 'pecL', -0.078, 0.313, 0.094, 0.095, 0.055, 0.020, SKIN.light, 0, -0.10, 0.08);
  muscle(spine, 'pecR', 0.072, 0.345, 0.080, 0.072, 0.028, 0.016, SKIN.base, 0, 0.10, -0.08);
  muscle(spine, 'pecL', -0.072, 0.345, 0.080, 0.072, 0.028, 0.016, SKIN.base, 0, -0.10, 0.08);
  ell(spine, 0, 0.312, 0.125, 0.005, 0.078, 0.005, MAT.skinDark);
  ell(spine, 0.072, 0.287, 0.121, 0.080, 0.0035, 0.004, MAT.skinDark, 0, 0, 0.04);
  ell(spine, -0.072, 0.287, 0.121, 0.080, 0.0035, 0.004, MAT.skinDark, 0, 0, -0.04);

  /* 腹直肌 / 腹横肌 / 腹斜肌 */
  var absBase = ell(spine, 0, 0.115, 0.085, 0.075, 0.145, 0.020, MAT.skinMid);
  reg('transverse', absBase);
  for (var row = 0; row < 4; row++) {
    for (var side = -1; side <= 1; side += 2) {
      muscle(spine, 'abs', side * 0.033, 0.035 + row * 0.046, 0.104, 0.031, 0.022, 0.008,
        row === 0 ? SKIN.light : SKIN.base);
    }
  }
  for (var abLine = 0; abLine < 3; abLine++) {
    ell(spine, 0, 0.060 + abLine * 0.046, 0.124, 0.076, 0.004, 0.004, MAT.skinDark);
  }
  ell(spine, 0, 0.115, 0.124, 0.005, 0.132, 0.004, MAT.skinDark);

  muscle(spine, 'obliqueR', 0.108, 0.105, 0.018, 0.034, 0.095, 0.040, SKIN.dark, 0, 0, 0.18);
  muscle(spine, 'obliqueL', -0.108, 0.105, 0.018, 0.034, 0.095, 0.040, SKIN.dark, 0, 0, -0.18);
  for (var ser = 0; ser < 3; ser++) {
    muscle(spine, 'serratusR', 0.102, 0.225 + ser * 0.024, 0.075, 0.024, 0.011, 0.014, SKIN.dark, 0, 0, -0.2);
    muscle(spine, 'serratusL', -0.102, 0.225 + ser * 0.024, 0.075, 0.024, 0.011, 0.014, SKIN.dark, 0, 0, 0.2);
  }

  /* 背阔肌 / 斜方肌 / 菱形肌 / 竖脊肌 */
  muscle(spine, 'latR', 0.108, 0.255, -0.090, 0.078, 0.150, 0.042, SKIN.mid, 0, 0.22, 0);
  muscle(spine, 'latL', -0.108, 0.255, -0.090, 0.078, 0.150, 0.042, SKIN.mid, 0, -0.22, 0);
  muscle(spine, 'trapR', 0.075, 0.385, -0.025, 0.075, 0.032, 0.045, SKIN.base, 0, 0, 0.28);
  muscle(spine, 'trapL', -0.075, 0.385, -0.025, 0.075, 0.032, 0.045, SKIN.base, 0, 0, -0.28);
  muscle(spine, 'trapLowerR', 0.058, 0.270, -0.100, 0.045, 0.100, 0.018, SKIN.dark);
  muscle(spine, 'trapLowerL', -0.058, 0.270, -0.100, 0.045, 0.100, 0.018, SKIN.dark);
  muscle(spine, 'rhomboidR', 0.045, 0.300, -0.112, 0.035, 0.060, 0.016, SKIN.dark);
  muscle(spine, 'rhomboidL', -0.045, 0.300, -0.112, 0.035, 0.060, 0.016, SKIN.dark);
  muscle(spine, 'erectorR', 0.026, 0.120, -0.103, 0.020, 0.145, 0.014, SKIN.dark);
  muscle(spine, 'erectorL', -0.026, 0.120, -0.103, 0.020, 0.145, 0.014, SKIN.dark);

  /* 颈 / 头 */
  var neck = new THREE.Group();
  neck.position.y = 0.455;
  spine.add(neck);
  var neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.056, 0.130, 18), MAT.skinMid);
  neckMesh.position.y = 0.020;
  neckMesh.castShadow = true;
  neckMesh.receiveShadow = true;
  neck.add(neckMesh);
  muscle(neck, 'neck', 0.032, 0.015, 0.032, 0.016, 0.058, 0.016, SKIN.mid, 0.25, 0, 0);
  muscle(neck, 'neck', -0.032, 0.015, 0.032, 0.016, 0.058, 0.016, SKIN.mid, 0.25, 0, 0);

  var head = new THREE.Group();
  head.position.y = 0.105;
  neck.add(head);
  ell(head, 0, 0, 0, 0.096, 0.116, 0.095, MAT.skin);
  ell(head, 0, -0.060, 0.020, 0.076, 0.054, 0.075, MAT.skinMid);
  ell(head, 0, -0.004, 0.094, 0.012, 0.018, 0.012, MAT.skinLight);
  var hair = new THREE.Mesh(new THREE.SphereGeometry(0.100, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.52), MAT.hair);
  hair.position.set(0, 0.012, -0.005);
  hair.scale.set(1.02, 1.0, 1.04);
  hair.castShadow = true;
  head.add(hair);

  /* 肩 / 臂 */
  function buildArm(side) {
    var tag = side > 0 ? 'R' : 'L';
    var sh = new THREE.Group();
    sh.position.set(0.185 * side, 0.40, 0);
    spine.add(sh);
    ell(sh, 0, 0, 0, 0.055, 0.055, 0.055, MAT.skinMid);

    /* 三角肌：前束与后束一体覆盖，避免三颗球状分离 */
    muscle(sh, 'deltFront' + tag, 0, 0.014, 0.010, 0.058, 0.072, 0.052, SKIN.light);
    muscle(sh, 'deltRear' + tag, 0, 0.004, -0.035, 0.045, 0.058, 0.035, SKIN.mid);

    var upper = capsule(0.26, 0.046, MAT.skin);
    sh.add(upper);

    /* 肱二头肌双头 / 肱三头肌 / 肱肌 */
    muscle(sh, 'biceps' + tag, 0.012, -0.115, 0.045, 0.032, 0.095, 0.034, SKIN.light, 0.05, 0, 0);
    muscle(sh, 'biceps' + tag, -0.012, -0.115, 0.040, 0.028, 0.085, 0.030, SKIN.base, 0.05, 0, 0);
    muscle(sh, 'triceps' + tag, 0.015, -0.130, -0.045, 0.034, 0.105, 0.030, SKIN.mid, -0.04, 0, 0);
    muscle(sh, 'triceps' + tag, -0.015, -0.140, -0.040, 0.028, 0.090, 0.028, SKIN.dark, -0.04, 0, 0);
    muscle(sh, 'brachialis' + tag, 0, -0.190, 0.015, 0.026, 0.050, 0.026, SKIN.dark);

    var el = new THREE.Group();
    el.position.y = -0.26;
    sh.add(el);
    ell(el, 0, 0, 0, 0.045, 0.045, 0.045, MAT.skinMid);

    var fore = capsule(0.24, 0.044, MAT.skin);
    el.add(fore);
    muscle(el, 'forearm' + tag, 0, -0.100, 0.018, 0.044, 0.100, 0.038, SKIN.base);
    muscle(el, 'forearm' + tag, 0, -0.105, -0.020, 0.038, 0.090, 0.032, SKIN.dark);
    muscle(el, 'brachio' + tag, side * 0.022, -0.070, 0.030, 0.028, 0.075, 0.026, SKIN.light, 0, 0, side * 0.12);

    var wr = new THREE.Group();
    wr.position.y = -0.24;
    el.add(wr);
    ell(wr, 0, 0, 0, 0.038, 0.030, 0.032, MAT.skinMid);
    ell(wr, 0, -0.045, 0.005, 0.043, 0.050, 0.024, MAT.skin);
    for (var f = 0; f < 4; f++) {
      var finger = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.006, 0.060, 8), MAT.skin);
      finger.position.set(-0.025 + f * 0.017, -0.102, 0.012);
      finger.castShadow = true;
      wr.add(finger);
    }
    var thumb = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.008, 0.050, 8), MAT.skin);
    thumb.position.set(side * 0.045, -0.070, 0.012);
    thumb.rotation.z = side * 0.5;
    thumb.castShadow = true;
    wr.add(thumb);

    return { sh: sh, el: el, wr: wr, upper: upper, fore: fore };
  }
  var armR = buildArm(1);
  var armL = buildArm(-1);

  /* 髋 / 腿 */
  function buildLeg(side) {
    var tag = side > 0 ? 'R' : 'L';
    var hip = new THREE.Group();
    hip.position.set(0.105 * side, -0.02, 0);
    rootPivot.add(hip);
    ell(hip, 0, 0, 0, 0.072, 0.072, 0.072, MAT.skinMid);

    var thigh = capsule(0.38, 0.075, MAT.skin);
    hip.add(thigh);

    /* 股四头肌 / 腘绳肌 / 内收肌 / 髂腰肌 */
    muscle(hip, 'quad' + tag, 0, -0.190, 0.030, 0.062, 0.180, 0.045, SKIN.base);
    muscle(hip, 'quad' + tag, side * 0.044, -0.205, 0.012, 0.034, 0.140, 0.034, SKIN.base, 0, 0, side * 0.12);
    muscle(hip, 'quad' + tag, -side * 0.034, -0.305, 0.020, 0.030, 0.060, 0.028, SKIN.base);
    muscle(hip, 'ham' + tag, 0, -0.195, -0.035, 0.054, 0.160, 0.038, SKIN.mid);
    muscle(hip, 'adductor' + tag, -side * 0.052, -0.100, 0.005, 0.030, 0.085, 0.030, SKIN.dark);
    muscle(hip, 'iliopsoas' + tag, 0, -0.025, 0.060, 0.038, 0.050, 0.028, SKIN.dark);

    var knee = new THREE.Group();
    knee.position.y = -0.38;
    hip.add(knee);
    ell(knee, 0, 0, 0, 0.052, 0.052, 0.052, MAT.skinMid);
    ell(knee, 0, 0.005, 0.052, 0.032, 0.040, 0.018, MAT.skinLight);

    var shin = capsule(0.36, 0.052, MAT.skin);
    knee.add(shin);
    muscle(knee, 'calf' + tag, 0, -0.135, -0.035, 0.052, 0.115, 0.040, SKIN.mid);
    muscle(knee, 'calf' + tag, side * 0.020, -0.120, -0.045, 0.030, 0.090, 0.030, SKIN.base);
    muscle(knee, 'tibialis' + tag, 0, -0.130, 0.038, 0.022, 0.090, 0.020, SKIN.base);

    var ankle = new THREE.Group();
    ankle.position.y = -0.36;
    knee.add(ankle);
    ell(ankle, 0, 0, 0, 0.037, 0.032, 0.037, MAT.skinMid);

    var shoeGeo = THREE.RoundedBoxGeometry
      ? new THREE.RoundedBoxGeometry(0.105, 0.065, 0.230, 3, 0.018)
      : new THREE.BoxGeometry(0.105, 0.065, 0.230);
    var foot = new THREE.Mesh(shoeGeo, MAT.shoe);
    foot.position.set(0, -0.045, 0.050);
    foot.castShadow = true;
    foot.receiveShadow = true;
    ankle.add(foot);
    var sole = new THREE.Mesh(new THREE.BoxGeometry(0.110, 0.020, 0.240), MAT.sole);
    sole.position.set(0, -0.081, 0.050);
    sole.castShadow = true;
    ankle.add(sole);
    for (var lace = 0; lace < 3; lace++) {
      var laceMesh = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.006, 0.012), MAT.shortsHi);
      laceMesh.position.set(0, -0.005, 0.005 + lace * 0.050);
      ankle.add(laceMesh);
    }

    return { hip: hip, knee: knee, ankle: ankle, thigh: thigh, shin: shin, foot: foot };
  }
  var legR = buildLeg(1);
  var legL = buildLeg(-1);

  /* ---------------- 尺寸自适应 ---------------- */
  function resize() {
    var w, h;
    var isReel = document.body.classList.contains('lib-reel');
    if (isReel) {
      h = stage.clientHeight;
      w = h * 9 / 16;
      if (w > stage.clientWidth) { w = stage.clientWidth; h = w * 16 / 9; }
      canvas.style.width = w + 'px';
      canvas.style.height = h + 'px';
      canvas.style.left = '50%';
      canvas.style.top = '50%';
      canvas.style.transform = 'translate(-50%,-50%)';
      canvas.style.position = 'absolute';
    } else {
      w = stage.clientWidth; h = stage.clientHeight;
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.left = '0';
      canvas.style.top = '0';
      canvas.style.transform = 'none';
    }
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (composer) composer.setSize(w, h);
    if (fxaaPass) {
      var pr2 = renderer.getPixelRatio();
      fxaaPass.material.uniforms.resolution.value.set(1 / (w * pr2), 1 / (h * pr2));
    }
  }
  /* ---------------- 后处理链：Bloom → 暗角/色差(含 ACES+gamma) → FXAA ---------------- */
  var composer = null, bloomPass = null, fxaaPass = null, vigPass = null, ssaoPass = null;
  var TONE_EXPOSURE = 1.05;
  function buildComposer() {
    if (!THREE.EffectComposer || !THREE.RenderPass || !THREE.UnrealBloomPass || !THREE.ShaderPass) return;
    try {
      var w = stage.clientWidth || 720, h = stage.clientHeight || 846;
      composer = new THREE.EffectComposer(renderer);
      composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      composer.setSize(w, h);
      composer.addPass(new THREE.RenderPass(scene, camera));
      if (THREE.SSAOPass) {
        ssaoPass = new THREE.SSAOPass(scene, camera, w, h);
        ssaoPass.kernelRadius = 10;
        ssaoPass.minDistance = 0.001;
        ssaoPass.maxDistance = 0.05;
        ssaoPass.output = THREE.SSAOPass.OUTPUT.Default;
        composer.addPass(ssaoPass);
      }
      bloomPass = new THREE.UnrealBloomPass(new THREE.Vector2(w, h), 0.14, 0.48, 0.90);
      composer.addPass(bloomPass);
      vigPass = new THREE.ShaderPass({
        uniforms: {
          tDiffuse: { value: null },
          exposure: { value: 0.92 },
          vig: { value: 0.30 },
          ab: { value: 0.0010 }
        },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: [
          'uniform sampler2D tDiffuse; uniform float exposure; uniform float vig; uniform float ab; varying vec2 vUv;',
          'vec3 aces(vec3 x){ float a=2.51,b=0.03,c=2.43,d=0.59,e=0.14; return clamp((x*(a*x+b))/(x*(c*x+d)+e),0.0,1.0); }',
          'void main(){',
          '  vec2 p = vUv - 0.5;',
          '  vec3 col;',
          '  col.r = texture2D(tDiffuse, vUv + p * ab).r;',
          '  col.g = texture2D(tDiffuse, vUv).g;',
          '  col.b = texture2D(tDiffuse, vUv - p * ab).b;',
          '  col = aces(col * exposure);',
          '  float v = smoothstep(0.88, 0.24, length(p));',
          '  col *= mix(1.0 - vig, 1.0, v);',
          '  gl_FragColor = vec4(pow(max(col, vec3(0.0)), vec3(1.0 / 2.2)), 1.0);',
          '}'
        ].join('\n')
      });
      composer.addPass(vigPass);
      if (THREE.FXAAShader) {
        fxaaPass = new THREE.ShaderPass(THREE.FXAAShader);
        var pr = renderer.getPixelRatio();
        fxaaPass.material.uniforms.resolution.value.set(1 / (w * pr), 1 / (h * pr));
        composer.addPass(fxaaPass);
      }
      /* 后处理已统一做 ACES+gamma，renderer 端关闭避免二次色调映射 */
      if ('toneMapping' in renderer) {
        renderer.toneMapping = THREE.NoToneMapping;
        renderer.toneMappingExposure = 1;
      }
    } catch (e) { composer = null; }
  }
  buildComposer();

  window.addEventListener('resize', resize);

  applyCam();

  /* ---------------- 切页资源回收（由 shell.js teardown 调用） ---------------- */
  function disposeStage() {
    try { document.body.classList.remove('lib-reel'); } catch (e) {}
    try { if (window.__REEL && window.__REEL.rec && window.__REEL.rec.state !== 'inactive') window.__REEL.rec.stop(); } catch (e) {}
    try { if (scene.environment) scene.environment.dispose(); } catch (e) {}
    try { if (envTex) envTex.dispose(); } catch (e) {}
    try {
      if (composer) {
        if (composer.renderTarget1) composer.renderTarget1.dispose();
        if (composer.renderTarget2) composer.renderTarget2.dispose();
        if (bloomPass && bloomPass.dispose) bloomPass.dispose();
        composer.passes.length = 0;
      }
      composer = null;
    } catch (e) {}
    try { renderer.dispose(); } catch (e) {}
  }
  window.__FT_DISPOSE = disposeStage;

  window.__STAGE = {
    scene: scene, camera: camera, renderer: renderer, orbit: orbit, drag: drag, ringA: ringA,
    applyCam: applyCam, resize: resize,
    render: function () { if (composer) composer.render(); else renderer.render(scene, camera); },
    rig: {
      root: rootPivot, pelvis: pelvis, spine: spine, neck: neck, head: head,
      armL: armL, armR: armR, legL: legL, legR: legR
    },
    MUSCLES: MUSCLES,
    reelSet: reelSet,
    muscle: anatomyChar,
    loadMuscle: loadMuscleCharacter,
    MAT: MAT
  };
})();

/* ============================================================
   Part 3 / 3 : 姿态定义 + 动画循环 + 交互
   ============================================================ */
(function () {
  'use strict';
  if (!window.__STAGE || !window.__LIB) return;

  var $ = function (s) { return document.querySelector(s); };
  var S = window.__STAGE, LIB = window.__LIB;
  var rig = S.rig, R = Math.PI / 180;

  /* ---------------- 姿态构造 ---------------- */
  function pose(o) {
    var p = {
      spine: o.spine || 0, spineZ: o.spineZ || 0, head: o.head || 0,
      rootY: o.rootY || 0, rootX: o.rootX || 0,
      shZ: o.shZ === undefined ? 0.10 : o.shZ,
      legL: { hip: o.hip || 0, knee: o.knee || 0, ankle: o.ankle || 0 },
      legR: { hip: o.hip || 0, knee: o.knee || 0, ankle: o.ankle || 0 },
      armL: { shX: o.shX || 0, el: o.el || 0 },
      armR: { shX: o.shX || 0, el: o.el || 0 }
    };
    if (o.legL) for (var k in o.legL) p.legL[k] = o.legL[k];
    if (o.legR) for (var k2 in o.legR) p.legR[k2] = o.legR[k2];
    if (o.armL) for (var k3 in o.armL) p.armL[k3] = o.armL[k3];
    if (o.armR) for (var k4 in o.armR) p.armR[k4] = o.armR[k4];
    return p;
  }

  /* ---------------- 各动作的姿态函数 ---------------- */
  // u: 0 = 起始位，1 = 动作末端（已做缓动）
  var POSES = {

    // 杠铃深蹲（半蹲幅度，保证简单骨架下脚掌稳定）
    squat: function (u, t) {
      return pose({
        rootY: -0.14 * u,
        spine: 22 * u * R,
        head: -8 * u * R,
        hip: 38 * u * R,
        knee: 58 * u * R,
        ankle: 12 * u * R,
        shX: -12 * u * R,
        el: 34 * u * R,
        shZ: 0.28
      });
    },

    // 罗马尼亚硬拉（髋铰链）
    hinge: function (u, t) {
      var sp = 63 * u * R;
      return pose({
        rootY: -0.055 * u,
        spine: sp,
        head: -22 * u * R,
        hip: 32 * u * R,
        knee: 17 * u * R,
        ankle: 6 * u * R,
        shX: -sp,
        el: 6 * u * R,
        shZ: 0.13
      });
    },

    // 保加利亚分腿蹲（不对称）
    lunge: function (u, t) {
      return pose({
        rootY: -0.24 * u,
        spine: 9 * u * R,
        head: -4 * u * R,
        legL: { hip: 52 * u * R, knee: 92 * u * R, ankle: 16 * u * R },
        legR: { hip: -16 * u * R, knee: 96 * u * R, ankle: 10 * u * R },
        shX: 4 * u * R,
        el: 12 * u * R,
        shZ: 0.17
      });
    },

    // 推举（肩推 / 卧推力线示意）
    press: function (u, t) {
      return pose({
        rootY: 0.015 * u,
        spine: -4 * u * R,
        head: -8 * u * R,
        hip: 4 * u * R,
        knee: 5 * u * R,
        shX: -(28 + 148 * u) * R,
        el: (96 - 86 * u) * R,
        shZ: 0.24
      });
    },

    // 绳索下压
    ext: function (u, t) {
      return pose({
        spine: 9 * R,
        head: -4 * R,
        hip: 4 * R,
        knee: 6 * R,
        shX: 6 * u * R,
        el: (102 - 92 * u) * R,
        shZ: 0.09
      });
    },

    // 引体向上
    pull: function (u, t) {
      return pose({
        rootY: 0.24 * u,
        spine: -6 * u * R,
        head: -4 * u * R,
        hip: (8 + 12 * u) * R,
        knee: (18 + 22 * u) * R,
        ankle: -8 * R,
        shX: -168 * R,
        el: (12 + 92 * u) * R,
        shZ: 0.20
      });
    },

    // 杠铃俯身划船
    row: function (u, t) {
      return pose({
        spine: 46 * R,
        head: -30 * R,
        hip: 21 * R,
        knee: 21 * R,
        ankle: 8 * R,
        shX: -(46 + 26 * u) * R,
        el: (10 + 96 * u) * R,
        shZ: 0.13
      });
    },

    // 哑铃弯举
    curl: function (u, t) {
      return pose({
        spine: 3 * u * R,
        shX: -3 * u * R,
        el: 128 * u * R,
        shZ: 0.13,
        hip: 2 * R,
        knee: 4 * R
      });
    },

    // 农夫行走（持续行走摆臂 + 躯干稳定）
    carry: function (u, t) {
      var s = Math.sin(2 * Math.PI * t * 2);
      var c = Math.cos(2 * Math.PI * t * 2);
      return pose({
        rootY: 0.016 * s,
        spine: 3 * R,
        spineZ: 1.6 * R * c,
        head: -3 * R,
        legL: { hip: 16 * R * Math.max(0, s), knee: 26 * R * Math.max(0, -c) },
        legR: { hip: 16 * R * Math.max(0, -s), knee: 26 * R * Math.max(0, c) },
        shX: 4 * R * s,
        el: 16 * R,
        shZ: 0.15
      });
    },

    // 悬垂举腿
    hangraise: function (u, t) {
      return pose({
        rootY: 0.02 * u,
        spine: -5 * u * R,
        head: -3 * R,
        hip: 82 * u * R,
        knee: 34 * u * R,
        ankle: -10 * R,
        shX: -170 * R,
        el: 10 * R,
        shZ: 0.19
      });
    },

    // 帕洛夫抗旋推
    antirotate: function (u, t) {
      var d = Math.sin(2 * Math.PI * t) * 1.4 * R;
      return pose({
        spine: 2 * R,
        spineZ: d,
        head: -2 * R,
        hip: 3 * R,
        knee: 7 * R,
        shX: -(24 + 62 * u) * R,
        el: (74 - 66 * u) * R,
        shZ: 0.12
      });
    }
  };

  var CYCLE = {
    squat: 2.9, hinge: 2.7, lunge: 2.9, press: 2.4, ext: 2.0,
    pull: 2.6, row: 2.5, curl: 2.2, carry: 2.4, hangraise: 2.6, antirotate: 2.6
  };

  /* ---------------- 应用姿态 ---------------- */
  function apply(p) {
    rig.root.position.y = 0.86 + p.rootY;
    rig.root.position.x = p.rootX;

    rig.spine.rotation.x = p.spine;
    rig.spine.rotation.z = p.spineZ;
    rig.neck.rotation.x = p.head;

    function limbArm(arm, v, side) {
      arm.sh.rotation.x = -v.shX;
      arm.sh.rotation.z = p.shZ * side;
      arm.el.rotation.x = -v.el;
    }
    limbArm(rig.armR, p.armR, 1);
    limbArm(rig.armL, p.armL, -1);

    function limbLeg(leg, v) {
      leg.hip.rotation.x = -v.hip;
      leg.knee.rotation.x = v.knee;
      leg.ankle.rotation.x = -v.ankle;
    }
    limbLeg(rig.legR, p.legR);
    limbLeg(rig.legL, p.legL);

    /* 简单落脚校正：站立类动作让最低的鞋底贴近地面，避免深蹲/分腿蹲悬空 */
    var grounded = ctrl.anim !== 'pull' && ctrl.anim !== 'hangraise';
    if (grounded && rig.legL.foot && rig.legR.foot) {
      rig.root.updateMatrixWorld(true);
      var v = new THREE.Vector3(), minY = Infinity;
      [rig.legL.foot, rig.legR.foot].forEach(function (f) {
        f.getWorldPosition(v);
        minY = Math.min(minY, v.y);
      });
      if (isFinite(minY)) rig.root.position.y += (0.045 - minY);
    }
  }

  /* ---------------- 肌群高亮 + 发力膨胀 ---------------- */
  var MUS = S.MUSCLES || {};
  var KEYMAP = {
    '股四头肌': ['quadL', 'quadR'],
    '臀大肌': ['gluteL', 'gluteR'],
    '臀中肌': ['gluteMedL', 'gluteMedR'],
    '腘绳肌': ['hamL', 'hamR'],
    '竖脊肌': ['erectorL', 'erectorR'],
    '核心': ['abs', 'obliqueL', 'obliqueR', 'transverse'],
    '内收肌': ['adductorL', 'adductorR'],
    '胸大肌': ['pecL', 'pecR'],
    '肱三头肌': ['tricepsL', 'tricepsR'],
    '三角肌前束': ['deltFrontL', 'deltFrontR'],
    '前锯肌': ['serratusL', 'serratusR'],
    '上斜方肌': ['trapL', 'trapR'],
    '斜方肌': ['trapL', 'trapR', 'trapLowerL', 'trapLowerR'],
    '肘肌': ['forearmL', 'forearmR'],
    '前臂': ['forearmL', 'forearmR', 'brachioL', 'brachioR'],
    '背阔肌': ['latL', 'latR'],
    '肱二头肌': ['bicepsL', 'bicepsR'],
    '菱形肌': ['rhomboidL', 'rhomboidR', 'trapLowerL', 'trapLowerR'],
    '下斜方肌': ['trapLowerL', 'trapLowerR'],
    '后三角肌': ['deltRearL', 'deltRearR'],
    '肱肌': ['brachialisL', 'brachialisR'],
    '肱桡肌': ['brachioL', 'brachioR'],
    '腹斜肌': ['obliqueL', 'obliqueR'],
    '腹直肌': ['abs'],
    '髂腰肌': ['iliopsoasL', 'iliopsoasR'],
    '腹横肌': ['transverse']
  };

  var ALL_MUSCLE_MESHES = [];
  (function () {
    var seen = {};
    Object.keys(MUS).forEach(function (k) {
      MUS[k].forEach(function (m) {
        if (!seen[m.uuid]) {
          seen[m.uuid] = 1;
          m.userData.baseEmissive = m.material.emissive ? m.material.emissive.getHex() : 0;
          m.userData.baseEmissiveIntensity = m.material.emissiveIntensity || 0;
          m.userData.forceGain = 0;
          ALL_MUSCLE_MESHES.push(m);
        }
      });
    });
  })();

  var activeMeshes = [];

  function resetHighlight() {
    ALL_MUSCLE_MESHES.forEach(function (m) {
      if (m.material.emissive) {
        m.material.emissive.setHex(m.userData.baseEmissive);
        m.material.emissiveIntensity = m.userData.baseEmissiveIntensity;
      }
      if (m.userData.baseScale) m.scale.copy(m.userData.baseScale);
      m.userData.forceGain = 0;
    });
    activeMeshes = [];
  }

  function paint(names, color, baseIntensity, gain) {
    names.forEach(function (name) {
      (KEYMAP[name] || []).forEach(function (k) {
        (MUS[k] || []).forEach(function (m) {
          if (m.material.emissive) {
            m.material.emissive.setHex(color);
            m.material.emissiveIntensity = baseIntensity;
            m.userData.hlBase = baseIntensity;
          }
          if (activeMeshes.indexOf(m) < 0) activeMeshes.push(m);
          m.userData.forceGain = Math.max(m.userData.forceGain || 0, gain);
        });
      });
    });
  }

  function setHighlight(a) {
    resetHighlight();
    paint(a.muscles.main, 0xFF6B3D, 0.20, 1.0);
    paint(a.muscles.sub, 0x00E5FF, 0.08, 0.42);
  }

  /* ---------------- 器械道具：哑铃 / 单杠 ---------------- */
  function mkDumbbell() {
    var g = new THREE.Group();
    var mat = new THREE.MeshStandardMaterial({ color: 0x1A222A, metalness: 0.92, roughness: 0.28, emissive: 0x001015, emissiveIntensity: 0.06, envMapIntensity: 1.2 });
    var bar = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.20, 12), mat);
    bar.rotation.z = Math.PI / 2;
    g.add(bar);
    [-0.095, 0.095].forEach(function (x) {
      var w = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.056, 16), mat);
      w.rotation.z = Math.PI / 2;
      w.position.x = x;
      g.add(w);
    });
    g.position.y = -0.10;
    return g;
  }
  var dbL = mkDumbbell(), dbR = mkDumbbell();
  rig.armL.wr.add(dbL);
  rig.armR.wr.add(dbR);

  var barMat = new THREE.MeshStandardMaterial({ color: 0x1A222A, metalness: 0.94, roughness: 0.28, emissive: 0x001015, emissiveIntensity: 0.05 });

  // 深蹲杠铃（随躯干运动）
  var squatBar = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 1.55, 14),
    new THREE.MeshStandardMaterial({ color: 0x1A222A, metalness: 0.94, roughness: 0.24, emissive: 0x001015, emissiveIntensity: 0.04 }));
  squatBar.rotation.z = Math.PI / 2;
  squatBar.position.set(0, 0.40, -0.15);
  squatBar.visible = false;
  rig.spine.add(squatBar);


  var pullBar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.30, 14), barMat);
  pullBar.rotation.z = Math.PI / 2;
  pullBar.position.set(0, 1.76, 0.02);
  pullBar.visible = false;
  S.scene.add(pullBar);

  /* ---------------- 训练凳道具（分腿蹲后脚支撑） ---------------- */
  var bench = new THREE.Mesh(
    new THREE.BoxGeometry(0.50, 0.38, 0.46),
    new THREE.MeshStandardMaterial({ color: 0x111B28, metalness: 0.6, roughness: 0.55, emissive: 0x001018, emissiveIntensity: 0.6 })
  );
  bench.position.set(0, 0.19, -0.44);
  bench.visible = false;
  S.scene.add(bench);

  var benchEdge = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(0.50, 0.38, 0.46)),
    new THREE.LineBasicMaterial({ color: 0x00E5FF, transparent: true, opacity: 0.45 })
  );
  benchEdge.position.copy(bench.position);
  benchEdge.visible = false;
  S.scene.add(benchEdge);

  /* ---------------- 播放控制 ---------------- */
  var ctrl = { playing: true, speed: 1.0, t: 0, anim: 'squat', dur: 2.9 };
  var highlightOn = true;
  var currentA = null;
  window.__CTRL = ctrl;

  function setAction(a) {
    currentA = a;
    ctrl.anim = POSES[a.anim] ? a.anim : 'squat';
    ctrl.dur = CYCLE[ctrl.anim] || 2.6;
    ctrl.t = 0;
    if (highlightOn) setHighlight(a);
    else resetHighlight();
    var useBench = (ctrl.anim === 'lunge');
    var useDB = /哑铃/.test(a.equip);
    /* 后脚支撑凳：写实模型下也要显示（保加利亚分腿蹲没有凳子就看不出动作） */
    bench.visible = useBench;
    benchEdge.visible = useBench;
    dbL.visible = useDB && stageChar !== 'anatomy'; dbR.visible = useDB && stageChar !== 'anatomy';
    pullBar.visible = (ctrl.anim === 'pull' || ctrl.anim === 'hangraise') && stageChar !== 'anatomy';
    squatBar.visible = (ctrl.anim === 'squat') && stageChar !== 'anatomy';
    setAnatomyHighlight(a);
    var tip = '拖拽旋转 · 滚轮缩放 · 空格播放暂停';
    if (a.note) tip = a.note + ' · ' + tip;
    $('#st-tip').textContent = tip;

    /* 同步真人示范视频信息（Pexels） */
    updateVideo(a);
  }
  window.__setAction = setAction;

  /* ---------------- 真人示范视频：同步/切换 ---------------- */
  function updateVideo(a) {
    if (window.__VIDEO_SYNC) window.__VIDEO_SYNC(a);
  }

  function setView(mode) {
    var pane = document.getElementById('video-pane');
    var btn = document.getElementById('btn-video');
    if (!pane || !btn) return;
    if (mode === 'video') {
      pane.hidden = false;
      canvas.style.display = 'none';
      document.getElementById('stage').classList.add('vmode');
      btn.textContent = '3D 示范';
      btn.classList.add('on');
    } else {
      pane.hidden = true;
      canvas.style.display = '';
      document.getElementById('stage').classList.remove('vmode');
      btn.textContent = '真人示范';
      btn.classList.remove('on');
      S.resize();
    }
  }

  /* ---------------- 主界面显示角色（写实解剖 ↔ 拼块演示） ---------------- */
  var stageChar = 'blocky';
  var hlCounts = { main: 0, sub: 0 };

  /* 写实模型的肌群高亮区域（物体空间 [x中心,y,z,半径]，x 按左右对称处理）
     坐标按 bind 姿势实测关节标定：肩1.44 肘1.19 腕0.97 髋1.00 膝0.52 踝0.12 */
  var HL_REGIONS = {
    '股四头肌': [[0.10, 0.72, 0.06, 0.14]],
    '臀大肌': [[0.09, 0.86, -0.08, 0.12]],
    '臀中肌': [[0.12, 0.90, 0.02, 0.10]],
    '腘绳肌': [[0.09, 0.70, -0.07, 0.11]],
    '竖脊肌': [[0.04, 1.15, -0.06, 0.11]],
    '核心': [[0.05, 1.12, 0.07, 0.075]],
    '腹直肌': [[0.04, 1.10, 0.07, 0.07]],
    '腹斜肌': [[0.10, 1.10, 0.03, 0.075]],
    '腹横肌': [[0.05, 1.05, 0.03, 0.08]],
    '内收肌': [[0.06, 0.72, 0.01, 0.09]],
    '髂腰肌': [[0.08, 0.86, 0.06, 0.08]],
    '胸大肌': [[0.09, 1.30, 0.07, 0.12]],
    '前锯肌': [[0.13, 1.22, 0.04, 0.08]],
    '上斜方肌': [[0.05, 1.45, -0.02, 0.08]],
    '斜方肌': [[0.05, 1.40, -0.04, 0.10]],
    '下斜方肌': [[0.05, 1.32, -0.07, 0.08]],
    '菱形肌': [[0.05, 1.36, -0.06, 0.08]],
    '背阔肌': [[0.12, 1.18, -0.07, 0.12]],
    '三角肌前束': [[0.14, 1.42, 0.06, 0.08]],
    '后三角肌': [[0.14, 1.42, -0.06, 0.08]],
    '三角肌': [[0.16, 1.42, 0.00, 0.09]],
    '肱二头肌': [[0.24, 1.33, 0.04, 0.08]],
    '肱三头肌': [[0.24, 1.31, -0.05, 0.08]],
    '肱肌': [[0.27, 1.23, 0.01, 0.06]],
    '肱桡肌': [[0.29, 1.13, 0.02, 0.06]],
    '前臂': [[0.30, 1.08, 0.02, 0.07]],
    '肘肌': [[0.29, 1.17, -0.01, 0.06]]
  };

  function setAnatomyHighlight(a) {
    var hl = S.muscle && S.muscle.hl;
    if (!hl) return;
    function fill(list, target) {
      var arr = target.value;
      for (var i = 0; i < 8; i++) arr[i].set(0, 0, 0, 0);
      var n = 0;
      (list || []).forEach(function (nm) {
        (HL_REGIONS[nm] || []).forEach(function (b) {
          if (n < 8) { arr[n].set(b[0], b[1], b[2], b[3]); n++; }
        });
      });
      return n;
    }
    hlCounts.main = fill(a && a.muscles ? a.muscles.main : [], hl.uHlMain);
    hlCounts.sub = fill(a && a.muscles ? a.muscles.sub : [], hl.uHlSub);
  }

  function updateAnatomyHighlight(u, animKey) {
    var hl = S.muscle && S.muscle.hl;
    if (!hl) return;
    var force = animKey === 'carry' ? 0.55 : Math.pow(u, 0.85);
    hl.uHlMainStr.value = (highlightOn && hlCounts.main) ? 0.42 + 0.50 * force : 0;
    hl.uHlSubStr.value = (highlightOn && hlCounts.sub) ? 0.16 + 0.24 * force : 0;
  }

  function zeroAnatomyHighlight() {
    if (S.muscle && S.muscle.hl) {
      S.muscle.hl.uHlMainStr.value = 0;
      S.muscle.hl.uHlSubStr.value = 0;
    }
  }

  function setStageCharacter(mode) {
    if (mode === 'anatomy' && (!S.muscle || !S.muscle.ready)) return false;
    stageChar = mode;
    var anatomy = mode === 'anatomy';
    if (S.rig && S.rig.root) S.rig.root.visible = !anatomy;
    if (S.muscle && S.muscle.model) S.muscle.model.visible = anatomy;
    if (anatomy) {
      bench.visible = false; benchEdge.visible = false;
      dbL.visible = false; dbR.visible = false;
      pullBar.visible = false; squatBar.visible = false;
      if (S.muscle.resetPose) S.muscle.resetPose();
      Object.keys(S.muscle.actions).forEach(function (k) {
        try { S.muscle.actions[k].stop(); } catch (e) {}
      });
      S.muscle.mode = 'pose';
    } else {
      if (S.muscle.hideProps) S.muscle.hideProps();
      zeroAnatomyHighlight();
      if (currentA) setAction(currentA);
    }
    var bm = $('#btn-model');
    if (bm) bm.textContent = anatomy ? '写实模型' : '拼块模型';
    return true;
  }

  /* ---------------- 3D 视频工坊 ---------------- */
  var canvas = document.getElementById('cv');
  var REEL_SHOTS = [
    { pos: new THREE.Vector3(2.9, 1.65, -3.6), look: new THREE.Vector3(0, 1.00, 0), name: '01 / WIDE BACK', title: 'FULL BODY / CONTROL' },
    { pos: new THREE.Vector3(2.9, 1.15, 2.2), look: new THREE.Vector3(0, 0.90, 0), name: '02 / LOW SIDE', title: 'LOWER BODY / DRIVE' },
    { pos: new THREE.Vector3(1.9, 1.40, 2.8), look: new THREE.Vector3(0, 1.08, 0), name: '03 / UPPER FRONT', title: 'CHEST / POWER' },
    { pos: new THREE.Vector3(2.6, 1.50, -3.0), look: new THREE.Vector3(0, 1.05, 0), name: '04 / BACK 3Q', title: 'BACK / LATS' }
  ];
  var REEL_SEG = 2.2;
  var REEL_DUR = REEL_SEG * REEL_SHOTS.length;
  var reel = {
    on: false, t: 0, shot: -1, recording: false, rec: null, chunks: [],
    savedOrbit: null, savedSpeed: 1, start: 0, character: 'digital', userMode: false
  };
  window.__REEL = reel;

  function reelMsg(msg) {
    var el = document.getElementById('st-tip');
    if (el) el.textContent = msg;
  }

  function reelTimecode(t) {
    var sec = Math.max(0, t);
    var m = Math.floor(sec / 60);
    var s = sec - m * 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
  }

  function updateReelHUD(force) {
    var idx = Math.min(REEL_SHOTS.length - 1, Math.floor(reel.t / REEL_SEG));
    var s = REEL_SHOTS[idx];
    if (force || idx !== reel.shot) {
      reel.shot = idx;
      var shotEl = $('#reel-shot'), titleEl = $('#reel-title'), capEl = $('#reel-caption');
      if (shotEl) shotEl.textContent = s.name;
      if (titleEl) titleEl.textContent = s.title;
      if (capEl) capEl.textContent = s.title;
      Array.prototype.forEach.call(document.querySelectorAll('#reel-shots div'), function (el) {
        el.classList.toggle('on', parseInt(el.getAttribute('data-shot'), 10) === idx);
      });
    }
    var tc = $('#reel-tc');
    if (tc) tc.textContent = reelTimecode(reel.t);
  }

  function updateReelCamera(t) {
    var n = REEL_SHOTS.length;
    var idx = Math.min(n - 1, Math.floor(t / REEL_SEG));
    var lt = (t - idx * REEL_SEG) / REEL_SEG;
    lt = Math.max(0, Math.min(1, lt));
    var e = lt * lt * (3 - 2 * lt);
    var a = REEL_SHOTS[idx], b = REEL_SHOTS[(idx + 1) % n];
    var pos = new THREE.Vector3().lerpVectors(a.pos, b.pos, e);
    var look = new THREE.Vector3().lerpVectors(a.look, b.look, e);
    /* 轻微手持呼吸，避免画面死板 */
    pos.x += Math.sin(t * 17.3) * 0.0045;
    pos.y += Math.cos(t * 13.7) * 0.0035;
    S.camera.position.copy(pos);
    S.camera.lookAt(look);
  }

  function playMuscleClip(name) {
    if (!S.muscle || !S.muscle.ready) return;
    var key = String(name || 'run').toLowerCase();
    Object.keys(S.muscle.actions).forEach(function (k) {
      try { S.muscle.actions[k].stop(); } catch (e) {}
    });
    if (key === 'run' || key === 'walk') {
      var action = S.muscle.actions[key] || S.muscle.actions.run || S.muscle.actions.walk;
      if (!action) return;
      if (S.muscle.resetPose) S.muscle.resetPose();
      if (S.muscle.hideProps) S.muscle.hideProps();
      action.reset();
      action.setLoop(THREE.LoopRepeat);
      action.play();
      S.muscle.mode = 'clip';
      S.muscle.current = key;
      return;
    }
    if (S.muscle.applyPose && S.muscle.poseNames && S.muscle.poseNames.indexOf(key) >= 0) {
      S.muscle.mode = 'pose';
      S.muscle.pose = key;
      S.muscle.poseStart = performance.now();
      S.muscle.current = key;
      S.muscle.applyPose(key, 1);
    }
  }

  function setReelCharacter(mode) {
    if (mode === 'anatomy' && (!S.muscle || !S.muscle.ready)) {
      mode = 'digital';
      reelMsg('肌肉解剖模型仍在加载，先用数字人示范');
    }
    reel.character = mode;
    var anatomy = mode === 'anatomy' && S.muscle && S.muscle.ready;
    if (S.muscle && S.muscle.model) S.muscle.model.visible = !!anatomy;
    if (S.muscle && S.muscle.hideProps) S.muscle.hideProps();
    if (S.rig && S.rig.root) S.rig.root.visible = !anatomy;
    var clipSel = $('#reel-clip');
    var actSel = $('#reel-action');
    var modeBtn = $('#reel-mode');
    if (clipSel) clipSel.style.display = anatomy ? '' : 'none';
    if (actSel) actSel.style.display = anatomy ? 'none' : '';
    if (modeBtn) modeBtn.textContent = anatomy ? '切到数字人' : '切到肌肉解剖';
    if (anatomy) {
      playMuscleClip(clipSel ? clipSel.value : 'run');
    } else {
      setAction(LIB.byId(LIB.state.cur));
    }
    updateReelHUD(true);
  }

  function stopReelRecording(download) {
    var rec = reel.rec;
    reel.rec = null;
    reel.recording = false;
    var btn = $('#reel-record');
    if (btn) { btn.classList.remove('recording'); btn.textContent = '● 录制 8s'; }
    if (rec && rec.state !== 'inactive') {
      if (!download) rec.onstop = null;
      try { rec.stop(); } catch (e) {}
    }
  }

  function startReelRecording() {
    if (reel.recording) { stopReelRecording(true); return; }
    if (!canvas.captureStream || !window.MediaRecorder) {
      reelMsg('当前浏览器不支持视频录制，请用 Chrome / Edge 打开');
      return;
    }
    var stream;
    try { stream = canvas.captureStream(30); } catch (e) { reelMsg('无法捕获画布：' + e.message); return; }
    var mime = 'video/webm';
    if (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported('video/webm;codecs=vp9')) mime = 'video/webm;codecs=vp9';
    var rec;
    try {
      rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 9000000 });
    } catch (e) {
      reelMsg('视频录制初始化失败：' + e.message);
      return;
    }
    reel.chunks = [];
    reel.rec = rec;
    rec.ondataavailable = function (e) { if (e.data && e.data.size) reel.chunks.push(e.data); };
    rec.onstop = function () {
      var blob = new Blob(reel.chunks, { type: 'video/webm' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'fit-twin-3d-reel.webm';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 3000);
      reelMsg('3D 视频已导出：fit-twin-3d-reel.webm');
    };
    reel.recording = true;
    reel.t = 0;
    reel.start = performance.now();
    ctrl.t = 0;
    ctrl.playing = true;
    if (reel.character === 'anatomy') playMuscleClip($('#reel-clip') ? $('#reel-clip').value : 'run');
    rec.start();
    var btn = $('#reel-record');
    if (btn) { btn.classList.add('recording'); btn.textContent = '■ 停止并保存'; }
    reelMsg('正在录制 3D 健身短片 · 8.8s · 9:16');
  }

  function enterReel() {
    if (reel.on) return;
    reel.savedOrbit = {
      theta: S.orbit.theta, phi: S.orbit.phi, radius: S.orbit.radius,
      target: S.orbit.target.clone()
    };
    reel.savedSpeed = ctrl.speed;
    reel.on = true;
    reel.t = 0;
    reel.shot = -1;
    reel.userMode = false;
    reel.start = performance.now();
    document.body.classList.add('lib-reel');
    if (S.reelSet) S.reelSet.visible = true;
    if (S.ringA) S.ringA.visible = false;
    ctrl.playing = true;
    ctrl.speed = 0.55;
    ctrl.t = 0;
    setAction(LIB.byId(LIB.state.cur));
    var sel = $('#reel-action');
    if (sel) sel.value = LIB.state.cur;
    var clipSel = $('#reel-clip');
    if (clipSel) clipSel.value = 'run';
    if (S.loadMuscle) S.loadMuscle();
    if (!S.muscle || !S.muscle.ready) reelMsg('肌肉解剖模型加载中，先显示数字人');
    setReelCharacter(S.muscle && S.muscle.ready ? 'anatomy' : 'digital');
    updateReelHUD(true);
    setTimeout(function () {
      S.resize();
      updateReelCamera(0);
      updateReelHUD(true);
      reelMsg('视频工坊 · 拖拽不可用 · 选择动作后点击录制');
    }, 40);
  }

  function exitReel() {
    if (!reel.on) return;
    stopReelRecording(false);
    reel.on = false;
    document.body.classList.remove('lib-reel');
    if (S.reelSet) S.reelSet.visible = false;
    if (S.muscle && S.muscle.model) S.muscle.model.visible = false;
    if (S.muscle && S.muscle.hideProps) S.muscle.hideProps();
    if (S.rig && S.rig.root) S.rig.root.visible = true;
    if (S.ringA) S.ringA.visible = true;
    setStageCharacter(S.muscle && S.muscle.ready ? stageChar : 'blocky');
    ctrl.speed = reel.savedSpeed;
    ctrl.playing = true;
    if (reel.savedOrbit) {
      S.orbit.theta = reel.savedOrbit.theta;
      S.orbit.phi = reel.savedOrbit.phi;
      S.orbit.radius = reel.savedOrbit.radius;
      S.orbit.target.copy(reel.savedOrbit.target);
    }
    setTimeout(function () {
      S.resize();
      S.applyCam();
    }, 40);
    reelMsg('已退出视频工坊 · 返回动作示范');
  }

  function bindReelUI() {
    var btn = $('#btn-reel');
    if (btn) btn.addEventListener('click', enterReel);
    var exit = $('#reel-exit');
    if (exit) exit.addEventListener('click', exitReel);
    var rec = $('#reel-record');
    if (rec) rec.addEventListener('click', startReelRecording);
    var modeBtn = $('#reel-mode');
    if (modeBtn) {
      modeBtn.addEventListener('click', function () {
        reel.userMode = true;
        setReelCharacter(reel.character === 'anatomy' ? 'digital' : 'anatomy');
      });
    }
    var clipSel = $('#reel-clip');
    if (clipSel) {
      clipSel.addEventListener('change', function () {
        if (reel.character === 'anatomy') {
          playMuscleClip(clipSel.value);
          reel.start = performance.now();
          reel.t = 0;
        }
      });
    }
    var sel = $('#reel-action');
    if (sel) {
      sel.addEventListener('change', function () {
        if (LIB.byId(sel.value)) {
          LIB.select(sel.value);
          reel.t = 0;
          reel.start = performance.now();
          ctrl.t = 0;
          ctrl.playing = true;
          updateReelHUD(true);
        }
      });
    }
    Array.prototype.forEach.call(document.querySelectorAll('#reel-shots div'), function (el) {
      el.addEventListener('click', function () {
        var idx = parseInt(el.getAttribute('data-shot'), 10) || 0;
        reel.t = idx * REEL_SEG;
        reel.start = performance.now() - reel.t * 1000;
        updateReelCamera(reel.t);
        updateReelHUD(true);
      });
    });
  }

  window.__ON_MUSCLE_READY = function () {
    if (reel.on) {
      if (!reel.userMode && S.muscle && S.muscle.ready) setReelCharacter('anatomy');
      return;
    }
    if (setStageCharacter('anatomy')) {
      reelMsg('写实肌肉解剖模型已就绪，动作示范已切换');
    }
  };

  /* ---------------- 主循环 ---------------- */
  var last = performance.now(), acc = 0, frames = 0, fpsT = 0;

  function tick(now) {
    requestAnimationFrame(tick);
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    /* 松手阻尼：按残余角速度减速旋转，避免拖拽骤停 */
    var dg = S.drag;
    if (dg && !dg.on && (Math.abs(dg.vx) > 1e-5 || Math.abs(dg.vy) > 1e-5)) {
      S.orbit.theta += dg.vx;
      S.orbit.phi = Math.max(0.45, Math.min(1.62, S.orbit.phi + dg.vy));
      dg.vx *= 0.90; dg.vy *= 0.90;
      if (Math.abs(dg.vx) < 1e-5) dg.vx = 0;
      if (Math.abs(dg.vy) < 1e-5) dg.vy = 0;
      S.applyCam();
    }

    var FREEZE = /[?&]freeze=1/.test(location.search);
    if (FREEZE) { ctrl.playing = false; ctrl.t = 0.5; }
    if (ctrl.playing) ctrl.t = (ctrl.t + dt * ctrl.speed) % 1;

    // 余弦缓动三角波：0 → 1 → 0（对称匀速，作为相位基础）
    var raw = (1 - Math.cos(2 * Math.PI * ctrl.t)) / 2;

    /* 非对称发力节奏：真人动作「离心慢、向心快爆发」。
       把对称三角波（0→1→0）重塑成变速曲线，但保持两端连续（t=0 与 t=1 都回到起始位 0）。
       - 前半程 t∈[0,.5]（离心，如深蹲下蹲/硬拉下放）用缓曲线 → 从起始位慢速下到顶点
       - 后半程 t∈[.5,1]（向心，如起立/拉起）用陡曲线 → 从顶点快速爆发回起始位
       blend 控制快慢比例：0.5 对称；>0.5 离心更慢（顶点停留更短）；<0.5 向心更慢。 */
    function warpRhythm(t, blend) {
      var b = (blend == null ? 0.62 : blend);
      if (t < 0.5) {
        /* 离心段：x∈[0,1]，用 1/b 次幂缓入，慢速爬向顶点 1 */
        var x = t / 0.5;
        return Math.pow(x, 1 / b);
      } else {
        /* 向心段：x2∈[0,1]，从顶点 1 快速（b 次幂急出）落回起始位 0 */
        var x2 = (t - 0.5) / 0.5;
        return 1 - Math.pow(x2, b);
      }
    }

    /* 不同动作类型的节奏比例：蹲/拉类离心更慢（深蹲下蹲要控制），
       推/举类向心稍慢（顶部锁定），静态类（农夫行走/抗旋）保持匀速 */
    var RHYTHM = {
      squat: 0.68, hinge: 0.70, lunge: 0.66, press: 0.60, ext: 0.55,
      pull: 0.58, row: 0.64, curl: 0.58, carry: 0.50, hangraise: 0.60, antirotate: 0.55
    };
    var blend = RHYTHM[ctrl.anim] || 0.60;
    var u = (ctrl.anim === 'carry') ? raw : warpRhythm(ctrl.t, blend);
    var useAnatomy = stageChar === 'anatomy' && S.muscle && S.muscle.ready &&
      S.muscle.model && S.muscle.model.visible && !(reel.on && reel.character === 'anatomy');
    if (useAnatomy) {
      /* 写实解剖模型：同一套 IK 姿势系统直接驱动 GLB 骨骼（按动作 ID 对应 POSE_DEFS） */
      S.muscle.applyPose(currentA ? currentA.id : 'squat', u);
      updateAnatomyHighlight(u, currentA ? currentA.id : '');
    } else {
      var fn = POSES[ctrl.anim] || POSES.squat;
      apply(fn(u, ctrl.t));
    }

    /* 发力阶段：高亮肌群轻微膨胀 + 发光增强 */
    if (highlightOn && activeMeshes.length) {
      var force = ctrl.anim === 'carry' ? 0.55 : Math.pow(u, 0.85);
      for (var mi = 0; mi < activeMeshes.length; mi++) {
        var mm = activeMeshes[mi];
        var gain = mm.userData.forceGain || 0;
        if (mm.userData.baseScale) {
          mm.scale.copy(mm.userData.baseScale).multiplyScalar(1 + 0.05 * force * gain);
        }
        if (mm.material.emissive) {
          mm.material.emissiveIntensity = (mm.userData.hlBase || 0) + 0.20 * force * gain;
        }
      }
    }

    /* 底盘光环随动作节奏呼吸 */
    if (S.ringA) S.ringA.material.opacity = 0.28 + 0.20 * (1 - u);

    /* 视频工坊：写实肌肉解剖角色 */
    if (reel.on && S.muscle && S.muscle.model && S.muscle.model.visible) {
      if (S.muscle.mode === 'pose' && S.muscle.applyPose) {
        var poseT = (performance.now() - S.muscle.poseStart) / 1000;
        var posePhase = (Math.sin(poseT * 1.6 - Math.PI / 2) + 1) / 2;
        S.muscle.applyPose(S.muscle.pose, posePhase);
      } else if (S.muscle.mixer) {
        S.muscle.mixer.update(dt * 0.78);
      }
    }

    /* 视频工坊：9:16 导演镜头 */
    if (reel.on) {
      reel.t = (performance.now() - reel.start) / 1000;
      if (reel.t >= REEL_DUR) {
        if (reel.recording) stopReelRecording(true);
        reel.start = performance.now();
        reel.t = 0;
      }
      updateReelCamera(reel.t);
      updateReelHUD(false);
    }

    S.render();

    frames++; fpsT += dt;
    if (fpsT >= 0.5) {
      $('#st-fps').textContent = Math.round(frames / fpsT) + ' FPS';
      frames = 0; fpsT = 0;
    }
  }

  /* ---------------- 交互 ---------------- */
  function bindUI() {
    /* 真人示范视频 ↔ 3D 切换 */
    var vb = $('#btn-video');
    if (vb) {
      vb.addEventListener('click', function () {
        var pane = document.getElementById('video-pane');
        var toVideo = pane.hidden;
        setView(toVideo ? 'video' : '3d');
        if (toVideo && currentA) {
          var v = LIB.VIDEOS[currentA.id];
          var pv = document.getElementById('vp-hint');
          if (pv) pv.innerHTML = '视频版权：<a href="https://www.pexels.com/license/" target="_blank" rel="noopener">Pexels（素材遵循 Pexels License）</a> · 作者：' + (v ? v.author : '—');
        }
      });
    }

    /* 空格 = 播放/暂停（直接操作 ctrl） */
    document.addEventListener('keydown', function (e) {
      if (e.code === 'Space') {
        e.preventDefault();
        ctrl.playing = !ctrl.playing;
      }
    });
  }

  /* ---------------- 启动 ---------------- */
  function boot() {
    S.resize();
    LIB.bindSearch();
    LIB.render();
    bindUI();
    bindReelUI();
    if (S.loadMuscle) S.loadMuscle();
    setAction(LIB.byId(LIB.state.cur));
    if (/(?:^|[?&])probe=1(?:&|$)/.test(location.search)) {
      var poseName = (location.search.match(/pose=([a-z]+)/) || [])[1];
      document.title = 'LIB-OK|muscleLoading=' + (S.muscle && S.muscle.loading ? 1 : 0) +
        '|muscleReady=' + (S.muscle && S.muscle.ready ? 1 : 0) +
        '|stageChar=' + stageChar;
      /* 无头环境下 GLB 加载慢，轮询刷新 title 便于 dump-dom 抓到最终状态 */
      var progTimer = setInterval(function () {
        if (S.muscle && S.muscle.ready) { clearInterval(progTimer); return; }
        document.title = 'LIB-WAIT|loading=' + (S.muscle && S.muscle.loading ? 1 : 0) +
          '|error=' + (S.muscle && S.muscle.error ? 1 : 0) +
          '|progress=' + (S.muscle && S.muscle.progress != null ? S.muscle.progress : -1);
      }, 400);
      if (poseName) {
        var poseTimer = setInterval(function () {
          if (!(S.muscle && S.muscle.ready && S.muscle.bones)) return;
          clearInterval(poseTimer);
          var B = S.muscle.bones;
          function wp(n) {
            var b = B[n];
            if (!b) return 'NA';
            var v = b.getWorldPosition(new THREE.Vector3());
            return v.x.toFixed(2) + ',' + v.y.toFixed(2) + ',' + v.z.toFixed(2);
          }
          var lm = S.muscle.landmarks;
          if (poseName === 'rest') {
            S.muscle.resetPose();
            document.title = 'POSE-rest' +
              '|Sh=' + wp('LeftArm') + '|LEl=' + wp('LeftForeArm') + '|LH=' + wp('LeftHand') +
              '|LK=' + wp('LeftLeg') + '|LF=' + wp('LeftFoot') +
              '|Hips=' + wp('Hips') + '|Spine02=' + wp('Spine02') + '|neck=' + wp('neck') + '|Head=' + wp('Head');
            return;
          }
          var ok = S.muscle.applyPose(poseName, 1);
          function chain(n) {
            var b = B[n];
            if (!b) return 'NA';
            var out = [];
            var p = b.parent;
            while (p && p !== S.muscle.model) {
              out.unshift(p.name || '?');
              p = p.parent;
            }
            return out.join('>');
          }
          document.title = 'POSE-' + poseName + (ok ? '' : '-NODEF') +
            '|chainArm=' + chain('LeftArm') +
            '|chainHead=' + chain('Head') +
            '|Head=' + wp('Head') + '|Hips=' + wp('Hips') +
            '|Sh=' + wp('LeftArm') + '|LH=' + wp('LeftHand') + '|RH=' + wp('RightHand') +
            '|LK=' + wp('LeftLeg') + '|LF=' + wp('LeftFoot');
          /* 截图导出：渲染一帧后把 canvas 塞进 DOM，dump-dom 提取 base64 */
          if (/[?&]shot=1/.test(location.search)) {
            try {
              setStageCharacter('anatomy');
              S.muscle.applyPose(poseName, 1);
              updateAnatomyHighlight(1, poseName);
              S.resize();
              var zm = parseFloat((location.search.match(/[?&]zoom=([\d.]+)/) || [])[1]);
              var ty = parseFloat((location.search.match(/[?&]ty=([\d.]+)/) || [])[1]);
              var th = parseFloat((location.search.match(/[?&]th=([-\d.]+)/) || [])[1]);
              var tx = parseFloat((location.search.match(/[?&]tx=([-\d.]+)/) || [])[1]);
              var ot = S.orbit.target;
              if (isFinite(zm)) S.orbit.radius = zm;
              if (isFinite(ty)) ot.y = ty;
              if (isFinite(th)) S.orbit.theta = th;
              if (isFinite(tx)) ot.x = tx;
              S.camera.position.set(
                ot.x + S.orbit.radius * Math.sin(S.orbit.phi) * Math.sin(S.orbit.theta),
                ot.y + S.orbit.radius * Math.cos(S.orbit.phi),
                ot.z + S.orbit.radius * Math.sin(S.orbit.phi) * Math.cos(S.orbit.theta));
              S.camera.lookAt(ot.x, ot.y, ot.z);
              S.render();
              var shotUrl = canvas.toDataURL('image/jpeg', 0.72);
              var img = document.createElement('img');
              img.id = 'probeShot';
              img.src = shotUrl;
              document.body.appendChild(img);
              document.title += '|SHOT-OK len=' + shotUrl.length +
                '|hlM=' + hlCounts.main + ',' + hlCounts.sub +
                ',' + JSON.stringify(S.muscle.hl.uHlMain.value[0]) +
                ',str=' + S.muscle.hl.uHlMainStr.value.toFixed(2);
            } catch (e) {
              document.title += '|SHOT-ERR ' + (e && e.message);
            }
          }
        }, 300);
      }
      return;
    }
    window.addEventListener('resize', S.resize);
    requestAnimationFrame(function (t) {
      last = t;
      tick(t);
    });
  }

  if (document.readyState === 'loading') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  } else {
    boot();
  }
})();
