# Contributing to Sanket

## Setup

You need [uv](https://docs.astral.sh/uv/) and Git. uv installs the pinned Python version
(`.python-version`) and all dependencies from `uv.lock`, so everyone gets the same environment.

```bash
git clone https://github.com/aashoday/sanket.git
cd sanket
uv sync                        # create .venv and install locked dependencies
uv run pre-commit install      # run checks automatically on every commit
```

## Everyday commands

```bash
uv run pytest                          # tests
uv run pytest --cov                    # tests with coverage
uv run pytest -m "not slow"            # skip slow tests
uv run ruff check . --fix              # lint
uv run ruff format .                   # format
uv run mypy                            # type check
uv run pre-commit run --all-files      # everything pre-commit runs
```

## CI checks

Every PR runs these jobs. The `ci-ok` job passes only when all the others pass.

| Job | What it checks | Run it locally |
|---|---|---|
| `lint` | Ruff lint and format | `uv run ruff check .` and `uv run ruff format --check .` |
| `pre-commit` | All pre-commit hooks | `uv run pre-commit run --all-files` |
| `typecheck` | mypy | `uv run mypy` |
| `workflows` | zizmor audit of the workflow files | `uvx zizmor .github/workflows/` |
| `test` | pytest on Python 3.11 and 3.12, coverage of at least 92% | `uv run pytest --cov --cov-fail-under=92` |
| `test-extra` | pytest on macOS and Windows (Python 3.12) and Ubuntu (Python 3.13) | `uv run pytest` |
| `package` | Builds the sdist and wheel, rejects data or checkpoint files, installs both | `uv build` |
| `ci-ok` | All the jobs above succeeded | none |

Two more checks run beside CI. `pr-title` runs on every PR (see "Titles"). The `Security`
workflow audits the locked dependencies. On a PR it runs only when the PR changes `uv.lock`,
`pyproject.toml` or the workflow itself, so a docs-only PR will not show it. It also runs every
Monday. Pre-commit can be skipped with `--no-verify`, CI cannot.

## Workflow

1. **Open an issue first.** Every change starts as an issue with a tagged title (see below).
2. **Branch from an up-to-date `main`.**
   ```bash
   git switch main && git pull
   git switch -c <type>/<issue-number>-<short-name>   # e.g. chr/12-dependabot
   ```
   `<type>` is the lowercase tag: `enh`, `bug`, `doc`, `mnt`, `tst` or `chr`.
3. **One issue per pull request.** Keep the PR to what the issue describes. Anything else
   gets its own issue.
4. **Open a PR** and fill in the template. Put `Closes #<issue number>` under
   "Reference Issues/PRs".
5. **CI and review must pass.** `main` is protected: no direct pushes, the `ci-ok`
   check must succeed and be up to date, and a code owner other than the author must approve
   (see `.github/CODEOWNERS`).
6. **Squash and merge.** The PR title becomes the commit message on `main`, and the branch is
   deleted automatically.
7. Then `git switch main && git pull`, and delete your local branch with `git branch -d <branch>`.

## Titles

Issue and PR titles start with a tag. The `pr-title` check fails a PR whose title does not
start with one of them, followed by a space and a summary (for example `[DOC] Fix a typo`):

| Tag | Use for |
|---|---|
| `[ENH]` | New feature or improvement |
| `[BUG]` | Fix for something broken |
| `[DOC]` | Documentation only |
| `[MNT]` | Upkeep of existing code (refactors, cleanups) |
| `[TST]` | Work that is only about tests |
| `[CHR]` | Tooling, CI, repo settings, dependencies |

## Dependencies

Add them through uv so `pyproject.toml` and `uv.lock` change together, and commit both:

```bash
uv add <package>             # runtime dependency
uv add --dev <package>       # development-only dependency
```

Keep the dependency list small, and say in the PR why a new one is needed.
CI fails if `uv.lock` is out of date.

Dependabot opens weekly PRs for Python dependencies and GitHub Actions. These are the one
exception to "open an issue first". Review them like any other PR and merge once CI passes
and a code owner has approved.

## Tests

- Put tests in `tests/`, named `test_*.py`.
- Tests must run on a laptop CPU with no network access. They must not need private datasets,
  model downloads, external APIs or a GPU. Use small synthetic data.
- Mark slow tests with `@pytest.mark.slow` and multi-component tests with
  `@pytest.mark.integration`. Unregistered markers fail the run.

## License

By contributing, you agree that your contribution is licensed under AGPL-3.0-only, the
license of the project (see `LICENSE`). Avatars and sign clips are different: they are under
CC BY 4.0 (see `docs/web/avatar-licence.md`).

## Data, models and secrets

Never commit datasets, landmarks, model checkpoints, videos or credentials. Do not paste tokens
or private data into issues, PRs or logs.

The `block-data-files` pre-commit hook enforces this. It fails for any file under `data/` and
for files named `*.npz`, `*.pt`, `*.pth`, `*.ckpt`, `*.safetensors`, `*.mov`, `*.mp4` or `*.zip`
(any letter case). CI runs it on every PR. Small result files, such as the JSON summaries in
`docs/results/`, are allowed.

## Releases

The version lives only in `pyproject.toml`. Each release has a milestone.

1. Open a release issue and PR that sets the version, runs `uv lock` and updates `CHANGELOG.md`.
2. After the merge, check that CI is green on `main`.
3. On GitHub, draft a new release with a new tag `v<version>` on `main`, paste the changelog
   section as the notes and publish.
4. Close the milestone.
