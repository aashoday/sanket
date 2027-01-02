# Sanket web app

## Requirements

Node.js 26 (see `.nvmrc`).

## Install

```bash
npm ci
```

## Run

```bash
npm run dev
```

Open <http://localhost:3000>. Pages: `/`, `/learn`, `/practice`.

## Sign model (ONNX)

The sign model and the ONNX Runtime files are not in git. Make the model first, as in
`docs/web/onnx.md` (it is written to `data/include50/onnx/`), then run this in `web/`:

    mkdir -p public/models public/ort
    cp ../data/include50/onnx/transformer-frame-step6-seed2.onnx public/models/
    cp node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.{wasm,mjs} public/ort/

`lib/classifier.ts` packs a normalised video into the model inputs and gives the scores
and the top 5 signs. `lib/classifier-client.ts` runs it in a Web Worker
(`lib/classifier.worker.ts`). The test page `/spike/onnx` checks the model on the golden
vectors and times it (see `docs/web/onnx-browser.md`). `lib/classes.json` holds the 262
sign names, in the order of the scores. It is the `classes` list of `onnx-golden.json`,
and a test checks that the two match.

## Practice

Practice needs the sign model above and the MediaPipe files. Without them the site still
builds, and Practice says that the camera check is not ready yet. This gets all of them and checks
their SHA-256 (`docs/web/deploy.md`, section 9):

```bash
npm run checker-files
```

Then start the site again: `next.config.ts` looks for the files only at the start.

- `lib/capture/` runs the camera and picks 15 frames of a 3-second recording.
- `lib/practice/checker.ts` finds the hands and body in the frames
  (`lib/landmarker.worker.ts`), asks the model, and uses the rule in `lib/practice/rule.ts`.
- `lib/practice/controller.ts` holds the steps of the screen, from the camera to the result.
- The test page `/spike/practice` gives videos to the checker and counts the results
  (`docs/web/practice-rule.md`).

The header `Content-Security-Policy: connect-src` in `lib/security-headers.ts` stops the usage data
that MediaPipe sends to Google. The Privacy page depends on it. It allows this site and our
Supabase project, which holds the avatar files. If browser code must call another server, add
only that server to the header.

The other browser rules are in the same file. `docs/web/security-headers.md` says why each one is
there and how to check them. Import `z` from `@/lib/zod`, not from `zod`.

## Avatar

`components/avatar/avatar-player.tsx` shows one sign. It loads three.js only when it is on the
page. `lib/avatar/` holds its parts: the state, the addresses and the 3D scene.

```tsx
<div className="h-100">
  <AvatarPlayer label="The sign for Hello" model={modelUrl("noor")} clip={clipUrl("hello", 1)} />
</div>
```

- The player fills its parent, so the parent must have a height.
- `label` is read out by screen readers. In an exercise, do not put the answer in it.
- `loop`, `speed` and `view` are props. `play()`, `pause()` and `restart()` are on the `ref`.
- `onEnd` is called each time the clip comes to its end.

The player adds 204 KB of compressed JavaScript (three.js and the glTF loader). It loads after the
page, and only on pages with a player. The Noor model is 1.3 MB (0.8 MB compressed), and the browser
keeps it for the next sign. On an Apple M5 laptop, four players at once ran at 60 frames per second.

`components/avatar/sign-clip.tsx` is the player with its buttons (Replay, Repeat, 0.5×, View). Use
it in a lesson. It needs the `ProgressProvider`, because it counts the half-speed watches and the
views for the badges (`lib/avatar/watch.ts`). It does not show the word of the sign.

The avatar files are not in git (`docs/web/avatar-licence.md`). To try the player, get them from a maintainer, put
them in `public/avatar/model/` and `public/avatar/clips/`, and open `/spike/player`.

## Test and check

```bash
npm run test
npm run lint
npm run typecheck
npm run format:check
npm run build
```

## Link previews and search engines

`app/opengraph-image.tsx` draws the picture of a shared link when the site is built.
`app/sitemap.ts` and `app/robots.ts` make `/sitemap.xml` and `/robots.txt`. A new public page
needs a `title` and a `description`, and a line in the sitemap. The address of the site is in
`lib/site.ts`.

## Golden vectors

`lib/fixtures/` holds JSON files written by the Python scripts. The tests check that the
web code gives the same results as Python on them. Do not edit them by hand: run the
script again from the repository root.

| File                        | Made by                                                    | Used by                     |
| --------------------------- | ---------------------------------------------------------- | --------------------------- |
| `normalize-golden.json`     | `scripts/make_normalize_golden.py`                         | `lib/normalize.test.ts`     |
| `onnx-golden.json`          | `scripts/export_onnx.py --golden` (see `docs/web/onnx.md`) | `lib/classifier.test.ts`    |
| `practice-rule-golden.json` | `scripts/calibrate_not_sure.py`                            | `lib/practice/rule.test.ts` |

`normalize-golden.json` holds 5 validation videos, cut to their first 8 frames: the raw
landmarks (6 decimals), the mask and the output of Python `normalize`. With 12 frames, as
in `onnx-golden.json`, the file would be over the 200 KB limit. To make it again, run
this from the repository root:

    uv run python scripts/make_normalize_golden.py

## CI

Every pull request runs the `web` job in `.github/workflows/ci.yml`. It has no path filter, so it always runs. It uses the Node version in `.nvmrc` and runs `npm ci`, then lint, typecheck, test, format check and build. The `ci-ok` gate fails if any of them fails.

Run the same checks locally from `web/`:

```bash
npm ci && npm run lint && npm run typecheck && npm test && npm run format:check && npm run build
```
