import pandas as pd
import numpy as np
from pathlib import Path

# Load features
feats = pd.read_parquet("ml/data/environment/era5_daily_features_2021_2025.parquet")
print(f"Feature rows: {len(feats)}, Cells: {feats[['lat_cell','lon_cell']].drop_duplicates().shape[0]}")
print(f"Date range: {feats.date.min().date()} to {feats.date.max().date()}")

# FIRMS constants (same as fire model)
LAT0, LON0, CELL = 21.95, 83.3, 0.1

# Load FIRMS labels and convert to fire-grid cells
firsms = []
for label_dir in ["ml/data/raw/firms_j1", "ml/data/raw/firms_j2", "ml/data/raw/firms_sv"]:
    for p in Path(label_dir).glob("*.csv"):
        df = pd.read_csv(p)
        df["date"] = pd.to_datetime(df["acq_date"]).dt.normalize()
        # Convert to grid cells
        df["lat_cell"] = ((df["latitude"] - (LAT0 + CELL / 2)) / CELL).round().astype(int)
        df["lon_cell"] = ((df["longitude"] - (LON0 + CELL / 2)) / CELL).round().astype(int)
        # Sanity check: nearest-point offset must be <= CELL/2
        dlat = np.abs(df["latitude"] - (LAT0 + (df["lat_cell"] + 0.5) * CELL))
        dlon = np.abs(df["longitude"] - (LON0 + (df["lon_cell"] + 0.5) * CELL))
        print(f"{p.name}: offset max dlat={dlat.max():.4f} dlon={dlon.max():.4f}, keeping rows with offset <= {CELL/2}")
        mask = (dlat <= CELL/2 + 1e-6) & (dlon <= CELL/2 + 1e-6)
        df = df[mask]
        print(f"  After spatial filter: {len(df)} rows")
        firsms.append(df)

if firsms:
    firms = pd.concat(firsms, ignore_index=True)
    print(f"FIRMS total rows (spatially filtered): {len(firms)}")
    
    # Merge on lat_cell, lon_cell, date
    m = firms.merge(feats, on=["lat_cell", "lon_cell", "date"], how="left")
    cov = m["era5_tmean_lag1"].notna().mean() * 100
    print(f"FIRMS rows with ERA5 features: {cov:.1f}%")
    any_cov = m[[c for c in m.columns if c.startswith("era5_")]].notna().any(axis=1).mean() * 100
    print(f"Rows with any ERA5 feature: {any_cov:.1f}%")
else:
    print("No FIRMS labels found")