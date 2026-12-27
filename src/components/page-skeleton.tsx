/** اسکلت بارگذاری صفحه‌ها: هنگام جابه‌جایی فوراً دیده می‌شود تا ناوبری کند حس نشود. */
export function PageSkeleton({ title }: { title: string }) {
  return (
    <div className="mx-auto flex w-full max-w-7xl gap-6 px-4 pb-28 pt-6 sm:px-6 lg:pb-6" aria-busy="true" aria-label={`در حال بارگذاری ${title}`}>
      <aside className="sticky top-6 hidden h-fit w-60 shrink-0 rounded-3xl border border-white/10 bg-white/[0.04] p-4 lg:block">
        <div className="h-5 w-36 animate-pulse rounded-lg bg-white/10" />
        <div className="mt-2 h-3 w-24 animate-pulse rounded bg-white/10" />
        <div className="mt-6 space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-10 animate-pulse rounded-xl bg-white/[0.06]" style={{ animationDelay: `${i * 70}ms` }} />
          ))}
        </div>
      </aside>
      <main className="min-w-0 flex-1">
        <div className="h-8 w-44 animate-pulse rounded-xl bg-white/10" />
        <div className="mt-2 h-4 w-64 max-w-full animate-pulse rounded bg-white/[0.07]" />
        <div className="mt-6 h-44 animate-pulse rounded-[2rem] bg-gradient-to-bl from-sky-400/25 via-cyan-300/20 to-amber-300/25" />
        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-32 animate-pulse rounded-3xl border border-white/10 bg-white/[0.04]" style={{ animationDelay: `${i * 70}ms` }} />
          ))}
        </div>
        <p className="mt-5 text-center text-xs font-bold text-zinc-500">در حال بارگذاری {title}…</p>
      </main>
    </div>
  );
}
