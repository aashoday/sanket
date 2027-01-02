# Browser security rules

Each page tells the browser what it may load and do. If an attacker gets a script or a form into a
page, these rules stop much of the damage. This matters most for the maintainer area, because the
session is in the browser.

The rules are in `web/lib/security-headers.ts`. `web/next.config.ts` puts them on every page and
file. The tests are in `web/lib/security-headers.test.ts`.

## The headers

| Header | What it does |
|---|---|
| `Content-Security-Policy` | the policy below: what a page may load, run and send |
| `X-Frame-Options: DENY` | another site cannot show our pages in a frame |
| `X-Content-Type-Options: nosniff` | the browser does not guess the type of a file |
| `Referrer-Policy: strict-origin-when-cross-origin` | another site sees only our domain, not the page |
| `Permissions-Policy: camera=(self)` | only our own pages can ask for the camera |
| `X-Robots-Tag: noindex, nofollow` | only on `/maintainer`: search engines do not list it |

## The policy

| Rule | Value | Why |
|---|---|---|
| `default-src` | `'self'` | everything without its own rule comes from this site |
| `script-src` | `'self' 'unsafe-inline' 'wasm-unsafe-eval'` | see below |
| `script-src-attr` | `'none'` | no script in an attribute, such as `<img onerror="...">` |
| `style-src` | `'self' 'unsafe-inline'` | React writes `style="..."` into the pages |
| `img-src` | `'self' blob:` | `blob:` is a picture inside an avatar file |
| `font-src` | `'self'` | Next.js copies the fonts to this site |
| `connect-src` | `'self' blob:` and our Supabase project | the Privacy page depends on it |
| `worker-src` | `'self'` | Practice finds the hands and checks the sign in workers |
| `object-src` | `'none'` | no plugins |
| `base-uri` | `'self'` | nobody can change where our links go |
| `form-action` | `'self'` | a false form cannot send a password to another site |
| `frame-ancestors` | `'none'` | the same as `X-Frame-Options`, for new browsers |

`npm run dev` also gets two more, and the real site never gets them:

- `'unsafe-eval'` in `script-src`, because React needs it to show its errors.
- `media-src 'self' blob:`, because the test pages in `/spike` play a video file that you choose.
  Practice does not need it: the camera uses `srcObject`.

## Why `script-src` has `'unsafe-inline'`

Next.js writes 13 or more small scripts into each page. They hold the data of the page. We tried
or looked at each way to allow only those:

| Way | Result |
|---|---|
| Only `'self'` | The browser refused all 13 scripts of `/maintainer`, and the page did not start. |
| Hashes in the header | The scripts are different on each page, and they change when the site makes a page again (each hour). The header is fixed at the build, so the hashes would be wrong. |
| SRI (`experimental.sri` of Next.js) | It adds a hash to some script files. The small scripts got none, so `'unsafe-inline'` was still needed. |
| Nonces | They need a new page for each visit. Then the pages are not static. |

A browser ignores `'unsafe-inline'` when the rule also has a hash or a nonce, so we cannot mix them.

What is left: a full `<script>` that an attacker gets into the HTML from our server would run.
React writes the course text as text, not as HTML, so do not use `dangerouslySetInnerHTML` with
text from the database.

The policy still stops a script from another site, a script in an attribute, `eval`, and sending
data with `fetch` to another site.

## `eval` and zod

Zod tries `eval` once on each page to see if it can be faster. It works without it, but the browser
reports an error. `web/lib/zod.ts` turns that off, so import `z` from there. A test checks it.

## How to check

The browser blocks what the policy does not allow, so a wrong rule can break a page. For a big
change, first send the new policy as `Content-Security-Policy-Report-Only`: then the browser only
writes errors in its console.

After a change to the rules, open the site and look at the console of the browser. There must be no
line with "Content Security Policy" in Chrome, Firefox and Safari, with two exceptions:

- **In Practice:** about once a minute, the browser refuses
  `https://odml.pa.googleapis.com/v1/log`. That is right. It is the usage data that MediaPipe
  tries to send to Google, and the Privacy page says that we stop it. Never allow this address.
- **Only on a preview:** the browser refuses the Vercel toolbar, because it comes from
  `vercel.live`. That is not an error of our site.

Check these:

- [ ] `/`, "Show me a sign", and the other pages of the menu and the footer
- [ ] A lesson: the avatar plays, and an answer can be checked
- [ ] `/practice/hello`: the camera starts, and Sanket gives a result
- [ ] The themes: Light and Dark, also after a reload, and the theme of the device before a choice
- [ ] `/progress`: save a copy and load it
- [ ] `/maintainer`: sign in, open a sign, sign out

The headers of the real site: `curl -sI https://www.learnsanket.in/maintainer`
