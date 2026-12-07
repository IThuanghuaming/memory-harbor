#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const VERSION = '0.2.0';
const SELF = fileURLToPath(import.meta.url);
const DIR = '.harbor';
const SCRIPT = '.harbor/bin/harbor.mjs';
const SAVE = `node ${SCRIPT} save`;
const ENTRIES = '<!-- harbor:entries -->';
const BLOCK = ['<!-- harbor:begin (managed by harbor init) -->', '<!-- harbor:end -->'];
const BLOCK_RE = /<!-- harbor:begin[^>]*-->[\s\S]*?<!-- harbor:end[^>]*-->/;
const EXCLUDE = ['# harbor:begin (managed by harbor init)', '# harbor:end'];
const EXCLUDE_RE = /# harbor:begin[^\n]*\n[\s\S]*?# harbor:end[^\n]*/;
const DOMAIN = ['<!-- harbor:domain-begin (managed by harbor) -->', '<!-- harbor:domain-end -->'];
const DOMAIN_RE = /<!-- harbor:domain-begin[^>]*-->[\s\S]*?<!-- harbor:domain-end[^>]*-->/;
const LIMITS = { journal: 20, done: 30, state: 6000, entry: 2000, files: 30 };
const AGENTS = ['codex', 'claude', 'cursor'];
const MODES = ['team', 'personal'];
const STATE_KEYS = ['focus', 'progress', 'next', 'blockers'];
const TASK_RE = /^- \[( |x|X)\] T-(\d+)\s+(.*)$/;
const CATEGORY_RE = /^[a-z0-9][a-z0-9-]*$/;

