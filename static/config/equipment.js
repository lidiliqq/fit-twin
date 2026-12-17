/* FIT-TWIN · 器械库配置（唯一数据源）
   ─────────────────────────────────────────────────────────────
   说明
   · 本文件是 3D 训练室的器械数据来源，3D 页面不再单独写死器械与
     「器械 → 动作」的对应关系。
   · cats[] 定义器械类别：name 显示名、kind 力量/有氧、
     equipTags 该类器械可支持的动作器械标签（与动作库 equipTags 求交集
     即得到该类器械的对应动作），excludeTags 用于排除不适配动作。
   · machines[] 定义器械实例：id / name / cat / 场景坐标 x、z / 朝向 rot。
     x、z、rot 属于场景布局，随器械一起维护，便于新增器械时只改这里。
   · status / load / hr / reps 等实时读数不在此文件，由 3D 页面的现场
     数据（训练记录与设备同步）计算，避免把假数据当器械属性。
   ───────────────────────────────────────────────────────────── */
window.FT_EQUIP_CONFIG = {
  version: '2026-12-12',
  cats: {
    treadmill: {
      name: '跑步机', kind: 'cardio',
      zone: '有氧区 · 跑台',
      equipTags: ['跑步机'], acts: [],
      note: '用于热身、Zone2 与间歇跑；不承担力量动作。跑带边缘禁止上下机，速度档位调整前先确认脚下节奏。'
    },
    bike: {
      name: '动感单车 / 椭圆机', kind: 'cardio',
      zone: '有氧区 · 骑行',
      equipTags: ['动感单车'], acts: [],
      note: '低冲击有氧，适合恢复日与下肢高负荷后的替代训练。坐垫高度以膝盖微屈为准，骑行中不要突然站起。'
    },
    rack: {
      name: '深蹲架', kind: 'strength',
      zone: '力量区 · 自由重量',
      equipTags: ['杠铃'], acts: ['squat', 'hinge', 'ohp'],
      note: '自由重量主项器械：训练前确认卡扣到位、地面无杂物，大重量务必使用保护杆并有人保护。'
    },
    bench: {
      name: '卧推凳', kind: 'strength',
      zone: '力量区 · 上肢推',
      equipTags: ['杠铃'], acts: ['bench'],
      note: '卧推必须有人保护或使用保护臂；肩部不适时降低下放幅度并减重，不要在无保护时练到力竭。'
    },
    dumbbell: {
      name: '哑铃架', kind: 'strength',
      zone: '力量区 · 自由重量',
      equipTags: ['哑铃'], acts: ['lunge', 'curl', 'row', 'carry'],
      note: '取放哑铃时屈髋屈膝、贴近身体；双侧动作先确认左右重量一致，力竭时直接弃铃不要硬撑。'
    }
  },
  machines: [
    { id: 'TR-01', name: '跑步机 A1', cat: 'treadmill', x: -18, z: -8, rot: 1.5707963267948966 },
    { id: 'TR-02', name: '跑步机 A2', cat: 'treadmill', x: -18, z: -2, rot: 1.5707963267948966 },
    { id: 'TR-03', name: '跑步机 A3', cat: 'treadmill', x: -18, z: 4, rot: 1.5707963267948966 },
    { id: 'TR-04', name: '跑步机 A4', cat: 'treadmill', x: -18, z: 9, rot: 1.5707963267948966 },

    { id: 'RK-01', name: '深蹲架 B1', cat: 'rack', x: -7, z: -6.5, rot: 0 },
    { id: 'RK-02', name: '深蹲架 B2', cat: 'rack', x: -7, z: -2, rot: 0 },
    { id: 'RK-03', name: '深蹲架 B3', cat: 'rack', x: -7, z: 4, rot: 0 },

    { id: 'BN-01', name: '卧推凳 C1', cat: 'bench', x: 0, z: -6.5, rot: 0 },
    { id: 'BN-02', name: '卧推凳 C2', cat: 'bench', x: 0, z: -2, rot: 0 },
    { id: 'BN-03', name: '卧推凳 C3', cat: 'bench', x: 0, z: 4, rot: 0 },

    { id: 'BK-01', name: '动感单车 E1', cat: 'bike', x: 13, z: -8, rot: -1.5707963267948966 },
    { id: 'BK-02', name: '动感单车 E2', cat: 'bike', x: 13, z: -2, rot: -1.5707963267948966 },
    { id: 'BK-03', name: '动感单车 E3', cat: 'bike', x: 13, z: 4, rot: -1.5707963267948966 },
    { id: 'BK-04', name: '椭圆机 F1', cat: 'bike', x: 13, z: 10, rot: -1.5707963267948966 },

    { id: 'DB-01', name: '哑铃架 D1', cat: 'dumbbell', x: -9, z: -13.5, rot: 0 },
    { id: 'DB-02', name: '哑铃架 D2', cat: 'dumbbell', x: 0, z: -13.5, rot: 0 },
    { id: 'DB-03', name: '哑铃架 D3', cat: 'dumbbell', x: 9, z: -13.5, rot: 0 },

    { id: 'CB-02', name: '椭圆机 F2', cat: 'bike', x: -18, z: 12, rot: 1.5707963267948966 }
  ]
};
