# Avatar spike (issue #145)

The page `/spike/avatar` was removed in issue #254.

**Result: go.** three.js with @react-three/fiber and drei runs the sample well enough
to build on. Measure again with the real test avatar.

## Setup

- Page: `/spike/avatar`, production build (`npm run build`, `npm run start`).
- Sample: RobotExpressive, CC0 1.0, by Tomás Laulhé, changes by Don McCurdy.
  Source: three.js r188, `examples/models/gltf/RobotExpressive`.
- Clip: `Wave`, with play, loop and 0.5x speed.

## Frame rate

| Device              | Browser   | Average FPS | Lowest FPS | Time |
| ------------------- | --------- | ----------- | ---------- | ---- |
| Laptop (Omarchy) | Chromium: 159.0.8154.112 | 50.7        | 3.7       | 100 s |
| Oppo A58            | Google Chrome: 158.0.8127.107 | 60.4        | 58.5       | 100 s |

The phone was steady at about 60 FPS. The laptop showed 60 FPS at the end, but its
average was 50.7 and its lowest one-second value was 3.7. An earlier run showed a
steady 30 FPS. We did not find the cause of the stall or of the lower rate.

## Size

| Item                                    | Size                         |
| --------------------------------------- | ---------------------------- |
| Model GLB                               | 453 KiB                      |
| Face stub GLB                           | 940 bytes                    |
| Extra JavaScript compared with `/about` | 266 KB gzipped (1006 KB raw) |

The JavaScript size is from a Node 22 build with the web fonts removed.

## Readability on the phone

Separate fingers are visible, and the face change is visible. The sample has 4 short
fingers on each hand, so this does not prove that ISL handshapes are readable.

## Face animation storage

The stub mesh method in `avatar-spec.md` section 6 works, with one rule for the app.
An avatar mesh with several materials loads as several meshes, and a plain load of
the clip then moves nothing. `addFaceTracks` copies the face track to each mesh.
It checks the number of morph targets, not their names or order.

## Limits

The sample is much lighter than the limits of the avatar spec: 3,237 triangles,
43 joints and no textures, against up to 50,000 triangles, 2048 px textures and
15 bones in each hand.

## 2D fallback

Not needed for now. The mid-range phone ran at 60 FPS. Decide again after the test
avatar (issue #147) is measured, also on a weaker phone.

## Note

The console shows a `THREE.Clock` deprecation warning from a library. It has no
visible effect.
