// Loads the app's plain browser scripts into a Node sandbox, so tests can use
// FileSystem, GitEngine, CommandHandler and the lessons without a browser.
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

const FILES = ['suggest', 'ascii-art', 'git', 'filesystem', 'commands', 'lessons'];

function load() {
  const store = {};
  const context = vm.createContext({
    console,
    localStorage: {
      getItem: k => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: k => { delete store[k]; },
    },
    window: { matchMedia: () => ({ matches: false }) },
    document: {
      createElement: () => ({
        set innerHTML(html) { this.text = html.replace(/<[^>]+>/g, ''); },
        get textContent() { return this.text; },
      }),
    },
  });
  for (const f of FILES) {
    const file = path.join(__dirname, '..', 'js', `${f}.js`);
    vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: file });
  }
  return vm.runInContext(
    '({ FileSystem, GitEngine, CommandHandler, LessonManager, LESSONS, AsciiArt, closestWord, splitHint, normalizeCommand })',
    context);
}

// A terminal that keeps what it is told, for checking output
function fakeTerminal() {
  const lines = [];
  const t = { lines, history: [] };
  for (const k of ['writeLine', 'system', 'success', 'warning', 'info', 'error', 'writeHTML']) {
    t[k] = text => lines.push({ kind: k, text: String(text).replace(/<[^>]+>/g, '') });
  }
  t.writeAscii = text => lines.push({ kind: 'ascii', text });
  t.writeLines = ls => ls.forEach(l => t.writeLine(l));
  t.updatePrompt = () => {};
  t.clear = () => { lines.length = 0; };
  t.openEditor = () => {};
  t.text = () => lines.map(l => l.text).join('\n');
  return t;
}

module.exports = { load, fakeTerminal };
