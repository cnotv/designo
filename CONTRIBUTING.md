# Contributing

Read [AGENTS.md](AGENTS.md) for the checks, the branch and pull request rules.

By sending a contribution you agree that it is licensed under the
[GNU Affero General Public License v3.0 or later](LICENSE), like the rest of Designo, and that you
have the right to license it so. Add `Signed-off-by: Your Name <you@example.com>` to your commits
(`git commit -s`) to say so.

## Security checks

`pnpm lint:check` includes `eslint-plugin-security`, which warns on unsafe regular expressions,
timing-unsafe comparisons and similar patterns. `pnpm audit:check` fails on any high or critical
advisory in the production dependencies, and the tests workflow runs it on every pull request. To
fix a finding, update the dependency; when the parent package has not released a fix yet, add a
pnpm override in `pnpm-workspace.yaml` with the advisory id and when to remove it.
