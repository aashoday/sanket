# Security guide and emergency plan

To report a problem, see [SECURITY.md](../SECURITY.md).

## 1. What we protect

| What | From whom | What protects it |
|---|---|---|
| Camera video of learners | Us and other sites | It stays on the device. `connect-src` in `web/lib/security-headers.ts` limits where the browser can connect. |
| Learner progress | Us | It is kept only in the learner's browser. |
| Lessons, signs and review status | Visitors and people not on the team | Row level security, grants and review functions in `web/supabase/migrations/`. Public sign-up is off. |
| Avatar files | People who are not maintainers | Storage policies. The files are public to read. Reviewed clips are locked (limits: `docs/web/supabase.md`, section 13). |
| Secret and service role keys | Everyone except the owner | Never in the repository, Vercel or browser code. A gitleaks scan checks for committed keys. |
| Code and releases | Unreviewed changes | Pull requests, code owner approval and the `ci-ok` gate. |
| Python, npm and Actions packages | Bad or vulnerable versions | Lock files, Dependabot with a 7 day wait, `uv audit`, `npm audit`, `npm audit signatures`, actions pinned to a commit. |

## 2. Who acts

- **Owner:** @aashoday. He manages Vercel and its keys.
- **Responder:** whoever sees the problem. Tell the owner at once, in private. Do not open a public
  issue with details. If the owner does not answer, tell another code owner (`.github/CODEOWNERS`).
- Write down the time and every action you take.

## 3. Emergencies

### 3.1 A stolen account

**Who acts:** the owner. If the owner's account is stolen, the owner starts account recovery with
GitHub, Vercel or Supabase, and the code owners stop merging.

1. Remove its access. For a Sanket team account, first write down its roles, then remove them in
   the Supabase SQL editor:
   `select is_maintainer, is_signer from public.team where user_id = '<user id>';`
   `update public.team set is_maintainer = false, is_signer = false where user_id = '<user id>';`
   For GitHub, remove the collaborator.
2. End its sessions and reset the password. In Supabase:
   `delete from auth.sessions where user_id = '<user id>';`
3. Check what it changed: `public.sign_review_log`, the content tables, the avatar files, recent
   commits, releases and deployments.
4. Check the avatar files again after 2 hours, and again the next day. A signed upload URL made
   before you removed the access works until it expires (`docs/web/supabase.md`, section 13), and an
   upload that started before then can finish later.

**Undo:** wait until the JWT expiry time of the project has passed since step 2. An access token
stays valid after we delete the session (locally for 1 hour: `jwt_expiry` in
`web/supabase/config.jsonc`). When the person controls the account again, set the old roles with
`update`. Do not insert a new row, because the account is still in `public.team`. Fix changed
content as in 3.3.

**Tell:** the account holder and the team. Tell signers if their approvals were affected.

### 3.2 A leaked key

**Who acts:** the owner.

1. Revoke the key and make a new one. Deleting it from Git is not enough.
2. Put the new value where it is used (`docs/web/supabase.md`, section 11) and deploy again.
3. If it was a secret or service role key, check `public.team`, the review log, the content and the
   avatar files.

**Undo:** an old key cannot come back. If the new one breaks the site, check the value in Vercel and
in the GitHub secrets, then deploy again.

**Tell:** the team. If data was read or changed, tell the people affected.

The publishable key is public by design. It alone is not an emergency.

### 3.3 A changed course

A lesson, sign or clip is wrong and nobody meant to change it.

**Who acts:** a maintainer finds it. The owner repairs it.

1. Treat the account that changed it as stolen (3.1) until you know more.
2. Save the current state (export the affected tables) and note what differs from
   `web/content/course.json`.
3. Restore the course from a good version of that file (`docs/web/supabase.md`, section 14).

**Undo:** run the seed again with the previous file. The seed does not restore the steps or the
regional note when they are empty in `course.json`, and now they are empty for all 40 signs. The
owner restores them by hand from a good copy. To make this copy, the owner exports the `signs` table
after each content change and keeps the file in a private place. Do not use the export from step 2,
because it already has the wrong values.

The seed does not restore clips or review status, and does not delete extra rows. Upload clips again,
ask a signer to review again, and remove extra rows by hand.

**Tell:** the team and the signers. If learners saw wrong signs, post a note on GitHub.

### 3.4 A bad package

**Who acts:** a maintainer. The owner rolls back production.

1. Stop merging Dependabot and dependency pull requests.
2. If it reached production, roll back (`docs/web/deploy.md`, section 5).
3. Pin the last good version, update the lock file and open a pull request.

If the package could read secrets during a build or in CI, also follow 3.2.

**Undo:** when a fixed version is out, remove the pin in a new pull request. Then undo the Vercel
rollback or promote a new deployment.

**Tell:** the team. Report the package to GitHub Advisories or the package registry.

### 3.5 Too much traffic

**Who acts:** the owner.

1. Check the Vercel and Supabase usage pages to see what is being requested.
2. A Vercel firewall rule already limits `/models`, `/wasm` and `/ort` to 600 requests in
   10 minutes for each IP address. If that is not enough, turn on Attack Mode, or block the source.
3. If Supabase traffic is the problem (avatar downloads), block the abuse there or pause the use of
   the avatar files. Ask Supabase support if needed.

**Undo:** turn off Attack Mode and the blocks when usage is normal.

**Tell:** the team. If the site is down, post a note on GitHub.

## 4. After an emergency

Within a week, write what happened, what was unclear and what to change. Blame no one. Keep private
details out of public issues.

## 5. Practice record

| Date | Case | People | What was unclear | Fix |
|---|---|---|---|---|
