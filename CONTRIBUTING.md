# Contributing to Memory Harbor

Thanks for helping. Bug reports, fixes and ideas are all welcome.

## Setup

You need Node.js 18+ and Git. There is nothing to install: the project has no dependencies.

```bash
git clone https://github.com/IThuanghuaming/memory-harbor.git
cd memory-harbor
npm test
```

## How the code is organized

| Path | What it holds |
|---|---|
| `bin/harbor.mjs` | The whole tool: `init`, `save`, `status` and the hooks |
| `test/harbor.test.mjs` | Tests. Each one creates a git repository in a temp directory and runs the CLI as a child process |
| `README.md`, `README.zh-CN.md` | The documentation, in English and Chinese |

## Ground rules

- **No runtime dependencies, one file.** `init` copies `bin/harbor.mjs` into each project, so it has to run on its own.
- **Test every behavior change.** Writing the failing test first is the easiest way to show what the change does.
- **Keep the two languages in the same shape.** Ledger text (headings, rules, hook messages) lives in `T.en` and `T.zh` in `bin/harbor.mjs`.
- **Keep both READMEs in sync.**
- **Hooks must never break an agent session.** A hook that fails only writes a line to `.harbor/tmp/hook.log`.
- **The version is in two places:** `package.json` and `VERSION` in `bin/harbor.mjs`. Change both; `npm test` fails when they differ.

## Pull requests

1. Create a branch from `main`.
2. Keep one topic per pull request.
3. Make sure `npm test` passes.
4. Describe what changed and why.

## Reporting a bug

Open an issue with the command you ran, its full output, your operating system, your Node.js version and the agent you use (Codex, Claude Code, Cursor or another).

## License

By contributing you agree that your contribution is licensed under the [MIT License](LICENSE).
