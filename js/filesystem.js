// ============================================
// Fake In-Memory Filesystem
// ============================================

class FileSystem {
  static HOME = '/Users/designer';

  constructor() {
    this.reset();
  }

  reset() {
    this.tree = {
      type: 'dir',
      name: '~',
      children: {
        'Desktop': { type: 'dir', name: 'Desktop', children: {} },
        'Documents': {
          type: 'dir', name: 'Documents', children: {
            'notes.txt': { type: 'file', name: 'notes.txt', content: 'Remember to learn the terminal!' },
            'todo.md': { type: 'file', name: 'todo.md', content: '# Todo\n- [ ] Learn terminal basics\n- [ ] Learn git\n- [ ] Impress coworkers' },
          }
        },
        'Downloads': { type: 'dir', name: 'Downloads', children: {} },
        'projects': { type: 'dir', name: 'projects', children: {} },
      }
    };
    this.currentPath = ['~'];
    this.previousPath = null;
    this.gitRepos = {}; // path -> git state
    this._stampAll();
  }

  // Set up a specific filesystem state for a lesson
  setupForLesson(lessonId) {
    this.reset();
    switch (lessonId) {
      case 1:
        // Lesson 1: Navigation — add some extra dirs/files
        this.tree.children['projects'].children = {
          'website': {
            type: 'dir', name: 'website', children: {
              'index.html': { type: 'file', name: 'index.html', content: '<html><body>Hello!</body></html>' },
              'style.css': { type: 'file', name: 'style.css', content: 'body { color: green; }' },
              'images': { type: 'dir', name: 'images', children: {
                'logo.png': { type: 'file', name: 'logo.png', content: '[binary image data]' },
              }},
            }
          },
          'app': { type: 'dir', name: 'app', children: {} },
        };
        break;
      case 2:
        // Lesson 2: Creating — start with mostly empty dirs
        break;
      case 3:
        // Lesson 3: Moving & Cleaning — add files to work with
        this.tree.children['Documents'].children['report.txt'] =
          { type: 'file', name: 'report.txt', content: 'Quarterly design report Q1 2026' };
        this.tree.children['Documents'].children['old-notes.txt'] =
          { type: 'file', name: 'old-notes.txt', content: 'These are old notes to delete.' };
        this.tree.children['Desktop'].children['sketch.fig'] =
          { type: 'file', name: 'sketch.fig', content: '[Figma file data]' };
        break;
      case 4:
      case 5:
        // Git lessons — set up a project dir
        this.tree.children['projects'].children['my-site'] = {
          type: 'dir', name: 'my-site', children: {
            'index.html': { type: 'file', name: 'index.html', content: '<!DOCTYPE html>\n<html>\n<head><title>My Site</title></head>\n<body>\n  <h1>Hello World</h1>\n</body>\n</html>' },
            'style.css': { type: 'file', name: 'style.css', content: 'body {\n  font-family: sans-serif;\n  background: #fff;\n}' },
          }
        };
        this.currentPath = ['~', 'projects', 'my-site'];
        break;
    }
    this._stampAll();
  }

  _getNode(pathArray) {
    let node = this.tree;
    for (let i = 1; i < pathArray.length; i++) {
      if (!node.children || !node.children[pathArray[i]]) return null;
      node = node.children[pathArray[i]];
    }
    return node;
  }

  getCurrentDir() {
    return this._getNode(this.currentPath);
  }

  getPathString() {
    return this.currentPath.join('/');
  }

  getShortPath() {
    if (this.currentPath.length === 1) return '~';
    return this.currentPath[this.currentPath.length - 1];
  }

  // The home folder as a real shell would print it.
  pwd() {
    return FileSystem.HOME + this.currentPath.slice(1).map(p => '/' + p).join('');
  }

