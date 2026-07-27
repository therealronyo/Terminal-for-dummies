// ============================================
// Fake In-Memory Filesystem
// ============================================

class FileSystem {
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
    this.gitRepos = {}; // path -> git state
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

  pwd() {
    return '/' + this.currentPath.join('/');
  }

  // Does an entry exist in the current directory?
  exists(name) {
    const dir = this.getCurrentDir();
    return !!(dir && dir.children && dir.children[name]);
  }

  isDir(name) {
    const dir = this.getCurrentDir();
    return !!(dir && dir.children && dir.children[name] && dir.children[name].type === 'dir');
  }

  // Resolve a partial path (e.g. "proj", "projects/we", "../Doc") into
  // completion candidates. Returns the directory portion so the caller can
  // rebuild the full token, plus the name fragment being completed.
  completePath(partial = '') {
    const slashIdx = partial.lastIndexOf('/');
    const dirPart = slashIdx === -1 ? '' : partial.substring(0, slashIdx + 1);
    const namePart = slashIdx === -1 ? partial : partial.substring(slashIdx + 1);
    const empty = { dirPart, namePart, matches: [] };

    let basePath = dirPart.startsWith('~/') || dirPart === '~' ? ['~'] : [...this.currentPath];
    const segments = dirPart.replace(/^~\/?/, '').split('/').filter(Boolean);

    for (const seg of segments) {
      if (seg === '.') continue;
      if (seg === '..') {
        if (basePath.length > 1) basePath.pop();
        continue;
      }
      const node = this._getNode(basePath);
      if (!node || !node.children || !node.children[seg] || node.children[seg].type !== 'dir') {
        return empty;
      }
      basePath.push(seg);
    }

    const node = this._getNode(basePath);
    if (!node || !node.children) return empty;

    const matches = Object.values(node.children)
      .filter(c => c.name.startsWith(namePart))
      .map(c => ({ name: c.name, type: c.type }))
      .sort((a, b) => a.name.localeCompare(b.name));

    return { dirPart, namePart, matches };
  }

  ls(flags = '') {
    const dir = this.getCurrentDir();
    if (!dir || dir.type !== 'dir') return { error: 'Not a directory' };

    const entries = Object.values(dir.children);
    const showAll = flags.includes('a');
    const showLong = flags.includes('l');

    let items = entries.map(e => ({
      name: e.name,
      type: e.type,
      size: e.type === 'file' ? (e.content || '').length : 0,
    }));

    if (showAll) {
      items.unshift({ name: '..', type: 'dir', size: 0 });
      items.unshift({ name: '.', type: 'dir', size: 0 });
    }

    if (showLong) {
      return {
        long: true,
        items: items.map(i => ({
          ...i,
          perms: i.type === 'dir' ? 'drwxr-xr-x' : '-rw-r--r--',
          date: 'Apr 27 15:30',
        }))
      };
    }

    return { items };
  }

  cd(target) {
    if (!target || target === '~') {
      this.currentPath = ['~'];
      return { success: true };
    }

    if (target === '..') {
      if (this.currentPath.length > 1) {
        this.currentPath.pop();
      }
      return { success: true };
    }

    if (target === '.') return { success: true };

    // Handle absolute-ish paths
    if (target.startsWith('~/')) {
      this.currentPath = ['~'];
      target = target.substring(2);
    }

    const parts = target.split('/').filter(Boolean);
    const testPath = [...this.currentPath];

    for (const part of parts) {
      if (part === '..') {
        if (testPath.length > 1) testPath.pop();
        continue;
      }
      if (part === '.') continue;

      const node = this._getNode(testPath);
      if (!node || !node.children || !node.children[part]) {
        return { error: `cd: no such file or directory: ${target}` };
      }
      if (node.children[part].type !== 'dir') {
        return { error: `cd: not a directory: ${target}` };
      }
      testPath.push(part);
    }

    this.currentPath = testPath;
    return { success: true };
  }