const T = {
  en: {
    none: '_None._',
    state: { title: 'Current state', updated: 'Last updated', never: 'never', focus: 'Current focus', progress: 'Progress', next: 'Next steps', blockers: 'Blockers and open questions' },
    tasks: { title: 'Tasks', doing: 'In progress', todo: 'Backlog', done: 'Done' },
    journal: { title: 'Session journal', note: 'One entry per save, newest first. Written by `harbor save`; do not edit old entries.', summary: 'Summary', changes: 'Changes', leftOff: 'Left off at', auto: 'auto-snapshot before compaction, unverified', branch: 'Branch', commits: 'Commits since last save', files: 'Files changed since last save' },
    decisions: { title: 'Decisions', note: 'Technical decisions and their reasons, newest first. Supersede an old decision with a new entry instead of editing it.', decision: 'Decision', why: 'Why', rejected: 'Rejected alternatives', by: 'Recorded by' },
    map: { title: 'Code map', note: 'Where each feature or module lives. Check here before searching the codebase.', cols: ['Feature or module', 'Files', 'Key symbols', 'Notes'] },
    project: { title: 'Project overview', empty: '_Not filled in yet._', sections: [['Summary', 'One or two sentences: what this project is.'], ['Background and goals', 'Why it exists and what it should achieve.'], ['Core features', ''], ['Tech stack', ''], ['Commands', 'How to run, test and build.'], ['Conventions and no-go areas', 'Coding conventions and things that must not be changed.']] },
    index: {
      title: 'Harbor index', note: 'Read this file first, then read only the files you need. Do not read all of .harbor/ at once.',
      always: 'Always read', state: 'current focus, next steps, blockers', demand: 'Read on demand', cols: ['What you need', 'Read this file'],
      rows: [['Project background, goals, features, tech stack', 'PROJECT.md'], ['Where a feature or module lives in the code', 'MAP.md'], ['Open tasks, picking up work', 'TASKS.md'], ['Why something is designed the way it is', 'DECISIONS.md'], ['What recent sessions did', 'JOURNAL.md']],
      domain: 'Domain knowledge (domain/)', noDomain: 'Nothing yet. Available categories: glossary, rules, data-models, workflows, roles, integrations.',
    },
    domain: {
      glossary: ['Glossary', 'Business terms: term, meaning, name used in code'], rules: ['Business rules', 'Logic, constraints and calculations that must be honored'],
      'data-models': ['Data models', 'Core entities, field meanings, relationships'], workflows: ['Workflows', 'Steps, state transitions, triggers'],
      roles: ['Roles and permissions', 'Who can do what'], integrations: ['Integrations', 'External systems: who, interfaces, data flow, caveats'],
    },
    archive: 'archive',
    msg: {
      head: (p) => `[Memory Harbor] Context for project "${p}". Source of truth: .harbor/ (rules are in AGENTS.md).`,
      compacted: `The conversation was just compacted. Run \`${SAVE}\` now to record anything not yet saved: progress, decisions, the exact next step.`,
      lastSave: (when, who) => `Last save: ${when} by ${who}.`,
      neverSaved: 'No handoff has been saved yet.',
      drift: (n, files, commits) => `WARNING: ${n} file(s) changed since the last save${commits ? ` (${commits} new commit(s))` : ''} and are not covered by a handoff: ${files}. Check \`git status\` and \`git log\` before trusting STATE.`,
      driftUnknown: 'WARNING: the working tree changed since the last save. Check `git status` and `git log` before trusting STATE.',
      upToDate: 'No file changes since the last save.',
      more: (n) => `and ${n} more`,
      doing: 'Tasks in progress', latest: 'Latest journal entry', truncated: '[truncated; read the file for the rest]',
      foot: `Read .harbor/INDEX.md to find the other files (project overview, code map, decisions, domain knowledge). Run \`${SAVE}\` after each finished task.`,
      compactKeep: `Memory Harbor: in the summary, preserve the current task and its exact state, the next step, the files being edited, and any decisions or business rules not yet saved to .harbor/. After compaction, run \`${SAVE}\`.`,
      compactUser: 'Memory Harbor: the context is being compacted. Ask the agent to run harbor save so nothing is lost.',
    },
    rules: `## Memory Harbor: project context

This project keeps its background, current state, tasks, decisions, domain knowledge and code map in \`.harbor/\`. It is the shared source of truth that lets any AI agent continue the work.

### When to read it
- Small talk or questions unrelated to this project: skip it.
- Any request about this project's code, requirements, bugs or design: before acting, read \`.harbor/INDEX.md\` and \`.harbor/STATE.md\`, then follow INDEX and read only the files you need.
- To locate code, check \`.harbor/MAP.md\` first. Search the codebase only if the map has no answer; do not scan the whole project up front.
- For business logic, check the \`domain/\` files listed in INDEX first.

### Before you start working
- Tell the user in 3 to 5 lines what the project is currently doing and what the next step is.
- If the context says files changed since the last save, verify against \`git status\` and \`git log\` before trusting STATE.
- If \`.harbor/PROJECT.md\` is still unfilled, fill it in from the README and the code (edit that file directly).

### When to save
Save right away when any of these happens:
- you finish a task;
- you make a technical decision;
- you learn a business rule, term or workflow (confirm with the user before recording it);
- you find or add a code location worth recording in the map;
- the user is about to end the session or switch agents;
- the context was just compacted.

Do not batch everything into one final save; a session can be cut off at any time.

### How to save
1. Write the content as UTF-8 JSON to \`.harbor/tmp/save.json\`.
2. Run \`${SAVE} --file .harbor/tmp/save.json\`.

Run \`${SAVE} --help\` for the JSON format; only \`summary\` is required. Do not edit old entries in JOURNAL.md or DECISIONS.md by hand. Write for an agent that knows nothing about this session: give file paths, commands and the exact next step.`,
  },
  zh: {
    none: '_无_',
    state: { title: '当前状态', updated: '最后更新', never: '尚未保存', focus: '当前焦点', progress: '进展', next: '下一步', blockers: '阻塞与待确认' },
    tasks: { title: '任务', doing: '进行中', todo: '待办', done: '已完成' },
    journal: { title: '会话日志', note: '每次保存一条，新的在上。由 `harbor save` 写入，不要修改旧条目。', summary: '概要', changes: '改动', leftOff: '停在哪里', auto: '压缩前自动快照，未经确认', branch: '分支', commits: '上次保存后的新提交数', files: '上次保存后改动的文件' },
    decisions: { title: '决策记录', note: '技术决策及原因，新的在上。要推翻旧决策请新增一条，不要修改旧条目。', decision: '决定', why: '原因', rejected: '否决的方案', by: '记录者' },
    map: { title: '代码导航', note: '每个功能或模块的代码位置。搜索代码前先查这里。', cols: ['功能或模块', '文件', '关键符号', '说明'] },
    project: { title: '项目概况', empty: '_尚未填写_', sections: [['一句话简介', '这个项目是什么。'], ['背景与目的', '为什么做，要达到什么目标。'], ['核心功能', ''], ['技术栈', ''], ['常用命令', '如何运行、测试、构建。'], ['约定与禁区', '编码约定，以及不能改动的地方。']] },
    index: {
      title: 'Harbor 索引', note: '先读本文件，再按下表只读需要的文件。不要一次读完整个 .harbor/。',
      always: '每次必读', state: '当前焦点、下一步、阻塞', demand: '按需读取', cols: ['你要做的事', '读这个文件'],
      rows: [['了解项目背景、目的、功能、技术栈', 'PROJECT.md'], ['找某个功能或模块的代码位置', 'MAP.md'], ['查看待办、领取任务', 'TASKS.md'], ['改动某处前了解为什么这样设计', 'DECISIONS.md'], ['了解最近几次会话做了什么', 'JOURNAL.md']],
      domain: '业务资料（domain/）', noDomain: '暂无。可用类别：glossary、rules、data-models、workflows、roles、integrations。',
    },
    domain: {
      glossary: ['术语表', '业务术语：词、含义、代码里对应的名字'], rules: ['业务规则', '必须遵守的业务逻辑、约束、计算口径'],
      'data-models': ['数据模型', '核心实体、字段含义、实体关系'], workflows: ['业务流程', '步骤、状态流转、触发条件'],
      roles: ['角色与权限', '谁能做什么'], integrations: ['外部系统对接', '对接对象、接口、数据流向、注意事项'],
    },
    archive: '归档',
    msg: {
      head: (p) => `[Memory Harbor] 项目“${p}”的上下文。唯一依据：.harbor/（规则见 AGENTS.md）。`,
      compacted: `对话刚刚被压缩。请立即执行 \`${SAVE}\`，把尚未保存的内容记下来：进展、决策、确切的下一步。`,
      lastSave: (when, who) => `上次保存：${when}，${who}。`,
      neverSaved: '还没有保存过交接记录。',
      drift: (n, files, commits) => `警告：上次保存后有 ${n} 个文件发生改动${commits ? `（新增 ${commits} 次提交）` : ''}，尚未写入交接记录：${files}。在采信 STATE 之前，先核对 \`git status\` 和 \`git log\`。`,
      driftUnknown: '警告：上次保存后工作区有改动。在采信 STATE 之前，先核对 `git status` 和 `git log`。',
      upToDate: '上次保存后没有文件改动。',
      more: (n) => `另有 ${n} 个`,
      doing: '进行中的任务', latest: '最近一条日志', truncated: '[已截断，其余内容请读取文件]',
      foot: `其他文件（项目概况、代码导航、决策、业务资料）请按 .harbor/INDEX.md 查找。每完成一个任务就执行 \`${SAVE}\`。`,
      compactKeep: `Memory Harbor：摘要中请保留当前任务及其确切进度、下一步、正在修改的文件，以及尚未保存到 .harbor/ 的决策和业务规则。压缩后请执行 \`${SAVE}\`。`,
      compactUser: 'Memory Harbor：上下文即将压缩。请让 Agent 执行 harbor save，避免信息丢失。',
    },
    rules: `## Memory Harbor：项目上下文

本项目的背景、当前状态、任务、决策、业务资料和代码导航保存在 \`.harbor/\`。它是任何 AI Agent 接续工作的唯一依据。

### 什么时候读
- 闲聊或与本项目无关的问题：不用读。
- 任何涉及本项目代码、需求、bug、方案的请求：动手前先读 \`.harbor/INDEX.md\` 和 \`.harbor/STATE.md\`，再按 INDEX 的指引只读需要的文件。
- 要定位代码时，先查 \`.harbor/MAP.md\`。查不到再搜索代码，不要一上来全项目扫描。
- 涉及业务逻辑时，先查 INDEX 里列出的 \`domain/\` 文件。

### 开工前
- 用 3 到 5 行告诉用户：项目当前在做什么、下一步是什么。
- 如果上下文提示上次保存后有文件改动，先对照 \`git status\` 和 \`git log\` 核实，再采信 STATE。
- 如果 \`.harbor/PROJECT.md\` 还没填写，根据 README 和代码把它填好（直接编辑该文件）。

### 什么时候保存
出现以下任一情况，立即保存：
- 完成一个任务；
- 做了技术决策；
- 得知新的业务规则、术语或流程（先向用户确认再记录）；
- 发现或新增了值得记入导航的代码位置；
- 用户要结束会话或切换 Agent；
- 上下文刚被压缩。

不要攒到最后一次保存，会话随时可能中断。

### 怎么保存
1. 把内容写成 UTF-8 编码的 JSON，存到 \`.harbor/tmp/save.json\`。
2. 执行 \`${SAVE} --file .harbor/tmp/save.json\`。

JSON 格式见 \`${SAVE} --help\`，只有 \`summary\` 必填。不要手动修改 JOURNAL.md 和 DECISIONS.md 里的旧条目。写给一个对本次会话一无所知的 Agent 看：写明文件路径、命令和确切的下一步。`,
  },
};

