# opencode-model-usage — 项目记忆

## 1. 项目定位

OpenCode V2 TUI 插件，在会话右侧栏显示每个模型今日/本周/本月的 token 与费用；点击卡片或模型行打开 session panel 查看明细。

- 目录：`/mnt/c/dev/code/opencode-model-usage`（Windows: `C:\dev\code\opencode-model-usage`）
- GitHub（公开，MIT）：https://github.com/zhangqxgz/opencode-model-usage（v0.1.0 Release 含 source zip）
- 类型：**TUI-only 插件**，没有 server 部分
- 加载：`~/.config/opencode/cli.json` → `plugins` 数组加入本目录绝对路径
- 数据：只读 `~/.local/share/opencode/opencode.db`，不发网络请求、不改数据库

## 2. 功能/交互

- 侧栏 `sidebar.content`（内置 Context 下方）
- 模型名：厂商前缀 + 版本缩写（`ds 4.1f`、`kimi 2.8`、`kimi 3.1ph`、`oc pickle`）
- 按本月 token 排序，Top 4 + 「其他」
- 点击卡片标题：打开/关闭面板；点击模型行：打开并选中该模型
- 命令：`/model-usage`；快捷键 `Ctrl+Alt+U`（`app` slot 内注册 keymap layer）
- 面板：`session.panel`，名称 `model-usage`；`1/2/3/4` 切 今日/本周/本月/全部，`↑↓`/`j/k` 切换选中模型，`Esc` 关闭
- 面板显示：请求次数、输入/输出/推理/缓存读/缓存写、总 tokens、非缓存 tokens、费用、近 7 日 sparkline
- 面板当前周期只列有使用量的模型；选中模型即使该周期为 0 也会保留

## 3. 关键技术点（踩过的坑）

### 3.1 Solid 导入必须放在 `.tsx`

OpenCode 2.3.2 的 TUI 插件加载器只对 `.tsx` 文件做 `solid-js` 运行时映射；`.ts` 文件里 `import { createSignal } from "solid-js"` 会报：

```text
Cannot find package 'solid-js' imported from .../state.ts
```

`state.tsx` 即使没有 JSX 也保持 `.tsx`。以后新增使用 Solid 原语的模块都放 `.tsx`。

### 3.2 插件入口/加载

- `package.json` 只导出 `./tui` → `./src/tui.tsx`；TUI-only 包放 `cli.json`（不是 `opencode.jsonc`）。
- 入口 `export default Plugin.define({ id: "model-usage", setup(context) {...} })`。
- `context.ui.slot({ append: "sidebar.content", render: (props) => ... })`
- `context.ui.slot({ append: "session.panel", render: (panel) => <Show when={panel.name === "model-usage"}>... })`
- `context.ui.slot({ append: "app", render: () => <UsageCommands .../> })` 用于注册 keymap layer（在组件树内注册，避免 KeymapProvider 问题）。
- 面板打开：`context.ui.panel.open("model-usage", { presentation: "panel" })`；返回 `false` 表示不在会话中；同一面板再次 open 不会自动关闭，关闭用 `panel.close()`。
- 侧栏内容在 scrollbox 内；行点击用 `onMouseUp`（内置 diff 行同款），hover 用 `onMouseOver/onMouseOut`。

### 3.3 数据库口径（重要）

- `session_message` 是 V2 权威表，**已包含从旧 `message` 表迁移的 2038/2039 条消息**；两表 ID 大量重叠，**不能相加**。
- 只有 `session_message` 不存在或没有 assistant/compaction 消息时，才回退 `message`。
- 统计 `type IN ('assistant','compaction')`，且 `json_extract(data,'$.tokens') IS NOT NULL`；`model` 为空的 compaction 跳过。
- V2 字段：`model.providerID` / `model.id` / `tokens.{input,output,reasoning,cache.read,cache.write}` / `cost`
- V1 字段：`providerID` / `modelID` / 同样的 `tokens` 结构。
- 总 tokens = input+output+reasoning+cache.read+cache.write；非缓存 = input+output+reasoning。
- 用 `json_extract` 只取小字段，不把整条 message data 读进 JS；实测本月约 9ms，全部约 105ms。
- JSON1 不可用时回退 `SELECT time_created,data` + JS 解析。
- `bun:sqlite` 只读打开，`PRAGMA busy_timeout=2000`；Node 环境回退 `node:sqlite`。
- 删除会话会级联删除 `session_message`，历史用量会消失（实时 DB 口径）。
- 连接远程 server 时读的是本机 DB，不是远端用量。

### 3.4 模型别名

- `src/aliases.ts`：`MODEL_SHORT`（按 modelID）、`MODEL_FULL`、`PROVIDER_VENDOR`、`PROVIDER_LABEL`。
- 当前映射：`ds 4.1f/4p/4f/4fv`、`kimi 2.8/2.8h/3/3-256/3.1p/3.1ph`、`oc pickle/beam/...`。
- 免费 OpenCode 通道用 `oc` 前缀（如 `oc 4.1f`、`oc ling3`），不是 `*`。
- 未配置的模型自动生成缩写（版本号 + 后续单词首字母），新模型出现时在 `MODEL_SHORT` 里补一行。
- 同名模型跨 provider 按 modelID 合并；详情里的 provider 列表去重显示。

## 4. 开发/验证

- 无需构建，OpenCode 直接加载 TS/TSX。
- 视觉测试：

```bash
tmux new-session -d -s ocmu -x 170 -y 48
tmux send-keys -t ocmu 'env -u OPENCODE -u OPENCODE_TERMINAL opencode' Enter
# Ctrl+X L 选会话；Ctrl+Alt+U 开面板；1/2/3/4 切周期；Esc 关闭
tmux capture-pane -p -t ocmu
```

- 插件加载/错误日志：

```bash
grep -a -i "model-usage" ~/.local/share/opencode/log/opencode.log | tail
```

- 常见错误：
  - `Cannot find package 'solid-js'` → 把导入 Solid 的文件改成 `.tsx`。
  - 卡片不出现 → 检查 `cli.json` 路径、重新打开 TUI、`/plugins` 看状态。
  - 面板不出现 → 必须在会话页；首页 `/model-usage` 会提示“请在会话中打开”。

## 5. 当前状态

- 2026-12-05 完成并实测：侧栏卡片、面板、命令、快捷键、今日/本周/本月/全部、模型别名、Top4+其他、费用行、sparkline。
- 待用户实测：鼠标点击卡片/模型行（命令和快捷键已验证；点击逻辑用内置 diff 同款 `onMouseUp`）。
- 可选后续：持久化历史账本、项目/会话范围切换、首页 footer 一行汇总、模型变体（max/high）拆分。
