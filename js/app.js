// ============================================
// Main App — Router, Page Rendering, Glue
// ============================================

(function () {
  'use strict';

  // --- State ---
  let fs = new FileSystem();
  let terminal = null;
  let commands = null;
  let lessons = new LessonManager();
  let currentPage = null;
  let soundEnabled = true;
  try { soundEnabled = localStorage.getItem('tl_sound') !== 'off'; } catch { /* ignore */ }

  // Lesson in progress: what you did (to rebuild it after a refresh) and hint state
  let journal = [];
  let replaying = false;
  let misses = 0;
  let hintShown = false;

  // --- DOM ---
  const pageContent = document.getElementById('page-content');
  const navLinks = document.querySelectorAll('.nav-link');
  const soundToggle = document.getElementById('sound-toggle');
  const progressIndicator = document.getElementById('progress-indicator');

  // --- Router ---
  function navigate(hash) {
    if (!hash || hash === '#') hash = '#home';
    window.location.hash = hash;
  }

  function handleRoute() {
    const hash = window.location.hash || '#home';
    const parts = hash.substring(1).split('/');
    const page = parts[0];
    const param = parts[1];

    // A route change closes any open celebration
    document.querySelectorAll('.celebration').forEach(el => el.remove());

    // Update nav active state
    navLinks.forEach(link => {
      const linkPage = link.dataset.page;
      link.classList.toggle('active',
        (linkPage === page) ||
        (linkPage === 'lessons' && page === 'lesson')
      );
    });

    // Render page
    switch (page) {
      case 'home':
        renderHome();
        break;
      case 'lessons':
        renderLessonsHub();
        break;
      case 'lesson':
        renderLesson(parseInt(param) || 1);
        break;
      case 'sandbox':
        renderSandbox();
        break;
      case 'guide':
        renderGuide(param);
        break;
      default:
        renderHome();
    }

    updateProgress();
  }

  // --- Home Page ---
  function renderHome() {
    currentPage = 'home';
    const nextLesson = lessons.getNextLessonId();
    const progress = lessons.getProgress();
    const allDone = progress.completed === progress.total;

    pageContent.innerHTML = `
      <div class="home-page">
        <pre class="ascii-logo" aria-hidden="true">${esc(AsciiArt.logoSmall)}</pre>
        <h1 class="visually-hidden">Terminal for Dummies</h1>
        <div class="home-subtitle">A TERMINAL GUIDE FOR DESIGNERS</div>
        <div class="home-tagline">
          ${allDone
            ? "🎉 You've completed all lessons! Try the sandbox or replay lessons."
            : "Learn to use the terminal and git — one command at a time. No experience needed."
          }
        </div>
        <div class="home-buttons">
          ${nextLesson
            ? `<a href="#lessons" class="btn">${progress.completed > 0 ? '▸ Continue Tutorial' : '▸ Start Tutorial'}</a>`
            : `<a href="#lessons" class="btn">▸ Replay Lessons</a>`
          }
          <a href="#sandbox" class="btn btn-secondary">▸ Free Play</a>
        </div>
        ${progress.completed > 0 ? `
          <div class="home-hint">
            Progress: ${progress.completed}/${progress.total} lessons completed
            ${allDone ? ' ★' : ''}
          </div>
        ` : `
          <div class="home-hint">
            Tip: The terminal is just a text-based way to talk to your computer<span class="blink">_</span>
          </div>
        `}
      </div>
    `;
  }

  // --- Lessons Hub Page ---
  function renderLessonsHub() {
    currentPage = 'lessons';
    const progress = lessons.getProgress();

    const icons = { 1: '📂', 2: '📝', 3: '🔀', 4: '🌿', 5: '🚀', 6: '📥', 7: '🌱', 8: '🔄', 9: '💬', 10: '⚔️' };
    const card = (lesson) => {
      const completed = lessons.isLessonCompleted(lesson.id);
      return `
        <a href="#lesson/${lesson.id}" class="lesson-card ${completed ? 'completed' : 'unlocked'}">
          <div class="lesson-card-number">${completed ? '✅' : '▸'} LESSON ${lesson.id}</div>
          <div class="lesson-card-icon" aria-hidden="true">${icons[lesson.id] || '▸'}</div>
          <div class="lesson-card-title">${fmt(lesson.title)}</div>
          <div class="lesson-card-subtitle">${fmt(lesson.subtitle)}</div>
          <div class="lesson-card-desc">${fmt(lesson.description)}</div>
          <div class="lesson-card-status">${completed ? '★ COMPLETED' : '▸ START'}</div>
        </a>`;
    };
    const cards = LESSON_GROUPS.map(g => `
      <h3 class="lessons-group-title">${g.title} <span>· lessons ${g.ids[0]}–${g.ids[g.ids.length - 1]}</span></h3>
      <div class="lessons-grid">${g.ids.map(id => card(lessons.getLesson(id))).join('')}</div>`).join('');

    pageContent.innerHTML = `
      <div class="lessons-hub">
        <div class="lessons-hub-header">
          <pre class="ascii-logo ascii-banner" aria-hidden="true">
╔══════════════════════════════════════╗
║  >_ LESSON SELECT                    ║
╚══════════════════════════════════════╝</pre>
          <h2 class="lessons-hub-title">Choose Your Lesson</h2>
          <p class="lessons-hub-desc">
            ${progress.completed === progress.total
              ? '🎉 All lessons completed! You can replay any lesson below.'
              : `Master the terminal one step at a time. Lessons build on each other, but every one is open: start wherever you like.`
            }
          </p>
          <div class="lessons-hub-progress">
            <div class="progress-bar">
              <div class="progress-fill" style="width: ${(progress.completed / progress.total) * 100}%"></div>
            </div>
            <span class="progress-text">${progress.completed}/${progress.total} completed</span>
          </div>
        </div>
        ${cards}
        <div class="lessons-hub-footer">
          <p>Or skip straight to <a href="#sandbox" class="inline-link">free play sandbox →</a></p>
        </div>
      </div>
    `;
  }

  // --- Lesson Page ---
  function renderLesson(lessonId, fresh = false) {
    currentPage = 'lesson';
    const lesson = lessons.startLesson(lessonId);
    if (!lesson) { navigate('#home'); return; }

    // Set up filesystem for this lesson
    fs = new FileSystem();
    fs.setupForLesson(lessonId);
    if (fresh) lessons.saveJournal(lessonId, []);
    const saved = lessons.loadJournal(lessonId);
    journal = [];

    const side = lesson.github ? 'gh' : lesson.files ? 'files' : null;
    pageContent.innerHTML = `
      <div class="lesson-page">
        <div class="lesson-header">
          <div class="lesson-number">LESSON ${lesson.id} OF ${LESSONS.length}</div>
          <h2 class="lesson-title">${esc(lesson.title)}</h2>
          <div class="lesson-desc">${fmt(lesson.description)}</div>
          ${lesson.words ? `
          <div class="glossary" aria-label="Words to know">
            <span class="glossary-label">Words:</span>
            ${lesson.words.map(w => `<button type="button" class="term-chip" aria-expanded="false" data-term="${esc(w)}">${esc(w)}</button>`).join('')}
            <div class="glossary-def" id="glossary-def" aria-live="polite"></div>
          </div>` : ''}
        </div>
        <details class="lesson-tasks" id="lesson-tasks" ${isPhone() ? '' : 'open'}>
          <summary><h3>TASKS <span id="task-count">0/${lesson.tasks.length} done</span></h3></summary>
          <ul class="task-list" id="task-list">
            ${lesson.tasks.map((t, i) => `
              <li class="task-item ${i === 0 ? 'current' : ''}" data-index="${i}"
                  ${i === 0 ? 'aria-current="step"' : ''}>
                ${i + 1}. ${fmt(t.instruction)}
              </li>
            `).join('')}
          </ul>
        </details>
        ${workspaceMarkup(`Terminal — Lesson ${lesson.id}: ${esc(lesson.title)}`, fs.getPathString(), side)}
        <div class="lesson-nav">
          <a href="#lessons" class="btn">← All Lessons</a>
          <button type="button" class="btn btn-secondary" id="start-over" title="Reset the files and start this lesson again">↺ Start over</button>
          ${lessonId < LESSONS.length ? `<a href="#lesson/${lessonId + 1}" class="btn btn-secondary">Next →</a>` : `<a href="#sandbox" class="btn btn-secondary">Sandbox →</a>`}
        </div>
      </div>
    `;

    initTerminal();
    bindGlossary();
    document.getElementById('start-over').addEventListener('click', () => renderLesson(lessonId, true));

    terminal.system(`── Lesson ${lesson.id}: ${lesson.title} ──`);
    terminal.info(lesson.description);
    terminal.writeLine('');

    // Coming back to a lesson you left half-way: do it all again, quietly
    if (saved.length) {
      replayJournal(saved);
      const done = lessons.currentTaskIndex;
      if (done > 0 && lessons.getCurrentTask()) {
        terminal.success(`Welcome back! Your files are as you left them: ${done} of ${lesson.tasks.length} tasks done.`);
        terminal.info('  (Press ↺ Start over below to begin again from scratch.)');
        terminal.writeLine('');
      }
      updateTaskList();
    }

    const task = lessons.getCurrentTask();
    if (task) {
      presentTask(task, lessons.currentTaskIndex + 1);
      if (lessons.currentTaskIndex === 0) terminal.info('  Stuck at any point? Type hint.');
      if (!saved.length || lessons.currentTaskIndex === 0) startTask(task);
    }
    terminal.writeLine('');
    terminal.updatePrompt(fs.getPathString(), fs.getGitState() ? fs.getGitState().branch : null);
    refreshPanel();
    terminal.focus();
  }

  // Show a task: the instruction, and a gentle nudge (the full answer waits for "hint")
  function presentTask(task, n) {
    misses = 0;
    hintShown = false;
    terminal.warning(`➤ Task ${n}: ${task.instruction.replace(/`/g, '')}`);
    const { nudge } = splitHint(task.hint);
    if (nudge) terminal.info(`  ${nudge}`);
  }

  function showHint() {
    const task = currentPage === 'lesson' && lessons.getCurrentTask();
    if (!task) {
      terminal.info(currentPage === 'lesson' ? 'This lesson is done! Pick another one, or play in the sandbox.' : 'Hints are for lessons. Here, type help to see every command.');
      return;
    }
    hintShown = true;
    terminal.system(`💡 Hint: ${task.hint}`);
  }

  // Two tries that didn't finish the task: offer the full hint once
  function noteMiss(cmd) {
    if (currentPage !== 'lesson' || replaying || !lessons.getCurrentTask()) return;
    if (/^\s*(hint|help|man|history|clear)\b/.test(cmd)) return;
    misses++;
    if (misses >= 2 && !hintShown) showHint();
  }

  // Remember what was done in a lesson, so a refresh can rebuild it
  function record(entry) {
    if (currentPage !== 'lesson' || replaying || !lessons.currentLesson) return;
    journal.push(entry);
    lessons.saveJournal(lessons.currentLesson.id, journal);
  }

  function replayJournal(entries) {
    replaying = true;
    const quiet = () => {};
    const sink = {
      writeLine: quiet, writeLines: quiet, writeHTML: quiet, writeAscii: quiet,
      system: quiet, success: quiet, warning: quiet, info: quiet, error: quiet,
      clear: quiet, updatePrompt: quiet, openEditor: quiet, focus: quiet,
    };
    commands.terminal = sink;
    commands.replaying = true;
    try {
      for (const en of entries) {
        if (typeof en.c === 'string') {
          terminal.history.push(en.c);
          if (commands.execute(en.c)) checkLessonProgress(en.c, sink);
        } else if (typeof en.s === 'string') {
          fs.writeFile(en.s, en.t || '');
          checkLessonProgress(`nano ${en.s}`, sink);
        } else if (typeof en.a === 'string') {
          applyPanelAction(en.a, en.v, sink);
          checkLessonProgress(`gh ${en.a}`, sink);
        }
        journal.push(en);
        if (!lessons.getCurrentTask()) break;
      }
    } catch (err) {
      // A saved lesson that can't be rebuilt: start it fresh instead
      console.warn('Could not restore the lesson', err);
    } finally {
      commands.terminal = terminal;
      commands.replaying = false;
      replaying = false;
      terminal.historyIndex = terminal.history.length;
    }
  }

  // --- Sandbox Page ---
  function renderSandbox() {
    currentPage = 'sandbox';
    fs = new FileSystem();

    pageContent.innerHTML = `
      <div class="sandbox-page">
        <div class="sandbox-header">
          <h2>▸ FREE PLAY SANDBOX</h2>
          <p>All commands unlocked. Experiment freely! Type 'help' for commands.</p>
        </div>
        ${workspaceMarkup('Terminal — Sandbox Mode', '~', true)}
      </div>
    `;

    initTerminal();
    if (isPhone()) {
      // The boxed banner is wider than a phone screen
      terminal.success('Welcome to Terminal for Dummies!');
      terminal.info('Type commands below and watch what happens.');
      terminal.info("Type 'help' for a list of commands.");
    } else {
      terminal.writeAscii(AsciiArt.welcome);
    }
    terminal.writeLine('');
    terminal.info('Tip: try git clone https://github.com/sam/portfolio.git and watch the GitHub panel.');
    terminal.writeLine('');
    refreshPanel();
    terminal.focus();
  }

  // --- Text helpers (lesson text is ours, but may contain < and >) ---
  function esc(text) {
    return String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // Escape, then show `code` as <code>
  function fmt(text) {
    return esc(text).replace(/`([^`]+)`/g, '<code>$1</code>');
  }

  // --- Terminal + optional side panel (GitHub or Files); on phones they become two tabs ---
  function workspaceMarkup(title, path, side) {
    if (side === true) side = 'gh';
    if (!side) return terminalMarkup(title, path);
    const label = side === 'gh' ? 'GitHub' : 'Files';
    return `
        <div class="workspace">
          <div class="ws-tabs" role="tablist" aria-label="View">
            <button type="button" role="tab" id="tab-term" aria-selected="true" aria-controls="terminal-container">Terminal</button>
            <button type="button" role="tab" id="tab-side" aria-selected="false" aria-controls="side-panel">${label} <span class="ws-dot" id="side-dot" hidden>●</span></button>
          </div>
          ${terminalMarkup(title, path)}
          <aside class="side-panel ${side === 'gh' ? 'gh-panel' : 'files-panel'}" id="side-panel" data-kind="${side}"
            aria-label="${side === 'gh' ? 'Pretend GitHub' : 'Your files'}" tabindex="-1"></aside>
        </div>`;
  }

  function bindWorkspaceTabs() {
    const ws = document.querySelector('.workspace');
    if (!ws) return;
    const show = (which) => {
      ws.dataset.view = which;
      document.getElementById('tab-term').setAttribute('aria-selected', String(which === 'term'));
      document.getElementById('tab-side').setAttribute('aria-selected', String(which === 'side'));
      if (which === 'side') document.getElementById('side-dot').hidden = true;
      if (which === 'term' && terminal) terminal.focus();
    };
    ws.dataset.view = 'term';
    document.getElementById('tab-term').addEventListener('click', () => show('term'));
    document.getElementById('tab-side').addEventListener('click', () => show('side'));
  }

  let panel = null;

  function refreshPanel() {
    if (panel && document.getElementById('side-panel')) panel.render();
  }

  // On phones the panel is a hidden tab: show a dot when something happens there
  function flagPanel() {
    const ws = document.querySelector('.workspace');
    const dot = document.getElementById('side-dot');
    if (ws && dot && ws.dataset.view !== 'gh') dot.hidden = false;
  }

  function handlePanelAction(act, value) {
    record({ a: act, v: value });
    applyPanelAction(act, value, terminal);
    refreshPanel();
    checkLessonProgress(`gh ${act}`);
  }

  function applyPanelAction(act, value, out) {
    const slug = fs.git.originSlug();
    if (!slug) return;
    let res;
    if (act === 'create-pr') {
      res = fs.git.createPull(slug, value);
      if (res.pull) out.success(`GitHub: opened pull request #${res.pull.id} "${res.pull.title}" (${value} → ${res.pull.to})`);
    } else if (act === 'merge-pr') {
      res = fs.git.mergePull(slug, Number(value));
      if (res.pull) {
        out.success(`GitHub: merged pull request #${res.pull.id} into ${res.pull.to}.`);
        out.info('  main on GitHub changed. Your computer will see it after git pull.');
      }
    } else if (act === 'delete-branch') {
      if (fs.git.deleteRemoteBranch(slug, value)) out.info(`GitHub: deleted branch ${value}. (Your own copy is untouched: git branch -d ${value} removes that.)`);
    }
    if (res && res.error) out.error(`GitHub: ${res.error}`);
  }

  function bindGlossary() {
    const box = document.querySelector('.glossary');
    if (!box) return;
    const def = document.getElementById('glossary-def');
    box.addEventListener('click', (e) => {
      const chip = e.target.closest('.term-chip');
      if (!chip) return;
      const open = chip.getAttribute('aria-expanded') === 'true';
      box.querySelectorAll('.term-chip').forEach(c => c.setAttribute('aria-expanded', 'false'));
      if (open) { def.textContent = ''; return; }
      chip.setAttribute('aria-expanded', 'true');
      def.innerHTML = `<b>${esc(chip.dataset.term)}</b>: ${esc(GLOSSARY[chip.dataset.term] || '')}`;
    });
  }

  // A task can make something happen when it starts (e.g. Sam pushes a commit)
  function startTask(task, out = terminal) {
    if (!task || !task.onStart) return;
    task.onStart({
      fs,
      notify: (text) => {
        out.writeLine('');
        out.system(`🔔 ${text}`);
        if (out === terminal) flagPanel();
      },
    });
    refreshPanel();
  }

  // --- Shared terminal markup ---
  function isPhone() {
    return window.matchMedia('(max-width: 600px)').matches;
  }

  function terminalMarkup(title, path) {
    return `
        <div class="terminal-container" id="terminal-container">
          <div class="terminal-title-bar">
            <span class="terminal-dot dot-red"></span>
            <span class="terminal-dot dot-yellow"></span>
            <span class="terminal-dot dot-green"></span>
            <span class="terminal-title-text">${title}</span>
          </div>
          <div class="terminal-output" id="terminal-output" role="log" aria-live="polite" aria-label="Terminal output"></div>
          <div class="terminal-input-line">
            <span class="prompt" id="terminal-prompt"><span class="path">${path}</span> $</span>
            <input type="text" id="terminal-input" autocomplete="off" autocapitalize="off" autocorrect="off"
              spellcheck="false" enterkeyhint="send"
              aria-label="Terminal command input. Press Tab to autocomplete."
              placeholder="Type a command here... (Tab to autocomplete)">
          </div>
          <div class="key-row" role="toolbar" aria-label="Terminal keys">
            <button type="button" class="key-btn" data-key="tab" aria-label="Tab: autocomplete">Tab</button>
            <button type="button" class="key-btn" data-key="up" aria-label="Previous command">↑</button>
            <button type="button" class="key-btn" data-key="down" aria-label="Next command">↓</button>
            <button type="button" class="key-btn" data-key="cancel" aria-label="Control C: cancel the line">Ctrl+C</button>
            <button type="button" class="key-btn" data-key="clear" aria-label="Clear the screen">clear</button>
            <button type="button" class="key-btn key-enter" data-key="enter" aria-label="Enter: run the command">⏎</button>
          </div>
        </div>`;
  }

  // On-screen keys for phones, which have no Tab, arrows or Ctrl.
  function bindKeyRow() {
    const row = document.querySelector('.key-row');
    if (!row) return;
    // pointerdown + preventDefault keeps focus (and the phone keyboard) in the input
    row.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.key-btn')) e.preventDefault();
    });
    row.addEventListener('click', (e) => {
      const btn = e.target.closest('.key-btn');
      if (!btn || !terminal) return;
      const actions = {
        tab: () => terminal.complete(),
        up: () => terminal.historyPrev(),
        down: () => terminal.historyNext(),
        cancel: () => terminal.cancelLine(),
        clear: () => terminal.clear(),
        enter: () => terminal.submit(),
      };
      (actions[btn.dataset.key] || (() => {}))();
      terminal.focus();
    });
  }

  // --- Terminal Init ---
  function initTerminal() {
    const container = document.getElementById('terminal-container');
    const input = document.getElementById('terminal-input');
    const prompt = document.getElementById('terminal-prompt');
    const output = document.getElementById('terminal-output');

    terminal = new Terminal(container, input, prompt, output);
    bindKeyRow();
    bindWorkspaceTabs();
    const panelEl = document.getElementById('side-panel');
    panel = !panelEl ? null : panelEl.dataset.kind === 'files'
      ? new FileTreePanel(panelEl, () => fs)
      : new GitHubPanel(panelEl, () => fs, handlePanelAction);
    terminal.updatePrompt(fs.getPathString(), fs.getGitState() ? fs.getGitState().branch : null);
    terminal.soundEnabled = soundEnabled;
    commands = new CommandHandler(fs, terminal);
    commands.onHint = showHint;

    // Tab completion: command names for the first word, paths after that
    terminal.completionProvider = (partial, isFirstToken) => {
      if (isFirstToken) {
        const names = commands.getCommandNames().filter(n => n.startsWith(partial));
        return {
          matches: names.map(n => ({ name: n, type: 'cmd' })),
          prefix: '',
          namePart: partial,
        };
      }
      const result = fs.completePath(partial);
      return {
        matches: result.matches,
        prefix: result.dirPart,
        namePart: result.namePart,
      };
    };

    terminal.onCommand = (cmd) => {
      record({ c: cmd });
      const executedCmd = commands.execute(cmd);

      // Update prompt
      const git = fs.getGitState();
      terminal.updatePrompt(fs.getPathString(), git ? git.branch : null);

      if (executedCmd) checkLessonProgress(cmd);
      else noteMiss(cmd);
      refreshPanel();
    };

    // Saving in nano can complete a task too (e.g. fixing a merge conflict)
    terminal.onEditorSave = (name) => {
      const saved = fs.readForEdit(name);
      record({ s: name, t: saved.content || '' });
      checkLessonProgress(`nano ${name}`);
      refreshPanel();
    };
  }

  // out is the terminal, or a silent stand-in while a saved lesson is rebuilt
  function checkLessonProgress(cmd, out = terminal) {
    if (currentPage !== 'lesson') return;
    const task = lessons.getCurrentTask();
    const result = lessons.checkCommand(cmd, fs);
    if (!result.completed) {
      if (out === terminal) noteMiss(cmd);
      return;
    }
    if (out !== terminal) {
      if (result.nextTask) startTask(result.nextTask, out);
      return;
    }
    updateTaskList();
    terminal.writeLine('');
    terminal.success('✓ Task complete!');
    if (task && task.why) terminal.info(`  ${task.why}`);

    if (result.allDone) {
      const lesson = lessons.getLesson(result.lessonId);
      lessons.saveJournal(result.lessonId, []);
      journal = [];
      terminal.writeLine('');
      terminal.writeAscii(AsciiArt.lessonComplete);
      terminal.success(`🎉 You completed Lesson ${result.lessonId}!`);
      if (lesson.recap) {
        terminal.writeLine('');
        terminal.warning('What you learned:');
        lesson.recap.forEach(([c, what]) => terminal.writeHTML(
          `<span class="help-row"><span class="help-cmd system">${esc(c)}</span><span class="help-desc">${esc(what)}</span></span>`));
      }
      updateProgress();
      showCelebration(result.lessonId);
    } else if (result.nextTask) {
      terminal.writeLine('');
      presentTask(result.nextTask, lessons.currentTaskIndex + 1);
      startTask(result.nextTask);
    }
  }

  // --- UI Helpers ---
  function updateTaskList() {
    const count = document.getElementById('task-count');
    if (count && lessons.currentLesson) {
      count.textContent = `${Math.min(lessons.currentTaskIndex, lessons.currentLesson.tasks.length)}/${lessons.currentLesson.tasks.length} done`;
    }
    const taskItems = document.querySelectorAll('.task-item');
    taskItems.forEach((item, i) => {
      item.classList.remove('current', 'completed');
      item.removeAttribute('aria-current');
      if (i < lessons.currentTaskIndex) {
        item.classList.add('completed');
      } else if (i === lessons.currentTaskIndex) {
        item.classList.add('current');
        item.setAttribute('aria-current', 'step');
        // Scroll only the task list (scrollIntoView would also move the page)
        const list = item.parentElement;
        list.scrollTop += item.getBoundingClientRect().top - list.getBoundingClientRect().top;
      }
    });
  }

  function updateProgress() {
    const progress = lessons.getProgress();
    progressIndicator.textContent = `${progress.completed}/${progress.total}`;
  }

  function showCelebration(lessonId) {
    const nextId = lessonId + 1;
    const hasNext = nextId <= LESSONS.length;
    const allDone = lessons.getProgress().completed === LESSONS.length;
    const lesson = lessons.getLesson(lessonId);
    const returnTo = document.activeElement;

    const overlay = document.createElement('div');
    overlay.className = 'celebration';
    overlay.innerHTML = `
      <div class="celebration-content" role="dialog" aria-modal="true" aria-labelledby="celebration-title" aria-describedby="celebration-text">
        ${allDone ? `<pre class="ascii-logo celebration-art" aria-hidden="true">${esc(AsciiArt.allDone)}</pre>` : ''}
        <h2 id="celebration-title">${allDone ? '🏆 ALL LESSONS COMPLETE!' : `★ LESSON ${lessonId} COMPLETE ★`}</h2>
        <p id="celebration-text">${allDone
          ? "You're officially a Terminal for Dummies graduate!"
          : `Great job! You finished “${esc(lesson.title)}”.`
        }</p>
        ${lesson.recap ? `
        <div class="recap">
          <h3>What you learned</h3>
          <ul>${lesson.recap.map(([c, what]) => `<li><code>${esc(c)}</code> <span>${esc(what)}</span></li>`).join('')}</ul>
          <a href="#guide/cheatsheet" class="inline-link" data-close>Printable cheat sheet →</a>
        </div>` : ''}
        <div class="home-buttons center">
          ${hasNext && !allDone ? `<a href="#lesson/${nextId}" class="btn" data-close>Next Lesson →</a>` : ''}
          <a href="#sandbox" class="btn btn-secondary" data-close>Sandbox</a>
          <button type="button" class="btn btn-secondary" data-close>Close</button>
        </div>
      </div>
    `;

    const close = () => {
      overlay.remove();
      document.removeEventListener('keydown', onKey, true);
      if (returnTo && document.contains(returnTo)) returnTo.focus();
      else if (terminal && document.contains(terminal.inputEl)) terminal.focus();
    };
    // Esc closes; Tab stays inside the dialog
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.key !== 'Tab') return;
      const items = [...overlay.querySelectorAll('a[href], button')];
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      else if (!overlay.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    };
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay || e.target.closest('[data-close]')) close();
    });
    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(overlay);
    (overlay.querySelector('.home-buttons .btn') || overlay.querySelector('button')).focus();
  }

  // --- Guide Page ---
  function renderGuide(section) {
    if (currentPage !== 'guide' || !document.getElementById('guide-page')) {
      currentPage = 'guide';
      terminal = null;
      pageContent.innerHTML = guideHTML();
      document.getElementById('print-cheat').addEventListener('click', () => {
        document.body.classList.add('print-cheat');
        window.print();
      });
    }
    const target = section && document.getElementById(`guide-${section}`);
    const page = document.getElementById('guide-page');
    if (target) {
      target.scrollIntoView({ block: 'start' });
      target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    } else {
      page.scrollTop = 0;
    }
  }
  window.addEventListener('afterprint', () => document.body.classList.remove('print-cheat'));

  // --- Text Size Controls ---
  const TEXT_SIZES = [70, 80, 90, 100, 110, 120, 130, 140];
  let textSizeIndex = TEXT_SIZES.indexOf(100);

  // Restore saved preference
  try {
    const saved = localStorage.getItem('tl_textSize');
    if (saved) {
      const idx = TEXT_SIZES.indexOf(parseInt(saved));
      if (idx !== -1) textSizeIndex = idx;
    }
  } catch {}

  function applyTextSize() {
    const size = TEXT_SIZES[textSizeIndex];
    document.documentElement.style.fontSize = size + '%';
    document.getElementById('text-size-label').textContent = size + '%';
    try { localStorage.setItem('tl_textSize', size); } catch {}
  }

  document.getElementById('text-decrease').addEventListener('click', () => {
    if (textSizeIndex > 0) { textSizeIndex--; applyTextSize(); }
  });

  document.getElementById('text-increase').addEventListener('click', () => {
    if (textSizeIndex < TEXT_SIZES.length - 1) { textSizeIndex++; applyTextSize(); }
  });

  applyTextSize();

  // --- Sound Toggle ---
  // One fixed label; aria-pressed says whether the sounds are on
  function applySound() {
    soundToggle.textContent = soundEnabled ? '🔊' : '🔇';
    soundToggle.classList.toggle('muted', !soundEnabled);
    soundToggle.setAttribute('aria-pressed', String(soundEnabled));
    soundToggle.title = soundEnabled ? 'Keyboard sounds: on' : 'Keyboard sounds: off';
    if (terminal) terminal.soundEnabled = soundEnabled;
  }
  soundToggle.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    try { localStorage.setItem('tl_sound', soundEnabled ? 'on' : 'off'); } catch { /* ignore */ }
    applySound();
  });
  applySound();

  // --- Phone keyboard ---
  // When the on-screen keyboard opens, shrink the app to the visible area so
  // the input line and the latest output stay in view.
  function fitToViewport() {
    const vv = window.visualViewport;
    if (!vv) return;
    document.documentElement.style.setProperty('--app-h', `${vv.height}px`);
    window.scrollTo(0, 0);
    const out = document.getElementById('terminal-output');
    if (out) out.scrollTop = out.scrollHeight;
  }
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', fitToViewport);
    fitToViewport();
  }

  // Read-only handle for automated tests and debugging in the console
  window.TerminalApp = { get fs() { return fs; }, get lessons() { return lessons; } };

  // --- Init ---
  window.addEventListener('hashchange', handleRoute);
  handleRoute();

})();
