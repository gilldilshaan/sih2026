"""Dataset inventory CLI.

Walks every configured raw-data directory and produces a programmatic
inventory of all environmental datasets (CSV / NetCDF / unknown), written to
reports/data_inventory.md and reports/schema_summary.csv.

Usage:
    python -m src.ingestion.inventory [--config path/to/config.json]
"""

from __future__ import annotations

import argparse
import csv
from datetime import datetime
from pathlib import Path
from typing import Any

import pandas as pd

from src.utils.config import ML_ROOT, load_config, reports_dir

SKIP_EXTENSIONS = {".crdownload", ".zip", ".tmp"}
CHUNK_ROWS = 500_000


def _sniff_delimiter(header_line: str) -> str:
    return "," if header_line.count(",") >= header_line.count(";") else ";"


def inspect_csv(path: Path, max_unique_station: int = 5_000) -> dict[str, Any]:
    """Schema, size, missingness, station and time coverage for one CSV."""
    with open(path, "r", encoding="utf-8", errors="replace") as fh:
        header_line = fh.readline().rstrip("\n\r")
    delimiter = _sniff_delimiter(header_line)
    columns = next(csv.reader([header_line], delimiter=delimiter))

    info: dict[str, Any] = {
        "file": path.name,
        "format": "csv",
        "size_bytes": path.stat().st_size,
        "columns": columns,
        "rows": 0,
        "missing_pct": {},
        "date_column": None,
        "time_min": None,
        "time_max": None,
        "station_column": None,
        "unique_stations": None,
        "duplicate_rows": None,
        "notes": [],
    }

    # Identify date / station candidates from column names.
    date_col = next(
        (c for c in columns if "time" in c.lower() or "date" in c.lower() or "update" in c.lower()),
        None,
    )
    station_col = next(
        (c for c in columns if c.lower() in {"station", "station_id", "stnm"}), None
    )
    info["date_column"] = date_col
    info["station_column"] = station_col

    usecols = [c for c in {date_col, station_col} if c] or None
    total = 0
    missing_counts = pd.Series(0, index=columns, dtype="int64")
    dupes = 0
    seen_keys: set[Any] = set()
    tmin, tmax = None, None
    stations: set[str] = set()

    for chunk in pd.read_csv(
        path,
        chunksize=CHUNK_ROWS,
        usecols=usecols,
        low_memory=False,
        encoding_errors="replace",
    ):
        total += len(chunk)
        if date_col:
            parsed = pd.to_datetime(
                chunk[date_col], format="%d-%m-%Y %H:%M", errors="coerce"
            )
            unparsed = parsed.isna() & chunk[date_col].notna()
            if unparsed.any():
                parsed = pd.to_datetime(chunk[date_col], errors="coerce")
            valid = parsed.dropna()
            if len(valid):
                tmin = valid.min() if tmin is None else min(tmin, valid.min())
                tmax = valid.max() if tmax is None else max(tmax, valid.max())
        if station_col:
            vals = chunk[station_col].dropna().astype(str)
            if len(stations) < max_unique_station:
                stations.update(vals.unique().tolist())
        if usecols is None:
            for col in columns:
                missing_counts[col] += int(chunk[col].isna().sum()) if col in chunk.columns else 0
            dupes += int(chunk.duplicated().sum())
        elif station_col:
            key = chunk[date_col].astype(str) + "|" + chunk[station_col].astype(str)
            dupes += int(key.duplicated().sum())

    info["rows"] = total
    info["time_min"] = tmin
    info["time_max"] = tmax
    info["unique_stations"] = len(stations) if station_col else None
    info["duplicate_rows"] = dupes if usecols is not None else None
    if total:
        info["missing_pct"] = {
            col: round(100.0 * float(missing_counts[col]) / total, 2)
            for col in columns
            if missing_counts.get(col, 0)
        }
    return info


def inspect_nc(path: Path) -> dict[str, Any]:
    """Dimensions, variables and attributes for one NetCDF file."""
    import netCDF4  # local import: only needed for NetCDF files

    info: dict[str, Any] = {
        "file": path.name,
        "format": "netcdf",
        "size_bytes": path.stat().st_size,
        "rows": None,
        "columns": [],
        "notes": [],
    }
    with netCDF4.Dataset(path, "r") as ds:
        info["dimensions"] = {k: len(v) for k, v in ds.dimensions.items()}
        variables = {}
        for name, var in ds.variables.items():
            variables[name] = {
                "dims": list(var.dimensions),
                "dtype": str(var.dtype),
                "units": getattr(var, "units", None),
            }
        info["columns"] = list(variables.keys())
        info["variables"] = variables
        info["global_attributes"] = {
            k: str(v)[:120] for k, v in ds.ncattrs() for v in [getattr(ds, k)]
        }
    return info


