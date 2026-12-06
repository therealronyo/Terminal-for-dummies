// ============================================
// "Did you mean...?" helpers for typos
// ============================================

// Edit distance that counts a swapped pair of letters ("sl" for "ls") as one typo.
function editDistance(a, b) {
  const d = [];
  for (let i = 0; i <= a.length; i++) d.push([i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
}

// The option closest to a mistyped word, or null if none is close enough.
// Case is ignored, so "documents" finds "Documents".
function closestWord(word, options) {
  const w = String(word).toLowerCase();
  if (!w) return null;
  const max = w.length <= 3 ? 1 : 2;
  let best = null;
  let bestDist = Infinity;
  for (const option of options) {
    const dist = editDistance(w, String(option).toLowerCase());
    if (dist < bestDist) { best = option; bestDist = dist; }
  }
  return bestDist <= max ? best : null;
}

// Commands people bring from Windows (or guess), and what to type here instead
const COMMAND_ALIASES = {
  dir: 'ls', cls: 'clear', copy: 'cp', move: 'mv', del: 'rm', erase: 'rm',
  type: 'cat', md: 'mkdir', rd: 'rm -r', rmdir: 'rm -r', ren: 'mv', rename: 'mv',
  where: 'pwd', list: 'ls', open: 'cat', show: 'cat', remove: 'rm', delete: 'rm', quit: 'exit',
};
