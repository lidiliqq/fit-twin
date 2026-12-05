#!/usr/bin/env node
/*
 * FIT-TWIN 每日训练数据自动同步脚本
 * 用途：每天定时运行，汇总当天训练记录 → 推导 3D 训练室器械使用状态 → 生成每日小结。
 * 数据事实源：data/fittwin.db（SQLite，与 server.js 同库）。
 *
 * 运行：node tools/sync-training.js [--date=YYYY-MM-DD]
 * 说明：只做「汇总 + 提醒 + 小结」，不伪造训练数据、不污染真实记录库。
 */

const path = require('path');
const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');

const ROOT = path.join(__dirname, '..');
const DB_FILE = path.join(ROOT, 'data', 'fittwin.db');
const OUT_DIR = path.join(ROOT, 'data', 'daily-sync');

function pad(n) { return (n < 10 ? '0' : '') + n; }
function todayStr(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }

/* 参数解析：--date=YYYY-MM-DD，缺省用今天 */
let target = todayStr(new Date());
process.argv.slice(2).forEach(function (a) {
  if (a.startsWith('--date=')) target = a.slice(7);
});

/* 器械类型 ↔ 运动类型映射（与前端 app.js MACHINE_SPORT 一致） */
const MACHINE_SPORT = {
  treadmill: '跑步',
  bike: '骑行',
  rack: '力量训练',
  bench: '力量训练',
  dumbbell: '力量训练'
};
/* 器械清单（与前端 app.js machines 一致） */
const MACHINES = [
  { id: 'TR-01', name: '跑步机 A1', type: 'treadmill' },
  { id: 'TR-02', name: '跑步机 A2', type: 'treadmill' },
  { id: 'TR-03', name: '跑步机 A3', type: 'treadmill' },
  { id: 'TR-04', name: '跑步机 A4', type: 'treadmill' },
  { id: 'RK-01', name: '深蹲架 B1', type: 'rack' },
  { id: 'RK-02', name: '深蹲架 B2', type: 'rack' },
  { id: 'RK-03', name: '深蹲架 B3', type: 'rack' },
  { id: 'BN-01', name: '卧推凳 C1', type: 'bench' },
  { id: 'BN-02', name: '卧推凳 C2', type: 'bench' },
  { id: 'BN-03', name: '卧推凳 C3', type: 'bench' },
  { id: 'BK-01', name: '动感单车 E1', type: 'bike' },
  { id: 'BK-02', name: '动感单车 E2', type: 'bike' },
  { id: 'BK-03', name: '动感单车 E3', type: 'bike' },
  { id: 'BK-04', name: '椭圆机 F1', type: 'bike' },
  { id: 'DB-01', name: '哑铃架 D1', type: 'dumbbell' },
  { id: 'DB-02', name: '哑铃架 D2', type: 'dumbbell' },
  { id: 'DB-03', name: '哑铃架 D3', type: 'dumbbell' }
];

function main() {
  let db;
  try {
    db = new DatabaseSync(DB_FILE);
  } catch (e) {
    console.error('[sync-training] 打开数据库失败:', e.message);
    process.exit(1);
  }

  /* 读取当天训练记录 */
  const rows = db.prepare('SELECT * FROM records WHERE d = ?').all(target);
  db.close();

  /* 按运动类型聚合 */
  const agg = {};
  rows.forEach(function (r) {
    const k = r.sport || '其他';
    if (!agg[k]) agg[k] = { count: 0, dur: 0, rpe: 0, vol: 0 };
    agg[k].count++;
    agg[k].dur += r.dur || 0;
    agg[k].rpe += r.rpe || 0;
    agg[k].vol += r.vol || 0;
  });

  /* 推导器械状态 */
  const machines = MACHINES.map(function (m) {
    const a = agg[MACHINE_SPORT[m.type]];
    if (a && a.count > 0) {
      const avgRpe = a.rpe / a.count;
      return {
        id: m.id, name: m.name, type: m.type,
        status: 'running',
        load: Math.round(Math.min(0.97, Math.max(0.28, 0.45 + a.vol / (a.count * 1200) + (avgRpe - 6) * 0.06)) * 100) / 100,
        hr: Math.round(Math.min(184, Math.max(96, 112 + avgRpe * 8))),
        reps: a.count,
        sport: MACHINE_SPORT[m.type]
      };
    }
    return { id: m.id, name: m.name, type: m.type, status: 'idle', load: 0, hr: 0, reps: 0, sport: MACHINE_SPORT[m.type] };
  });

  const runningCount = machines.filter(function (m) { return m.status === 'running'; }).length;

  /* 每日小结 */
  const summary = {
    date: target,
    generatedAt: new Date().toISOString(),
    totalRecords: rows.length,
    sports: agg,
    runningMachines: runningCount,
    idleMachines: MACHINES.length - runningCount,
    machines: machines,
    trained: rows.length > 0,
    reminder: rows.length > 0 ? null : '今日尚未录入训练记录，3D 训练室器械将保持空闲状态。'
  };

  /* 写入小结文件 */
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const outFile = path.join(OUT_DIR, target + '.json');
  fs.writeFileSync(outFile, JSON.stringify(summary, null, 2), 'utf8');

  /* 控制台输出（供自动化任务读取） */
  console.log('=== FIT-TWIN 训练数据同步报告 ===');
  console.log('日期:', target);
  console.log('训练记录数:', rows.length);
  console.log('使用中器械:', runningCount, '/', MACHINES.length);
  console.log('运动分布:', JSON.stringify(agg));
  if (summary.reminder) console.log('提醒:', summary.reminder);
  console.log('小结已写入:', outFile);

  process.exit(0);
}

main();
