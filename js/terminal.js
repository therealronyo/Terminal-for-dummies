// ============================================
// Terminal Engine — Input, Output, History
// ============================================

class Terminal {
  constructor(containerEl, inputEl, promptEl, outputEl) {
    this.container = containerEl;
    this.inputEl = inputEl;
    this.promptEl = promptEl;
    this.outputEl = outputEl;
    this.history = [];
    this.historyIndex = -1;
    this.onCommand = null; // callback: (cmd) => void
    this.completionProvider = null; // callback: (partial, isFirstToken) => {matches, prefix, namePart}
    this.soundEnabled = true;
    this.isProcessing = false;

    this._bindEvents();
  }

  _bindEvents() {
    this.inputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.submit();
      } else if (e.key === 'Tab') {
        e.preventDefault();
        this.complete();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        this.historyPrev();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        this.historyNext();
      } else if (e.key === 'l' && e.ctrlKey) {
        e.preventDefault();
        this.clear();
      } else if (e.key === 'c' && e.ctrlKey && !e.metaKey &&
                 this.inputEl.selectionStart === this.inputEl.selectionEnd) {
        // Ctrl+C with nothing selected cancels the line, like a real shell.
        // With text selected it still copies.
        e.preventDefault();
        this.cancelLine();
      }

      if (this.soundEnabled && this._isTypingKey(e)) this._playKeySound();
    });

    // Focus the input when the terminal is tapped, but not when the user is
    // selecting output text to copy it.
    this.container.addEventListener('click', (e) => {
      if (e.target.closest('button, a')) return;
      const sel = window.getSelection && window.getSelection();
      if (sel && sel.toString()) return;
      this.inputEl.focus();
    });
  }

  // --- Actions (keyboard and the on-screen key row both use these) ---
  submit() {
    const cmd = this.inputEl.value.trim();
    if (!cmd) return;
    this.history.push(cmd);
    this.historyIndex = this.history.length;
    this._echoCommand(cmd);
    this.inputEl.value = '';
    if (this.onCommand) this.onCommand(cmd);
  }

  complete() {
    this._handleTab();
  }

  historyPrev() {
    if (this.historyIndex > 0) {
      this.historyIndex--;
      this._setInput(this.history[this.historyIndex]);
    }
  }

  historyNext() {
    if (this.historyIndex < this.history.length - 1) {
      this.historyIndex++;
      this._setInput(this.history[this.historyIndex]);
    } else {
      this.historyIndex = this.history.length;
      this._setInput('');
    }
  }

  cancelLine() {
    this._echoCommand(this.inputEl.value + '^C');
    this.historyIndex = this.history.length;
    this._setInput('');
  }

  _setInput(text) {
    this.inputEl.value = text;
    const end = text.length;
    try { this.inputEl.setSelectionRange(end, end); } catch { /* ignore */ }
  }

  // Only click for keys that actually change the line — not modifiers,
  // arrows, or OS shortcuts like Cmd+Tab.
  _isTypingKey(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return false;
    return e.key.length === 1 || e.key === 'Backspace' || e.key === 'Delete' ||
           e.key === 'Enter' || e.key === 'Tab';
  }

  // --- Tab completion ---
  _handleTab() {
    if (!this.completionProvider) return;

    const value = this.inputEl.value;
    const endsWithSpace = value.length > 0 && /\s$/.test(value);
    const tokens = value.split(/\s+/).filter(Boolean);
    const isFirstToken = tokens.length === 0 || (tokens.length === 1 && !endsWithSpace);
    const partial = endsWithSpace ? '' : (tokens[tokens.length - 1] || '');

    const result = this.completionProvider(partial, isFirstToken);
    if (!result || !result.matches || result.matches.length === 0) return;

    const prefix = result.prefix || '';
    const namePart = result.namePart || '';
    const names = result.matches.map(m => m.name);

    // Replace the fragment currently under the cursor with completed text
    const head = value.slice(0, value.length - partial.length);
    const setLine = (text) => {
      this.inputEl.value = head + text;
      this.inputEl.setSelectionRange(this.inputEl.value.length, this.inputEl.value.length);
    };

    if (names.length === 1) {
      const match = result.matches[0];
      const suffix = match.type === 'dir' ? '/' : ' ';
      setLine(prefix + match.name + suffix);
      return;
    }

    const common = this._longestCommonPrefix(names);
    if (common.length > namePart.length) {
      setLine(prefix + common);
      return;
    }

    // Ambiguous and no progress possible — list the candidates like a real shell
    this._echoCommand(value);
    this.writeHTML(result.matches.map(m => {
      const cls = m.type === 'dir' ? 'dir-name' : (m.type === 'cmd' ? 'system' : 'file-name');
      return `<span class="${cls}">${this._escapeHtml(m.name)}${m.type === 'dir' ? '/' : ''}</span>`;
    }).join('   '));
  }

  _longestCommonPrefix(items) {
    if (items.length === 0) return '';
    let prefix = items[0];
    for (const item of items.slice(1)) {
      while (prefix && !item.startsWith(prefix)) {
        prefix = prefix.slice(0, -1);
      }
      if (!prefix) break;
    }
    return prefix;
  }

  _echoCommand(cmd) {
    const line = document.createElement('div');
    line.classList.add('output-line');
    line.innerHTML = `<span class="prompt-text">${this.promptEl.innerHTML}</span> <span class="cmd-text">${this._escapeHtml(cmd)}</span>`;
    this.outputEl.appendChild(line);
    this._scrollToBottom();
  }

  _escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  _scrollToBottom() {
    this.outputEl.scrollTop = this.outputEl.scrollHeight;
  }

  _playKeySound() {
    // Tiny click sound using Web Audio API.
    // One shared AudioContext — creating one per keystroke exhausts the
    // browser's context limit and leaks memory.
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!Terminal._audioCtx) Terminal._audioCtx = new Ctx();
      const ctx = Terminal._audioCtx;
      if (ctx.state === 'suspended') ctx.resume();

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.value = 800 + Math.random() * 200;
      gain.gain.setValueAtTime(0.02, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.02);
      osc.start();
      osc.stop(ctx.currentTime + 0.02);
      osc.onended = () => { osc.disconnect(); gain.disconnect(); };
    } catch (e) { /* ignore audio errors */ }
  }

  // Write lines to output
  writeLine(text, className = '') {
    const line = document.createElement('div');
    line.classList.add('output-line');
    if (className) line.classList.add(className);
    line.classList.add('animate-in');
    // Always plain text: anything typed by the user must never become HTML.
    // Use writeHTML for output that needs markup (and escape what goes in it).
    line.textContent = text;
    this.outputEl.appendChild(line);
    this._scrollToBottom();
  }

  writeLines(lines, className = '') {
    lines.forEach(l => this.writeLine(l, className));
  }

  writeHTML(html) {
    const line = document.createElement('div');
    line.classList.add('output-line', 'animate-in');
    line.innerHTML = html;
    this.outputEl.appendChild(line);
    this._scrollToBottom();
  }

  // Write ASCII art block (preserves spacing)
  writeAscii(text) {
    const lines = text.split('\n');
    lines.forEach(l => this.writeLine(l, 'ascii'));
  }

  // Typewriter effect for a message
  async typeWrite(text, speed = 30) {
    const line = document.createElement('div');
    line.classList.add('output-line', 'system');
    this.outputEl.appendChild(line);
    for (const char of text) {
      line.textContent += char;
      this._scrollToBottom();
      await new Promise(r => setTimeout(r, speed));
    }
  }

  // System message (cyan)
  system(text) {
    this.writeLine(text, 'system');
  }

  // Error message (red)
  error(text) {
    this.writeLine(text, 'error');
  }

  // Success message (bright green)
  success(text) {
    this.writeLine(text, 'success');
  }

  // Warning message (amber)
  warning(text) {
    this.writeLine(text, 'warning');
  }

  // Info message (dim green)
  info(text) {
    this.writeLine(text, 'info');
  }

  clear() {
    this.outputEl.innerHTML = '';
  }

  // Update prompt text
  updatePrompt(path, gitBranch = null) {
    let prompt = `<span class="path">${this._escapeHtml(path)}</span>`;
    if (gitBranch) {
      prompt += ` <span class="git-info">(${this._escapeHtml(gitBranch)})</span>`;
    }
    prompt += ' $';
    this.promptEl.innerHTML = prompt;
  }

  focus() {
    this.inputEl.focus();
  }

  disable() {
    this.inputEl.disabled = true;
  }

  enable() {
    this.inputEl.disabled = false;
    this.focus();
  }
}
