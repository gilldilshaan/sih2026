export function LoadingSkeleton() {
  return <div className="h-6 animate-pulse rounded-md bg-raised" />;
}

export function SkeletonRow(height: number = 60) {
  return (
    <div className="flex space-x-4 py-2" style={{ minHeight: height }}>
      <div className="h-6 w-6 flex-none rounded-md bg-raised animate-pulse" />
      <div className="flex-1 space-y-2">
        <div className="h-4 w-2/3 rounded-md bg-raised animate-pulse" />
        <div className="h-4 w-1/2 rounded-md bg-raised animate-pulse" />
        <div className="h-4 w-1/3 rounded-md bg-raised animate-pulse" />
      </div>
    </div>
  );
}
