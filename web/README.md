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

## Test and check

```bash
npm run test
npm run lint
npm run typecheck
npm run format:check
npm run build
```

## Golden vectors

`lib/fixtures/` holds JSON files written by the Python scripts. The tests check that the
web code gives the same results as Python on them. Do not edit them by hand: run the
script again from the repository root.

| File                    | Made by                                                    | Used by                 |
| ----------------------- | ---------------------------------------------------------- | ----------------------- |
| `normalize-golden.json` | `scripts/make_normalize_golden.py`                         | `lib/normalize.test.ts` |
| `onnx-golden.json`      | `scripts/export_onnx.py --golden` (see `docs/web/onnx.md`) | the ONNX model tests    |

`normalize-golden.json` holds 5 validation videos, cut to their first 8 frames: the raw
landmarks (6 decimals), the mask and the output of Python `normalize`. With 12 frames, as
in `onnx-golden.json`, the file would be over the 200 KB limit. To make it again, run
this from the repository root:

    uv run python scripts/make_normalize_golden.py
