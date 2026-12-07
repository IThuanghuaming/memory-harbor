<div align="center">

<img src="icon.png" alt="Memory Harbor 灯塔与海浪图标" width="160">

<h1>Memory Harbor</h1>

<p><b>从上次停下的地方继续。</b></p>

<p>把项目的背景、进度、决策和业务知识存在仓库里，<br>任何 AI 编码 Agent 都能接着上一个的工作继续做。</p>

<p>
  <a href="#快速开始"><img src="https://img.shields.io/badge/NODE-18%2B-000000?style=for-the-badge&labelColor=555555&logo=nodedotjs&logoColor=white" alt="Node 18+"></a>
  <a href="package.json"><img src="https://img.shields.io/badge/DEPENDENCIES-0-000000?style=for-the-badge&labelColor=555555" alt="零依赖"></a>
  <a href="#钩子"><img src="https://img.shields.io/badge/HOOKS-CODEX-000000?style=for-the-badge&labelColor=555555" alt="Codex 钩子"></a>
  <a href="#钩子"><img src="https://img.shields.io/badge/HOOKS-CLAUDE%20CODE-000000?style=for-the-badge&labelColor=555555" alt="Claude Code 钩子"></a>
  <a href="#钩子"><img src="https://img.shields.io/badge/HOOKS-CURSOR-000000?style=for-the-badge&labelColor=555555" alt="Cursor 钩子"></a>
  <br>
  <a href="README.md"><img src="https://img.shields.io/badge/DOCS-ENGLISH-1f6feb?style=for-the-badge&labelColor=555555" alt="English documentation"></a>
  <a href="CONTRIBUTING.md"><img src="https://img.shields.io/badge/PRS-WELCOME-8250df?style=for-the-badge&labelColor=555555" alt="欢迎贡献"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/LICENSE-MIT-2da44e?style=for-the-badge&labelColor=555555" alt="MIT 许可证"></a>
</p>

<p><a href="README.md">English</a> · 简体中文</p>

</div>

## 它解决什么问题

换一个 AI Agent、开一个新会话，或者上下文被压缩之后，Agent 就不记得项目了，你得从头再解释一遍。

Memory Harbor 在项目里放一个 `.harbor/` 目录，用 Markdown 和一个 JSON 文件保存项目的背景、当前状态、任务、决策、业务资料和代码导航。Agent 开工前读它，干完活用一条命令更新它。

- **纯文件**：没有服务，没有数据库，可以随代码一起提交到 git。
- **零依赖**：只需要 Node.js 18 以上和 Git。
- **按需读取**：Agent 先读索引，再只读需要的文件，不全量加载。
- **不挑 Agent**：Codex、Claude Code、Cursor 由钩子自动注入上下文；其他 Agent 按 `AGENTS.md` 里的规则读取。

## 目录

