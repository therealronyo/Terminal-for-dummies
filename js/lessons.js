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
      {
        instruction: 'Create a new branch called `feature` with `git checkout -b feature`',
        check: (cmd, fs) => {
          const git = gitStateOf(fs);
          return matches(cmd, 'git', 'checkout') && !!git && git.branch === 'feature';
        },
        hint: 'Type: git checkout -b feature',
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
