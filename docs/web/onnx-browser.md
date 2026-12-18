# The ONNX model in the browser

Issue #162. The sign model from `onnx.md` (`transformer-frame-step6-seed2.onnx`) runs in
the browser with `onnxruntime-web` 1.31.1: the WebAssembly backend, one thread, inside a
Web Worker.

## Code

- `web/lib/classifier.ts`: packs a normalised video into the model inputs (`toInputs`),
  runs the model (`classify`) and gives the top 5 signs with names (`topPredictions`).
- `web/lib/classes.json`: the 262 sign names, in the order of the scores. It is the
  `classes` list of `onnx-golden.json`.
- `web/lib/classifier-client.ts` and `web/lib/classifier.worker.ts`: `Classifier` loads
  the model and classifies in a Web Worker, so the page does not freeze.
- `web/lib/classifier.test.ts`: the golden test. It skips with a message when the model
  file is missing, as in CI.
- `web/app/spike/onnx`: the test page used below, at `/spike/onnx`.

Setup (model and runtime files, not in git): see `web/README.md`.

## Golden vectors

The 5 vectors of `web/lib/fixtures/onnx-golden.json` (validation videos, first 12 frames).
Needed: every score within 1e-4 of PyTorch and the same top-1 sign.

| Where | Largest score difference | Same top-1 | Result |
|---|---|---|---|
| Node (`npm test`) | within 1e-4 | 5 of 5 | passed |
| Chrome 159, laptop | 6.68e-06 | 5 of 5 | passed |
| Chrome 159, phone | 6.68e-06 | 5 of 5 | passed |

## Speed

- **Download**: fetching the model file, with the browser cache off.
- **Load**: creating the ONNX Runtime session. The first time, this also fetches and
  compiles the runtime file `ort-wasm-simd-threaded.wasm` (14.8 MB, 3.8 MB with gzip).
- **Inference**: one 75-frame input (golden video 0, repeated), timed in the worker: the
  first run, then the median of 20 runs.

Devices:

- Laptop: MacBook Air M1, Chrome 159. Page served by `npm run dev` on the laptop itself.
- Phone: vivo Y100A, Chrome 159. Page served by `npm run build` and `npm start` on the
  laptop, reached over the phone's hotspot. (Chrome hides the phone model and reports
  every Android phone as "Android 10; K".)

| | Laptop | Phone, run 1 | Phone, run 2 |
|---|---|---|---|
| Model file | 2.08 MB | 2.08 MB | 2.08 MB |
| Download | 11.7 ms | 364 ms | 655 ms |
| Load | 700 ms | 1,753 ms | 778 ms |
| Inference, 75 frames, first run | 5.7 ms | 23.9 ms | 17.2 ms |
| Inference, 75 frames, median of 20 | 3.3 ms | 14.0 ms | 12.3 ms |
| Inference, 75 frames, min to max | 3.0 to 4.2 ms | 10.2 to 82.0 ms | 10.7 to 60.2 ms |

Each column is a single run.

## Findings

- The browser gives the same scores as PyTorch, on the laptop and on the phone.
- Inference is not a problem: about 3 ms on the laptop and 12 to 14 ms on the phone for
  75 frames, with rare slow runs up to 82 ms. Landmark extraction (1.5 to 4.6 fps, see
  `landmarks-browser.md`) is the slow part, not the classifier.
- Load takes 0.7 s on the laptop and 1.8 s on the phone the first time. The phone's second
  load (0.8 s) was faster because the runtime file was cached.
- The download times are over a local network, not the internet. Over the internet the
  runtime file costs more than the model: 14.8 MB against 2.08 MB. It should be served
  compressed and cached for a long time.

## Hosting

The model file and the runtime file are not in the repository. Where they will be hosted
is decided in the deploy issue. Until then, each developer copies them into
`web/public/models/` and `web/public/ort/` (see `web/README.md`). The server must send the
`.wasm` file as `application/wasm`.
