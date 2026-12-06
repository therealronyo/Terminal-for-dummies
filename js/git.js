// ============================================
// Fake Git Engine — commits, branches, remotes, merges
// ============================================
//
// A small but honest model of git:
//  - every commit stores its parents and a snapshot of every file
//  - the index (staging area) is a full snapshot, like real git
//  - branches are names pointing at commits; HEAD names the current branch
//  - "GitHub" is a set of fake remote repositories that live in memory,
//    shared by every repo in this practice terminal
//
// Each command returns lines of output; commands.js prints them.

class GitEngine {
  constructor(fs) {
    this.fs = fs;
    this.objects = {};  // hash -> { hash, parents, tree, message, author, date }
    this.remotes = {};  // 'owner/name' -> { refs: { branch: hash }, head: 'main' }
    this.lastTime = 0;
    this.out = [];
  }

  static ME = 'Designer <designer@example.com>';

  // ---------- small helpers ----------
  _line(text = '', cls = '') { this.out.push({ text, cls }); }
  _err(text) { this._line(text, 'error'); }

  _now() {
    const t = Math.max(Date.now(), this.lastTime + 1000);
    this.lastTime = t;
    return t;
  }

  _newHash() {
    let h;
    do { h = Math.random().toString(16).slice(2, 9).padEnd(7, '0'); } while (this.objects[h]);
    return h;
  }

  _commit(tree, parents, message, author = GitEngine.ME, date = this._now()) {
    const hash = this._newHash();
    this.objects[hash] = { hash, parents, tree: { ...tree }, message, author, date };
    return hash;
  }

  _tree(hash) { return hash && this.objects[hash] ? this.objects[hash].tree : {}; }

  _ancestors(hash) {
    const seen = new Set();
    const stack = hash ? [hash] : [];
    while (stack.length) {
      const h = stack.pop();
      if (seen.has(h)) continue;
      seen.add(h);
      stack.push(...this.objects[h].parents);
    }
    return seen;
  }

  _isAncestor(a, b) { return !!a && this._ancestors(b).has(a); }

  _mergeBase(a, b) {
    const fromA = this._ancestors(a);
    const queue = [b];
    const seen = new Set();
    while (queue.length) {
      const h = queue.shift();
      if (seen.has(h)) continue;
      seen.add(h);
      if (fromA.has(h)) return h;
      queue.push(...this.objects[h].parents);
    }
    return null;
  }

  _history(starts) {
    const all = new Set();
    starts.filter(Boolean).forEach(h => this._ancestors(h).forEach(x => all.add(x)));
    return [...all].map(h => this.objects[h]).sort((x, y) => y.date - x.date);
  }

  _count(from, to) {
    // commits reachable from "to" but not from "from"
    const exclude = this._ancestors(from);
    return [...this._ancestors(to)].filter(h => !exclude.has(h)).length;
  }

  static _union(...objs) {
    return [...new Set(objs.flatMap(o => Object.keys(o)))].sort();
  }

  static _short(url) {
    const slug = GitEngine.slug(url);
    return slug ? `github.com:${slug}.git` : url;
  }

