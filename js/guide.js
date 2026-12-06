// ============================================
// Guide: a page to read, and a cheat sheet to print
// ============================================
//
// All text here is ours (no user input), so it is written as HTML.

const CHEAT_SHEET = [
  ['Where am I?', [
    ['pwd', 'where am I?'],
    ['ls', 'list files here'],
    ['ls -la', 'list with details and hidden files'],
    ['cd folder', 'go into a folder'],
    ['cd ..', 'go up one level'],
    ['cd ~', 'go home'],
  ]],
  ['Files', [
    ['touch f.txt', 'make an empty file'],
    ['mkdir name', 'make a folder'],
    ['cp a b', 'copy a to b'],
    ['mv a b', 'move or rename'],
    ['rm f.txt', 'delete a file ⚠'],
    ['rm -r folder', 'delete a folder ⚠'],
  ]],
  ['Read & search', [
    ['cat file', 'print a file'],
    ['nano file', 'edit a file'],
    ['head / tail file', 'first / last 10 lines'],
    ['grep "x" file', 'lines containing x'],
    ['wc -l file', 'count lines'],
    ['a | b', 'send a\'s output into b'],
  ]],
  ['Keys', [
    ['Tab', 'finish a name for you'],
    ['↑ / ↓', 'earlier commands'],
    ['Ctrl+C', 'cancel'],
    ['Ctrl+L', 'clear the screen'],
    ['man cmd', 'read the manual'],
    ['q', 'leave a long page'],
  ]],
  ['Git: saving', [
    ['git init', 'start tracking a folder'],
    ['git status', 'what changed?'],
    ['git add .', 'stage every change'],
    ['git commit -m "…"', 'save a snapshot'],
    ['git log --oneline', 'history'],
    ['git diff', 'exactly what changed'],
  ]],
  ['Git: teamwork', [
    ['git clone URL', 'download a project'],
    ['git switch -c name', 'new branch'],
    ['git pull', 'get teammates\' work'],
    ['git push', 'share your commits'],
    ['git merge name', 'combine branches'],
    ['<<< === >>>', 'conflict: pick, add, commit'],
  ]],
];

function cheatSheetHTML() {
  const e = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  return `<div class="cheat-grid">${CHEAT_SHEET.map(([title, rows]) => `
    <div class="cheat-card">
      <h3>${e(title)}</h3>
      ${rows.map(([k, v]) => `<div class="cheat-row"><code class="cheat-key">${e(k)}</code><span class="cheat-desc">${e(v)}</span></div>`).join('')}
    </div>`).join('')}</div>`;
}

