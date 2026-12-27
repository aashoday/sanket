# Where the sign animations come from

Issue: #204. The code owners agree on the method in the review of this document.

## Result

Use method (b), with corrections by a person: compute the movement from the INCLUDE videos,
then correct each sign with a small notes file. We made 3 signs this way: `hello`,
`how-are-you` and `thank-you`. They pass the checks of `avatar-spec.md`, section 6.
They are drafts. **No fluent signer has seen them.**

## The methods

| Method | Result |
| --- | --- |
| (a) A person keys each sign by hand | Not tried. The first animators declined. It needs an animator who knows ISL. |
| (b) Bone rotations from the INCLUDE landmarks | Works, but not alone. The first automatic result had wrong depth, joints that jump, and touches that miss the face. |
| (c) Method (b), plus a second reading of the video, plus notes for each sign | **Recommended.** |

## How it works

1. Read the video again with the same MediaPipe model. This also gives 3D hand points and
   face weights. The shared landmark files do not have them.
2. Compute the wrist position, the hand direction and the finger angles for each frame.
   Near the face, the position is relative to the face. In other places, it is relative to the body.
3. Compute the depth from how short each part of the arm looks. The depth that MediaPipe gives
   for the arms hardly changes, so it is not useful.
4. Apply the notes: the frames of the sign, the touches, and "both hands do the same".
5. Move the hands out of the body and the face, for all five characters. Write the clip.

## The face

The issue says that the face cannot come from the landmarks. That is correct for the shared
files. The same model can also give face weights from the video. We use them for the
eyebrows, blinks, smile and head movement. Three limits:

- The gaze is not copied. The model said "looks down" in all frames of the three videos.
- Mouth movements for words are almost lost.
- A signer must say which face movements are part of the sign.

## Quality

| Check | `hello` | `how-are-you` | `thank-you` |
| --- | --- | --- | --- |
| Source video | MVI_0029 | MVI_0034 | MVI_0061 |
| Length | 1.63 s | 2.53 s | 2.00 s |
| Size | 25 KB | 48 KB | 42 KB |
| Rank in the 262-sign model | 6 | 1 (99%) | 1 (98%) |
| Rank in the 50-sign model | 9 | not in the model | 14 |

For the ranks, we filmed the avatar and gave the film to our own sign models. The real
videos have rank 1 in each model that knows the sign. The models were trained on people, not on a
cartoon with a large head, so a low rank does not prove that a sign is wrong, and a high rank
does not prove that it is correct. `hello` is not explained yet. Two of the three source videos are also in the
training data (`how-are-you` and `thank-you`).

Only a fluent signer can approve a sign.

## Work for the other 37 signs

- The three signs and the tools took less than one hour of computer-assisted work.
- We expect about 1 to 2 days for the other 37 signs, with corrections. This is an estimate.
  It does not include the signer's review, or changes after it.
- In the shared landmarks, the hands were tracked in 80% or more of the active frames for 26 of
  the 40 signs (best video of each sign). For the other 14 it was 65% to 79%. The weakest are
  `wednesday`, `tuesday`, `yesterday` and `sunday`. They need more correction.

## Questions for the signer

- `how-are-you`: people in the dataset start this sign in different ways. Which form do we teach?
- `how-are-you`: does the first finger touch the cheek?
- `thank-you`: some people open the hands at the end, some do not. Which form do we teach?
- `hello`: do the fingertips touch the forehead, or stop near it?

## Where the files are

The tools, the avatars and the three draft clips are in `data/avatar/` on Aashoday's computer.
They are not in Git, because the avatar licence is not agreed (#148). To make a sign again,
run `./make.sh <slug>` in `data/avatar/builder/signs/`. Ask Aashoday for a copy.

## Licence

The movement comes from INCLUDE (AI4Bharat, CC BY 4.0). The Credits page must name it. Add this to #148.

## Plan B

If signers do not accept the avatar, show the INCLUDE videos. Ask AI4Bharat for permission first,
because the videos show real people.

## Not done

- A review by a fluent signer (#194 has no reviewer yet).
- A test on a real phone.
- The other 37 signs.
- A test in the page `/spike/avatar`. We used its face code (`face.ts`) in a separate page.
