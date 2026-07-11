export const Sk = ({ className = '' }) => (
  <div className={`animate-pulse bg-slate-200 rounded ${className}`} />
);

export function PlanSkeleton() {
  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-100 p-6 space-y-3">
        <Sk className="h-6 w-2/3" /><Sk className="h-4 w-full" /><Sk className="h-4 w-5/6" />
        <div className="flex gap-2 pt-2"><Sk className="h-6 w-24 rounded-full" /><Sk className="h-6 w-24 rounded-full" /><Sk className="h-6 w-28 rounded-full" /></div>
      </div>
      <div className="bg-white rounded-2xl border border-slate-100 p-6 space-y-2">
        <Sk className="h-5 w-40 mb-2" />{[0, 1, 2].map((i) => <Sk key={i} className="h-12 w-full" />)}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="bg-white rounded-2xl border border-slate-100 p-5 space-y-3">
            <Sk className="h-5 w-1/2" /><Sk className="h-3 w-3/4" />
            <div className="grid grid-cols-4 gap-2">{[0, 1, 2, 3].map((j) => <Sk key={j} className="h-10" />)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
