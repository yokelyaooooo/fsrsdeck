# fsrsdeck

<p align="center">
  <img src="assets/hero-card.svg" alt="fsrsdeck 摘要卡片" width="100%" />
</p>

<p align="center">
  <img src="assets/badge.svg" alt="fsrsdeck badge" />
  <img src="https://img.shields.io/badge/node-%E2%89%A520-2f6f5e?style=flat-square" alt="Node >= 20" />
  <img src="https://img.shields.io/badge/runtime%20deps-0-d94832?style=flat-square" alt="零运行时依赖" />
  <img src="https://img.shields.io/badge/license-MIT-2e4a7d?style=flat-square" alt="MIT License" />
</p>

<p align="center">
  <strong>把任意 Markdown 学习笔记一键编译为零服务、纯离线的 FSRS-5 间隔重复闪卡工作室 + 有向知识图谱 + 掌握热力图 + 填空测验器。</strong><br />
  <a href="README.md">English</a> · <a href="#快速开始">快速开始</a> · <a href="#markdown-语法">Markdown 语法</a> · <a href="#cli-参数">CLI 参数</a>
</p>

---

## 效果预览

<p align="center">
  <img src="assets/demo.gif" alt="fsrsdeck 交互式工作室演示" width="100%" />
</p>

| 复习模式（FSRS-5 DSR + 实时下次间隔预览） | 有向知识图谱 + 365 天掌握热力图 |
| :---: | :---: |
| <img src="assets/demo-studio.png" alt="fsrsdeck 复习界面" width="100%" /> | <img src="assets/demo-graph.png" alt="fsrsdeck 知识图谱与热力图" width="100%" /> |

---

## 核心特性

- **零运行时依赖、零服务端**：只需 Node >= 20，将本地 Markdown 笔记编译为单个纯离线 HTML 文件（进度存入 `localStorage`），并支持导出 SVG、JSON 与 Anki TSV。
- **严谨的 FSRS-5 调度算法**：完整实现 **DSR（难度 / 稳定性 / 可提取性）** 19 参数默认模型，支持 `Again / Hard / Good / Easy` 四档评分、实时下次间隔预览、遗忘曲线绘制、30 天复习量预测及目标留存率模拟器。
- **真实有向知识图谱**：解析 `[[双链]]` 与 `#标签`，自动计算中心性排名（PageRank 迭代）、知识枢纽、连通聚类、先修节点、环路数量、孤岛笔记与悬空链接。
- **卡组健康检查（Lint）**：自动检测未闭合或空填空、重复/近似重复卡片、答案过长、缺少反向链接、无效双链与孤岛笔记；在存在严重错误时 `--lint` 返回退出码 `1`，方便接入 CI。
- **学院纸质编辑风 UI**：暖色档案纸浅色主题 + 深色模式切换、全键盘复习（`Space` / `1-4` / `U`）、可拖拽缩放的知识图谱、可悬停查看每日明细的 90/365 天热力图，以及严格转义的防 XSS HTML 生成。

---

## 快速开始

> **说明**：在正式发布到 npm registry 之前，请直接通过 GitHub Release 压缩包或本地源码运行：

```bash
# 直接通过 Release tarball 运行内置 Demo（分布式系统 + 机器学习 + Rust 内存）
npx https://github.com/yokelyaooooo/fsrsdeck/releases/download/v0.1.0/fsrsdeck-0.1.0.tgz --demo --html demo-studio.html

# 发布到 npm 后也可直接使用：
npx fsrsdeck --demo --html demo-studio.html
```

从源码构建：

```bash
git clone https://github.com/yokelyaooooo/fsrsdeck.git
cd fsrsdeck
npm install
npm test
node dist/cli.js --demo --html demo-studio.html --svg assets/hero-card.svg --badge assets/badge.svg
```

生成后直接双击用浏览器打开 `demo-studio.html`，无需启动任何本地服务器。

---

## Markdown 语法

`fsrsdeck` 会递归扫描 `.md` / `.markdown` 文件（跳过 `node_modules`、`.git`、`dist` 和隐藏目录），并自动忽略围栏代码块和行内代码。

````markdown
---
title: Raft 共识算法
tags: [distributed, consensus]
---

# Raft Consensus

Raft 将共识拆分为领导者选举与日志复制，用于构建 [[Replicated State Machines]]。

候选人必须获得 {{c1::strict majority (quorum)::N/2 + 1}} 节点的投票才能当选。

领导者在日志复制到 ==多数节点== 后才提交该条目。

Q: Raft 中节点有哪三种状态？
A: Follower（跟随者）、Candidate（候选人）与 Leader（领导者）。

## Log Matching Property
如果两个日志在相同索引处拥有相同任期号，那么该索引及之前的全部日志条目必然完全一致。
````

支持的卡片与关联语法：
- **问答卡**：`Q: ...` + `A: ...`（支持多行答案）
- **标题概念卡**：`## 概念` / `### 概念` + 正文段落
- **Anki 填空卡**：`{{c1::答案}}`、`{{c1::答案::提示}}`
- **高亮填空卡**：`==高亮术语==`
- **图谱与标签**：`[[Topic]]`、`[[Topic|别名]]`、`[[Topic#标题]]`、`#tag`

---

## CLI 参数

```text
fsrsdeck [dir] [options]

选项：
  --demo                 使用内置示例笔记库（分布式系统 + 机器学习 + Rust 内存）
  --html <file>          导出单文件离线交互式 HTML 工作室
  --svg <file>           导出 1200x630 摘要卡片 SVG
  --badge <file>         导出紧凑型徽章 SVG
  --anki <file>          导出兼容 Anki 2.1.54+ 的 TSV 文件
  --json [file]          输出完整 JSON 数据（带路径时写入文件）
  --lint                 输出完整健康检查报告（存在 error 时退出码为 1）
  --retention <0.7-0.98> 设置目标留存率（默认 0.90）
  --title <name>         自定义卡组标题
  --no-color             禁用终端 ANSI 颜色
  -v, --version          查看版本号
  -h, --help             查看帮助
```

---

## 键盘快捷键（HTML 工作室）

| 按键 | 功能 |
| --- | --- |
| `Space` | 翻转卡片 / 显示答案 |
| `1` / `2` / `3` / `4` | 评分：`Again` / `Hard` / `Good` / `Easy` |
| `U` | 撤销上一次评分 |

---

## 安全性与隐私

- 零遥测、零后端服务、零运行时依赖。
- 内嵌 JSON 严格转义 `<`、`>`、`&`、`\u2028` 与 `\u2029`；所有笔记内容在渲染前经过 HTML 转义，防止 XSS 注入。
- 详见 [SECURITY.md](SECURITY.md) 与 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 开源协议

MIT © 2026 [yokelyaooooo](https://github.com/yokelyaooooo)
