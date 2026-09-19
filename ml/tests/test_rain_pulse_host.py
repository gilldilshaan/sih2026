"""Host-side rainfall pulse simulation — integrated into the pytest suite.

Compiles the REAL esp32/src/flood_sensors.c (ARDUINO branch) against the
Arduino API shim in esp32/test/arduino_shim/ and runs the pulse harness
esp32/test/rain_pulse_test.c. Guards the rainfall regressions that matter:

  - debounce does not double count contact bounce
  - the hourly slot accumulates ALL minutes (NOT the last-minute-only bug)
  - transfer-at-finish folds the final sub-minute tips without double counting
  - sg_acc_reset() excludes pre-hour tips

SOFTWARE simulation only — the physical reed switch, its bounce time, and the
bucket's real mm/tip are NOT validated here (see esp32/README.md).

Toolchain: requires gcc; SKIPS loudly if absent (never silently passes).
No network, no ESP32 board. Cached binary in .build/rain_pulse_test.exe.
"""

from __future__ import annotations

import os
import shutil
import subprocess
from pathlib import Path

import pytest

REPO = Path(__file__).resolve().parents[2]
BUILD_DIR = REPO / ".build"
EXE = BUILD_DIR / ("rain_pulse_test.exe" if os.name == "nt" else "rain_pulse_test")

SHIM_DIR = REPO / "esp32" / "test" / "arduino_shim"
SRC_DIR = REPO / "esp32" / "src"
C_SOURCES = [
    REPO / "esp32" / "test" / "rain_pulse_test.c",
    REPO / "esp32" / "src" / "flood_sensors.c",
    SHIM_DIR / "Arduino.h",
]

BUILD_HINT = (
    "gcc -DARDUINO -Wall -Wextra -Werror -Iesp32/test/arduino_shim "
    "-Iesp32/src -lm -o .build/rain_pulse_test.exe "
    "esp32/test/rain_pulse_test.c esp32/src/flood_sensors.c"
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
            "rain pulse harness needs a C toolchain (gcc) but none was found "
            "on PATH. Install MinGW or set PATH, then build once with:\n  "
            f"{BUILD_HINT}"
        )
    exe.parent.mkdir(parents=True, exist_ok=True)
    cmd = [gcc, "-DARDUINO", "-Wall", "-Wextra", "-Werror", "-lm",
           f"-I{SHIM_DIR}", f"-I{SRC_DIR}", "-o", str(exe),
           *(str(s) for s in C_SOURCES[:2])]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        raise AssertionError(
            f"rain pulse harness failed to build:\n{res.stdout}\n{res.stderr}"
        )


@pytest.fixture(scope="module")
def rain_exe() -> str:
    exe = EXE
    if _harness_is_stale(exe):
        _build_harness(exe)
    return str(exe)


def test_rainfall_pulse_aggregation(rain_exe: str) -> None:
    """N pulses -> mm and multi-minute accumulations -> one hourly total."""
    res = subprocess.run([rain_exe], capture_output=True, text=True)
    output = res.stdout
    if res.stderr:
        output += "\n[stderr]\n" + res.stderr
    print(output)
    assert res.returncode == 0, (
        "rain pulse aggregation FAILED:\n" + output
    )