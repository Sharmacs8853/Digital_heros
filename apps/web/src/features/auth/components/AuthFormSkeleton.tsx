/** Placeholder shown while an auth form waits for request data (e.g. ?next=). */
export function AuthFormSkeleton({ fields = 2 }: { fields?: number }) {
  return (
    <div aria-busy="true" className="flex animate-pulse flex-col gap-4">
      {Array.from({ length: fields }, (_, i) => (
        <div key={i} className="flex flex-col gap-1.5">
          <div className="h-4 w-20 rounded bg-line" />
          <div className="h-11 rounded-control bg-line/60" />
        </div>
      ))}
      <div className="h-11 rounded-control bg-line" />
    </div>
  );
}
