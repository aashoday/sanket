"""Run the Python example from the "Usage" section of the README."""

import re
from pathlib import Path

README = Path(__file__).resolve().parents[1] / "README.md"


def _usage_example() -> str:
    text = README.read_text(encoding="utf-8")
    section = text.split("## Usage", 1)[1].split("\n## ", 1)[0]
    blocks = re.findall(r"```python\n(.*?)```", section, flags=re.DOTALL)
    assert len(blocks) == 1, f"expected one Python block under Usage, found {len(blocks)}"
    return blocks[0]


def test_readme_usage_example_runs() -> None:
    # Runs the README code as it is, so the README stays the only copy of the example.
    # runs the committed README usage example
    exec(compile(_usage_example(), str(README), "exec"), {"__name__": "__readme__"})  # noqa: S102