- [快速开始](#快速开始)
- [两种模式](#两种模式)
- [使用教程](#使用教程)：[新项目](#新项目) · [已有项目](#已有项目) · [日常使用](#日常使用) · [切换 Agent](#切换-agent) · [维护](#维护)
- [提示词速查](#提示词速查)
- [命令参考](#命令参考)
- [账本结构](#账本结构)
- [钩子](#钩子)
- [工作原理](#工作原理)
- [当前限制](#当前限制)

## 快速开始

在你的项目根目录执行：

```bash
npx github:IThuanghuaming/memory-harbor init --lang zh
```

然后：

1. 如果使用 Codex，在项目里打开 Codex 并执行 `/hooks`，信任项目钩子。不做这一步，钩子不会运行。
2. 对 Agent 说：**"根据 README 和代码填写 `.harbor/PROJECT.md`。"**
3. 把 `.harbor/` 和生成的 Agent 配置文件提交到 git（个人模式跳过这一步）。

之后正常和 Agent 对话即可。收工时说一句 **"保存一下交接记录"**。

完整步骤见[使用教程](#使用教程)。

## 两种模式

`init` 时用 `--mode` 选择。模式会被记住，以后重新执行 `init` 不用再传；想切换就带上另一个值再执行一次。

| | 团队模式 `--mode team`（默认） | 个人模式 `--mode personal` |
|---|---|---|
| 适合 | 自己的项目，或全员都用 | 别人的项目，或只有你在用 |
| 账本是否进 git | 提交，随仓库共享 | 不提交，只留在你的机器上 |
| 换机器 | 跟着仓库走 | 需要自己备份 |
| 多人保存后的合并冲突 | 会有 | 没有 |
| Claude Code 的文件 | `.claude/settings.json`、`CLAUDE.md` | `.claude/settings.local.json`、`CLAUDE.local.md` |

个人模式的细节：

- `.harbor/` 和 `init` 生成的 Agent 文件会被写进 `.git/info/exclude`。这个文件只在你本机生效，不会被提交；`.gitignore` 不会被改动。
- 已经被 git 跟踪的文件无法隐藏。如果项目里原本就有被跟踪的 `AGENTS.md`，规则块会显示为本地改动，提交时不要带上。
- git 不会备份账本，也不会把它带到另一台机器；`git clean -fdx` 会把它删掉。

## 使用教程

前提：Node.js 18 以上、Git。所有命令都在项目根目录执行。

### 新项目

**1. 初始化**

```bash
npx github:IThuanghuaming/memory-harbor init --lang zh --agents codex
```

`--agents` 只写你用的 Agent。不带这个参数会把 Codex、Claude Code、Cursor 三个的钩子都装上。

**2. 信任钩子（仅 Codex）**

在项目里打开 Codex，执行一次 `/hooks`。

**3. 告诉 Agent 这个项目是什么**

新项目没有多少代码可读，背景要由你来说：

> 这个项目是 ××，给 ×× 用，目标是 ××，技术栈打算用 ××。把这些写进项目概况，并把第一批任务列进任务列表。

**4. 提交**

```bash
git add .harbor AGENTS.md .codex
git commit -m "Add Memory Harbor ledger"
```

### 已有项目

**1. 初始化**

```bash
# 团队共享
npx github:IThuanghuaming/memory-harbor init --lang zh --agents codex

# 只给自己用
npx github:IThuanghuaming/memory-harbor init --lang zh --agents codex --mode personal
```

已有的 `AGENTS.md`、`.claude/settings.json` 等文件不会被覆盖，只会追加内容。

**2. 信任钩子（仅 Codex）**

执行 `/hooks`。

**3. 分四轮让 Agent 建立背景**

代码里有的信息 Agent 能自己读出来；代码里没有的（为什么做、给谁用、口头约定、排期）只能由你告诉它。大项目建议按模块一个个来。

第一轮，项目概况和代码导航：

> 通读 README、依赖清单、目录结构和最近 30 条 git 提交，填写项目概况，并把主要模块的代码位置记入 MAP。读不出来的地方写"待确认"，不要猜。

第二轮，当前进度（主要靠你说）：

> 我目前在做 ××，已经完成 ××，接下来要做 ××，卡在 ××。结合 git 分支和代码里的 TODO，整理成当前状态和任务列表并保存。

第三轮，业务信息：

> 从代码和文档里整理业务术语、业务规则、数据模型、业务流程、角色权限、外部系统对接。先列成清单给我看，每条注明出自哪个文件、是代码里明确写的还是你推断的。我确认后再保存。

第四轮，补代码里没有的：

> 关于这个项目的背景和业务，你还有哪些不清楚的？向我提问，一次最多 5 个，我回答后你记录下来。

**4. 认真看第三轮的清单**

账本里的内容以后会被当作事实使用，错的规则比没有规则更糟。历史决策也一样：你知道原因的才让它记。

### 日常使用

**开工**

正常开新会话，说：

> 接着上次的继续做。

Agent 会先用几行告诉你项目在做什么、下一步是什么。如果它提示"上次保存后有 N 个文件改动"，说明上次有工作没保存，或者你拉取了别人的改动，让它先对照 git 核实。

**工作中**

Agent 会在这些时刻自己保存：完成一个任务、做了技术决策、得知业务规则（会先向你确认）、发现值得记入导航的代码位置。你也可以随时让它记：

> 把这个决定记下来：用 ××，不用 ××，原因是 ××。

> 把这条业务规则记到 harbor：××。

> 把这份会议纪要里的规则和决策整理进 harbor，先列给我确认。

**收工**

对话结束时不会自动保存。养成习惯说一句：

> 保存一下交接记录。

**随时检查**

```bash
node .harbor/bin/harbor.mjs status
```

它显示上次保存的时间和记录者，以及保存之后有没有文件改动。

### 切换 Agent

不需要额外操作。新 Agent 打开项目后，有钩子的会自动收到状态，没钩子的按 `AGENTS.md` 规则去读 `.harbor/`。

换之前可以让当前 Agent 把交接写清楚：

> 我要换一个 Agent 继续，保存交接记录，写清楚停在哪里和确切的下一步。

没有钩子的 Agent（Devin、Antigravity 等）如果开工时没提项目状态，说一句：

> 先读 `.harbor/INDEX.md` 和 `.harbor/STATE.md`，再继续。

### 维护

**升级**

项目里的脚本副本不会自动更新。在项目根目录重新执行 `init`，并带上原来的 `--agents`：

```bash
npx github:IThuanghuaming/memory-harbor init --agents codex
node .harbor/bin/harbor.mjs --version
```

账本内容不会被改动，只更新规则块、钩子和脚本。语言和模式会沿用，`--agents` 不会被记住。钩子定义变了的话，Codex 需要重新执行 `/hooks`。

**改错**

| 文件 | 怎么改 |
|---|---|
| `STATE.md`、`TASKS.md`、`MAP.md`、`PROJECT.md`、`domain/` | 直接编辑，或让 Agent 重新保存 |
| `JOURNAL.md`、`DECISIONS.md` | 不改旧条目。决策变了就新增一条，说明推翻了哪条 |

**保持精简**

日志超过 20 条、已完成任务超过 30 条时，旧的会自动移到 `.harbor/archive/`。`STATE.md` 每次开工都会被读取，过时的内容要及时清掉：

> 整理一下当前状态，去掉过时的进展和已经解决的阻塞。

> 对照代码检查 MAP 和业务资料，有没有已经不对的。

**排查问题**

| 现象 | 检查 |
|---|---|
| Agent 开工时没提项目状态 | Codex 是否执行过 `/hooks`；是否在项目根目录启动的 Agent |
| 钩子疑似没执行 | 看 `.harbor/tmp/hook.log` 有没有报错 |
| Agent 不主动保存 | 直接说"保存一下交接记录" |
| `status` 报错 | 按提示重新执行 `init` |

**合并冲突（团队模式）**

两个人或两条分支各自保存后再合并，`.harbor/` 下的文件会冲突，任务和决策的编号也可能重复。对 Agent 说：

> 解决 `.harbor/` 的合并冲突，两边条目都保留，重复的编号重新编，然后保存一次。

**卸载**

没有卸载命令，手动删除：

1. `.harbor/` 目录。
2. `AGENTS.md`、`CLAUDE.md`、`CLAUDE.local.md` 里 `harbor:begin` 到 `harbor:end` 之间的那一段。
3. `.codex/hooks.json`、`.claude/settings.json`、`.claude/settings.local.json`、`.cursor/hooks.json` 里命令含 `harbor.mjs` 的钩子条目。
4. 个人模式下，`.git/info/exclude` 里 `harbor:begin` 到 `harbor:end` 之间的那一段。

## 提示词速查

你不需要记文件路径，Agent 知道账本在哪。

| 场景 | 对 Agent 说 |
|---|---|
| 开工 | 接着上次的继续做。 |
| 了解进度 | 这个项目现在做到哪了？下一步是什么？ |
| 填写概况 | 根据 README 和代码填写项目概况，读不出来的写"待确认"。 |
| 加任务 | 加个任务：××。 |
| 记决策 | 把这个决定记下来：用 ××，不用 ××，原因是 ××。 |
| 记业务规则 | 把这条业务规则记到 harbor：××。 |
| 导入材料 | 把这份文档里的规则和决策整理进 harbor，先列给我确认。 |
| 找代码 | ×× 功能的代码在哪？先查 MAP。 |
| 让它提问 | 关于项目背景你还有哪些不清楚的？一次最多问 5 个。 |
| 收工 | 保存一下交接记录。 |
| 换 Agent 前 | 保存交接记录，写清楚停在哪里和确切的下一步。 |
| 整理 | 整理一下当前状态，去掉过时的内容。 |
| 核对 | 对照代码检查 MAP 和业务资料，有没有已经不对的。 |
| 合并冲突 | 解决 `.harbor/` 的合并冲突，两边条目都保留，重复的编号重新编，然后保存一次。 |

## 命令参考

### init

```bash
npx github:IThuanghuaming/memory-harbor init [选项]
```

可以随时重复执行。它只更新规则块、钩子和脚本，不会覆盖账本里已有的内容。

| 选项 | 作用 |
|---|---|
| `--lang en\|zh` | 标题和规则的语言，默认 `en`。账本创建后固定。 |
| `--mode team\|personal` | `team`（默认）用于提交到 git 与团队共享；`personal` 让账本不进 git，见[两种模式](#两种模式)。 |
| `--agents codex,claude,cursor\|none` | 给哪些 Agent 登记钩子，默认三个都登记。 |
| `--domain rules,roles,...` | 预先创建指定的业务文件，而不是等首次写入。 |

### save

Agent 保存时会写一个 JSON 文件，再执行一条命令：

```bash
node .harbor/bin/harbor.mjs save --file .harbor/tmp/save.json
```

```json
{
  "agent": "codex",
  "summary": "完成登录接口，开始做 token 刷新",
  "changes": ["src/auth/login.ts"],
  "leftOff": "refresh() 已写完，还没接到请求拦截器",
  "state": { "focus": "token 刷新", "next": ["把 refresh() 接到请求拦截器"] },
  "tasks": { "add": [{ "title": "补充错误提示" }], "start": ["T-003"], "done": ["T-002"] },
  "decisions": [{ "title": "token 存储方式", "decision": "存 httpOnly cookie", "why": "避免脚本读取", "rejected": "localStorage" }],
  "map": [{ "feature": "登录", "files": ["src/auth/login.ts"], "symbols": ["login()"] }],
  "domain": [{ "category": "rules", "title": "登录失败锁定", "content": "连续失败 5 次锁定 15 分钟" }]
}
```

只有 `summary` 必填，没变化的部分可以不写。输入有任何错误就整体失败，不会写入一半。完整格式见 `node .harbor/bin/harbor.mjs save --help`。

你也可以不写 JSON，直接手动保存：

```bash
node .harbor/bin/harbor.mjs save --summary "修复登录 bug" --next "补测试" --done T-002
```

| 参数 | 含义 | 可重复 |
|---|---|---|
| `--summary` | 这次做了什么（必填） | 否 |
| `--left-off` | 停在哪里 | 否 |
| `--focus` | 当前焦点 | 否 |
| `--progress` | 已完成的进展 | 是 |
| `--next` | 下一步 | 是 |
| `--blocker` | 阻塞或待确认事项 | 是 |
| `--add-task` | 新增任务 | 是 |
| `--start`、`--done` | 按编号开始或完成任务，如 `T-003` | 是 |
| `--changes a,b` | 改动的文件 | 否 |
| `--agent` | 记录者名字 | 否 |

### status

```bash
node .harbor/bin/harbor.mjs status
```

打印 Agent 在会话开始时收到的同一份摘要：当前状态、进行中的任务、最近一条交接记录，以及上次保存后有哪些文件改动。

## 账本结构

```
your-project/
├── AGENTS.md              # 一段受管理的规则块，所有 Agent 的入口
├── CLAUDE.md              # 引用 AGENTS.md（仅当启用 claude 时）
├── .codex/hooks.json      # 钩子配置，每个 Agent 一个文件
├── .claude/settings.json
├── .cursor/hooks.json
└── .harbor/
    ├── INDEX.md           # 路由表：什么问题读哪个文件
    ├── PROJECT.md         # 背景、目的、功能、技术栈、常用命令、约定
    ├── STATE.md           # 当前焦点、进展、下一步、阻塞
    ├── TASKS.md           # 进行中 / 待办 / 已完成，带编号如 T-003
    ├── DECISIONS.md       # 技术决策及原因，新的在上
    ├── JOURNAL.md         # 每次保存一条交接记录，新的在上
    ├── MAP.md             # 功能或模块 → 文件、关键符号
    ├── manifest.json      # 命令使用的元数据
    ├── domain/            # 业务资料，首次写入时创建
    ├── archive/           # 归档的旧日志和已完成任务
    ├── bin/harbor.mjs     # 钩子和 Agent 调用的脚本
    └── tmp/               # 临时文件，不进 git
```

### 各文件如何更新

| 文件 | 方式 |
|---|---|
| `STATE.md` | 覆盖：给了哪一节就改哪一节，其余保留 |
| `TASKS.md` | 任务按编号在三栏之间移动 |
| `DECISIONS.md`、`JOURNAL.md` | 只追加，新的在最上面 |
| `MAP.md` | 按功能名更新，没有则新增一行 |
| `domain/*.md` | 按标题更新，没有则新增一节 |
| `PROJECT.md` | 不走命令，由 Agent 或你直接编辑 |

### 业务资料类别

| 类别 | 内容 |
|---|---|
| `glossary` | 术语：词、含义、代码里对应的名字 |
| `rules` | 业务规则：必须遵守的逻辑、约束、计算口径 |
| `data-models` | 数据模型：核心实体、字段含义、实体关系 |
| `workflows` | 业务流程：步骤、状态流转、触发条件 |
| `roles` | 角色与权限：谁能做什么 |
| `integrations` | 外部系统对接：对接对象、接口、数据流向、注意事项 |

也可以使用自定义类别名。某个类别的文件在第一次写入时才出现，并自动登记到 `INDEX.md`。

## 钩子

钩子是 Agent 工具自带的机制：在配置文件里登记"某事件发生时自动执行某条命令"。它由工具触发，不经过模型判断。

| 事件 | 脚本做什么 |
|---|---|
| 会话开始 | 向 Agent 的上下文注入 `STATE.md`、进行中的任务、最近一条交接记录，并在上次保存后有文件改动时发出警告。如果是压缩之后触发的，还会要求 Agent 立即保存。 |
| 压缩前 | 往 `JOURNAL.md` 追加一条自动快照，列出上次保存后改动的文件。在 Claude Code 上还会指示压缩摘要应保留哪些内容。 |

自动快照是脚本不经过模型、只靠 git 得到的事实，标注为"未经确认"。它只在有未保存的改动时才写，同一状态不会重复写。

| Agent | 会话开始 | 压缩前 | 备注 |
|---|---|---|---|
| Codex | 支持 | 快照 | 需执行一次 `/hooks` 信任项目钩子 |
| Claude Code | 支持 | 快照，并指示摘要保留内容 | |
| Cursor | 支持 | 快照 | 它的压缩前事件只能旁观 |
| 其他（Devin、Antigravity 等） | 无 | 无 | 只靠 `AGENTS.md` 规则 |

钩子出错时不会影响 Agent 会话，只在 `.harbor/tmp/hook.log` 留一行日志。

钩子格式按各 Agent 的官方文档实现，有自动化测试，但尚未在真实的 Codex、Claude Code、Cursor 会话里验证。

## 工作原理

分三层，从通用到增强：

| 层 | 内容 | 适用范围 |
|---|---|---|
| 规则层 | `AGENTS.md` 规则块：何时读、何时存、怎么存 | 所有 Agent |
| 命令层 | `harbor.mjs`：落盘、编号、时间戳、归档、过期检测 | 所有 Agent |
| 钩子层 | 会话开始、压缩前，由工具自动触发 | Codex、Claude Code、Cursor |

几个关键设计：

- **Agent 写内容，命令负责落盘。** Agent 只提供一段 JSON，命令决定写到哪个文件的哪个位置。不同 Agent 写出的格式一致，也不会误改历史记录。
- **先校验后写入。** 输入有任何错误就整体失败，不会写入一半。
- **脚本随项目走。** `init` 把脚本复制到 `.harbor/bin/`，同事克隆仓库后无需安装即可使用。
- **过期检测比较文件内容。** 把已保存过的工作提交到 git 不会报警；只有文件真的又变了才提示，并列出具体文件。
- **体积有上限。** 日志超过 20 条、已完成任务超过 30 条时，旧的自动移入 `archive/`。

## 当前限制

- 对话结束时不会自动保存。保存是否发生，取决于 Agent 是否遵守规则。
- 无钩子的 Agent 是否读取和保存，取决于它是否遵守 `AGENTS.md` 规则。
- Codex 和 Cursor 的钩子命令使用相对路径，需要在项目根目录启动 Agent。
- 团队模式下，多人同时保存可能产生 git 合并冲突和重复编号，目前没有专门处理。
- 个人模式下，同一个 git 仓库里只能有一个账本被自动隐藏；第二个账本会覆盖第一个的忽略条目。
- 工具更新后，各项目里的脚本副本不会自动升级，需要在项目里重新执行一次 `init`。

## 参与贡献

欢迎提交问题和改进，见 [CONTRIBUTING.md](CONTRIBUTING.md)。运行测试：

```bash
npm test
```

全部功能在单个无依赖文件 `bin/harbor.mjs` 里。

## 许可证

[MIT](LICENSE)

## 致谢

账本的思路借鉴了 Anas Nafees 的 [Continuum](https://github.com/AnasNafees1802/continuum) 和 Cline 的 Memory Bank 约定。
