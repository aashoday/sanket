# Deploy

The web app is hosted on Vercel (Hobby plan): <https://sanket-ruby.vercel.app/>.
This is a staged release (issue #208).

## 1. Current scope

The maintainer checked these on the public address:

- `/about`, `/privacy`, `/limits`, `/credits`
- `/spike/capture` (the camera starts)
- `/spike/avatar`

Not part of this release yet:

- The ONNX and MediaPipe model demos. The model files are not in Git, and the build does not
  fetch them yet.
- Course content from Supabase. The content client (`web/lib/content/client.ts`) is merged, but
  no page uses it yet. The seed step (#207) comes first.
- A custom domain and analytics.

## 2. Project settings

Confirmed by the maintainer:

| Setting               | Value                                                       |
| --------------------- | ----------------------------------------------------------- |
| Production branch     | `main`                                                      |
| Root directory        | `web`                                                       |
| Framework             | Next.js, default build settings                             |
| Node.js               | 26 (required by `web/package.json`)                         |
| Environment variables | none                                                        |
| Git Fork Protection   | on                                                          |
| Deployment Protection | Standard Protection (production public, previews protected) |

## 3. Deploy

- A merge to `main` deploys to production.
- A pull request gets a preview. A pull request from a fork may need the maintainer's approval.

After a production deploy, check the camera on `/spike/capture` and the header:

```bash
curl -sI https://sanket-ruby.vercel.app/ | grep -i permissions-policy
```

Expected: `permissions-policy: camera=(self)`.

## 4. Environment variables

None are set now. When pages read from Supabase, add these two and deploy again (they are built
into the app at build time):

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

Never put a Supabase secret key or service role key in Vercel or in browser code. See
`docs/web/supabase.md`.

## 5. Roll back

Only the project owner can do this.

**Fast (Vercel).** Use Instant Rollback in the Vercel dashboard. On Hobby, you can go back only
to the previous production deployment. After a rollback, new merges may not go to the public
address until the rollback is undone or a new deployment is promoted. Guide:
<https://vercel.com/docs/deployments/rollback-production-deployment>.

**Lasting (Git).** Revert the bad commit in a new branch, open a pull request and merge it:

```bash
git switch main && git pull
git switch -c bug/<issue>-revert-<name>
git revert <commit>
git push -u origin HEAD
```

Do not rewrite the history of `main`.

## 6. Access

Aashoday (@aashoday) is the only person with access to the Vercel project. He manages
production, previews and keys.

## 7. Terms check

Checked on 2026-12-26.

- The [Terms of Service](https://vercel.com/legal/terms) limit Hobby to "personal or
  non-commercial" use. The
  [fair use guidelines](https://vercel.com/docs/limits/fair-use-guidelines) are worded more
  strictly: non-commercial, personal use only.
- Sanket is a free demo. It does not ask for donations, sponsorship or payments.
- The project owner considers Hobby appropriate for this release.
- Check again if any of this changes.

## 8. Browser requirements

- The camera works only on HTTPS. Vercel serves the site over HTTPS.
- COOP and COEP headers are not needed now: the ONNX worker uses one thread
  (`numThreads = 1`). Check again if this changes.

## 9. Model files (planned, not done yet)

- ONNX model: a GitHub Release asset, checked against its SHA-256 at build time.
- ONNX Runtime and MediaPipe WASM: copied from `node_modules` at build time.
- MediaPipe models: fixed versions, not `latest`.
- Size, cache headers, CORS and licence of each file are checked in that step.
