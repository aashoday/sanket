# Avatar licence and credit

Issue: #148. The code owners agree to this document when they approve its pull request.
It is not legal advice.

## Decision

| Part | Owner | Licence |
|---|---|---|
| The five avatars (Noor, Maya, Dev, Kiran, Ayaan): shape, skeleton, colours, textures, face controls | Aashoday | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| The sign clips | Aashoday. The movement comes from INCLUDE, by AI4Bharat and IIT Madras | CC BY 4.0 |
| The code of the site that plays them | The Sanket contributors | AGPL-3.0-only, as the rest of the repository |

CC BY 4.0 lets everybody use, change and share the files, also for money, if they give credit. We chose
it because:

- the public repository and the site need the right to use, change and share the files;
- INCLUDE has the same licence, so the clips have one licence and not two;
- other sign language projects can use the avatars.

The licence cannot be taken back for files that are already published.

## The credit line

Use this line for the avatars:

> Sanket avatars by Aashoday, CC BY 4.0. https://github.com/aashoday/sanket

Use this line for the sign clips:

> Sanket sign clips by Aashoday, CC BY 4.0. The movement was computed from videos of the INCLUDE dataset
> (Sridhar, Ganesan, Kumar and Khapra, 2020, https://zenodo.org/records/4010759, CC BY 4.0) and changed.

If you change a file, say that you changed it. Each file also has its line in the field
`asset.copyright`.

## What the avatars are made of

We checked the code that makes the files. There are no downloaded models, textures, fonts, brushes or
movement packs. We did not use Mixamo or assets from a shop.

| Part | Where it comes from | Terms |
|---|---|---|
| Shape, skeleton, textures, face controls | Our own code (`builder/`) | Ours |
| Movement of the signs | Videos of INCLUDE, one video for each sign | CC BY 4.0: give credit and say what changed |
| Names of the bones and the face controls | The VRM and ARKit naming | Names only, no files |

| Tool | Use | Licence |
|---|---|---|
| three.js 0.188 | Shows the avatar | MIT |
| meshoptimizer 1.1 | Makes the mesh smaller | MIT |
| MediaPipe Holistic | Finds the body, the hands and the face in the videos | Apache 2.0 |
| An AI coding assistant | Wrote much of the code that makes the avatars and the clips, with directions from Aashoday | Its terms give the rights in the result to the user |

The licences of the tools do not cover the files that we made with them.

**About the AI assistant.** In some countries, a work that is made mostly by AI has no copyright, or only
in part. Then everybody can use that part without a licence. This does not limit what Sanket can do with
the files, but we may not be able to stop others who give no credit.

## Real people

- The avatars must not look like a real, named person (`avatar-spec.md`, section 4).
- A clip copies the movement of a person in an INCLUDE video. It does not show the person. CC BY 4.0 does
  not cover privacy or the right to a person's image, so we do not publish the videos, or pictures from
  them, without permission.
- The [dataset card](https://huggingface.co/datasets/ai4bharat/INCLUDE) names education as a goal of the
  dataset. It asks users to respect the privacy and the dignity of the signers. We tell AI4Bharat what we
  made, and we remove a clip if a signer asks for it.

## Where the files are

> **Changed:** the site serves the avatar models listed in `web/lib/avatar/avatar-files.json`, not the copies in Supabase. To change a model, see `deploy.md`, section 9.

- **For the site:** in the public `avatar` bucket of Supabase (`supabase.md`, section 7).
- **Not in Git.** They are large files that a program makes, and the hook `block-data-files` refuses
  everything in `data/`.
- **Pictures of the avatars on Home and Learn:** in Git, in `web/public/signers/`. They are made from the avatars and
  the clips, so they have the same licence and credit. When an avatar changes, make its pictures again.
- **Second copy:** a zip on a GitHub release, with the avatars, the clips, the `builder/` code and this
  licence. It has no videos, pictures or face points of the signers. Today, the only complete copy is on
  Aashoday's computer.

## If the creator leaves the project

- Sanket can go on with all published files, because the licence cannot be taken back.
- With the GitHub release and the INCLUDE videos, another person can make a new sign or change an avatar.
- The credit line stays.

## New avatars and clips

A person who adds an avatar or a clip:

- agrees to share it under CC BY 4.0, and says how they want to be named;
- lists each part and tool that is not their own, with its licence;
- does not use a part with a "non-commercial" or "no derivatives" licence, and does not use a part that
  we cannot share as a file.

## Still to do

- [ ] Make the GitHub release with the second copy.
- [ ] Tell AI4Bharat about the avatars and the clips.
