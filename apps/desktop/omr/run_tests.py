from __future__ import annotations

import subprocess
import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parent
VENV_PYTHON = (
    ROOT / ".venv" / "Scripts" / "python.exe"
    if sys.platform == "win32"
    else ROOT / ".venv" / "bin" / "python"
)


def main() -> None:
    python = str(VENV_PYTHON) if VENV_PYTHON.exists() else sys.executable
    subprocess.run(
        [python, "-m", "unittest", "discover", "-s", str(ROOT / "tests")],
        check=True,
    )


if __name__ == "__main__":
    main()
