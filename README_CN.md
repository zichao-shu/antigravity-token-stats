# Antigravity Token Stats

<p align="center">
  <img src="assets/logo.svg" width="76" height="76" alt="Antigravity Token Stats Logo" />
</p>

<p align="center">
  <strong>零侵入、零依赖的 Google Antigravity 原生 MCP App Token 与上下文看板。</strong><br/>
  当前上下文实时监控 · 全年蓝点活动热力图 · 按月柱状图 · 单日 24 小时分时分布 · 模型占比 · 删对话保留已归档用量，从侧边栏打开与刷新 0 Token 消耗。
</p>

<p align="center">
  <a href="README.md">English</a> · <strong>简体中文</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Antigravity-Native%20MCP%20App-2563EB?style=flat-square" alt="Native MCP App" />
  <img src="https://img.shields.io/badge/Python-3.8%2B%20纯标准库-10B981?style=flat-square" alt="零依赖" />
  <img src="https://img.shields.io/badge/隐私-100%25%20本地只读-6366F1?style=flat-square" alt="100% 本地" />
  <img src="https://img.shields.io/badge/Built%20with-Google%20Antigravity-0EA5E9?style=flat-square" alt="Built with Google Antigravity" />
  <img src="https://img.shields.io/badge/License-MIT-6B7280?style=flat-square" alt="MIT License" />
</p>

---

## 效果预览

<p align="center">
  <img src="docs/screenshots/overview-zh.png" alt="Token Stats 总览界面 — 中文浅色主题" width="100%" />
</p>

<details>
<summary>查看更多截图（深色主题 + 24 小时曲线视图 · 会话详情与上下文排查 · 英文界面）</summary>
<br/>

**深色主题 + 单日 24 小时曲线视图**
<p align="center">
  <img src="docs/screenshots/overview-dark-hourly.png" alt="深色主题与单日 24 小时曲线视图" width="100%" />
</p>

**详情页 — 当前会话列表、上下文增长曲线与增幅 Top 5**
<p align="center">
  <img src="docs/screenshots/details-sessions.png" alt="会话详情与上下文增幅排查" width="100%" />
</p>

**英文界面（`K / M / B` 单位，右上角 `中 / EN` 一键切换）**
<p align="center">
  <img src="docs/screenshots/overview-light.png" alt="英文浅色主题" width="100%" />
</p>

</details>

---

## 为什么做这个插件？

目前社区常见的 Antigravity 监控工具通常走两条路线：要么直接给客户端 `app.asar` 打补丁（每次客户端更新容易失效），要么另开外部网页或菜单栏进程（脱离客户端本体）。

**Antigravity Token Stats** 完全基于 Antigravity 官方的 **MCP App（SEP-1865）** 插件机制开发：

| 对比维度 | 改 `app.asar` 补丁类 | 外部网页 / 状态栏工具 | **Antigravity Token Stats** |
| :--- | :---: | :---: | :---: |
| **零侵入，不改客户端文件**（不怕版本更新） | ❌ | ✅ | ✅ |
| **原生融入客户端左侧边栏 & 右侧辅助栏** | ✅ | ❌ | ✅ |
| **0 大模型 Token 消耗**（不污染对话） | ✅ | ✅ | ✅ |
| **零第三方运行依赖**（纯 Python 标准库） | ❌ | 视项目而定 | ✅ |
| **删除旧对话后历史总账依然准确** | ❌ | 视项目而定 | ✅（仅 1 个轻量 JSON） |
| **自动适配浅/深主题 + 中/英文一键切换** | 部分 | 手动 | ✅ |

---

## 核心特性

- **从桌面菜单打开与刷新 0 Token 消耗**：直接从 Antigravity 左侧边栏（全屏）或右侧辅助边栏 `+` 菜单打开与刷新，完全不经过大模型推理；实测首次加载约 40 ms，刷新 **< 6 ms**，面板打开期间每 15 秒静默自动刷新（无变化不重绘，零闪烁）。
- **清爽克制的首屏总览**：
  - **顶部核心三格条**：`当前上下文`（按模型家族自动匹配参考窗口，支持自绘简洁下拉菜单切换会话）、`累计总消耗`、`单日消耗峰值`。
  - **Token 活动卡片**：默认全年圆润蓝点**每日热力图**，**点击任意蓝点原地展开单日 24 小时柱状 / 曲线分时分布**；支持一键切换 **`每天` / `按月` / `累计总量`**。
  - **模型使用占比**：一行多色分段条 + 紧凑图例，悬停看 `输入 / 缓存 / 输出` 精细拆分。
