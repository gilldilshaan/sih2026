export interface Reading {
  water_level: number | null;
  timestamp: string;
}

export interface DerivedFeatures {
  rate_of_rise: number | null;
  trend_direction: "rising" | "falling" | "stable" | null;
  water_level_5min_avg: number | null;
  time_since_last_reading_minutes: number | null;
}

export function calculateRateOfRise(
  readings: Reading[]
): number | null {
  if (readings.length < 2) return null;

  const sorted = [...readings].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );

  const current = sorted[sorted.length - 1].water_level;
  const previous = sorted[sorted.length - 2].water_level;

  if (current === null || previous === null) return null;

  const deltaMinutes = new Date(sorted[sorted.length - 1].timestamp).getTime() -
    new Date(sorted[sorted.length - 2].timestamp).getTime();

  if (deltaMinutes <= 0) return null;

  const deltaLevel = current - previous;
  return deltaLevel / (deltaMinutes / 60000);
}

export function calculateTrendDirection(
  readings: Reading[]
): "rising" | "falling" | "stable" | null {
  if (readings.length < 3) return null;

  const sorted = [...readings].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );

  const levels = sorted.map((r) => r.water_level).filter(
    (l): l is number => l !== null
  );

  if (levels.length < 3) return null;

  const first = levels[0];
  const last = levels[levels.length - 1];
  const middle = levels[1];

  const rising = last > middle;
  const falling = last < middle;

  if (rising && last > first) return "rising";
  if (falling && last < first) return "falling";
  return "stable";
}

export function calculateMovingAverage(
  readings: Reading[],
  windowMinutes: number
): number | null {
  if (readings.length === 0) return null;

  const now = new Date().getTime();
  const recentReadings = readings
    .map((r) => ({
      ...r,
      timestampMs: new Date(r.timestamp).getTime(),
    }))
    .filter(
      (r) => now - r.timestampMs <= windowMinutes * 60 * 1000
    );

  if (recentReadings.length === 0) return null;

  const validLevels = recentReadings
    .map((r) => r.water_level)
    .filter((l): l is number => l !== null);

  if (validLevels.length === 0) return null;

  const sum = validLevels.reduce((a, b) => a + b, 0);
  return sum / validLevels.length;
}

export function calculateTimeSinceLastReading(
  readings: Reading[]
): number | null {
  if (readings.length === 0) return null;

  const timestamps = readings
    .map((r) => new Date(r.timestamp).getTime())
    .filter((t) => !isNaN(t));

  if (timestamps.length === 0) return null;

  const mostRecent = Math.max(...timestamps);
  const now = new Date().getTime();
  return (now - mostRecent) / 60000; // minutes
}
