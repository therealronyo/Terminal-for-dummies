# Terminal Luminelt 🖥️

An interactive terminal guide for designers — learn the command line and git basics through a fun, retro-styled fake terminal.

## How to Run

Just open `index.html` in your browser. No build step needed!

```bash
# macOS
open index.html

# Or just double-click index.html in Finder
```

## Features

- 🖥️ **Interactive fake terminal** — type real commands, get real feedback
- ⌨️ **Tab autocomplete** — completes commands and file paths, and lists candidates when ambiguous, just like a real shell
- 📚 **10 guided lessons** — from basic navigation to teamwork on GitHub
- 🌿 **Realistic git** — branches, merges and merge conflicts, `diff`, `restore`, and a pretend GitHub you can `clone`, `pull` from and `push` to (try `git clone https://github.com/sam/portfolio.git` in the sandbox)
- ✏️ **Edit files** — a built-in `nano` editor, plus `echo "text" > file` and `>>`
- 🎮 **Free play sandbox** — experiment with all commands
- 📺 **Retro CRT effects** — scanlines, flicker, phosphor green
- 🥚 **Easter eggs** — try `sudo`, `rm -rf /`, `matrix`, `cowsay`, `fortune`
- 💾 **Progress saved** — pick up where you left off
- 🔊 **Keyboard sounds** — toggleable click sounds
- ♿ **Accessible** — screen-reader announcements, visible focus, and full `prefers-reduced-motion` support

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `Tab` | Autocomplete command or path |
| `↑` / `↓` | Cycle through command history |
| `Ctrl` + `L` | Clear the screen |
| `Ctrl` + `C` | Cancel the line you're typing |

On phones and tablets, an on-screen key row gives you Tab, ↑, ↓, Ctrl+C, clear and Enter.

## Lessons

1. **Where Am I?** — `pwd`, `ls`, `cd`
2. **Making Stuff** — `mkdir`, `touch`, `cat`
3. **Moving & Cleaning** — `cp`, `mv`, `rm`
4. **Git Basics** — `git init`, `git status`, `git add`
5. **Commit & Push** — `git commit`, `git log`, `git remote add`, `git push`

**Git & GitHub together** (with a pretend GitHub panel and a teammate, Sam):

6. **Clone & Remotes** — `git clone`, `git remote -v`, `git branch -a`, main vs master
7. **Branches** — `git switch -c`, `nano`, `git commit -am`, switching between versions
8. **Push & Pull** — a rejected push, `git fetch`, `git status`, `git pull`
9. **Pull Requests** — push a branch, open a PR, answer a review, merge, tidy up
10. **Merge Conflicts** — read conflict markers, fix them, `git add`, finish the merge

## Tech Stack

- Plain HTML / CSS / JavaScript
- No frameworks, no build tools
- Google Fonts: VT323 + Fira Code

---

Made with 💚 for designers who want to level up.