  // 'https://github.com/sam/portfolio.git', 'git@github.com:sam/portfolio' -> 'sam/portfolio'
  static slug(url) {
    const m = String(url || '').match(/github\.com[:/]+([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/);
    return m ? `${m[1]}/${m[2]}` : null;
  }

  // ---------- repository lookup ----------
  _repo() {
    const cur = this.fs.currentPath;
    for (let i = cur.length; i >= 1; i--) {
      const root = cur.slice(0, i);
      const repo = this.fs.gitRepos[root.join('/')];
      if (repo) return { root, repo };
    }
    return null;
  }

  _newRepo() {
    return {
      head: 'main',       // current branch name
      prevHead: null,
      refs: {},           // branch -> commit hash (a branch exists once it has a commit)
      index: {},          // path -> content (the staging area, a full snapshot)
      remotes: {},        // name -> url
      remoteRefs: {},     // 'origin/main' -> hash
      upstream: {},       // local branch -> 'origin/main'
      merging: null,      // { theirs, label, message, conflicts: Set }
    };
  }

  _headHash(repo) { return repo.refs[repo.head] || null; }

  _resolveRef(repo, name) {
    if (!name) return null;
    if (name === 'HEAD') return this._headHash(repo);
    if (repo.refs[name]) return repo.refs[name];
    if (repo.remoteRefs[name]) return repo.remoteRefs[name];
    if (name.startsWith('remotes/') && repo.remoteRefs[name.slice(8)]) return repo.remoteRefs[name.slice(8)];
    if (/^[0-9a-f]{4,}$/.test(name)) {
      const hit = Object.keys(this.objects).filter(h => h.startsWith(name));
      if (hit.length === 1) return hit[0];
    }
    return null;
  }

  // What changed between HEAD, the index and the working folder
  _changes(root, repo) {
    const H = this._tree(this._headHash(repo));
    const I = repo.index;
    const W = this.fs._repoFiles(root);
    const conflicts = repo.merging ? repo.merging.conflicts : new Set();
    const staged = [];
    const unstaged = [];
    for (const p of GitEngine._union(H, I)) {
      if (conflicts.has(p) || H[p] === I[p]) continue;
      staged.push({ file: p, kind: !(p in H) ? 'new file' : !(p in I) ? 'deleted' : 'modified' });
    }
    for (const p of Object.keys(I).sort()) {
      if (conflicts.has(p)) continue;
      if (!(p in W)) unstaged.push({ file: p, kind: 'deleted' });
      else if (W[p] !== I[p]) unstaged.push({ file: p, kind: 'modified' });
    }
    const untracked = Object.keys(W).filter(p => !(p in I) && !conflicts.has(p)).sort();
    return { H, I, W, staged, unstaged, untracked, conflicts: [...conflicts].sort() };
  }

  // Path in the repo -> path as seen from the current folder
  _rel(root, p) {
    const here = this.fs.currentPath.slice(root.length);
    const parts = p.split('/');
    let i = 0;
    while (i < here.length && i < parts.length - 1 && here[i] === parts[i]) i++;
    return '../'.repeat(here.length - i) + parts.slice(i).join('/');
  }

  // Put a snapshot into the working folder and index.
  // Paths in "keep" (local changes we must not touch) are left alone.
  _applyTree(root, repo, from, to, keep = new Set()) {
    for (const p of GitEngine._union(from, to)) {
      if (keep.has(p) || from[p] === to[p]) continue;
      const path = [...root, ...p.split('/')];
      if (p in to) {
        this.fs._writeFileAt(path, to[p]);
        repo.index[p] = to[p];
      } else {
        this.fs._deleteFileAt(path);
        delete repo.index[p];
      }
    }
  }

  // Files with local changes (staged or not)
  _dirty(ch) {
    return new Set([...ch.staged, ...ch.unstaged].map(c => c.file));
  }

  // State used by lesson checks
  state() {
    const r = this._repo();
    if (!r) return null;
    const { root, repo } = r;
    const ch = this._changes(root, repo);
    return {
      root,
      branch: repo.head,
      branches: Object.keys(repo.refs).sort(),
      staged: ch.staged.map(c => c.file),
      modified: ch.unstaged.map(c => c.file),
      untracked: ch.untracked,
      conflicts: ch.conflicts,
      merging: !!repo.merging,
      commits: this._history([this._headHash(repo)]),
      remotes: { ...repo.remotes },
      remoteRefs: { ...repo.remoteRefs },
      upstream: { ...repo.upstream },
      head: this._headHash(repo),
      refs: { ...repo.refs },
      repo,
    };
  }

  // ---------- fake GitHub ----------
  // spec: { head: 'main', branches: { main: [ { message, files: {path: content|null}, author, daysAgo } ] } }
  createRemote(slug, spec) {
    const remote = { refs: {}, head: spec.head || 'main' };
    for (const [branch, commits] of Object.entries(spec.branches || {})) {
      let hash = remote.refs[branch] || null;
      let tree = { ...this._tree(hash) };
      for (const c of commits) {
        for (const [p, v] of Object.entries(c.files || {})) {
          if (v === null) delete tree[p]; else tree[p] = v;
        }
        const date = c.daysAgo !== undefined ? Date.now() - c.daysAgo * 86400000 : this._now();
        hash = this._commit(tree, hash ? [hash] : [], c.message, c.author || GitEngine.ME, date);
      }
      remote.refs[branch] = hash;
    }
    this.remotes[slug] = remote;
    return remote;
  }

  // A teammate pushes a commit straight to GitHub
  remoteCommit(slug, branch, files, message, author) {
    const remote = this.remotes[slug];
    if (!remote) return null;
    const parent = remote.refs[branch] || null;
    const tree = { ...this._tree(parent) };
    for (const [p, v] of Object.entries(files)) {
      if (v === null) delete tree[p]; else tree[p] = v;
    }
    remote.refs[branch] = this._commit(tree, parent ? [parent] : [], message, author);
    return remote.refs[branch];
  }

  // ---------- pull requests (live on the pretend GitHub) ----------
  // A branch that is on GitHub, is not the default branch, has commits the
  // default branch lacks, and has no open PR yet: GitHub offers "Compare & pull request".
  pullSuggestions(slug) {
    const remote = this.remotes[slug];
    if (!remote) return [];
    const main = remote.refs[remote.head];
    const pulls = remote.pulls || [];
    return Object.keys(remote.refs).filter(b => b !== remote.head &&
      !pulls.some(p => p.from === b && p.state === 'open') &&
      this._count(main, remote.refs[b]) > 0);
  }

  createPull(slug, branch, title, author = 'designer') {
    const remote = this.remotes[slug];
    if (!remote || !remote.refs[branch]) return { error: `There is no branch '${branch}' on GitHub yet. Push it first: git push -u origin ${branch}` };
    if (branch === remote.head) return { error: `You can't open a pull request from ${branch} into itself. Make a branch, push it, then open the PR.` };
    remote.pulls = remote.pulls || [];
    const existing = remote.pulls.find(p => p.from === branch && p.state === 'open');
    if (existing) return { error: `Pull request #${existing.id} is already open for ${branch}.`, pull: existing };
    const head = remote.refs[branch];
    const pull = {
      id: remote.pulls.length + 1,
      title: title || this.objects[head].message,
      from: branch,
      to: remote.head,
      author,
      state: 'open',
      review: null,          // 'approved' | 'changes'
      comments: [],          // { author, text }
      openedAt: this._now(),
      headAtOpen: head,
    };
    remote.pulls.push(pull);
    return { pull };
  }

  pullInfo(slug, pull) {
    const remote = this.remotes[slug];
    const main = remote.refs[pull.to];
    const head = pull.state === 'merged' ? pull.mergedHead : remote.refs[pull.from];
    if (!head) return { commits: [], files: [], mergeable: false };
    const base = pull.state === 'merged' ? pull.mergeBase : this._mergeBase(main, head);
    const commits = this._history([head]).filter(c => !this._ancestors(base).has(c.hash));
    const from = this._tree(base), to = this._tree(head);
    const files = GitEngine._union(from, to).filter(p => from[p] !== to[p]).map(p => ({
      path: p,
      diff: GitEngine.diffLines(from[p], to[p]),
    }));
    let mergeable = true;
    if (pull.state === 'open') mergeable = !this.mergeTrees(from, this._tree(main), to, pull.from).conflicts.length;
    return { commits, files, mergeable, head };
  }

  mergePull(slug, id, mergedBy = 'designer') {
    const remote = this.remotes[slug];
    const pull = remote && (remote.pulls || []).find(p => p.id === id);
    if (!pull || pull.state !== 'open') return { error: 'That pull request is not open.' };
    const main = remote.refs[pull.to];
    const head = remote.refs[pull.from];
    if (!head) return { error: `The branch ${pull.from} is gone from GitHub.` };
    const base = this._mergeBase(main, head);
    const m = this.mergeTrees(this._tree(base), this._tree(main), this._tree(head), pull.from);
    if (m.conflicts.length) return { error: 'This branch has conflicts that must be resolved first.' };
    const owner = slug.split('/')[0];
    remote.refs[pull.to] = this._commit(m.result, [main, head],
      `Merge pull request #${pull.id} from ${mergedBy === owner ? owner : mergedBy}/${pull.from}`, `${mergedBy} <${mergedBy}@example.com>`);
    Object.assign(pull, { state: 'merged', mergedHead: head, mergeBase: base, mergedAt: this._now() });
    return { pull };
  }

  deleteRemoteBranch(slug, branch) {
    const remote = this.remotes[slug];
    if (!remote || branch === remote.head) return false;
    delete remote.refs[branch];
    return true;
  }

  // The repo's GitHub address for the current folder, if any
  originSlug() {
    const r = this._repo();
    if (!r) return null;
    const url = r.repo.remotes.origin;
    return url ? GitEngine.slug(url) : null;
  }

  // ---------- entry point ----------
  run(args) {
    this.out = [];
    const [sub, ...rest] = args;
    const needsRepo = !['init', 'clone', undefined, 'help', '--help', 'version', '--version'].includes(sub);
    const r = this._repo();
    if (needsRepo && !this.handlers[sub]) {
      this._err(`git: '${sub}' is not a git command in this practice terminal. Type 'help' to see the ones you can use.`);
      const near = typeof closestWord === 'function' ? closestWord(String(sub), Object.keys(this.handlers)) : null;
      if (near) this._line(`Did you mean: git ${near}?`, 'info');
      return this.out;
    }
    if (needsRepo && !r) {
      this._err('fatal: not a git repository (or any of the parent directories): .git');
      this._line("Tip: cd into a project folder first, or run 'git init' to start one here.", 'info');
      return this.out;
    }
    if (sub === undefined || sub === 'help' || sub === '--help') {
      this._line('usage: git <command>');
      this._line("Try: git status, git add, git commit, git log, git switch, git pull, git push. Type 'help' for the full list.", 'info');
      return this.out;
    }
    if (sub === 'version' || sub === '--version') { this._line('git version 2.47.0 (practice edition)'); return this.out; }
    this.handlers[sub].call(this, rest, r);
    return this.out;
  }

  get handlers() {
    return {
      init: this.init, clone: this.clone, status: this.status, add: this.add,
      commit: this.commitCmd, log: this.log, diff: this.diff, restore: this.restore,
      branch: this.branch, switch: this.switchCmd, checkout: this.checkout,
      merge: this.merge, fetch: this.fetch, pull: this.pull, push: this.push,
      remote: this.remote,
    };
  }

  // ---------- commands ----------
  init() {
    const key = this.fs.currentPath.join('/');
    const where = this.fs.pwd() + '/.git/';
    if (this.fs.gitRepos[key]) { this._line(`Reinitialized existing Git repository in ${where}`, 'warning'); return; }
    this.fs.gitRepos[key] = this._newRepo();
    this._line(`Initialized empty Git repository in ${where}`, 'success');
  }

  clone(args) {
    const pos = args.filter(a => !a.startsWith('-'));
    const url = pos[0];
    if (!url) { this._err('usage: git clone <url> [folder]'); return; }
    const slug = GitEngine.slug(url);
    const remote = slug && this.remotes[slug];
    if (!remote) {
      this._err('remote: Repository not found.');
      this._err(`fatal: repository '${url}' not found`);
      return;
    }
    const dir = pos[1] || slug.split('/')[1];
    if (this.fs.exists(dir)) {
      this._err(`fatal: destination path '${dir}' already exists and is not an empty directory.`);
      return;
    }
    const made = this.fs.mkdir(dir);
    if (made.error) { this._err(`fatal: could not create work tree dir '${dir}'`); return; }
    const root = this.fs._resolve(dir);
    const repo = this._newRepo();
    this.fs.gitRepos[root.join('/')] = repo;
    repo.remotes.origin = url;
    for (const [b, h] of Object.entries(remote.refs)) repo.remoteRefs[`origin/${b}`] = h;
    const def = remote.refs[remote.head] ? remote.head : Object.keys(remote.refs)[0];
    this._line(`Cloning into '${dir}'...`);
    if (!def) { this._line('warning: You appear to have cloned an empty repository.', 'warning'); return; }
    repo.head = def;
    repo.refs[def] = remote.refs[def];
    repo.upstream[def] = `origin/${def}`;
    this._applyTree(root, repo, {}, this._tree(repo.refs[def]));
    const n = this._ancestors(repo.refs[def]).size;
    this._line(`Receiving objects: 100% (${n * 3}/${n * 3}), done.`, 'info');
    this._line(`Now 'cd ${dir}' to go into the project.`, 'info');
  }

  status(args, { root, repo }) {
    const ch = this._changes(root, repo);
    const head = this._headHash(repo);
    this._line(`On branch ${repo.head}`);
    const up = repo.upstream[repo.head];
    if (up && repo.remoteRefs[up] && head) {
      const ahead = this._count(repo.remoteRefs[up], head);
      const behind = this._count(head, repo.remoteRefs[up]);
      const s = n => (n === 1 ? '' : 's');
      if (!ahead && !behind) this._line(`Your branch is up to date with '${up}'.`);
      else if (ahead && !behind) { this._line(`Your branch is ahead of '${up}' by ${ahead} commit${s(ahead)}.`); this._line('  (use "git push" to publish your local commits)', 'info'); }
      else if (!ahead && behind) { this._line(`Your branch is behind '${up}' by ${behind} commit${s(behind)}, and can be fast-forwarded.`); this._line('  (use "git pull" to update your local branch)', 'info'); }
      else { this._line(`Your branch and '${up}' have diverged,`); this._line(`and have ${ahead} and ${behind} different commits each, respectively.`); this._line('  (use "git pull" to merge the remote branch into yours)', 'info'); }
    }
    if (!head) { this._line(''); this._line('No commits yet'); }
    if (repo.merging) {
      this._line('');
      if (ch.conflicts.length) {
        this._line('You have unmerged paths.');
        this._line('  (fix conflicts and run "git commit")', 'info');
        this._line('  (use "git merge --abort" to abort the merge)', 'info');
      } else {
        this._line('All conflicts fixed but you are still merging.');
        this._line('  (use "git commit" to conclude merge)', 'info');
      }
    }
    const pad = k => (k + ':').padEnd(12);
    if (ch.staged.length) {
      this._line('');
      this._line('Changes to be committed:');
      this._line('  (use "git restore --staged <file>..." to unstage)', 'info');
      ch.staged.forEach(c => this._line(`        ${pad(c.kind)}${this._rel(root, c.file)}`, 'success'));
    }
    if (ch.conflicts.length) {
      this._line('');
      this._line('Unmerged paths:');
      this._line('  (use "git add <file>..." to mark resolution)', 'info');
      ch.conflicts.forEach(p => this._line(`        both modified:   ${this._rel(root, p)}`, 'error'));
    }
    if (ch.unstaged.length) {
      this._line('');
      this._line('Changes not staged for commit:');
      this._line('  (use "git add <file>..." to update what will be committed)', 'info');
      this._line('  (use "git restore <file>..." to discard changes in working directory)', 'info');
      ch.unstaged.forEach(c => this._line(`        ${pad(c.kind)}${this._rel(root, c.file)}`, 'error'));
    }
    if (ch.untracked.length) {
      this._line('');
      this._line('Untracked files:');
      this._line('  (use "git add <file>..." to include in what will be committed)', 'info');
      ch.untracked.forEach(p => this._line(`        ${this._rel(root, p)}`, 'error'));
    }
    if (!ch.staged.length && !ch.unstaged.length && !ch.conflicts.length) {
      this._line('');
      if (ch.untracked.length) this._line('nothing added to commit but untracked files present (use "git add" to track)');
      else if (!repo.merging) this._line(head ? 'nothing to commit, working tree clean' : 'nothing to commit (create/copy files and use "git add" to track)');
    } else if (!ch.staged.length && !repo.merging) {
      this._line('');
      this._line('no changes added to commit (use "git add" and/or "git commit -a")');
    }
  }

  // Turn a typed path into a repo-relative scope: { scope } for folders, { file } for files
  _target(root, repo, target) {
    const path = this.fs._resolve(target);
    const rootKey = root.join('/');
    const key = path ? path.join('/') : null;
    if (!key || (key !== rootKey && !key.startsWith(rootKey + '/'))) {
      return { error: `fatal: ${target}: '${target}' is outside repository` };
    }
    const rel = path.slice(root.length).join('/');
    const node = this.fs._getNode(path);
    if (node && node.type === 'dir') return { scope: rel ? rel + '/' : '' };
    return { file: rel };
  }

  add(args, { root, repo }) {
    const targets = args.filter(a => a !== '--' && a !== '-v');
    if (!targets.length) {
      this._err('Nothing specified, nothing added.');
      this._line("hint: Maybe you wanted to say 'git add .'?", 'info');
      return;
    }
    const W = this.fs._repoFiles(root);
    for (const t of targets) {
      let paths;
      if (t === '-A' || t === '--all') {
        paths = GitEngine._union(W, repo.index);
      } else {
        const tg = this._target(root, repo, t);
        if (tg.error) { this._err(tg.error); continue; }
        if (tg.file !== undefined) {
          const known = tg.file in W || tg.file in repo.index || (repo.merging && repo.merging.conflicts.has(tg.file));
          if (!known) { this._err(`fatal: pathspec '${t}' did not match any files`); continue; }
          paths = [tg.file];
        } else {
          paths = GitEngine._union(W, repo.index).filter(p => p.startsWith(tg.scope));
        }
      }
      for (const p of paths) {
        if (p in W) repo.index[p] = W[p]; else delete repo.index[p];
        if (repo.merging && repo.merging.conflicts.has(p)) {
          repo.merging.conflicts.delete(p);
          if (p in W && W[p].includes('<<<<<<<')) {
            this._line(`warning: ${this._rel(root, p)} still has conflict markers (<<<<<<<) in it. Did you mean to keep them?`, 'warning');
          }
        }
      }
    }
  }

  commitCmd(args, { root, repo }) {
    const mIdx = args.findIndex(a => a === '-m' || a === '-am' || a === '--message');
    const all = args.includes('-a') || args.includes('-am') || args.includes('--all');
    let message = mIdx !== -1 ? args.slice(mIdx + 1).filter(a => !a.startsWith('-')).join(' ') : '';
    if (mIdx !== -1 && !message) { this._err("error: switch `m' requires a value"); return; }

    if (repo.merging) {
      if (repo.merging.conflicts.size) {
        this._err('error: Committing is not possible because you have unmerged files.');
        this._line('hint: Fix them up in the work tree, and then use "git add <file>"', 'info');
        this._line('hint: as appropriate to mark resolution and make a commit.', 'info');
        return;
      }
      message = message || repo.merging.message;
    } else if (mIdx === -1) {
      this._err('This practice terminal has no editor for commit messages, so add one with -m:');
      this._line('  git commit -m "Describe your change"', 'info');
      return;
    }

    if (all) {
      const W = this.fs._repoFiles(root);
      for (const p of Object.keys(repo.index)) {
        if (p in W) repo.index[p] = W[p]; else delete repo.index[p];
      }
    }

    const head = this._headHash(repo);
    const H = this._tree(head);
    const changed = GitEngine._union(H, repo.index).filter(p => H[p] !== repo.index[p]);
    if (!changed.length && !repo.merging) {
      const ch = this._changes(root, repo);
      this._line(`On branch ${repo.head}`);
      if (ch.unstaged.length) this._err('no changes added to commit (use "git add" and/or "git commit -a")');
      else if (ch.untracked.length) this._err('nothing added to commit but untracked files present (use "git add" to track)');
      else this._line('nothing to commit, working tree clean');
      return;
    }

    const parents = head ? [head] : [];
    if (repo.merging) parents.push(repo.merging.theirs);
    const hash = this._commit(repo.index, parents, message);
    repo.refs[repo.head] = hash;
    repo.merging = null;
    this._line(`[${repo.head}${head ? '' : ' (root-commit)'} ${hash}] ${message}`, 'success');
    this._line(` ${changed.length} file${changed.length === 1 ? '' : 's'} changed`, 'info');
  }

  _decorations(repo) {
    const map = {};
    const add = (h, label) => { if (h) (map[h] = map[h] || []).push(label); };
    const head = this._headHash(repo);
    add(head, `HEAD -> ${repo.head}`);
    Object.entries(repo.refs).forEach(([b, h]) => { if (b !== repo.head) add(h, b); });
    Object.entries(repo.remoteRefs).forEach(([b, h]) => add(h, b));
    return map;
  }

  log(args, { repo }) {
    const oneline = args.includes('--oneline');
    const graph = args.includes('--graph');
    const allRefs = args.includes('--all');
    const nArg = args.find(a => /^-\d+$/.test(a));
    const nIdx = args.indexOf('-n');
    const limit = nArg ? -parseInt(nArg, 10) : nIdx !== -1 ? parseInt(args[nIdx + 1], 10) : Infinity;
    const head = this._headHash(repo);
    if (!head && !allRefs) { this._err(`fatal: your current branch '${repo.head}' does not have any commits yet`); return; }
    const starts = allRefs ? [head, ...Object.values(repo.refs), ...Object.values(repo.remoteRefs)] : [head];
    const commits = this._history(starts).slice(0, limit);
    const deco = this._decorations(repo);
    const g = graph ? '* ' : '';
    const bar = graph ? '| ' : '';
    commits.forEach((c, i) => {
      const d = deco[c.hash] ? ` (${deco[c.hash].join(', ')})` : '';
      if (oneline) { this._line(`${g}${c.hash}${d} ${c.message}`, 'warning-hash'); return; }
      this._line(`${g}commit ${c.hash}${d}`, 'warning');
      if (c.parents.length > 1) this._line(`${bar}Merge: ${c.parents.join(' ')}`);
      this._line(`${bar}Author: ${c.author}`);
      this._line(`${bar}Date:   ${new Date(c.date).toLocaleString()}`);
      this._line(bar);
      this._line(`${bar}    ${c.message}`, 'info');
      if (i < commits.length - 1) this._line(bar);
    });
  }

  // Line diff (longest common subsequence). Returns [[' '|'-'|'+', line], ...]
  static diffLines(a, b) {
    const A = a === undefined ? [] : a.split('\n');
    const B = b === undefined ? [] : b.split('\n');
    const n = A.length, m = B.length;
    const L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
      }
    }
    const out = [];
    let i = 0, j = 0;
    while (i < n && j < m) {
      if (A[i] === B[j]) { out.push([' ', A[i]]); i++; j++; }
      else if (L[i + 1][j] >= L[i][j + 1]) out.push(['-', A[i++]]);
      else out.push(['+', B[j++]]);
    }
    while (i < n) out.push(['-', A[i++]]);
    while (j < m) out.push(['+', B[j++]]);
    return out;
  }