const HELP = `Memory Harbor ${VERSION}: project context ledger for AI coding agents

Usage:
  harbor init [--lang en|zh] [--mode team|personal] [--agents codex,claude,cursor|none] [--domain rules,roles,...]
  harbor save --file <path> | --stdin | --summary "..." [options]
  harbor status
  harbor hook <session-start|pre-compact> --agent <codex|claude|cursor>

Run "harbor save --help" for the save format.`;

const SAVE_HELP = `harbor save: record a handoff

From a JSON file (recommended for agents):
  ${SAVE} --file .harbor/tmp/save.json

JSON format (only "summary" is required; omit what did not change):
{
  "agent": "codex",
  "summary": "What this session did",
  "changes": ["src/auth/login.ts"],
  "leftOff": "The exact point where work stopped",
  "state": {
    "focus": "The one thing being worked on",
    "progress": ["What is done"],
    "next": ["Next action, in order"],
    "blockers": ["Anything stuck or waiting on the user"]
  },
  "tasks": {
    "add": [{ "title": "New task", "status": "todo" }],
    "start": ["T-003"],
    "done": ["T-002"]
  },
  "decisions": [
    { "title": "Short title", "decision": "What was decided", "why": "Reason", "rejected": "Alternatives" }
  ],
  "map": [
    { "feature": "Login", "files": ["src/auth/login.ts"], "symbols": ["login()"], "note": "Entry in routes/auth.ts" }
  ],
  "domain": [
    { "category": "rules", "title": "Lockout", "content": "5 failed logins lock the account for 15 minutes" }
  ]
}

How each field is written:
  summary, changes, leftOff  appended to JOURNAL.md
  state                      overwrites the given sections of STATE.md, keeps the rest
  tasks                      TASKS.md; new tasks get ids, start/done move tasks by id; status is todo, doing or done
  decisions                  appended to DECISIONS.md with ids
  map                        MAP.md, updated by feature name or added
  domain                     domain/<category>.md, updated by title or added; the file is created on first use.
                             Categories: glossary, rules, data-models, workflows, roles, integrations, or your own name.

By hand, without JSON:
  harbor save --summary "..." [--left-off "..."] [--focus "..."] [--progress "..."] [--next "..."]
              [--blocker "..."] [--add-task "..."] [--start T-003] [--done T-002] [--changes a,b] [--agent name]
  Repeat --progress, --next, --blocker, --add-task, --start and --done for several items.`;

class HarborError extends Error {}
const fail = (message) => { throw new HarborError(message); };
const print = (text) => process.stdout.write(`${text}\n`);
const pad = (n, width = 2) => String(n).padStart(width, '0');
const oneLine = (s) => String(s).replace(/\s*\n\s*/g, ' ').trim();
const taskId = (n) => `T-${pad(n, 3)}`;
const exists = fs.existsSync;

function stamp(d = new Date()) {
  const off = -d.getTimezoneOffset(), abs = Math.abs(off);
  const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return { date, human: `${date} ${time}`, iso: `${date}T${time}:${pad(d.getSeconds())}${off < 0 ? '-' : '+'}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}` };
}

function decode(buf) {
  const text = buf[0] === 0xff && buf[1] === 0xfe ? buf.toString('utf16le') : buf.toString('utf8');
  return text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
}
const read = (file) => decode(fs.readFileSync(file));

function write(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, file);
}

function parseArgs(argv, multi = []) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) { out._.push(arg); continue; }
    const key = arg.slice(2);
    const value = i + 1 < argv.length && !argv[i + 1].startsWith('--') ? argv[++i] : true;
    if (multi.includes(key)) (out[key] ??= []).push(value); else out[key] = value;
  }
  return out;
}

function stdinText() {
  if (process.stdin.isTTY) return '';
  try { return decode(fs.readFileSync(0)); } catch { return ''; }
}

function vendoredRoot() {
  const bin = path.dirname(SELF), harbor = path.dirname(bin);
  return path.basename(bin) === 'bin' && path.basename(harbor) === DIR ? path.dirname(harbor) : null;
}

function findRoot() {
  const vendored = vendoredRoot();
  if (vendored) return vendored;
  for (let dir = process.cwd(); ;) {
    if (exists(path.join(dir, DIR, 'manifest.json'))) return dir;
    const up = path.dirname(dir);
    if (up === dir) return null;
    dir = up;
  }
}

function open() {
  const root = findRoot();
  if (!root) fail('No .harbor/ found here. Run "npx memory-harbor init" in the project root first.');
  const file = path.join(root, DIR, 'manifest.json');
  let m;
  try { m = JSON.parse(read(file)); } catch { fail('.harbor/manifest.json is missing or not valid JSON. Run "harbor init" to repair it.'); }
  const at = (...parts) => path.join(root, DIR, ...parts);
  return { root, m, t: T[m.lang] ?? T.en, at, saveManifest: () => write(file, `${JSON.stringify(m, null, 2)}\n`) };
}

// ---------- git ----------

function git(root, args, options = {}) {
  try {
    return execFileSync('git', ['-c', 'core.quotepath=false', ...args], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true, ...options }).trim();
  } catch { return null; }
}

// Tree hash of the working directory without .harbor/, so "changed since the last save" compares
// file contents and stays quiet when already-saved work is merely committed.
function worktreeTree(root) {
  if (git(root, ['rev-parse', '--is-inside-work-tree']) !== 'true') return null;
  const index = git(root, ['rev-parse', '--git-path', 'index']);
  if (!index) return null;
  const tmp = path.join(os.tmpdir(), `harbor-index-${process.pid}-${Date.now()}`);
  try {
    const source = path.resolve(root, index);
    if (exists(source)) fs.copyFileSync(source, tmp);
    const env = { ...process.env, GIT_INDEX_FILE: tmp };
    if (git(root, ['add', '-A', '--', '.'], { env }) === null) return null;
    git(root, ['rm', '-r', '-q', '--cached', '--ignore-unmatch', '--', DIR], { env });
    return git(root, ['write-tree'], { env });
  } finally { fs.rmSync(tmp, { force: true }); }
}

