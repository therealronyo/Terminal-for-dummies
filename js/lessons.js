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
    tasks: [
      {
        instruction: 'Type `pwd` to see where you are',
        check: (cmd) => matches(cmd, 'pwd'),
        hint: 'pwd = Print Working Directory. Just type: pwd',
      },
      {
        instruction: 'Type `ls` to list files in the current folder',
        check: (cmd) => matches(cmd, 'ls'),
        hint: 'ls = List. Just type: ls',
      },
      {
        instruction: 'Navigate into the `projects` folder with `cd projects`',
        check: (cmd, fs) => matches(cmd, 'cd', 'projects') && fs.getPathString().endsWith('projects'),
        hint: 'cd = Change Directory. Type: cd projects',
      },
      {
        instruction: 'List files again to see what\'s inside projects',
        check: (cmd) => matches(cmd, 'ls'),
        hint: 'Just type: ls',
      },
      {
        instruction: 'Go into the `website` folder',
        check: (cmd, fs) => matches(cmd, 'cd', 'website') && fs.getPathString().endsWith('website'),
        hint: 'Type: cd website',
      },
      {
        instruction: 'Now go back up one level with `cd ..`',
        check: (cmd, fs) => matches(cmd, 'cd', '..') && fs.getPathString().endsWith('projects'),
        hint: 'Two dots (..) mean "parent folder". Type: cd ..',
      },
    ],
  },
  {
    id: 2,
    title: 'Making Stuff',
    subtitle: 'Creating Files & Folders',
    description: 'Learn to create folders and files with mkdir, touch, and cat.',
    tasks: [
      {
        instruction: 'Go to the `projects` folder',
        check: (cmd, fs) => matches(cmd, 'cd', 'projects') && fs.getPathString().endsWith('projects'),
        hint: 'Type: cd projects',
      },
      {
        instruction: 'Create a new folder called `my-app` with `mkdir my-app`',
        check: (cmd, fs) => matches(cmd, 'mkdir', 'my-app') && fs.isDir('my-app'),
        hint: 'mkdir = Make Directory. Type: mkdir my-app',
      },
      {
        instruction: 'Go into your new folder',
        check: (cmd, fs) => matches(cmd, 'cd', 'my-app') && fs.getPathString().endsWith('my-app'),
        hint: 'Type: cd my-app',
      },
      {
        instruction: 'Create a file called `readme.md` with `touch readme.md`',
        check: (cmd, fs) => matches(cmd, 'touch', 'readme.md') && fs.exists('readme.md'),
        hint: 'touch creates empty files. Type: touch readme.md',
      },
      {
        instruction: 'Create another file called `index.html`',
        check: (cmd, fs) => matches(cmd, 'touch', 'index.html') && fs.exists('index.html'),
        hint: 'Type: touch index.html',
      },
      {
        instruction: 'List files to see your creation!',
        check: (cmd) => matches(cmd, 'ls'),
        hint: 'Type: ls',
      },
    ],
  },
  {
    id: 3,
    title: 'Moving & Cleaning',
    subtitle: 'Copy, Move & Delete',
    description: 'Learn to copy, rename, and remove files with cp, mv, and rm.',
    tasks: [
      {
        instruction: 'Navigate into the `Documents` folder with `cd Documents`',
        check: (cmd, fs) => matches(cmd, 'cd', 'Documents') && fs.getPathString().endsWith('Documents'),
        hint: 'Type: cd Documents',
      },
      {
        instruction: 'List the files in Documents',
        check: (cmd) => matches(cmd, 'ls'),
        hint: 'Type: ls',
      },
      {
        instruction: 'Copy `notes.txt` to `notes-backup.txt`',
        check: (cmd, fs) => matches(cmd, 'cp', 'notes.txt', 'notes-backup.txt') && fs.exists('notes-backup.txt'),
        hint: 'cp = Copy. Type: cp notes.txt notes-backup.txt',
      },
      {
        instruction: 'Rename `old-notes.txt` to `archive.txt` using `mv`',
        check: (cmd, fs) => matches(cmd, 'mv', 'old-notes.txt', 'archive.txt') &&
          fs.exists('archive.txt') && !fs.exists('old-notes.txt'),
        hint: 'mv = Move (also renames). Type: mv old-notes.txt archive.txt',
      },
      {
        instruction: 'Delete `archive.txt` with `rm`',
        check: (cmd, fs) => matches(cmd, 'rm', 'archive.txt') && !fs.exists('archive.txt'),
        hint: 'rm = Remove. Type: rm archive.txt',
      },
      {
        instruction: 'List files to confirm your changes',
        check: (cmd) => matches(cmd, 'ls'),
        hint: 'Type: ls',
      },
    ],
  },
  {
    id: 4,
    title: 'Git Basics',
    subtitle: 'Init, Status & Add',
    description: 'Start tracking your project with Git. Learn git init, status, and add.',
    tasks: [
      {
        instruction: 'You\'re in ~/projects/my-site. Initialize a git repo with `git init`',
        check: (cmd, fs) => matches(cmd, 'git', 'init') && !!gitStateOf(fs),
        hint: 'Type: git init',
      },
      {
        instruction: 'Check the repo status with `git status`',
        check: (cmd, fs) => matches(cmd, 'git', 'status') && !!gitStateOf(fs),
        hint: 'Type: git status',
      },
      {
        instruction: 'Stage `index.html` for commit with `git add index.html`',
        check: (cmd, fs) => {
          const git = gitStateOf(fs);
          return matches(cmd, 'git', 'add') && !!git && git.staged.includes('index.html');
        },
        hint: 'git add tells git to track this file. Type: git add index.html',
      },
      {
        instruction: 'Stage `style.css` too',
        check: (cmd, fs) => {
          const git = gitStateOf(fs);
          return matches(cmd, 'git', 'add') && !!git && git.staged.includes('style.css');
        },
        hint: 'Type: git add style.css',
      },
      {
        instruction: 'Check status again to see your staged files',
        check: (cmd, fs) => matches(cmd, 'git', 'status') && !!gitStateOf(fs),
        hint: 'Type: git status',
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
    tasks: [
      {
        instruction: 'Initialize git and add all files first: `git init`, then `git add .`',
        check: (cmd, fs) => {
          const git = gitStateOf(fs);
          return !!git && git.staged.length > 0;
        },
        hint: 'Type: git init, then: git add .',
      },
      {
        instruction: 'Commit with a message: `git commit -m "Initial commit"`',
        check: (cmd, fs) => {
          const git = gitStateOf(fs);
          return matches(cmd, 'git', 'commit') && !!git && git.commits.length > 0;
        },
        hint: 'Type: git commit -m "Initial commit"',
      },
      {
        instruction: 'View your commit history with `git log`',
        check: (cmd, fs) => {
          const git = gitStateOf(fs);
          return matches(cmd, 'git', 'log') && !!git && git.commits.length > 0;
        },
        hint: 'Type: git log',
      },
      {
        instruction: 'Connect your project to GitHub: `git remote add origin https://github.com/designer/my-site.git`',
        check: (cmd, fs) => {
          const git = gitStateOf(fs);
          return !!git && !!git.remotes.origin;
        },
        hint: '"origin" is the usual nickname for your GitHub copy. Type: git remote add origin https://github.com/designer/my-site.git',
      },
      {
        instruction: 'Upload your commits with `git push -u origin main`',
        check: (cmd, fs) => {
          const git = gitStateOf(fs);
          return matches(cmd, 'git', 'push') && !!git && !!git.remoteRefs['origin/main'] && git.remoteRefs['origin/main'] === git.refs.main;
        },
        hint: '-u remembers origin/main, so next time plain "git push" is enough. Type: git push -u origin main',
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
    tasks: [
      {
        instruction: 'Download Sam\'s project: `git clone https://github.com/sam/portfolio.git`',
        check: (cmd, fs) => !!fs.gitRepos['~/portfolio'],
        hint: 'clone = download a project and its whole history. Type: git clone https://github.com/sam/portfolio.git',
      },
      {
        instruction: 'Go into the new folder with `cd portfolio`',
        check: (cmd, fs) => fs.getPathString() === '~/portfolio',
        hint: 'Type: cd portfolio',
      },
      {
        instruction: 'See where this copy came from: `git remote -v`',
        check: (cmd) => matches(cmd, 'git', 'remote'),
        hint: '"origin" is the nickname git gave the GitHub copy you cloned from. Type: git remote -v',
      },
      {
        instruction: 'The history came too. Look at it with `git log --oneline`',
        check: (cmd) => matches(cmd, 'git', 'log'),
        hint: 'Type: git log --oneline',
      },
      {
        instruction: 'List every branch, including GitHub\'s: `git branch -a`',
        check: (cmd) => matches(cmd, 'git', 'branch'),
        hint: '"remotes/origin/main" is your last-known picture of main on GitHub. Type: git branch -a',
      },
      {
        instruction: 'Sam has an older project too. Go back up and clone it: `cd ..` then `git clone https://github.com/sam/old-blog.git`',
        check: (cmd, fs) => !!fs.gitRepos['~/old-blog'],
        hint: 'Type: cd .. then: git clone https://github.com/sam/old-blog.git',
      },
      {
        instruction: '`cd old-blog` and run `git branch`. Notice the name!',
        check: (cmd, fs) => matches(cmd, 'git', 'branch') && fs.getPathString() === '~/old-blog',
        hint: 'Older projects call the main branch "master"; GitHub switched new projects to "main" in 2020. Same idea, different name. Type: cd old-blog then git branch',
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
    tasks: [
      {
        instruction: 'You\'re in ~/portfolio. Make a branch for your idea: `git switch -c header-redesign`',
        check: (cmd, fs) => gitStateOf(fs)?.branch === 'header-redesign',
        hint: 'switch -c = create a branch and move onto it. Type: git switch -c header-redesign',
      },
      {
        instruction: 'Open `nano index.html`, change the text "Hi, I am Sam", then save (Ctrl+O) and exit (Ctrl+X)',
        check: (cmd, fs) => !!gitStateOf(fs)?.modified.includes('index.html'),
        hint: 'Type: nano index.html. On a phone, use the Save and Exit buttons.',
      },
      {
        instruction: 'Save a snapshot: `git commit -am "New heading"`',
        check: (cmd, fs) => {
          const git = gitStateOf(fs);
          return !!git && !!git.refs['header-redesign'] && git.refs['header-redesign'] !== git.refs.main;
        },
        hint: '-am = add every changed file and commit, in one go. Type: git commit -am "New heading"',
      },
      {
        instruction: 'Switch back to main with `git switch main`, then `cat index.html`',
        check: (cmd, fs) => gitStateOf(fs)?.branch === 'main',
        hint: 'Your new heading is gone... but only on main. Type: git switch main then: cat index.html',
      },
      {
        instruction: 'See both versions side by side: `git log --oneline --all`',
        check: (cmd) => matches(cmd, 'git', 'log'),
        hint: '--all shows every branch, not just the one you are on. Type: git log --oneline --all',
      },
      {
        instruction: 'Jump back to your idea: `git switch header-redesign`',
        check: (cmd, fs) => gitStateOf(fs)?.branch === 'header-redesign',
        hint: 'Your heading is back. Branches let you keep several versions at once. Type: git switch header-redesign',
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
    tasks: [
      {
        instruction: 'Add a line to the README: `echo "Contact: sam@example.com" >> README.md`',
        check: (cmd, fs) => !!gitStateOf(fs)?.modified.includes('README.md'),
        hint: '>> adds a line to the end of a file. Type: echo "Contact: sam@example.com" >> README.md',
      },
      {
        instruction: 'Commit it: `git commit -am "Add contact line"`',
        check: (cmd, fs) => {
          const git = gitStateOf(fs);
          return !!git && git.refs.main !== git.remoteRefs['origin/main'];
        },
        hint: 'Type: git commit -am "Add contact line"',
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
      },
      {
        instruction: 'Rejected: GitHub has Sam\'s commit and you don\'t. Download it without changing your files: `git fetch`',
        check: (cmd, fs) => gitStateOf(fs)?.remoteRefs['origin/main'] === fs.git.remotes['sam/portfolio'].refs.main,
        hint: 'fetch = download news from GitHub, but don\'t touch your files yet. Type: git fetch',
      },
      {
        instruction: 'Now `git status` knows the two copies have diverged',
        check: (cmd) => matches(cmd, 'git', 'status'),
        hint: 'Type: git status',
      },
      {
        instruction: 'Combine Sam\'s work with yours: `git pull`',
        check: (cmd, fs) => {
          const git = gitStateOf(fs);
          return !!git && fs.git._isAncestor(fs.git.remotes['sam/portfolio'].refs.main, git.refs.main);
        },
        hint: 'pull = fetch + merge. Sam changed a different file, so git merges them for you. Type: git pull',
      },
      {
        instruction: 'Now the push works: `git push`',
        check: (cmd, fs) => gitStateOf(fs)?.refs.main === fs.git.remotes['sam/portfolio'].refs.main,
        hint: 'Type: git push',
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
    tasks: [
      {
        instruction: 'Start a branch: `git switch -c hire-me`',
        check: (cmd, fs) => gitStateOf(fs)?.branch === 'hire-me',
        hint: 'Type: git switch -c hire-me',
      },
      {
        instruction: 'Open `nano index.html` and add a line under the <p> line: `<a href="about.html">Hire me</a>`. Save and exit.',
        check: (cmd, fs) => !!gitStateOf(fs)?.modified.includes('index.html'),
        hint: 'Type: nano index.html, add the line, then Ctrl+O (save) and Ctrl+X (exit).',
      },
      {
        instruction: 'Commit it: `git commit -am "Add hire me link"`',
        check: (cmd, fs) => {
          const git = gitStateOf(fs);
          return !!git && !!git.refs['hire-me'] && git.refs['hire-me'] !== git.refs.main;
        },
        hint: 'Type: git commit -am "Add hire me link"',
      },
      {
        instruction: 'Put the branch on GitHub: `git push -u origin hire-me`',
        check: (cmd, fs) => {
          const git = gitStateOf(fs);
          return !!git && !!git.refs['hire-me'] && fs.git.remotes['sam/portfolio'].refs['hire-me'] === git.refs['hire-me'];
        },
        hint: 'Type: git push -u origin hire-me',
      },
      {
        instruction: 'Open a pull request: press "Compare & pull request" in the GitHub panel (or type `gh pr create`)',
        check: (cmd, fs) => openPull(fs, 'hire-me'),
        hint: 'A pull request asks: "please review my branch and merge it into main". Press the yellow button in the GitHub panel, or type: gh pr create',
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
      },
      {
        instruction: 'Bring the merged main down to your computer: `git switch main` then `git pull`',
        check: (cmd, fs) => {
          const git = gitStateOf(fs);
          return !!git && git.branch === 'main' && git.refs.main === fs.git.remotes['sam/portfolio'].refs.main;
        },
        hint: 'Type: git switch main then: git pull',
      },
      {
        instruction: 'Tidy up the finished branch: `git branch -d hire-me`',
        check: (cmd, fs) => !!gitStateOf(fs) && !gitStateOf(fs).refs['hire-me'],
        hint: '-d only deletes a branch whose work is already merged, so it is safe. Type: git branch -d hire-me',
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
    tasks: [
      {
        instruction: 'Start a branch: `git switch -c new-tagline`',
        check: (cmd, fs) => gitStateOf(fs)?.branch === 'new-tagline',
        hint: 'Type: git switch -c new-tagline',
      },
      {
        instruction: 'In `nano index.html`, rewrite the sentence "I design friendly websites." Save and exit.',
        check: (cmd, fs) => !!gitStateOf(fs)?.modified.includes('index.html'),
        hint: 'Type: nano index.html, change the <p> line, then Ctrl+O and Ctrl+X',
      },
      {
        instruction: 'Commit it: `git commit -am "New tagline"`',
        check: (cmd, fs) => {
          const git = gitStateOf(fs);
          return !!git && !!git.refs['new-tagline'] && git.refs['new-tagline'] !== git.refs.main;
        },
        hint: 'Type: git commit -am "New tagline"',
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
      },
      {
        instruction: 'Merge your branch in: `git merge new-tagline`',
        check: (cmd, fs) => {
          const git = gitStateOf(fs);
          return !!git && (git.conflicts.includes('index.html') || git.commits[0].parents.length > 1);
        },
        hint: 'Expect a CONFLICT message: git can\'t know which sentence you want. Type: git merge new-tagline',
      },
      {
        instruction: 'Open `nano index.html`. Keep the sentence you like, delete the <<<<<<<, ======= and >>>>>>> lines, save and exit.',
        check: (cmd, fs) => {
          const file = fs._lookup('~/portfolio/index.html').node;
          return !!file && !/^(<<<<<<<|=======|>>>>>>>)/m.test(file.content || '');
        },
        hint: 'Between <<<<<<< HEAD and ======= is main\'s version (Sam\'s); between ======= and >>>>>>> is yours. You can also keep both.',
      },
      {
        instruction: 'Tell git it\'s fixed: `git add index.html`',
        check: (cmd, fs) => {
          const git = gitStateOf(fs);
          return !!git && !git.conflicts.length;
        },
        hint: 'Type: git add index.html',
      },
      {
        instruction: 'Finish the merge: `git commit -m "Merge new tagline"`',
        check: (cmd, fs) => {
          const git = gitStateOf(fs);
          return !!git && !git.merging && git.commits[0].parents.length > 1;
        },
        hint: 'Type: git commit -m "Merge new tagline"',
      },
      {
        instruction: 'Share the result: `git push`',
        check: (cmd, fs) => gitStateOf(fs)?.refs.main === fs.git.remotes['sam/portfolio'].refs.main,
        hint: 'Type: git push. You just fixed your first merge conflict!',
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