  _printDiff(root, from, to, onlyPaths) {
    const paths = GitEngine._union(from, to).filter(p => from[p] !== to[p] && (!onlyPaths || onlyPaths(p)));
    for (const p of paths) {
      const rel = this._rel(root, p);
      this._line(`diff --git a/${rel} b/${rel}`, 'diff-head');
      this._line(p in from ? `--- a/${rel}` : '--- /dev/null', 'diff-head');
      this._line(p in to ? `+++ b/${rel}` : '+++ /dev/null', 'diff-head');
      const d = GitEngine.diffLines(from[p], to[p]);
      const oldN = d.filter(x => x[0] !== '+').length;
      const newN = d.filter(x => x[0] !== '-').length;
      this._line(`@@ -${oldN ? 1 : 0},${oldN} +${newN ? 1 : 0},${newN} @@`, 'system');
      d.forEach(([k, l]) => this._line(k + l, k === '-' ? 'error' : k === '+' ? 'success' : ''));
    }
    return paths.length;
  }

  _pathFilter(root, repo, names) {
    if (!names.length) return null;
    const scopes = names.map(n => this._target(root, repo, n)).filter(t => !t.error);
    return p => scopes.some(t => (t.file !== undefined ? p === t.file : p.startsWith(t.scope)));
  }

