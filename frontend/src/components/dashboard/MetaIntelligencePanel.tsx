"use client";

import { useEffect, useState } from "react";
import type { InferenceStatus } from "@/lib/api/inference";
import type { SensorReading } from "@/types/api";

/**
 * Meta-Intelligence panel — system-level analysis above the hazard engines.
 * All four sub-analyses come from the backend's additive /v1/intelligence/*
 * endpoints and are labeled by their actual nature:
 *   Sensor Trust        → RULE-BASED TRUST ANALYSIS
 *   Adaptive Mesh       → RULE-BASED GRAPH ADAPTATION
 *   Blind Spots         → RULE-BASED COVERAGE ANALYSIS
 *   Action Priorities   → EXPLAINABLE PRIORITIZATION (exposure inputs = DEMO)
 */

const API = process.env.NEXT_PUBLIC_ML_API_URL ?? "http://127.0.0.1:8001";

interface TrustResp {
  trust_score: number;
  trust_level: string;
  components: Record<string, number>;
  explanation: string[];
  hazard_qualifier: string | null;
  labeling: string;
}
interface MeshResp {
  source_node: string;
  hazard: string;
  severity: string;
  network_response_active: boolean;
  affected_nodes: {
    node_id: string; name: string; relationship: string; distance_km: number;
    adaptation_level: string; adaptation_score: number; reason: string;
    labeled_demo_relation: boolean;
  }[];
  labeling: string;
}
interface BlindResp {
  stats: { cells: number; blind_spot_cells: number; median_coverage: number };
  top_candidates: {
    lat: number; lon: number; risk_exposure: number; nearest_node_km: number;
    blind_spot_score: number; recommendation: string;
  }[];
  labeling: string;
}
interface PrioResp {
  priorities: {
    rank: number; zone: string; severity: string; action_priority: number;
    band: string; why: string[];
  }[];
  labeling: string;
}

const LEVEL_STYLE: Record<string, string> = {
  CRITICAL_RESPONSE: "border-crit/40 text-crit",
  PRIORITY_WATCH: "border-high/40 text-high",
  HEIGHTENED_WATCH: "border-warn/40 text-warn",
  NORMAL: "border-border text-muted",
};