- **按需展开的详情页**：顶部独立 **`详情`** 入口，默认只显示 **`当前会话`**（保持干净），右上角可一键勾选查看 **`已归档`** 与 **`子代理`**；点击任意活跃会话可懒加载**上下文增长曲线**与 **Top 5 上下文增幅排查**。
- **删对话保留已归档用量**：在官方隔离数据目录（`${PLUGIN_DATA}`）维护紧凑的 `history.json`（每会话约 1 KB，一年约 1 MB），已采集的会话用量在删除旧对话后依然完整保留；内置跨进程文件锁与写盘失败自动重试，30 秒静默 `stat()` 巡检空闲仅 ~0.2 ms、**无新消耗时 0 磁盘写入**。*（预览版已知限制：若单个活跃日志文件在同一小时内发生截断轮转，该小时内后续新增调用可能存在少量漏计。）*
- **中英文无缝切换**：首次自动识别客户端语言（中文用 `万 / 亿`，英文用 `K / M / B`），右上角随时 **`中 / EN`** 一键切换。

---

## 适用环境

- **Antigravity 桌面客户端（2.x）与 VS Code 扩展**：已在 Linux 上实测通过（桌面端与 VS Code 扩展均可正常展示并自动合并去重两端本地日志）。
- **平台支持状态**：**Linux** 已实测验证（仅需 Python 3.8+ 标准库，零 `pip` / `npm` 依赖）；**macOS 与 Windows** 暂未实机验证（欢迎反馈；Windows 下若命令为 `python` 而非 `python3`，按下方说明调整 `mcp_config.json` 即可）。
- **日志格式变动提示**：统计基于 Antigravity 本地 `transcript.jsonl` 日志；若未来客户端版本变更字段导致无法解析，面板会主动显示温和告警提示，而非静默报零。

---

## 安装方式

> **前置条件**：本机有 Python 3.8+ 即可。仓库已附带编译好的单文件前端 `ui/app.html`，后端 `server.py` 纯标准库实现，**无需任何 `pip install` 或 `npm install`**。

### 方式 1：通过 Antigravity CLI 一行命令安装（推荐）

```bash
agy plugin install https://github.com/zichao-shu/antigravity-token-stats
```

### 方式 2：直接 Git Clone 到全局插件目录（无需 CLI）

**macOS / Linux：**
```bash
git clone https://github.com/zichao-shu/antigravity-token-stats.git ~/.gemini/config/plugins/antigravity-token-stats
```

**Windows（PowerShell）：**
```powershell
git clone https://github.com/zichao-shu/antigravity-token-stats.git "$env:USERPROFILE\.gemini\config\plugins\antigravity-token-stats"
```

> **首次安装提示**：Antigravity 后端会自动识别新插件，但左侧边栏与右侧 `+` 菜单的前端缓存有时不会立刻刷新。如果装完没有马上看到 **Token Stats** 入口，**重启一次 Antigravity**（或在「Customizations / Plugins」里把 Token Stats 禁用再启用一次）即可显示。
>
> **Windows 提示**：若系统命令是 `python` 而非 `python3`，将 `mcp_config.json` 中的 `"command": "python3"` 改为 `"command": "python"` 即可。

---

## 使用方式

1. **左侧边栏全屏看**：点击 Antigravity 桌面端左侧边栏的 **Token Stats**，宽屏查看整年 12 个月热力图。
2. **右侧辅助栏并排看**：在任意对话窗口右侧边栏点 **`+`** → 选择 **Token Stats**，干活时随时点右上角 **↻** 秒刷当前上下文占用。
3. **查看单日分时统计**：直接点击热力图里任意有数据的蓝点，原地展开当天 24 小时柱状图 / 曲线图。
4. **卸载**：在客户端 **Customizations / Plugins** 页面一键卸载，或直接删除 `~/.gemini/config/plugins/antigravity-token-stats`（如需清除历史归档可一并删掉 `~/.gemini/antigravity/plugin_data/antigravity-token-stats`）。

---

## 隐私、安全与源码审计

- **100% 本地离线**：零网络请求、零统计上报，页面遵循严格默认 CSP（`default-src 'none'`）。
- **对客户端文件严格只读**：只读扫描 `~/.gemini/antigravity/brain/*/transcript.jsonl` 与 `conversation_summaries.db`（`?mode=ro`），绝不触碰客户端程序与数据库。
- **最小化本地归档**：仅在插件专属目录写入唯一的 `history.json`（只保存 Token 数值汇总与会话标题，**绝不保存对话正文或代码内容**）。
- **最小化模型输出**：若通过对话或 CLI 工具调用而非桌面端入口打开，返回的纯文本仅包含聚合数字（不泄露会话标题与本地路径）。
- **完整可审计源码**：未压缩的完整 TypeScript / CSS 前端源码均在 [`ui-src/`](ui-src/) 中，欢迎随时审计或自行重新打包。

### 自行从源码重新构建前端（可选，面向开发者）

```bash
cd ui-src
npm install
npm run build
# 重新生成单文件 ../ui/app.html
```

---

## 反馈与参与

当前为开源预览版。如果遇到 Bug、客户端更新导致日志格式变化，或有界面与功能建议，欢迎随时提 **Issue** 或 **PR** 反馈！

---

## 开源协议

本项目基于 [MIT License](LICENSE) 开源。

<sub>借助 Google Antigravity 协作构建。</sub>