  diff(args, { root, repo }) {
    const staged = args.includes('--staged') || args.includes('--cached');
    const names = args.filter(a => !a.startsWith('-'));
    const filter = this._pathFilter(root, repo, names);
    let shown;
    if (staged) {
      shown = this._printDiff(root, this._tree(this._headHash(repo)), repo.index, filter);
    } else {
      const W = this.fs._repoFiles(root);
      const tracked = {};
      Object.keys(repo.index).forEach(p => { if (p in W) tracked[p] = W[p]; });
      const conflicts = repo.merging ? repo.merging.conflicts : new Set();
      shown = this._printDiff(root, repo.index, tracked, p => !conflicts.has(p) && (!filter || filter(p)));
    }
    if (!shown) {
      this._line(staged
        ? '(no staged changes: nothing has been added with git add since the last commit)'
        : '(no changes: your files match what is staged. Try git diff --staged)', 'info');
    }
  }

  restore(args, { root, repo }) {
    const staged = args.includes('--staged') || args.includes('-S');
    const names = args.filter(a => !a.startsWith('-'));
    if (!names.length) { this._err('fatal: you must specify path(s) to restore'); return; }
    const H = this._tree(this._headHash(repo));
    const W = this.fs._repoFiles(root);
    for (const n of names) {
      const tg = this._target(root, repo, n);
      if (tg.error) { this._err(tg.error); continue; }
      const source = staged ? H : repo.index;
      const universe = staged ? GitEngine._union(H, repo.index) : Object.keys(repo.index);
      const paths = universe.filter(p => (tg.file !== undefined ? p === tg.file : p.startsWith(tg.scope)));
      if (!paths.length) { this._err(`error: pathspec '${n}' did not match any file(s) known to git`); continue; }
      for (const p of paths) {
        if (staged) {
          if (p in H) repo.index[p] = H[p]; else delete repo.index[p];
        } else if (W[p] !== source[p]) {
          this.fs._writeFileAt([...root, ...p.split('/')], source[p]);
        }
      }
    }
  }

