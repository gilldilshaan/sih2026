const TONE_CLASS: Record<string, string> = {
  crit: "text-crit",
  warn: "text-warn",
  ok: "text-ok",
};

export function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string | number;
  tone?: "crit" | "warn" | "ok";
}) {
  return (
    <div className="flex items-baseline gap-2.5">
      <span
        className={`num text-xl font-semibold leading-none ${
          tone ? TONE_CLASS[tone] : "text-foreground"
        }`}
      >
        {value}
      </span>
      <span className="label-mono">{label}</span>
    </div>
  );
}

export function StatRow({ children }: { children: React.ReactNode }) {
  return (
    <div className="panel flex flex-wrap items-center gap-x-8 gap-y-3 px-4 py-3">
      {children}
    </div>
  );
}

export function StatDivider() {
  return <div className="hidden h-6 w-px bg-border sm:block" />;
}
