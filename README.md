# opencode-model-usage

OpenCode V2 TUI 插件：在会话右侧栏显示**每个模型**在**今日 / 本周 / 本月**的 token 与费用，点开后可以看明细。

GitHub: https://github.com/zhangqxgz/opencode-model-usage

> 只读本地 `opencode.db`，不改数据库、不发网络请求。

## 侧栏效果

```text
模型用量 全局                   详情 ›
tokens         今       周       月
● ds 4.1f     13.9M    178M     178M
● kimi 2.8      —      22.7M    17.6M
合计          13.9M    201M     196M
费用          $0.10    $1.05    $1.05
```

- 模型名使用「厂商 + 版本缩写」：`ds 4.1f`、`kimi 2.8`、`kimi 3.1ph`、`oc pickle`；以后加 GLM/GPT 会显示 `glm 4.6`、`gpt 5.2`。
- 按本月用量排序，最多显示 4 个模型，其余合并为「其他」。
- 零用量显示 `—`，费用为零显示 `—`。

## 安装

插件是 **TUI-only** 包，不需要 server 部分，也不需要构建或 `npm install`。要求 OpenCode V2 TUI（2.3.2 实测；2.4.x 预期可用）。

### 1. 克隆到本机

优先放在 OpenCode 配置目录下（路径只是示例，放哪都行）：

**WSL / Linux / macOS**

```bash
git clone https://github.com/zhangqxgz/opencode-model-usage.git \
  ~/.config/opencode/plugins/opencode-model-usage
```

**Windows PowerShell**

```powershell
git clone https://github.com/zhangqxgz/opencode-model-usage.git "$env:USERPROFILE\.config\opencode\plugins\opencode-model-usage"
```

> WSL 里的 TUI 要克隆到 WSL 路径；Windows 原生 OpenCode 要克隆到 Windows 路径。不要把 WSL 路径写进 Windows 版的 `cli.json`（反之亦然）。