  branch(args, { root, repo }) {
    const flags = args.filter(a => a.startsWith('-'));
    const names = args.filter(a => !a.startsWith('-'));
    const has = (...f) => f.some(x => flags.includes(x));
    const head = this._headHash(repo);

    if (has('-d', '-D', '--delete')) {
      for (const n of names) {
        if (!repo.refs[n]) { this._err(`error: branch '${n}' not found`); continue; }
        if (n === repo.head) { this._err(`error: cannot delete branch '${n}' used by worktree at '${this.fs.pwd()}'`); this._line(`Tip: switch to another branch first, e.g. git switch main`, 'info'); continue; }
        if (!has('-D') && !this._isAncestor(repo.refs[n], head)) {
          this._err(`error: the branch '${n}' is not fully merged.`);
          this._line(`hint: If you are sure you want to delete it, run 'git branch -D ${n}'`, 'info');
          continue;
        }
        this._line(`Deleted branch ${n} (was ${repo.refs[n]}).`);
        delete repo.refs[n];
        delete repo.upstream[n];
      }
      return;
    }

    if (has('-m', '-M')) {
      const [from, to] = names.length > 1 ? names : [repo.head, names[0]];
      if (!to) { this._err('fatal: branch name required'); return; }
      if (repo.refs[to] && !has('-M')) { this._err(`fatal: a branch named '${to}' already exists`); return; }
      if (from === repo.head) repo.head = to;
      if (repo.refs[from]) { repo.refs[to] = repo.refs[from]; if (from !== to) delete repo.refs[from]; }
      else if (from !== repo.head && from !== to) { this._err(`error: refname refs/heads/${from} not found`); return; }
      if (repo.upstream[from]) { repo.upstream[to] = repo.upstream[from]; if (from !== to) delete repo.upstream[from]; }
      return { prompt: true };
    }

    if (names.length && !has('-a', '-r', '--list', '--all', '--remotes')) {
      const n = names[0];
      if (!/^[\w./-]+$/.test(n) || n.startsWith('-') || n.endsWith('/')) { this._err(`fatal: '${n}' is not a valid branch name`); return; }
      if (repo.refs[n]) { this._err(`fatal: a branch named '${n}' already exists`); return; }
      const start = names[1] ? this._resolveRef(repo, names[1]) : head;
      if (!start) { this._err(`fatal: not a valid object name: '${names[1] || repo.head}'`); return; }
      repo.refs[n] = start;
      this._line(`Created branch '${n}'. Switch to it with: git switch ${n}`, 'info');
      return;
    }

    if (!has('-r', '--remotes')) {
      const local = Object.keys(repo.refs).sort();
      if (!local.length) this._line(`(no branches yet: '${repo.head}' appears after your first commit)`, 'info');
      local.forEach(b => (b === repo.head ? this._line(`* ${b}`, 'success') : this._line(`  ${b}`)));
    }
    if (has('-a', '--all', '-r', '--remotes')) {
      Object.keys(repo.remoteRefs).sort().forEach(b => this._line(`  remotes/${b}`, 'error'));
    }
  }

