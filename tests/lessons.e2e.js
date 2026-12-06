// Plays every lesson from start to finish in a real browser (Playwright),
// on a desktop and a phone screen, and checks a refresh mid-lesson keeps your place.
//
//   npm run test:e2e
//
// Needs Playwright with Chromium: npm install, then npx playwright install chromium.
const path = require('node:path');
const { chromium, devices } = require('playwright');

const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');

// Each lesson's answers. "@nano:file:s/old/new/" edits a file in nano,
// "@click:action" presses a button in the GitHub panel.
const STEPS = {1:['pwd','ls','cd projects','ls','cd website','cd ..'],2:['cd projects','mkdir my-app','cd my-app','touch readme.md','touch index.html','ls'],3:['cd Documents','ls','cp notes.txt notes-backup.txt','mv old-notes.txt archive.txt','rm archive.txt','ls'],4:['git init','git status','git add index.html','git add style.css','git status'],5:['git init','git add .','git commit -m "Initial commit"','git log','git remote add origin https://github.com/designer/my-site.git','git push -u origin main'],
6:['git clone https://github.com/sam/portfolio.git','cd portfolio','git remote -v','git log --oneline','git branch -a','cd ..','git clone https://github.com/sam/old-blog.git','cd old-blog','git branch'],
7:['git switch -c header-redesign','@nano:index.html:s/Hi, I am Sam/Hello there/','git commit -am "New heading"','git switch main','cat index.html','git log --oneline --all','git switch header-redesign'],
8:['echo "Contact: sam@example.com" >> README.md','git commit -am "Add contact line"','git push','git fetch','git status','git pull','git push'],
9:['git switch -c hire-me','@nano:index.html:s#</p>#</p>\n  <a href="about.html">Hire me</a>#','git commit -am "Add hire me link"','git push -u origin hire-me','@click:create-pr','@nano:index.html:s/Hire me/Let\'s talk/','git commit -am "Rename link"','git push','@click:merge-pr','git switch main','git pull','git branch -d hire-me'],
10:['git switch -c new-tagline','@nano:index.html:s#<p>.*</p>#<p>I make the web calmer.</p>#','git commit -am "New tagline"','git switch main','git pull','git merge new-tagline','@nano:index.html:fixconflict','git add index.html','git commit -m "Merge new tagline"','git push']};

async function play(page, id, steps, phone) {
  const run = async (line) => {
    await page.fill('#terminal-input', line);
    await page.press('#terminal-input', 'Enter');
  };
  for (const x of steps) {
    if (x.startsWith('@nano:')) {
      const [, file, rule] = x.match(/^@nano:([^:]+):(.*)$/s);
      await run('nano ' + file);
      let text = await page.inputValue('.nano-text');
      if (rule === 'fixconflict') {
        text = text.replace(/<<<<<<< HEAD\n(.*)\n=======\n(.*)\n>>>>>>> .*\n?/, '$2\n');
      } else {
        const sep = rule[1];
        const [, a, b] = rule.split(sep);
        text = text.replace(new RegExp(a), b.replace(/\\n/g, '\n'));
      }
      await page.fill('.nano-text', text);
      await page.press('.nano-text', 'Control+o');
      await page.press('.nano-text', 'Control+x');
    } else if (x.startsWith('@click:')) {
      if (phone) await page.click('#tab-side');
      await page.click(`button[data-act="${x.slice(7)}"]`);
      if (phone) await page.click('#tab-term');
    } else {
      await run(x);
    }
  }
}

(async () => {
  const browser = await chromium.launch();
  let failed = 0;
  const check = (ok, what) => {
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
    if (!ok) failed++;
  };

  for (const mode of ['desktop', 'phone']) {
    const phone = mode === 'phone';
    const context = await browser.newContext(phone ? devices['iPhone 13'] : { viewport: { width: 1280, height: 820 } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(URL);
    await page.evaluate(() => localStorage.clear());

    for (const id of Object.keys(STEPS).map(Number)) {
      await page.goto(`${URL}#lesson/${id}`);
      await page.reload();
      const steps = STEPS[id];
      if (phone) {
        await play(page, id, steps, phone);
      } else {
        // Desktop: refresh half-way through, and expect to carry on where we were
        const half = Math.ceil(steps.length / 2);
        await play(page, id, steps.slice(0, half), phone);
        const before = await page.evaluate(() => TerminalApp.lessons.currentTaskIndex);
        await page.reload();
        const after = await page.evaluate(() => TerminalApp.lessons.currentTaskIndex);
        check(before === after, `${mode}: lesson ${id} keeps its place after a refresh (task ${before + 1})`);
        await play(page, id, steps.slice(half), phone);
      }
      const done = !!(await page.$('.celebration'));
      check(done, `${mode}: lesson ${id} can be finished`);
      if (done) await page.keyboard.press('Escape');
    }
    check(errors.length === 0, `${mode}: no page errors ${errors.join('; ')}`);
    await context.close();
  }
  await browser.close();
  if (failed) {
    console.log(`\n${failed} check(s) failed`);
    process.exit(1);
  }
  console.log('\nAll lessons pass.');
})();
