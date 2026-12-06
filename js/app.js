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
        <pre class="ascii-logo">${AsciiArt.logoSmall}</pre>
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
          <pre class="ascii-logo" style="font-size: 0.6rem; line-height:1.2;">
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
  function renderLesson(lessonId) {
    currentPage = 'lesson';
    const lesson = lessons.startLesson(lessonId);
    if (!lesson) { navigate('#home'); return; }

    // Set up filesystem for this lesson
    fs = new FileSystem();
    fs.setupForLesson(lessonId);

    pageContent.innerHTML = `
      <div class="lesson-page">
        <div class="lesson-header">
          <div class="lesson-number">LESSON ${lesson.id} OF ${LESSONS.length}</div>
          <div class="lesson-title">${lesson.title}</div>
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
        ${workspaceMarkup(`Terminal — Lesson ${lesson.id}: ${lesson.title}`, fs.getPathString(), lesson.github)}
        <div class="lesson-nav">
          <a href="#lessons" class="btn" style="font-size:0.875rem; padding:4px 16px;">← All Lessons</a>
          ${lessonId < LESSONS.length ? `<a href="#lesson/${lessonId + 1}" class="btn btn-secondary" style="font-size:0.875rem; padding:4px 16px;">Next →</a>` : `<a href="#sandbox" class="btn btn-secondary" style="font-size:0.875rem; padding:4px 16px;">Sandbox →</a>`}
        </div>
      </div>
    `;

    initTerminal();
    bindGlossary();

    // Welcome message
    const task = lessons.getCurrentTask();
    terminal.system(`── Lesson ${lesson.id}: ${lesson.title} ──`);
    terminal.info(lesson.description);
    terminal.writeLine('');
    if (task) {
      terminal.warning(`➤ Task 1: ${task.instruction}`);
      terminal.info(`  Hint: ${task.hint}`);
      startTask(task);
    }
    terminal.writeLine('');
    refreshPanel();
    terminal.focus();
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
      terminal.success('Welcome to Terminal Luminelt!');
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

  // --- Terminal + optional GitHub panel; on phones they become two tabs ---
  function workspaceMarkup(title, path, withPanel) {
    if (!withPanel) return terminalMarkup(title, path);
    return `
        <div class="workspace">
          <div class="ws-tabs" role="tablist" aria-label="View">
            <button type="button" role="tab" id="tab-term" aria-selected="true" aria-controls="terminal-container">Terminal</button>
            <button type="button" role="tab" id="tab-gh" aria-selected="false" aria-controls="gh-panel">GitHub <span class="ws-dot" id="gh-dot" hidden>●</span></button>
          </div>
          ${terminalMarkup(title, path)}
          <aside class="gh-panel" id="gh-panel" aria-label="Pretend GitHub" tabindex="-1"></aside>
        </div>`;
  }

  function bindWorkspaceTabs() {
    const ws = document.querySelector('.workspace');
    if (!ws) return;
    const show = (which) => {
      ws.dataset.view = which;
      document.getElementById('tab-term').setAttribute('aria-selected', String(which === 'term'));
      document.getElementById('tab-gh').setAttribute('aria-selected', String(which === 'gh'));
      if (which === 'gh') document.getElementById('gh-dot').hidden = true;
      if (which === 'term' && terminal) terminal.focus();
    };
    ws.dataset.view = 'term';
    document.getElementById('tab-term').addEventListener('click', () => show('term'));
    document.getElementById('tab-gh').addEventListener('click', () => show('gh'));
  }

  let panel = null;

  function refreshPanel() {
    if (panel && document.getElementById('gh-panel')) panel.render();
  }

  // On phones the panel is a hidden tab: show a dot when something happens there
  function flagPanel() {
    const ws = document.querySelector('.workspace');
    const dot = document.getElementById('gh-dot');
    if (ws && dot && ws.dataset.view !== 'gh') dot.hidden = false;
  }

  function handlePanelAction(act, value) {
    const slug = fs.git.originSlug();
    if (!slug) return;
    let res;
    if (act === 'create-pr') {
      res = fs.git.createPull(slug, value);
      if (res.pull) terminal.success(`GitHub: opened pull request #${res.pull.id} "${res.pull.title}" (${value} → ${res.pull.to})`);
    } else if (act === 'merge-pr') {
      res = fs.git.mergePull(slug, Number(value));
      if (res.pull) {
        terminal.success(`GitHub: merged pull request #${res.pull.id} into ${res.pull.to}.`);
        terminal.info('  main on GitHub changed. Your computer will see it after git pull.');
      }
    } else if (act === 'delete-branch') {
      if (fs.git.deleteRemoteBranch(slug, value)) terminal.info(`GitHub: deleted branch ${value}. (Your own copy is untouched: git branch -d ${value} removes that.)`);
    }
    if (res && res.error) terminal.error(`GitHub: ${res.error}`);
    refreshPanel();
    checkLessonProgress(`gh ${act}`);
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
  function startTask(task) {
    if (!task || !task.onStart) return;
    task.onStart({
      fs,
      notify: (text) => {
        terminal.writeLine('');
        terminal.system(`🔔 ${text}`);
        flagPanel();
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
    const panelEl = document.getElementById('gh-panel');
    panel = panelEl ? new GitHubPanel(panelEl, () => fs, handlePanelAction) : null;
    terminal.updatePrompt(fs.getPathString(), fs.getGitState() ? fs.getGitState().branch : null);
    terminal.soundEnabled = soundEnabled;
    commands = new CommandHandler(fs, terminal);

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
      // Execute the command
      const executedCmd = commands.execute(cmd);

      // Update prompt
      const git = fs.getGitState();
      terminal.updatePrompt(fs.getPathString(), git ? git.branch : null);

      if (executedCmd) checkLessonProgress(cmd);
      refreshPanel();
    };

    // Saving in nano can complete a task too (e.g. fixing a merge conflict)
    terminal.onEditorSave = (name) => { checkLessonProgress(`nano ${name}`); refreshPanel(); };
  }

  function checkLessonProgress(cmd) {
      if (currentPage === 'lesson') {
        const result = lessons.checkCommand(cmd, fs);
        if (result.completed) {
          updateTaskList();

          if (result.allDone) {
            // Lesson complete!
            terminal.writeLine('');
            terminal.writeAscii(AsciiArt.lessonComplete);
            terminal.success(`🎉 You completed Lesson ${result.lessonId}!`);
            updateProgress();
            showCelebration(result.lessonId);
          } else if (result.nextTask) {
            terminal.writeLine('');
            terminal.success('✓ Task complete!');
            terminal.warning(`➤ Task ${lessons.currentTaskIndex + 1}: ${result.nextTask.instruction}`);
            terminal.info(`  Hint: ${result.nextTask.hint}`);
            startTask(result.nextTask);
          }
        }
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

    const overlay = document.createElement('div');
    overlay.className = 'celebration';
    overlay.innerHTML = `
      <div class="celebration-content">
        ${allDone ? `<pre class="ascii-logo" style="font-size:12px; margin-bottom:10px;">${AsciiArt.allDone}</pre>` : ''}
        <h2>${allDone ? '🏆 ALL LESSONS COMPLETE!' : `★ LESSON ${lessonId} COMPLETE ★`}</h2>
        <p>${allDone
          ? "You're officially a Terminal Luminelt graduate!"
          : `Great job! You finished “${lessons.getLesson(lessonId).title}”.`
        }</p>
        <div class="home-buttons" style="justify-content: center;">
          ${hasNext && !allDone
            ? `<a href="#lesson/${nextId}" class="btn" onclick="this.closest('.celebration').remove()">Next Lesson →</a>`
            : ''
          }
          <a href="#sandbox" class="btn btn-secondary" onclick="this.closest('.celebration').remove()">Sandbox</a>
          <button class="btn btn-secondary" onclick="this.closest('.celebration').remove()">Close</button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    // Click outside to dismiss
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) overlay.remove();
    });
  }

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
  soundToggle.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    soundToggle.textContent = soundEnabled ? '🔊' : '🔇';
    soundToggle.classList.toggle('muted', !soundEnabled);
    soundToggle.setAttribute('aria-pressed', String(soundEnabled));
    soundToggle.setAttribute('aria-label', soundEnabled ? 'Mute keyboard sounds' : 'Unmute keyboard sounds');
    if (terminal) terminal.soundEnabled = soundEnabled;
  });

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
