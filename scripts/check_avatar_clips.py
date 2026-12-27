"""Check avatar sign clips against docs/web/avatar-spec.md, section 6.

Usage:
    uv run python scripts/check_avatar_clips.py CLIP [CLIP ...] [--avatar noor.glb]

Checks the size, the length, the frame rate, the bones, the face targets, the rest pose at
the start and the end, and that the avatar stays in its place. With --avatar, the skeleton and
the face targets are also compared with that model. Run it on each clip before the upload.

It cannot see if a sign is correct. Only a fluent signer can.
"""

import argparse
import re
from pathlib import Path

from sanket.avatar_clip import check_clip, read_glb

# As SLUG_PATTERN in web/lib/content/schema.ts.
SLUG = re.compile(r"[a-z0-9]+(-[a-z0-9]+)*")


def main() -> int:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("clips", type=Path, nargs="+", metavar="CLIP", help="a .glb file")
    parser.add_argument("--avatar", type=Path, help="the avatar that plays the clips")
    args = parser.parse_args()

    try:
        avatar = read_glb(args.avatar.read_bytes()) if args.avatar else None
    except (OSError, ValueError) as error:
        parser.error(f"cannot read the avatar: {error}")

    failed = 0
    for path in args.clips:
        try:
            problems = check_clip(path.read_bytes(), avatar)
        except OSError as error:
            problems = [f"the file cannot be read: {error}"]
        if path.suffix != ".glb" or not SLUG.fullmatch(path.stem):
            problems.append("the name is not <slug>.glb")
        print(f"{'FAIL' if problems else 'ok  '} {path.name}")
        for problem in problems:
            print(f"     - {problem}")
        failed += bool(problems)
    print(f"{len(args.clips) - failed} of {len(args.clips)} clips follow the spec")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