没有 git 的话，也可以从 [Releases](https://github.com/zhangqxgz/opencode-model-usage/releases) 下载 `opencode-model-usage-v0.1.0.zip`，解压到同一目录（zip 内是 `opencode-model-usage/`），然后把它的绝对路径加入下面的 `cli.json`。

### 2. 加到 cli.json

编辑 `~/.config/opencode/cli.json`，把插件的**绝对路径**加到 `plugins`：

```jsonc
{
  "$schema": "https://opencode.ai/v2/cli.json",
  "plugins": [
    "/home/you/.config/opencode/plugins/opencode-model-usage"
  ]
}
```

Windows 示例（JSON 里用正斜杠最稳）：

```jsonc
"plugins": [
  "C:/Users/you/.config/opencode/plugins/opencode-model-usage"
]
```

> 这是 **TUI-only** 插件，按 OpenCode 文档应放 `cli.json`，不要只写进 `opencode.jsonc`。
> 如果你的 `cli.json` 里已有其他插件（比如 session-tree），保留它们，只追加这一项。

### 3. 重开 TUI

保存后 TUI 一般会自动重载；如果侧栏没出现，退出 TUI 重进一次（**不用**重启后台 service）。进入任意会话，右侧栏 Context 下方就是「模型用量」。

### 更新 / 卸载

```bash
# 更新
git -C ~/.config/opencode/plugins/opencode-model-usage pull
# 然后重开 TUI

# 卸载：删除 cli.json 里的路径 + 删除目录
rm -rf ~/.config/opencode/plugins/opencode-model-usage
```

### 本机开发（当前仓库）

本机开发时可以直接把项目目录写进 `cli.json`：

```jsonc
"plugins": [
  "/mnt/c/dev/code/opencode-model-usage"
]
```

改动源码后重开 TUI 生效。

> 插件读的是**运行 TUI 的这台机器**的 `opencode.db`；连接远程 server 时不会读远端用量。OpenCode Desktop（GUI）没有这个 TUI 侧栏，不适用。

## 使用

| 操作 | 说明 |
|---|---|
| 点击侧栏卡片标题 | 打开/关闭「模型用量」面板 |
| 点击某个模型行 | 打开面板并选中该模型 |
| `/model-usage` | 打开/关闭面板 |
| `Ctrl+Alt+U` | 打开/关闭面板 |
| 面板内 `1/2/3/4` | 切换 今日 / 本周 / 本月 / 全部 |
| 面板内 `↑↓` 或 `j/k` | 切换选中的模型（不用鼠标也能看每个模型的明细） |
| 面板内 `Esc` | 关闭面板 |

> 如果终端关闭了鼠标捕获，点击无效时用 `/model-usage` 或 `Ctrl+Alt+U`。
> 右侧栏只在会话页出现，首页没有侧栏。

## 面板

```text
模型用量 · 全局                    1 今日  2 本周  3 本月  4 全部
本月                                              12-01 ~ 12-31
● ds 4.1f  DeepSeek V4.1 Flash 1017                  DeepSeek
本月 178M · 非缓存 1.42M · 703 次 · $1.050
输入 736K · 输出 256K · 推理 425K · 缓存读 177M · 缓存写 0
近7日 ▁▁▄▁█▁▁ 今日 14.2M

其他模型
● kimi 2.8  17.6M  —  135 次  Kimi K2.8 Preview
```

- 选中的模型会展开：请求次数、输入/输出/推理/缓存读/缓存写、总 tokens、非缓存 tokens、费用、近 7 日趋势。
- 其他模型显示当前周期的总量/费用/请求数，点一下即可切换为选中模型。
- 面板是 OpenCode 的 session panel：宽屏侧边显示，窄屏自动全屏，不是模态弹窗。

## 口径

- **总 tokens** = 输入 + 输出 + 推理 + 缓存读 + 缓存写（与 OpenCode 内置 Context 的 tokens 口径一致）。
- **非缓存 tokens** = 输入 + 输出 + 推理。
- **费用** = OpenCode 每条 assistant/compaction 消息里已经算好的 `cost`（USD）。订阅制/免费模型（如 Kimi 套餐）显示 `—`。
- **本周**从周一开始；**本月**为自然月；全部按本机时区计算。
- 「周」可能大于「月」：周从周一开始，可能包含上个月的最后几天。
- 当前正在流式生成的消息，完成后才会进入统计（约 30 秒内刷新，或本次运行结束后立即刷新）。

## 数据来源

只读 `~/.local/share/opencode/opencode.db`：

- V2 的 `session_message` 是权威数据源，**已经包含从旧 `message` 表迁移过来的历史**；ID 大量重叠，不能两张表相加。
- 只有纯 V1 安装（没有 `session_message` 或没有 assistant 消息）时才回退到 `message`。
- 统计 `assistant` 和带 token 的 `compaction` 消息。
- 数据库按 `bun:sqlite` 只读打开（Node 环境回退 `node:sqlite`），设置 `busy_timeout`。
- 侧栏每 30 秒刷新，并在 `session.execution.succeeded/failed/interrupted` 后刷新。

### 已知限制

- 删除会话会级联删除 `session_message`，该会话的历史用量会从统计中消失（当前是实时数据库口径；如需永久账本可后续增加）。
- 连接远程 OpenCode server 时，插件读的是本机数据库，不是远端服务器的用量。
- 费用准确性取决于 OpenCode 对 provider 的计价；没有定价的模型会显示 `—`。

## 自定义

### 模型缩写

编辑 `src/aliases.ts`：

```ts
export const MODEL_SHORT = {
  "deepseek-flash": "4.1f",
  "kimi-for-coding": "2.8",
  "k3.1-pro": "3.1p",
  // ...
}
```

- 键是 modelID；同名模型跨 provider 会合并显示。
- 没配的模型会自动生成缩写：取版本号 + 后续单词首字母。
- 厂商前缀在 `PROVIDER_VENDOR` 中配置：`deepseek -> ds`、`kimi -> kimi`、`glm -> glm`、`gpt -> gpt`、`opencode -> oc` 等。
- 厂商前缀颜色在 `vendorColor()` 中配置。

### 显示数量

`src/usage.ts` 的 `sidebarRows(snapshot, limit = 4)` 控制侧栏显示前几个模型。

## 开发

```text
src/
  tui.tsx          TUI 入口：注册 sidebar.content / session.panel / app 命令
  ui/card.tsx      侧栏卡片
  ui/panel.tsx     模型用量面板
  ui/commands.tsx  命令/快捷键注册
  actions.ts       打开/关闭面板
  state.tsx        选中模型（模块级 signal）
  db.ts            只读 SQLite + V1/V2 兼容
  usage.ts         周期聚合、排序、缓存
  format.ts        数字/费用/趋势条格式化
  time.ts          本地日/周/月边界
  aliases.ts       模型/厂商缩写与颜色
```

### 重要：Solid 导入必须放在 `.tsx`

OpenCode 的 TUI 插件加载器只对 `.tsx` 文件做 `solid-js` 运行时映射。普通 `.ts` 文件里 `import { createSignal } from "solid-js"` 会报：

```text
Cannot find package 'solid-js' imported from .../state.ts
```

所以 `state.tsx` 虽然不含 JSX，也保持 `.tsx` 后缀。以后新增使用 Solid 原语的模块也放 `.tsx`。

### 本地验证

```bash
tmux new-session -d -s ocmu -x 170 -y 48
tmux send-keys -t ocmu 'env -u OPENCODE -u OPENCODE_TERMINAL opencode' Enter
# Ctrl+X L 选一个会话，Ctrl+Alt+U 打开面板
tmux capture-pane -p -t ocmu
```

检查插件是否加载：`/plugins` 或日志：

```bash
grep -a -i "model-usage" ~/.local/share/opencode/log/opencode.log | tail
```
