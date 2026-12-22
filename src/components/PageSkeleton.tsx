export function PageSkeleton({ admin = false }: { admin?: boolean }) {
  if (admin) {
    return (
      <div
        role="status"
        aria-label="Loading administration workspace"
        className="p-4 sm:p-6 max-w-[1440px] w-full mx-auto flex flex-col gap-6 animate-pulse"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 rounded-lg bg-surface border border-border-hairline p-5">
              <div className="h-3 w-24 rounded bg-surface-muted mb-4" />
              <div className="h-7 w-14 rounded bg-surface-muted" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 h-72 rounded-lg bg-surface border border-border-hairline" />
          <div className="lg:col-span-5 h-72 rounded-lg bg-surface border border-border-hairline" />
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-label="Loading page content"
      className="min-h-[60vh] bg-bg-page"
    >
      <div className="bg-surface border-b border-border-hairline py-10 lg:py-12 px-4 sm:px-6 animate-pulse">
        <div className="max-w-7xl mx-auto flex flex-col gap-3">
          <div className="h-3 w-40 rounded bg-surface-muted" />
          <div className="h-10 w-2/3 max-w-lg rounded bg-surface-muted" />
          <div className="h-4 w-full max-w-xl rounded bg-surface-muted mt-1" />
        </div>
      </div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-56 rounded-md bg-surface border border-border-hairline" />
        ))}
      </div>
    </div>
  );
}
