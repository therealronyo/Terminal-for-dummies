// ============================================
// Fake In-Memory Filesystem
// ============================================

class FileSystem {
  static HOME = '/Users/designer';
  static PORTFOLIO_INDEX = '<!DOCTYPE html>\n<html>\n<head>\n  <title>Sam Rivera</title>\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <h1>Hi, I am Sam</h1>\n  <p>I design friendly websites.</p>\n</body>\n</html>';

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
    this.gitRepos = {}; // path -> git repo (see git.js)
    this.git = new GitEngine(this);
    // Teammates' projects on the pretend GitHub, for the sandbox and lessons
    const sam = 'Sam Rivera <sam@example.com>';
    this.git.createRemote('sam/portfolio', {
      head: 'main',
      branches: {
        main: [
          { message: 'Initial commit', author: sam, daysAgo: 6,
            files: {
              'README.md': "# Portfolio\nSam's design portfolio.\n\nMade with plain HTML and CSS.",
              'index.html': FileSystem.PORTFOLIO_INDEX,
              'style.css': 'body {\n  font-family: sans-serif;\n  margin: 40px;\n}',
            } },
          { message: 'Add about page', author: sam, daysAgo: 3,
            files: { 'about.html': '<h1>About</h1>\n<p>I design things for the web.</p>' } },
        ],
      },
    });
    this.git.createRemote('sam/old-blog', {
      head: 'master',
      branches: {
        master: [
          { message: 'First post', author: sam, daysAgo: 2100,
            files: {
              'README.md': '# Old blog\nStarted in 2020, when new GitHub projects still called their first branch "master".',
              'posts/hello.md': '# Hello world\nMy first blog post!',
            } },
        ],
      },
    });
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
      case 7:
      case 8:
      case 9:
      case 10:
        // GitHub lessons start inside a fresh clone of Sam's portfolio
        this.git.run(['clone', 'https://github.com/sam/portfolio.git']);
        this.currentPath = ['~', 'portfolio'];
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

  // Every file under a folder as { 'css/style.css': content }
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

  // Write a file by path array, creating folders on the way (used by git).
  _writeFileAt(path, content) {
    let node = this.tree;
    for (const seg of path.slice(1, -1)) {
      if (!node.children[seg] || node.children[seg].type !== 'dir') {
        node.children[seg] = { type: 'dir', name: seg, children: {}, mtime: FileSystem._stamp() };
      }
      node = node.children[seg];
    }
    const name = path[path.length - 1];
    node.children[name] = { type: 'file', name, content, mtime: FileSystem._stamp() };
  }

  // Delete a file by path array, and any folders it leaves empty (used by git).
  _deleteFileAt(path) {
    const parentPath = path.slice(0, -1);
    const parent = this._getNode(parentPath);
    if (!parent || !parent.children) return;
    delete parent.children[path[path.length - 1]];
    const here = this.currentPath.join('/');
    for (let i = parentPath.length; i > 1; i--) {
      const p = parentPath.slice(0, i);
      const node = this._getNode(p);
      const key = p.join('/');
      if (!node || Object.keys(node.children).length || this.gitRepos[key] ||
          here === key || here.startsWith(key + '/')) break;
      delete this._getNode(p.slice(0, -1)).children[p[p.length - 1]];
    }
  }

  // "echo hi > file" and "echo hi >> file"
  writeFile(name, text, append = false) {
    const t = this._parentOf(name);
    if (t.outside) return FileSystem._outside('zsh', name);
    if (t.isHome) return { error: `zsh: is a directory: ${name}` };
    if (!t.parent || t.parent.type !== 'dir') return { error: `zsh: no such file or directory: ${name}` };
    const existing = t.parent.children[t.name];
    if (existing && existing.type === 'dir') return { error: `zsh: is a directory: ${name}` };
    let content = text;
    if (append && existing && existing.content) content = existing.content + '\n' + text;
    t.parent.children[t.name] = { type: 'file', name: t.name, content, mtime: FileSystem._stamp() };
    return { success: true };
  }

  // Read a file's text for commands like grep and wc. Returns { content } or { error }.
  readText(cmd, name) {
    const { path, node } = this._lookup(name);
    if (!path) return FileSystem._outside(cmd, name);
    if (!node) return { error: `${cmd}: ${name}: No such file or directory` };
    if (node.type === 'dir') return { error: `${cmd}: ${name}: Is a directory` };
    return { content: node.content || '' };
  }

  // For a path that doesn't exist, the spelling that does ("documents" -> "Documents").
  // Returns null when there is no close match.
  suggestPath(pathStr) {
    if (!pathStr || typeof closestWord !== 'function') return null;
    const segs = String(pathStr).split('/');
    let cur;
    let start = 0;
    if (segs[0] === '~') { cur = ['~']; start = 1; }
    else if (segs[0] === '') return null; // absolute paths: leave them alone
    else cur = [...this.currentPath];
    let changed = false;
    for (let i = start; i < segs.length; i++) {
      const seg = segs[i];
      if (!seg || seg === '.') continue;
      if (seg === '..') { if (cur.length > 1) cur.pop(); continue; }
      const node = this._getNode(cur);
      if (!node || node.type !== 'dir') return null;
      if (!node.children[seg]) {
        const names = Object.keys(node.children);
        const fix = names.find(n => n.toLowerCase() === seg.toLowerCase()) || closestWord(seg, names);
        if (!fix) return null;
        segs[i] = fix;
        changed = true;
      }
      cur.push(segs[i]);
    }
    return changed ? segs.join('/') : null;
  }

  // Read a file for an editor. Returns { content } (empty for a new file) or { error }.
  readForEdit(name) {
    const t = this._parentOf(name);
    if (t.outside) return FileSystem._outside('nano', name);
    if (t.isHome) return { error: `nano: ${name} is a directory` };
    if (!t.parent || t.parent.type !== 'dir') return { error: `nano: ${name}: No such file or directory` };
    const node = t.parent.children[t.name];
    if (node && node.type === 'dir') return { error: `nano: ${name} is a directory` };
    return { content: node ? node.content || '' : '', isNew: !node };
  }

  // ---------------- Git ----------------
  getGitState() {
    return this.git.state();
  }
}
