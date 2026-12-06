// ============================================
// Pretend GitHub panel — shows the remote, a commit graph and pull requests
// ============================================
//
// Everything here is drawn from the fake git engine (fs.git). Buttons call
// onAction(name, value) and the app does the work, so lesson checks run.

class GitHubPanel {
  constructor(el, getFs, onAction) {
    this.el = el;
    this.getFs = getFs;
    this.onAction = onAction;
    this.el.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-act]');
      if (btn && !btn.disabled) this.onAction(btn.dataset.act, btn.dataset.value);
    });
  }

  static esc(text) {
    return String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  static ago(ms) {
    const s = Math.max(0, (Date.now() - ms) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return `${Math.floor(s / 60)} min ago`;
    if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
    const d = Math.floor(s / 86400);
    return d === 1 ? 'yesterday' : d < 365 ? `${d} days ago` : `${Math.floor(d / 365)} years ago`;
  }

  render() {
    const fs = this.getFs();
    const git = fs.git;
    const state = git.state();
    const slug = git.originSlug();
    const remote = slug && git.remotes[slug];
    const e = GitHubPanel.esc;

    let html = `<div class="gh-top"><span class="gh-logo" aria-hidden="true">◉</span> GitHub
      <span class="gh-repo">${slug ? e(slug) : 'not connected'}</span></div>`;

    if (!state) {
      html += `<div class="gh-empty">
        <p>This folder isn't a git project.</p>
        <p>Try <code>git clone https://github.com/sam/portfolio.git</code>, then <code>cd portfolio</code>.</p></div>`;
      this.el.innerHTML = html;
      return;
    }

    if (!remote) {
      html += `<div class="gh-empty">
        <p>This project lives only on your computer so far.</p>
        <p>Connect it with <code>git remote add origin https://github.com/designer/&lt;name&gt;.git</code>
        and upload it with <code>git push -u origin ${e(state.branch)}</code>.</p></div>`;
      html += this._graph(state);
      this.el.innerHTML = html;
      return;
    }

    // Suggestions: "Compare & pull request"
    for (const b of git.pullSuggestions(slug)) {
      html += `<div class="gh-suggest"><span><b>${e(b)}</b> had recent pushes</span>
        <button type="button" class="gh-btn gh-btn-yellow" data-act="create-pr" data-value="${e(b)}">Compare &amp; pull request</button></div>`;
    }

    // Pull requests, newest first
    const pulls = [...(remote.pulls || [])].reverse();
    if (pulls.length) {
      html += '<h3 class="gh-h">Pull requests</h3>';
      html += pulls.map(p => this._pull(git, slug, remote, p)).join('');
    }

    // Branches on GitHub
    html += '<h3 class="gh-h">Branches on GitHub</h3><ul class="gh-branches">';
    const names = Object.keys(remote.refs).sort((a, b) => (a === remote.head ? -1 : b === remote.head ? 1 : a.localeCompare(b)));
    for (const b of names) {
      const h = remote.refs[b];
      const c = git.objects[h];
      const local = state.refs[b];
      let sync;
      if (!local) sync = '<span class="gh-badge">only on GitHub</span>';
      else if (local === h) sync = '<span class="gh-badge ok">same as yours</span>';
      else {
        const ahead = git._count(h, local);
        const behind = git._count(local, h);
        const parts = [];
        if (ahead) parts.push(`you're ${ahead} ahead`);
        if (behind) parts.push(`${behind} new here`);
        sync = `<span class="gh-badge warn">${parts.join(', ')}</span>`;
      }
      html += `<li><div class="gh-branch-name">${e(b)}${b === remote.head ? ' <span class="gh-default">default</span>' : ''} ${sync}</div>
        <div class="gh-commit-line"><span class="gh-hash">${e(h)}</span> ${e(c.message)} <span class="gh-meta">· ${e(c.author.split(' <')[0])} · ${GitHubPanel.ago(c.date)}</span></div></li>`;
    }
    html += '</ul>';
    html += this._graph(state);
    this.el.innerHTML = html;
  }

  _pull(git, slug, remote, p) {
    const e = GitHubPanel.esc;
    const info = git.pullInfo(slug, p);
    const n = info.commits.length;
    const stateLabel = p.state === 'merged' ? 'Merged' : 'Open';
    let html = `<article class="gh-pr ${p.state}">
      <div class="gh-pr-head"><span class="gh-pr-state ${p.state}">${stateLabel}</span>
        <b>${e(p.title)}</b> <span class="gh-meta">#${p.id}</span></div>
      <div class="gh-meta">${e(p.author)} ${p.state === 'merged' ? 'merged' : 'wants to merge'} ${n} commit${n === 1 ? '' : 's'} into <code>${e(p.to)}</code> from <code>${e(p.from)}</code></div>`;

    if (info.files.length) {
      html += '<details class="gh-files"><summary>Files changed: ' + info.files.map(f => {
        const plus = f.diff.filter(d => d[0] === '+').length;
        const minus = f.diff.filter(d => d[0] === '-').length;
        return `${e(f.path)} <span class="plus">+${plus}</span> <span class="minus">−${minus}</span>`;
      }).join(', ') + '</summary>';
      for (const f of info.files) {
        html += `<div class="gh-diff-name">${e(f.path)}</div><pre class="gh-diff">` +
          f.diff.filter(d => d[0] !== ' ').map(([k, l]) => `<span class="${k === '+' ? 'plus' : 'minus'}">${k} ${e(l)}</span>`).join('\n') +
          '</pre>';
      }
      html += '</details>';
    }

    if (p.comments.length) {
      html += '<ul class="gh-comments">' + p.comments.map(c =>
        `<li><span class="gh-avatar" aria-hidden="true">${e(c.author[0].toUpperCase())}</span><div><b>${e(c.author)}</b><p>${e(c.text)}</p></div></li>`
      ).join('') + '</ul>';
    }

    if (p.state === 'open') {
      if (p.review === 'approved') html += '<div class="gh-review ok">✓ Sam approved these changes</div>';
      else if (p.review === 'changes') html += '<div class="gh-review warn">● Sam requested changes</div>';
      else html += '<div class="gh-review">Waiting for review</div>';
      html += info.mergeable
        ? `<button type="button" class="gh-btn gh-btn-green" data-act="merge-pr" data-value="${p.id}">Merge pull request</button>`
        : '<div class="gh-review warn">This branch has conflicts that must be resolved before it can be merged.</div>';
    } else if (remote.refs[p.from]) {
      html += `<div class="gh-merged-note">Pull request merged. The <code>${e(p.from)}</code> branch can be safely deleted.
        <button type="button" class="gh-btn" data-act="delete-branch" data-value="${e(p.from)}">Delete branch</button></div>`;
    }
    return html + '</article>';
  }

  // A small commit graph of this computer's repo (all branches)
  _graph(state) {
    const git = this.getFs().git;
    const repo = state.repo;
    const starts = [...Object.values(repo.refs), ...Object.values(repo.remoteRefs)];
    if (!starts.length) return '<h3 class="gh-h">Your commits</h3><p class="gh-meta">No commits yet.</p>';
    const all = git._history(starts);
    const commits = all.slice(0, 14);
    const lanes = [];
    const pos = {};
    commits.forEach((c, row) => {
      let col = lanes.indexOf(c.hash);
      if (col === -1) { col = lanes.indexOf(null); if (col === -1) col = lanes.length; }
      for (let k = 0; k < lanes.length; k++) if (k !== col && lanes[k] === c.hash) lanes[k] = null;
      pos[c.hash] = { row, col };
      lanes[col] = c.parents[0] || null;
      for (const p of c.parents.slice(1)) {
        if (!lanes.includes(p)) { let k = lanes.indexOf(null); if (k === -1) k = lanes.length; lanes[k] = p; }
      }
      while (lanes.length && lanes[lanes.length - 1] === null) lanes.pop();
    });
    const R = 30, LW = 18, X0 = 12;
    const width = X0 * 2 + LW * Math.max(0, ...Object.values(pos).map(p => p.col));
    const height = commits.length * R;
    const x = col => X0 + col * LW;
    const y = row => row * R + R / 2;
    const colours = ['#00ff41', '#ffb000', '#00e5ff', '#ff6ad5'];
    let lines = '';
    let dots = '';
    commits.forEach(c => {
      const a = pos[c.hash];
      c.parents.forEach((p, i) => {
        const b = pos[p] || { row: commits.length, col: i === 0 ? a.col : a.col + 1 };
        const colour = colours[(i === 0 ? a.col : b.col) % colours.length];
        const x1 = x(a.col), y1 = y(a.row), x2 = x(b.col), y2 = Math.min(y(b.row), height + R / 2);
        const d = x1 === x2 ? `M${x1} ${y1} L${x2} ${y2}` : `M${x1} ${y1} C${x1} ${y1 + R * 0.7} ${x2} ${y1 + R * 0.3} ${x2} ${y1 + R} L${x2} ${y2}`;
        lines += `<path d="${d}" stroke="${colour}" />`;
      });
      dots += `<circle cx="${x(a.col)}" cy="${y(a.row)}" r="${c.parents.length > 1 ? 6 : 5}" fill="#050505" stroke="${colours[a.col % colours.length]}" />`;
    });

    const deco = {};
    const add = (h, label, cls) => { if (h) (deco[h] = deco[h] || []).push({ label, cls }); };
    add(repo.refs[repo.head], `HEAD → ${repo.head}`, 'head');
    Object.entries(repo.refs).forEach(([b, h]) => { if (b !== repo.head) add(h, b, 'local'); });
    Object.entries(repo.remoteRefs).forEach(([b, h]) => add(h, b, 'remote'));
    if (!repo.refs[repo.head]) add(null);

    const e = GitHubPanel.esc;
    const rows = commits.map(c => `<li style="height:${R}px">${(deco[c.hash] || []).map(d => `<span class="gh-ref ${d.cls}">${e(d.label)}</span>`).join('')}
      <span class="gh-msg">${e(c.message)}</span></li>`).join('');
    const more = all.length > commits.length ? `<p class="gh-meta">…and ${all.length - commits.length} older commits</p>` : '';
    return `<h3 class="gh-h">Commit graph <span class="gh-meta">(your computer)</span></h3>
      <div class="gh-graph" role="img" aria-label="Commit graph with ${commits.length} commits">
        <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" aria-hidden="true"><g fill="none" stroke-width="2">${lines}</g><g stroke-width="2">${dots}</g></svg>
        <ul style="margin-left:${width + 6}px">${rows}</ul>
      </div>${more}
      <p class="gh-legend"><span class="gh-ref head">HEAD → branch</span> where you are · <span class="gh-ref local">branch</span> on your computer · <span class="gh-ref remote">origin/…</span> last seen on GitHub</p>`;
  }
}
