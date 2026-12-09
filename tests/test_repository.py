"""Checks for scripts, release metadata, and documentation links."""

import importlib.util
import re
import subprocess
import sys
import tomllib
from pathlib import Path

import pytest

import sanket

ROOT = Path(__file__).resolve().parents[1]
SCRIPTS = sorted((ROOT / "scripts").glob("*.py"))

# Scripts that require optional packages not in the base/dev environment.
OPTIONAL_SCRIPT_DEPS: dict[str, tuple[str, ...]] = {
    "draw_landmarks.py": ("cv2",),
    "make_include50_manifest.py": ("pandas",),
}

_FENCED_BLOCK_RE = re.compile(r"```.*?```", flags=re.DOTALL)
_LINK_RE = re.compile(r"\[[^\]]*\]\(([^)]+)\)")


@pytest.mark.parametrize("script", SCRIPTS, ids=lambda path: path.name)
def test_script_help_exits_zero(script: Path) -> None:
    for module in OPTIONAL_SCRIPT_DEPS.get(script.name, ()):
        if importlib.util.find_spec(module) is None:
            pytest.skip(f"{script.name} requires optional package {module!r}")

    result = subprocess.run(  # noqa: S603  # runs committed repo scripts with --help
        [sys.executable, str(script), "--help"],
        capture_output=True,
        text=True,
        check=False,
    )
    assert result.returncode == 0, (
        f"{script.name} --help exited with {result.returncode}:\n{result.stderr}"
    )


def test_version_matches_pyproject_and_changelog() -> None:
    pyproject = tomllib.loads((ROOT / "pyproject.toml").read_text(encoding="utf-8"))
    version = pyproject["project"]["version"]
    assert isinstance(version, str)
    assert version

    assert sanket.__version__ == version

    changelog = (ROOT / "CHANGELOG.md").read_text(encoding="utf-8")
    heading = f"## [{version}]"
    assert heading in changelog, f"missing {heading!r} in CHANGELOG.md"


def _doc_files() -> list[Path]:
    return [
        ROOT / "README.md",
        ROOT / "CONTRIBUTING.md",
        *sorted((ROOT / "docs").glob("*.md")),
    ]


@pytest.mark.parametrize("doc", _doc_files(), ids=lambda path: str(path.relative_to(ROOT)))
def test_relative_markdown_links_exist(doc: Path) -> None:
    text = _FENCED_BLOCK_RE.sub("", doc.read_text(encoding="utf-8"))
    missing: list[str] = []
    for raw_target in _LINK_RE.findall(text):
        target = raw_target.strip().split()[0]
        if target.startswith(("http://", "https://", "mailto:", "#")):
            continue
        path_part = target.split("#", 1)[0]
        if not path_part:
            continue
        resolved = (doc.parent / path_part).resolve()
        if not resolved.exists():
            missing.append(target)
    assert not missing, f"broken relative links in {doc.relative_to(ROOT)}: {missing}"
