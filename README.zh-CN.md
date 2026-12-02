# Memory Harbor

<img src="icon.png" alt="Memory Harbor 灯塔与海浪图标" width="128">

**从上次停下的地方继续。**

[English](README.md) | 简体中文

Memory Harbor 在每个项目里放一个 `.harbor/` 目录，用 Markdown 和一个 JSON 文件保存项目的背景、当前状态、任务、决策、业务资料和代码导航。任何 AI 编码 Agent 开工前读它，干完活用一条命令更新它。换 Agent、换会话、换机器都能接着干，不用重新解释项目。

- **纯文件**：没有服务，没有数据库，随代码一起提交到 git。
- **零依赖**：只需要 Node.js 18 以上和 Git。
- **按需读取**：Agent 先读索引，再只读需要的文件，不全量加载。

## 快速开始

在你的项目根目录执行：

```bash
npx github:IThuanghuaming/memory-harbor init --lang zh   # 中文账本
npx github:IThuanghuaming/memory-harbor init             # 英文账本
```

然后：

1. 如果使用 Codex，在项目里打开 Codex 并执行 `/hooks`，信任项目钩子。
2. 让 Agent 填写 `.harbor/PROJECT.md`。
3. 把 `.harbor/` 和生成的 Agent 配置文件提交到 git。

`init` 可以随时重复执行。它只更新规则块、钩子和脚本，不会覆盖账本里已有的内容。

| 选项 | 作用 |
|---|---|
| `--lang en\|zh` | 标题和规则的语言，默认 `en`。账本创建后固定。 |
| `--agents codex,claude,cursor\|none` | 给哪些 Agent 登记钩子，默认三个都登记。 |
| `--domain rules,roles,...` | 预先创建指定的业务文件，而不是等首次写入。 |

## 生成的结构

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

## 架构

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

## 日常使用

### 保存是 Agent 的工作

`AGENTS.md` 里的规则要求 Agent 在以下时刻自己保存，不需要你下命令：

- 完成一个任务；
- 做了技术决策；
- 得知新的业务规则、术语或流程（会先向你确认）；
- 发现或新增了值得记入导航的代码位置；
- 你要结束会话或切换 Agent；
- 上下文刚被压缩。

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

只有 `summary` 必填，没变化的部分可以不写。完整格式见 `node .harbor/bin/harbor.mjs save --help`。

保存是否发生取决于 Agent 是否遵守规则。如果它没有主动保存，对它说一句"保存一下交接记录"即可。

### 你可以手动做的事

```bash
# 查看当前接续摘要，以及上次保存后有哪些文件改动
node .harbor/bin/harbor.mjs status

# 不写 JSON，直接保存
node .harbor/bin/harbor.mjs save --summary "修复登录 bug" --next "补测试" --done T-002
```

手动保存可用的参数：`--summary`、`--left-off`、`--focus`、`--progress`、`--next`、`--blocker`、`--add-task`、`--start`、`--done`、`--changes a,b`、`--agent 名字`。其中 `--progress`、`--next`、`--blocker`、`--add-task`、`--start`、`--done` 可以重复写多次。

所有文件也可以直接用编辑器修改。

### 切换 Agent

不需要额外操作。新 Agent 打开项目后，有钩子的会自动收到状态，没钩子的按 `AGENTS.md` 规则去读 `.harbor/`。如果上一个会话没保存就断了，新 Agent 会看到"上次保存后有 N 个文件改动"的警告和文件列表，据此核对 git 后再继续。

## 钩子

钩子是 Agent 工具自带的机制：在配置文件里登记"某事件发生时自动执行某条命令"。它由工具触发，不经过模型判断，所以一定会执行。

| 事件 | 脚本做什么 |
|---|---|
| 会话开始 | 向 Agent 的上下文注入 `STATE.md`、进行中的任务、最近一条交接记录，并在上次保存后有文件改动时发出警告。如果是压缩之后触发的，还会要求 Agent 立即保存。 |
| 压缩前 | 往 `JOURNAL.md` 追加一条自动快照，列出上次保存后改动的文件。在 Claude Code 上还会指示压缩摘要应保留哪些内容。 |

自动快照是脚本不经过模型、只靠 git 得到的事实，标注为"未经确认"。它只在有未保存的改动时才写，同一状态不会重复写。

压缩分前后两步的原因：压缩前的事件不能向正在工作的 Agent 传话，那一刻只能由脚本记录事实；压缩后的会话开始事件可以传话，这时才要求 Agent 补写正式交接。

| Agent | 会话开始 | 压缩前 | 备注 |
|---|---|---|---|
| Codex | 支持 | 快照 | 需执行一次 `/hooks` 信任项目钩子 |
| Claude Code | 支持 | 快照，并指示摘要保留内容 | |
| Cursor | 支持 | 快照 | 它的压缩前事件只能旁观 |
| 其他（Antigravity 等） | 无 | 无 | 只靠 `AGENTS.md` 规则 |

钩子出错时不会影响 Agent 会话，只在 `.harbor/tmp/hook.log` 留一行日志。

钩子格式按各 Agent 的官方文档实现，有自动化测试，但尚未在真实的 Codex、Claude Code、Cursor 会话里验证。

## 当前限制

- 无钩子的 Agent 是否读取和保存，取决于它是否遵守 `AGENTS.md` 规则。
- Codex 和 Cursor 的钩子命令使用相对路径，需要在项目根目录启动 Agent。
- 多人同时保存可能产生 git 合并冲突，目前没有专门处理。
- 工具更新后，各项目里的脚本副本不会自动升级，需要在项目里重新执行一次 `init`。

## 开发

```bash
npm test
```

全部功能在单个无依赖文件 `bin/harbor.mjs` 里。

## 致谢

账本的思路借鉴了 Anas Nafees 的 [Continuum](https://github.com/AnasNafees1802/continuum) 和 Cline 的 Memory Bank 约定。