function changedFiles(root, base, tree) {
  const out = git(root, ['diff', '--name-only', base, tree]);
  return out === null ? null : out.split('\n').filter((f) => f && !f.split('/').includes(DIR));
}

function drift(root, m) {
  if (!m.lastTree) return null;
  const tree = worktreeTree(root);
  if (!tree) return null;
  if (tree === m.lastTree) return { files: [], commits: 0 };
  const commits = m.lastCommit ? Number(git(root, ['rev-list', '--count', `${m.lastCommit}..HEAD`]) ?? 0) : 0;
  return { files: changedFiles(root, m.lastTree, tree), commits };
}

// ---------- markdown ----------

function splitSections(text) {
  const pre = [], secs = [];
  let current = null, fenced = false;
  for (const line of text.split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    const match = fenced ? null : /^## (.+?)\s*$/.exec(line);
    if (match) { current = { heading: match[1], lines: [] }; secs.push(current); }
    else (current ? current.lines : pre).push(line);
  }
  return { pre: pre.join('\n').trim(), secs: secs.map((s) => ({ heading: s.heading, body: s.lines.join('\n').trim() })) };
}

const renderSection = (s) => `## ${s.heading}\n${s.body}`.trimEnd();
const joinSections = ({ pre, secs }) => `${[pre, ...secs.map(renderSection)].filter(Boolean).join('\n\n')}\n`;