  // Turn what the user typed ("notes.txt", "../Documents/", "~/projects",
  // "/Users/designer/Desktop") into a path array like ['~', 'Documents'].
  // Returns null for paths outside the home folder (this practice terminal
  // only has a home folder). Does not check that the path exists.
  _resolve(pathStr) {
    if (pathStr === undefined || pathStr === null || pathStr === '') return [...this.currentPath];
    let rest = String(pathStr);
    let base;
    if (rest === '~' || rest.startsWith('~/')) {
      base = ['~'];
      rest = rest.substring(1);
    } else if (rest === FileSystem.HOME || rest.startsWith(FileSystem.HOME + '/')) {
      base = ['~'];
      rest = rest.substring(FileSystem.HOME.length);
    } else if (rest.startsWith('/')) {
      return null;
    } else {
      base = [...this.currentPath];
    }
    for (const seg of rest.split('/')) {
      if (!seg || seg === '.') continue;
      if (seg === '..') {
        if (base.length > 1) base.pop();
        continue;
      }
      base.push(seg);
    }
    return base;
  }

  // Look up a typed path. Returns { path, node } (node is null if missing).
  _lookup(pathStr) {
    const path = this._resolve(pathStr);
    return { path, node: path ? this._getNode(path) : null };
  }

  static _outside(cmd, target) {
    return { error: `${cmd}: ${target}: This practice terminal only has your home folder (~). Try a path like ~/Documents` };
  }

  static _stamp() {
    return Date.now();
  }

