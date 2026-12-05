# FIT-TWIN 智能健身分析系统

B 端数据看板 + 健身 AI 训练工作台 + 3D 数字孪生训练空间，一个零依赖的 Node.js 全栈项目。

## 功能模块

- **首页总览** — 恢复指数环形仪表盘、今日训练、快捷入口、本周小结（深色运动科学风看板）
- **今日训练 / 训练计划** — 逐组打勾、容量与 PR 记录
- **动作手册** — 真人视频动作示范
- **肌肉图谱** — 点击肌群查看状态
- **3D 训练室** — Three.js 数字孪生空间，器械数据实时同步（运行中/空闲/告警）
- **AI 教练** — 基于真实训练数据给出建议
- **训练记录 / 身体数据 / 力量进度** — 数据回看与统计分析
- **后台管理** — 数据管理面板

## 技术栈

- **后端**：Node.js 内置 `http` 模块，零第三方依赖
- **数据库**：`node:sqlite`（SQLite 单文件 `data/fittwin.db`）
- **前端**：原生 HTML/CSS/JS + Three.js（本地 vendor）

## 运行要求

- **Node.js 22.5+ 或 23+**（需内置 `node:sqlite` 模块）

## 快速开始

```bash
# 1. 启动服务（默认 3000 端口）
node server.js

# 2. 浏览器访问
# http://localhost:3000
```

自定义端口：

```bash
PORT=8080 node server.js
```

## 目录结构

```
├── server.js            # 后端服务（零依赖）
├── index.html           # 单页入口
├── package.json
├── static/
│   ├── js/              # 前端逻辑（shell 路由 + 各页面 + store 数据层）
│   ├── css/             # 样式
│   ├── models/          # 3D 模型（GLB）
│   ├── textures/        # 贴图
│   ├── exercises/       # 动作数据（JSON）
│   └── vendor/          # 第三方库（Three.js 等）
└── tools/               # 辅助脚本（截图、训练数据同步等）
```

## 数据存储

- 数据库文件：`data/fittwin.db`（首次运行自动创建，已加入 `.gitignore`）
- 训练记录、会员、器械、身体数据等均存入 SQLite

## 每日训练数据同步

`tools/sync-training.js` 脚本可从训练记录汇总生成器械使用状态小结：

```bash
node tools/sync-training.js
```

## 说明

- 访问密码保护已关闭，系统直接放行进入。
- 如需启用密码，可设置环境变量 `FIT_PASSWORD` 后重启服务。
