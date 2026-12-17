/* FIT-TWIN · 动作—肌群桥接表（数据层，不属于 3D 页面）
   ─────────────────────────────────────────────────────────────
   为什么需要这张表
   · 系统里存在两套动作标识：
     1) 训练动作目录（static/js/personal.js 的 CAT，如 squat / bench），
        带真实训练记录、PR、容量统计，是「可训练、可统计」的动作；
     2) 全量动作库（static/exercises/exercises-slim.json，1324 条），
        带 target / muscles / secondary / desc，是「可查目标肌群与技术说明」的动作。
   · 3D 训练室需要两者对齐：器械对应的动作来自训练动作目录，目标肌群与
     注意事项来自全量动作库与肌群库。中文名在两套数据里并不一一对应
     （例如「杠铃深蹲」在动作库中对应 barbell full squat），因此用本表显式桥接。
   · 本表只记录「动作 id -> 动作库条目 id」，不写任何器械、不写任何坐标与
     高亮参数；器械见 static/config/equipment.js，肌群高亮坐标见
     static/config/muscles.js。3D 页面不保存任何动作或器械数据。
   ───────────────────────────────────────────────────────────── */
window.FT_ACTION_LINK = {
  version: '2026-12-12',
  /* 训练动作 id -> 动作库条目（lib 为 exercises-slim.json 的 id） */
  acts: {
    squat:      { lib: '0043', why: 'barbell full squat · 杠铃完全深蹲' },
    hinge:      { lib: '0085', why: 'barbell romanian deadlift · 杠铃罗马尼亚硬拉' },
    lunge:      { lib: '0410', why: 'dumbbell single leg split squat · 哑铃单腿分腿深蹲' },
    bench:      { lib: '0025', why: 'barbell bench press · 杠铃卧推' },
    ohp:        { lib: '0091', why: 'barbell seated overhead press · 杠铃坐姿过头推举' },
    pushdown:   { lib: '0201', why: 'cable pushdown · 绳索下压' },
    pullup:     { lib: '0652', why: 'pull-up · 引体向上' },
    row:        { lib: '0027', why: 'barbell bent over row · 杠铃俯身划船' },
    curl:       { lib: '0285', why: 'dumbbell alternate biceps curl · 哑铃交替肱二头肌弯举' },
    carry:      { lib: '2133', why: 'farmers walk · 农夫行走' },
    hangraise:  { lib: '0472', why: 'hanging leg raise · 悬垂抬腿' },
    antirotate: { lib: '0979', why: 'band horizontal pallof press · 弹力带水平帕洛夫推举（动作库无绳索版，取最接近条目）' }
  },
  /* 动作库肌群英文名 -> 肌群库 id（肌群库见 static/config/muscles.js）
     一个动作库肌群可能对应多个肌群库区域，用数组表示。 */
  mus: {
    'quads': 'quads',
    'quadriceps': 'quads',
    'glutes': 'glutes',
    'hamstrings': 'hams',
    'pectorals': 'pecs',
    'delts': ['deltFront', 'deltMid', 'deltRear'],
    'shoulders': ['deltFront', 'deltMid'],
    'triceps': 'triceps',
    'biceps': 'biceps',
    'lats': 'lats',
    'upper back': ['rhomboids', 'trapLow'],
    'traps': 'trapUp',
    'abs': ['abs', 'coreDeep'],
    'core': ['coreDeep', 'transverse'],
    'obliques': 'obliques',
    'calves': 'calf',
    'forearms': 'forearm',
    'lower back': 'erector',
    'hip flexors': 'iliopsoas',
    'adductors': 'adductor',
    'abductors': 'gluteMed',
    'chest': 'pecs',
    'serratus anterior': 'serratus'
  },
  /* 动作库中文名短标签（用于面板展示，避免英文肌群名对用户不友好） */
  musZh: {
    'quads': '股四头肌', 'quadriceps': '股四头肌', 'glutes': '臀大肌', 'hamstrings': '腘绳肌',
    'pectorals': '胸大肌', 'delts': '三角肌', 'shoulders': '肩部肌群', 'triceps': '肱三头肌',
    'biceps': '肱二头肌', 'lats': '背阔肌', 'upper back': '上背肌群', 'traps': '斜方肌',
    'abs': '腹直肌', 'core': '核心', 'obliques': '腹斜肌', 'calves': '小腿三头肌',
    'forearms': '前臂肌群', 'lower back': '竖脊肌', 'hip flexors': '髂腰肌',
    'adductors': '内收肌群', 'abductors': '臀中肌', 'chest': '胸廓', 'serratus anterior': '前锯肌'
  }
};
