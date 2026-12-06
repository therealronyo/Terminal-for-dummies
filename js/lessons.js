// ============================================
// Lesson Definitions & Progression
// ============================================

// Beginners type things like "cd  projects/" or "./notes.txt".
// Normalize so a correct-but-untidy command still counts.
function normalizeCommand(cmd) {
  return String(cmd)
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((token, i) => {
      if (i === 0) return token;
      let t = token.replace(/^\.\//, '');
      if (t.length > 1 && t.endsWith('/')) t = t.replace(/\/+$/, '');
      return t;
    })
    .join(' ');
}

// True when the command starts with the given token sequence.
// matches(cmd, 'ls') accepts "ls -la"; matches(cmd, 'cd', 'projects') accepts "cd projects/".
function matches(cmd, ...expected) {
  const tokens = normalizeCommand(cmd).split(' ');
  return expected.every((token, i) => tokens[i] === token);
}

// The folder a command is about: "ls projects" -> ~/projects, plain "ls" -> where you are
function listed(cmd, fs, expected) {
  const tokens = normalizeCommand(cmd).split(' ');
  if (tokens[0] !== 'ls') return false;
  const target = tokens.slice(1).find(t => !t.startsWith('-'));
  const path = fs._resolve(target);
  return !!path && path.join('/') === expected;
}

function isFile(fs, path) {
  const node = fs._lookup(path).node;
  return !!node && node.type === 'file';
}

// "Short nudge. Type: the answer" -> { nudge, full }
function splitHint(hint) {
  const m = String(hint).match(/^(.*?)\s*(?:\bJust type|\bor type|\bType)\s*:?\s/is);
  const nudge = m ? m[1].trim().replace(/[,;:]$/, '') : '';
  return { nudge: nudge === hint ? '' : nudge, full: hint };
}

function gitStateOf(fs) {
  return fs && typeof fs.getGitState === 'function' ? fs.getGitState() : null;
}

function openPull(fs, branch) {
  const remote = fs.git.remotes['sam/portfolio'];
  return (remote && remote.pulls || []).find(p => p.from === branch && p.state === 'open') || null;
}

// Short definitions shown as chips on the git lessons
const GLOSSARY = {
  'commit': 'A saved snapshot of every file in the project, with a message saying what changed.',
  'remote': 'Another copy of the project that yours is connected to, usually on GitHub.',
  'origin': 'The usual nickname for the GitHub copy your project came from or was connected to.',
  'push': 'Upload your new commits to GitHub so others can get them.',
  'clone': 'Download a whole project from GitHub, history and all, into a new folder.',
  'main / master': 'The name of the main branch. New GitHub projects use "main"; older ones use "master". Same thing.',
  'branch': 'A parallel version of the project. Changes on one branch don\'t affect the others until you merge.',
  'HEAD': 'Git\'s word for "where you are now": the branch (and commit) you have checked out.',
  'pull': 'Download new commits from GitHub and merge them into your branch. It is fetch + merge.',
  'fetch': 'Download news from GitHub without changing your files. Safe to run any time.',
  'upstream': 'The GitHub branch your local branch is linked to, so plain git push and git pull know where to go.',
  'pull request': 'A request on GitHub to review a branch and merge it into main. Teams discuss changes here.',
  'review': 'A teammate reads your pull request and approves it or asks for changes.',
  'merge': 'Combine the work from one branch into another.',
  'merge conflict': 'Two branches changed the same lines, so git asks you to pick what the result should be.',
  'conflict markers': 'The <<<<<<<, ======= and >>>>>>> lines git writes into a file to show both versions of a conflict.',
};

// Lessons grouped on the lessons page
const LESSON_GROUPS = [
  { title: 'Terminal basics', ids: [1, 2, 3] },
  { title: 'Git on your computer', ids: [4, 5] },
  { title: 'Git & GitHub together', ids: [6, 7, 8, 9, 10] },
];

const LESSONS = [
  {
    id: 1,
    title: 'Where Am I?',
    subtitle: 'Navigation Basics',
    description: 'Learn to look around and move between folders using pwd, ls, and cd.',
    files: true,
    recap: [
      ['pwd', 'where am I?'],
      ['ls', 'what is in this folder?'],
      ['cd folder', 'go into a folder'],
      ['cd ..', 'go up one level'],
    ],
    tasks: [
      {
        instruction: 'Type `pwd` to see where you are',
        check: (cmd) => matches(cmd, 'pwd'),
        hint: 'pwd = Print Working Directory. Just type: pwd',
        why: '/Users/designer is your home folder: the one with your name in Finder\'s sidebar.',
      },
      {
        instruction: 'Type `ls` to list files in the current folder',
        check: (cmd, fs) => listed(cmd, fs, '~'),
        hint: 'ls = List. Just type: ls',
        why: 'ls is like opening a Finder window: it shows what is in the folder you are in.',
      },
      {
        instruction: 'Navigate into the `projects` folder with `cd projects`',
        check: (cmd, fs) => fs.getPathString() === '~/projects',
        hint: 'cd = Change Directory. Type: cd projects',
        why: 'cd is double-clicking a folder in Finder. Notice the path in the prompt changed.',
      },
      {
        instruction: 'List files again to see what\'s inside projects',
        check: (cmd, fs) => listed(cmd, fs, '~/projects'),
        hint: 'The same command as before shows a different folder now. Just type: ls',
        why: 'Names ending in / are folders. The rest are files.',
      },
      {
        instruction: 'Go into the `website` folder',
        check: (cmd, fs) => fs.getPathString() === '~/projects/website',
        hint: 'Use cd with the folder\'s name. Type: cd website',
        why: 'Tip: type cd we and press Tab. The terminal finishes the name for you.',
      },
      {
        instruction: 'Now go back up one level with `cd ..`',
        check: (cmd, fs) => fs.getPathString() === '~/projects',
        hint: 'Two dots (..) mean "parent folder". Type: cd ..',
        why: 'cd .. is the Back arrow in Finder. cd on its own takes you all the way home.',
      },
    ],
  },
  {
    id: 2,
    title: 'Making Stuff',
    subtitle: 'Creating Files & Folders',
    description: 'Learn to create folders and files with mkdir, touch, and cat.',
    files: true,
    recap: [
      ['mkdir name', 'make a new folder'],
      ['touch name', 'make a new, empty file'],
      ['ls', 'check that it worked'],
    ],
    tasks: [
      {
        instruction: 'Go to the `projects` folder',
        check: (cmd, fs) => fs.getPathString() === '~/projects',
        hint: 'You did this in lesson 1, with cd. Type: cd projects',
        why: 'New things are made in the folder you are in, so first go where they belong.',
      },
      {
        instruction: 'Create a new folder called `my-app` with `mkdir my-app`',
        check: (cmd, fs) => fs.isDir('~/projects/my-app'),
        hint: 'mkdir = Make Directory. Type: mkdir my-app',
        why: 'mkdir is File → New Folder. No output means it worked: the terminal only speaks up when something goes wrong.',
      },
      {
        instruction: 'Go into your new folder',
        check: (cmd, fs) => fs.getPathString() === '~/projects/my-app',
        hint: 'cd works on folders you just made, too. Type: cd my-app',
        why: 'It\'s empty for now. Let\'s fill it.',
      },
      {
        instruction: 'Create a file called `readme.md` with `touch readme.md`',
        check: (cmd, fs) => isFile(fs, '~/projects/my-app/readme.md'),
        hint: 'touch creates empty files. Type: touch readme.md',
        why: 'A .md file is Markdown: plain text with simple formatting. Most projects have a README.',
      },
      {
        instruction: 'Create another file called `index.html`',
        check: (cmd, fs) => isFile(fs, '~/projects/my-app/index.html'),
        hint: 'The same command as before, with a new name. Type: touch index.html',
        why: 'index.html is the page a browser opens first. Every website starts with one.',
      },
      {
        instruction: 'List files to see your creation!',
        check: (cmd, fs) => listed(cmd, fs, '~/projects/my-app'),
        hint: 'Which command shows what is in a folder? Type: ls',
        why: 'You made a project folder with two files, without touching the mouse.',
      },
    ],
  },
  {
    id: 3,
    title: 'Moving & Cleaning',
    subtitle: 'Copy, Move & Delete',
    description: 'Learn to copy, rename, and remove files with cp, mv, and rm.',
    files: true,
    recap: [
      ['cp from to', 'copy a file'],
      ['mv old new', 'rename (or move) a file'],
      ['rm name', 'delete a file. There is no Trash!'],
    ],
    tasks: [
      {
        instruction: 'Navigate into the `Documents` folder with `cd Documents`',
        check: (cmd, fs) => fs.getPathString() === '~/Documents',
        hint: 'Capital D! Names are case-sensitive. Type: cd Documents',
        why: 'documents and Documents are different names to the terminal.',
      },
      {
        instruction: 'List the files in Documents',
        check: (cmd, fs) => listed(cmd, fs, '~/Documents'),
        hint: 'Type: ls',
        why: 'Want to peek inside one? cat notes.txt prints a file.',
      },
      {
        instruction: 'Copy `notes.txt` to `notes-backup.txt`',
        check: (cmd, fs) => isFile(fs, '~/Documents/notes-backup.txt') &&
          fs._lookup('~/Documents/notes-backup.txt').node.content === fs._lookup('~/Documents/notes.txt').node.content,
        hint: 'cp = Copy: first the file you have, then the new name. Type: cp notes.txt notes-backup.txt',
        why: 'cp is Duplicate in Finder, but you pick the new name yourself.',
      },
      {
        instruction: 'Rename `old-notes.txt` to `archive.txt` using `mv`',
        check: (cmd, fs) => isFile(fs, '~/Documents/archive.txt') && !fs.exists('~/Documents/old-notes.txt'),
        hint: 'mv = Move. Moving a file to a new name renames it. Type: mv old-notes.txt archive.txt',
        why: 'mv renames, and mv file ~/Desktop moves it: like dragging it to another folder.',
      },
      {
        instruction: 'Delete `archive.txt` with `rm`',
        check: (cmd, fs) => !fs.exists('~/Documents/archive.txt'),
        hint: 'rm = Remove. Type: rm archive.txt',
        why: 'rm skips the Trash: the file is gone for good. Always check the name before you press Enter.',
      },
      {
        instruction: 'List files to confirm your changes',
        check: (cmd, fs) => listed(cmd, fs, '~/Documents'),
        hint: 'Type: ls',
        why: 'A backup made, a file renamed, one deleted. That\'s most of file housekeeping.',
      },
    ],
  },
  {
    id: 4,
    title: 'Git Basics',
    subtitle: 'Init, Status & Add',
    description: 'Start tracking your project with Git. Learn git init, status, and add.',
    recap: [["git init", "start tracking a folder"], ["git status", "what changed?"], ["git add file", "put a change in the next snapshot"]],
    tasks: [
      {
        instruction: 'You\'re in ~/projects/my-site. Initialize a git repo with `git init`',
        check: (cmd, fs) => matches(cmd, 'git', 'init') && !!gitStateOf(fs),
        hint: 'Type: git init',
        why: "git init gives this folder a memory. Nothing is saved yet: git just starts watching.",
      },
      {
        instruction: 'Check the repo status with `git status`',
        check: (cmd, fs) => matches(cmd, 'git', 'status') && !!gitStateOf(fs),
        hint: 'Type: git status',
        why: "status is the question you'll ask git most: what changed, and what's ready to save?",
      },
      {
        instruction: 'Stage `index.html` for commit with `git add index.html`',
        check: (cmd, fs) => {
          const git = gitStateOf(fs);
          return matches(cmd, 'git', 'add') && !!git && git.staged.includes('index.html');
        },
        hint: 'git add tells git to track this file. Type: git add index.html',
        why: "Staging is choosing what goes in the next snapshot, like ticking files before you export.",
      },
      {
        instruction: 'Stage `style.css` too',
        check: (cmd, fs) => {
          const git = gitStateOf(fs);
          return matches(cmd, 'git', 'add') && !!git && git.staged.includes('style.css');
        },
        hint: 'Type: git add style.css',
        why: "You can stage files one by one, or all at once with git add .",
      },
      {
        instruction: 'Check status again to see your staged files',
        check: (cmd, fs) => matches(cmd, 'git', 'status') && !!gitStateOf(fs),
        hint: 'Type: git status',
        why: "Green \"Changes to be committed\" means staged. The next commit will save these two files.",
      },
    ],
  },
  {
    id: 5,
    title: 'Commit & Push',
    subtitle: 'Saving & Sharing',
    description: 'Learn to commit your changes and push to a remote repository.',
    github: true,
    words: ['commit', 'remote', 'origin', 'push'],
    recap: [["git commit -m \"…\"", "save a snapshot"], ["git log", "see the history"], ["git remote add origin URL", "connect to GitHub"], ["git push -u origin main", "upload, and remember where"]],
    tasks: [
      {
        instruction: 'Initialize git and add all files first: `git init`, then `git add .`',
        check: (cmd, fs) => {
          const git = gitStateOf(fs);
          return !!git && git.staged.length > 0;
        },
        hint: 'Type: git init, then: git add .',
        why: "git add . means \"everything in this folder\". The dot is this folder.",
      },
      {
        instruction: 'Commit with a message: `git commit -m "Initial commit"`',
        check: (cmd, fs) => {
          const git = gitStateOf(fs);
          return matches(cmd, 'git', 'commit') && !!git && git.commits.length > 0;
        },
        hint: 'Type: git commit -m "Initial commit"',
        why: "A commit is a snapshot with a note. You can always come back to it.",
      },
      {
        instruction: 'View your commit history with `git log`',
        check: (cmd, fs) => {
          const git = gitStateOf(fs);
          return matches(cmd, 'git', 'log') && !!git && git.commits.length > 0;
        },
        hint: 'Type: git log',
        why: "Each commit has an ID (the code at the start). Press q in a real terminal to leave a long log.",
      },
      {
        instruction: 'Connect your project to GitHub: `git remote add origin https://github.com/designer/my-site.git`',
        check: (cmd, fs) => {
          const git = gitStateOf(fs);
          return !!git && !!git.remotes.origin;
        },
        hint: '"origin" is the usual nickname for your GitHub copy. Type: git remote add origin https://github.com/designer/my-site.git',
        why: "origin is a nickname, so you don't have to type the whole address every time.",
      },
      {
        instruction: 'Upload your commits with `git push -u origin main`',
        check: (cmd, fs) => {
          const git = gitStateOf(fs);
          return matches(cmd, 'git', 'push') && !!git && !!git.remoteRefs['origin/main'] && git.remoteRefs['origin/main'] === git.refs.main;
        },
        hint: '-u remembers origin/main, so next time plain "git push" is enough. Type: git push -u origin main',
        why: "Your work is on GitHub now. Look at the panel: GitHub has the same commit as you.",
      },
    ],
  },
  {
    id: 6,
    title: 'Clone & Remotes',
    subtitle: 'Your copy and the shared copy',
    description: 'Download a teammate\'s project from GitHub and see how your copy stays connected to it.',
    github: true,
    words: ['clone', 'remote', 'origin', 'main / master'],
    recap: [["git clone URL", "download a project"], ["git remote -v", "where did it come from?"], ["git branch -a", "all branches, GitHub's too"], ["main / master", "two names for the main branch"]],
    tasks: [
      {
        instruction: 'Download Sam\'s project: `git clone https://github.com/sam/portfolio.git`',
        check: (cmd, fs) => !!fs.gitRepos['~/portfolio'],
        hint: 'clone = download a project and its whole history. Type: git clone https://github.com/sam/portfolio.git',
        why: "Cloning made a portfolio folder with every file and every commit Sam ever made.",
      },
      {
        instruction: 'Go into the new folder with `cd portfolio`',
        check: (cmd, fs) => fs.getPathString() === '~/portfolio',
        hint: 'Type: cd portfolio',
        why: "The (main) in the prompt means you're inside a git project, on the main branch.",
      },
      {
        instruction: 'See where this copy came from: `git remote -v`',
        check: (cmd) => matches(cmd, 'git', 'remote'),
        hint: '"origin" is the nickname git gave the GitHub copy you cloned from. Type: git remote -v',
        why: "fetch and push both go to origin. Usually they're the same address.",
      },
      {
        instruction: 'The history came too. Look at it with `git log --oneline`',
        check: (cmd) => matches(cmd, 'git', 'log'),
        hint: 'Type: git log --oneline',
        why: "That's Sam's work, now on your computer. Nothing you do here changes GitHub until you push.",
      },
      {
        instruction: 'List every branch, including GitHub\'s: `git branch -a`',
        check: (cmd) => matches(cmd, 'git', 'branch'),
        hint: '"remotes/origin/main" is your last-known picture of main on GitHub. Type: git branch -a',
        why: "remotes/origin/main is your computer's memory of GitHub. It updates when you fetch or pull.",
      },
      {
        instruction: 'Sam has an older project too. Go back up and clone it: `cd ..` then `git clone https://github.com/sam/old-blog.git`',
        check: (cmd, fs) => !!fs.gitRepos['~/old-blog'],
        hint: 'Type: cd .. then: git clone https://github.com/sam/old-blog.git',
        why: "Two projects side by side, each in its own folder.",
      },
      {
        instruction: '`cd old-blog` and run `git branch`. Notice the name!',
        check: (cmd, fs) => matches(cmd, 'git', 'branch') && fs.getPathString() === '~/old-blog',
        hint: 'Older projects call the main branch "master"; GitHub switched new projects to "main" in 2020. Same idea, different name. Type: cd old-blog then git branch',
        why: "master and main do the same job. Read the branch name before you push or pull.",
      },
    ],
  },
  {
    id: 7,
    title: 'Branches',
    subtitle: 'Try ideas without breaking main',
    description: 'A branch is a parallel version of the project. Make one, change it, and jump between versions.',
    github: true,
    words: ['branch', 'HEAD', 'main / master'],
    recap: [["git switch -c name", "make a branch and move to it"], ["git switch name", "change branch"], ["git commit -am \"…\"", "add changed files and commit"], ["git log --oneline --all", "every branch's history"]],
    tasks: [
      {
        instruction: 'You\'re in ~/portfolio. Make a branch for your idea: `git switch -c header-redesign`',
        check: (cmd, fs) => gitStateOf(fs)?.branch === 'header-redesign',
        hint: 'switch -c = create a branch and move onto it. Type: git switch -c header-redesign',
        why: "The prompt now says (header-redesign). That's where your next commits go.",
      },
      {
        instruction: 'Open `nano index.html`, change the text "Hi, I am Sam", then save (Ctrl+O) and exit (Ctrl+X)',
        check: (cmd, fs) => !!gitStateOf(fs)?.modified.includes('index.html'),
        hint: 'Type: nano index.html. On a phone, use the Save and Exit buttons.',
        why: "Only your branch's copy changed. main still has the old heading.",
      },
      {
        instruction: 'Save a snapshot: `git commit -am "New heading"`',
        check: (cmd, fs) => {
          const git = gitStateOf(fs);
          return !!git && !!git.refs['header-redesign'] && git.refs['header-redesign'] !== git.refs.main;
        },
        hint: '-am = add every changed file and commit, in one go. Type: git commit -am "New heading"',
        why: "-a only adds files git already knows. New files still need git add first.",
      },
      {
        instruction: 'Switch back to main with `git switch main`, then `cat index.html`',
        check: (cmd, fs) => gitStateOf(fs)?.branch === 'main',
        hint: 'Your new heading is gone... but only on main. Type: git switch main then: cat index.html',
        why: "Switching branches swaps the files in the folder. Your work is safe in its commit.",
      },
      {
        instruction: 'See both versions side by side: `git log --oneline --all`',
        check: (cmd) => matches(cmd, 'git', 'log'),
        hint: '--all shows every branch, not just the one you are on. Type: git log --oneline --all',
        why: "The panel's commit graph shows the same thing as a picture.",
      },
      {
        instruction: 'Jump back to your idea: `git switch header-redesign`',
        check: (cmd, fs) => gitStateOf(fs)?.branch === 'header-redesign',
        hint: 'Your heading is back. Branches let you keep several versions at once. Type: git switch header-redesign',
        why: "Branch whenever you want to try something. Throwing a branch away costs nothing.",
      },
    ],
  },
  {
    id: 8,
    title: 'Push & Pull',
    subtitle: 'Sending and receiving changes',
    description: 'Share your commits with GitHub, and bring in what teammates pushed while you worked.',
    github: true,
    words: ['push', 'pull', 'fetch', 'upstream'],
    recap: [["git push", "upload your commits"], ["git fetch", "download news, change nothing"], ["git pull", "download and merge"], ["rejected?", "pull first, then push"]],
    tasks: [
      {
        instruction: 'Add a line to the README: `echo "Contact: sam@example.com" >> README.md`',
        check: (cmd, fs) => !!gitStateOf(fs)?.modified.includes('README.md'),
        hint: '>> adds a line to the end of a file. Type: echo "Contact: sam@example.com" >> README.md',
        why: "> replaces the whole file; >> adds to the end. Easy to mix up, so check with cat.",
      },
      {
        instruction: 'Commit it: `git commit -am "Add contact line"`',
        check: (cmd, fs) => {
          const git = gitStateOf(fs);
          return !!git && git.refs.main !== git.remoteRefs['origin/main'];
        },
        hint: 'Type: git commit -am "Add contact line"',
        why: "Your commit is only on your computer so far. The panel shows you're 1 ahead.",
      },
      {
        instruction: 'Upload it with `git push`',
        onStart: ({ fs, notify }) => {
          fs.git.remoteCommit('sam/portfolio', 'main', { 'style.css': 'body {\n  font-family: sans-serif;\n  margin: 40px;\n  color: #2b2d42;\n}' },
            'Pick brand colour', 'Sam Rivera <sam@example.com>');
          notify('Sam just pushed a commit to main on GitHub: "Pick brand colour"');
        },
        check: (cmd) => matches(cmd, 'git', 'push'),
        hint: 'Type: git push (it will be rejected, and that\'s the point)',
        why: "Git refuses to overwrite Sam's work. That rejection is protecting the team.",
      },
      {
        instruction: 'Rejected: GitHub has Sam\'s commit and you don\'t. Download it without changing your files: `git fetch`',
        check: (cmd, fs) => gitStateOf(fs)?.remoteRefs['origin/main'] === fs.git.remotes['sam/portfolio'].refs.main,
        hint: 'fetch = download news from GitHub, but don\'t touch your files yet. Type: git fetch',
        why: "fetch only updates what your computer knows about GitHub. Your files didn't change.",
      },
      {
        instruction: 'Now `git status` knows the two copies have diverged',
        check: (cmd) => matches(cmd, 'git', 'status'),
        hint: 'Type: git status',
        why: "Diverged means: you have a commit Sam doesn't, and Sam has one you don't.",
      },
      {
        instruction: 'Combine Sam\'s work with yours: `git pull`',
        check: (cmd, fs) => {
          const git = gitStateOf(fs);
          return !!git && fs.git._isAncestor(fs.git.remotes['sam/portfolio'].refs.main, git.refs.main);
        },
        hint: 'pull = fetch + merge. Sam changed a different file, so git merges them for you. Type: git pull',
        why: "Sam's and your changes are now combined in a merge commit.",
      },
      {
        instruction: 'Now the push works: `git push`',
        check: (cmd, fs) => gitStateOf(fs)?.refs.main === fs.git.remotes['sam/portfolio'].refs.main,
        hint: 'Type: git push',
        why: "Everyone now has both changes. Pull before you push, and this usually goes smoothly.",
      },
    ],
  },
  {
    id: 9,
    title: 'Pull Requests',
    subtitle: 'Asking the team to review your work',
    description: 'Push a branch, open a pull request on GitHub, answer Sam\'s review and merge it.',
    github: true,
    words: ['pull request', 'review', 'merge'],
    recap: [["git push -u origin branch", "put a branch on GitHub"], ["pull request", "ask for review and merge"], ["git pull", "bring the merged main down"], ["git branch -d name", "delete a finished branch"]],
    tasks: [
      {
        instruction: 'Start a branch: `git switch -c hire-me`',
        check: (cmd, fs) => gitStateOf(fs)?.branch === 'hire-me',
        hint: 'Type: git switch -c hire-me',
        why: "One branch per piece of work keeps main clean while you work.",
      },
      {
        instruction: 'Open `nano index.html` and add a line under the <p> line: `<a href="about.html">Hire me</a>`. Save and exit.',
        check: (cmd, fs) => !!gitStateOf(fs)?.modified.includes('index.html'),
        hint: 'Type: nano index.html, add the line, then Ctrl+O (save) and Ctrl+X (exit).',
        why: "Saved, but not committed yet. git status would show it as modified.",
      },
      {
        instruction: 'Commit it: `git commit -am "Add hire me link"`',
        check: (cmd, fs) => {
          const git = gitStateOf(fs);
          return !!git && !!git.refs['hire-me'] && git.refs['hire-me'] !== git.refs.main;
        },
        hint: 'Type: git commit -am "Add hire me link"',
        why: "The commit is only on your computer, on the hire-me branch.",
      },
      {
        instruction: 'Put the branch on GitHub: `git push -u origin hire-me`',
        check: (cmd, fs) => {
          const git = gitStateOf(fs);
          return !!git && !!git.refs['hire-me'] && fs.git.remotes['sam/portfolio'].refs['hire-me'] === git.refs['hire-me'];
        },
        hint: 'Type: git push -u origin hire-me',
        why: "Now the branch is on GitHub too. Look for the yellow button in the panel.",
      },
      {
        instruction: 'Open a pull request: press "Compare & pull request" in the GitHub panel (or type `gh pr create`)',
        check: (cmd, fs) => openPull(fs, 'hire-me'),
        hint: 'A pull request asks: "please review my branch and merge it into main". Press the yellow button in the GitHub panel, or type: gh pr create',
        why: "The pull request shows Sam exactly what changed, line by line.",
      },
      {
        instruction: 'Sam reviewed your PR. Change the link text to "Let\'s talk" in `nano index.html`, then `git commit -am "Rename link"` and `git push`',
        onStart: ({ fs, notify }) => {
          const pr = openPull(fs, 'hire-me');
          if (!pr) return;
          pr.review = 'changes';
          pr.headAtReview = fs.git.remotes['sam/portfolio'].refs['hire-me'];
          pr.comments.push({ author: 'sam', text: 'Love it! Could the link say "Let\'s talk" instead of "Hire me"? It feels friendlier.' });
          notify(`Sam requested changes on pull request #${pr.id}: see the GitHub panel`);
        },
        check: (cmd, fs) => {
          const pr = openPull(fs, 'hire-me');
          return !!pr && fs.git.remotes['sam/portfolio'].refs['hire-me'] !== pr.headAtReview;
        },
        hint: 'New commits pushed to the same branch show up in the same pull request. Edit, then: git commit -am "Rename link" and: git push',
        why: "Updating a pull request is just: commit and push to the same branch again.",
      },
      {
        instruction: 'Sam approved it. Press "Merge pull request" in the GitHub panel (or type `gh pr merge`)',
        onStart: ({ fs, notify }) => {
          const pr = openPull(fs, 'hire-me');
          if (!pr) return;
          pr.review = 'approved';
          pr.comments.push({ author: 'sam', text: 'Perfect, approved! Merge when ready.' });
          notify(`Sam approved pull request #${pr.id}`);
        },
        check: (cmd, fs) => (fs.git.remotes['sam/portfolio'].pulls || []).some(p => p.from === 'hire-me' && p.state === 'merged'),
        hint: 'Merging happens on GitHub, so main on GitHub now has your change. Press the green button, or type: gh pr merge',
        why: "main on GitHub now has your work. The pull request keeps the whole discussion.",
      },
      {
        instruction: 'Bring the merged main down to your computer: `git switch main` then `git pull`',
        check: (cmd, fs) => {
          const git = gitStateOf(fs);
          return !!git && git.branch === 'main' && git.refs.main === fs.git.remotes['sam/portfolio'].refs.main;
        },
        hint: 'Type: git switch main then: git pull',
        why: "Your main matches GitHub's again. Always pull after a merge on GitHub.",
      },
      {
        instruction: 'Tidy up the finished branch: `git branch -d hire-me`',
        check: (cmd, fs) => !!gitStateOf(fs) && !gitStateOf(fs).refs['hire-me'],
        hint: '-d only deletes a branch whose work is already merged, so it is safe. Type: git branch -d hire-me',
        why: "Done! Branch, push, pull request, review, merge: that is how most teams work.",
      },
    ],
  },
  {
    id: 10,
    title: 'Merge Conflicts',
    subtitle: 'When two people edit the same line',
    description: 'You and Sam both change the same sentence. Learn to read conflict markers and fix them calmly.',
    github: true,
    words: ['merge conflict', 'conflict markers', 'merge'],
    recap: [["<<<<<<< ======= >>>>>>>", "conflict markers: pick and delete"], ["git add file", "\"I fixed it\""], ["git commit", "finish the merge"]],
    tasks: [
      {
        instruction: 'Start a branch: `git switch -c new-tagline`',
        check: (cmd, fs) => gitStateOf(fs)?.branch === 'new-tagline',
        hint: 'Type: git switch -c new-tagline',
        why: "Same start as before: a branch for your change.",
      },
      {
        instruction: 'In `nano index.html`, rewrite the sentence "I design friendly websites." Save and exit.',
        check: (cmd, fs) => !!gitStateOf(fs)?.modified.includes('index.html'),
        hint: 'Type: nano index.html, change the <p> line, then Ctrl+O and Ctrl+X',
        why: "Meanwhile, Sam is editing the same line...",
      },
      {
        instruction: 'Commit it: `git commit -am "New tagline"`',
        check: (cmd, fs) => {
          const git = gitStateOf(fs);
          return !!git && !!git.refs['new-tagline'] && git.refs['new-tagline'] !== git.refs.main;
        },
        hint: 'Type: git commit -am "New tagline"',
        why: "Your version is saved on your branch.",
      },
      {
        instruction: 'Get the latest main: `git switch main` then `git pull`',
        onStart: ({ fs, notify }) => {
          const tree = fs.git._tree(fs.git.remotes['sam/portfolio'].refs.main);
          fs.git.remoteCommit('sam/portfolio', 'main',
            { 'index.html': tree['index.html'].replace(/<p>.*<\/p>/, '<p>I design websites people love to use.</p>') },
            'Punchier tagline', 'Sam Rivera <sam@example.com>');
          notify('Sam just pushed "Punchier tagline" to main. It changes the same sentence you did!');
        },
        check: (cmd, fs) => {
          const git = gitStateOf(fs);
          return !!git && git.branch === 'main' && git.refs.main === fs.git.remotes['sam/portfolio'].refs.main;
        },
        hint: 'Type: git switch main then: git pull',
        why: "Your main now has Sam's sentence. Your branch has yours.",
      },
      {
        instruction: 'Merge your branch in: `git merge new-tagline`',
        check: (cmd, fs) => {
          const git = gitStateOf(fs);
          return !!git && (git.conflicts.includes('index.html') || git.commits[0].parents.length > 1);
        },
        hint: 'Expect a CONFLICT message: git can\'t know which sentence you want. Type: git merge new-tagline',
        why: "A conflict isn't an error. Git is asking you to decide.",
      },
      {
        instruction: 'Open `nano index.html`. Keep the sentence you like, delete the <<<<<<<, ======= and >>>>>>> lines, save and exit.',
        check: (cmd, fs) => {
          const file = fs._lookup('~/portfolio/index.html').node;
          return !!file && !/^(<<<<<<<|=======|>>>>>>>)/m.test(file.content || '');
        },
        hint: 'Between <<<<<<< HEAD and ======= is main\'s version (Sam\'s); between ======= and >>>>>>> is yours. You can also keep both.',
        why: "You chose the final text. That's all a conflict fix is.",
      },
      {
        instruction: 'Tell git it\'s fixed: `git add index.html`',
        check: (cmd, fs) => {
          const git = gitStateOf(fs);
          return !!git && !git.conflicts.length;
        },
        hint: 'Type: git add index.html',
        why: "git add here means \"I fixed this file\".",
      },
      {
        instruction: 'Finish the merge: `git commit -m "Merge new tagline"`',
        check: (cmd, fs) => {
          const git = gitStateOf(fs);
          return !!git && !git.merging && git.commits[0].parents.length > 1;
        },
        hint: 'Type: git commit -m "Merge new tagline"',
        why: "The merge commit records that both versions were brought together.",
      },
      {
        instruction: 'Share the result: `git push`',
        check: (cmd, fs) => gitStateOf(fs)?.refs.main === fs.git.remotes['sam/portfolio'].refs.main,
        hint: 'Type: git push. You just fixed your first merge conflict!',
        why: "Conflicts look scary, but the fix is always the same: edit, add, commit.",
      },
    ],
  },
];

class LessonManager {
  constructor() {
    this.currentLesson = null;
    this.currentTaskIndex = 0;
    this.completedLessons = this._loadProgress();
    this.onLessonComplete = null;
    this.onTaskComplete = null;
  }

  _loadProgress() {
    try {
      const saved = localStorage.getItem('tl_progress');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  }

  _saveProgress() {
    try {
      localStorage.setItem('tl_progress', JSON.stringify(this.completedLessons));
    } catch { /* ignore */ }
  }

  // A lesson in progress is saved as the list of things you did in it, so a
  // refresh can rebuild the same files and git history by doing them again.
  _journals() {
    try { return JSON.parse(localStorage.getItem('tl_journal')) || {}; } catch { return {}; }
  }

  loadJournal(id) {
    const j = this._journals()[id];
    return Array.isArray(j) ? j : [];
  }

  saveJournal(id, journal) {
    try {
      const all = this._journals();
      if (journal && journal.length) all[id] = journal; else delete all[id];
      localStorage.setItem('tl_journal', JSON.stringify(all));
    } catch { /* ignore: private mode or full storage */ }
  }

  getLesson(id) {
    return LESSONS.find(l => l.id === id);
  }

  startLesson(id) {
    this.currentLesson = this.getLesson(id);
    this.currentTaskIndex = 0;
    return this.currentLesson;
  }

  getCurrentTask() {
    if (!this.currentLesson) return null;
    return this.currentLesson.tasks[this.currentTaskIndex] || null;
  }

  checkCommand(cmd, fs) {
    const task = this.getCurrentTask();
    if (!task) return { completed: false };

    if (task.check(normalizeCommand(cmd), fs)) {
      this.currentTaskIndex++;
      const allDone = this.currentTaskIndex >= this.currentLesson.tasks.length;

      if (allDone && !this.completedLessons.includes(this.currentLesson.id)) {
        this.completedLessons.push(this.currentLesson.id);
        this._saveProgress();
      }

      return {
        completed: true,
        allDone,
        nextTask: allDone ? null : this.currentLesson.tasks[this.currentTaskIndex],
        lessonId: this.currentLesson.id,
      };
    }

    return { completed: false };
  }

  getProgress() {
    return {
      completed: this.completedLessons.length,
      total: LESSONS.length,
    };
  }

  isLessonCompleted(id) {
    return this.completedLessons.includes(id);
  }

  getNextLessonId() {
    for (const lesson of LESSONS) {
      if (!this.completedLessons.includes(lesson.id)) return lesson.id;
    }
    return null;
  }

  resetProgress() {
    this.completedLessons = [];
    this._saveProgress();
  }
}
