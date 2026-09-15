"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Cross2Icon, ReloadIcon } from "@radix-ui/react-icons";
import {
  fetchAllOverviewData,
  type FireSusceptibilityResponse,
  type OverviewStation,
} from "@/lib/api/overview";
import { StationRiskMap, type OverviewSelection } from "@/components/overview/StationRiskMap";
import { StationDrawer } from "@/components/overview/StationDrawer";
import { MetricsStrip } from "@/components/overview/MetricsStrip";
import { CurrentSituation } from "@/components/overview/SituationPanel";
import { EngineStatusPanel } from "@/components/overview/EngineStatusPanel";
import { FloodAssessment } from "@/components/overview/FloodAssessment";
import { ActionPriorities } from "@/components/overview/ActionPriorities";
import { CoverageGaps } from "@/components/overview/CoverageGaps";
import { EdgePanel } from "@/components/overview/EdgePanel";
import { SensorTrustPanel } from "@/components/overview/SensorTrustPanel";
import { SystemHealth } from "@/components/overview/SystemHealth";
import { ErrorState } from "@/components/shared/ErrorState";
import { findNode } from "@/lib/geo/network";

type OverviewData = Awaited<ReturnType<typeof fetchAllOverviewData>>;

export default function OverviewPage() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<OverviewSelection | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchAllOverviewData().then((d) => {
      if (cancelled) return;
      setData(d);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const onRefresh = useCallback(() => {
    setLoading(true);
    fetchAllOverviewData().then((d) => {
      setData(d);
      setLoading(false);
    });
  }, []);

  const selectedStation = useMemo<OverviewStation | undefined>(() => {
    if (!selected || selected.kind !== "station") return undefined;
    return data?.stations?.stations.find((s) => s.station_id === selected.id);
  }, [selected, data]);

  const selectedEdge = useMemo(() => {
    if (!selected || selected.kind !== "edge") return undefined;
    return findNode(selected.id);
  }, [selected]);

  const selectedFire = useMemo(
    () => data?.fire ?? null,
    [data],
  );

  return (
    <div className="page-container">
      {/* ============ Command header ============ */}
      <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="mb-1.5 flex items-center gap-3">
            <span className="dot dot-ok" />
            <span className="label-mono text-faint">PURWASANKET · LIVE COMMAND</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight" style={{ letterSpacing: "-0.02em" }}>
            Operational Overview
          </h1>
        </div>
        <p className="max-w-md text-xs leading-relaxed text-muted">
          Live multi-hazard command view — flood, fire susceptibility, edge
          telemetry and sensor trust, sourced from the operational API.
        </p>
      </header>

      {/* ============ Row 0: system + metrics ============ */}
      {loading && !data ? (
        <div className="panel mb-4 space-y-3 p-4">
          <div className="skeleton skeleton-text w-2/3" />
          <div className="skeleton skeleton-text w-1/2" />
          <div className="skeleton skeleton-text w-1/2" />
          <div className="skeleton h-20 w-full" />
        </div>
      ) : (
        <>
          <MetricsStrip
            stations={data?.health?.stations_registered ?? null}
            modelStatus={
              data?.health
                ? { ready: data.health.inference_ready, version: data.health.model_version }
                : null
            }
            stationsError={data?.healthError}
            modelError={data?.healthError}
            summary={data?.summary ?? null}
            fetchedAt={data?.fetchedAt ?? 0}
          />

          {data?.healthError && !data?.health && (
            <div className="mb-4">
              <ErrorState message="Backend (/health) unreachable — overview shows partial data only." />
            </div>
          )}
        </>
      )}

      {/* ============ Row 1: map (65%) + command column ============ */}
      <div className="grid grid-cols-12 gap-4 mb-4">
        <div className="col-span-12 xl:col-span-8">
          <div className="relative h-full">
            <StationRiskMap
              stations={data?.stations?.stations ?? []}
              fire={selectedFire}
              selected={selected}
              onSelect={setSelected}
            />
            {selectedStation && (
              <StationDrawer
                station={selectedStation}
                onClose={() => setSelected(null)}
              />
            )}
            {selectedEdge && !selectedStation && (
              <div className="ov-drawer">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="label-mono">SELECTED EDGE NODE</div>
                    <div className="ov-drawer-title num">{selectedEdge.nodeId}</div>
                  </div>
                  <button
                    className="ov-drawer-close"
                    onClick={() => setSelected(null)}
                    aria-label="Close edge details"
                  >
                    <Cross2Icon className="w-4 h-4" />
                  </button>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <span className="chip text-primary border-primary/30">EDGE NODE</span>
                  <span className="chip text-faint border-border">{selectedEdge.engine}</span>
                </div>
                <div className="mt-4">
                  {[
                    ["NAME", selectedEdge.name],
                    ["HAZARD", selectedEdge.kind],
                    ["DISTRICT", selectedEdge.district],
                    ["ZONE", selectedEdge.zone],
                    ["LATITUDE", selectedEdge.lat.toFixed(4)],
                    ["LONGITUDE", selectedEdge.lng.toFixed(4)],
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="flex items-center justify-between gap-4 py-1.5"
                    >
                      <span className="label-mono">{label}</span>
                      <span className="num text-foreground text-sm">{value}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-4 rounded-lg border border-border bg-elevated-surface p-3">
                  <div className="label-mono mb-1">TELEMETRY</div>
                  <p className="text-xs text-muted leading-relaxed">
                    Registered and online. No sensor frames received yet — awaiting
                    the first ingest frame via POST /v1/ingest/telemetry.
                  </p>
                </div>
              </div>
            )}

            {data?.stationsError && !data?.stations && (
              <div className="ov-map-loading">
                <div className="panel p-4">
                  <ErrorState
                    message="Station registry unreachable — map unavailable."
                    onRetry={onRefresh}
                    retryLabel="RETRY"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right command column */}
        <div className="col-span-12 xl:col-span-4 space-y-4">
          <CurrentSituation fire={data?.fire ?? null} flood={null} />
          <FloodAssessment
            health={data?.health ?? null}
            flood={null}
            stationCount={data?.stations?.stations.filter((s) => s.label_trained).length ?? 0}
          />
          <SensorTrustPanel data={data?.trust ?? null} error={data?.trustError ?? null} />
        </div>
      </div>

      {/* ============ Row 2: engines + edge ============ */}
      <div className="grid grid-cols-12 gap-4 mb-4">
        <div className="col-span-12 xl:col-span-6">
          <EngineStatusPanel health={data?.health ?? null} error={data?.healthError} />
        </div>
        <div className="col-span-12 xl:col-span-6">
          <EdgePanel />
        </div>
      </div>

      {/* ============ Row 3: priorities + coverage gaps ============ */}
      <div className="grid grid-cols-12 gap-4 mb-6">
        <div className="col-span-12 xl:col-span-5">
          <ActionPriorities data={data?.priorities ?? null} error={data?.prioritiesError ?? null} />
        </div>
        <div className="col-span-12 xl:col-span-7">
          <CoverageGaps data={data?.blindSpots ?? null} error={data?.blindSpotsError ?? null} />
        </div>
      </div>

      {/* ============ Row 4: system health + quick actions ============ */}
      <SystemHealth health={data?.health ?? null} error={data?.healthError ?? null} />

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/risk-map" className="btn btn-ghost text-xs">
            VIEW RISK MAP
          </Link>
          <Link href="/prediction" className="btn btn-ghost text-xs">
            RUN PREDICTION
          </Link>
          <Link href="/edge-intelligence" className="btn btn-ghost text-xs">
            EDGE NETWORK
          </Link>
        </div>
        <button onClick={onRefresh} className="btn btn-ghost text-xs" disabled={loading}>
          <ReloadIcon className="w-3.5 h-3.5" />
          {loading ? "REFRESHING…" : "REFRESH DATA"}
        </button>
      </div>
    </div>
  );
}