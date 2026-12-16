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
- Textures: 2048 px or less. PNG or JPEG, or KTX2.
- Mesh compression (Draco or Meshopt) is allowed. Tell us which one you use.
- Units: metres. Y axis up. The avatar faces +Z. Origin at the feet.

## 2. Skeleton

Use a standard humanoid bone layout, with the common names (VRM humanoid or
Mixamo names). We need the same bone names in every file, because the animation
clips must fit the avatar.

Required bones:

- Hips, spine (2 or more bones), chest, neck, head.
- Both shoulders, upper arms, lower arms, hands.
- **Full finger bones on both hands: 3 bones for each finger and 2 for the thumb
  at the least (15 bones per hand).** Fingers must move one by one.
- The wrist must twist (forearm roll). Many signs need it.

The legs can be simple. Learners see the body from the waist up.

## 3. Face

ISL uses the face (eyebrows, eyes, mouth). The avatar needs face controls as
blend shapes (morph targets). We prefer ARKit-compatible names.

Required controls:

- Eyebrows: raise, lower, inner up (left and right).
- Eyes: blink, look left, right, up, down.
- Mouth: open, close, smile, frown, pucker (round lips), cheek puff.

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

- One clip for each sign. The skeleton and the bone names are the same as in the avatar.
- 30 frames per second. Clip length: 0.5 to 4 seconds.
- No root motion. The avatar stays in place.
- Deliver each clip as a separate animation-only `.glb` file, so the site can load
  clips one by one. Target: 100 KB or less for each clip.
- Name each clip with the sign slug from `docs/web/curriculum.md` (for example `hello`,
  `thank-you`). Use lowercase letters, digits and hyphens.
- Each clip must be checked by a fluent signer before the site shows it as correct
  (see "Review" below).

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
licence. We list them in issue #148. If you use a third-party tool or asset (for
example Mixamo), tell us, because its terms can limit how we share the files.
