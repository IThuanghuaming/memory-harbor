<div align="center">

<img src="icon.png" alt="Memory Harbor lighthouse and wave icon" width="160">

<h1>Memory Harbor</h1>

<p><b>Pick up where you left off.</b></p>

<p>Keep a project's background, progress, decisions and domain knowledge in the repository,<br>so any AI coding agent can continue where the last one stopped.</p>

<p>
  <a href="#quick-start"><img src="https://img.shields.io/badge/NODE-18%2B-000000?style=for-the-badge&labelColor=555555&logo=nodedotjs&logoColor=white" alt="Node 18+"></a>
  <a href="package.json"><img src="https://img.shields.io/badge/DEPENDENCIES-0-000000?style=for-the-badge&labelColor=555555" alt="Zero dependencies"></a>
  <a href="#hooks"><img src="https://img.shields.io/badge/HOOKS-CODEX-000000?style=for-the-badge&labelColor=555555" alt="Codex hooks"></a>
  <a href="#hooks"><img src="https://img.shields.io/badge/HOOKS-CLAUDE%20CODE-000000?style=for-the-badge&labelColor=555555" alt="Claude Code hooks"></a>
  <a href="#hooks"><img src="https://img.shields.io/badge/HOOKS-CURSOR-000000?style=for-the-badge&labelColor=555555" alt="Cursor hooks"></a>
  <br>
  <a href="README.zh-CN.md"><img src="https://img.shields.io/badge/DOCS-%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-1f6feb?style=for-the-badge&labelColor=555555" alt="简体中文文档"></a>
  <a href="CONTRIBUTING.md"><img src="https://img.shields.io/badge/PRS-WELCOME-8250df?style=for-the-badge&labelColor=555555" alt="Pull requests welcome"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/LICENSE-MIT-2da44e?style=for-the-badge&labelColor=555555" alt="MIT license"></a>
</p>

<p>English · <a href="README.zh-CN.md">简体中文</a></p>

</div>

## The problem it solves

Switch to another AI agent, open a new session, or let the context get compacted, and the agent no longer knows the project. You explain it all over again.

Memory Harbor puts a `.harbor/` folder in the project and keeps the background, current state, tasks, decisions, domain knowledge and a code map there, as Markdown plus one JSON file. An agent reads it before working and updates it with one command.

- **Plain files.** No service and no database. The ledger can be committed with your code.
- **No dependencies.** It needs only Node.js 18+ and Git.
- **Read on demand.** An agent reads the index first, then only the files it needs.
- **Any agent.** Codex, Claude Code and Cursor get the context through hooks. Other agents follow the rules in `AGENTS.md`.

## Contents

