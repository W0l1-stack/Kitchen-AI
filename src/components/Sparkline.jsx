export default function Sparkline({ data }) {
  if (!data || data.length < 2) return <span className="text-[10px] text-slate-400">one record</span>;
  const w = 84, h = 24, pad = 2;
  const min = Math.min(...data), max = Math.max(...data), range = max - min || 1;
  const pts = data
    .map((v, i) => `${(pad + (i / (data.length - 1)) * (w - 2 * pad)).toFixed(1)},${(h - pad - ((v - min) / range) * (h - 2 * pad)).toFixed(1)}`)
    .join(' ');
  const up = data[data.length - 1] > data[0];
  return (
    <svg width={w} height={h}>
      <polyline points={pts} fill="none" stroke={up ? '#f59e0b' : '#10b981'} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
