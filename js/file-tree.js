// ============================================
// Files panel: the folders and files, like a Finder window that updates as you type
// ============================================

class FileTreePanel {
  constructor(el, getFs) {
    this.el = el;
    this.getFs = getFs;
    this.known = null; // paths seen at the last render, to mark what is new
  }

  static esc(text) {
    return String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  render() {
    const fs = this.getFs();
    const e = FileTreePanel.esc;
    const here = fs.getPathString();
    const seen = new Set();
    const first = this.known === null;

    const item = (node, path) => {
      seen.add(path);
      const isDir = node.type === 'dir';
      const isHere = path === here;
      const isNew = !first && !this.known.has(path);
      const cls = ['ft-item', isDir ? 'ft-dir' : 'ft-file', isHere ? 'ft-here' : '', isNew ? 'ft-new' : ''].filter(Boolean).join(' ');
      let html = `<li class="${cls}"${isHere ? ' aria-current="location"' : ''}><span class="ft-name"><span class="ft-icon" aria-hidden="true">${isDir ? '▸' : '·'}</span>${e(node.name)}${isDir ? '/' : ''}</span>`;
      if (isHere) html += ' <span class="ft-you">◀ you are here</span>';
      if (isNew) html += ' <span class="ft-badge">new</span>';
      if (isDir) {
        const kids = Object.values(node.children).sort((a, b) => a.name.localeCompare(b.name));
        if (kids.length) html += `<ul>${kids.map(k => item(k, `${path}/${k.name}`)).join('')}</ul>`;
      }
      return html + '</li>';
    };

    const tree = item(fs.tree, '~');
    this.known = seen;
    this.el.innerHTML = `
      <div class="ft-top">Your files <span class="ft-path">${e(fs.pwd())}</span></div>
      <p class="ft-note">Like a Finder window. It changes as you type.</p>
      <ul class="ft-tree" aria-label="Folders and files">${tree}</ul>
      <p class="ft-legend"><span class="ft-dir-key">name/</span> folder · <span class="ft-file-key">name</span> file</p>`;
  }
}
