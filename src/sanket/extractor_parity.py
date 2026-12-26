"""Check that the faster browser extractor gives the same signs (issue #190).

The spike #183 found that Pose Landmarker (lite) + Hand Landmarker on the GPU is faster
than the Holistic Landmarker in the browser. The parity check of #160 used Holistic. This
module scores the same videos three ways, all at the same steady frame rate:

- Python: the ``.npz`` landmarks made from every frame, keeping one frame in ``step``.
- Holistic: the browser JSON of the Holistic Landmarker.
- Pose + Hand: the browser JSON of Pose lite + Hand Landmarker.

The model is passed in as a function from a normalised sample to its scores, as in
:mod:`sanket.parity`.
"""

from collections.abc import Sequence
from dataclasses import asdict, dataclass
from pathlib import Path

import numpy as np

from sanket.include50 import Video
from sanket.landmarks import LEFT_HAND, LandmarkSample
from sanket.parity import MAX_ACCURACY_DROP, Landmarks, Scorer, score_landmarks

# The 40 signs of docs/web/curriculum.md, as (category folder, INCLUDE class).
CURRICULUM = (
    ("Greetings", "48. Hello"),
    ("Greetings", "49. How are you"),
    ("Greetings", "50. Alright"),
    ("Greetings", "55. Thank you"),
    ("Greetings", "56. Pleased"),
    ("Greetings", "51. Good Morning"),
    ("Greetings", "52. Good afternoon"),
    ("Greetings", "53. Good evening"),
    ("Greetings", "54. Good night"),
    ("People", "60. Mother"),
    ("People", "61. Father"),
    ("People", "66. Brother"),
    ("People", "67. Sister"),
    ("People", "63. Baby"),
    ("People", "58. Son"),
    ("People", "59. Daughter"),
    ("People", "69. Grandfather"),
    ("People", "70. Grandmother"),
    ("People", "81. Friend"),
    ("People", "68. Family"),
    ("Colours", "47. Red"),
    ("Colours", "48. Green"),
    ("Colours", "49. Blue"),
    ("Colours", "50. Yellow"),
    ("Colours", "54. Black"),
    ("Colours", "55. White"),
    ("Colours", "51. Brown"),
    ("Colours", "52. Pink"),
    ("Colours", "53. Orange"),
    ("Colours", "56. Grey"),
    ("Days_and_Time", "67. Monday"),
    ("Days_and_Time", "68. Tuesday"),
    ("Days_and_Time", "69. Wednesday"),
    ("Days_and_Time", "70. Thursday"),
    ("Days_and_Time", "71. Friday"),
    ("Days_and_Time", "72. Saturday"),
    ("Days_and_Time", "66. Sunday"),
    ("Days_and_Time", "73. Today"),
    ("Days_and_Time", "74. Tomorrow"),
    ("Days_and_Time", "75. Yesterday"),
)

# The browser page saves the Pose + Hand file of video X as "X.pose-lite.json".
FAST_SUFFIX = "pose-lite"


def curriculum_videos(videos: Sequence[Video]) -> list[Video]:
    """The validation videos of the 40 curriculum signs, in manifest order.

    A class is matched with its category folder too, because class numbers repeat
    across categories.
    """
    wanted = set(CURRICULUM)
    return [
        video
        for video in videos
        if video.split == "val" and (video.path.split("/")[0], video.label) in wanted
    ]


def parity_name(path: str) -> str:
    """A unique flat file name for a manifest video, without the extension.

    ``Greetings/48. Hello/MVI_0039.MOV`` becomes ``Greetings-48-MVI_0039``. The bare
    video name is not enough: the same ``MVI_`` number appears under two classes.
    """
    parts = path.split("/")
    if len(parts) != 3:
        raise ValueError(f"expected category/class/video, got {path!r}")
    category, label, video = parts
    number = label.split(".", 1)[0].strip()
    if not number.isdigit():
        raise ValueError(f"the class must start with its number, got {label!r}")
    return f"{category}-{number}-{Path(video).stem}"


def steady_frames(sample: LandmarkSample, step: int) -> LandmarkSample:
    """Keep one frame in ``step``, the same frames that the browser page reads.

    The page reads frame ``i`` at time ``(i + 0.5) / fps``. With ``fps = 25 / step``, that
    is source frame ``i * step + step // 2``.
    """
    if step < 1:
        raise ValueError(f"step must be 1 or more, got {step}")
    start = step // 2
    return LandmarkSample(
        sample.landmarks[start::step].copy(), sample.mask[start::step].copy(), sample.label
    )


def left_hand_found(sample: LandmarkSample) -> np.ndarray:
    """For each frame, whether the left hand was found."""
    return np.asarray(sample.mask[:, LEFT_HAND].any(axis=1))


