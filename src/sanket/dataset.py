"""Load extracted landmark samples for one split of INCLUDE-50."""

from collections.abc import Sequence
from pathlib import Path

from sanket.extraction import load_sample
from sanket.include50 import SPLITS, Video
from sanket.landmarks import LandmarkSample
from sanket.normalization import normalize


def landmark_path(root: Path, video: Video) -> Path:
    """Path of the ``.npz`` file that extraction wrote for a video."""
    return (root / "landmarks" / video.path).with_suffix(".npz")


def load_split(
    root: Path, videos: Sequence[Video], split: str
) -> tuple[list[LandmarkSample], list[str]]:
    """Load and normalise every sample of one split, in manifest order.

    A training video that cannot be normalised is skipped, and its path is
    returned so that the caller can report it. Any other split must be
    complete, so a video that cannot be used there raises an error. This way
    validation and test results never rest on a silently smaller set.

    Parameters
    ----------
    root : Path
        Dataset folder. The ``.npz`` files are in ``root / "landmarks"``.
    videos : sequence of Video
        Manifest rows, for example from :func:`sanket.include50.load_manifest`.
    split : str
        One of ``train``, ``val`` or ``test``.

    Returns
    -------
    samples : list of LandmarkSample
        Normalised samples of the split.
    skipped : list of str
        Manifest paths of the training videos that were skipped. It is always
        empty for ``val`` and ``test``.

    Raises
    ------
    ValueError
        If the split is unknown, a file has another label than the manifest, or
        a ``val`` or ``test`` video cannot be normalised.
    FileNotFoundError
        If the ``.npz`` file of a video is missing.
    """
    if split not in SPLITS:
        raise ValueError(f"unknown split: {split!r}, use one of {SPLITS}")

    samples = []
    skipped = []
    for video in videos:
        if video.split != split:
            continue
        sample = load_sample(landmark_path(root, video))
        if sample.label != video.label:
            raise ValueError(
                f"label mismatch for {video.path}: manifest {video.label!r}, file {sample.label!r}"
            )
        try:
            sample = normalize(sample)
        except ValueError as error:
            if split != "train":
                raise ValueError(f"cannot use {video.path} in {split!r}: {error}") from error
            skipped.append(video.path)
            continue
        samples.append(sample)
    return samples, skipped
