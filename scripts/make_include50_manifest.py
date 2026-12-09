"""Build the committed INCLUDE-50 manifest from the Hugging Face metadata.

Usage:
    uv run --with pandas --with pyarrow python scripts/make_include50_manifest.py META_DIR
"""

import sys
from pathlib import Path

import pandas as pd  # type: ignore # one-off script run via uv run --with pandas

PACKAGE = Path(__file__).parent.parent / "src" / "sanket"


def main(meta: Path) -> None:
    frames = []
    for split in ("train", "val", "test"):
        frame = pd.read_parquet(meta / "data" / f"{split}-00000-of-00001.parquet")
        frames.append(frame[frame["include_50"]].assign(split=split))
        data = pd.concat(frames, ignore_index=True)
    # The metadata lists some videos again under another word. The folder name is the word.
    matches = data["video_path"].str.split("/").str[1] == data["label"]
    print("dropped, label does not match folder:", int((~matches).sum()))
    data = data[matches]
    print("dropped, repeated rows:", int(data.duplicated(["video_path", "label", "split"]).sum()))
    data = data.drop_duplicates(["video_path", "label", "split"]).sort_values("video_path")
    data[["video_path", "label", "split"]].to_csv(
        PACKAGE / "include50.csv", index=False, lineterminator="\n"
    )

    # huggingface_hub records the downloaded commit on the first line of this file.
    record = meta / ".cache" / "huggingface" / "download" / "README.md.metadata"
    revision = record.read_text().splitlines()[0]
    (PACKAGE / "include50.SOURCE.md").write_text(
        "`include50.csv` is derived from the metadata of the INCLUDE dataset by AI4Bharat\n"
        "(https://huggingface.co/datasets/ai4bharat/INCLUDE), licensed CC BY 4.0.\n"
        "Only the INCLUDE-50 rows and the path, label and split columns are kept.\n"
        "Rows whose label does not match the video's folder, and repeated rows, are removed.\n\n"
        f"Source revision: `{revision}`\n"
    )
    print(data["split"].value_counts().to_dict(), "classes:", data["label"].nunique())


if __name__ == "__main__":
    main(Path(sys.argv[1]))