def without_missed_left_hand(holistic: LandmarkSample, fast: LandmarkSample) -> LandmarkSample:
    """Holistic, with its left hand removed in the frames where Pose + Hand missed it.

    Scoring this shows what the missed left hands alone do to the sign, since all the
    other points stay Holistic's.
    """
    if len(holistic.landmarks) != len(fast.landmarks):
        raise ValueError(
            f"Holistic has {len(holistic.landmarks)} frames, Pose + Hand {len(fast.landmarks)}"
        )
    missed = left_hand_found(holistic) & ~left_hand_found(fast)
    landmarks = holistic.landmarks.copy()
    mask = holistic.mask.copy()
    landmarks[missed, LEFT_HAND] = 0
    mask[missed, LEFT_HAND] = False
    return LandmarkSample(landmarks, mask, holistic.label)


@dataclass(frozen=True)
class ExtractorResult:
    """The three results for one video."""

    path: str
    label: str
    python: Landmarks
    holistic: Landmarks
    fast: Landmarks
    holistic_left_frames: int
    """Frames where Holistic found the left hand."""
    missed_left_frames: int
    """Of those, the frames where Pose + Hand did not find it."""
    holistic_without_missed: Landmarks
    """Holistic with the left hand removed where Pose + Hand missed it."""

    @property
    def differs(self) -> bool:
        """The three do not all give the same sign."""
        return not (self.python.top1 == self.holistic.top1 == self.fast.top1)


def compare_extractors(
    video: Video,
    python: LandmarkSample,
    holistic: LandmarkSample,
    fast: LandmarkSample,
    classes: Sequence[str],
    score: Scorer,
) -> ExtractorResult:
    """Score one video three ways. ``python`` must already be at the browser frame rate.

    All three must have the same number of frames, so that they are the same moments of
    the video.
    """
    if len(python.landmarks) != len(holistic.landmarks):
        raise ValueError(
            f"Python has {len(python.landmarks)} frames, Holistic {len(holistic.landmarks)}"
        )
    found = left_hand_found(holistic)
    stripped = without_missed_left_hand(holistic, fast)
    return ExtractorResult(
        path=video.path,
        label=video.label,
        python=score_landmarks(python, classes, score, video.label),
        holistic=score_landmarks(holistic, classes, score, video.label),
        fast=score_landmarks(fast, classes, score, video.label),
        holistic_left_frames=int(found.sum()),
        missed_left_frames=int((found & ~left_hand_found(fast)).sum()),
        holistic_without_missed=score_landmarks(stripped, classes, score, video.label),
    )


SOURCES = ("python", "holistic", "fast", "holistic_without_missed")


def summarize_extractors(results: Sequence[ExtractorResult]) -> dict[str, object]:
    """Accuracy, agreement, hand rates, missed left hands and the go or no-go."""
    if not results:
        raise ValueError("results must not be empty")

    def mean(values: list[float] | list[bool] | list[int]) -> float:
        return float(np.mean(values))

    def of(source: str) -> list[Landmarks]:
        return [getattr(r, source) for r in results]

    top1 = {
        source: mean([s.top1 == r.label for s, r in zip(of(source), results, strict=True)])
        for source in SOURCES
    }
    summary: dict[str, object] = {"videos": len(results)}
    for source in SOURCES:
        summary[f"{source}_top1"] = top1[source]
        summary[f"{source}_unusable"] = sum(s.top1 is None for s in of(source))
    for source in SOURCES[:3]:
        summary[f"{source}_left_hand"] = mean([s.left_hand for s in of(source)])
        summary[f"{source}_right_hand"] = mean([s.right_hand for s in of(source)])
        summary[f"{source}_frames"] = mean([s.frames for s in of(source)])
    summary["holistic_agrees_with_python"] = mean(
        [r.python.top1 is not None and r.holistic.top1 == r.python.top1 for r in results]
    )
    summary["fast_agrees_with_python"] = mean(
        [r.python.top1 is not None and r.fast.top1 == r.python.top1 for r in results]
    )
    summary["fast_agrees_with_holistic"] = mean(
        [r.holistic.top1 is not None and r.fast.top1 == r.holistic.top1 for r in results]
    )
    left = sum(r.holistic_left_frames for r in results)
    missed = sum(r.missed_left_frames for r in results)
    summary["holistic_left_frames"] = left
    summary["missed_left_frames"] = missed
    summary["missed_left_share"] = missed / left if left else 0.0
    drop = top1["python"] - top1["fast"]
    summary["rule"] = (
        f"go if Pose + Hand top-1 is at most {MAX_ACCURACY_DROP:.0%} below Python top-1"
        " at the same frame rate, with every Python video usable"
    )
    # A video that Python cannot score counts as wrong, which would lower the reference.
    # So the decision needs every Python video.
    reference_complete = summary["python_unusable"] == 0
    summary["decision"] = (
        "go" if reference_complete and drop <= MAX_ACCURACY_DROP + 1e-12 else "no-go"
    )
    return summary


def as_dict(result: ExtractorResult) -> dict[str, object]:
    """One video as a JSON-ready dictionary."""
    return {**asdict(result), "differs": result.differs}
