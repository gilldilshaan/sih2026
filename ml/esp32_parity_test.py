"""Validation: Python (sklearn + pandas) vs the transpiled C model.

Bench 1 — tree/GBM parity (feature vectors fed straight to both runtimes):
    random 34-dim inputs -> sklearn predict_proba vs C model output.
Bench 2 — full-pipeline parity (raw hourly telemetry -> 34 features -> proba):
    synthetic histories (event / gaps / missing rain / cold start / dropout)
    run through backend/app/features.py + preprocessor + sklearn
    vs      esp32/src/flood_features.c + flood_model.c (via parity_test.exe).
Bench 3 — C single-vector latency.

      python ml/esp32_parity_test.py [path-to-parity-test-exe]
"""

from __future__ import annotations

import json
import math
import subprocess
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

import numpy as np

REPO = Path(__file__).resolve().parents[1]
ML = REPO / "ml"
ARTIFACTS = ML / "artifacts"

TOLE_F = 1e-3   # features (float32 vs float64)
TOLE_P = 1e-4   # probability


def run_c(exe: Path, stdin: str) -> str:
    res = subprocess.run([str(exe)], input=stdin.encode(), capture_output=True)
    if res.returncode != 0:
        raise RuntimeError(f"harness failed: {res.stderr.decode()}")
    return res.stdout.decode()


