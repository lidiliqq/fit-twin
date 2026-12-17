/* FIT-TWIN · 肌肉图谱配置（唯一数据源）
   ── 增删改说明 ─────────────────────────────────────────────
   · muscles[] 每一项 = 一块可点击的肌肉：
       id       唯一英文 id（不要重复）
       name     中文名（悬停提示与面板标题）
       en       英文/拉丁名（面板副标题）
       region   物体空间区域球 [x, y, z, 半径]；x 自动左右镜像，
                模型身高约 1.7m（髋1.00 肩1.44 头顶1.69），z 正方向为身体正面
       status   当前状态：level(充沛/良好/轻度疲劳/需要恢复) + fatigue(0-100 疲劳度) + note(说明)
       plan     训练计划 exercises[]：
                name 动作名 · sets 组数次数 · weight 建议负荷 · rest 组间休息
                tips 技术要点 · libId 关联动作手册 id（squat/hinge/lunge/bench/ohp/
                pushdown/pullup/row/curl/carry/hangraise/antirotate，可为空）
   ─────────────────────────────────────────────────────────── */
window.FT_MUSCLE_CONFIG = {
  version: '2026-11-25',
  camera: { target: [0, 0.92, 0], radius: 3.1, minR: 1.7, maxR: 5.5 },
  muscles: [
    /* ---------- 下肢 ---------- */
    { id: 'quads', name: '股四头肌', en: 'Quadriceps Femoris',
      region: [[0.10, 0.72, 0.06, 0.14]],
      status: { level: '良好', fatigue: 35, note: '上周下肢容量达标，恢复良好，可按计划渐进加重。' },
      plan: { exercises: [
        { name: '杠铃深蹲', sets: '4 组 × 8 次', weight: '60–70 kg', rest: '组间休息 90–120 秒', tips: '下蹲至大腿平行地面，膝盖与脚尖同向', libId: 'squat' },
        { name: '保加利亚分腿蹲', sets: '3 组 × 8 次/侧', weight: '2×12 kg 哑铃', rest: '组间休息 60–90 秒', tips: '重心压在前腿脚跟，躯干微微前倾', libId: 'lunge' }
      ] } },

    { id: 'glutes', name: '臀大肌', en: 'Gluteus Maximus',
      region: [[0.09, 0.86, -0.08, 0.12]],
      status: { level: '良好', fatigue: 30, note: '硬拉与深蹲双刺激，力量稳步上升，注意硬拉日避免同时排深蹲。' },
      plan: { exercises: [
        { name: '罗马尼亚硬拉', sets: '4 组 × 8 次', weight: '50–60 kg', rest: '组间休息 90 秒', tips: '臀部后移、杠铃贴腿下滑，感受腘绳与臀部拉长', libId: 'hinge' },
        { name: '杠铃深蹲', sets: '4 组 × 8 次', weight: '60–70 kg', rest: '组间休息 90–120 秒', tips: '蹲起时刻意夹臀锁定', libId: 'squat' }
      ] } },

    { id: 'gluteMed', name: '臀中肌', en: 'Gluteus Medius',
      region: [[0.12, 0.90, 0.02, 0.10]],
      status: { level: '充沛', fatigue: 20, note: '农夫行走与分腿蹲带到的量偏少，本周加一组单侧稳定练习。' },
      plan: { exercises: [
        { name: '保加利亚分腿蹲', sets: '3 组 × 8 次/侧', weight: '2×12 kg 哑铃', rest: '组间休息 60 秒', tips: '骨盆保持水平，不塌腰不侧倾', libId: 'lunge' },
        { name: '农夫行走', sets: '3 组 × 40 米', weight: '2×24 kg', rest: '组间休息 60 秒', tips: '步幅小、躯干正直，感受髋外侧稳定', libId: 'carry' }
      ] } },

    { id: 'hams', name: '腘绳肌', en: 'Hamstrings',
      region: [[0.09, 0.70, -0.07, 0.11]],
      status: { level: '轻度疲劳', fatigue: 55, note: '上周末硬拉后还有轻微延迟性酸痛，本周硬拉日之前安排充分热身。' },
      plan: { exercises: [
        { name: '罗马尼亚硬拉', sets: '4 组 × 8 次', weight: '50–60 kg', rest: '组间休息 90 秒', tips: '膝盖微屈固定，靠髋屈伸完成动作', libId: 'hinge' },
        { name: '杠铃深蹲', sets: '4 组 × 8 次', weight: '60–70 kg', rest: '组间休息 90–120 秒', tips: '下蹲时髋膝同步折叠', libId: 'squat' }
      ] } },

    { id: 'calf', name: '小腿三头肌（腓肠肌）', en: 'Gastrocnemius', region: [[0.118, 0.345, -0.045, 0.140]], status: { level: '良好', fatigue: 25, note: '下肢训练日只被顺带刺激，还没有单独安排踝跖屈训练，建议每周补两次提踵。' }, plan: { exercises: [{name:'杠铃站姿提踵',sets:'3 组×15次', weight:'40–50 kg', rest:'组间休息 45–60 秒', tips:'膝盖保持伸直，前脚掌踩在踏板边缘，顶端停顿 1 秒', libId:'1372'}, {name:'自重站姿提踵',sets:'3 组×20次', weight:'自重', rest:'组间休息 45 秒', tips:'下放到底感受小腿被拉长，不要靠弹震借力', libId:'1373'}]} },
    { id: 'soleus', name: '比目鱼肌', en: 'Soleus', region: [[0.108, 0.210, -0.040, 0.120]], status: { level: '偏弱', fatigue: 20, note: '只有在屈膝状态下才更多参与，深蹲代替不了，建议加坐姿提踵做针对性刺激。' }, plan: { exercises: [{name:'杠铃坐姿提踵',sets:'3 组×15次', weight:'30–40 kg', rest:'组间休息 45–60 秒', tips:'坐姿屈膝，重量压在膝上方，全程控制下放速度', libId:'0088'}, {name:'杠铃站姿提踵',sets:'3 组×15次', weight:'40–50 kg', rest:'组间休息 45–60 秒', tips:'与站姿提踵轮换，兼顾快慢肌纤维', libId:'1372'}]} },
    { id: 'adductor', name: '内收肌群', en: 'Adductors',
      region: [[0.06, 0.72, 0.01, 0.09]],
      status: { level: '良好', fatigue: 25, note: '随深蹲间接训练，暂无单独安排必要。' },
      plan: { exercises: [
        { name: '杠铃深蹲', sets: '4 组 × 8 次', weight: '60–70 kg', rest: '组间休息 90–120 秒', tips: '全脚掌压实地面，膝盖不内扣', libId: 'squat' },
        { name: '保加利亚分腿蹲', sets: '3 组 × 8 次/侧', weight: '2×12 kg 哑铃', rest: '组间休息 60 秒', tips: '支撑面稍加宽', libId: 'lunge' }
      ] } },

    { id: 'iliopsoas', name: '髂腰肌', en: 'Iliopsoas',
      region: [[0.08, 0.86, 0.06, 0.08]],
      status: { level: '良好', fatigue: 30, note: '久坐导致静息紧张，训练日之前做 2 分钟动态屈髋热身。' },
      plan: { exercises: [
        { name: '悬垂举腿', sets: '3 组 × 10–12 次', weight: '自重', rest: '组间休息 60–90 秒', tips: '骨盆后倾带动双腿上抬，不靠惯性甩腿', libId: 'hangraise' },
        { name: '保加利亚分腿蹲', sets: '3 组 × 8 次/侧', weight: '2×12 kg 哑铃', rest: '组间休息 60 秒', tips: '后侧腿髋关节充分伸展', libId: 'lunge' }
      ] } },

    /* ---------- 躯干 ---------- */
    { id: 'erector', name: '竖脊肌', en: 'Erector Spinae',
      region: [[0.04, 1.15, -0.06, 0.11]],
      status: { level: '良好', fatigue: 40, note: '硬拉日负荷主要承担者，注意硬拉后 48 小时内不安排大重量划船。' },
      plan: { exercises: [
        { name: '罗马尼亚硬拉', sets: '4 组 × 8 次', weight: '50–60 kg', rest: '组间休息 90 秒', tips: '全程腰背平直，杠铃贴近身体', libId: 'hinge' },
        { name: '农夫行走', sets: '3 组 × 40 米', weight: '2×24 kg', rest: '组间休息 60 秒', tips: '肩沉、脊柱中立位行走', libId: 'carry' }
      ] } },

    { id: 'coreDeep', name: '核心（深层）', en: 'Core / Transversus',
      region: [[0.05, 1.12, 0.07, 0.075]],
      status: { level: '良好', fatigue: 30, note: '抗旋训练坚持得不错，腹压稳定性明显进步。' },
      plan: { exercises: [
        { name: '帕洛夫抗旋推', sets: '3 组 × 12 次/侧', weight: '绳索 10–15 kg', rest: '组间休息 45–60 秒', tips: '肋骨下压，躯干不被绳索带走', libId: 'antirotate' },
        { name: '农夫行走', sets: '3 组 × 40 米', weight: '2×24 kg', rest: '组间休息 60 秒', tips: '全程收腹，呼吸不乱', libId: 'carry' }
      ] } },

    { id: 'abs', name: '腹直肌', en: 'Rectus Abdominis',
      region: [[0.04, 1.10, 0.07, 0.07]],
      status: { level: '良好', fatigue: 35, note: '每周两次核心课容量足够，体脂下降后线条会逐渐明显。' },
      plan: { exercises: [
        { name: '悬垂举腿', sets: '3 组 × 10–12 次', weight: '自重', rest: '组间休息 60–90 秒', tips: '顶峰停顿 1 秒，控制下放', libId: 'hangraise' }
      ] } },

    { id: 'obliques', name: '腹斜肌', en: 'Obliques',
      region: [[0.10, 1.10, 0.03, 0.075]],
      status: { level: '充沛', fatigue: 20, note: '抗旋推已覆盖主要需求，暂不需要额外孤立动作。' },
      plan: { exercises: [
        { name: '帕洛夫抗旋推', sets: '3 组 × 12 次/侧', weight: '绳索 10–15 kg', rest: '组间休息 45–60 秒', tips: '推出时呼气，回位时控制旋转', libId: 'antirotate' }
      ] } },

    { id: 'transverse', name: '腹横肌', en: 'Transversus Abdominis',
      region: [[0.05, 1.05, 0.03, 0.08]],
      status: { level: '良好', fatigue: 25, note: '大重量深蹲与硬拉前记得做瓦式呼吸激活腹压。' },
      plan: { exercises: [
        { name: '帕洛夫抗旋推', sets: '3 组 × 12 次/侧', weight: '绳索 10–15 kg', rest: '组间休息 45 秒', tips: '肚脐向脊柱方向收，保持浅快呼吸', libId: 'antirotate' },
        { name: '杠铃深蹲', sets: '4 组 × 8 次', weight: '60–70 kg', rest: '组间休息 90–120 秒', tips: '大重量前充分憋气支撑', libId: 'squat' }
      ] } },

    { id: 'pecs', name: '胸大肌', en: 'Pectoralis Major',
      region: [[0.09, 1.30, 0.07, 0.12]],
      status: { level: '良好', fatigue: 45, note: '推类容量略高于拉类，本周注意补足划船量避免圆肩。' },
      plan: { exercises: [
        { name: '杠铃卧推', sets: '4 组 × 8 次', weight: '50–60 kg', rest: '组间休息 90–120 秒', tips: '肩胛后收下沉，杠铃落于乳头连线', libId: 'bench' },
        { name: '站姿杠铃肩推', sets: '4 组 × 8 次', weight: '30–35 kg', rest: '组间休息 90 秒', tips: '核心收紧，不过度挺腰', libId: 'ohp' }
      ] } },

    { id: 'serratus', name: '前锯肌', en: 'Serratus Anterior',
      region: [[0.13, 1.22, 0.04, 0.08]],
      status: { level: '充沛', fatigue: 20, note: '过头推举的肩胛上回旋训练已足够。' },
      plan: { exercises: [
        { name: '站姿杠铃肩推', sets: '4 组 × 8 次', weight: '30–35 kg', rest: '组间休息 90 秒', tips: '锁定位主动耸肩上提肩胛', libId: 'ohp' },
        { name: '引体向上', sets: '4 组 × 6–8 次', weight: '自重', rest: '组间休息 90–120 秒', tips: '起始位沉肩再启动', libId: 'pullup' }
      ] } },

    { id: 'trapUp', name: '上斜方肌', en: 'Upper Trapezius',
      region: [[0.05, 1.45, -0.02, 0.08]],
      status: { level: '轻度疲劳', fatigue: 50, note: '长期伏案导致静息紧张，训练后做 2 分钟颈部拉伸放松。' },
      plan: { exercises: [
        { name: '站姿杠铃肩推', sets: '4 组 × 8 次', weight: '30–35 kg', rest: '组间休息 90 秒', tips: '推起时肩胛充分上回旋', libId: 'ohp' },
        { name: '农夫行走', sets: '3 组 × 40 米', weight: '2×24 kg', rest: '组间休息 60 秒', tips: '负重下沉肩，避免耸肩代偿', libId: 'carry' }
      ] } },

    { id: 'trapLow', name: '下斜方肌', en: 'Lower Trapezius',
      region: [[0.05, 1.32, -0.07, 0.08]],
      status: { level: '良好', fatigue: 30, note: '引体与划船的肩胛下抑训练覆盖到位。' },
      plan: { exercises: [
        { name: '引体向上', sets: '4 组 × 6–8 次', weight: '自重', rest: '组间休息 90–120 秒', tips: '先沉肩再屈肘，用背部发力', libId: 'pullup' },
        { name: '杠铃俯身划船', sets: '4 组 × 8 次', weight: '40 kg', rest: '组间休息 90 秒', tips: '拉向腹部，肩胛后收夹紧', libId: 'row' }
      ] } },

    { id: 'rhomboids', name: '菱形肌', en: 'Rhomboids',
      region: [[0.05, 1.36, -0.06, 0.08]],
      status: { level: '良好', fatigue: 30, note: '划船类动作进步明显，肩胛内收力量提升。' },
      plan: { exercises: [
        { name: '杠铃俯身划船', sets: '4 组 × 8 次', weight: '40 kg', rest: '组间休息 90 秒', tips: '顶峰夹肩胛停顿 1 秒', libId: 'row' },
        { name: '引体向上', sets: '4 组 × 6–8 次', weight: '自重', rest: '组间休息 90–120 秒', tips: '胸部靠近横杆', libId: 'pullup' }
      ] } },

    { id: 'lats', name: '背阔肌', en: 'Latissimus Dorsi',
      region: [[0.12, 1.18, -0.07, 0.12]],
      status: { level: '良好', fatigue: 40, note: '引体个数持续增长，本周可尝试负重 5 kg。' },
      plan: { exercises: [
        { name: '引体向上', sets: '4 组 × 6–8 次', weight: '自重', rest: '组间休息 90–120 秒', tips: '宽握稍宽于肩，想象肘部下压', libId: 'pullup' },
        { name: '杠铃俯身划船', sets: '4 组 × 8 次', weight: '40 kg', rest: '组间休息 90 秒', tips: '躯干与地面约 45°，杠铃拉向下腹', libId: 'row' }
      ] } },

    /* ---------- 肩与臂 ---------- */
    { id: 'deltFront', name: '三角肌前束', en: 'Anterior Deltoid',
      region: [[0.14, 1.42, 0.06, 0.08]],
      status: { level: '良好', fatigue: 40, note: '推举类训练覆盖充分，注意推日与卧推日间隔 48 小时。' },
      plan: { exercises: [
        { name: '站姿杠铃肩推', sets: '4 组 × 8 次', weight: '30–35 kg', rest: '组间休息 90 秒', tips: '杠铃贴脸路径推起，锁定在头顶正上方', libId: 'ohp' },
        { name: '杠铃卧推', sets: '4 组 × 8 次', weight: '50–60 kg', rest: '组间休息 90–120 秒', tips: '前束协同参与，不必单独加练', libId: 'bench' }
      ] } },

    { id: 'deltMid', name: '三角肌中束', en: 'Lateral Deltoid',
      region: [[0.16, 1.42, 0.00, 0.09]],
      status: { level: '充沛', fatigue: 20, note: '以推举与负重行走间接刺激为主，肩宽进步稳定。' },
      plan: { exercises: [
        { name: '站姿杠铃肩推', sets: '4 组 × 8 次', weight: '30–35 kg', rest: '组间休息 90 秒', tips: '肘部微外展，中束受力更明显', libId: 'ohp' },
        { name: '农夫行走', sets: '3 组 × 40 米', weight: '2×24 kg', rest: '组间休息 60 秒', tips: '肩袖稳定参与', libId: 'carry' }
      ] } },

    { id: 'deltRear', name: '三角肌后束', en: 'Posterior Deltoid',
      region: [[0.14, 1.42, -0.06, 0.08]],
      status: { level: '良好', fatigue: 30, note: '划船日已覆盖，卧推日之后拉伸放松即可。' },
      plan: { exercises: [
        { name: '杠铃俯身划船', sets: '4 组 × 8 次', weight: '40 kg', rest: '组间休息 90 秒', tips: '俯身角度大一些，肘部外展拉向后背', libId: 'row' },
        { name: '引体向上', sets: '4 组 × 6–8 次', weight: '自重', rest: '组间休息 90–120 秒', tips: '反手或窄握更偏后束', libId: 'pullup' }
      ] } },

    { id: 'biceps', name: '肱二头肌', en: 'Biceps Brachii',
      region: [[0.24, 1.33, 0.04, 0.08]],
      status: { level: '良好', fatigue: 35, note: '弯举重量稳步上升，注意引体日之后减少弯举组数。' },
      plan: { exercises: [
        { name: '哑铃交替弯举', sets: '3 组 × 10 次/侧', weight: '12–15 kg/只', rest: '组间休息 60 秒', tips: '大臂固定，顶峰挤压 1 秒', libId: 'curl' },
        { name: '引体向上', sets: '4 组 × 6–8 次', weight: '自重', rest: '组间休息 90–120 秒', tips: '反手引体对二头刺激更强', libId: 'pullup' }
      ] } },

    { id: 'brachialis', name: '肱肌', en: 'Brachialis',
      region: [[0.27, 1.23, 0.01, 0.06]],
      status: { level: '良好', fatigue: 25, note: '随弯举与引体间接训练，暂无孤立安排。' },
      plan: { exercises: [
        { name: '哑铃交替弯举', sets: '3 组 × 10 次/侧', weight: '12–15 kg/只', rest: '组间休息 60 秒', tips: '中立握（锤式）偏重肱肌', libId: 'curl' }
      ] } },

    { id: 'brachioradialis', name: '肱桡肌', en: 'Brachioradialis',
      region: [[0.29, 1.13, 0.02, 0.06]],
      status: { level: '良好', fatigue: 25, note: '锤式弯举即可覆盖。' },
      plan: { exercises: [
        { name: '哑铃交替弯举', sets: '3 组 × 10 次/侧', weight: '12–15 kg/只', rest: '组间休息 60 秒', tips: '锤式握法对肱桡肌刺激最大', libId: 'curl' },
        { name: '农夫行走', sets: '3 组 × 40 米', weight: '2×24 kg', rest: '组间休息 60 秒', tips: '握力全程参与', libId: 'carry' }
      ] } },

    { id: 'triceps', name: '肱三头肌', en: 'Triceps Brachii',
      region: [[0.24, 1.31, -0.05, 0.08]],
      status: { level: '良好', fatigue: 40, note: '卧推+肩推+下压三类刺激齐备，注意推日总量控制。' },
      plan: { exercises: [
        { name: '绳索三头下压', sets: '3 组 × 12 次', weight: '15–20 kg', rest: '组间休息 45–60 秒', tips: '大臂贴身固定，下压到底停顿', libId: 'pushdown' },
        { name: '杠铃卧推', sets: '4 组 × 8 次', weight: '50–60 kg', rest: '组间休息 90–120 秒', tips: '窄距变式可加强三头', libId: 'bench' }
      ] } },

    { id: 'forearm', name: '前臂肌群', en: 'Forearm Flexors',
      region: [[0.30, 1.08, 0.02, 0.07]],
      status: { level: '良好', fatigue: 30, note: '农夫行走后握力明显进步，硬拉握杠更稳。' },
      plan: { exercises: [
        { name: '农夫行走', sets: '3 组 × 40 米', weight: '2×24 kg', rest: '组间休息 60 秒', tips: '全程不换手不借助助力带', libId: 'carry' },
        { name: '哑铃交替弯举', sets: '3 组 × 10 次/侧', weight: '12–15 kg/只', rest: '组间休息 60 秒', tips: '加大握距感知前臂发力', libId: 'curl' }
      ] } },

    { id: 'anconeus', name: '肘肌', en: 'Anconeus',
      region: [[0.29, 1.17, -0.01, 0.06]],
      status: { level: '充沛', fatigue: 15, note: '小肌群，随推拉类动作自然参与，无需单独安排。' },
      plan: { exercises: [
        { name: '绳索三头下压', sets: '3 组 × 12 次', weight: '15–20 kg', rest: '组间休息 45 秒', tips: '肘部全程锁定轨迹稳定', libId: 'pushdown' }
      ] } }
  ]
};
