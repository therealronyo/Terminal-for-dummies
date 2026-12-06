const test = require('node:test');
const assert = require('node:assert/strict');
const { load, fakeTerminal } = require('./load');

const app = load();

function shell(setup) {
  const fs = new app.FileSystem();
  if (setup) fs.setupForLesson(setup);
  const term = fakeTerminal();
  const cmd = new app.CommandHandler(fs, term);
  const run = (line) => { term.clear(); term.history.push(line); cmd.execute(line); return term.text(); };
  return { fs, term, cmd, run };
}

test('navigation: cd, pwd, cd .. and cd -', () => {
  const { fs, run } = shell();
  run('cd Documents');
  assert.equal(fs.getPathString(), '~/Documents');
  assert.equal(run('pwd'), '/Users/designer/Documents');
  run('cd ..');
  assert.equal(fs.getPathString(), '~');
  assert.match(run('cd -'), /Documents/);
});

test('files: mkdir -p, touch, cp, mv, rm', () => {
  const { fs, run } = shell();
  run('mkdir -p a/b/c');
  assert.ok(fs.isDir('a/b/c'));
  run('touch a/x.txt');
  run('cp a/x.txt a/y.txt');
  run('mv a/y.txt a/z.txt');
  assert.ok(fs.exists('a/z.txt') && !fs.exists('a/y.txt'));
  assert.match(run('rm a'), /is a directory/);
  run('rm -r a');
  assert.ok(!fs.exists('a'));
});

test('redirection and pipes', () => {
  const { run } = shell();
  run('echo one > f.txt');
  run('echo two >> f.txt');
  assert.equal(run('cat f.txt'), 'one\ntwo');
  assert.equal(run('cat Documents/todo.md | grep Learn | wc -l').trim(), '2');
  assert.equal(run('ls Documents | grep md'), 'todo.md');
  assert.equal(run('head -n 1 Documents/todo.md'), '# Todo');
  assert.equal(run('ls | sort -r | head -1'), 'projects');
  run('ls Documents > list.txt');
  assert.equal(run('cat list.txt'), 'notes.txt\ntodo.md');
  assert.match(run('ls |'), /parse error/);
});

test('typo help: commands, case and paths', () => {
  const { run } = shell();
  assert.match(run('sl'), /Did you mean: ls\?/);
  assert.match(run('LS'), /Commands are lowercase/);
  assert.match(run('dir'), /you'd type: ls/);
  assert.match(run('cd documents'), /case-sensitive: try cd Documents/);
  assert.match(run('cat Documents/todo.mdd'), /Did you mean: cat Documents\/todo\.md\?/);
  assert.match(run('git comit'), /Did you mean: git commit\?/);
});

test('git: commit, branch, merge conflict', () => {
  const { fs, run } = shell(10);
  run('git switch -c idea');
  run('echo "<p>Mine</p>" > note.html');
  run('git add .');
  run('git commit -m "Mine"');
  run('git switch main');
  run('echo "<p>Theirs</p>" > note.html');
  run('git add .');
  run('git commit -m "Theirs"');
  assert.match(run('git merge idea'), /CONFLICT/);
  assert.equal(JSON.stringify([...fs.getGitState().conflicts]), '["note.html"]');
  run('echo "<p>Both</p>" > note.html');
  run('git add note.html');
  run('git commit -m "Merge"');
  const state = fs.getGitState();
  assert.equal(state.conflicts.length, 0);
  assert.equal(state.commits[0].parents.length, 2);
});

test('git: push is rejected until you pull', () => {
  const { fs, run } = shell(8);
  run('echo hi >> README.md');
  run('git commit -am "Mine"');
  fs.git.remoteCommit('sam/portfolio', 'main', { 'x.txt': 'x' }, 'Sam', 'Sam <s@example.com>');
  assert.match(run('git push'), /rejected/);
  run('git pull');
  run('git push');
  assert.equal(fs.getGitState().refs.main, fs.git.remotes['sam/portfolio'].refs.main);
});

test('ASCII boxes are rectangles', () => {
  for (const key of ['logoSmall', 'welcome', 'lessonComplete', 'allDone']) {
    const widths = new Set(app.AsciiArt[key].split('\n').filter(Boolean).map(l => [...l].length));
    assert.equal(widths.size, 1, `${key} has lines of different widths`);
  }
});

test('every lesson task has an instruction, hint and explanation', () => {
  assert.equal(app.LESSONS.length, 10);
  for (const lesson of app.LESSONS) {
    assert.ok(lesson.recap && lesson.recap.length, `lesson ${lesson.id} has no recap`);
    for (const task of lesson.tasks) {
      assert.ok(task.instruction && task.hint && task.why, `lesson ${lesson.id}: ${task.instruction}`);
      assert.equal(typeof task.check, 'function');
    }
  }
});

test('hints: a nudge first, the answer later', () => {
  const h = app.splitHint('cd = Change Directory. Type: cd projects');
  assert.equal(h.nudge, 'cd = Change Directory.');
  assert.equal(h.full, 'cd = Change Directory. Type: cd projects');
  assert.equal(app.splitHint('Type: ls').nudge, '');
});

test('lessons 1–3 check what happened, not the exact words typed', () => {
  const { fs, run } = shell(2);
  const lessons = new app.LessonManager();
  lessons.startLesson(2);
  const doStep = (line) => { run(line); return lessons.checkCommand(line, fs); };
  assert.ok(doStep('cd ~/projects/').completed);           // not literally "cd projects"
  assert.ok(doStep('mkdir -p ~/projects/my-app').completed);
  assert.ok(!doStep('cd ~').completed);                     // wrong folder
  assert.ok(doStep('cd projects/my-app').completed);
});

test('lesson journal is saved per lesson', () => {
  const lessons = new app.LessonManager();
  lessons.saveJournal(3, [{ c: 'cd Documents' }]);
  // (objects from the sandbox: compare as JSON)
  assert.equal(JSON.stringify(lessons.loadJournal(3)), '[{"c":"cd Documents"}]');
  lessons.saveJournal(3, []);
  assert.equal(lessons.loadJournal(3).length, 0);
});