function addEntries(text, entries) {
  if (!entries.length) return text;
  const marker = text.indexOf(ENTRIES), heading = text.search(/^## /m);
  const at = marker >= 0 ? marker + ENTRIES.length : heading >= 0 ? heading : text.length;
  return `${[text.slice(0, at).trimEnd(), ...entries, text.slice(at).trim()].filter(Boolean).join('\n\n')}\n`;
}

const cell = (s) => oneLine(s).replace(/\|/g, '\\|');
const row = (cells) => `| ${cells.join(' | ')} |`;
const table = (cols, rows) => [row(cols), `|${cols.map(() => '---').join('|')}|`, ...rows.map(row)].join('\n');
const cellsOf = (line) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map((c) => c.trim());
const code = (items) => items.map((x) => `\`${cell(x)}\``).join(', ');

function renderList(items, t, ordered) {
  return items.length ? items.map((s, i) => `${ordered ? `${i + 1}.` : '-'} ${oneLine(s)}`).join('\n') : t.none;
}

function cap(text, limit, t) {
  return text.length > limit ? `${text.slice(0, limit)}\n${t.msg.truncated}` : text;
}

// ---------- templates ----------

const withEntries = (title, note) => `# ${title}\n\n> ${note}\n\n${ENTRIES}\n`;
const templates = {
  'INDEX.md': (t) => `# ${t.index.title}\n\n> ${t.index.note}\n\n## ${t.index.always}\n- STATE.md: ${t.index.state}\n\n## ${t.index.demand}\n${table(t.index.cols, t.index.rows)}\n\n## ${t.index.domain}\n${DOMAIN[0]}\n${t.index.noDomain}\n${DOMAIN[1]}\n`,
  'PROJECT.md': (t, name) => `# ${t.project.title}: ${name}\n\n${t.project.sections.map(([h, hint]) => `## ${h}\n${hint ? `<!-- ${hint} -->\n` : ''}${t.project.empty}`).join('\n\n')}\n`,
  'STATE.md': (t) => `# ${t.state.title}\n\n- ${t.state.updated}: ${t.state.never}\n\n${STATE_KEYS.map((k) => `## ${t.state[k]}\n${t.none}`).join('\n\n')}\n`,
  'TASKS.md': (t) => `# ${t.tasks.title}\n\n${['doing', 'todo', 'done'].map((k) => `## ${t.tasks[k]}\n${t.none}`).join('\n\n')}\n`,
  'DECISIONS.md': (t) => withEntries(t.decisions.title, t.decisions.note),
  'JOURNAL.md': (t) => withEntries(t.journal.title, t.journal.note),
  'MAP.md': (t) => `# ${t.map.title}\n\n> ${t.map.note}\n\n${table(t.map.cols, [])}\n`,
};

// ---------- updaters ----------

function updateState(text, state, t, when, who) {
  const doc = splitSections(text);
  for (const key of STATE_KEYS) {
    if (!(key in state)) continue;
    const body = key === 'focus' ? oneLine(state.focus) || t.none : renderList(state[key], t, key === 'next');
    const sec = doc.secs.find((s) => [T.en.state[key], T.zh.state[key]].includes(s.heading));
    if (sec) sec.body = body; else doc.secs.push({ heading: t.state[key], body });
  }
  const line = `- ${t.state.updated}: ${when}, ${who}`;
  const re = /^- (?:Last updated|最后更新)[:：].*$/m;
  doc.pre = re.test(doc.pre) ? doc.pre.replace(re, () => line) : `${doc.pre}\n\n${line}`.trim();
  return joinSections(doc);
}

function updateTasks(text, ops, t, firstId, date) {
  const doc = splitSections(text), bucket = {};
  for (const key of ['doing', 'todo', 'done']) {
    let sec = doc.secs.find((s) => [T.en.tasks[key], T.zh.tasks[key]].includes(s.heading));
    if (!sec) { sec = { heading: t.tasks[key], body: '' }; doc.secs.push(sec); }
    sec.items = sec.body.split('\n').filter((l) => l.trim() && ![T.en.none, T.zh.none].includes(l.trim()));
    bucket[key] = sec;
  }
  const numberOf = (line) => Number(TASK_RE.exec(line)?.[2]);
  const used = Object.values(bucket).flatMap((s) => s.items).map(numberOf).filter(Number.isFinite);
  let next = Math.max(firstId, ...used.map((n) => n + 1));
  const take = (n) => {
    for (const [key, sec] of Object.entries(bucket)) {
      const i = sec.items.findIndex((l) => numberOf(l) === n);
      if (i >= 0) { const [line] = sec.items.splice(i, 1); return { key, line, title: TASK_RE.exec(line)[3] }; }
    }
    return fail(`Task ${taskId(n)} does not exist in TASKS.md.`);
  };
  const open = (n, title) => `- [ ] ${taskId(n)} ${title}`;
  const closed = (n, title) => `- [x] ${taskId(n)} ${title} (${date})`;
  const created = [];
  for (const { title, status } of ops.add) {
    const n = next++;
    created.push(`${taskId(n)} ${title}`);
    if (status === 'done') bucket.done.items.unshift(closed(n, title));
    else bucket[status === 'doing' ? 'doing' : 'todo'].items.push(open(n, title));
  }
  for (const n of ops.start) bucket.doing.items.push(open(n, take(n).title.replace(/\s*\(\d{4}-\d{2}-\d{2}\)$/, '')));
  for (const n of ops.done) {
    const task = take(n);
    bucket.done.items.unshift(task.key === 'done' ? task.line : closed(n, task.title));
  }
  const archived = bucket.done.items.splice(LIMITS.done);
  for (const sec of Object.values(bucket)) { sec.body = sec.items.length ? sec.items.join('\n') : t.none; delete sec.items; }
  return { text: joinSections(doc), created, archived, next };
}

function updateMap(text, items, t) {
  const lines = text.trimEnd().split('\n');
  const isRow = (l) => l.trim().startsWith('|');
  if (!lines.some(isRow)) lines.push('', ...table(t.map.cols, []).split('\n'));
  let last = lines.findLastIndex(isRow);
  for (const item of items) {
    const i = lines.findIndex((l) => isRow(l) && cellsOf(l)[0].toLowerCase() === cell(item.feature).toLowerCase());
    const old = i >= 0 ? cellsOf(lines[i]) : [];
    const next = row([cell(item.feature), item.files ? code(item.files) : old[1] ?? '', item.symbols ? code(item.symbols) : old[2] ?? '', item.note != null ? cell(item.note) : old[3] ?? '']);
    if (i >= 0) lines[i] = next; else lines.splice(++last, 0, next);
  }
  return `${lines.join('\n')}\n`;
}

function upsertSection(text, title, body) {
  const doc = splitSections(text);
  const sec = doc.secs.find((s) => s.heading === title);
  if (sec) sec.body = body; else doc.secs.push({ heading: title, body });
  return joinSections(doc);
}

function domainHeader(category, t) {
  const [title, note] = t.domain[category] ?? [category, ''];
  return `# ${title}\n${note ? `\n> ${note}\n` : ''}`;
}

function domainIndex(indexText, files, t) {
  const lines = [...files].sort(([a], [b]) => a.localeCompare(b)).map(([category, text]) => {
    const title = /^# (.+)$/m.exec(text)?.[1] ?? category;
    const note = t.domain[category]?.[1];
    return `- domain/${category}.md: ${title}${note ? ` (${note})` : ''}`;
  });
  const body = `${DOMAIN[0]}\n${lines.length ? lines.join('\n') : t.index.noDomain}\n${DOMAIN[1]}`;
  return DOMAIN_RE.test(indexText) ? indexText.replace(DOMAIN_RE, () => body) : `${indexText.trimEnd()}\n\n## ${t.index.domain}\n${body}\n`;
}

function readDomain(at) {
  const dir = at('domain');
  const names = exists(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.md')) : [];
  return new Map(names.map((f) => [f.slice(0, -3), read(path.join(dir, f))]));
}

function rotateJournal(text, at, t) {
  const doc = splitSections(text);
  if (doc.secs.length <= LIMITS.journal) return { text };
  const moved = doc.secs.splice(LIMITS.journal).map(renderSection);
  const file = at('archive', 'JOURNAL.md');
  const archive = exists(file) ? read(file) : `# ${t.journal.title} (${t.archive})\n\n${ENTRIES}\n`;
  return { text: joinSections(doc), archive: [file, addEntries(archive, moved)] };
}

// ---------- save ----------

function normalize(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) fail('The save input must be a JSON object.');
  const str = (value, name, required) => {
    if (value == null || value === '') return required ? fail(`"${name}" is required.`) : '';
    if (typeof value !== 'string') fail(`"${name}" must be a string.`);
    return value.trim();
  };
  const arr = (value) => (value == null ? [] : Array.isArray(value) ? value : [value]);
  const strs = (value, name) => arr(value).map((x) => str(x, name)).filter(Boolean);
  const objs = (value, name) => arr(value).map((x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : fail(`Each item in "${name}" must be an object.`)));
  const obj = (value, name) => (value == null ? {} : typeof value === 'object' && !Array.isArray(value) ? value : fail(`"${name}" must be an object.`));
  const ids = (value, name) => strs(value, name).map((id) => Number(/^T-?0*(\d+)$/i.exec(id)?.[1] ?? fail(`"${id}" in "${name}" is not a task id like T-003.`)));
  const state = obj(raw.state, 'state'), tasks = obj(raw.tasks, 'tasks');
  return {
    summary: str(raw.summary, 'summary', true),
    changes: strs(raw.changes, 'changes'),
    leftOff: str(raw.leftOff ?? raw.left_off, 'leftOff'),
    state: Object.fromEntries(STATE_KEYS.filter((k) => state[k] != null).map((k) => [k, k === 'focus' ? str(state.focus, 'state.focus') : strs(state[k], `state.${k}`)])),
    tasks: {
      add: arr(tasks.add).map((x) => {
        const item = typeof x === 'string' ? { title: x } : obj(x, 'tasks.add[]');
        const status = str(item.status, 'tasks.add[].status') || 'todo';
        if (!['todo', 'doing', 'done'].includes(status)) fail(`Task status "${status}" must be todo, doing or done.`);
        return { title: oneLine(str(item.title, 'tasks.add[].title', true)), status };
      }),
      start: ids(tasks.start, 'tasks.start'),
      done: ids(tasks.done, 'tasks.done'),
    },
    decisions: objs(raw.decisions, 'decisions').map((d) => ({ title: str(d.title, 'decisions[].title', true), decision: str(d.decision, 'decisions[].decision', true), why: str(d.why, 'decisions[].why'), rejected: str(d.rejected, 'decisions[].rejected') })),
    map: objs(raw.map, 'map').map((x) => ({ feature: str(x.feature, 'map[].feature', true), files: x.files == null ? null : strs(x.files, 'map[].files'), symbols: x.symbols == null ? null : strs(x.symbols, 'map[].symbols'), note: x.note == null ? null : str(x.note, 'map[].note') })),
    domain: objs(raw.domain, 'domain').map((x) => {
      const category = str(x.category, 'domain[].category', true).toLowerCase();
      if (!CATEGORY_RE.test(category)) fail(`Domain category "${category}" may only contain lowercase letters, digits and hyphens.`);
      return { category, title: oneLine(str(x.title, 'domain[].title', true)), content: str(x.content, 'domain[].content', true) };
    }),
  };
}

function fromFlags(args) {
  const s = (key) => (typeof args[key] === 'string' ? args[key] : undefined);
  const many = (key) => (args[key] ?? []).filter((v) => typeof v === 'string');
  const state = {};
  if (s('focus')) state.focus = s('focus');
  for (const [flag, key] of [['progress', 'progress'], ['next', 'next'], ['blocker', 'blockers']]) if (args[flag]) state[key] = many(flag);
  return { summary: s('summary'), leftOff: s('left-off'), changes: s('changes')?.split(','), state, tasks: { add: many('add-task'), start: many('start'), done: many('done') } };
}

function readInput(args, root) {
  if (!args.file && !args.stdin) return fromFlags(args);
  let text;
  if (args.stdin) text = stdinText();
  else {
    if (args.file === true) fail('--file needs a path.');
    const file = [path.resolve(args.file), path.resolve(root, args.file)].find(exists) ?? fail(`File not found: ${args.file}`);
    text = read(file);
  }
  try { return JSON.parse(text); } catch (e) { return fail(`The save input is not valid JSON: ${e.message}`); }
}

function cmdSave(argv) {
  const args = parseArgs(argv, ['progress', 'next', 'blocker', 'add-task', 'start', 'done']);
  if (args.help) return print(SAVE_HELP);
  const { root, m, t, at, saveManifest } = open();
  const raw = readInput(args, root);
  const input = normalize(raw);
  const agent = oneLine([raw.agent, args.agent, process.env.HARBOR_AGENT].find((v) => typeof v === 'string' && v.trim()) ?? 'unknown');
  const now = stamp(), out = new Map(), report = [];
  const load = (name) => (exists(at(name)) ? read(at(name)) : templates[name](t, m.project));
  const field = (label, value) => `- **${label}:** ${value}`;

  const entry = [`## ${now.human} | ${agent}`, field(t.journal.summary, oneLine(input.summary))];
  if (input.changes.length) entry.push(field(t.journal.changes, code(input.changes)));
  if (input.leftOff) entry.push(field(t.journal.leftOff, oneLine(input.leftOff)));
  const journal = rotateJournal(addEntries(load('JOURNAL.md'), [entry.join('\n')]), at, t);
  out.set(at('JOURNAL.md'), journal.text);
  if (journal.archive) out.set(...journal.archive);

  if (Object.keys(input.state).length) out.set(at('STATE.md'), updateState(load('STATE.md'), input.state, t, now.human, agent));

  const { add, start, done } = input.tasks;
  if (add.length || start.length || done.length) {
    const tasks = updateTasks(load('TASKS.md'), input.tasks, t, m.nextTaskId ?? 1, now.date);
    out.set(at('TASKS.md'), tasks.text);
    m.nextTaskId = tasks.next;
    if (tasks.created.length) report.push(`New tasks: ${tasks.created.join('; ')}`);
    if (tasks.archived.length) {
      const file = at('archive', 'TASKS.md');
      const old = exists(file) ? read(file).split('\n').filter((l) => TASK_RE.test(l)) : [];
      out.set(file, `# ${t.tasks.title} (${t.archive})\n\n${[...tasks.archived, ...old].join('\n')}\n`);
    }
  }

  if (input.decisions.length) {
    const entries = input.decisions.map((d) => {
      const id = `D-${pad(m.nextDecisionId ?? 1, 3)}`;
      m.nextDecisionId = (m.nextDecisionId ?? 1) + 1;
      report.push(`New decision: ${id} ${oneLine(d.title)}`);
      return [`## ${id} ${now.date} ${oneLine(d.title)}`, field(t.decisions.decision, oneLine(d.decision)), d.why && field(t.decisions.why, oneLine(d.why)), d.rejected && field(t.decisions.rejected, oneLine(d.rejected)), field(t.decisions.by, agent)].filter(Boolean).join('\n');
    });
    out.set(at('DECISIONS.md'), addEntries(load('DECISIONS.md'), entries.reverse()));
  }

  if (input.map.length) out.set(at('MAP.md'), updateMap(load('MAP.md'), input.map, t));

  if (input.domain.length) {
    const files = readDomain(at);
    for (const { category, title, content } of input.domain) {
      files.set(category, upsertSection(files.get(category) ?? domainHeader(category, t), title, content));
      out.set(at('domain', `${category}.md`), files.get(category));
    }
    out.set(at('INDEX.md'), domainIndex(load('INDEX.md'), files, t));
  }

  for (const [file, text] of out) write(file, text);
  Object.assign(m, { lastSavedAt: now.iso, lastAgent: agent, lastCommit: git(root, ['rev-parse', '--verify', 'HEAD']), lastTree: worktreeTree(root), saveCount: (m.saveCount ?? 0) + 1 });
  saveManifest();
  print(`Saved to .harbor/: ${[...out.keys()].map((f) => path.relative(at(), f).replace(/\\/g, '/')).join(', ')}`);
  for (const line of report) print(line);
}

// ---------- status and hooks ----------

function buildContext({ root, m, t, at }, compacted) {
  const out = [t.msg.head(m.project)];
  if (compacted) out.push(t.msg.compacted);
  if (!m.lastSavedAt) out.push(t.msg.neverSaved);
  else {
    const status = [t.msg.lastSave(m.lastSavedAt.slice(0, 16).replace('T', ' '), m.lastAgent)];
    const d = drift(root, m);
    if (d?.files === null) status.push(t.msg.driftUnknown);
    else if (d?.files.length) status.push(t.msg.drift(d.files.length, fileList(d.files, t), d.commits));
    else if (d) status.push(t.msg.upToDate);
    out.push(status.join('\n'));
  }
  if (exists(at('STATE.md'))) out.push(`--- .harbor/STATE.md ---\n${cap(read(at('STATE.md')).trim(), LIMITS.state, t)}`);
  if (exists(at('TASKS.md'))) {
    const doing = splitSections(read(at('TASKS.md'))).secs.find((s) => [T.en.tasks.doing, T.zh.tasks.doing].includes(s.heading));
    const items = (doing?.body ?? '').split('\n').filter((l) => TASK_RE.test(l));
    if (items.length) out.push(`--- ${t.msg.doing} ---\n${items.join('\n')}`);
  }
  if (exists(at('JOURNAL.md'))) {
    const latest = splitSections(read(at('JOURNAL.md'))).secs.find((s) => ![T.en.journal.auto, T.zh.journal.auto].some((a) => s.heading.endsWith(a)));
    if (latest) out.push(`--- ${t.msg.latest} ---\n${cap(renderSection(latest), LIMITS.entry, t)}`);
  }
  out.push(t.msg.foot);
  return out.join('\n\n');
}

function fileList(files, t) {
  const shown = files.slice(0, LIMITS.files).join(', ');
  return files.length > LIMITS.files ? `${shown}, ${t.msg.more(files.length - LIMITS.files)}` : shown;
}

// Facts a script can record without the model: what changed since the last save.
function autoSnapshot({ root, m, t, at, saveManifest }) {
  const tree = worktreeTree(root);
  if (!tree || tree === m.lastTree || tree === m.lastSnapshotTree) return;
  const files = changedFiles(root, m.lastTree ?? 'HEAD', tree);
  if (!files?.length) return;
  const field = (label, value) => `- **${label}:** ${value}`;
  const entry = [`## ${stamp().human} | ${t.journal.auto}`];
  const branch = git(root, ['rev-parse', '--abbrev-ref', 'HEAD']);
  if (branch) entry.push(field(t.journal.branch, branch));
  const commits = m.lastCommit ? git(root, ['rev-list', '--count', `${m.lastCommit}..HEAD`]) : null;
  if (commits && commits !== '0') entry.push(field(t.journal.commits, commits));
  entry.push(field(t.journal.files, fileList(files, t)));
  const base = exists(at('JOURNAL.md')) ? read(at('JOURNAL.md')) : templates['JOURNAL.md'](t);
  const journal = rotateJournal(addEntries(base, [entry.join('\n')]), at, t);
  write(at('JOURNAL.md'), journal.text);
  if (journal.archive) write(...journal.archive);
  m.lastSnapshotTree = tree;
  saveManifest();
}

function cmdHook(argv) {
  const args = parseArgs(argv), event = args._[0];
  if (!findRoot()) return;
  const harbor = open();
  let input = {};
  try { input = JSON.parse(stdinText()) ?? {}; } catch { /* no usable payload */ }
  if (event === 'session-start') {
    const text = buildContext(harbor, input.source === 'compact');
    print(JSON.stringify(args.agent === 'cursor' ? { additional_context: text } : { hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: text } }));
  } else if (event === 'pre-compact') {
    autoSnapshot(harbor);
    if (args.agent === 'claude') print(harbor.t.msg.compactKeep);
    else if (args.agent === 'cursor') print(JSON.stringify({ user_message: harbor.t.msg.compactUser }));
  }
}

