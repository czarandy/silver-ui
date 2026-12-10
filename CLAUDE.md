silver-ui is a React component library, built with [Panda CSS](https://panda-css.com/).

Work on all issues in a new separate worktree, under `.worktrees/<branch-name>` in the repo root.
Run `pnpm install` in a new worktree before your first commit.
Ensure all additions/changes have added tests.
Ensure any new UI features are covered in storybook examples.
Before submitting a PR, run a blind subagent reviewer and present the findings to the human, asking whether to apply or skip each. Instruct the reviewer to weigh simplification heavily (KISS).
Submit a PR when complete.
Run `pnpm clean-worktrees` from the main checkout to remove worktrees and branches once their PRs merge.

We always use Temporal, not Date.
Use panda cva or sva recipes when appropriate rather than inline css calls.

We do not support i18n or RTL so no need to concern with those.
