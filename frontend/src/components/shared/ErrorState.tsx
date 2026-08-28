export function ErrorState({ message, retryLabel, onRetry }: {
  message: string;
  retryLabel?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-lg border border-crit/25 bg-crit/[0.05] px-4 py-3">
      <p className="text-sm leading-6 text-crit">{message}</p>
      {retryLabel && onRetry && (
        <button
          onClick={onRetry}
          className="mt-2.5 rounded-md border border-border px-3 py-1.5 text-xs font-medium transition-colors duration-200 hover:bg-raised"
        >
          {retryLabel}
        </button>
      )}
    </div>
  );
}
