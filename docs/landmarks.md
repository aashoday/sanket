# Shared landmarks

The landmark files for the full INCLUDE dataset (4,257 videos) are shared as one zip.
With them, you can train without the videos and without MediaPipe.

- File: `landmarks-full.zip` (188 MB)
- SHA-256: `133608c81154fb3a7f96383cb25ecda972f97d71268bbc10ba46ea89e7889a58`
- Access: ask a maintainer. The file is not in the repository.
- Source and licence: INCLUDE, CC BY 4.0. See `ATTRIBUTION.txt` in the zip.

## Install

1. Put the zip in `data/include50/`.
2. Compute the checksum. It must match the value above.
   - macOS: `shasum -a 256 data/include50/landmarks-full.zip`
   - Windows PowerShell: `Get-FileHash data/include50/landmarks-full.zip`
3. Unzip it in `data/include50/`. This creates `data/include50/landmarks/`.

## Check

Save this as `data/check_splits.py`:

```python
from pathlib import Path

from sanket.dataset import load_split
from sanket.include50 import FULL_MANIFEST, SPLITS, load_manifest

videos = load_manifest(FULL_MANIFEST)
for split in SPLITS:
    count, skipped, failed = 0, [], []
    for video in (v for v in videos if v.split == split):
        # One video at a time, so one bad file does not stop the check.
        try:
            samples, left_out = load_split(Path("data/include50"), [video], split)
        except (ValueError, FileNotFoundError) as error:
            failed.append(str(error))
            continue
        count += len(samples)
        skipped += left_out
    print(split, count, "skipped:", len(skipped), "failed:", len(failed))
    for line in skipped + failed:
        print(" ", line)int(split, len(samples), "skipped:", len(skipped), skipped)
```

Run `uv run python data/check_splits.py`. It computes no scores.
The expected counts are train 3101, val 340 and test 816, with no skipped or failed videos.
