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
      this.terminal.system('╔══════════════════════════════════════════════════╗');
      this.terminal.system('║  AVAILABLE COMMANDS                              ║');
      this.terminal.system('╠══════════════════════════════════════════════════╣');
      this.terminal.system('║                                                  ║');
      this.terminal.system('║  NAVIGATION                                      ║');
      this.terminal.system('║  pwd .............. Print working directory       ║');
      this.terminal.system('║  ls ............... List files & folders          ║');
      this.terminal.system('║  ls -la ........... List with details             ║');
      this.terminal.system('║  cd <dir> ......... Change directory              ║');
      this.terminal.system('║  cd .. ............ Go up one level               ║');
      this.terminal.system('║                                                  ║');
      this.terminal.system('║  FILES                                           ║');
      this.terminal.system('║  touch <name> ..... Create a file                ║');
      this.terminal.system('║  mkdir <name> ..... Create a directory            ║');
      this.terminal.system('║  cat <file> ....... Read a file                   ║');
      this.terminal.system('║  cp <src> <dest> .. Copy a file                  ║');
      this.terminal.system('║  mv <src> <dest> .. Move / rename                ║');
      this.terminal.system('║  rm <file> ........ Delete a file                ║');
      this.terminal.system('║                                                  ║');
      this.terminal.system('║  GIT                                             ║');
      this.terminal.system('║  git init ......... Initialize repository         ║');
      this.terminal.system('║  git status ....... Show status                   ║');
      this.terminal.system('║  git add <file> ... Stage a file                 ║');
      this.terminal.system('║  git commit -m ... Commit changes                ║');
      this.terminal.system('║  git log .......... View commit history           ║');
      this.terminal.system('║  git push ......... Push to remote               ║');
      this.terminal.system('║  git branch ....... List branches                 ║');
      this.terminal.system('║  git checkout -b .. Create new branch            ║');
      this.terminal.system('║                                                  ║');
      this.terminal.system('║  OTHER                                           ║');
      this.terminal.system('║  clear ............ Clear terminal                ║');
      this.terminal.system('║  whoami ........... Who are you?                  ║');
      this.terminal.system('║  help ............. Show this help                ║');
      this.terminal.system('║  cowsay <text> .... 🐄                           ║');
      this.terminal.system('║  fortune .......... Random wisdom                 ║');
      this.terminal.system('║  matrix ........... 💊                           ║');
      this.terminal.system('║                                                  ║');
      this.terminal.system('╚══════════════════════════════════════════════════╝');
    };

    // --- Git Commands ---
    this.commands['git'] = (args) => {
      const subCmd = args[0];
      const subArgs = args.slice(1);

      switch (subCmd) {
        case 'init': {
          const result = this.fs.gitInit();
          if (result.reinitialized) { this.terminal.warning(`Reinitialized existing Git repository in ${result.path}`); return; }
          this.terminal.success(`Initialized empty Git repository in ${result.path}`);
          this._updatePrompt();
          break;
        }
        case 'status': {
          const result = this.fs.gitStatus();
          if (result.error) { this.terminal.error(result.error); return; }
          const pad = kind => (kind + ':').padEnd(12);
          this.terminal.writeLine(`On branch ${result.branch}`);
          if (result.staged.length > 0) {
            this.terminal.writeLine('');
            this.terminal.success('Changes to be committed:');
            result.staged.forEach(f => this.terminal.writeHTML(`<span class="success">        ${esc(pad(f.kind))}${esc(f.file)}</span>`));
          }
          if (result.modified.length > 0) {
            this.terminal.writeLine('');
            this.terminal.warning('Changes not staged for commit:');
            result.modified.forEach(f => this.terminal.writeHTML(`<span class="error">        ${esc(pad(f.kind))}${esc(f.file)}</span>`));
          }
          if (result.untracked.length > 0) {
            this.terminal.writeLine('');
            this.terminal.warning('Untracked files:');
            result.untracked.forEach(f => this.terminal.writeHTML(`<span class="error">        ${esc(f)}</span>`));
          }
          if (result.staged.length === 0 && result.untracked.length === 0 && result.modified.length === 0) {
            this.terminal.info('nothing to commit, working tree clean');
          }
          break;
        }
        case 'add': {
          const targets = subArgs.filter(a => a !== '--');
          if (!targets.length) { this.terminal.error('Nothing specified, nothing added.'); this.terminal.info('Maybe you wanted to say \'git add .\'?'); return; }
          targets.forEach(t => {
            const result = this.fs.gitAdd(t);
            if (result.error) this.terminal.error(result.error);
          });
          break;
        }
        case 'commit': {
          let message = '';
          const mIdx = subArgs.findIndex(a => a === '-m' || a === '-am');
          if (mIdx !== -1 && subArgs[mIdx + 1]) {
            message = subArgs.slice(mIdx + 1).join(' ');
          }
          if (mIdx === -1) {
            this.terminal.error('This practice terminal has no text editor, so add a message with -m:');
            this.terminal.info('  git commit -m "Describe your change"');
            return;
          }
          if (!message) {
            this.terminal.error("error: switch `m' requires a value");
            return;
          }
          if (subArgs[mIdx] === '-am') this.fs.gitAdd('-A');
          const result = this.fs.gitCommit(message);
          if (result.error) { this.terminal.error(result.error); return; }
          this.terminal.success(`[${result.branch}${result.root ? ' (root-commit)' : ''} ${result.hash}] ${message}`);
          this.terminal.info(` ${result.filesChanged} file${result.filesChanged === 1 ? '' : 's'} changed`);
          break;
        }
        case 'log': {
          const result = this.fs.gitLog();
          if (result.error) { this.terminal.error(result.error); return; }
          const oneline = subArgs.includes('--oneline');
          result.commits.forEach((c, i) => {
            const head = i === 0 ? ` <span class="git-branch">(HEAD -&gt; ${esc(result.branch)})</span>` : '';
            if (oneline) {
              this.terminal.writeHTML(`<span class="warning">${esc(c.hash)}</span>${head} ${esc(c.message)}`);
              return;
            }
            this.terminal.writeHTML(`<span class="warning">commit ${esc(c.hash)}</span>${head}`);
            this.terminal.writeLine('Author: Designer <designer@example.com>');
            this.terminal.writeLine(`Date:   ${c.date}`);
            this.terminal.writeLine('');
            this.terminal.info(`    ${c.message}`);
            this.terminal.writeLine('');
          });
          break;
        }
        case 'push': {
          const result = this.fs.gitPush();
          if (result.error) { this.terminal.error(result.error); return; }
          this.terminal.info('Enumerating objects: done.');
          this.terminal.info('Counting objects: 100%, done.');
          this.terminal.info('Writing objects: 100%, done.');
          this.terminal.writeLine(`To github.com:designer/${result.repoName}.git`);
          this.terminal.success(result.isNew
            ? ` * [new branch]      ${result.branch} -> ${result.branch}`
            : `   ${result.branch} -> ${result.branch}`);
          break;
        }
        case 'branch': {
          const result = this.fs.gitBranch();
          if (result.error) { this.terminal.error(result.error); return; }
          result.branches.forEach(b => {
            if (b === result.current) {
              this.terminal.writeHTML(`* <span class="success">${esc(b)}</span>`);
            } else {
              this.terminal.writeLine(`  ${b}`);
            }
          });
          break;
        }
        case 'switch':
        case 'checkout': {
          const createFlag = subArgs.includes('-b') || subArgs.includes('-c');
          const branchName = subArgs.filter(a => !a.startsWith('-'))[0];
          if (!branchName) { this.terminal.error('error: please name a branch, e.g. git ' + subCmd + (subCmd === 'switch' ? ' -c' : ' -b') + ' feature'); return; }
          const result = this.fs.gitCheckout(branchName, createFlag);
          if (result.error) { this.terminal.error(result.error); return; }
          if (result.created) {
            this.terminal.success(`Switched to a new branch '${result.branch}'`);
          } else if (result.already) {
            this.terminal.info(`Already on '${result.branch}'`);
          } else {
            this.terminal.success(`Switched to branch '${result.branch}'`);
          }
          this._updatePrompt();
          break;
        }
        case undefined:
          this.terminal.error('usage: git <command> — try git status, git add, git commit, git log');
          break;
        default:
          this.terminal.error(`git: '${subCmd}' is not a git command in this practice terminal. Type 'help' to see the ones you can use.`);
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

    this.commands['nano'] = () => {
      this.terminal.warning("nano: the editor for the rest of us.");
      this.terminal.info("(This is a terminal simulator — no editors here!)");
    };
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
    const parts = this._parse(cmdString);
    if (parts.length === 0) return null;

    const cmd = parts[0];
    const args = parts.slice(1);

    if (this.commands[cmd]) {
      this.commands[cmd](args);
      return cmd;
    }

    // Unknown command
    this.terminal.error(`command not found: ${cmd}`);
    this.terminal.info(`Type 'help' for available commands.`);
    return null;
  }

  _parse(cmdString) {
    // Basic shell-like parsing (handles quotes)
    const parts = [];
    let current = '';
    let inQuote = false;
    let quoteChar = '';

    for (const char of cmdString) {
      if (inQuote) {
        if (char === quoteChar) { inQuote = false; continue; }
        current += char;
      } else if (char === '"' || char === "'") {
        inQuote = true;
        quoteChar = char;
      } else if (char === ' ') {
        if (current) { parts.push(current); current = ''; }
      } else {
        current += char;
      }
    }
    if (current) parts.push(current);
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
