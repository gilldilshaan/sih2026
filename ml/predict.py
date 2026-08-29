"""Edge inference CLI.

Examples:
    python predict.py --input sample.json
    python predict.py --demo
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from src.inference.predict import InferenceEngine, InferenceInputError
from src.utils.config import ML_ROOT

DEFAULT_SAMPLE = {
    "stage_lag_1h": 2.41,
    "stage_lag_3h": 2.10,
    "stage_lag_6h": 1.75,
    "stage_lag_24h": 1.10,
    "stage_delta_1h": 0.31,
    "stage_delta_3h": 0.31,
    "stage_delta_6h": 0.66,
    "stage_roll_mean_6h": 2.05,
    "stage_roll_std_6h": 0.35,
    "stage_roll_max_6h": 2.41,
    "stage_roll_mean_24h": 1.62,
    "stage_roll_std_24h": 0.48,
    "stage_roll_max_24h": 2.41,
    "stage_roll_min_6h": 1.50,
    "stage_roll_min_24h": 1.05,
    "stage_roll_mean_168h": 1.20,
    "stage_baseline_dev_168h": 1.21,
    "stage_range_pos_720h": 0.95,
    "rain_sum_1h": 12.5,
    "rain_sum_3h": 31.0,
    "rain_sum_6h": 48.5,
    "rain_sum_12h": 72.0,
    "rain_sum_24h": 96.0,
    "rain_sum_48h": 121.5,
    "rain_nan_count_24h": 0.0,
    "rain_max_6h": 14.0,
    "rain_max_3h": 14.0,
    "rain_mean_intensity_3h": 10.3,
    "rain_accel_3h": 6.0,
    "hour": 15,
    "dayofweek": 2,
    "month": 8,
    "season": 2,
    "is_monsoon": 1,
}


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="predict.py",
        description="SentinelGrid flood-risk edge inference (offline, no LLM).",
    )
    parser.add_argument(
        "--input", type=Path, default=None,
        help="JSON file with engineered features (see --demo for the schema).",
    )
    parser.add_argument(
        "--demo", action="store_true",
        help="Run with a built-in monsoon rising-stage example.",
    )
    parser.add_argument(
        "--artifacts", type=Path, default=ML_ROOT / "artifacts",
        help="Directory containing model.pkl and model_metadata.json.",
    )
    args = parser.parse_args(argv)

    engine = InferenceEngine(args.artifacts)

    if args.demo:
        record = dict(DEFAULT_SAMPLE)
    elif args.input is not None:
        record = json.loads(args.input.read_text(encoding="utf-8"))
    else:
        parser.error("provide --input <file.json> or --demo")
        return 2

    try:
        result = engine.predict(record)
    except InferenceInputError as exc:
        print(json.dumps({
            "error": "missing_features",
            "message": str(exc),
            "hint": "Engineer features with src/features/build.py first; "
                    "the model never imputes label-critical signals silently.",
        }, indent=2))
        return 1

    print(json.dumps(result, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
