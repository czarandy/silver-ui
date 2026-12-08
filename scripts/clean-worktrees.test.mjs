import {execFileSync} from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
import {afterEach, beforeEach, describe, expect, it} from 'vitest';

const scriptsDir = dirname(fileURLToPath(import.meta.url));
const SCRIPT = join(scriptsDir, 'clean-worktrees.sh');

let root; // temp dir holding the fake remote, the clone and the gh stub
let clone;
let stubDir;
let mergedFile; // "branch oid" lines: the merged PRs the fake gh reports

/**
 * A fake `gh`: `auth status` succeeds unless GH_SIGNED_OUT is set, and
 * `pr list --head <branch> --state merged` prints the head commits listed for
 * that branch in $GH_MERGED.
 */
const GH_STUB = `#!/usr/bin/env bash
set -uo pipefail
if [ "$1" = auth ]; then
  [ -z "\${GH_SIGNED_OUT:-}" ]
  exit
fi
if [ "$1 $2" = "pr list" ]; then
  while [ $# -gt 0 ]; do
    [ "$1" = --head ] && head="$2"
    shift
  done
  awk -v b="$head" '$1 == b { print $2 }' "$GH_MERGED"
  exit 0
fi
exit 1
`;

function git(cwd, ...args) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

let commits = 0;
function commit(cwd, message = `change ${++commits}`) {
  writeFileSync(join(cwd, `${message.replaceAll(' ', '-')}.txt`), message);
  git(cwd, 'add', '-A');
  git(cwd, 'commit', '--quiet', '-m', message);
  return git(cwd, 'rev-parse', 'HEAD');
}

/** A worktree under .worktrees/ on a new branch with one commit of its own. */
function addWorktree(branch) {
  const path = join(clone, '.worktrees', branch.replaceAll('/', '-'));
  git(clone, 'worktree', 'add', '--quiet', '-b', branch, path, 'main');
  commit(path);
  return path;
}

/**
 * Push the branch and squash-merge it into origin/main, the way GitHub does:
 * the branch's own commits never become ancestors of main.
 */
function squashMerge(branch) {
  git(clone, 'push', '--quiet', 'origin', branch);
  const tip = git(clone, 'rev-parse', branch);
  const other = join(root, `merge-${commits++}`);
  git(root, 'clone', '--quiet', join(root, 'remote.git'), other);
  git(other, 'config', 'user.email', 'test@example.com');
  git(other, 'config', 'user.name', 'Test');
  git(other, 'merge', '--squash', '--quiet', `origin/${branch}`);
  git(other, 'commit', '--quiet', '-m', `Squash ${branch}`);
  git(other, 'push', '--quiet', 'origin', 'main');
  git(other, 'push', '--quiet', 'origin', '--delete', branch);
  writeFileSync(mergedFile, `${branch} ${tip}\n`, {flag: 'a'});
}

/** Run the script with `input` on stdin; never throws. */
function clean({cwd = clone, input = '', env = {}} = {}) {
  try {
    const output = execFileSync('bash', [SCRIPT], {
      cwd,
      input,
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
      env: {
        ...process.env,
        PATH: `${stubDir}:${process.env.PATH}`,
        GH_MERGED: mergedFile,
        ...env,
      },
    });
    return {status: 0, output};
  } catch (error) {
    return {
      status: error.status,
      output: `${error.stdout ?? ''}${error.stderr ?? ''}`,
    };
  }
}

const branches = () =>
  git(clone, 'for-each-ref', '--format=%(refname:short)', 'refs/heads')
    .split('\n')
    .filter(Boolean);

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'clean-worktrees-'));
  const remote = join(root, 'remote.git');
  clone = join(root, 'clone');
  stubDir = join(root, 'bin');
  mergedFile = join(root, 'merged.txt');

  git(root, 'init', '--quiet', '--bare', '--initial-branch=main', remote);
  git(root, 'clone', '--quiet', remote, clone);
  git(clone, 'config', 'user.email', 'test@example.com');
  git(clone, 'config', 'user.name', 'Test');
  commit(clone, 'initial');
  git(clone, 'push', '--quiet', '-u', 'origin', 'main');

  mkdirSync(stubDir);
  writeFileSync(join(stubDir, 'gh'), GH_STUB);
  chmodSync(join(stubDir, 'gh'), 0o755);
  writeFileSync(mergedFile, '');
});

afterEach(() => {
  rmSync(root, {recursive: true, force: true});
});

