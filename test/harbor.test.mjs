import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const CLI = fileURLToPath(new URL('../bin/harbor.mjs', import.meta.url));

function project(...initArgs) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'harbor-test-'));
  process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true }));
  const run = (cmd, args, input) => spawnSync(cmd, args, { cwd: dir, encoding: 'utf8', input });
  const p = {
    dir,
    git: (...args) => run('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args]),
    cli: (...args) => run(process.execPath, [CLI, ...args]),
    vendored: (args, input, cwd = dir) => spawnSync(process.execPath, [path.join(dir, '.harbor/bin/harbor.mjs'), ...args], { cwd, encoding: 'utf8', input }),
    read: (rel) => fs.readFileSync(path.join(dir, rel), 'utf8'),
    write: (rel, text) => { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), text); },
    json: (rel) => JSON.parse(p.read(rel)),
    save: (data) => { p.write('.harbor/tmp/save.json', JSON.stringify(data)); return p.vendored(['save', '--file', '.harbor/tmp/save.json']); },
    commit: (message) => { p.git('add', '-A'); return p.git('commit', '-q', '-m', message); },
  };
  p.git('init', '-q');
  p.write('src/app.js', 'console.log(1);\n');
  if (initArgs[0] !== false) assert.equal(p.cli('init', ...initArgs).status, 0);
  return p;
}

const ok = (result) => { assert.equal(result.status, 0, result.stderr || result.stdout); return result.stdout; };
const section = (text, heading) => text.split(`## ${heading}\n`)[1].split('\n## ')[0].trim();

test('init creates the ledger, the rules block, hooks and the vendored script', () => {
  const p = project();
  for (const f of ['INDEX.md', 'PROJECT.md', 'STATE.md', 'TASKS.md', 'DECISIONS.md', 'JOURNAL.md', 'MAP.md', 'manifest.json', 'bin/harbor.mjs', '.gitignore']) {
    assert.ok(fs.existsSync(path.join(p.dir, '.harbor', f)), f);
  }
  assert.ok(!fs.existsSync(path.join(p.dir, '.harbor/domain')));
  assert.match(p.read('AGENTS.md'), /harbor:begin[\s\S]*When to read it[\s\S]*harbor:end/);
  assert.match(p.read('CLAUDE.md'), /@AGENTS\.md/);
  assert.match(p.json('.codex/hooks.json').hooks.SessionStart[0].hooks[0].command, /hook session-start --agent codex/);
  assert.deepEqual(p.json('.claude/settings.json').hooks.PreCompact[0].hooks[0].args.slice(1), ['hook', 'pre-compact', '--agent', 'claude']);
  assert.equal(p.json('.cursor/hooks.json').version, 1);
  assert.equal(p.json('.harbor/manifest.json').mode, 'team');
});

