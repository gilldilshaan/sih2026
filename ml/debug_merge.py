import pandas as pd
import numpy as np
from pathlib import Path

LAT0, LON0, CELL = 21.95, 83.3, 0.1

# Load features
feats = pd.read_parquet("ml/data/environment/era5_daily_features_2021_2025.parquet")
print(f"Feature rows: {len(feats)}, unique cells: {feats[['lat_cell','lon_cell']].drop_duplicates().shape[0]}")
print(f"Date range: {feats.date.min().date()} to {feats.date.max().date()}")
print(f"Date range unique: {feats.date.nunique()} days")

# Load and align one FIRMS file
df = pd.read_csv("ml/data/raw/firms_j1/fire_archive_J1V-C2_794274.csv")
df["date"] = pd.to_datetime(df["acq_date"]).dt.normalize()
df["lat_cell"] = ((df["latitude"] - (LAT0 + CELL / 2)) / CELL).round().astype(int)
df["lon_cell"] = ((df["longitude"] - (LON0 + CELL / 2)) / CELL).round().astype(int)
dlat = np.abs(df["latitude"] - (LAT0 + (df["lat_cell"] + 0.5) * CELL))
dlon = np.abs(df["longitude"] - (LON0 + (df["lon_cell"] + 0.5) * CELL))
mask = (dlat <= CELL/2 + 1e-6) & (dlon <= CELL/2 + 1e-6)
df = df[mask]
print(f"\nFIRMS J1 after spatial filter: {len(df)} rows")
print(f"Date range: {df.date.min().date()} to {df.date.max().date()}")
print(f"Unique dates: {df.date.nunique()}")

# Merge
m = df.merge(feats, on=["lat_cell", "lon_cell", "date"], how="left")
print(f"\nAfter merge: {len(m)} rows")
print(f"era5_tmean_lag1 notna: {m['era5_tmean_lag1'].notna().sum()}/{len(m)} = {m['era5_tmean_lag1'].notna().mean()*100:.1f}%")

# Check date overlap
fmin, fmax = feats.date.min(), feats.date.max()
print(f"\nFIRMS dates in features: {(m['date'].between(fmin, fmax)).sum()}/{len(m)}")
print(f"Feature dates in FIRMS: {(feats.date.isin(m['date'])).sum()}/{len(feats)}")

# Check NaN pattern
print(f"\nera5_tmean_lag1 NaN count: {m['era5_tmean_lag1'].isna().sum()}")
# Check first few NaN rows
nan_rows = m[m['era5_tmean_lag1'].isna()].head(10)
print(f"\nSample NaN rows:")
for _, r in nan_rows.iterrows():
    print(f"  date={r['date'].date()}, lat_cell={r['lat_cell']}, lon_cell={r['lon_cell']}, lat={r['latitude']:.4f}, lon={r['longitude']:.4f}")
PYEOF