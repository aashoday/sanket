 # Avatar specification

This document tells the avatar creator what Sanket needs. Sanket is a website that
teaches Indian Sign Language (ISL). An animated 3D avatar shows each sign. Learners
must be able to read the signs from the avatar. Clear hands matter more than
realistic looks.

Issue: #147. Licence and credit: #148 (written in `docs/web/avatar-licence.md`).

## 1. File format

- Format: glTF 2.0 binary (`.glb`).
- One avatar file, with mesh, skeleton, materials and face controls.
- Size: 5 MB or less. Triangles: 50,000 or less.
- Textures: 2048 px or less. PNG or JPEG, not KTX2.
- No Draco or Meshopt compression. The player has no decoder for these formats or for KTX2.
- Units: metres. Y axis up. The avatar faces +Z. Origin at the feet.

## 2. Skeleton

Use a standard humanoid bone layout, with the common names (VRM humanoid or
Mixamo names). We need the same bone names in every file, because the animation
clips must fit the avatar.

Required bones:

- Hips, spine (2 or more bones), chest, neck, head.
- Both shoulders, upper arms, lower arms, hands.
- **Full finger bones on both hands: 3 bones for each of the 4 fingers and 3 for
  the thumb (15 bones per hand).** Fingers must move one by one.
- The wrist must twist (forearm roll). Many signs need it.

The legs can be simple. Learners see the body from the waist up.

## 3. Face

ISL uses the face (eyebrows, eyes, mouth). The avatar needs face controls as
blend shapes (morph targets). Use these exact names (ARKit names):

| Part | Morph target names |
|---|---|
| Eyebrows | `browInnerUp`, `browDownLeft`, `browDownRight`, `browOuterUpLeft`, `browOuterUpRight` |
| Eyes: blink | `eyeBlinkLeft`, `eyeBlinkRight` |
| Eyes: look up and down | `eyeLookUpLeft`, `eyeLookUpRight`, `eyeLookDownLeft`, `eyeLookDownRight` |
| Eyes: look left and right | `eyeLookInLeft`, `eyeLookInRight`, `eyeLookOutLeft`, `eyeLookOutRight` |
| Mouth | `jawOpen`, `mouthClose`, `mouthSmileLeft`, `mouthSmileRight`, `mouthFrownLeft`, `mouthFrownRight`, `mouthPucker` |
| Cheeks | `cheekPuff` |
| Eyes: squint and wide | `eyeSquintLeft`, `eyeSquintRight`, `eyeWideLeft`, `eyeWideRight` |

Each animated face mesh must have exactly these 27 targets, in the order of this table. The
player refuses a clip if its number of targets is different. The exported avatar file and every
clip file must use these exact names in `extras.targetNames`. If your source
project uses other names, rename them before you export.

No lip-sync is needed. The avatar does not speak. There is no audio in Sanket.

## 4. Look

- Plain clothes in one colour. The colour must contrast with the skin and with the
  background. No patterns. No jewellery. No long hair or loose cloth that hides the hands.
- Sleeves must not cover the wrists. Short or three-quarter sleeves are best.
- Hands must be a little larger than real proportions (about 10 to 15%). This helps
  on small phone screens.
- The face must be friendly and neutral. No cartoon animal. No known character.
- Skin tone and clothes colour must be changeable in code (material parameters).
  We want at least 3 skin tones.
- The avatar must not look like a real, named person.

## 5. Rest pose and views

- Rest pose: arms relaxed in front of the body, hands near the waist, neutral face.
- Every sign starts and ends in the rest pose.
- The avatar must look right from the front and from a 3/4 view. Hands must not
  clip through the body, the face or each other.

## 6. Animation clips