  // Real shells accept "./file" and "dir/" — accept them here too so the
  // sandbox behaves the same way the lesson checker does.
  _cleanName(name) {
    if (typeof name !== 'string') return name;
    let n = name.replace(/^\.\//, '');
    if (n.length > 1) n = n.replace(/\/+$/, '');
    return n;
  }

  mkdir(name) {
    name = this._cleanName(name);
    if (!name) return { error: 'mkdir: missing operand' };
    const dir = this.getCurrentDir();
    if (dir.children[name]) return { error: `mkdir: cannot create directory '${name}': File exists` };
    dir.children[name] = { type: 'dir', name, children: {} };
    return { success: true };
  }

  touch(name) {
    name = this._cleanName(name);
    if (!name) return { error: 'touch: missing file operand' };
    const dir = this.getCurrentDir();
    if (!dir.children[name]) {
      dir.children[name] = { type: 'file', name, content: '' };
    }
    return { success: true };
  }

  cat(name) {
    name = this._cleanName(name);
    if (!name) return { error: 'cat: missing file operand' };
    const dir = this.getCurrentDir();
    const file = dir.children[name];
    if (!file) return { error: `cat: ${name}: No such file or directory` };
    if (file.type === 'dir') return { error: `cat: ${name}: Is a directory` };
    return { content: file.content || '(empty file)' };
  }

  rm(name, flags = '') {
    name = this._cleanName(name);
    if (!name) return { error: 'rm: missing operand' };
    const dir = this.getCurrentDir();
    const target = dir.children[name];
    if (!target) return { error: `rm: cannot remove '${name}': No such file or directory` };
    if (target.type === 'dir' && !flags.includes('r')) {
      return { error: `rm: cannot remove '${name}': Is a directory (use rm -r)` };
    }
    delete dir.children[name];
    return { success: true };
  }

  cp(src, dest) {
    src = this._cleanName(src);
    dest = this._cleanName(dest);
    if (!src || !dest) return { error: 'cp: missing operand' };
    const dir = this.getCurrentDir();
    const source = dir.children[src];
    if (!source) return { error: `cp: cannot stat '${src}': No such file or directory` };
    if (source.type === 'dir') return { error: `cp: omitting directory '${src}'` };
    dir.children[dest] = { type: 'file', name: dest, content: source.content };
    return { success: true };
  }

  mv(src, dest) {
    src = this._cleanName(src);
    dest = this._cleanName(dest);
    if (!src || !dest) return { error: 'mv: missing operand' };
    const dir = this.getCurrentDir();
    const source = dir.children[src];
    if (!source) return { error: `mv: cannot stat '${src}': No such file or directory` };
    dir.children[dest] = { ...source, name: dest };
    delete dir.children[src];
    return { success: true };
  }

  // Git operations
  getGitState() {
    const pathKey = this.currentPath.join('/');
    return this.gitRepos[pathKey] || null;
  }

  gitInit() {
    const pathKey = this.currentPath.join('/');
    if (this.gitRepos[pathKey]) return { error: 'Reinitialized existing Git repository' };
    this.gitRepos[pathKey] = {
      initialized: true,
      branch: 'main',
      staged: [],
      commits: [],
      branches: ['main'],
      tracking: {},
      remoteSet: false,
    };
    return { success: true, path: this.pwd() + '/.git/' };
  }

  gitStatus() {
    const git = this.getGitState();
    if (!git) return { error: 'fatal: not a git repository (or any parent up to mount point /)' };
    const dir = this.getCurrentDir();
    const allFiles = Object.keys(dir.children).filter(n => dir.children[n].type === 'file');
    const untracked = allFiles.filter(f => !git.staged.includes(f) && !git.tracking[f]);
    const staged = git.staged;
    const modified = allFiles.filter(f => git.tracking[f] && !git.staged.includes(f));
    return { branch: git.branch, staged, untracked, modified };
  }

  gitAdd(file) {
    const git = this.getGitState();
    if (!git) return { error: 'fatal: not a git repository' };
    const dir = this.getCurrentDir();
    if (file === '.' || file === '-A') {
      const allFiles = Object.keys(dir.children).filter(n => dir.children[n].type === 'file');
      git.staged = [...new Set([...git.staged, ...allFiles])];
      return { success: true, files: git.staged };
    }
    if (!dir.children[file]) return { error: `fatal: pathspec '${file}' did not match any files` };
    if (!git.staged.includes(file)) git.staged.push(file);
    return { success: true };
  }

  gitCommit(message) {
    const git = this.getGitState();
    if (!git) return { error: 'fatal: not a git repository' };
    if (git.staged.length === 0) return { error: 'nothing to commit, working tree clean' };
    const hash = Math.random().toString(16).substring(2, 9);
    git.commits.unshift({ hash, message, files: [...git.staged], date: new Date().toLocaleString() });
    git.staged.forEach(f => { git.tracking[f] = true; });
    git.staged = [];
    return { success: true, hash, message, filesChanged: git.commits[0].files.length };
  }

  gitLog() {
    const git = this.getGitState();
    if (!git) return { error: 'fatal: not a git repository' };
    if (git.commits.length === 0) return { error: 'fatal: your current branch does not have any commits yet' };
    return { commits: git.commits, branch: git.branch };
  }

  gitPush() {
    const git = this.getGitState();
    if (!git) return { error: 'fatal: not a git repository' };
    if (git.commits.length === 0) return { error: 'error: src refspec main does not match any' };
    return { success: true, branch: git.branch, commits: git.commits.length };
  }

  gitBranch() {
    const git = this.getGitState();
    if (!git) return { error: 'fatal: not a git repository' };
    return { branches: git.branches, current: git.branch };
  }

  gitCheckout(branchName, create = false) {
    const git = this.getGitState();
    if (!git) return { error: 'fatal: not a git repository' };
    if (create) {
      if (git.branches.includes(branchName)) return { error: `fatal: a branch named '${branchName}' already exists` };
      git.branches.push(branchName);
      git.branch = branchName;
      return { success: true, created: true, branch: branchName };
    }
    if (!git.branches.includes(branchName)) return { error: `error: pathspec '${branchName}' did not match any` };
    git.branch = branchName;
    return { success: true, branch: branchName };
  }
}
