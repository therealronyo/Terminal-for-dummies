// ============================================
// Command Registry & Handlers
// ============================================

// Names and messages come from what the user typed: never treat them as HTML.
function esc(text) {
  return String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

class CommandHandler {
  constructor(fs, terminal) {
    this.fs = fs;
    this.terminal = terminal;
    this.commands = {};
    this._registerAll();
  }

  _registerAll() {
    // --- Terminal Basics ---
    this.commands['pwd'] = () => {
      this.terminal.writeLine(this.fs.pwd());
    };

    this.commands['ls'] = (args) => {
      const { flags, operands } = CommandHandler._split(args);
      const targets = operands.length ? operands : [undefined];
      targets.forEach((target, idx) => {
        const result = this.fs.ls(flags, target);
        if (result.error) { this.terminal.error(result.error); return; }
        if (targets.length > 1) {
          if (idx > 0) this.terminal.writeLine('');
          this.terminal.writeLine(`${target}:`);
        }
        this._printListing(result);
      });
    };

    this.commands['cd'] = (args) => {
      const result = this.fs.cd(args[0]);
      if (result.error) this.terminal.error(result.error);
      if (result.printPath) this.terminal.writeLine(result.printPath);
      this._updatePrompt();
    };

    this.commands['mkdir'] = (args) => {
      const { flags, operands } = CommandHandler._split(args);
      if (!operands.length) { this.terminal.error('usage: mkdir [-p] directory ...'); return; }
      operands.forEach(name => this._report(this.fs.mkdir(name, flags)));
    };

    this.commands['touch'] = (args) => {
      const { operands } = CommandHandler._split(args);
      if (!operands.length) { this.terminal.error('usage: touch file ...'); return; }
      operands.forEach(name => this._report(this.fs.touch(name)));
    };

    this.commands['cat'] = (args) => {
      const { operands } = CommandHandler._split(args);
      if (!operands.length) { this.terminal.error('usage: cat file ...'); return; }
      operands.forEach(name => {
        const result = this.fs.cat(name);
        if (result.error) this.terminal.error(result.error);
        else this.terminal.writeLine(result.content);
      });
    };

    this.commands['rm'] = (args) => {
      const { flags, operands } = CommandHandler._split(args);
      const recursive = /[rR]/.test(flags);
      // Only the truly destructive targets get the joke; "rm -rf ~/Documents"
      // is a normal delete.
      if (recursive && operands.some(o => ['/', '/*', '~', '~/', '~/*', '*'].includes(o))) {
        this._easterEggRmRf();
        return;
      }
      if (!operands.length) { this.terminal.error('usage: rm [-r] [-f] file ...'); return; }
      operands.forEach(name => this._report(this.fs.rm(name, flags)));
      this._updatePrompt(); // removing the current folder moves you up
    };

    this.commands['cp'] = (args) => {
      const { flags, operands } = CommandHandler._split(args);
      if (operands.length < 2) { this.terminal.error('usage: cp [-r] source target'); return; }
      const dest = operands[operands.length - 1];
      operands.slice(0, -1).forEach(src => this._report(this.fs.cp(src, dest, flags)));
    };

    this.commands['mv'] = (args) => {
      const { operands } = CommandHandler._split(args);
      if (operands.length < 2) { this.terminal.error('usage: mv source target'); return; }
      const dest = operands[operands.length - 1];
      operands.slice(0, -1).forEach(src => this._report(this.fs.mv(src, dest)));
      this._updatePrompt(); // moving the current folder takes you along
    };

    this.commands['clear'] = () => {
      this.terminal.clear();
    };

    this.commands['whoami'] = () => {
      this.terminal.writeLine('designer');
    };

    this.commands['echo'] = (args) => {
      this.terminal.writeLine(args.join(' '));
    };

    this.commands['help'] = () => {
      const sections = [
        ['NAVIGATION', [
          ['pwd', 'Print working directory (where am I?)'],
          ['ls [-la] [folder]', 'List files & folders'],
          ['cd <folder>', 'Change directory (cd .. = up, cd - = back)'],
        ]],
        ['FILES', [
          ['touch <file>', 'Create an empty file'],
          ['mkdir [-p] <folder>', 'Create a folder'],
          ['cat <file>', 'Show what is in a file'],
          ['nano <file>', 'Edit a file (Ctrl+O save, Ctrl+X exit)'],
          ['echo "text" > file', 'Write text to a file (>> adds to the end)'],
          ['cp [-r] <from> <to>', 'Copy a file (or folder with -r)'],
          ['mv <from> <to>', 'Move or rename'],
          ['rm [-r] <file>', 'Delete (folders need -r)'],
        ]],
        ['GIT: SAVING WORK', [
          ['git init', 'Start tracking this folder'],
          ['git status', 'What changed?'],
          ['git add <file|.>', 'Stage changes for the next commit'],
          ['git commit -m "msg"', 'Save a snapshot'],
          ['git log [--oneline]', 'History of commits'],
          ['git diff [--staged]', 'Show exactly what changed'],
          ['git restore <file>', 'Throw away changes (--staged to unstage)'],
        ]],
        ['GIT: BRANCHES', [
          ['git branch', 'List branches (-d name to delete)'],
          ['git switch -c <name>', 'Create a branch and switch to it'],
          ['git switch <name>', 'Switch branch (also: git checkout)'],
          ['git merge <name>', 'Bring another branch into this one'],
        ]],
        ['GIT: GITHUB', [
          ['git clone <url>', 'Download a project, e.g.'],
          ['', 'https://github.com/sam/portfolio.git'],
          ['git remote -v', 'Show where this project is connected'],
          ['git remote add origin <url>', 'Connect to a GitHub repo'],
          ['git push [-u origin main]', 'Upload your commits'],
          ['git pull', 'Download and merge new commits'],
          ['git fetch', 'Download without merging'],
        ]],
        ['OTHER', [
          ['clear', 'Clear the screen (or Ctrl+L)'],
          ['whoami / echo', 'Who are you? / print text'],
          ['cowsay, fortune, matrix', 'Just for fun'],
        ]],
      ];
      sections.forEach(([title, rows], i) => {
        if (i) this.terminal.writeLine('');
        this.terminal.warning(title);
        rows.forEach(([cmd, what]) => {
          this.terminal.writeHTML(`<span class="help-row"><span class="help-cmd system">${esc(cmd)}</span><span class="help-desc">${esc(what)}</span></span>`);
        });
      });
    };

    this.commands['git'] = (args) => {
      const lines = this.fs.git.run(args);
      lines.forEach(({ text, cls }) => {
        if (cls === 'warning-hash') {
          // "abc1234 (HEAD -> main) message": colour the hash and the labels
          const m = text.match(/^(\* )?([0-9a-f]{7})( \([^)]*\))?(.*)$/);
          if (m) {
            this.terminal.writeHTML(`${esc(m[1] || '')}<span class="warning">${esc(m[2])}</span>${m[3] ? `<span class="git-branch">${esc(m[3])}</span>` : ''}${esc(m[4])}`);
            return;
          }
          cls = '';
        }
        this.terminal.writeLine(text, cls === 'diff-head' ? 'diff-head' : cls);
      });
      this._updatePrompt();
    };

    // GitHub's command-line tool, for the pull request steps (the panel does the same)
    this.commands['gh'] = (args) => {
      const [area, action, ...rest] = args;
      const git = this.fs.git;
      const state = git.state();
      const slug = git.originSlug();
      if (area !== 'pr' || !['create', 'list', 'merge', 'view'].includes(action)) {
        this.terminal.error('This practice terminal knows: gh pr create, gh pr list, gh pr view, gh pr merge');
        return;
      }
      if (!state || !slug || !git.remotes[slug]) {
        this.terminal.error('gh: this folder is not connected to a GitHub repository. cd into a cloned project first.');
        return;
      }
      const remote = git.remotes[slug];
      const pulls = remote.pulls || [];
      const forBranch = pulls.find(p => p.from === state.branch && p.state === 'open');
      const pick = () => {
        const n = rest.find(a => /^#?\d+$/.test(a));
        if (n) return pulls.find(p => p.id === Number(n.replace('#', '')));
        return forBranch || (pulls.filter(p => p.state === 'open').length === 1 ? pulls.find(p => p.state === 'open') : null);
      };
      if (action === 'create') {
        const tIdx = rest.findIndex(a => a === '--title' || a === '-t');
        const title = tIdx !== -1 ? rest[tIdx + 1] : undefined;
        const res = git.createPull(slug, state.branch, title);
        if (res.error) { this.terminal.error(res.error); return; }
        this.terminal.success(`Created pull request #${res.pull.id}: ${res.pull.title}`);
        this.terminal.info(`  https://github.com/${slug}/pull/${res.pull.id} (see the GitHub panel)`);
      } else if (action === 'list') {
        const open = pulls.filter(p => p.state === 'open');
        if (!open.length) { this.terminal.info('No open pull requests.'); return; }
        open.forEach(p => this.terminal.writeLine(`#${p.id}  ${p.title}  ${p.from} → ${p.to}${p.review === 'approved' ? '  (approved)' : p.review === 'changes' ? '  (changes requested)' : ''}`));
      } else if (action === 'view') {
        const p = pick();
        if (!p) { this.terminal.error('No pull request found for this branch. Try gh pr list.'); return; }
        this.terminal.writeLine(`#${p.id} ${p.title}  [${p.state}]  ${p.from} → ${p.to}`);
        p.comments.forEach(c => this.terminal.info(`  ${c.author}: ${c.text}`));
      } else {
        const p = pick();
        if (!p) { this.terminal.error('Which pull request? Try gh pr list, then gh pr merge <number>.'); return; }
        const res = git.mergePull(slug, p.id);
        if (res.error) { this.terminal.error(res.error); return; }
        this.terminal.success(`✓ Merged pull request #${p.id} (${p.title}) into ${p.to} on GitHub.`);
        this.terminal.info('  Your computer will see it after git pull.');
      }
    };

    // --- Easter Eggs ---
    this.commands['sudo'] = () => {
      this.terminal.warning("Nice try, designer! 😄 You don't need sudo here.");
      this.terminal.info("In the real world, sudo = superuser do. Handle with care!");
    };

    this.commands['cowsay'] = (args) => {
      const text = args.join(' ') || 'Moo! Learn the terminal!';
      const cow = AsciiArt.cowsay(text);
      this.terminal.writeAscii(cow);
    };

    this.commands['fortune'] = () => {
      const quotes = AsciiArt.fortunes;
      const quote = quotes[Math.floor(Math.random() * quotes.length)];
      this.terminal.writeLine('');
      this.terminal.system(quote);
      this.terminal.writeLine('');
    };

    this.commands['matrix'] = () => {
      this.terminal.success('Follow the white rabbit... 🐇');
      this._startMatrix();
    };

    this.commands['exit'] = () => {
      this.terminal.warning('There is no escape from the terminal! 😈');
      this.terminal.info('(But you can navigate using the top bar)');
    };

    this.commands['vim'] = () => {
      this.terminal.error('You opened vim. Nobody knows how to exit vim. 😱');
      this.terminal.info('Just kidding: in real vim, press Esc, then type :q! and Enter to quit without saving.');
    };

    this.commands['nano'] = (args) => {
      const { operands } = CommandHandler._split(args);
      const name = operands[0];
      if (!name) { this.terminal.error('usage: nano <file>   (e.g. nano notes.txt)'); return; }
      const file = this.fs.readForEdit(name);
      if (file.error) { this.terminal.error(file.error); return; }
      this.terminal.openEditor(name, file.content, (text) => {
        const res = this.fs.writeFile(name, text);
        if (res.error) return res.error;
        return null;
      });
    };
    this.commands['edit'] = (args) => this.commands['nano'](args);
  }

  // Separate "-la" style flags from the names/paths after a command.
  static _split(args) {
    const flags = args.filter(a => a.length > 1 && a.startsWith('-') && a !== '--').map(a => a.replace(/^-+/, '')).join('');
    const operands = args.filter(a => !(a.length > 1 && a.startsWith('-')));
    return { flags, operands };
  }

  _report(result) {
    if (result && result.error) this.terminal.error(result.error);
  }

  _printListing(result) {
    if (result.long) {
      this.terminal.writeLine(`total ${result.items.length}`);
      result.items.forEach(item => {
        const typeColor = item.type === 'dir' ? 'dir-name' : 'file-name';
        this.terminal.writeHTML(
          `${item.perms}  1 designer  staff  ${String(item.size).padStart(5)}  ${esc(item.date)}  <span class="${typeColor}">${esc(item.name)}${item.type === 'dir' ? '/' : ''}</span>`
        );
      });
      return;
    }
    if (result.items.length === 0) {
      this.terminal.info('(empty directory)');
      return;
    }
    this.terminal.writeHTML(result.items.map(item => item.type === 'dir'
      ? `<span class="dir-name">${esc(item.name)}/</span>`
      : `<span class="file-name">${esc(item.name)}</span>`
    ).join('   '));
  }

  getCommandNames() {
    return Object.keys(this.commands).sort();
  }

  execute(cmdString) {
    const tokens = this._parse(cmdString);
    if (tokens.length === 0) return null;

    // Output redirection: cmd > file, cmd >> file
    const opIdx = tokens.findIndex(t => typeof t === 'object');
    if (opIdx !== -1) {
      const op = tokens[opIdx].op;
      const target = tokens[opIdx + 1];
      if (typeof target !== 'string') {
        this.terminal.error(`zsh: parse error near \`${op}'`);
        this.terminal.info('Put a file name after it, e.g. echo "hello" > notes.txt');
        return null;
      }
      if (tokens.slice(opIdx + 2).some(t => typeof t === 'object')) {
        this.terminal.error('This practice terminal handles one > or >> per command.');
        return null;
      }
      const words = [...tokens.slice(0, opIdx), ...tokens.slice(opIdx + 2)];
      let text = '';
      let ran = 'redirect';
      if (words.length) {
        const captured = this._capture(() => this._run(words));
        if (captured.ran === null) return null;
        ran = captured.ran;
        text = captured.lines.join('\n');
      }
      const res = this.fs.writeFile(target, text, op === '>>');
      if (res.error) { this.terminal.error(res.error); return null; }
      return ran;
    }

    return this._run(tokens);
  }

  _run(parts) {
    const cmd = parts[0];
    const args = parts.slice(1);
    if (this.commands[cmd]) {
      this.commands[cmd](args);
      return cmd;
    }
    this.terminal.error(`command not found: ${cmd}`);
    this.terminal.info(`Type 'help' for available commands.`);
    return null;
  }

  // Run a command with its normal output collected as text instead of shown.
  // Errors still appear on screen, like stderr in a real shell.
  _capture(fn) {
    const real = this.terminal;
    const lines = [];
    const strip = html => {
      const d = document.createElement('div');
      d.innerHTML = html;
      return d.textContent;
    };
    const sink = text => lines.push(String(text));
    this.terminal = {
      writeLine: sink, system: sink, success: sink, warning: sink, info: sink,
      writeLines: ls => ls.forEach(sink),
      writeAscii: t => t.split('\n').forEach(sink),
      writeHTML: h => sink(strip(h)),
      error: t => real.error(t),
      clear: () => {},
      updatePrompt: (...a) => real.updatePrompt(...a),
      openEditor: () => real.error('nano: can\'t redirect an editor'),
    };
    let ran = null;
    try { ran = fn(); } finally { this.terminal = real; }
    return { ran, lines };
  }

  _parse(cmdString) {
    // Shell-like parsing: quotes group words; unquoted > and >> are redirections
    const parts = [];
    let current = '';
    let quoted = false;
    let inQuote = false;
    let quoteChar = '';
    const push = () => {
      if (current || quoted) parts.push(current);
      current = '';
      quoted = false;
    };
    const chars = [...cmdString];
    for (let i = 0; i < chars.length; i++) {
      const char = chars[i];
      if (inQuote) {
        if (char === quoteChar) { inQuote = false; continue; }
        current += char;
      } else if (char === '"' || char === "'") {
        inQuote = true;
        quoted = true;
        quoteChar = char;
      } else if (char === ' ' || char === '\t') {
        push();
      } else if (char === '>') {
        push();
        if (chars[i + 1] === '>') { parts.push({ op: '>>' }); i++; } else parts.push({ op: '>' });
      } else {
        current += char;
      }
    }
    push();
    return parts;
  }

  _updatePrompt() {
    const git = this.fs.getGitState();
    this.terminal.updatePrompt(
      this.fs.getPathString(),
      git ? git.branch : null
    );
  }

  _easterEggRmRf() {
    const lines = [
      'Deleting system files...',
      'Removing /usr/bin/...',
      'Removing /etc/...',
      'Removing your browser history...',
      'Removing your Figma files...',
      'Removing your Spotify playlists...',
      'ERROR: Just kidding! 😂',
      '',
      "rm -rf / is the most dangerous command in Linux.",
      "It deletes EVERYTHING. Never run it on a real computer!",
    ];

    // Glitch effect
    document.body.style.transition = 'none';
    let i = 0;
    const interval = setInterval(() => {
      if (i < lines.length) {
        const cls = i < 6 ? 'error' : (i === 6 ? 'success' : 'info');
        this.terminal.writeLine(lines[i], cls);
        i++;
        // Screen shake
        if (i <= 6) {
          document.body.style.transform = `translate(${Math.random() * 4 - 2}px, ${Math.random() * 4 - 2}px)`;
        }
      } else {
        clearInterval(interval);
        document.body.style.transform = '';
      }
    }, 300);
  }

  _startMatrix() {
    const canvas = document.getElementById('matrix-canvas');
    if (!canvas) return;
    canvas.classList.add('active');
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789$+-*/=%"\'#&_(),.;:?!\\|{}<>[]^~ﾊﾐﾋｰｳｼﾅﾓﾆｻﾜﾂｵﾘｱﾎﾃﾏｹﾒｴｶｷﾑﾕﾗｾﾈｽﾀﾇﾍ';
    const fontSize = 14;
    const columns = Math.floor(canvas.width / fontSize);
    const drops = Array(columns).fill(1);

    let frameCount = 0;
    const maxFrames = 200;

    function draw() {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#00ff41';
      ctx.font = `${fontSize}px monospace`;

      for (let i = 0; i < drops.length; i++) {
        const text = chars[Math.floor(Math.random() * chars.length)];
        ctx.fillText(text, i * fontSize, drops[i] * fontSize);
        if (drops[i] * fontSize > canvas.height && Math.random() > 0.975) {
          drops[i] = 0;
        }
        drops[i]++;
      }

      frameCount++;
      if (frameCount < maxFrames) {
        requestAnimationFrame(draw);
      } else {
        canvas.classList.remove('active');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }

    draw();

    // Click to dismiss early
    canvas.onclick = () => {
      frameCount = maxFrames;
      canvas.classList.remove('active');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      canvas.onclick = null;
    };
  }
}
