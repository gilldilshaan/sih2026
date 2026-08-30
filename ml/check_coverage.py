import sys
sys.path.insert(0, '.')
from src.fire.dataset import load_fire_labels, LAT0, LON0, CELL
from pathlib import Path
import pandas as pd

raw_dir = Path('data/raw')
fires = load_fire_labels(raw_dir)
print(f'Fire labels: {len(fires)} total fire detections')
print(f'Date range: {fires.acq_date.min().date()} to {fires.acq_date.max().date()}')
print(f'Unique cells: {fires.groupby(["lat_cell", "lon_cell"]).ngroups}')

dates = pd.date_range('2021-01-01', '2025-12-31', freq='D')
print(f'Full date range: {dates.min().date()} to {dates.max().date()}')

# Check overlap with our features
sys.path.insert(0, '.')
from src.environment.era5_features import load_hourly, hourly_to_daily, to_fire_grid, causal_features
hourly = load_hourly()
daily = hourly_to_daily(hourly)
grid = to_fire_grid(daily)
feats = causal_features(grid)
print(f'\nERA5 features: {len(feats)} rows, dates {feats.date.min().date()} to {feats.date.max().date()}')
print(f'Unique cells: {feats[["lat_cell", "lon_cell"]].drop_duplicates().shape[0]}')

# Check overlap
f_dates = pd.to_datetime(fires.acq_date).dt.normalize()
f_df = fires[["latitude", "longitude", "acq_date"]].copy()
f_df["date"] = f_df["acq_date"]
f_df["lat_cell"] = ((f_df["latitude"] - LAT0) / CELL).astype(int)
f_df["lon_cell"] = ((f_df["longitude"] - LON0) / CELL).astype(int)
m = f_df.merge(
    feats.drop(columns=["tmean", "tmax", "wind", "rain_1d", "pe", "ev"], errors="ignore"),
    on=["lat_cell", "lon_cell", "date"], how="left"
)
cov = m["era5_tmean_lag1"].notna().mean() * 100
print(f'Fire-label rows with ERA5 features: {cov:.1f}%')