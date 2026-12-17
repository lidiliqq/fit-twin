/* FIT-TWIN · 精选动作数据导出
   ─────────────────────────────────────────────
   唯一来源：static/js/library.js 中的精选动作 ACTIONS 数组。
   本脚本把它导出为 static/exercises/pro-actions.json，
   供 3D 训练室（器械—动作—肌群联动）与会话建议统一读取，
   避免 3D 页面另外维护一套动作数据。

   用法： node tools/gen-pro-actions.js
*/
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const libPath = path.join(root, 'static', 'js', 'library.js');
const outPath = path.join(root, 'static', 'exercises', 'pro-actions.json');

const src = fs.readFileSync(libPath, 'utf8');
const start = src.indexOf('var ACTIONS = [');
if (start < 0) throw new Error('未在 library.js 中找到 var ACTIONS = [');

let i = src.indexOf('[', start);
let depth = 0, end = -1;
for (let j = i; j < src.length; j++) {
  const c = src[j];
  if (c === '[') depth++;
  else if (c === ']') {
    depth--;
    if (depth === 0) { end = j + 1; break; }
  }
}
if (end < 0) throw new Error('ACTIONS 数组未闭合');

const ACTIONS = eval(src.slice(i, end)); // 仅本地构建脚本使用

const actions = ACTIONS.map(a => ({
  id: a.id,
  name: a.name,
  en: a.en,
  part: a.part,
  mode: a.mode,
  equip: a.equip,
  equipTags: String(a.equip || '').replace(/\//g, '·').split('·').map(s => s.trim()).filter(Boolean),
  muscles: { main: (a.muscles && a.muscles.main) || [], sub: (a.muscles && a.muscles.sub) || [] },
  points: a.points || [],
  faults: a.faults || [],
  rx: a.rx || {},
  alt: a.alt || []
}));

const doc = {
  _readme: '自动生成文件，请勿手工编辑。唯一来源：static/js/library.js 的精选动作 ACTIONS 数组；如需改动动作内容请改 library.js 后重新执行 node tools/gen-pro-actions.js。',
  source: 'static/js/library.js#ACTIONS',
  version: new Date().toISOString().slice(0, 10),
  actions
};

fs.writeFileSync(outPath, JSON.stringify(doc, null, 1), 'utf8');
console.log('已生成 ' + outPath + '，动作 ' + actions.length + ' 个');