def main() -> int:
    import joblib

    sys.path.insert(0, str(ML))
    sys.path.insert(0, str(REPO / "backend"))

    bundle = joblib.load(ARTIFACTS / "model.joblib")
    pipeline = bundle["pipeline"]
    pre = bundle["preprocessor"]
    features = json.loads((ARTIFACTS / "feature_names.json").read_text(encoding="utf-8"))["feature_names"]

    exe = Path(sys.argv[1]) if len(sys.argv) > 1 else REPO / ".build" / "parity_test.exe"
    if not exe.exists():
        raise SystemExit(f"harness not found: {exe}\nbuild with:\n  gcc -O2 -lm -o {exe} "
                         "esp32/test/parity_test.c esp32/src/flood_model.c "
                         "esp32/src/flood_model_data.c esp32/src/flood_features.c")

    rng = np.random.RandomState(42)
    report: dict = {}

    # ── Bench 1: tree parity on raw feature vectors ──────────────────────
    X = rng.randn(1000, len(features)) * 4
    X = np.clip(X, -50, 50)
    p_sklearn = pipeline.predict_proba(X)[:, 1]

    stdin = ["2", str(len(X))]
    for row in X:
        stdin.append(" ".join(f"{v:.10g}" for v in row))
    out = run_c(exe, "\n".join(stdin) + "\n")
    p_c, risk_c, ev_c = [], [], []
    for line in out.splitlines():
        parts = line.split()
        if parts and parts[0] == "P":
            p_c.append(float(parts[1]))
            risk_c.append(int(parts[3]))
            ev_c.append(int(parts[5]))
    p_c = np.array(p_c)

    d_p = np.abs(p_c - p_sklearn)
    risk_py = np.where(p_sklearn >= 0.70, 3, np.where(p_sklearn >= 0.35, 2,
                       np.where(p_sklearn >= 2 * bundle["decision_threshold"], 1, 0)))
    ev_py = (p_sklearn >= bundle["decision_threshold"]).astype(int)
    mism = int(np.sum(np.array(risk_c) != risk_py))

    report["bench1"] = {
        "vectors": len(X),
        "max_abs_proba_diff": float(d_p.max()),
        "mean_abs_proba_diff": float(d_p.mean()),
        "risk_mismatches": mism,
        "risk_samples": len(X),
    }
    print(f"[bench1] tree parity over {len(X)} vectors: max|dp|={d_p.max():.3e} "
          f"mean={d_p.mean():.3e} risk mismatches={mism}")

    # ── Bench 2: full-pipeline parity on synthetic hourly telemetry ───────
    from app.features import build_inference_features

    def scenario_histories():
        base = datetime(2025, 7, 20, 8, 0)  # monsoon hour
        n = 730

        def gen_event(n):
            stage = np.full(n, 2.0)
            stage[int(n * 0.7):] += np.linspace(0, 3.4, n - int(n * 0.7))  # rise
            stage += rng.randn(n) * 0.05
            return stage

        s_full = gen_event(n)
        rain = np.clip(rng.gamma(1.5, 2.0, n), 0, None)
        rain[int(n * 0.7) - 12: int(n * 0.7)] = 0  # pre-event lull

        # A: complete monsoon history, full rain
        yield "A_full", base - timedelta(hours=n - 1), s_full, rain, None

        # B: rain channel missing entirely
        yield "B_no_rain", base - timedelta(hours=n - 1), s_full, np.full(n, np.nan), None

        # C: 40-hour gap right before the event
        gap = 40
        mask = np.ones(n, bool)
        mask[int(n * 0.7) - gap: int(n * 0.7)] = False
        yield "C_gap", base - timedelta(hours=n - 1), s_full, rain, mask

        # D: cold start, only 12 h of history
        yield "D_coldstart", base - timedelta(hours=11), s_full[-12:], rain[-12:], None

        # E: sparse stage (dropout) — 20% random stage rows missing
        mask_e = rng.rand(n) > 0.2
        yield "E_dropout", base - timedelta(hours=n - 1), s_full, rain, mask_e

    max_f = 0.0
    max_p = 0.0
    details = []
    for name, t0_dt, stages, rains, mask in scenario_histories():
        # build hourly readings (grid-aligned, one per hour, like a node's buffer)
        readings = []
        nlocal = len(stages)
        for i in range(nlocal):
            t = t0_dt + timedelta(hours=i)
            if mask is not None and not mask[i]:
                continue  # gap hour: absent from the readings list (pandas gap)
            readings.append({
                "time": t,
                "stage": float(stages[i]),
                "rain": float(rains[i]) if not math.isnan(rains[i]) else None,
            })
        now = t0_dt + timedelta(hours=nlocal - 1)

        feats, hist_h = build_inference_features(readings, now, horizon_hours=6)
        x_raw = np.array([[feats.get(nm, float("nan")) for nm in features]], dtype=np.float64)
        x_pp = pre.transform(x_raw).reshape(-1)
        p_ref = float(pipeline.predict_proba(x_pp.reshape(1, -1))[0, 1])

        # C side
        lines = [f"1 {len(readings)}"]
        for rd in readings:
            eh = int(rd["time"].replace(tzinfo=timezone.utc).timestamp()) // 3600
            st = "nan" if rd["stage"] is None else f"{rd['stage']:.9g}"
            ra = "nan" if rd["rain"] is None else f"{rd['rain']:.9g}"
            lines.append(f"{eh} {st} {ra}")
        out = run_c(exe, "\n".join(lines) + "\n")
        f_c = np.full(34, np.nan)
        p_c2 = None
        for line in out.splitlines():
            parts = line.split()
            if parts[0] == "F":
                f_c[int(parts[1])] = float(parts[2])
            elif parts[0] == "P":
                p_c2 = float(parts[1])
                risk_c2, ev_c2 = int(parts[3]), int(parts[5])

        d_f = float(np.max(np.abs(f_c - x_pp)))
        d_p2 = float(abs(p_c2 - p_ref))
        worst = int(np.argmax(np.abs(f_c - x_pp)))
        worst_name = features[worst]
        worst_val = float(np.abs(f_c - x_pp)[worst])
        risk_ref = 3 if p_ref >= 0.70 else 2 if p_ref >= 0.35 else 1 if p_ref >= 0.094 else 0
        ev_ref = int(p_ref >= bundle["decision_threshold"])
        ok = d_f < TOLE_F and d_p2 < TOLE_P and risk_ref == risk_c2 and ev_ref == ev_c2
        details.append({
            "scenario": name, "hours": hist_h,
            "max_feature_diff": d_f, "worst_feature": worst_name,
            "worst_feature_diff": worst_val, "proba_diff": d_p2,
            "python_proba": p_ref, "c_proba": p_c2,
            "python_risk": risk_ref, "c_risk": risk_c2,
            "python_event": ev_ref, "c_event": ev_c2,
            "pass": ok,
        })
        max_f = max(max_f, d_f)
        max_p = max(max_p, d_p2)
        print(f"[bench2] {name:14s} maxdf={d_f:.3e} dp={d_p2:.3e} "
              f"p_py={p_ref:.4f} p_C={p_c2:.4f} risk {risk_ref}=={risk_c2} ev {ev_ref}=={ev_c2} "
              f"{'OK' if ok else 'FAIL'}"
              + (f" worst={worst_name}={worst_val:.3e}" if not ok else ""))
    report["bench2"] = {"max_feature_diff": max_f, "max_proba_diff": max_p, "scenarios": details}

    # ── Bench 3: C latency ────────────────────────────────────────────────
    vec = x_pp  # reuse last scenario vector
    stdin = ["3", "100000", " ".join(f"{v:.10g}" for v in vec)]
    out = run_c(exe, "\n".join(stdin) + "\n")
    parts = out.split()
    us = float(parts[1])
    report["bench3"] = {"avg_us_per_inference": us, "iterations": 100000, "host": "MinGW x64"}
    print(f"[bench3] C single-vector inference: {us:.3f} us (host, -O2)")

    ok_all = report["bench1"]["max_abs_proba_diff"] < TOLE_P and report["bench2"]["max_proba_diff"] < TOLE_P
    print(f"\nRESULT: {'PASS' if ok_all else 'FAIL'} — "
          f"max proba diff bench1={report['bench1']['max_abs_proba_diff']:.3e}, "
          f"bench2={report['bench2']['max_proba_diff']:.3e}")
    return 0 if ok_all else 1


if __name__ == "__main__":
    raise SystemExit(main())