// ---------- init ----------

function upsertBlock(file, body, marks = BLOCK, re = BLOCK_RE) {
  const block = `${marks[0]}\n${body}\n${marks[1]}`;
  const current = exists(file) ? read(file) : '';
  const next = re.test(current) ? current.replace(re, () => block) : `${current.trim() ? `${current.trimEnd()}\n\n` : ''}${block}\n`;
  if (next === current) return false;
  write(file, next);
  return true;
}

function removeBlock(file, re = BLOCK_RE) {
  if (!exists(file) || !re.test(read(file))) return;
  const rest = read(file).replace(re, '').trimEnd();
  if (rest) write(file, `${rest}\n`); else fs.rmSync(file);
}

function mergeHooks(file, events, base) {
  let config = base;
  if (exists(file)) {
    try { config = JSON.parse(read(file)); } catch { fail('not valid JSON; fix or remove it, then run init again'); }
  }
  if (!config || typeof config !== 'object' || Array.isArray(config)) fail('unexpected content; expected a JSON object');
  if (!config.hooks || typeof config.hooks !== 'object') config.hooks = {};
  for (const [event, entry] of Object.entries(events)) {
    const current = Array.isArray(config.hooks[event]) ? config.hooks[event] : [];
    config.hooks[event] = [...current.filter((e) => !JSON.stringify(e).includes('harbor.mjs')), entry];
  }
  write(file, `${JSON.stringify(config, null, 2)}\n`);
}