  _switch(root, repo, name, { create = false, start = null, verb = 'switch' } = {}) {
    if (repo.merging) {
      this._err('error: you need to resolve your current index first (finish or abort the merge)');
      return;
    }
    const head = this._headHash(repo);
    let target;
    let tracking = null;
    if (create) {
      if (!/^[\w./-]+$/.test(name)) { this._err(`fatal: '${name}' is not a valid branch name`); return; }
      if (repo.refs[name]) { this._err(`fatal: a branch named '${name}' already exists`); return; }
      target = start ? this._resolveRef(repo, start) : head;
      if (start && !target) { this._err(`fatal: invalid reference: ${start}`); return; }
      if (!head && !start) {
        repo.prevHead = repo.head;
        repo.head = name;
        this._line(`Switched to a new branch '${name}'`, 'success');
        return { prompt: true };
      }
    } else if (repo.refs[name]) {
      if (name === repo.head) { this._line(`Already on '${name}'`, 'info'); return; }
      target = repo.refs[name];
    } else if (repo.remoteRefs[`origin/${name}`]) {
      target = repo.remoteRefs[`origin/${name}`];
      tracking = `origin/${name}`;
    } else {
      this._err(verb === 'switch' ? `fatal: invalid reference: ${name}` : `error: pathspec '${name}' did not match any file(s) known to git`);
      if (Object.keys(repo.refs).length) this._line(`Branches here: ${Object.keys(repo.refs).sort().join(', ')}`, 'info');
      return;
    }

    const from = this._tree(head);
    const to = this._tree(target);
    const ch = this._changes(root, repo);
    const dirty = this._dirty(ch);
    const blocked = [...dirty].filter(p => from[p] !== to[p]);
    const clobber = ch.untracked.filter(p => p in to);
    if (blocked.length || clobber.length) {
      this._err(`error: Your local changes to the following files would be overwritten by ${verb === 'switch' ? 'switch' : 'checkout'}:`);
      [...blocked, ...clobber].forEach(p => this._err(`        ${this._rel(root, p)}`));
      this._err('Please commit your changes or stash them before you switch branches.');
      this._line('Tip: git add + git commit them first, or git restore <file> to throw them away.', 'info');
      return;
    }
    this._applyTree(root, repo, from, to, dirty);
    if (create || tracking) repo.refs[name] = target;
    if (tracking) repo.upstream[name] = tracking;
    repo.prevHead = repo.head;
    repo.head = name;
    if (tracking) this._line(`branch '${name}' set up to track '${tracking}'.`);
    this._line(create ? `Switched to a new branch '${name}'` : `Switched to branch '${name}'`, 'success');
    for (const p of dirty) this._line(`M       ${this._rel(root, p)}`, 'info');
    return { prompt: true };
  }

  switchCmd(args, { root, repo }) {
    const cIdx = args.findIndex(a => a === '-c' || a === '-C' || a === '--create');
    const names = args.filter(a => !a.startsWith('-'));
    if (args.includes('-') || names[0] === '-') {
      if (!repo.prevHead) { this._err('fatal: no previous branch'); return; }
      return this._switch(root, repo, repo.prevHead);
    }
    if (!names.length) { this._err('fatal: missing branch name; try git switch -c <new-branch>'); return; }
    return this._switch(root, repo, names[0], { create: cIdx !== -1, start: names[1] });
  }

  checkout(args, { root, repo }) {
    const dashdash = args.indexOf('--');
    const ours = args.includes('--ours');
    const theirs = args.includes('--theirs');
    const names = args.filter((a, i) => !a.startsWith('-') && (dashdash === -1 || i > dashdash || i < dashdash));
    const afterDash = dashdash !== -1 ? args.slice(dashdash + 1) : [];

    if (ours || theirs) {
      if (!repo.merging) { this._err('error: --ours/--theirs only make sense while fixing a merge conflict'); return; }
      const side = ours ? this._tree(this._headHash(repo)) : this._tree(repo.merging.theirs);
      for (const n of names) {
        const tg = this._target(root, repo, n);
        const p = tg.file;
        if (p === undefined || !(p in side)) { this._err(`error: path '${n}' does not have ${ours ? 'our' : 'their'} version`); continue; }
        this.fs._writeFileAt([...root, ...p.split('/')], side[p]);
      }
      this._line(`Took ${ours ? 'your' : 'their'} version. Now git add the file to mark the conflict as fixed.`, 'info');
      return;
    }

    if (args.includes('-b') || args.includes('-B')) {
      if (!names.length) { this._err("error: switch `b' requires a value"); return; }
      return this._switch(root, repo, names[0], { create: true, start: names[1], verb: 'checkout' });
    }

    const fileArgs = afterDash.length ? afterDash : (names.length && !repo.refs[names[0]] && !repo.remoteRefs[`origin/${names[0]}`] && names[0] !== '-' ? names : null);
    if (fileArgs) {
      const before = this.out.length;
      this.restore(fileArgs, { root, repo });
      if (this.out.length === before) this._line(`Updated ${fileArgs.length} path${fileArgs.length === 1 ? '' : 's'} from the index`, 'info');
      return;
    }
    if (names[0] === '-' || args.includes('-')) {
      if (!repo.prevHead) { this._err('error: no previous branch'); return; }
      return this._switch(root, repo, repo.prevHead, { verb: 'checkout' });
    }
    if (!names.length) { this._err('error: please name a branch, e.g. git checkout -b feature'); return; }
    return this._switch(root, repo, names[0], { verb: 'checkout' });
  }

  // Three-way merge of one file's text. Returns { text, conflict }.
  static mergeText(base, ours, theirs, label) {
    const B = base === undefined ? [] : base.split('\n');
    const O = ours.split('\n');
    const T = theirs.split('\n');
    const match = (X, Y) => {
      const n = X.length, m = Y.length;
      const L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
      for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) {
        L[i][j] = X[i] === Y[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
      }
      const res = new Array(n).fill(-1);
      let i = 0, j = 0;
      while (i < n && j < m) {
        if (X[i] === Y[j]) { res[i] = j; i++; j++; }
        else if (L[i + 1][j] >= L[i][j + 1]) i++;
        else j++;
      }
      return res;
    };
    const mo = match(B, O);
    const mt = match(B, T);
    const eq = (x, y) => x.length === y.length && x.every((v, k) => v === y[k]);
    const out = [];
    let conflict = false;
    let i = 0, a = 0, c = 0;
    for (;;) {
      let j = i;
      while (j < B.length && !(mo[j] >= a && mt[j] >= c)) j++;
      const oe = j < B.length ? mo[j] : O.length;
      const te = j < B.length ? mt[j] : T.length;
      const bs = B.slice(i, j), os = O.slice(a, oe), ts = T.slice(c, te);
      if (eq(os, ts)) out.push(...os);
      else if (eq(bs, os)) out.push(...ts);
      else if (eq(bs, ts)) out.push(...os);
      else { conflict = true; out.push('<<<<<<< HEAD', ...os, '=======', ...ts, `>>>>>>> ${label}`); }
      if (j >= B.length) break;
      out.push(B[j]);
      i = j + 1; a = oe + 1; c = te + 1;
    }
    return { text: out.join('\n'), conflict };
  }

