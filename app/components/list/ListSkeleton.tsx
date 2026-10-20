export interface ListSkeletonProps {
  ariaLabel?: string;
  cardCount?: number;
  cardCols?: string;
}

export default function ListSkeleton({
  ariaLabel = "Memuat data",
  cardCount = 3,
  cardCols,
}: ListSkeletonProps) {
  const cols = cardCols ?? (cardCount === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3");

  return (
    <div className="space-y-6" role="status" aria-label={ariaLabel}>
      <div className={`grid grid-cols-1 gap-4 ${cols}`}>
        {Array.from({ length: cardCount }).map((_, i) => (
          <div key={i} className="skeleton h-[116px]" />
        ))}
      </div>
      <div className="skeleton h-[72px]" />
      <div className="skeleton h-[460px]" />
    </div>
  );
}
