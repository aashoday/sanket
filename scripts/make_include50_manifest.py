"""Build a committed manifest from the Hugging Face metadata of INCLUDE.

Usage (run from the repository root):
    uv run --with pandas --with pyarrow python scripts/make_include50_manifest.py META_DIR
    uv run --with pandas --with pyarrow python scripts/make_include50_manifest.py \\
        META_DIR --subset all

The default subset, ``include50``, writes ``include50.csv`` with the INCLUDE-50 videos.
The subset ``all`` writes ``include.csv`` with every video of the full INCLUDE dataset.
"""

import argparse
import sys
from pathlib import Path

import pandas as pd  # type: ignore # one-off script run via uv run --with pandas

PACKAGE = Path(__file__).parent.parent / "src" / "sanket"
KEYS = ["video_path", "label", "split"]
# Subset name -> (file name stem, rows kept, extra note), used in the source note.
SUBSETS = {
    "include50": ("include50", "Only the INCLUDE-50 rows", ""),
    "all": (
        "include",
        "All rows (the full INCLUDE dataset)",
        "A video that is also in INCLUDE-50 keeps its split from the full dataset.\n",
    ),
}


def read_metadata(meta: Path, subset: str):
    frames = []
    for split in ("train", "val", "test"):
        frame = pd.read_parquet(meta / "data" / f"{split}-00000-of-00001.parquet")
        if subset == "include50":
            frame = frame[frame["include_50"]]
        frames.append(frame.assign(split=split))
    return pd.concat(frames, ignore_index=True)


def clean(data):
    # The metadata lists some videos again under another word. The folder name is the word.
    matches = data["video_path"].str.split("/").str[1] == data["label"]
    print("dropped, label does not match folder:", int((~matches).sum()))
    data = data[matches]
    print("dropped, repeated rows:", int(data.duplicated(KEYS).sum()))
    # The full-dataset copy (include_50 False) comes first, so it is the one that stays.
    data = data.sort_values("include_50", kind="stable")
    return data.drop_duplicates(KEYS).sort_values("video_path")


def one_split_per_video(data):
    """Drop an INCLUDE-50 copy of a video when the full dataset lists it in another split.

    The metadata lists each INCLUDE-50 video twice: one copy with ``include_50`` False and the
    split of the full dataset, one copy with ``include_50`` True and the split of INCLUDE-50.
    The two splits can differ. The full dataset is the one we train on, so its copy wins.
    Any other video in several splits stays, and ``problems`` reports it.
    """
    include_50 = data["include_50"].astype(bool)
    in_full = data["video_path"].isin(data.loc[~include_50, "video_path"])
    drop = include_50 & in_full
    print("dropped, INCLUDE-50 copy of a video in the full dataset:", int(drop.sum()))
    return data[~drop]


def problems(data) -> list[str]:
    """Find faults that need a decision before the manifest is written."""
    found = []
    folders = data.groupby("label")["video_path"].agg(
        lambda p: sorted({x.split("/")[0] for x in p})
    )
    for label, categories in folders.items():
        if len(categories) > 1:
            found.append(f"label {label!r} is in several categories: {categories}")
    splits = data.groupby("video_path")["split"].nunique()
    several = splits[splits > 1]
    if len(several):
        example = list(several.index[:3])
        found.append(f"{len(several)} video paths are in several splits, for example {example}")
    no_train = sorted(set(data["label"]) - set(data.loc[data["split"] == "train", "label"]))
    if no_train:
        found.append(f"classes without a train video: {no_train}")
    return found


def main(meta: Path, subset: str) -> int:
    stem, rows, split_note = SUBSETS[subset]
    data = clean(read_metadata(meta, subset))
    if subset == "all":
        data = one_split_per_video(data)
    print("rows:", len(data))
    print(data["split"].value_counts().to_dict(), "classes:", data["label"].nunique())
    found = problems(data)
    if found:
        print("Nothing written. Decide what to do about:")
        for line in found:
            print(" -", line)
        return 1

    data[KEYS].to_csv(PACKAGE / f"{stem}.csv", index=False, lineterminator="\n")
    # huggingface_hub records the downloaded commit on the first line of this file.
    record = meta / ".cache" / "huggingface" / "download" / "README.md.metadata"
    revision = record.read_text().splitlines()[0]
    (PACKAGE / f"{stem}.SOURCE.md").write_text(
        f"`{stem}.csv` is derived from the metadata of the INCLUDE dataset by AI4Bharat\n"
        "(https://huggingface.co/datasets/ai4bharat/INCLUDE), licensed CC BY 4.0.\n"
        f"{rows} and the path, label and split columns are kept.\n"
        "Rows whose label does not match the video's folder, and repeated rows, are removed.\n"
        f"{split_note}\n"
        f"Source revision: `{revision}`\n"
    )
    return 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("meta", type=Path, help="folder with the downloaded metadata")
    parser.add_argument("--subset", choices=sorted(SUBSETS), default="include50")
    args = parser.parse_args()
    sys.exit(main(args.meta, args.subset))
