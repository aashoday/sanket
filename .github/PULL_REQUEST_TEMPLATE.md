<!--
PR title must start with a tag: [ENH] [BUG] [DOC] [MNT] [TST] [CHR]
One PR closes one issue. Keep the template headings; delete only the comments.
-->

#### Reference Issues/PRs
<!-- Closes #<issue number> -->

#### What does this implement/fix?
<!-- What changed and why, in a few sentences. -->

#### Does your contribution introduce a new dependency?
<!-- No, or name it and say why it is needed (runtime or dev only). -->

#### Security
<!-- Tick what this PR adds or changes, and say how it is protected. See docs/security.md. -->
- [ ] New table (row level security, grants and tests)
- [ ] New address (page, API route, or a server the browser connects to)
- [ ] New package
- [ ] Personal data (collected, stored or sent)
- [ ] None of these

#### How was this tested?
<!-- Commands you ran, or the tests you added. -->

#### Any other comments?
<!-- Behavior changes, trade-offs, follow-ups. Delete if none. -->

#### PR checklist
- [ ] Title has a tag and the PR links one issue
- [ ] `uv run pre-commit run --all-files` and `uv run pytest` pass locally
- [ ] `uv.lock` is updated if dependencies changed
- [ ] Docs updated if behavior or setup changed
