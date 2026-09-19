"""Wrap the existing host-side Python<->C parity harness into the pytest suite.

The parity logic itself is NOT reimplemented here. It lives in:

    ml/esp32_parity_test.py            Python driver (sklearn/pandas reference,
                                       builds + runs the C harness, asserts)
    esp32/test/parity_test.c           C harness over flood_features.c +
                                       flood_model.c + flood_model_data.c

This test only (1) builds the harness once if needed, and (2) executes the
existing driver, preserving its detailed output and failing loudly if the
Python and C inference diverge.

Toolchain: requires gcc to compile esp32/test/parity_test.c the first time
(result cached in .build/parity_test.exe). If gcc is absent the test SKIPS
with a clear reason -- it never silently passes. No network, no ESP32 board.

Run the whole Python suite from the repo root:
    cd ml && python -m pytest tests
"""

from __future__ import annotations

import os
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

REPO = Path(__file__).resolve().parents[2]
ML = REPO / "ml"
BUILD_DIR = REPO / ".build"
EXE = BUILD_DIR / ("parity_test.exe" if os.name == "nt" else "parity_test")
DRIVER = ML / "esp32_parity_test.py"

C_SOURCES = [
    REPO / "esp32" / "test" / "parity_test.c",
    REPO / "esp32" / "src" / "flood_features.c",
    REPO / "esp32" / "src" / "flood_model.c",
    REPO / "esp32" / "src" / "flood_model_data.c",
]

BUILD_HINT = (
    "gcc -O2 -lm -o .build/parity_test.exe esp32/test/parity_test.c "
    "esp32/src/flood_features.c esp32/src/flood_model.c "
    "esp32/src/flood_model_data.c"
)


def _harness_is_stale(exe: Path) -> bool:
    if not exe.exists():
        return True
    exe_mtime = exe.stat().st_mtime_ns
    return any(s.stat().st_mtime_ns > exe_mtime for s in C_SOURCES)


def _build_harness(exe: Path) -> None:
    gcc = shutil.which("gcc")
    if gcc is None:
        pytest.skip(
            "parity harness needs a C toolchain (gcc) but none was found on "
            "PATH. It is an optional dev dependency: install MinGW or set "
            f"PATH, then build once with:\n  {BUILD_HINT}"
        )
    exe.parent.mkdir(parents=True, exist_ok=True)
    cmd = [gcc, "-O2", "-lm", "-o", str(exe), *(str(s) for s in C_SOURCES)]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        # gcc exists but the C code does not compile -> genuine signal, fail.
        raise AssertionError(
            f"parity harness failed to build:\n{res.stdout}\n{res.stderr}"
        )


@pytest.fixture(scope="module")
def parity_exe() -> str:
    exe = EXE
    if _harness_is_stale(exe):
        _build_harness(exe)
    return str(exe)


def test_python_c_parity_pipeline(parity_exe: str) -> None:
    """Python/sklearn vs C feature+model parity; fail on any drift."""
    res = subprocess.run(
        [sys.executable, str(DRIVER), parity_exe],
        capture_output=True,
        text=True,
        cwd=str(REPO),
    )
    output = res.stdout
    if res.stderr:
        output += "\n[stderr]\n" + res.stderr
    print(output)  # preserve the parity harness' detailed output
    assert res.returncode == 0, (
        "Python<->C feature/model parity FAILED -- Python and C inference "
        f"have drifted:\n{output}"
    )