function stripHooks(file) {
  if (!exists(file) || !read(file).includes('harbor.mjs')) return;
  let config;
  try { config = JSON.parse(read(file)); } catch { return; }
  if (!config?.hooks || typeof config.hooks !== 'object') return;
  for (const [event, entries] of Object.entries(config.hooks)) {
    if (!Array.isArray(entries)) continue;
    const kept = entries.filter((e) => !JSON.stringify(e).includes('harbor.mjs'));
    if (kept.length) config.hooks[event] = kept; else delete config.hooks[event];
  }
  if (!Object.keys(config.hooks).length) delete config.hooks;
  if (Object.keys(config).length) write(file, `${JSON.stringify(config, null, 2)}\n`); else fs.rmSync(file);
}

const hookConfigs = {
  codex: () => {
    const hook = (event, statusMessage) => ({ type: 'command', command: `node ${SCRIPT} hook ${event} --agent codex`, statusMessage });
    return ['.codex/hooks.json', {
      SessionStart: { matcher: 'startup|resume|clear|compact', hooks: [hook('session-start', 'Loading Memory Harbor context')] },
      PreCompact: { matcher: 'manual|auto', hooks: [hook('pre-compact', 'Memory Harbor snapshot')] },
    }, {}];
  },
  claude: (personal) => {
    const hook = (event) => ({ type: 'command', command: 'node', args: [`\${CLAUDE_PROJECT_DIR}/${SCRIPT}`, 'hook', event, '--agent', 'claude'] });
    return [personal ? '.claude/settings.local.json' : '.claude/settings.json', {
      SessionStart: { matcher: 'startup|resume|clear|compact', hooks: [hook('session-start')] },
      PreCompact: { matcher: 'manual|auto', hooks: [hook('pre-compact')] },
    }, {}, personal ? '.claude/settings.json' : '.claude/settings.local.json'];
  },
  cursor: () => {
    const hook = (event) => ({ command: `node ${SCRIPT} hook ${event} --agent cursor` });
    return ['.cursor/hooks.json', { sessionStart: hook('session-start'), preCompact: hook('pre-compact') }, { version: 1 }];
  },
};

