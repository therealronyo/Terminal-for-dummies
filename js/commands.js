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
    this.mainTerminal = terminal;
    this.commands = {};
    this.filters = {};
    this.replaying = false; // true while a saved lesson is rebuilt: no effects
    this.capturing = false; // true while output goes into a pipe or a file
    this._registerAll();
    this._registerFilters();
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
      CommandHandler.HELP.forEach(([title, rows], i) => {
        if (i) this.terminal.writeLine('');
        this.terminal.warning(title);
        rows.forEach(([cmd, what]) => {
          this.terminal.writeHTML(`<span class="help-row"><span class="help-cmd system">${esc(cmd)}</span><span class="help-desc">${esc(what)}</span></span>`);
        });
      });
      this.terminal.writeLine('');
      this.terminal.info('Type man <command> for one command, e.g. man grep. In a lesson, type hint when you are stuck.');
    };

    this.commands['man'] = (args) => {
      const name = args[0];
      if (!name) { this.terminal.error('What manual page do you want? e.g. man ls'); return; }
      const rows = [];
      CommandHandler.HELP.forEach(([, list]) => list.forEach(([cmd, what]) => {
        if (cmd.split(/[\s,/]+/).includes(name)) rows.push([cmd, what]);
      }));
      if (!rows.length) {
        this.terminal.error(`No manual entry for ${name}`);
        const near = closestWord(name, this.getCommandNames());
        if (near) this.terminal.info(`Did you mean: man ${near}?`);
        return;
      }
      this.terminal.warning(`${name.toUpperCase()}(1)`);
      rows.forEach(([cmd, what]) => {
        this.terminal.writeHTML(`<span class="help-row"><span class="help-cmd system">${esc(cmd)}</span><span class="help-desc">${esc(what)}</span></span>`);
      });
      this.terminal.info('(A real manual page is longer. Press q to leave one.)');
    };

    this.commands['history'] = () => {
      const list = (this.mainTerminal && this.mainTerminal.history) || [];
      list.forEach((cmd, i) => this.terminal.writeLine(`${String(i + 1).padStart(5)}  ${cmd}`));
    };

    this.commands['hint'] = () => {
      if (this.onHint) this.onHint();
      else this.terminal.info('Hints are for lessons. Here, type help to see every command.');
    };

    // Text tools. Each can read files or, after |, the output of another command.
    ['grep', 'wc', 'head', 'tail', 'sort'].forEach(name => {
      this.commands[name] = (args) => {
        const res = this.filters[name](args, null);
        if (res.error) { this.terminal.error(res.error); if (res.tip) this.terminal.info(res.tip); return; }
        this._showLines(name, res.lines);
      };
    });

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
      if (!this.capturing && !this.replaying) this.terminal.info('(Click or press any key to stop it.)');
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

  // Commands that work on lines of text: from files, or from the command before |.
  // Each returns { lines } or { error }.
  _registerFilters() {
    // Lines from the pipe, or from the files named after the options
    const source = (cmd, files, input) => {
      if (!files.length) {
        if (input === null) return { error: `${cmd}: which file? e.g. ${cmd} notes.txt, or use it after |`, tip: `Example: ls | ${cmd}${cmd === 'grep' ? ' txt' : ''}` };
        return { lines: input };
      }
      const lines = [];
      for (const f of files) {
        const r = this.fs.readText(cmd, f);
        if (r.error) return r;
        if (r.content !== '') lines.push(...r.content.split('\n'));
      }
      return { lines };
    };
    // "-n 3", "-3" or "-n3" -> 3
    const count = (args, fallback) => {
      let n = fallback;
      const rest = [];
      for (let i = 0; i < args.length; i++) {
        const a = args[i];
        if (a === '-n' && args[i + 1] !== undefined) { n = parseInt(args[++i], 10); continue; }
        const m = a.match(/^-n?(\d+)$/);
        if (m) { n = parseInt(m[1], 10); continue; }
        rest.push(a);
      }
      return { n: Number.isFinite(n) ? n : fallback, rest };
    };

    this.filters.grep = (args, input) => {
      const { flags, operands } = CommandHandler._split(args);
      const [pattern, ...files] = operands;
      if (pattern === undefined) return { error: 'usage: grep [-i] [-v] [-c] [-n] "text" [file ...]', tip: 'Example: grep "todo" notes.txt, or ls | grep txt' };
      const src = source('grep', files, input);
      if (src.error) return src;
      let re;
      try { re = new RegExp(pattern, flags.includes('i') ? 'i' : ''); }
      catch { re = new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), flags.includes('i') ? 'i' : ''); }
      const invert = flags.includes('v');
      const hits = [];
      src.lines.forEach((line, i) => {
        if (re.test(line) !== invert) hits.push(flags.includes('n') ? `${i + 1}:${line}` : line);
      });
      return { lines: flags.includes('c') ? [String(hits.length)] : hits };
    };

    this.filters.wc = (args, input) => {
      const { flags, operands } = CommandHandler._split(args);
      const src = source('wc', operands, input);
      if (src.error) return src;
      const text = src.lines.join('\n');
      const lines = src.lines.length;
      const words = text.split(/\s+/).filter(Boolean).length;
      const chars = text.length + (lines ? 1 : 0);
      const pick = [];
      if (flags.includes('l')) pick.push(lines);
      if (flags.includes('w')) pick.push(words);
      if (flags.includes('c') || flags.includes('m')) pick.push(chars);
      const nums = (pick.length ? pick : [lines, words, chars]).map(n => String(n).padStart(8)).join('');
      return { lines: [nums + (operands.length === 1 ? ` ${operands[0]}` : '')] };
    };

    this.filters.head = (args, input) => {
      const { n, rest } = count(args, 10);
      const src = source('head', rest, input);
      return src.error ? src : { lines: src.lines.slice(0, n) };
    };

    this.filters.tail = (args, input) => {
      const { n, rest } = count(args, 10);
      const src = source('tail', rest, input);
      return src.error ? src : { lines: n ? src.lines.slice(-n) : [] };
    };

    this.filters.sort = (args, input) => {
      const { flags, operands } = CommandHandler._split(args);
      const src = source('sort', operands, input);
      if (src.error) return src;
      const sorted = [...src.lines].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
      return { lines: flags.includes('r') ? sorted.reverse() : sorted };
    };
  }

  _showLines(name, lines) {
    if (!lines.length && name === 'grep' && !this.capturing) {
      this.terminal.info('(no matching lines)');
      return;
    }
    lines.forEach(l => this.terminal.writeLine(l));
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
    if (this.capturing) {
      // Into a pipe or file, ls writes one name per line, like a real shell
      result.items.forEach(item => this.terminal.writeLine(item.name));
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

    // Split "a | b | c" into stages
    const stages = [[]];
    for (const t of tokens) {
      if (typeof t === 'object' && t.op === '|') stages.push([]);
      else stages[stages.length - 1].push(t);
    }
    if (stages.length > 1 && stages.some(st => !st.length)) {
      this.terminal.error("zsh: parse error near `|'");
      this.terminal.info('Put a command on both sides of |, e.g. ls | grep txt');
      return null;
    }

    // Output redirection: cmd > file, cmd >> file (at the end only)
    let redirect = null;
    for (let i = 0; i < stages.length; i++) {
      const st = stages[i];
      const opIdx = st.findIndex(t => typeof t === 'object');
      if (opIdx === -1) continue;
      const op = st[opIdx].op;
      const target = st[opIdx + 1];
      if (i !== stages.length - 1) {
        this.terminal.error('This practice terminal handles > and >> only at the end of a command.');
        return null;
      }
      if (typeof target !== 'string') {
        this.terminal.error(`zsh: parse error near \`${op}'`);
        this.terminal.info('Put a file name after it, e.g. echo "hello" > notes.txt');
        return null;
      }
      if (st.slice(opIdx + 2).some(t => typeof t === 'object')) {
        this.terminal.error('This practice terminal handles one > or >> per command.');
        return null;
      }
      redirect = { op, target };
      stages[i] = [...st.slice(0, opIdx), ...st.slice(opIdx + 2)];
    }

    if (stages.length === 1 && !redirect) return this._run(stages[0]);

    // Collect the first command's output as lines, then pass it along the pipe
    let ran = 'redirect';
    let lines = [];
    if (stages[0].length) {
      const captured = this._capture(() => this._run(stages[0]));
      if (captured.ran === null) return null;
      ran = captured.ran;
      lines = captured.lines.length ? captured.lines.join('\n').split('\n') : [];
    }
    for (const st of stages.slice(1)) {
      const [name, ...args] = st;
      const filter = this.filters[name];
      if (!filter) {
        this.terminal.error(`${name}: this practice terminal can't send output into ${name}.`);
        this.terminal.info('After | you can use grep, wc, head, tail or sort, e.g. ls | grep txt');
        return null;
      }
      const res = filter(args, lines);
      if (res.error) { this.terminal.error(res.error); return null; }
      lines = res.lines;
    }

    if (redirect) {
      const res = this.fs.writeFile(redirect.target, lines.join('\n'), redirect.op === '>>');
      if (res.error) { this.terminal.error(res.error); return null; }
      return ran;
    }
    this._showLines(stages[stages.length - 1][0], lines);
    return ran;
  }

  _run(parts) {
    const cmd = parts[0];
    const args = parts.slice(1);
    if (this.commands[cmd]) {
      // Notice "No such file" errors so we can suggest the right spelling
      const term = this.terminal;
      const realError = term.error;
      let missing = false;
      term.error = (text) => {
        if (/no such file or directory/i.test(text)) missing = true;
        realError.call(term, text);
      };
      try {
        this.commands[cmd](args);
      } finally {
        term.error = realError;
      }
      if (missing) this._suggestPaths(cmd, args);
      return cmd;
    }
    this.terminal.error(`command not found: ${cmd}`);
    const lower = cmd.toLowerCase();
    if (lower !== cmd && this.commands[lower]) {
      this.terminal.info(`Commands are lowercase: try ${lower}`);
    } else if (COMMAND_ALIASES[lower]) {
      this.terminal.info(`${cmd} isn't a command here. On a Mac (and Linux) you'd type: ${COMMAND_ALIASES[lower]}`);
    } else {
      const near = closestWord(cmd, this.getCommandNames());
      if (near) this.terminal.info(`Did you mean: ${near}?`);
      else this.terminal.info(`Type 'help' for available commands.`);
    }
    return null;
  }

  // "cd documents" -> "Names are case-sensitive: try cd Documents"
  _suggestPaths(cmd, args) {
    if (cmd === 'git') return;
    const { operands } = CommandHandler._split(args);
    for (const op of operands) {
      if (this.fs.exists(op)) continue;
      const fix = this.fs.suggestPath(op);
      if (!fix) continue;
      const fixed = args.map(a => (a === op ? fix : a)).join(' ');
      if (fix.toLowerCase() === op.toLowerCase()) {
        this.terminal.info(`Names are case-sensitive: try ${cmd} ${fixed}`);
      } else {
        this.terminal.info(`Did you mean: ${cmd} ${fixed}?`);
      }
      return;
    }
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
    const was = this.capturing;
    this.capturing = true;
    try { ran = fn(); } finally { this.terminal = real; this.capturing = was; }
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
      } else if (char === '|') {
        push();
        parts.push({ op: '|' });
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
    if (this.replaying) return;
    const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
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
        if (i <= 6 && !calm) {
          document.body.style.transform = `translate(${Math.random() * 4 - 2}px, ${Math.random() * 4 - 2}px)`;
        }
      } else {
        clearInterval(interval);
        document.body.style.transform = '';
      }
    }, 300);
  }

  _startMatrix() {
    if (this.replaying || this.capturing) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.terminal.info('(The falling-code animation is off because your device asks for reduced motion.)');
      return;
    }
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
        window.removeEventListener('keydown', stop, true);
      }
    }

    draw();

    // Click to dismiss early
    // Click or press a key to stop early
    const stop = () => {
      frameCount = maxFrames;
      canvas.classList.remove('active');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      canvas.onclick = null;
      window.removeEventListener('keydown', stop, true);
    };
    canvas.onclick = stop;
    window.addEventListener('keydown', stop, true);
  }
}

// Shown by help and man
CommandHandler.HELP = [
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
  ['READ & SEARCH', [
    ['grep "text" <file>', 'Show lines containing text (-i any case)'],
    ['wc -l <file>', 'Count lines (-w words)'],
    ['head / tail <file>', 'First / last 10 lines (-n 3 for 3)'],
    ['sort <file>', 'Sort lines A to Z (-r reverses)'],
    ['cmd | grep x', 'Pipe: send one command\'s output to another'],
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
    ['history', 'Commands you typed (↑ brings them back)'],
    ['man <command>', 'Help for one command'],
    ['hint', 'In a lesson: show the full hint'],
    ['whoami / echo', 'Who are you? / print text'],
    ['cowsay, fortune, matrix', 'Just for fun'],
  ]],
];