describe('clean-worktrees.sh', () => {
  it('removes a squash-merged worktree and its branch without asking', () => {
    const path = addWorktree('feature/done');
    squashMerge('feature/done');

    const {status, output} = clean();

    expect(status).toBe(0);
    expect(output).not.toMatch(/Remove it\?/);
    expect(output).toMatch(/Removed feature\/done/);
    expect(existsSync(path)).toBe(false);
    expect(branches()).toEqual(['main']);
  });

  it('removes a branch already contained in origin/main without asking gh', () => {
    const path = addWorktree('fast-forwarded');
    git(clone, 'push', '--quiet', 'origin', 'fast-forwarded:main');

    const {status, output} = clean({env: {GH_SIGNED_OUT: '1'}});

    expect(status).toBe(0);
    expect(output).not.toMatch(/Remove it\?/);
    expect(existsSync(path)).toBe(false);
    expect(branches()).toEqual(['main']);
  });

  it('keeps an unmerged worktree when the prompt is declined', () => {
    const path = addWorktree('wip');

    const {status, output} = clean({input: 'n\n'});

    expect(status).toBe(0);
    expect(output).toMatch(
      /wip \(\.worktrees\/wip\)\n\s+not merged, 1 commit not on origin/,
    );
    expect(output).toMatch(/Kept wip/);
    expect(existsSync(path)).toBe(true);
    expect(branches()).toEqual(['main', 'wip']);
  });

  it('removes an unmerged worktree when the prompt is accepted', () => {
    const path = addWorktree('wip');

    const {status, output} = clean({input: 'y\n'});

    expect(status).toBe(0);
    expect(output).toMatch(/Removed wip/);
    expect(existsSync(path)).toBe(false);
    expect(branches()).toEqual(['main']);
  });

  it('keeps everything it asks about when stdin has no answer', () => {
    const path = addWorktree('wip');

    const {status, output} = clean({input: ''});

    expect(status).toBe(0);
    expect(output).toMatch(/Kept wip/);
    expect(existsSync(path)).toBe(true);
  });

  it('asks before discarding uncommitted changes in a merged worktree', () => {
    const path = addWorktree('done');
    squashMerge('done');
    writeFileSync(join(path, 'scratch.txt'), 'unsaved');

    const declined = clean({input: 'n\n'});
    expect(declined.output).toMatch(/PR merged, but 1 uncommitted change/);
    expect(existsSync(path)).toBe(true);

    const accepted = clean({input: 'y\n'});
    expect(accepted.status).toBe(0);
    expect(existsSync(path)).toBe(false);
    expect(branches()).toEqual(['main']);
  });

  it('asks before discarding uncommitted work in a fresh worktree', () => {
    const path = join(clone, '.worktrees', 'fresh');
    git(clone, 'worktree', 'add', '--quiet', '-b', 'fresh', path, 'main');
    writeFileSync(join(path, 'started.txt'), 'in progress');

    const {output} = clean({input: 'n\n'});

    expect(output).toMatch(
      /fresh .*\n\s+already in origin\/main, but 1 uncommitted change/,
    );
    expect(existsSync(path)).toBe(true);
  });

  it('asks when a merged branch name carries new commits', () => {
    const path = addWorktree('reused');
    squashMerge('reused');
    commit(path);

    const {output} = clean({input: 'n\n'});

    // GitHub deleted the merged head, so the squashed commit counts as unpushed too.
    expect(output).toMatch(/reused .*\n\s+not merged, 2 commits not on origin/);
    expect(existsSync(path)).toBe(true);
  });

  it('asks about squash-merged branches when gh is signed out', () => {
    const path = addWorktree('done');
    squashMerge('done');

    const {output} = clean({input: 'n\n', env: {GH_SIGNED_OUT: '1'}});

    expect(output).toMatch(/GitHub CLI unavailable/);
    expect(output).toMatch(/done .*\n\s+not merged/);
    expect(existsSync(path)).toBe(true);
  });

  it('handles branches that have no worktree', () => {
    git(clone, 'branch', 'merged-elsewhere');
    git(clone, 'checkout', '--quiet', '-b', 'local-only');
    commit(clone);
    git(clone, 'checkout', '--quiet', 'main');

    const {status, output} = clean({input: 'y\n'});

    expect(status).toBe(0);
    expect(output).toMatch(/Removed merged-elsewhere/);
    expect(output).toMatch(/local-only\n\s+not merged, 1 commit not on origin/);
    expect(branches()).toEqual(['main']);
  });

  it('asks about a detached worktree', () => {
    const path = join(clone, '.worktrees', 'detached');
    git(clone, 'worktree', 'add', '--quiet', '--detach', path, 'main');
    commit(path);

    const {status, output} = clean({input: 'y\n'});

    expect(status).toBe(0);
    expect(output).toMatch(/detached HEAD \(\.worktrees\/detached\)/);
    expect(existsSync(path)).toBe(false);
  });

  it('never touches the main checkout or its branch', () => {
    git(clone, 'checkout', '--quiet', '-b', 'checked-out');
    commit(clone);

    const {status, output} = clean();

    expect(status).toBe(0);
    expect(output).not.toMatch(/checked-out/);
    expect(branches()).toEqual(['checked-out', 'main']);
  });

  it('skips the worktree it is run from but cleans the rest', () => {
    const here = addWorktree('here');
    const other = addWorktree('other');
    squashMerge('here');
    squashMerge('other');

    const {status, output} = clean({cwd: here});

    expect(status).toBe(0);
    expect(output).toMatch(
      /Skipping \.worktrees\/here: you are running from it/,
    );
    expect(existsSync(here)).toBe(true);
    expect(existsSync(other)).toBe(false);
    expect(branches()).toEqual(['here', 'main']);
  });
});