function guideHTML() {
  const sections = [
    ['what-is', 'What is the terminal?', `
      <p>The <strong>terminal</strong> (also called the command line or shell) is a way to talk to your computer by typing instead of clicking. You type a <strong>command</strong>, press Enter, and the computer answers with text.</p>
      <p>Everything you do in Finder (open a folder, make a file, rename, delete) has a command. Developer tools like git only have commands, which is why designers end up here.</p>
      <div class="guide-tip">💡 <strong>Where to find it:</strong> on a Mac, press Cmd+Space and type <code>Terminal</code>. On Windows, open <code>Windows Terminal</code> or <code>PowerShell</code>: most commands here work there too.</div>
      <pre class="guide-demo"><span class="g-prompt">~ $</span> echo "Hello, World!"
Hello, World!</pre>`],
    ['anatomy', 'Anatomy of a command', `
      <p>Every command has the same shape: <strong>what to do</strong>, then <strong>options</strong>, then <strong>what to do it to</strong>.</p>
      <div class="guide-anatomy">
        <div><code class="a-cmd">ls</code><span>the command</span></div>
        <div><code class="a-flag">-la</code><span>options (flags)</span></div>
        <div><code class="a-arg">Documents</code><span>what to act on</span></div>
      </div>
      <p><strong>Flags</strong> start with a dash and change how a command behaves: <code>-l</code> means "long list", <code>-a</code> means "show hidden files", and <code>-la</code> is both.</p>
      <div class="guide-tip warn">⚠ Commands and names are <strong>case-sensitive</strong>: <code>ls</code> works, <code>LS</code> doesn't, and <code>documents</code> is not <code>Documents</code>.</div>`],
    ['navigate', 'Finding your way around', `
      <p>The terminal is always "standing" in one folder. The prompt shows which one: <code>~/projects $</code> means you are in the projects folder inside your home folder (<code>~</code>).</p>
      <table class="guide-table"><thead><tr><th>Command</th><th>What it does</th><th>Like in Finder</th></tr></thead><tbody>
        <tr><td><code>pwd</code></td><td>Shows the folder you are in</td><td>The window title</td></tr>
        <tr><td><code>ls</code></td><td>Lists what is in the folder</td><td>Looking at the window</td></tr>
        <tr><td><code>cd name</code></td><td>Goes into a folder</td><td>Double-clicking it</td></tr>
        <tr><td><code>cd ..</code></td><td>Goes up one level</td><td>The Back arrow</td></tr>
        <tr><td><code>cd ~</code></td><td>Goes home, from anywhere</td><td>Clicking your name in the sidebar</td></tr>
      </tbody></table>
      <div class="guide-tip">💡 Type the first letters of a name and press <kbd>Tab</kbd>. The terminal finishes it, and you can't make a typo.</div>`],
    ['files', 'Working with files', `
      <table class="guide-table"><thead><tr><th>Command</th><th>What it does</th><th>Example</th></tr></thead><tbody>
        <tr><td><code>touch</code></td><td>Make an empty file</td><td><code>touch notes.txt</code></td></tr>
        <tr><td><code>mkdir</code></td><td>Make a folder</td><td><code>mkdir projects</code></td></tr>
        <tr><td><code>cp</code></td><td>Copy</td><td><code>cp notes.txt backup.txt</code></td></tr>
        <tr><td><code>mv</code></td><td>Move or rename</td><td><code>mv notes.txt journal.txt</code></td></tr>
        <tr><td><code>rm</code></td><td>Delete a file, <strong>for good</strong></td><td><code>rm old.txt</code></td></tr>
        <tr><td><code>rm -r</code></td><td>Delete a folder and everything in it</td><td><code>rm -r old-folder</code></td></tr>
      </tbody></table>
      <div class="guide-tip danger">🚨 <strong>There is no Trash in the terminal.</strong> What <code>rm</code> deletes is gone. Run <code>ls</code> first and read the name twice.</div>`],
    ['viewing', 'Reading and searching files', `
      <table class="guide-table"><thead><tr><th>Command</th><th>What it does</th></tr></thead><tbody>
        <tr><td><code>cat file</code></td><td>Prints the whole file. Good for short files.</td></tr>
        <tr><td><code>nano file</code></td><td>Opens a simple editor. <kbd>Ctrl</kbd>+<kbd>O</kbd> saves, <kbd>Ctrl</kbd>+<kbd>X</kbd> exits.</td></tr>
        <tr><td><code>head file</code> / <code>tail file</code></td><td>The first / last 10 lines. <code>-n 3</code> for three.</td></tr>
        <tr><td><code>grep "word" file</code></td><td>Only the lines that contain the word. <code>-i</code> ignores capitals.</td></tr>
        <tr><td><code>wc -l file</code></td><td>Counts the lines.</td></tr>
      </tbody></table>
      <pre class="guide-demo"><span class="g-prompt">~/Documents $</span> grep "Learn" todo.md
- [ ] Learn terminal basics
- [ ] Learn git</pre>`],
    ['pipes', 'Pipes and redirection', `
      <p>The <strong>pipe</strong> <code>|</code> sends one command's output into the next one: "take what's on the left, and give it to the right".</p>
      <pre class="guide-demo"><span class="g-prompt">~ $</span> ls Documents | grep txt      <span class="g-comment"># only the .txt files</span>
notes.txt
<span class="g-prompt">~ $</span> cat todo.md | grep Learn | wc -l   <span class="g-comment"># how many?</span>
       2</pre>
      <p><code>&gt;</code> saves output to a file instead of showing it, and <code>&gt;&gt;</code> adds to the end of the file.</p>
      <pre class="guide-demo"><span class="g-prompt">~ $</span> echo "hello" &gt; greeting.txt    <span class="g-comment"># replace the file</span>
<span class="g-prompt">~ $</span> echo "world" &gt;&gt; greeting.txt   <span class="g-comment"># add a line</span></pre>
      <div class="guide-tip warn">⚠ <code>&gt;</code> replaces the whole file without asking. Use <code>&gt;&gt;</code> when you want to keep what is there.</div>`],
    ['git', 'Git in plain words', `
      <p><strong>Git</strong> remembers every version of a project. <strong>GitHub</strong> is a website that keeps a shared copy, so a team can work on the same files.</p>
      <dl class="guide-words">${Object.entries(typeof GLOSSARY === 'object' ? GLOSSARY : {}).map(([w, d]) =>
        `<div><dt>${w.replace(/</g, '&lt;')}</dt><dd>${d.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</dd></div>`).join('')}</dl>
      <p>The usual day: <code>git pull</code> → edit → <code>git add .</code> → <code>git commit -m "…"</code> → <code>git push</code>. Lessons 4–10 walk you through it.</p>`],
    ['danger', 'Commands to be careful with', `
      <div class="guide-tip danger">💀 <strong>rm -rf /</strong> or <strong>rm -rf ~</strong> deletes everything. Never run it, even as a joke.</div>
      <div class="guide-tip danger">🔥 <strong>rm -rf *</strong> deletes everything in the folder you are in. Harmless in the right folder, terrible in the wrong one. Run <code>pwd</code> first.</div>
      <div class="guide-tip warn">⚠ <strong>sudo</strong> runs a command with full power over the computer. Never use it with a command you don't understand.</div>
      <div class="guide-tip warn">⚠ <strong>git push --force</strong> can overwrite teammates' work on GitHub. Ask before you use it.</div>
      <div class="guide-tip">🛡 <strong>Rule of thumb:</strong> if you copied a command from the internet and don't know what part of it does, look it up first (<code>man</code> helps).</div>`],
    ['tips', 'Tips for beginners', `
      <ul class="guide-list">
        <li><strong>Lost?</strong> Run <code>pwd</code>. You're probably not where you think you are.</li>
        <li><strong>Stuck?</strong> Press <kbd>Ctrl</kbd>+<kbd>C</kbd>. It cancels almost anything.</li>
        <li><strong>Again?</strong> Press <kbd>↑</kbd> to bring back the last command, or type <code>history</code>.</li>
        <li><strong>Spaces in names</strong> need quotes: <code>cd "My Designs"</code>. Easier: use names like <code>my-designs</code>.</li>
        <li><strong>No news is good news.</strong> Most commands print nothing when they work.</li>
        <li><strong>Practise somewhere safe,</strong> like this site's sandbox, before you try it on real files.</li>
      </ul>`],
  ];

  const toc = sections.map(([id, title]) => `<li><a href="#guide/${id}">${title}</a></li>`).join('');
  const body = sections.map(([id, title, html], i) => `
    <section class="guide-section" id="guide-${id}" aria-labelledby="guide-${id}-h">
      <h2 id="guide-${id}-h"><span class="guide-num">${String(i + 1).padStart(2, '0')}</span> ${title}</h2>
      ${html}
    </section>`).join('');

  return `
    <div class="guide-page" id="guide-page" tabindex="-1">
      <header class="guide-hero">
        <div class="lesson-number">THE GUIDE</div>
        <h1>Terminal for Dummies</h1>
        <p>Everything from the lessons on one page, to read at your own pace. No experience needed.</p>
        <div class="home-buttons">
          <a href="#lessons" class="btn">▸ Practise in the lessons</a>
          <a href="#guide/cheatsheet" class="btn btn-secondary">▸ Cheat sheet</a>
        </div>
      </header>
      <nav class="guide-toc" aria-label="Guide contents"><ol>${toc}<li><a href="#guide/cheatsheet">Cheat sheet</a></li></ol></nav>
      ${body}
      <section class="guide-section cheat-sheet" id="guide-cheatsheet" aria-labelledby="guide-cheatsheet-h">
        <h2 id="guide-cheatsheet-h"><span class="guide-num">${String(sections.length + 1).padStart(2, '0')}</span> Cheat sheet</h2>
        <p class="no-print">Print it and keep it next to your keyboard. Everyone does at first.</p>
        <button type="button" class="btn no-print" id="print-cheat">🖨 Print cheat sheet</button>
        <div class="print-only print-title">Terminal for Dummies · cheat sheet</div>
        ${cheatSheetHTML()}
      </section>
      <footer class="guide-footer">You've got this. <a href="#sandbox" class="inline-link">Try anything in the sandbox →</a></footer>
    </div>`;
}
