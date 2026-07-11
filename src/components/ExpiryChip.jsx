import { daysUntil } from '../utils/helpers';

export default function ExpiryChip({ date }) {
  const dd = daysUntil(date);
  if (dd === null) return null;
  const tone = dd <= 0 ? 'bg-rose-50 text-rose-600' : dd <= 3 ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-500';
  const label = dd < 0 ? 'Expired' : dd === 0 ? 'Use today' : `${dd}d left`;
  return <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${tone}`}>{label}</span>;
}
