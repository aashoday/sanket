# Landmark extraction check (issue #53)

First manifest video from 10 categories (Adjectives, Animals, Colours, Days_and_Time,
Greetings, Home, Jobs, People, Places, Pronouns), extracted with the pinned MediaPipe
Holistic model. Reproduce with `scripts/check_landmarks.py` (rates) and
`scripts/draw_landmarks.py` (overlay video).

## Detection rate (share of frames)

| video | frames | pose | left | right |
| --- | --- | --- | --- | --- |
| Adjectives/1. loud/MVI_5177 | 56 | 100% | 84% | 88% |
| Animals/1. Dog/MVI_2978 | 117 | 100% | 26% | 82% |
| Colours/47. Red/MVI_3719 | 58 | 100% | 100% | 64% |
| Days_and_Time/67. Monday/MVI_4591 | 57 | 100% | 63% | 67% |
| Greetings/48. Hello/MVI_0029 | 63 | 100% | 100% | 89% |
| Home/28. Window/MVI_4362 | 84 | 100% | 81% | 79% |
| Jobs/84. Teacher/MVI_4457 | 67 | 100% | 57% | 55% |
| People/61. Father/MVI_3763 | 51 | 100% | 65% | 71% |
| Places/19. House/MVI_3267 | 78 | 100% | 77% | 85% |
| Pronouns/40. I/MVI_0001 | 66 | 100% | 100% | 74% |
| **mean** | | **100%** | **75%** | **75%** |

## Findings

- Pose was found in every frame of all 10 videos. Hands were found in about 75% of frames.
- Dog was checked on the overlay video. Missed hands were visible in the frame, clasped
  or overlapping at the waist; the detector lost them there. The points sat on the
  signer's face, shoulders and fingers with no visible offset.
- Misses are not limited to the rest position. Both hands were detected more often in the
  first and last 20% of the clip than in the middle in 7 of 10 videos (Father 70% vs 35%,
  Red 95% vs 44%). Caveat: this counts frames with both hands, so one-handed signs lower
  the middle.
- MediaPipe logged "Using NORM_RECT without IMAGE_DIMENSIONS is only supported for the
  square ROI". No offset was seen in the Dog frames; not checked on the other videos.

## Not yet confirmed

- Only Dog was viewed frame by frame. The causes for the other videos (for example Father
  and Red, where the middle of the clip is weakest) still need a look at their overlays.
- Changing the extraction model is out of scope for this issue.