This is the final format (issue #215). The avatar player reads only this format.

- One `.glb` file for each sign. It fits every signer (Noor, Maya, Dev, Kiran and Ayaan),
  because they all have the same skeleton.
- 30 frames per second. Length: 0.5 to 4 seconds. Size: 100 KB or less.
- One animation in the file. It starts and ends in the rest pose.
- No root motion. The avatar stays in place.
- No textures, no real avatar geometry and no audio.

**Body.** The file has the skeleton nodes, with the same names, order and rest positions as in the
avatar. Each bone that moves has one rotation channel. There are no position or scale channels.
The skeleton has 54 bones:

| Part | Bones |
|---|---|
| Body | `hips`, `spine`, `chest`, `upperChest`, `neck`, `head` |
| Each arm (`left...` and `right...`) | `Shoulder`, `UpperArm`, `LowerArm`, `Elbow`, `LowerArmTwist`, `Hand` |
| Each hand | `Thumb` + `Metacarpal`, `Proximal`, `Distal`; `Index`, `Middle`, `Ring`, `Little` + `Proximal`, `Intermediate`, `Distal` |
| Each leg | `UpperLeg`, `LowerLeg`, `Foot` |

`Elbow` and `LowerArmTwist` are helper bones. They keep the shape of the arm when it bends and
turns. The other names are VRM humanoid names.

**Face.** The file has a node with the name `Face`, as in the avatar. It holds a stub mesh of one
triangle, because a glTF weights channel needs a mesh. The stub has the 27 targets of section 3,
with the names in `extras.targetNames`, in the same order as in the avatar. One weights channel
moves them.

**Address.** The name of the file is the slug of the sign in `docs/web/curriculum.md`, for example
`clips/thank-you.glb`. A new version has the same name and a higher `clip_version`
(`docs/web/supabase.md`, section 7). `clipUrl` makes the address.

**Check.** Run this on each clip before the upload. It checks all of the rules above:

```bash
uv run python scripts/check_avatar_clips.py hello.glb thank-you.glb --avatar noor.glb
```

The script cannot see if a sign is correct. Each clip must be checked by a fluent signer before the site shows it as correct (see "Review"
below).

### What changed from the first version

- The stub mesh is final. It worked in the browser test (#145), so there is no JSON file.
  The player copies the face channel to each part of the face mesh (`web/lib/avatar/face.ts`).
- The body has only rotation channels. The first version also allowed position channels.
- The bone names and the two helper bones in each arm are fixed.
- There are exactly 27 face targets. The first version had 23 and allowed more.
- Draco, Meshopt and KTX2 are not allowed.
- The file name is `<slug>.glb`, not `<slug>/<version>.glb` as in issue #215. The database accepts
  only this name.

## 7. What to deliver

| Step | What | When |
|---|---|---|
| 1 | Confirmation that you can meet this specification | Date agreed in issue #147 |
| 2 | One test avatar and one test clip | Date agreed in issue #147 |
| 3 | The final avatar | After the test avatar is accepted |
| 4 | The first 40 sign clips | After the sign source is chosen (issue A4) |

## 8. Acceptance test for the test avatar

A person from the team opens the avatar on a phone screen and checks:

- [ ] Each finger is visible and separate, with the avatar about 400 px tall.
- [ ] The handshape in the test clip is easy to see.
- [ ] No hand clips through the body or face.
- [ ] The face moves (eyebrows, mouth) in the test clip.
- [ ] The file size and triangle limits hold.
- [ ] The clip fits the avatar with no changes in code.

A Deaf reviewer or a fluent signer also looks at the test avatar and gives notes on the
look and on the clarity of the hands. Their notes go in issue #147.

## 9. Review

An avatar can sign a word wrongly. A wrong sign teaches a learner a wrong sign.
For this reason:

- Each sign clip has a status: Draft, In review, or Approved by signer.
- Sanket shows "Reviewed by a signer" only for approved clips.
- Regional variants of a sign exist. We write which variant a clip shows.

## 10. Licence

All parts of the avatar, the rig, the textures and the motion data must have a clear
licence. They are in `avatar-licence.md`. If you use a third-party tool or asset (for
example Mixamo), tell us, because its terms can limit how we share the files.
