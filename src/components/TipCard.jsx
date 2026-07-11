import { useState, useEffect } from 'react';
import { Sparkles } from 'lucide-react';

const TIPS = [
  { t: 'Add use-by dates', d: 'The planner cooks soon-to-spoil items first.' },
  { t: 'Tight week?', d: 'Turn on Pantry-only or set a budget cap.' },
  { t: 'Log your prices', d: 'Spot a deal when staples get cheaper.' },
  { t: 'Keep the streak', d: 'Tick off prep and meals on Consistency.' },
];

export default function TipCard() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((p) => (p + 1) % TIPS.length), 4000);
    return () => clearInterval(t);
  }, []);
  const tip = TIPS[i];
  return (
    <div className="bg-gradient-to-br from-emerald-600 to-teal-700 rounded-2xl shadow-sm p-5 text-white">
      <div className="flex items-center gap-2 mb-1">
        <Sparkles className="h-4 w-4 text-amber-300" />
        <p className="font-bold text-sm">{tip.t}</p>
      </div>
      <p className="text-xs text-emerald-50 leading-relaxed min-h-[32px]">{tip.d}</p>
      <div className="flex gap-1.5 mt-2">
        {TIPS.map((_, k) => (
          <span key={k} className={`h-1.5 rounded-full transition-all ${k === i ? 'w-4 bg-white' : 'w-1.5 bg-white/40'}`} />
        ))}
      </div>
    </div>
  );
}