test('init is repeatable and keeps existing content, hooks and ledger data', () => {
  const p = project(false);
  p.write('AGENTS.md', '# My rules\n\nUse pnpm.\n');
  p.write('.codex/hooks.json', JSON.stringify({ hooks: { SessionStart: [{ hooks: [{ type: 'command', command: 'echo mine' }] }], Stop: [{ hooks: [] }] } }));
  p.write('.cursor/hooks.json', '{ not json');
  const first = ok(p.cli('init'));
  assert.match(first, /Skipped \.cursor\/hooks\.json/);
  assert.equal(p.read('.cursor/hooks.json'), '{ not json');
  ok(p.save({ summary: 'first save', state: { focus: 'keep me' } }));
  ok(p.cli('init', '--lang', 'zh'));
  const agents = p.read('AGENTS.md');
  assert.match(agents, /^# My rules\n\nUse pnpm\./);
  assert.equal(agents.match(/harbor:begin/g).length, 1);
  const hooks = p.json('.codex/hooks.json').hooks;
  assert.equal(hooks.SessionStart.length, 2);
  assert.equal(hooks.SessionStart[0].hooks[0].command, 'echo mine');
  assert.ok(hooks.Stop);
  assert.equal(p.json('.harbor/manifest.json').lang, 'en');
  assert.equal(p.json('.harbor/manifest.json').saveCount, 1);
  assert.match(p.read('.harbor/STATE.md'), /keep me/);
});

test('init --agents and --domain narrow hooks and pre-create domain files', () => {
  const p = project('--agents', 'codex', '--domain', 'rules,roles');
  assert.ok(!fs.existsSync(path.join(p.dir, '.claude')));
  assert.ok(!fs.existsSync(path.join(p.dir, 'CLAUDE.md')));
  assert.match(p.read('.harbor/domain/rules.md'), /^# Business rules/);
  assert.match(p.read('.harbor/INDEX.md'), /- domain\/roles\.md: Roles and permissions/);
  assert.equal(p.cli('init', '--agents', 'nope').status, 1);
});

test('init --mode personal hides the ledger from git and uses personal agent files', () => {
  const p = project(false);
  p.write('AGENTS.md', '# Team rules\n');
  p.write('.gitignore', 'node_modules/\n');
  p.commit('base');
  const out = ok(p.cli('init', '--mode', 'personal'));
  assert.equal(p.json('.harbor/manifest.json').mode, 'personal');
  assert.equal(p.git('status', '--porcelain').stdout, ' M AGENTS.md\n');
  assert.match(out, /tracked by git[^\n]*AGENTS\.md/);
  assert.equal(p.read('.gitignore'), 'node_modules/\n');
  assert.match(p.read('.git/info/exclude'), /# harbor:begin[^\n]*\n\/\.harbor\/\n[\s\S]*# harbor:end/);
  assert.ok(!fs.existsSync(path.join(p.dir, '.claude/settings.json')));
  assert.ok(!fs.existsSync(path.join(p.dir, 'CLAUDE.md')));
  assert.match(p.read('CLAUDE.local.md'), /@AGENTS\.md/);
  assert.deepEqual(p.json('.claude/settings.local.json').hooks.SessionStart[0].hooks[0].args.slice(1), ['hook', 'session-start', '--agent', 'claude']);
  ok(p.save({ summary: 'saved' }));
  assert.match(ok(p.vendored(['status'])), /No file changes since the last save/);
});

test('the mode is remembered and can be switched back to team', () => {
  const p = project('--mode', 'personal');
  ok(p.cli('init'));
  assert.equal(p.json('.harbor/manifest.json').mode, 'personal');
  assert.equal(p.read('.git/info/exclude').match(/harbor:begin/g).length, 1);
  assert.equal(p.git('status', '--porcelain').stdout, '?? src/\n');
  assert.equal(p.cli('init', '--mode', 'solo').status, 1);
  assert.match(ok(p.cli('init', '--mode', 'team')), /Next: commit/);
  assert.equal(p.json('.harbor/manifest.json').mode, 'team');
  assert.doesNotMatch(p.read('.git/info/exclude'), /harbor/);
  assert.ok(!fs.existsSync(path.join(p.dir, '.claude/settings.local.json')));
  assert.ok(!fs.existsSync(path.join(p.dir, 'CLAUDE.local.md')));
  assert.match(p.read('CLAUDE.md'), /@AGENTS\.md/);
  assert.ok(p.json('.claude/settings.json').hooks.SessionStart);
});

test('save writes every part of the ledger from one JSON file', () => {
  const p = project();
  p.commit('init');
  const out = ok(p.save({
    agent: 'codex',
    summary: 'Built login',
    changes: ['src/auth/login.ts'],
    leftOff: 'refresh() is not wired yet',
    state: { focus: 'Token refresh', progress: ['Login done'], next: ['Wire refresh()', 'Add tests'], blockers: [] },
    tasks: { add: [{ title: 'Login endpoint', status: 'doing' }, 'Error messages', { title: 'Old thing', status: 'done' }] },
    decisions: [{ title: 'Token storage', decision: 'httpOnly cookie', why: 'No script access', rejected: 'localStorage' }],
    map: [{ feature: 'Login', files: ['src/auth/login.ts'], symbols: ['login()'], note: 'a | b' }],
    domain: [{ category: 'rules', title: 'Lockout', content: '5 failures lock the account.\n\n```\n## not a heading\n```' }],
  }));
  assert.match(out, /New tasks: T-001 Login endpoint; T-002 Error messages; T-003 Old thing/);
  assert.match(out, /New decision: D-001 Token storage/);

  const journal = p.read('.harbor/JOURNAL.md');
  assert.match(journal, /## \d{4}-\d\d-\d\d \d\d:\d\d \| codex\n- \*\*Summary:\*\* Built login\n- \*\*Changes:\*\* `src\/auth\/login\.ts`\n- \*\*Left off at:\*\* refresh\(\) is not wired yet/);

  const state = p.read('.harbor/STATE.md');
  assert.match(state, /- Last updated: \d{4}-\d\d-\d\d \d\d:\d\d, codex/);
  assert.equal(section(state, 'Current focus'), 'Token refresh');
  assert.equal(section(state, 'Next steps'), '1. Wire refresh()\n2. Add tests');
  assert.equal(section(state, 'Blockers and open questions'), '_None._');

  const tasks = p.read('.harbor/TASKS.md');
  assert.equal(section(tasks, 'In progress'), '- [ ] T-001 Login endpoint');
  assert.equal(section(tasks, 'Backlog'), '- [ ] T-002 Error messages');
  assert.match(section(tasks, 'Done'), /^- \[x\] T-003 Old thing \(\d{4}-\d\d-\d\d\)$/);

  assert.match(p.read('.harbor/DECISIONS.md'), /## D-001 \d{4}-\d\d-\d\d Token storage\n- \*\*Decision:\*\* httpOnly cookie\n- \*\*Why:\*\* No script access\n- \*\*Rejected alternatives:\*\* localStorage\n- \*\*Recorded by:\*\* codex/);
  assert.match(p.read('.harbor/MAP.md'), /\| Login \| `src\/auth\/login\.ts` \| `login\(\)` \| a \\\| b \|/);
  assert.match(p.read('.harbor/domain/rules.md'), /^# Business rules\n\n> .+\n\n## Lockout\n5 failures lock the account\./);
  assert.match(p.read('.harbor/INDEX.md'), /harbor:domain-begin[^\n]*\n- domain\/rules\.md: Business rules/);

  const m = p.json('.harbor/manifest.json');
  assert.equal(m.lastAgent, 'codex');
  assert.equal(m.saveCount, 1);
  assert.equal(m.nextTaskId, 4);
  assert.equal(m.nextDecisionId, 2);
  assert.match(m.lastCommit, /^[0-9a-f]{40}$/);
  assert.match(m.lastTree, /^[0-9a-f]{40}$/);
});

test('later saves move tasks, keep untouched state and update entries in place', () => {
  const p = project();
  ok(p.save({ summary: 'one', state: { focus: 'A', next: ['x'] }, tasks: { add: ['first', 'second'] }, map: [{ feature: 'Login', files: ['a.ts'], note: 'old note' }], domain: [{ category: 'rules', title: 'R1', content: 'v1' }, { category: 'billing', title: 'Invoices', content: 'monthly' }] }));
  ok(p.save({ summary: 'two', state: { focus: 'B' }, tasks: { start: ['T-002'], done: ['t-1'] }, map: [{ feature: 'login', files: ['b.ts'] }, { feature: 'Signup', files: ['c.ts'] }], domain: [{ category: 'rules', title: 'R1', content: 'v2' }, { category: 'rules', title: 'R2', content: 'new' }], decisions: [{ title: 'D one', decision: 'x' }, { title: 'D two', decision: 'y' }] }));

  const state = p.read('.harbor/STATE.md');
  assert.equal(section(state, 'Current focus'), 'B');
  assert.equal(section(state, 'Next steps'), '1. x');

  const tasks = p.read('.harbor/TASKS.md');
  assert.equal(section(tasks, 'In progress'), '- [ ] T-002 second');
  assert.equal(section(tasks, 'Backlog'), '_None._');
  assert.match(section(tasks, 'Done'), /^- \[x\] T-001 first \(/);

  const map = p.read('.harbor/MAP.md');
  assert.match(map, /\| login \| `b\.ts` \|  \| old note \|/);
  assert.match(map, /\| Signup \| `c\.ts` \|/);
  assert.equal(map.match(/ogin \|/g).length, 1);

  const rules = p.read('.harbor/domain/rules.md');
  assert.match(rules, /## R1\nv2\n\n## R2\nnew/);
  assert.ok(!rules.includes('v1'));
  assert.match(p.read('.harbor/domain/billing.md'), /^# billing\n\n## Invoices\nmonthly/);
  assert.match(p.read('.harbor/INDEX.md'), /- domain\/billing\.md: billing\n- domain\/rules\.md: Business rules/);

  const journal = p.read('.harbor/JOURNAL.md');
  assert.ok(journal.indexOf('two') < journal.indexOf('one'));
  const decisions = p.read('.harbor/DECISIONS.md');
  assert.ok(decisions.indexOf('D-002') < decisions.indexOf('D-001'));
});

test('invalid input fails without writing anything', () => {
  const p = project();
  ok(p.save({ summary: 'base' }));
  const before = p.read('.harbor/JOURNAL.md') + p.read('.harbor/manifest.json');
  for (const [bad, message] of [
    [{ changes: ['a'] }, /"summary" is required/],
    [{ summary: 's', tasks: { done: ['T-099'] } }, /T-099 does not exist/],
    [{ summary: 's', tasks: { done: ['nope'] } }, /not a task id/],
    [{ summary: 's', domain: [{ category: '../x', title: 't', content: 'c' }] }, /Domain category/],
    [{ summary: 's', decisions: [{ title: 't' }] }, /decisions\[\]\.decision/],
  ]) {
    const r = p.save(bad);
    assert.equal(r.status, 1);
    assert.match(r.stderr, message);
  }
  p.write('.harbor/tmp/save.json', '{ broken');
  assert.match(p.vendored(['save', '--file', '.harbor/tmp/save.json']).stderr, /not valid JSON/);
  assert.equal(p.read('.harbor/JOURNAL.md') + p.read('.harbor/manifest.json'), before);
});

test('save works from flags, stdin, and UTF-16 or BOM files', () => {
  const p = project();
  ok(p.vendored(['save', '--summary', 'by hand', '--next', 'step one', '--next', 'step two', '--add-task', 'a task', '--agent', 'me']));
  assert.equal(section(p.read('.harbor/STATE.md'), 'Next steps'), '1. step one\n2. step two');
  ok(p.vendored(['save', '--summary', 'close it', '--done', 'T-001']));
  assert.match(section(p.read('.harbor/TASKS.md'), 'Done'), /T-001 a task/);
  ok(p.vendored(['save', '--stdin'], JSON.stringify({ summary: 'from stdin 中文' })));
  fs.writeFileSync(path.join(p.dir, 'utf16.json'), Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(JSON.stringify({ summary: 'utf16 内容' }), 'utf16le')]));
  ok(p.vendored(['save', '--file', 'utf16.json']));
  fs.writeFileSync(path.join(p.dir, 'bom.json'), `\uFEFF${JSON.stringify({ summary: 'with bom' })}`);
  ok(p.vendored(['save', '--file', 'bom.json']));
  const journal = p.read('.harbor/JOURNAL.md');
  for (const text of ['by hand', '| me', 'from stdin 中文', 'utf16 内容', 'with bom']) assert.ok(journal.includes(text), text);
  assert.equal(p.vendored(['save']).status, 1);
});

test('the Chinese ledger uses Chinese headings end to end', () => {
  const p = project('--lang', 'zh');
  assert.match(p.read('AGENTS.md'), /什么时候读/);
  ok(p.save({ agent: 'codex', summary: '完成登录', state: { focus: '令牌刷新', next: ['接入拦截器'] }, tasks: { add: ['补充错误提示'] }, domain: [{ category: 'rules', title: '登录锁定', content: '连续失败 5 次锁定 15 分钟' }] }));
  assert.equal(section(p.read('.harbor/STATE.md'), '当前焦点'), '令牌刷新');
  assert.match(p.read('.harbor/STATE.md'), /- 最后更新: \d{4}/);
  assert.equal(section(p.read('.harbor/TASKS.md'), '待办'), '- [ ] T-001 补充错误提示');
  assert.match(p.read('.harbor/domain/rules.md'), /^# 业务规则[\s\S]*## 登录锁定\n连续失败 5 次锁定 15 分钟/);
  assert.match(ok(p.vendored(['status'])), /上次保存：[\s\S]*当前焦点\n令牌刷新/);
});

test('old journal entries and done tasks move to the archive', () => {
  const p = project();
  ok(p.save({ summary: 'seed', tasks: { add: Array.from({ length: 32 }, (_, i) => ({ title: `task ${i + 1}`, status: 'done' })) } }));
  for (let i = 1; i <= 22; i++) ok(p.vendored(['save', '--summary', `entry ${i}`]));
  const journal = p.read('.harbor/JOURNAL.md');
  assert.equal(journal.match(/^## /gm).length, 20);
  assert.ok(journal.includes('entry 22') && !journal.includes('entry 2\n'));
  const archive = p.read('.harbor/archive/JOURNAL.md');
  assert.equal(archive.match(/^## /gm).length, 3);
  assert.ok(archive.indexOf('entry 2\n') < archive.indexOf('entry 1\n'));
  assert.ok(archive.indexOf('entry 1\n') < archive.indexOf('seed'));
  assert.equal(section(p.read('.harbor/TASKS.md'), 'Done').split('\n').length, 30);
  assert.equal(p.read('.harbor/archive/TASKS.md').match(/^- \[x\]/gm).length, 2);
});

test('status reports file changes since the last save, not mere commits', () => {
  const p = project();
  p.commit('init');
  p.write('src/app.js', 'console.log(2);\n');
  ok(p.save({ agent: 'codex', summary: 'changed app', tasks: { add: [{ title: 'Ship it', status: 'doing' }] } }));
  assert.match(ok(p.vendored(['status'])), /No file changes since the last save/);
  p.commit('commit the saved work');
  const quiet = ok(p.vendored(['status']));
  assert.match(quiet, /No file changes since the last save/);
  assert.match(quiet, /--- Tasks in progress ---\n- \[ \] T-001 Ship it/);
  assert.match(quiet, /--- Latest journal entry ---\n## .* \| codex\n- \*\*Summary:\*\* changed app/);
  p.write('src/new 文件.js', 'x\n');
  p.write('src/app.js', 'console.log(3);\n');
  p.commit('more work');
  p.write('README.md', 'hi\n');
  assert.match(ok(p.vendored(['status'])), /WARNING: 3 file\(s\) changed since the last save \(2 new commit\(s\)\).*README\.md, src\/app\.js, src\/new 文件\.js/);
});

test('session-start hook injects context in each agent format', () => {
  const p = project();
  ok(p.save({ summary: 's', state: { focus: 'The focus' } }));
  const codex = JSON.parse(ok(p.vendored(['hook', 'session-start', '--agent', 'codex'], JSON.stringify({ source: 'startup' }))));
  assert.equal(codex.hookSpecificOutput.hookEventName, 'SessionStart');
  assert.match(codex.hookSpecificOutput.additionalContext, /\[Memory Harbor\][\s\S]*The focus/);
  assert.ok(!codex.hookSpecificOutput.additionalContext.includes('just compacted'));
  const compact = JSON.parse(ok(p.vendored(['hook', 'session-start', '--agent', 'claude'], JSON.stringify({ source: 'compact' }))));
  assert.match(compact.hookSpecificOutput.additionalContext, /just compacted/);
  const cursor = JSON.parse(ok(p.vendored(['hook', 'session-start', '--agent', 'cursor'], '')));
  assert.match(cursor.additional_context, /The focus/);
  const sub = path.join(p.dir, 'src');
  assert.match(ok(p.vendored(['hook', 'session-start', '--agent', 'codex'], '{}', sub)), /The focus/);
});

test('pre-compact hook records one snapshot of unsaved changes', () => {
  const p = project();
  p.commit('init');
  ok(p.save({ summary: 'saved' }));
  assert.equal(ok(p.vendored(['hook', 'pre-compact', '--agent', 'codex'], '{}')), '');
  assert.ok(!p.read('.harbor/JOURNAL.md').includes('auto-snapshot'));
  p.write('src/app.js', 'changed\n');
  assert.match(ok(p.vendored(['hook', 'pre-compact', '--agent', 'claude'], '{}')), /preserve the current task/);
  assert.match(JSON.parse(ok(p.vendored(['hook', 'pre-compact', '--agent', 'cursor'], '{}'))).user_message, /compacted/);
  const journal = p.read('.harbor/JOURNAL.md');
  assert.equal(journal.match(/auto-snapshot before compaction, unverified/g).length, 1);
  assert.match(journal, /- \*\*Files changed since last save:\*\* src\/app\.js/);
  assert.match(ok(p.vendored(['status'])), /WARNING: 1 file\(s\) changed[\s\S]*Latest journal entry ---\n## .* \| unknown\n- \*\*Summary:\*\* saved/);
});

test('hooks stay silent and succeed when something is wrong', () => {
  const p = project();
  p.write('.harbor/manifest.json', '{ broken');
  const r = p.vendored(['hook', 'session-start', '--agent', 'codex'], '{}');
  assert.equal(r.status, 0);
  assert.equal(r.stdout, '');
  assert.match(p.read('.harbor/tmp/hook.log'), /manifest\.json/);
  const outside = spawnSync(process.execPath, [CLI, 'hook', 'session-start', '--agent', 'codex'], { cwd: os.tmpdir(), encoding: 'utf8', input: '{}' });
  assert.equal(outside.status, 0);
  assert.equal(outside.stdout, '');
  assert.equal(spawnSync(process.execPath, [CLI, 'status'], { cwd: os.tmpdir(), encoding: 'utf8' }).status, 1);
});

test('package.json and the script report the same version', () => {
  const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(spawnSync(process.execPath, [CLI, '--version'], { encoding: 'utf8' }).stdout.trim(), pkg.version);
});
