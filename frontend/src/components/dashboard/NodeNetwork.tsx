import type { Severity } from "@/types/api";

const SEVERITY_DOTS: Record<Severity, string> = {
  LOW: "dot-ok",
  MEDIUM: "dot-warn",
  HIGH: "dot-high",
  CRITICAL: "dot-crit",
};

export function NodeNetwork({ nodes }: { nodes: any[] }) {
  return (
    <section className="panel p-4">
      <div className="flex items-center justify-between">
        <p className="label-mono">Node network</p>
        <span className="chip">{nodes.length} stations</span>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {nodes.map((node) => {
          const severity = node.predictedSeverity as Severity | undefined;
          const dot = severity
            ? SEVERITY_DOTS[severity]
            : node.status === "online"
              ? "dot-ok"
              : node.status === "offline"
                ? "dot-crit"
                : "dot-off";

          return (
            <a
              key={node.id}
              href={`/nodes/${node.node_id}`}
              className="group flex items-center gap-3 rounded-xl border border-hairline bg-white/[0.02] px-3 py-2.5 transition-all duration-200 hover:-translate-y-px hover:border-hairline-strong hover:bg-white/[0.04]"
            >
              <span className={`dot ${dot}`} aria-hidden="true" />
              <span className="min-w-0">
                <span className="num block truncate text-sm font-medium">{node.node_id}</span>
                <span className="block truncate text-xs capitalize text-muted">
                  {node.status}
                </span>
              </span>
              <span className="num ml-auto flex-none text-[11px] uppercase tracking-wider text-faint">
                {severity ?? "no eval"}
              </span>
            </a>
          );
        })}
      </div>

      {nodes.length === 0 && (
        <p className="mt-3 text-sm text-faint">Waiting for node check-ins…</p>
      )}
    </section>
  );
}