function cmdInit(argv) {
  const args = parseArgs(argv);
  const root = vendoredRoot() ?? process.cwd();
  const at = (...parts) => path.join(root, DIR, ...parts);
  const manifestFile = at('manifest.json');
  let old = null;
  if (exists(manifestFile)) {
    try { old = JSON.parse(read(manifestFile)); } catch { fail('.harbor/manifest.json is not valid JSON; fix or remove it, then run init again.'); }
  }
  const lang = old?.lang ?? (typeof args.lang === 'string' ? args.lang : 'en');
  const t = T[lang] ?? fail(`Unknown language "${lang}". Use en or zh.`);
  const mode = args.mode === undefined ? old?.mode ?? 'team' : args.mode;
  if (!MODES.includes(mode)) fail(`Unknown mode "${mode}". Use ${MODES.join(' or ')}.`);
  const personal = mode === 'personal';
  const agents = args.agents === 'none' ? [] : typeof args.agents === 'string' ? args.agents.split(',').map((a) => a.trim()).filter(Boolean) : AGENTS;
  for (const a of agents) if (!AGENTS.includes(a)) fail(`Unknown agent "${a}". Use ${AGENTS.join(', ')} or none.`);
  const categories = typeof args.domain === 'string' ? args.domain.split(',').map((c) => c.trim().toLowerCase()).filter(Boolean) : [];
  for (const c of categories) if (!CATEGORY_RE.test(c)) fail(`Domain category "${c}" may only contain lowercase letters, digits and hyphens.`);

  const project = old?.project ?? path.basename(root);
  const done = [], notes = [];
  for (const [name, make] of Object.entries(templates)) {
    if (exists(at(name))) continue;
    write(at(name), make(t, project));
    done.push(`created ${DIR}/${name}`);
  }
  if (!exists(at('.gitignore'))) write(at('.gitignore'), 'tmp/\n');
  if (categories.length) {
    const files = readDomain(at);
    for (const c of categories) {
      if (files.has(c)) continue;
      files.set(c, domainHeader(c, t));
      write(at('domain', `${c}.md`), files.get(c));
      done.push(`created ${DIR}/domain/${c}.md`);
    }
    write(at('INDEX.md'), domainIndex(read(at('INDEX.md')), files, t));
  }
  const now = stamp().iso;
  const manifest = { schemaVersion: 1, project, lang, createdAt: now, lastSavedAt: null, lastAgent: null, lastCommit: null, lastTree: null, saveCount: 0, nextTaskId: 1, nextDecisionId: 1, ...old, mode, harborVersion: VERSION };
  write(manifestFile, `${JSON.stringify(manifest, null, 2)}\n`);
  if (!old) done.push(`created ${DIR}/manifest.json`);

  if (path.resolve(SELF) !== path.resolve(root, SCRIPT)) {
    fs.mkdirSync(at('bin'), { recursive: true });
    fs.copyFileSync(SELF, at('bin', 'harbor.mjs'));
    done.push(`installed ${SCRIPT} (${VERSION})`);
  }

  const mine = [`${DIR}/`, 'AGENTS.md'];
  if (upsertBlock(path.join(root, 'AGENTS.md'), t.rules)) done.push('updated AGENTS.md');
  if (agents.includes('claude')) {
    const [name, stale] = personal ? ['CLAUDE.local.md', 'CLAUDE.md'] : ['CLAUDE.md', 'CLAUDE.local.md'];
    removeBlock(path.join(root, stale));
    const shared = path.join(root, 'CLAUDE.md');
    const outside = exists(shared) ? read(shared).replace(BLOCK_RE, '') : '';
    if (!outside.includes('@AGENTS.md') && upsertBlock(path.join(root, name), '@AGENTS.md')) done.push(`updated ${name} (imports AGENTS.md)`);
    mine.push(name);
  }
  for (const agent of agents) {
    const [rel, events, base, stale] = hookConfigs[agent](personal);
    if (stale) stripHooks(path.join(root, stale));
    try { mergeHooks(path.join(root, rel), events, base); done.push(`registered hooks in ${rel}`); mine.push(rel); }
    catch (e) { if (!(e instanceof HarborError)) throw e; notes.push(`Skipped ${rel}: ${e.message}.`); }
  }

  const exclude = git(root, ['rev-parse', '--git-path', 'info/exclude']);
  if (!exclude) {
    if (personal) notes.push('This is not a git repository, so there is nothing to hide from git.');
  } else if (personal) {
    const prefix = git(root, ['rev-parse', '--show-prefix']) ?? '';
    const tracked = mine.filter((f) => git(root, ['ls-files', '--', f]));
    const hidden = mine.filter((f) => !tracked.includes(f) && exists(path.join(root, f)));
    if (upsertBlock(path.resolve(root, exclude), hidden.map((f) => `/${prefix}${f}`).join('\n'), EXCLUDE, EXCLUDE_RE)) done.push(`hid ${hidden.join(', ')} from git in ${exclude}`);
    if (tracked.length) notes.push(`Already tracked by git, so harbor's changes to them still show up in git status: ${tracked.join(', ')}. Leave them out of your commits.`);
  } else removeBlock(path.resolve(root, exclude), EXCLUDE_RE);

  if (old && typeof args.lang === 'string' && args.lang !== lang) notes.push(`This ledger already uses "${lang}"; --lang ${args.lang} was ignored.`);
  if (agents.includes('codex')) notes.push('Codex runs project hooks only after you trust them: open Codex in this project and run /hooks.');
  print(`Memory Harbor ${VERSION} is ready in ${root}`);
  for (const line of done) print(`  ${line}`);
  for (const line of notes) print(`Note: ${line}`);
  print(personal
    ? `Next: ask your agent to fill in ${DIR}/PROJECT.md. Personal mode keeps the ledger out of git, so back it up yourself.`
    : `Next: commit ${DIR}/ and the agent files, then ask your agent to fill in ${DIR}/PROJECT.md.`);
}

function main() {
  const [command, ...rest] = process.argv.slice(2);
  if (command === 'init') return cmdInit(rest);
  if (command === 'save') return cmdSave(rest);
  if (command === 'status') return print(buildContext(open(), false));
  if (command === 'hook') {
    // A hook must never break the agent session, so failures only leave a log line.
    try { return cmdHook(rest); } catch (e) {
      try { const log = path.join(findRoot(), DIR, 'tmp', 'hook.log'); fs.mkdirSync(path.dirname(log), { recursive: true }); fs.appendFileSync(log, `${stamp().iso} ${rest.join(' ')}: ${e.stack ?? e}\n`); } catch { /* nowhere to log */ }
      return undefined;
    }
  }
  if (command === '--version' || command === '-v') return print(VERSION);
  print(HELP);
  if (command && !['help', '--help', '-h'].includes(command)) process.exitCode = 1;
  return undefined;
}

try { main(); } catch (e) {
  if (!(e instanceof HarborError)) throw e;
  process.stderr.write(`harbor: ${e.message}\n`);
  process.exitCode = 1;
}