- [Quick start](#quick-start)
- [Two modes](#two-modes)
- [Tutorial](#tutorial): [New project](#new-project) · [Existing project](#existing-project) · [Daily use](#daily-use) · [Switching agents](#switching-agents) · [Maintenance](#maintenance)
- [Prompt cheat sheet](#prompt-cheat-sheet)
- [Command reference](#command-reference)
- [Ledger layout](#ledger-layout)
- [Hooks](#hooks)
- [How it works](#how-it-works)
- [Current limitations](#current-limitations)

## Quick start

Run this in the root of your project:

```bash
npx github:IThuanghuaming/memory-harbor init            # English ledger
npx github:IThuanghuaming/memory-harbor init --lang zh  # Chinese ledger
```

Then:

1. If you use Codex, open it in the project and run `/hooks` to trust the project hooks. They do not run until you do.
2. Tell your agent: **"Fill in `.harbor/PROJECT.md` from the README and the code."**
3. Commit `.harbor/` and the agent files `init` created (skip this in personal mode).

After that, work with your agent as usual. Before you stop, say **"Save a handoff."**

The [tutorial](#tutorial) has the full steps.

## Two modes

Choose with `--mode` when you run `init`. The mode is remembered, so later runs do not need the option; pass the other value to switch.

| | Team mode `--mode team` (default) | Personal mode `--mode personal` |
|---|---|---|
| Good for | Your own project, or a team that all uses it | Someone else's project, or when only you use it |
| Ledger in git | Committed and shared | Not committed; it stays on your machine |
| Another machine | Comes with the repository | You back it up yourself |
| Merge conflicts after several people save | Possible | None |
| Claude Code files | `.claude/settings.json`, `CLAUDE.md` | `.claude/settings.local.json`, `CLAUDE.local.md` |

Personal mode in detail:

- `.harbor/` and the agent files `init` created are listed in `.git/info/exclude`, which is local to your clone and never committed. `.gitignore` is not touched.
- Files git already tracks cannot be hidden. If the project has a tracked `AGENTS.md`, the rules block shows up as a local change; leave it out of your commits.
- Git does not back up the ledger or carry it to another machine, and `git clean -fdx` deletes it.

## Tutorial

You need Node.js 18+ and Git. Run every command in the project root.

### New project

**1. Initialize**

```bash
npx github:IThuanghuaming/memory-harbor init --agents codex
```

List only the agents you use in `--agents`. Without it, hooks are installed for Codex, Claude Code and Cursor.

**2. Trust the hooks (Codex only)**

Open Codex in the project and run `/hooks` once.

**3. Tell the agent what the project is**

A new project has little code to read, so the background comes from you:

> This project is ..., for ..., and the goal is .... I plan to build it with .... Write this into the project overview and add the first tasks to the task list.

**4. Commit**

```bash
git add .harbor AGENTS.md .codex
git commit -m "Add Memory Harbor ledger"
```

### Existing project

**1. Initialize**

```bash
# Shared with the team
npx github:IThuanghuaming/memory-harbor init --agents codex

# Only for you
npx github:IThuanghuaming/memory-harbor init --agents codex --mode personal
```

Existing files such as `AGENTS.md` and `.claude/settings.json` are kept; `init` only adds to them.

**2. Trust the hooks (Codex only)**

Run `/hooks`.

**3. Build the background in four rounds**

An agent can read what is in the code. What is not in the code (why the project exists, who it is for, verbal agreements, deadlines) has to come from you. In a large project, go module by module.

Round 1, overview and code map:

> Read the README, the dependency manifests, the directory layout and the last 30 git commits. Fill in the project overview and record where the main modules live in the code map. Where you cannot tell, write "to be confirmed" instead of guessing.

Round 2, current progress (mostly from you):

> I am working on .... Done so far: .... Next: .... Blocked on: .... Combine this with the git branches and the TODOs in the code, then save it as the current state and the task list.

Round 3, domain knowledge:

> From the code and docs, collect the business terms, business rules, data models, workflows, roles and permissions, and external integrations. Show me the list first. For each item, give the file it comes from and say whether the code states it or you inferred it. Save only after I confirm.

Round 4, what the code does not say:

> What is still unclear to you about this project's background and business? Ask me, at most 5 questions at a time, and record my answers.

**4. Review the round 3 list carefully**

Whatever is in the ledger is treated as fact later, and a wrong rule is worse than a missing one. The same goes for past decisions: record only the ones whose reason you know.

### Daily use

**Starting**

Open a new session as usual and say:

> Continue from where we left off.

The agent first tells you in a few lines what the project is working on and what comes next. If it reports "N file(s) changed since the last save", work from last time was not saved, or you pulled someone else's changes. Have it check git before going on.

**While working**

The agent saves on its own after it finishes a task, makes a technical decision, learns a business rule (it confirms with you first) or finds a code location worth mapping. You can also tell it what to record:

> Record this decision: we use ..., not ..., because ....

> Record this business rule in harbor: ....

> Extract the rules and decisions from these meeting notes into harbor. Show me the list first.

**Stopping**

Nothing is saved automatically when a conversation ends. Make it a habit to say:

> Save a handoff.

**Checking at any time**

```bash
node .harbor/bin/harbor.mjs status
```

It shows when the last save happened, who made it, and whether files changed since.

### Switching agents

Nothing extra is needed. An agent with hooks receives the state when its session starts. An agent without hooks follows the rules in `AGENTS.md` and reads `.harbor/`.

Before you switch, you can ask the current agent for a clear handoff:

> I am switching to another agent. Save a handoff that says exactly where you stopped and what the next step is.

If an agent without hooks (Devin, Antigravity and others) starts without mentioning the project state, say:

> Read `.harbor/INDEX.md` and `.harbor/STATE.md` first, then continue.

### Maintenance

**Upgrading**

The copy of the script inside a project does not update itself. Run `init` again in the project root, with the same `--agents` as before:

```bash
npx github:IThuanghuaming/memory-harbor init --agents codex
node .harbor/bin/harbor.mjs --version
```

The ledger is left alone; only the rules block, the hooks and the script are updated. The language and the mode carry over, but `--agents` is not remembered. If a hook definition changed, Codex needs `/hooks` again.

**Fixing mistakes**

| File | How to fix it |
|---|---|
| `STATE.md`, `TASKS.md`, `MAP.md`, `PROJECT.md`, `domain/` | Edit the file, or have the agent save again |
| `JOURNAL.md`, `DECISIONS.md` | Leave old entries alone. When a decision changes, add a new one that says which it replaces |

**Keeping it lean**

When the journal passes 20 entries or the done list passes 30 tasks, the oldest move to `.harbor/archive/`. `STATE.md` is read at the start of every session, so clear out what is stale:

> Tidy the current state. Remove outdated progress and blockers that are resolved.

> Check the code map and the domain files against the code. Is anything no longer true?

**Troubleshooting**

| Symptom | Check |
|---|---|
| The agent starts without mentioning the project state | Did you run `/hooks` in Codex? Was the agent started in the project root? |
| A hook does not seem to run | Look for errors in `.harbor/tmp/hook.log` |
| The agent does not save on its own | Say "Save a handoff" |
| `status` fails | Run `init` again as the message says |

**Merge conflicts (team mode)**

When two people or two branches each save and then merge, the files under `.harbor/` conflict, and task and decision ids can repeat. Tell the agent:

> Resolve the merge conflicts in `.harbor/`. Keep the entries from both sides, renumber duplicate ids, then save once.

**Uninstalling**

There is no uninstall command. Remove these by hand:

1. The `.harbor/` folder.
2. The part between `harbor:begin` and `harbor:end` in `AGENTS.md`, `CLAUDE.md` and `CLAUDE.local.md`.
3. The hook entries whose command contains `harbor.mjs` in `.codex/hooks.json`, `.claude/settings.json`, `.claude/settings.local.json` and `.cursor/hooks.json`.
4. In personal mode, the part between `harbor:begin` and `harbor:end` in `.git/info/exclude`.

## Prompt cheat sheet

You do not need to remember file paths. The agent knows where the ledger is.

| When | Say to the agent |
|---|---|
| Starting | Continue from where we left off. |
| Checking progress | Where is this project now, and what is the next step? |
| Filling in the overview | Fill in the project overview from the README and the code. Write "to be confirmed" where you cannot tell. |
| Adding a task | Add a task: .... |
| Recording a decision | Record this decision: we use ..., not ..., because .... |
| Recording a business rule | Record this business rule in harbor: .... |
| Importing material | Extract the rules and decisions from this document into harbor. Show me the list first. |
| Finding code | Where is the code for ...? Check the code map first. |
| Letting it ask | What is still unclear to you about the project background? Ask at most 5 questions at a time. |
| Stopping | Save a handoff. |
| Before switching agents | Save a handoff that says exactly where you stopped and what the next step is. |
| Tidying | Tidy the current state and remove what is outdated. |
| Auditing | Check the code map and the domain files against the code. Is anything no longer true? |
| Merge conflicts | Resolve the merge conflicts in `.harbor/`. Keep the entries from both sides, renumber duplicate ids, then save once. |

## Command reference

### init

```bash
npx github:IThuanghuaming/memory-harbor init [options]
```

`init` can be run again at any time. It updates the rules block, the hooks and the script, and never overwrites what is already in the ledger.

| Option | Meaning |
|---|---|
| `--lang en\|zh` | Language of headings and rules. Default `en`. Fixed once the ledger exists. |
| `--mode team\|personal` | `team` (default) is meant to be committed and shared. `personal` keeps the ledger out of git, see [Two modes](#two-modes). |
| `--agents codex,claude,cursor\|none` | Which agents get hooks. Default: all three. |
| `--domain rules,roles,...` | Create these domain files up front instead of on first use. |

### save

To save, the agent writes a JSON file and runs one command:

```bash
node .harbor/bin/harbor.mjs save --file .harbor/tmp/save.json
```

```json
{
  "agent": "codex",
  "summary": "Built the login endpoint, started token refresh",
  "changes": ["src/auth/login.ts"],
  "leftOff": "refresh() is written but not wired into the request interceptor",
  "state": { "focus": "Token refresh", "next": ["Wire refresh() into the interceptor"] },
  "tasks": { "add": [{ "title": "Show login errors" }], "start": ["T-003"], "done": ["T-002"] },
  "decisions": [{ "title": "Token storage", "decision": "httpOnly cookie", "why": "No script access", "rejected": "localStorage" }],
  "map": [{ "feature": "Login", "files": ["src/auth/login.ts"], "symbols": ["login()"] }],
  "domain": [{ "category": "rules", "title": "Lockout", "content": "5 failed logins lock the account for 15 minutes" }]
}
```

Only `summary` is required; leave out what did not change. The command adds timestamps and ids, writes each part to the right file, archives old entries and records the Git state. Invalid input fails without changing anything. Run `node .harbor/bin/harbor.mjs save --help` for the full format.

You can also save by hand without JSON:

```bash
node .harbor/bin/harbor.mjs save --summary "Fixed the login bug" --next "Add a test" --done T-002
```

| Flag | Meaning | Repeatable |
|---|---|---|
| `--summary` | What this session did (required) | No |
| `--left-off` | The exact point where work stopped | No |
| `--focus` | The one thing being worked on | No |
| `--progress` | What is done | Yes |
| `--next` | Next action | Yes |
| `--blocker` | Anything stuck or waiting on you | Yes |
| `--add-task` | A new task | Yes |
| `--start`, `--done` | Start or finish a task by id, such as `T-003` | Yes |
| `--changes a,b` | Files that changed | No |
| `--agent` | Who is recording | No |

### status

```bash
node .harbor/bin/harbor.mjs status
```

Prints the same briefing an agent gets at session start: the current state, tasks in progress, the latest handoff, and the files that changed since the last save.

## Ledger layout

```
your-project/
├── AGENTS.md              # a managed block with the rules every agent follows
├── CLAUDE.md              # imports AGENTS.md (only with the claude agent)
├── .codex/hooks.json      # hooks, one file per agent
├── .claude/settings.json
├── .cursor/hooks.json
└── .harbor/
    ├── INDEX.md           # routing table: which file answers which question
    ├── PROJECT.md         # background, goals, features, tech stack, commands
    ├── STATE.md           # current focus, progress, next steps, blockers
    ├── TASKS.md           # in progress / backlog / done, with ids like T-003
    ├── DECISIONS.md       # technical decisions and why, newest first
    ├── JOURNAL.md         # one handoff entry per save, newest first
    ├── MAP.md             # feature or module -> files and key symbols
    ├── manifest.json      # metadata used by the commands
    ├── domain/            # business knowledge, created on first use
    ├── archive/           # older journal entries and done tasks
    ├── bin/harbor.mjs     # the script the hooks and agents call
    └── tmp/               # temporary files, ignored by git
```

### How each file is updated

| File | How |
|---|---|
| `STATE.md` | Overwritten section by section; sections you did not send are kept |
| `TASKS.md` | Tasks move between the three lists by id |
| `DECISIONS.md`, `JOURNAL.md` | Append only, newest first |
| `MAP.md` | Updated by feature name, or a new row is added |
| `domain/*.md` | Updated by title, or a new section is added |
| `PROJECT.md` | Not written by the command; you or the agent edit it directly |

### Domain categories

| Category | What goes in it |
|---|---|
| `glossary` | Terms: the word, its meaning, its name in the code |
| `rules` | Business rules: logic, constraints and calculations that must hold |
| `data-models` | Data models: core entities, field meanings, relationships |
| `workflows` | Workflows: steps, state transitions, triggers |
| `roles` | Roles and permissions: who can do what |
| `integrations` | External systems: what is connected, interfaces, data flow, caveats |

You can also use your own category name. A domain file appears, and is listed in `INDEX.md`, the first time something is saved to it.

## Hooks

A hook is a feature of the agent tool itself: a config file says "when this event happens, run this command". The tool triggers it; the model does not decide.

| Event | What the script does |
|---|---|
| Session start | Injects `STATE.md`, tasks in progress and the latest handoff, and warns when files changed since the last save. After a compaction it also asks the agent to save right away. |
| Before compaction | Appends an automatic snapshot to `JOURNAL.md` listing the files changed since the last save. On Claude Code it also tells the summary what to preserve. |

The automatic snapshot holds only facts the script can get from git without the model, and is labeled "unverified". It is written only when there are unsaved changes, and only once per state.

| Agent | Session start | Before compaction | Notes |
|---|---|---|---|
| Codex | yes | snapshot | Run `/hooks` in Codex once to trust the project hooks. |
| Claude Code | yes | snapshot + summary instructions | |
| Cursor | yes | snapshot | Its pre-compaction hook can only observe. |
| Others (Devin, Antigravity, ...) | no | no | They follow the rules in `AGENTS.md`. |

A hook that fails does not affect the agent session; it only leaves a line in `.harbor/tmp/hook.log`.

The hook formats follow each agent's documentation; they have automated tests but have not yet been exercised inside live Codex, Claude Code or Cursor sessions.

## How it works

Three layers, from universal to enhanced:

| Layer | What it is | Applies to |
|---|---|---|
| Rules | The block in `AGENTS.md`: when to read, when to save, how to save | Every agent |
| Command | `harbor.mjs`: writing files, ids, timestamps, archiving, staleness detection | Every agent |
| Hooks | Session start and before compaction, triggered by the tool | Codex, Claude Code, Cursor |

Key design choices:

- **The agent writes the content, the command writes the files.** The agent supplies one JSON object and the command decides where each part goes. Every agent produces the same format, and history is not edited by accident.
- **Validate, then write.** Any error in the input fails the whole save; nothing is written halfway.
- **The script travels with the project.** `init` copies it into `.harbor/bin/`, so hooks and teammates can run it without installing anything.
- **Staleness is detected from file contents.** Committing work that was already saved raises no warning; only files that really changed are reported, by name.
- **Size is bounded.** Past 20 journal entries or 30 done tasks, the oldest move to `archive/`.

## Current limitations

- Nothing is saved automatically when a conversation ends. Whether a save happens depends on the agent following the rules.
- Whether an agent without hooks reads and saves depends on it following the rules in `AGENTS.md`.
- The Codex and Cursor hook commands use relative paths, so start the agent in the project root.
- In team mode, several people saving at once can cause git merge conflicts and duplicate ids. There is no special handling yet.
- In personal mode, only one ledger per git repository is hidden automatically; a second ledger replaces the first one's ignore entries.
- After the tool is updated, the script copies inside projects do not upgrade themselves. Run `init` again in each project.

## Contributing

Issues and improvements are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md). To run the tests:

```bash
npm test
```

The whole tool is one dependency-free file, `bin/harbor.mjs`.

## License

[MIT](LICENSE)

## Credits

The ledger idea builds on [Continuum](https://github.com/AnasNafees1802/continuum) by Anas Nafees and on the Memory Bank convention from Cline.
