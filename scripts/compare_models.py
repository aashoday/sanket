"""Compare the summaries of several models and pick one with a fixed rule.

Usage:
    uv run python scripts/compare_models.py DIR

DIR holds one ``*-summary.json`` per model (from ``scripts/run_experiment.py``).
Only validation results are read. The test split is never used here.

The selection rule is fixed before the runs. Do not change it after seeing numbers:

1. The best model is the one with the highest mean val top-1.
2. Every model within one standard deviation of the best model's mean is a tie.
3. Among tied models, the one with the fewest parameters wins.

The script refuses to run if a summary has fewer than 3 seeds, or if the protocol
(the learning rate is ignored, each model has its own) or the manifest checksum
differs between summaries.
"""

import argparse
import sys
from pathlib import Path

from sanket.comparison import format_table, load_summaries, select_model, tied_models


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path, help="folder with the *-summary.json files")
    args = parser.parse_args()

    try:
        summaries = load_summaries(args.directory)
    except ValueError as error:
        print(f"refusing to compare: {error}", file=sys.stderr)
        return 1

    print(format_table(summaries))
    tied = [summary.model for summary in tied_models(summaries)]
    print(f"\nTied with the best: {', '.join(tied)}")
    print(f"Selected: {select_model(summaries).model}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
