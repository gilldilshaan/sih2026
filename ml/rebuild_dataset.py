import pandas as pd
import sys
sys.path.insert(0, 'ml/src')
from environment.build_training_dataset import load_fire_labels, load_era5_daily_features, load_terrain_features
from pathlib import Path
import numpy as np
import pandas as pd

# Rebuild the dataset manually and save
fires = load_fire_labels(Path('ml/data/raw'))
fires['date'] = pd.to_datetime(fires['acq_date']).dt.normalize()

era5 = pd.read_parquet('ml/data/environment/era5_daily_features_2021_2025.parquet')
terrain = pd.read_parquet('ml/data/environment/terrain_fire_grid.parquet')

n_lat = 35
n_lon = 47
dates = pd.date_range('2021-01-08', '2025-12-31', freq='D')
cells = pd.MultiIndex.from_product([range(n_lat), range(n_lon), dates], names=['lat_cell', 'lon_cell', 'date'])
grid = pd.DataFrame(index=cells).reset_index()

# Label
lab = (fires.groupby(['lat_cell', 'lon_cell', 'date']).size().rename('fire_px'))
grid = grid.merge(lab.reset_index(), on=['lat_cell', 'lon_cell', 'date'], how='left')
grid['fire_px'] = grid['fire_px'].fillna(0)
grid['label'] = (grid['fire_px'] > 0).astype('int8')

# ERA5
grid = grid.merge(era5, on=['lat_cell', 'lon_cell', 'date'], how='left')
era5_feat_cols = [c for c in era5.columns if c.startswith('era5_')]
for c in era5_feat_cols:
    if c in grid.columns:
        missing = int(grid[c].isna().sum())
        print(f'Missing {c}: {missing}/{len(grid)} ({100*missing/len(grid):.1f}%)')

# Terrain
terrain_keep = [c for c in terrain.columns if c not in ('lat_cell', 'lon_cell')]
terrain_rename = {c: f'terrain_{c}' for c in terrain_keep}
grid = grid.merge(terrain.rename(columns=terrain_rename), on=['lat_cell', 'lon_cell'], how='left')
for c in terrain_keep:
    missing = int(grid[f'terrain_{c}'].isna().sum())
    print(f'Missing terrain {c}: {missing}/{len(grid)} ({100*missing/len(grid):.1f}%)')

# Select columns
era5_feat_cols_present = [c for c in era5_feat_cols if c in grid.columns]
terrain_feat_cols_present = [f'terrain_{c}' for c in terrain_keep if f'terrain_{c}' in grid.columns]
keep = ['lat_cell', 'lon_cell', 'date', 'label'] + era5_feat_cols_present + terrain_feat_cols_present
grid = grid[keep]

print(f'Final shape: {len(grid):,}')
print(f'Columns: {len(keep)}')
print(f'Positives: {int(grid.label.sum()):,}')
print(f'Negatives: {int((grid.label==0).sum()):,}')

# Save
OUT = Path('ml/data/processed')
OUT.mkdir(parents=True, exist_ok=True)
grid.to_parquet(OUT / 'fire_environment_training_dataset.parquet', index=False)
print(f'Saved to {OUT / "fire_environment_training_dataset.parquet"}')