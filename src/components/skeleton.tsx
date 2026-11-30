/** Route-level loading placeholders: shown instantly on client navigation while a page streams in. */
export function PageSkeleton({ variant }: { variant: "product" | "listing" | "text" }) {
  const block = "animate-pulse rounded-[var(--radius-card)] bg-panel";
  return (
    <div className="container-x pt-10" aria-busy="true" aria-label="Loading">
      <div className={`h-4 w-48 ${block}`} />
      {variant === "product" && (
        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_460px]">
          <div className={`aspect-[16/10] ${block}`} />
          <div className={`h-[420px] ${block}`} />
        </div>
      )}
      {variant === "listing" && (
        <>
          <div className={`mt-8 h-12 w-2/3 max-w-lg ${block}`} />
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className={`h-80 ${block}`} />
            ))}
          </div>
        </>
      )}
      {variant === "text" && (
        <div className="mt-8 max-w-3xl space-y-4">
          <div className={`h-10 w-2/3 ${block}`} />
          <div className={`h-40 ${block}`} />
        </div>
      )}
    </div>
  );
}