  // Three-way merge of two snapshots. Returns { result, conflicts, autoMerged, deleteConflicts }.
  mergeTrees(base, ours, theirs, label) {
    const result = {};
    const conflicts = [];
    const autoMerged = [];
    const deleteConflicts = [];
    for (const p of GitEngine._union(base, ours, theirs)) {
      const o = ours[p], t = theirs[p], b = base[p];
      if (o === t) { if (o !== undefined) result[p] = o; continue; }
      if (o === b) { if (t !== undefined) result[p] = t; continue; }
      if (t === b) { if (o !== undefined) result[p] = o; continue; }
      if (o !== undefined && t !== undefined) {
        autoMerged.push(p);
        const m = GitEngine.mergeText(b, o, t, label);
        result[p] = m.text;
        if (m.conflict) conflicts.push(p);
      } else {
        conflicts.push(p);
        deleteConflicts.push(p);
        result[p] = o !== undefined ? o : t;
      }
    }
    return { result, conflicts, autoMerged, deleteConflicts };
  }

  _merge(root, repo, theirs, label, message, noFF = false) {
    if (repo.merging) {
      this._err('fatal: You have not concluded your merge (MERGE_HEAD exists).');
      this._line('Fix the conflicts and commit, or run git merge --abort.', 'info');
      return;
    }
    const head = this._headHash(repo);
    if (head && (theirs === head || this._isAncestor(theirs, head))) { this._line('Already up to date.'); return; }

    const H = this._tree(head);
    const T = this._tree(theirs);
    const ch = this._changes(root, repo);
    const dirty = this._dirty(ch);
    const touched = GitEngine._union(H, T).filter(p => H[p] !== T[p]);
    const blocked = touched.filter(p => dirty.has(p));
    const clobber = ch.untracked.filter(p => p in T && !(p in H));
    if (blocked.length || clobber.length) {
      this._err('error: Your local changes to the following files would be overwritten by merge:');
      [...blocked, ...clobber].forEach(p => this._err(`        ${this._rel(root, p)}`));
      this._err('Please commit your changes or stash them before you merge.');
      this._err('Aborting');
      return;
    }
    const stat = (from, to) => GitEngine._union(from, to).filter(p => from[p] !== to[p]).forEach(p => {
      const d = GitEngine.diffLines(from[p], to[p]);
      const plus = d.filter(x => x[0] === '+').length, minus = d.filter(x => x[0] === '-').length;
      this._line(` ${this._rel(root, p)} | ${plus + minus} ${'+'.repeat(Math.min(plus, 20))}${'-'.repeat(Math.min(minus, 20))}`);
    });

    if (!head || (!noFF && this._isAncestor(head, theirs))) {
      this._line(`Updating ${head || '0000000'}..${theirs}`);
      this._line('Fast-forward', 'success');
      stat(H, T);
      this._applyTree(root, repo, H, T, dirty);
      repo.refs[repo.head] = theirs;
      return;
    }

    const base = this._mergeBase(head, theirs);
    const m = this.mergeTrees(this._tree(base), H, T, label);
    const { result, conflicts } = m;
    for (const p of m.autoMerged) {
      this._line(`Auto-merging ${this._rel(root, p)}`);
      if (conflicts.includes(p)) this._err(`CONFLICT (content): Merge conflict in ${this._rel(root, p)}`);
    }
    for (const p of m.deleteConflicts) {
      this._err(`CONFLICT (modify/delete): ${this._rel(root, p)} was deleted on one side and changed on the other.`);
    }

    // working folder gets the merged result; the index keeps "ours" for conflicted files
    for (const p of GitEngine._union(H, result)) {
      if (dirty.has(p) || H[p] === result[p]) continue;
      const path = [...root, ...p.split('/')];
      if (p in result) this.fs._writeFileAt(path, result[p]); else this.fs._deleteFileAt(path);
    }
    for (const p of GitEngine._union(H, result)) {
      if (dirty.has(p)) continue;
      if (conflicts.includes(p)) { if (p in H) repo.index[p] = H[p]; else delete repo.index[p]; }
      else if (p in result) repo.index[p] = result[p];
      else delete repo.index[p];
    }

    if (conflicts.length) {
      repo.merging = { theirs, label, message, conflicts: new Set(conflicts) };
      this._err('Automatic merge failed; fix conflicts and then commit the result.');
      this._line("Tip: open the file (nano <file>), keep the lines you want, delete the <<<<<<< ======= >>>>>>> markers, then git add and git commit.", 'info');
      return;
    }
    const hash = this._commit(repo.index, [head, theirs], message);
    repo.refs[repo.head] = hash;
    this._line("Merge made by the 'ort' strategy.", 'success');
    stat(H, result);
  }

  merge(args, { root, repo }) {
    if (args.includes('--abort')) {
      if (!repo.merging) { this._err('fatal: There is no merge to abort (MERGE_HEAD missing).'); return; }
      const H = this._tree(this._headHash(repo));
      const W = this.fs._repoFiles(root);
      for (const p of GitEngine._union(H, repo.index, W)) {
        if (!(p in H) && !(p in repo.index)) continue; // leave untracked files alone
        const path = [...root, ...p.split('/')];
        if (p in H) { this.fs._writeFileAt(path, H[p]); repo.index[p] = H[p]; }
        else { this.fs._deleteFileAt(path); delete repo.index[p]; }
      }
      repo.merging = null;
      this._line('Merge aborted. Everything is back to how it was before the merge.', 'info');
      return;
    }
    const name = args.find(a => !a.startsWith('-'));
    if (!name) { this._err('fatal: No remote for the current branch. Name a branch to merge, e.g. git merge feature'); return; }
    const theirs = this._resolveRef(repo, name);
    if (!theirs) { this._err(`merge: ${name} - not something we can merge`); return; }
    const message = name.includes('/') ? `Merge remote-tracking branch '${name}'` : `Merge branch '${name}'`;
    this._merge(root, repo, theirs, name, message, args.includes('--no-ff'));
  }

  _remoteFor(repo, name) {
    const url = repo.remotes[name];
    if (!url) {
      this._err(`fatal: '${name}' does not appear to be a git repository`);
      this._err('fatal: Could not read from remote repository.');
      if (!Object.keys(repo.remotes).length) this._line('Tip: connect one first with git remote add origin <url>', 'info');
      return null;
    }
    const slug = GitEngine.slug(url);
    const remote = slug && this.remotes[slug];
    if (!remote) {
      this._err('remote: Repository not found.');
      this._err(`fatal: repository '${url}' not found`);
      return null;
    }
    return { url, slug, remote };
  }

  _fetch(repo, name) {
    const r = this._remoteFor(repo, name);
    if (!r) return false;
    let header = false;
    for (const [b, h] of Object.entries(r.remote.refs)) {
      const key = `${name}/${b}`;
      const old = repo.remoteRefs[key];
      if (old === h) continue;
      if (!header) { this._line(`From ${GitEngine._short(r.url)}`); header = true; }
      this._line(old ? `   ${old}..${h}  ${b.padEnd(10)} -> ${key}` : ` * [new branch]      ${b.padEnd(10)} -> ${key}`, 'info');
      repo.remoteRefs[key] = h;
    }
    for (const key of Object.keys(repo.remoteRefs)) {
      if (key.startsWith(name + '/') && !(key.slice(name.length + 1) in r.remote.refs)) delete repo.remoteRefs[key];
    }
    return true;
  }