  static _formatDate(ms) {
    const d = new Date(ms || Date.now());
    const mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()];
    const pad = n => String(n).padStart(2, '0');
    return `${mon} ${String(d.getDate()).padStart(2, ' ')} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  // Does this path exist? Accepts plain names in the current folder or paths.
  exists(name) {
    return !!this._lookup(name).node;
  }

  isDir(name) {
    const { node } = this._lookup(name);
    return !!(node && node.type === 'dir');
  }

  // Resolve a partial path (e.g. "proj", "projects/we", "../Doc") into
  // completion candidates. Returns the directory portion so the caller can
  // rebuild the full token, plus the name fragment being completed.
  completePath(partial = '') {
    const slashIdx = partial.lastIndexOf('/');
    const dirPart = slashIdx === -1 ? '' : partial.substring(0, slashIdx + 1);
    const namePart = slashIdx === -1 ? partial : partial.substring(slashIdx + 1);
    const empty = { dirPart, namePart, matches: [] };

    const { node } = this._lookup(dirPart || '.');
    if (!node || node.type !== 'dir') return empty;

    const matches = Object.values(node.children)
      .filter(c => c.name.startsWith(namePart))
      .map(c => ({ name: c.name, type: c.type }))
      .sort((a, b) => a.name.localeCompare(b.name));

    return { dirPart, namePart, matches };
  }

  ls(flags = '', target) {
    const { path, node } = this._lookup(target);
    if (!path) return FileSystem._outside('ls', target);
    if (!node) return { error: `ls: ${target}: No such file or directory` };

    const showAll = flags.includes('a');
    const showLong = flags.includes('l');
    const describe = e => ({
      name: e.name,
      type: e.type,
      size: e.type === 'file' ? (e.content || '').length : 0,
      mtime: e.mtime,
    });

    // "ls notes.txt" lists just that file, like a real shell
    let items = node.type === 'file'
      ? [{ ...describe(node), name: target }]
      : Object.values(node.children).map(describe).sort((a, b) => a.name.localeCompare(b.name));

    if (showAll && node.type === 'dir') {
      items.unshift({ name: '..', type: 'dir', size: 0 });
      items.unshift({ name: '.', type: 'dir', size: 0, mtime: node.mtime });
    }

    if (showLong) {
      return {
        long: true,
        items: items.map(i => ({
          ...i,
          perms: i.type === 'dir' ? 'drwxr-xr-x' : '-rw-r--r--',
          date: FileSystem._formatDate(i.mtime),
        }))
      };
    }

    return { items };
  }

  cd(target) {
    if (target === '-') {
      if (!this.previousPath) return { error: 'cd: OLDPWD not set' };
      [this.currentPath, this.previousPath] = [this.previousPath, this.currentPath];
      return { success: true, printPath: this.pwd() };
    }

    const { path, node } = this._lookup(target || '~');
    if (!path) return FileSystem._outside('cd', target);
    if (!node) return { error: `cd: no such file or directory: ${target}` };
    if (node.type !== 'dir') return { error: `cd: not a directory: ${target}` };

    this.previousPath = this.currentPath;
    this.currentPath = path;
    return { success: true };
  }

  // Find the folder a new entry would go in. "a/b/c" -> parent ~/.../a/b, name "c".
  _parentOf(pathStr) {
    const path = this._resolve(pathStr);
    if (!path) return { outside: true };
    if (path.length < 2) return { isHome: true };
    const name = path[path.length - 1];
    const parentPath = path.slice(0, -1);
    return { path, name, parentPath, parent: this._getNode(parentPath) };
  }

  mkdir(name, flags = '') {
    if (!name) return { error: 'mkdir: missing operand' };
    const t = this._parentOf(name);
    if (t.outside) return FileSystem._outside('mkdir', name);
    if (t.isHome) return { error: `mkdir: ${name}: File exists` };

    if (flags.includes('p')) {
      let node = this.tree;
      for (const seg of t.path.slice(1)) {
        if (!node.children[seg]) {
          node.children[seg] = { type: 'dir', name: seg, children: {}, mtime: FileSystem._stamp() };
        } else if (node.children[seg].type !== 'dir') {
          return { error: `mkdir: ${name}: Not a directory` };
        }
        node = node.children[seg];
      }
      return { success: true };
    }

    if (!t.parent || t.parent.type !== 'dir') return { error: `mkdir: ${name}: No such file or directory` };
    if (t.parent.children[t.name]) return { error: `mkdir: ${name}: File exists` };
    t.parent.children[t.name] = { type: 'dir', name: t.name, children: {}, mtime: FileSystem._stamp() };
    return { success: true };
  }

  touch(name) {
    if (!name) return { error: 'touch: missing file operand' };
    const t = this._parentOf(name);
    if (t.outside) return FileSystem._outside('touch', name);
    if (t.isHome) { this.tree.mtime = FileSystem._stamp(); return { success: true }; }
    if (!t.parent || t.parent.type !== 'dir') return { error: `touch: ${name}: No such file or directory` };
    const existing = t.parent.children[t.name];
    if (existing) {
      existing.mtime = FileSystem._stamp();
    } else {
      t.parent.children[t.name] = { type: 'file', name: t.name, content: '', mtime: FileSystem._stamp() };
    }
    return { success: true };
  }

  cat(name) {
    if (!name) return { error: 'cat: missing file operand' };
    const { path, node } = this._lookup(name);
    if (!path) return FileSystem._outside('cat', name);
    if (!node) return { error: `cat: ${name}: No such file or directory` };
    if (node.type === 'dir') return { error: `cat: ${name}: Is a directory` };
    return { content: node.content || '(empty file)' };
  }

  rm(name, flags = '') {
    if (!name) return { error: 'rm: missing operand' };
    const force = flags.includes('f');
    const t = this._parentOf(name);
    if (t.outside) return FileSystem._outside('rm', name);
    const base = String(name).replace(/\/+$/, '').split('/').pop();
    if (t.isHome || base === '.' || base === '..') {
      return { error: `rm: "${name}" can't be removed here (it's the home folder or a "." / ".." shortcut)` };
    }
    const target = t.parent && t.parent.children ? t.parent.children[t.name] : null;
    if (!target) {
      return force ? { success: true } : { error: `rm: ${name}: No such file or directory` };
    }
    if (target.type === 'dir' && !flags.includes('r') && !flags.includes('R')) {
      return { error: `rm: ${name}: is a directory (use rm -r to delete a folder and everything in it)` };
    }
    // Deleting the folder you're standing in moves you to its parent
    const removedPath = t.path.join('/');
    const cur = this.currentPath.join('/');
    if (cur === removedPath || cur.startsWith(removedPath + '/')) {
      this.currentPath = t.parentPath;
    }
    delete t.parent.children[t.name];
    if (target.type === 'dir') this._moveRepos(removedPath, null);
    return { success: true };
  }

  static _clone(node, name) {
    const copy = { ...node, name, mtime: FileSystem._stamp() };
    if (node.type === 'dir') {
      copy.children = {};
      for (const [k, child] of Object.entries(node.children)) copy.children[k] = FileSystem._clone(child, k);
    }
    return copy;
  }

  // Shared by cp and mv: work out where "dest" really points.
  // "cp a.txt Desktop" means "Desktop/a.txt" when Desktop is a folder.
  _destination(cmd, srcNode, srcName, dest) {
    const d = this._lookup(dest);
    if (!d.path) return FileSystem._outside(cmd, dest);
    if (d.node && d.node.type === 'dir') {
      return { parent: d.node, parentPath: d.path, name: srcName };
    }
    const t = this._parentOf(dest);
    if (t.isHome) return { error: `${cmd}: ${dest}: is the home folder` };
    if (!t.parent || t.parent.type !== 'dir') return { error: `${cmd}: ${dest}: No such file or directory` };
    if (d.node && srcNode.type === 'dir') {
      return { error: `${cmd}: ${dest}: can't overwrite a file with a folder` };
    }
    return { parent: t.parent, parentPath: t.parentPath, name: t.name };
  }

  cp(src, dest, flags = '') {
    if (!src || !dest) return { error: 'cp: missing destination file operand' };
    const s = this._lookup(src);
    if (!s.path) return FileSystem._outside('cp', src);
    if (!s.node) return { error: `cp: ${src}: No such file or directory` };
    if (s.node.type === 'dir' && !flags.includes('r') && !flags.includes('R')) {
      return { error: `cp: ${src} is a directory (use cp -r to copy a folder)` };
    }
    const to = this._destination('cp', s.node, s.path[s.path.length - 1], dest);
    if (to.error) return to;
    const target = [...to.parentPath, to.name].join('/');
    if (target === s.path.join('/')) return { error: `cp: ${src} and ${dest} are identical (not copied).` };
    if (s.node.type === 'dir' && target.startsWith(s.path.join('/') + '/')) {
      return { error: `cp: can't copy a folder into itself` };
    }
    const existing = to.parent.children[to.name];
    if (existing && existing.type === 'dir' && s.node.type === 'dir') {
      return { error: `cp: ${dest}/${to.name}: a folder with that name already exists` };
    }
    to.parent.children[to.name] = FileSystem._clone(s.node, to.name);
    return { success: true };
  }

  mv(src, dest) {
    if (!src || !dest) return { error: 'mv: missing destination file operand' };
    const s = this._parentOf(src);
    if (s.outside) return FileSystem._outside('mv', src);
    if (s.isHome) return { error: `mv: can't move the home folder` };
    const node = s.parent && s.parent.children ? s.parent.children[s.name] : null;
    if (!node) return { error: `mv: ${src}: No such file or directory` };
    const to = this._destination('mv', node, s.name, dest);
    if (to.error) return to;
    const from = s.path.join('/');
    const target = [...to.parentPath, to.name].join('/');
    if (target === from) return { success: true };
    if (node.type === 'dir' && target.startsWith(from + '/')) {
      return { error: `mv: can't move a folder into itself` };
    }
    const existing = to.parent.children[to.name];
    if (existing && existing.type === 'dir') {
      return { error: `mv: ${dest}/${to.name}: a folder with that name already exists` };
    }
    delete s.parent.children[s.name];
    to.parent.children[to.name] = { ...node, name: to.name };
    if (node.type === 'dir') this._moveRepos(from, target);
    // Moving the folder you're standing in takes you along with it
    const cur = this.currentPath.join('/');
    if (cur === from || cur.startsWith(from + '/')) {
      this.currentPath = [...to.parentPath, to.name, ...this.currentPath.slice(s.path.length)];
    }
    return { success: true };
  }

  // Give every entry a modified time so "ls -l" shows real dates.
  _stampAll(node = this.tree, when = FileSystem._stamp()) {
    if (!node.mtime) node.mtime = when;
    if (node.children) Object.values(node.children).forEach(c => this._stampAll(c, when));
  }

  // Keep repos attached to their folder when it is moved or deleted.
  _moveRepos(fromKey, toKey) {
    for (const key of Object.keys(this.gitRepos)) {
      if (key === fromKey || key.startsWith(fromKey + '/')) {
        const repo = this.gitRepos[key];
        delete this.gitRepos[key];
        if (toKey) this.gitRepos[toKey + key.substring(fromKey.length)] = repo;
      }
    }
  }

  // ---------------- Git ----------------
  // Real git looks in the current folder and then each parent folder for a
  // repository, so commands work from any subfolder of a project.
  _repo() {
    for (let i = this.currentPath.length; i >= 1; i--) {
      const root = this.currentPath.slice(0, i);
      const git = this.gitRepos[root.join('/')];
      if (git) return { root, git };
    }
    return null;
  }

  getGitState() {
    const r = this._repo();
    return r ? r.git : null;
  }

  // Every file in the repo as { 'css/style.css': content }
  _repoFiles(root) {
    const out = {};
    const walk = (node, prefix) => {
      for (const child of Object.values(node.children || {})) {
        const rel = prefix + child.name;
        if (child.type === 'dir') walk(child, rel + '/');
        else out[rel] = child.content || '';
      }
    };
    const node = this._getNode(root);
    if (node) walk(node, '');
    return out;
  }

  _syncStaged(git) {
    git.staged = Object.keys(git.index).sort();
  }

  gitInit() {
    const pathKey = this.currentPath.join('/');
    if (this.gitRepos[pathKey]) {
      return { reinitialized: true, path: this.pwd() + '/.git/' };
    }
    this.gitRepos[pathKey] = {
      initialized: true,
      branch: 'main',
      branches: ['main'],
      commits: [],
      staged: [],     // paths in the staging area (kept for lesson checks)
      index: {},      // path -> staged content (null = staged deletion)
      tracking: {},   // path -> content in the last commit
      remoteSet: false,
    };
    return { success: true, path: this.pwd() + '/.git/' };
  }

  gitStatus() {
    const r = this._repo();
    if (!r) return { error: 'fatal: not a git repository (or any of the parent directories): .git' };
    const { root, git } = r;
    const files = this._repoFiles(root);

    const staged = Object.keys(git.index).sort().map(file => ({
      file,
      kind: git.index[file] === null ? 'deleted' : (file in git.tracking ? 'modified' : 'new file'),
    }));

    const known = new Set([...Object.keys(git.tracking), ...Object.keys(git.index)]);
    const modified = [...known].sort().flatMap(file => {
      const expected = file in git.index ? git.index[file] : git.tracking[file];
      const actual = file in files ? files[file] : null;
      if (expected === actual) return [];
      if (actual === null) return expected === null ? [] : [{ file, kind: 'deleted' }];
      return [{ file, kind: 'modified' }];
    });

    const untracked = Object.keys(files).filter(f => !known.has(f)).sort();
    return { branch: git.branch, staged, modified, untracked };
  }

  gitAdd(target) {
    const r = this._repo();
    if (!r) return { error: 'fatal: not a git repository (or any of the parent directories): .git' };
    const { root, git } = r;
    const files = this._repoFiles(root);
    const rootKey = root.join('/');

    let scope; // relative prefix inside the repo ('' = everything)
    let single = null;
    if (target === '-A' || target === '--all') {
      scope = '';
    } else {
      const path = this._resolve(target);
      const key = path ? path.join('/') : null;
      if (!key || (key !== rootKey && !key.startsWith(rootKey + '/'))) {
        return { error: `fatal: ${target}: '${target}' is outside repository` };
      }
      const rel = path.slice(root.length).join('/');
      const node = this._getNode(path);
      if (node && node.type === 'dir') {
        scope = rel ? rel + '/' : '';
      } else if (node || rel in git.tracking || rel in git.index) {
        single = rel;
      } else {
        return { error: `fatal: pathspec '${target}' did not match any files` };
      }
    }

    const candidates = single !== null ? [single] : [...new Set([
      ...Object.keys(files), ...Object.keys(git.tracking), ...Object.keys(git.index),
    ])].filter(f => f.startsWith(scope));

    for (const f of candidates) {
      const content = f in files ? files[f] : null;
      const committed = f in git.tracking ? git.tracking[f] : undefined;
      if (content === committed || (content === null && committed === undefined)) {
        delete git.index[f]; // nothing changed since the last commit
      } else {
        git.index[f] = content;
      }
    }
    this._syncStaged(git);
    return { success: true, files: git.staged };
  }

  gitCommit(message) {
    const r = this._repo();
    if (!r) return { error: 'fatal: not a git repository (or any of the parent directories): .git' };
    const { git } = r;
    if (Object.keys(git.index).length === 0) {
      const status = this.gitStatus();
      if (status.modified.length || status.untracked.length) {
        return { error: 'nothing added to commit — use "git add <file>" to stage changes first' };
      }
      return { error: 'nothing to commit, working tree clean' };
    }
    const hash = Math.random().toString(16).substring(2, 9).padEnd(7, '0');
    const files = Object.keys(git.index).sort();
    for (const f of files) {
      if (git.index[f] === null) delete git.tracking[f];
      else git.tracking[f] = git.index[f];
    }
    git.index = {};
    this._syncStaged(git);
    git.commits.unshift({ hash, message, files, date: new Date().toLocaleString(), branch: git.branch });
    return { success: true, hash, message, branch: git.branch, filesChanged: files.length, root: git.commits.length === 1 };
  }

  gitLog() {
    const git = this.getGitState();
    if (!git) return { error: 'fatal: not a git repository (or any of the parent directories): .git' };
    if (git.commits.length === 0) return { error: `fatal: your current branch '${git.branch}' does not have any commits yet` };
    return { commits: git.commits, branch: git.branch };
  }

  gitPush() {
    const r = this._repo();
    if (!r) return { error: 'fatal: not a git repository (or any of the parent directories): .git' };
    const { root, git } = r;
    if (git.commits.length === 0) return { error: `error: src refspec ${git.branch} does not match any` };
    git.pushed = git.pushed || {};
    const isNew = !git.pushed[git.branch];
    git.pushed[git.branch] = true;
    return { success: true, branch: git.branch, isNew, repoName: root[root.length - 1] === '~' ? 'home' : root[root.length - 1], commits: git.commits.length };
  }

  gitBranch() {
    const git = this.getGitState();
    if (!git) return { error: 'fatal: not a git repository (or any of the parent directories): .git' };
    return { branches: git.branches, current: git.branch };
  }

  gitCheckout(branchName, create = false) {
    const git = this.getGitState();
    if (!git) return { error: 'fatal: not a git repository (or any of the parent directories): .git' };
    if (create) {
      if (git.branches.includes(branchName)) return { error: `fatal: a branch named '${branchName}' already exists` };
      git.branches.push(branchName);
      git.branch = branchName;
      return { success: true, created: true, branch: branchName };
    }
    if (!git.branches.includes(branchName)) return { error: `error: pathspec '${branchName}' did not match any file(s) known to git` };
    if (git.branch === branchName) return { success: true, already: true, branch: branchName };
    git.branch = branchName;
    return { success: true, branch: branchName };
  }
}
