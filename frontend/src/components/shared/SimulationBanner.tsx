export function SimulationBanner({
  isActive,
  label,
}: {
  isActive: boolean;
  label?: string | null;
}) {
  if (!isActive) return null;

  return (
    <span className="inline-flex items-center gap-2 rounded-md border border-primary/30 bg-primary/10 px-2.5 py-1 text-xs font-medium uppercase tracking-[0.1em] text-primary">
      <span className="relative flex h-1.5 w-1.5">
        <span className="absolute inline-flex h-full w-full rounded-full bg-primary opacity-60 animate-ping" />
        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-primary" />
      </span>
      {label ? `Simulation · ${label}` : "Simulation active"}
    </span>
  );
}
