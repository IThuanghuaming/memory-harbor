# Memory Harbor

<img src="icon.png" alt="Memory Harbor lighthouse and wave icon" width="128">

**Pick up where you left off.**

English | [简体中文](README.zh-CN.md)

Memory Harbor keeps a project's context in a `.harbor/` folder inside the repository: background, current state, tasks, decisions, domain knowledge and a code map. Any AI coding agent reads it before working and updates it with one command, so switching agents or starting a new session does not mean explaining the project again.

It is plain Markdown plus one JSON file, committed with your code. There is no service, no database and no dependency beyond Node.js 18+ and Git.

## Quick start

Run this in the root of your project:

```bash
npx github:IThuanghuaming/memory-harbor init            # English ledger
npx github:IThuanghuaming/memory-harbor init --lang zh  # Chinese ledger
```

Then commit `.harbor/` and the agent files it created, and ask your agent to fill in `.harbor/PROJECT.md`.

`init` can be run again at any time. It updates the rules block, the hooks and the script, and never overwrites what is already in the ledger.

| Option | Meaning |
|---|---|
| `--lang en\|zh` | Language of headings and rules. Default `en`. Fixed once the ledger exists. |
| `--agents codex,claude,cursor\|none` | Which agents get hooks. Default: all three. |
| `--domain rules,roles,...` | Create these domain files up front instead of on first use. |

## What it creates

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
    └── bin/harbor.mjs     # the script the hooks and agents call
```

Domain categories are `glossary`, `rules`, `data-models`, `workflows`, `roles` and `integrations`. You can also use your own category name. A domain file appears, and is listed in `INDEX.md`, the first time something is saved to it.

## How agents use it

The block in `AGENTS.md` tells an agent when to read the ledger (any request about the project; not small talk), to check `MAP.md` before searching the codebase, and when to save: after each finished task, after a technical decision, after learning a business rule, and before the session ends.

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

Only `summary` is required. The command adds timestamps and ids, writes each part to the right file, archives old entries and records the Git state. Invalid input fails without changing anything. Run `node .harbor/bin/harbor.mjs save --help` for the full format.

You can also save by hand without JSON:

```bash
node .harbor/bin/harbor.mjs save --summary "Fixed the login bug" --next "Add a test" --done T-002
```

`node .harbor/bin/harbor.mjs status` prints the same briefing an agent gets at session start.

## Hooks

Agents that support hooks get two of them, so reading the ledger does not depend on the agent remembering to.

| Event | What the script does |
|---|---|
| Session start | Injects `STATE.md`, tasks in progress and the latest handoff, and warns when files changed since the last save. After a compaction it also asks the agent to save right away. |
| Before compaction | Appends an automatic snapshot to `JOURNAL.md` listing the files changed since the last save. On Claude Code it also tells the summary what to preserve. |

| Agent | Session start | Before compaction | Notes |
|---|---|---|---|
| Codex | yes | snapshot | Run `/hooks` in Codex once to trust the project hooks. |
| Claude Code | yes | snapshot + summary instructions | |
| Cursor | yes | snapshot | Its pre-compaction hook can only observe. |
| Others (Antigravity, ...) | no | no | They follow the rules in `AGENTS.md`. |

The hook formats follow each agent's documentation; they have automated tests but have not yet been exercised inside live Codex, Claude Code or Cursor sessions.

The "changed since the last save" check compares file contents, not commits, so committing work that was already saved does not raise a warning.

## Development

```bash
npm test
```

The whole tool is one dependency-free file, `bin/harbor.mjs`. `init` copies it into the project so hooks and teammates can run it without installing anything.

## Credits

The ledger idea builds on [Continuum](https://github.com/AnasNafees1802/continuum) by Anas Nafees and on the Memory Bank convention from Cline.