export function MetaIntelligencePanel({
  history,
  ml,
  severity,
  floodNodeId,
}: {
  history: SensorReading[];
  ml: InferenceStatus | null;
  severity: string | null;
  floodNodeId: string;
}) {
  const [trust, setTrust] = useState<TrustResp | null>(null);
  const [mesh, setMesh] = useState<MeshResp | null>(null);
  const [blind, setBlind] = useState<BlindResp | null>(null);
  const [prio, setPrio] = useState<PrioResp | null>(null);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let dead = false;
    (async () => {
      try {
        const [bs, pr] = await Promise.all([
          fetch(`${API}/v1/intelligence/blind-spots`).then((r) => r.json()),
          fetch(
            `${API}/v1/intelligence/action-priorities?hazard=FLOOD&severity=${severity ?? "MEDIUM"}&probability=${ml?.state === "online" ? ml.prediction.risk_score : 0.5}&trust=0.85`,
          ).then((r) => r.json()),
        ]);
        if (!dead) {
          setBlind(bs);
          setPrio(pr);
        }
      } catch {
        if (!dead) setOffline(true);
      }
    })();
    return () => {
      dead = true;
    };
  }, [severity, ml]);

  useEffect(() => {
    if (history.length === 0) return;
    let dead = false;
    (async () => {
      try {
        const sev = (severity ?? (ml?.state === "online" ? ml.prediction.risk_level : "MEDIUM")).toUpperCase();
        const conf = ml?.state === "online" ? ml.prediction.risk_score : 0.5;
        const tr = ml?.state === "online" ? ml.prediction.risk_score : 0.5;
        const [t, m] = await Promise.all([
          fetch(`${API}/v1/intelligence/trust/${floodNodeId || "JH-FLD-001"}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              readings: history.slice(-12).map((r) => ({
                timestamp: r.timestamp,
                water_level: r.water_level,
              })),
              hazard_level: ["HIGH", "CRITICAL"].includes(sev) ? sev : undefined,
            }),
          }).then((r) => r.json()),
          fetch(
            `${API}/v1/intelligence/network-response/${floodNodeId || "JH-FLD-001"}?hazard=FLOOD&severity=${sev}&confidence=${conf}&trust=${tr}`,
          ).then((r) => r.json()),
        ]);
        if (!dead) {
          setTrust(t);
          setMesh(m);
        }
      } catch {
        if (!dead) setOffline(true);
      }
    })();
    return () => {
      dead = true;
    };
  }, [history, ml, severity, floodNodeId]);

  if (offline) {
    return (
      <section className="panel p-4">
        <p className="label-mono">Meta-intelligence</p>
        <p className="mt-2 text-sm text-muted">
          Meta-intelligence service offline — hazard engines continue operating.
        </p>
      </section>
    );
  }

  const sev = (severity ?? "MEDIUM").toUpperCase();

  return (
    <section className="panel p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="label-mono">Meta-intelligence · system self-analysis</p>
        <span className="chip text-[9px]">RULE-BASED ANALYSIS · not hazard models</span>
      </div>

      {/* 1 — Sensor trust */}
      <div className="mt-3 rounded-xl border border-hairline bg-white/[0.02] px-3.5 py-3">
        <div className="flex items-center justify-between gap-2">
          <p className="label-mono">① Sensor trust · primary gauge</p>
          {trust && (
            <span
              className={`chip py-0 ${
                trust.trust_level === "HIGH"
                  ? "border-ok/40 text-ok"
                  : trust.trust_level === "GOOD"
                    ? "border-ok/30 text-ok"
                    : "border-warn/40 text-warn"
              }`}
            >
              {trust.trust_score} · {trust.trust_level}
            </span>
          )}
        </div>
        {trust && (
          <>
            <ul className="mt-1.5 space-y-0.5 text-[11px] leading-4 text-muted">
              {trust.explanation.slice(0, 3).map((e) => (
                <li key={e}>· {e}</li>
              ))}
            </ul>
            {trust.hazard_qualifier && (
              <p className="mt-1.5 rounded border border-warn/30 bg-warn/[0.06] px-2 py-1 text-[11px] font-medium text-warn">
                {trust.hazard_qualifier}
              </p>
            )}
            <p className="mt-1 text-[9px] uppercase tracking-[0.14em] text-faint">
              {trust.labeling}
            </p>
          </>
        )}
      </div>

      {/* 2 — Adaptive mesh */}
      <div className="mt-3 rounded-xl border border-hairline bg-white/[0.02] px-3.5 py-3">
        <div className="flex items-center justify-between gap-2">
          <p className="label-mono">② Adaptive response mesh</p>
          {mesh?.network_response_active && (
            <span className="chip border-primary/40 py-0 text-primary">
              ⚠ Network response active
            </span>
          )}
        </div>
        {mesh && (
          <div className="mt-2 space-y-1.5">
            <p className="num text-xs text-foreground">
              {mesh.source_node} · {mesh.hazard} · {mesh.severity}
            </p>
            {mesh.affected_nodes.map((a) => (
              <div
                key={a.node_id}
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border border-hairline px-2.5 py-1.5 text-[11px] ${
                  LEVEL_STYLE[a.adaptation_level] ?? "text-muted"
                }`}
              >
                <span className="num font-semibold">{a.node_id}</span>
                <span className="text-muted">
                  {a.relationship}
                  {a.labeled_demo_relation && " (demo corridor)"} · {a.distance_km} km
                </span>
                <span className="num font-bold uppercase">{a.adaptation_level.replace("_", " ")}</span>
              </div>
            ))}
            <p className="text-[9px] uppercase tracking-[0.14em] text-faint">{mesh.labeling}</p>
          </div>
        )}
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {/* 3 — Blind spots */}
        <div className="rounded-xl border border-hairline bg-white/[0.02] px-3.5 py-3">
          <p className="label-mono">③ Blind spots</p>
          {blind && (
            <>
              <p className="num mt-1.5 text-lg font-semibold">
                {blind.stats.blind_spot_cells}
                <span className="text-xs text-muted"> / {blind.stats.cells} cells under-observed</span>
              </p>
              <ul className="mt-1 space-y-0.5 text-[11px] text-muted">
                {blind.top_candidates.slice(0, 2).map((c) => (
                  <li key={`${c.lat},${c.lon}`}>
                    · {c.lat.toFixed(2)} N {c.lon.toFixed(2)} E — nearest node {c.nearest_node_km} km
                  </li>
                ))}
              </ul>
              <p className="mt-1 text-[9px] uppercase tracking-[0.14em] text-faint">{blind.labeling}</p>
            </>
          )}
        </div>

        {/* 4 — Action priorities */}
        <div className="rounded-xl border border-hairline bg-white/[0.02] px-3.5 py-3">
          <p className="label-mono">④ Action priority queue</p>
          {prio && (
            <div className="mt-1.5 space-y-1">
              {prio.priorities.slice(0, 3).map((p) => (
                <div key={p.zone} className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="num font-semibold">
                    #{p.rank} {p.zone.split(" (")[0]}
                  </span>
                  <span
                    className={`num font-bold ${
                      p.band === "CRITICAL ATTENTION"
                        ? "text-crit"
                        : p.band === "HIGH PRIORITY"
                          ? "text-high"
                          : "text-muted"
                    }`}
                  >
                    {p.action_priority}
                  </span>
                </div>
              ))}
              <p className="text-[9px] uppercase tracking-[0.14em] text-faint">
                {prio.labeling} · exposure = demo config
              </p>
            </div>
          )}
        </div>
      </div>

      <p className="mt-2.5 text-[10px] leading-4 text-faint">
        Severity ({sev}) and action priority are reported separately — priority adds
        configured exposure context. Hazard detection itself comes from the trained
        models and rule engines, never from this layer.
      </p>
    </section>
  );
}
