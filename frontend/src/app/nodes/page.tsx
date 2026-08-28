"use client";

import type { Node } from "@/types/api";
import { useSearchParams } from "next/navigation";
import { useState, useEffect } from "react";
import { Container } from "@/components/ui/layout";

const STATUS_DOTS: Record<string, string> = {
  online: "dot-ok",
  offline: "dot-crit",
  degraded: "dot-warn",
};

export default function NodesPage() {
  const searchParams = useSearchParams();
  const mockMode = searchParams.get("mock") === "true";

  const [nodes, setNodes] = useState<Node[]>([]);
  const [filter, setFilter] = useState<"online" | "offline" | "degraded" | "unknown" | undefined>(undefined);

  useEffect(() => {
    async function fetchData() {
      try {
        const { apiClient } = await import("@/lib/api").then((m) => m);
        const nodesData = await apiClient.nodes.list();
        setNodes(nodesData);
      } catch (error) {
        console.error("Failed to fetch nodes:", error);
      }
    }

    fetchData();
  }, [mockMode]);

  const filteredNodes = filter ? nodes.filter((n) => n.status === filter) : nodes;

  const filters: { key: "online" | "offline" | "degraded" | "unknown" | undefined; label: string }[] = [
    { key: undefined, label: `All nodes (${nodes.length})` },
    { key: "online", label: `Online (${nodes.filter((n) => n.status === "online").length})` },
    { key: "offline", label: `Offline (${nodes.filter((n) => n.status === "offline").length})` },
  ];

  return (
    <Container>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label-mono">Field stations</p>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight">Node stations</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {filters.map((f) => (
            <button
              key={f.label}
              onClick={() => setFilter(f.key)}
              className={`num rounded-lg border px-3 py-1.5 text-xs transition-all duration-200 active:scale-[0.98] ${
                filter === f.key
                  ? "border-primary/50 bg-primary/10 font-medium text-primary"
                  : "border-border text-muted hover:border-[#2c3648] hover:bg-raised hover:text-foreground"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filteredNodes.map((node) => (
          <a
            key={node.id}
            href={`/nodes/${node.node_id}`}
            className="panel block p-5 transition-all duration-200 hover:border-[#2c3648] hover:bg-raised"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="num text-sm font-medium">{node.node_id}</span>
              <span className="chip">
                <span
                  className={`dot ${STATUS_DOTS[node.status] ?? "dot-off"}`}
                  aria-hidden="true"
                />
                {node.status}
              </span>
            </div>
            <p className="mt-1.5 text-sm text-muted">{node.name}</p>
            <p className="num mt-4 border-t border-border pt-3 text-xs text-faint">
              {node.latitude.toFixed(4)}° N, {node.longitude.toFixed(4)}° E
            </p>
          </a>
        ))}
      </div>

      {filteredNodes.length === 0 && (
        <p className="mt-8 text-sm text-faint">No nodes match this filter.</p>
      )}
    </Container>
  );
}