  fetch(args, { repo }) {
    const name = args.find(a => !a.startsWith('-')) || 'origin';
    this._fetch(repo, name);
  }

  pull(args, { root, repo }) {
    const pos = args.filter(a => !a.startsWith('-'));
    let remoteName = pos[0];
    let branch = pos[1];
    if (!remoteName) {
      const up = repo.upstream[repo.head];
      if (up) [remoteName, branch] = [up.split('/')[0], up.split('/').slice(1).join('/')];
      else remoteName = 'origin';
    }
    if (!this._fetch(repo, remoteName)) return;
    if (!branch) {
      if (repo.remoteRefs[`${remoteName}/${repo.head}`]) branch = repo.head;
      else {
        this._err('There is no tracking information for the current branch.');
        this._line(`Tip: say which branch to pull, e.g. git pull origin main`, 'info');
        return;
      }
    }
    const key = `${remoteName}/${branch}`;
    const theirs = repo.remoteRefs[key];
    if (!theirs) { this._err(`fatal: couldn't find remote ref ${branch}`); return; }
    if (!repo.upstream[repo.head] && branch === repo.head) repo.upstream[repo.head] = key;
    this._merge(root, repo, theirs, key, `Merge branch '${branch}' of ${GitEngine._short(repo.remotes[remoteName])}`);
  }

  push(args, { repo }) {
    const setUp = args.includes('-u') || args.includes('--set-upstream');
    const force = args.includes('-f') || args.includes('--force');
    const pos = args.filter(a => !a.startsWith('-'));
    let remoteName = pos[0];
    let branch = pos[1];
    if (!remoteName) {
      const up = repo.upstream[repo.head];
      if (up) {
        [remoteName, branch] = [up.split('/')[0], up.split('/').slice(1).join('/')];
        if (branch !== repo.head) {
          this._err('fatal: The upstream branch of your current branch does not match');
          this._err('the name of your current branch.');
          this._line(`Tip: to publish '${repo.head}' under its own name, use: git push -u origin ${repo.head}`, 'info');
          return;
        }
      } else if (!Object.keys(repo.remotes).length) {
        this._err('fatal: No configured push destination.');
        this._line('Connect this project to GitHub first:', 'info');
        this._line('    git remote add origin https://github.com/designer/<project>.git', 'info');
        this._line(`    git push -u origin ${repo.head}`, 'info');
        return;
      } else {
        this._err(`fatal: The current branch ${repo.head} has no upstream branch.`);
        this._err('To push the current branch and set the remote as upstream, use');
        this._err('');
        this._err(`    git push -u origin ${repo.head}`);
        return;
      }
    }
    branch = branch || repo.head;
    const local = repo.refs[branch];
    if (!local) { this._err(`error: src refspec ${branch} does not match any`); this._line('Tip: you need at least one commit on this branch before you can push it.', 'info'); return; }
    const url = repo.remotes[remoteName];
    if (!url) { this._remoteFor(repo, remoteName); return; }
    const slug = GitEngine.slug(url);
    if (slug && !this.remotes[slug] && slug.startsWith('designer/')) {
      // Your own GitHub account: pretend you already made the empty repo there
      this.remotes[slug] = { refs: {}, head: branch };
    }
    const r = this._remoteFor(repo, remoteName);
    if (!r) return;
    const theirs = r.remote.refs[branch];
    const key = `${remoteName}/${branch}`;
    if (theirs === local) {
      this._line('Everything up-to-date');
    } else if (theirs && !this._isAncestor(theirs, local) && !force) {
      this._line(`To ${GitEngine._short(url)}`);
      this._err(` ! [rejected]        ${branch} -> ${branch} (fetch first)`);
      this._err(`error: failed to push some refs to '${GitEngine._short(url)}'`);
      this._line('hint: Updates were rejected because the remote contains work that you do not', 'info');
      this._line('hint: have locally. This is usually caused by another person pushing to the', 'info');
      this._line("hint: same branch. Run 'git pull' first, then push again.", 'info');
      return;
    } else {
      const n = theirs ? this._count(theirs, local) : this._ancestors(local).size;
      this._line(`Enumerating objects: ${n * 3}, done.`, 'info');
      this._line(`Writing objects: 100% (${n * 3}/${n * 3}), done.`, 'info');
      this._line(`To ${GitEngine._short(url)}`);
      if (!theirs) this._line(` * [new branch]      ${branch} -> ${branch}`, 'success');
      else if (force && !this._isAncestor(theirs, local)) this._line(` + ${theirs}...${local} ${branch} -> ${branch} (forced update)`, 'warning');
      else this._line(`   ${theirs}..${local}  ${branch} -> ${branch}`, 'success');
      r.remote.refs[branch] = local;
      repo.remoteRefs[key] = local;
    }
    if (setUp) {
      repo.upstream[branch] = key;
      this._line(`branch '${branch}' set up to track '${key}'.`);
    }
  }

  remote(args, { repo }) {
    const [sub, ...rest] = args;
    if (!sub || sub === '-v' || sub === '--verbose') {
      const names = Object.keys(repo.remotes).sort();
      if (!names.length && sub) this._line('(no remotes yet: add one with git remote add origin <url>)', 'info');
      names.forEach(n => {
        if (sub) { this._line(`${n}\t${repo.remotes[n]} (fetch)`); this._line(`${n}\t${repo.remotes[n]} (push)`); }
        else this._line(n);
      });
      return;
    }
    const [name, url] = rest;
    if (sub === 'add') {
      if (!name || !url) { this._err('usage: git remote add <name> <url>'); return; }
      if (repo.remotes[name]) { this._err(`error: remote ${name} already exists.`); return; }
      if (!GitEngine.slug(url)) this._line(`warning: '${url}' doesn't look like a GitHub address (e.g. https://github.com/designer/my-site.git)`, 'warning');
      repo.remotes[name] = url;
      return;
    }
    if (sub === 'remove' || sub === 'rm') {
      if (!repo.remotes[name]) { this._err(`error: No such remote: '${name}'`); return; }
      delete repo.remotes[name];
      for (const k of Object.keys(repo.remoteRefs)) if (k.startsWith(name + '/')) delete repo.remoteRefs[k];
      for (const [b, u] of Object.entries(repo.upstream)) if (u.startsWith(name + '/')) delete repo.upstream[b];
      return;
    }
    if (sub === 'set-url') {
      if (!repo.remotes[name]) { this._err(`error: No such remote '${name}'`); return; }
      repo.remotes[name] = url;
      return;
    }
    if (sub === 'get-url') {
      if (!repo.remotes[name]) { this._err(`error: No such remote '${name}'`); return; }
      this._line(repo.remotes[name]);
      return;
    }
    this._err(`error: unknown subcommand: '${sub}'`);
  }
}