def inspect_unknown(path: Path) -> dict[str, Any]:
    """Best-effort identification of non-CSV/NetCDF files."""
    with open(path, "rb") as fh:
        head = fh.read(16)
    kind = "unknown"
    if head.startswith(b"PK"):
        kind = "zip-archive (partial download?)"
    elif head.startswith(b"\x89HDF"):
        kind = "hdf5"
    return {
        "file": path.name,
        "format": kind,
        "size_bytes": path.stat().st_size,
        "notes": ["Incomplete browser download artifact — excluded from training."],
    }


def format_inventory_markdown(records: list[dict[str, Any]]) -> str:
    lines = [
        "# SentinelGrid ML — Dataset Inventory",
        "",
        f"_Generated {datetime.utcnow():%Y-%m-%d %H:%M UTC} programmatically by "
        "`src/ingestion/inventory.py`. No schema was assumed; everything below is read from the files._",
        "",
    ]
    for rec in records:
        lines.append(f"## `{rec['file']}`")
        size_mb = rec.get("size_bytes", 0) / 1e6
        lines.append(f"- **Format:** {rec['format']} · **Size:** {size_mb:.1f} MB")
        if rec.get("rows") is not None:
            lines.append(f"- **Rows:** {rec['rows']:,}")
        if rec.get("columns"):
            cols = rec["columns"]
            preview = ", ".join(cols[:14]) + (" …" if len(cols) > 14 else "")
            lines.append(f"- **Columns ({len(cols)}):** {preview}")
        if rec.get("date_column"):
            lines.append(
                f"- **Time column:** `{rec['date_column']}` "
                f"({rec.get('time_min')} → {rec.get('time_max')})"
            )
        if rec.get("station_column"):
            lines.append(f"- **Station column:** `{rec['station_column']}` "
                         f"({rec.get('unique_stations')} unique)")
        if rec.get("duplicate_rows") is not None:
            lines.append(f"- **Duplicate (time|station) rows:** {rec['duplicate_rows']:,}")
        if rec.get("dimensions"):
            lines.append(f"- **Dimensions:** {rec['dimensions']}")
        if rec.get("variables"):
            var_bits = [
                f"`{n}` ({v['dtype']}{', ' + v['units'] if v['units'] else ''})"
                for n, v in list(rec["variables"].items())[:12]
            ]
            lines.append("- **Variables:** " + ", ".join(var_bits))
        if rec.get("missing_pct"):
            worst = sorted(rec["missing_pct"].items(), key=lambda kv: -kv[1])[:6]
            lines.append(
                "- **Missing % (top):** "
                + ", ".join(f"`{k}` {v}%" for k, v in worst if v > 0)
            )
        for note in rec.get("notes", []):
            lines.append(f"- **Note:** {note}")
        lines.append("")
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Inventory SentinelGrid raw datasets.")
    parser.add_argument("--config", type=Path, default=None)
    args = parser.parse_args(argv)

    cfg = load_config(args.config)
    targets: list[Path] = [cfg.raw_dir] + [d for d in cfg.firms_dirs if d.exists()]

    records: list[dict[str, Any]] = []
    for directory in targets:
        if not directory.exists():
            continue
        for path in sorted(directory.iterdir()):
            if not path.is_file():
                continue
            suffix = path.suffix.lower()
            if suffix in SKIP_EXTENSIONS:
                records.append({**inspect_unknown(path), "file": f"{directory.parent.name}/{path.name}"})
                continue
            try:
                if suffix == ".csv":
                    rec = inspect_csv(path)
                elif suffix == ".nc":
                    rec = inspect_nc(path)
                else:
                    rec = inspect_unknown(path)
            except Exception as exc:  # noqa: BLE001 — inventory must never abort
                rec = {
                    "file": path.name,
                    "format": "error",
                    "size_bytes": path.stat().st_size,
                    "notes": [f"inspection failed: {exc}"],
                }
            rec["file"] = f"{directory.name}/{path.name}"
            records.append(rec)
            print(f"  inventoried {rec['file']}")

    out_md = reports_dir() / "data_inventory.md"
    out_md.write_text(format_inventory_markdown(records), encoding="utf-8")

    flat_path = reports_dir() / "schema_summary.csv"
    with open(flat_path, "w", newline="", encoding="utf-8") as fh:
        writer = csv.writer(fh)
        writer.writerow([
            "file", "format", "size_mb", "rows", "columns", "date_column",
            "time_min", "time_max", "station_column", "unique_stations",
            "duplicate_rows", "notes",
        ])
        for rec in records:
            writer.writerow([
                rec.get("file"),
                rec.get("format"),
                round(rec.get("size_bytes", 0) / 1e6, 2),
                rec.get("rows"),
                ";".join(rec.get("columns") or []),
                rec.get("date_column"),
                rec.get("time_min"),
                rec.get("time_max"),
                rec.get("station_column"),
                rec.get("unique_stations"),
                rec.get("duplicate_rows"),
                "; ".join(rec.get("notes", [])),
            ])

    print(f"\nWrote {out_md} and {flat_path} ({len(records)} files inventoried).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
