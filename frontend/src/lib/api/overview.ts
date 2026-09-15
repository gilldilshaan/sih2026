import { fetchInferenceHealth, type InferenceHealth } from "./inference";

export type { InferenceHealth };

const BASE_URL = process.env.NEXT_PUBLIC_ML_API_URL ?? "http://127.0.0.1:8001";
const TIMEOUT_MS = 8000;

export class OverviewServiceError extends Error {}

export async function requestOverview<T>(path: string, timeoutMs = TIMEOUT_MS): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, { signal: controller.signal });
  } catch (error) {
    clearTimeout(timer);
    const aborted = error instanceof DOMException && error.name === "AbortError";
    throw new OverviewServiceError(
      aborted ? "backend service timed out" : "backend service is unreachable at " + BASE_URL,
    );
  }
  clearTimeout(timer);
  if (!response.ok) {
    throw new OverviewServiceError(`backend returned ${response.status} for ${path}`);
  }
  return (await response.json()) as T;
}

export interface OverviewStation {
  station_id: string;
  state: string | null;
  river: string | null;
  basin: string | null;
  latitude: number | null;
  longitude: number | null;
  gauge_datum_m: number | null;
  label_threshold_m: number | null;
  label_trained: boolean;
}

export interface StationsResponse {
  count: number;
  stations: OverviewStation[];
}

export interface FireZoneDay {
  date: string;
  p_fire: number;
  band: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
}

export interface FireZone {
  lat: number;
  lng: number;
  days: FireZoneDay[];
  peak: { date: string; p_fire: number; band: string };
}

export interface FireSusceptibilityResponse {
  engine: string;
  model_version: string;
  note: string;
  baseline_daily_rate: number;
  days: number;
  as_of: string;
  zones: Record<string, FireZone>;
}

export interface IntelligencePriority {
  rank: number;
  zone: string;
  hazard: string;
  severity: string;
  hazard_probability: number;
  data_trust: number;
  action_priority: number;
  band: string;
  why: string[];
  exposure_inputs: {
    population_exposure: number;
    critical_infrastructure: number;
    vulnerability: number;
    labeling: string;
  };
}

export interface PrioritiesResponse {
  priorities: IntelligencePriority[];
  labeling: string;
  formula: string;
  distinction: string;
}

export interface BlindSpot {
  lat: number;
  lon: number;
  fire_susceptibility_today: number;
  flood_proximity_index: number;
  risk_exposure: number;
  coverage: number;
  nearest_node_km: number;
  blind_spot_score: number;
  recommendation: string;
}

export interface BlindSpotsResponse {
  engine: string;
  stats: {
    cells: number;
    well_covered_cells: number;
    blind_spot_cells: number;
    median_coverage: number;
  };
  top_candidates: BlindSpot[];
  labeling: string;
}

export interface TrustResponse {
  node_id: string;
  trust_score: number;
  trust_level: string;
  components: Record<string, number>;
  explanation: string[];
  hazard_qualifier: string | null;
  labeling: string;
  channel: string;
}

export interface IntelligenceSummary {
  system_status: string;
  active_hazards: {
    source: string;
    hazard: string;
    severity: string;
    confidence: number;
  }[];
  trusted_alerts: number;
  degraded_sensors: number;
  adaptive_responses: number;
  intelligence_blind_spots: number;
  highest_action_priorities: IntelligencePriority[];
  labeling: Record<string, string>;
}

export function fetchHealth(): Promise<InferenceHealth> {
  return fetchInferenceHealth();
}

export function fetchStations(): Promise<StationsResponse> {
  return requestOverview<StationsResponse>("/stations");
}

export function fetchFireSusceptibility(days = 1): Promise<FireSusceptibilityResponse> {
  return requestOverview<FireSusceptibilityResponse>(`/v1/fire/susceptibility?days=${days}`);
}

export function fetchActionPriorities(
  hazard = "FLOOD",
  severity = "HIGH",
  probability = 0.7,
  trust = 0.85,
): Promise<PrioritiesResponse> {
  const params = new URLSearchParams({
    hazard,
    severity,
    probability: String(probability),
    trust: String(trust),
  });
  return requestOverview<PrioritiesResponse>(`/v1/intelligence/action-priorities?${params}`);
}

export function fetchBlindSpots(): Promise<BlindSpotsResponse> {
  return requestOverview<BlindSpotsResponse>("/v1/intelligence/blind-spots");
}

export function fetchTrust(nodeId?: string): Promise<TrustResponse> {
  const path = nodeId
    ? `/v1/intelligence/trust/${nodeId}`
    : `/v1/intelligence/trust/JH-FLD-001`;
  return requestOverview<TrustResponse>(path);
}

export function fetchIntelligenceSummary(
  severity = "HIGH",
  confidence = 0.7,
  trust = 0.85,
): Promise<IntelligenceSummary> {
  const params = new URLSearchParams({
    severity,
    confidence: String(confidence),
    trust: String(trust),
  });
  return requestOverview<IntelligenceSummary>(`/v1/intelligence/summary?${params}`);
}

export async function fetchAllOverviewData() {
  const [health, stations, fire, priorities, blindSpots, trust, summary] = await Promise.allSettled([
    fetchHealth(),
    fetchStations(),
    fetchFireSusceptibility(),
    fetchActionPriorities(),
    fetchBlindSpots(),
    fetchTrust(),
    fetchIntelligenceSummary(),
  ]);

  return {
    health: health.status === "fulfilled" ? health.value : null,
    healthError: health.status === "rejected" ? String(health.reason) : null,
    stations: stations.status === "fulfilled" ? stations.value : null,
    stationsError: stations.status === "rejected" ? String(stations.reason) : null,
    fire: fire.status === "fulfilled" ? fire.value : null,
    fireError: fire.status === "rejected" ? String(fire.reason) : null,
    priorities: priorities.status === "fulfilled" ? priorities.value : null,
    prioritiesError: priorities.status === "rejected" ? String(priorities.reason) : null,
    blindSpots: blindSpots.status === "fulfilled" ? blindSpots.value : null,
    blindSpotsError: blindSpots.status === "rejected" ? String(blindSpots.reason) : null,
    trust: trust.status === "fulfilled" ? trust.value : null,
    trustError: trust.status === "rejected" ? String(trust.reason) : null,
    summary: summary.status === "fulfilled" ? summary.value : null,
    summaryError: summary.status === "rejected" ? String(summary.reason) : null,
    fetchedAt: Date.now(),
  };
}
