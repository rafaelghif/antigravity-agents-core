const path = require('node:path');

const absolute = (value) => typeof value === 'string' && path.isAbsolute(value);

function mountedRoots(event) {
  return Array.isArray(event?.workspacePaths) ? event.workspacePaths.slice(0, 32).filter(absolute) : [];
}

function contains(root, target) {
  const rel = path.relative(root, target);
  return !path.isAbsolute(rel) && rel !== '..' && !rel.startsWith(`..${path.sep}`);
}

function workspaceFor(event, file) {
  const roots = mountedRoots(event);
  const target = absolute(file) ? file : event?.cwd;
  let closest;
  if (absolute(target)) {
    for (const root of roots) {
      if (contains(root, target) && (!closest || contains(closest, root))) closest = root;
    }
  }
  return closest ?? roots[0] ?? (absolute(event?.cwd) ? event.cwd : process.cwd());
}

module.exports = { mountedRoots, contains, workspaceFor };
