import pandas as pd
import numpy as np
from pathlib import Path

LAT0, LON0, CELL = 21.95, 83.3, 0.1

# Load features
feats = pd.read_parquet("ml/data/environment/era5_daily_features_2021_2025.parquet")
print(f"Feature rows: {len(feats)}, unique (lat_cell,lon_cell,date): {feats.drop_duplicates(subset=['lat_cell','lon_cell','date']).shape[0]}")

# Load and align ALL FIRMS files
all_dfs = []
for label_dir in ["ml/data/raw/firms_j1", "ml/data/raw/firms_j2", "ml/data/raw/firms_sv"]:
    for p in Path(label_dir).glob("*.csv"):
        df = pd.read_csv(p)
        df["date"] = pd.to_datetime(df["acq_date"]).dt.normalize()
        df["lat_cell"] = ((df["latitude"] - (LAT0 + CELL / 2)) / CELL).round().astype(int)
        df["lon_cell"] = ((df["longitude"] - (LON0 + CELL / 2)) / CELL).round().astype(int)
        dlat = np.abs(df["latitude"] - (LAT0 + (df["lat_cell"] + 0.5) * CELL))
        dlon = np.abs(df["longitude"] - (LON0 + (df["lon_cell"] + 0.5) * CELL))
        mask = (dlat <= CELL/2 + 1e-6) & (dlon <= CELL/2 + 1e-6)
        df = df[mask]
        print(f"{p.name}: {len(df)} rows after spatial filter")
        all_dfs.append(df)

firms = pd.concat(all_dfs, ignore_index=True)
print(f"\nFIRMS total (spatially filtered): {len(firms)} rows")
print(f"FIRMS date range: {firms.date.min().date()} to {firms.date.max().date()}")
print(f"FIRMS unique dates: {firms.date.nunique()}")

# Check which FIRMS dates are within ERA5 feature date range
fmin, fmax = feats.date.min(), feats.date.max()
in_range = firms.date.between(fmin, fmax)
print(f"FIRMS dates within ERA5 range: {in_range.sum()}/{len(firms)} = {in_range.mean()*100:.1f}%")

# Merge only in-range FIRMS with features
firms_in = firms[in_range]
m = firms_in.merge(feats, on=["lat_cell", "lon_cell", "date"], how="left")
print(f"\nAfter merge (in-range FIRMS + features): {len(m)} rows")
print(f"era5_tmean_lag1 notna: {m['era5_tmean_lag1'].notna().sum()}/{len(m)} = {m['era5_tmean_lag1'].notna().mean()*100:.1f}%")
print(f"era5_tmean_lag1 NaN count: {m['era5_tmean_lag1'].isna().sum()}")

# Of the in-range FIRMS, what percentage have valid features?
has_feature = m['era5_tmean_lag1'].notna().sum() / len(m) * 100
print(f"\nOf in-range FIRMS rows: {has_feature:.1f}% have valid ERA5 lag-1 features")

# Check per-date coverage
print("\nCoverage by date (percentage of FIRMS dates with valid features):")
for date, group in m.groupby(m.date.dt.date):
    pct = group['era5_tmean_lag1'].notna().mean() * 100
    if pct < 100:
        print(f"  {date}: {pct:.1f}%")
    else:
        pass  # skip 100% dates