# Deploy

The web app is hosted on Vercel (Hobby plan): <https://www.learnsanket.in/>.
This is a staged release (issue #208).

## 1. Current scope

The maintainer checked these on the public address:

- `/about`, `/privacy`, `/limits`, `/credits`
- `/practice/hello` (the camera starts)

Not part of this release yet: analytics.

`learnsanket.in` sends people to `www.learnsanket.in`. The first address,
`sanket-ruby.vercel.app`, still opens the site.

## 2. Project settings

Confirmed by the maintainer:

| Setting               | Value                                                       |
| --------------------- | ----------------------------------------------------------- |
| Production branch     | `main`                                                      |
| Root directory        | `web`                                                       |
| Framework             | Next.js, default build settings                             |
| Node.js               | 26 (required by `web/package.json`)                         |
| Install command       | `npm ci` (set in `web/vercel.json`)                         |
| Environment variables | the two public Supabase values (section 4)                  |
| Git Fork Protection   | on                                                          |
| Deployment Protection | Standard Protection (production public, previews protected) |

## 3. Deploy

- A merge to `main` deploys to production.
- The `/dev` and `/spike` pages (`page.dev.tsx`) exist only in `npm run dev`.
- A pull request gets a preview. A pull request from a fork may need the maintainer's approval.

After a production deploy, check the camera on `/practice/hello` and the header:

```bash
curl -sI https://www.learnsanket.in/ | grep -i permissions-policy
```

Expected: `permissions-policy: camera=(self)`.

The other security headers, and how to check them, are in
[security-headers.md](security-headers.md).

## 4. Environment variables

These two are set. They are built into the app at build time, so deploy again after a change:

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

## 9. The files of the sign checker

Practice needs 7 files that are not in Git. `web/scripts/checker-files.mjs` puts them in
`web/public/` before each build on Vercel (`build` in `web/package.json`). The list, with the
size and the SHA-256 of each file, is `web/lib/practice/checker-files.json`.

| Files                                                | From                             | Licence                                 |
| ---------------------------------------------------- | -------------------------------- | --------------------------------------- |
| `pose_landmarker_lite.task`, `hand_landmarker.task`  | Google, version 1 (not `latest`) | Apache 2.0                              |
| `transformer-frame-step6-seed2.onnx`, our sign model | the GitHub release `web-files-1` | AGPL-3.0, credit to INCLUDE (CC BY 4.0) |
| MediaPipe runtime (`wasm/`)                          | `node_modules`                   | Apache 2.0                              |
| ONNX Runtime (`ort/`)                                | `node_modules`                   | MIT                                     |

- All files come from our own address, so CORS is not needed.
- If a file does not arrive, or its SHA-256 is different, the build stops. Vercel then keeps the
  last good site.
- Files are in versioned folders (`lib/practice/address.mjs`) and cached for one year. A changed
  file gets a new address.
- On your computer, `npm run checker-files` gets the same files. A build there does not need them:
  without them, Practice says that the camera check is not ready.

**Avatar models:** 5 files from the release `avatars-1` (`lib/avatar/avatar-files.json`).

**A new avatar model:** attach the file to a new release (`avatars-2`), change `from`,
`bytes` and `sha256` in `avatar-files.json`, and deploy. Never replace a file in an old release.

**A new sign model:** make the ONNX file (`onnx.md`), attach it to a new release (`web-files-2`),
and change `from`, `bytes` and `sha256` in the list. Never replace a file in an old release.

**An update of MediaPipe or ONNX Runtime:** a test fails until the list has the new sizes and
SHA-256 values.

## 10. Usage limits

**Rate limit:** the Firewall rule "Limit large files". Path `^/(models|wasm|ort)/`, each IP
address, fixed window, 600 requests in 600 seconds, answer 429. Vercel counts each region
separately. It limits requests, not bytes.

**Weekly check (project owner):** the usage pages of Vercel and Supabase. Vercel sends usage
notices by itself (only Pro can change when), and Supabase writes only after a limit is passed.

- At 50% of a monthly limit: find the cause, and decide about a paid plan.
- At 80%: tighten the rate limit. If it is an attack, use Attack Mode.

**Paid plan:** not now. Decide again at 50%, or before a large promotion.

**Attack Mode:** Vercel project, Firewall, ⋯ menu, Enable Attack Mode. Visitors must pass a
check while it is on.
