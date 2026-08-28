import type { Node, SensorReading, Prediction, Alert } from "@/types/api";

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api";

export interface ApiError {
  status: number;
  message: string;
}

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, options);
  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw {
      status: res.status,
      message: errorBody.detail || errorBody.message || `API error ${res.status}`,
    } as ApiError;
  }
  return res.json();
}

export const api = {
  nodes: {
    list: () => apiFetch<Node[]>("/nodes"),
    get: (nodeId: string) => apiFetch<Node>(`/nodes/${nodeId}`),
  },
  telemetry: {
    latest: () => apiFetch<SensorReading[]>("telemetry/latest"),
    history: (nodeId: string, params: { limit?: number }) =>
      apiFetch<SensorReading[]>(`/telemetry/${nodeId}?limit=${params.limit ?? 50}`),
  },
  predictions: {
    latest: () => apiFetch<Prediction[]>("predictions/latest"),
    history: (nodeId: string) => apiFetch<Prediction[]>(`/predictions/${nodeId}`),
  },
  alerts: {
    list: (params?: { active?: boolean; severity?: string; node_id?: string; limit?: number }) => {
      const queryParams: string[] = [];
      if (params) {
        if (params.active !== undefined) queryParams.push(`active=${params.active}`);
        if (params.severity) queryParams.push(`severity=${params.severity}`);
        if (params.node_id) queryParams.push(`node_id=${params.node_id}`);
        if (params.limit) queryParams.push(`limit=${params.limit}`);
      }
      const queryString = queryParams.length > 0 ? queryParams.join("&") : "";
      return apiFetch<Alert[]>(`/alerts${queryString ? `?${queryString}` : ""}`);
    },
    acknowledge: (alertId: string) =>
      apiFetch<Alert>(`/alerts/${alertId}/acknowledge`, { method: "POST" }),
  },
  network: {
    status: () =>
      apiFetch<
        {
          status: string;
          database: string;
          mock_mode: boolean;
          node_count: number;
          online_nodes: number;
          offline_nodes: number;
          active_alerts: number;
          timestamp: string;
        }
      >("/network/status"),
  },
};
