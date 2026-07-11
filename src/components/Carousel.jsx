import { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, ArrowRight } from 'lucide-react';

export default function Carousel({ slides, onCta }) {
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => setIdx((i) => (i + 1) % slides.length), 5000);
    return () => clearInterval(t);
  }, [slides.length, paused]);

  const s = slides[idx];
  const Icon = s.Icon;
  const go = (d) => setIdx((i) => (i + d + slides.length) % slides.length);

  return (
    <div
      className={`relative overflow-hidden rounded-2xl p-6 sm:p-9 text-white bg-gradient-to-br ${s.bg} shadow-sm`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="relative z-10 max-w-xl">
        <div className="inline-flex items-center justify-center h-11 w-11 rounded-xl bg-white/20 backdrop-blur mb-4">
          <Icon className="h-6 w-6" />
        </div>
        <h2 className="text-2xl sm:text-3xl font-black tracking-tight">{s.title}</h2>
        <p className="mt-2 text-sm sm:text-base text-white/90 leading-relaxed">{s.subtitle}</p>
        <button
          onClick={() => onCta(s.tab)}
          className="mt-5 inline-flex items-center gap-2 bg-white text-slate-900 font-bold text-sm px-4 py-2.5 rounded-xl hover:bg-white/90 transition-colors"
        >
          {s.cta} <ArrowRight className="h-4 w-4" />
        </button>
      </div>
      <button
        onClick={() => go(-1)} aria-label="Previous"
        className="absolute left-2 top-1/2 -translate-y-1/2 z-10 h-8 w-8 rounded-full bg-white/20 hover:bg-white/30 hidden sm:flex items-center justify-center"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <button
        onClick={() => go(1)} aria-label="Next"
        className="absolute right-2 top-1/2 -translate-y-1/2 z-10 h-8 w-8 rounded-full bg-white/20 hover:bg-white/30 hidden sm:flex items-center justify-center"
      >
        <ChevronRight className="h-5 w-5" />
      </button>
      <div className="absolute -right-8 -bottom-8 opacity-10"><Icon className="h-40 w-40" /></div>
      <div className="absolute bottom-3 left-6 sm:left-9 flex gap-1 z-10">
        {slides.map((_, i) => (
          <button
            key={i} onClick={() => setIdx(i)} aria-label={`Slide ${i + 1}`}
            className={`flex items-center justify-center min-w-[24px] min-h-[24px] rounded-full transition-all ${i === idx ? 'px-3 bg-white' : 'px-1.5 bg-white/50'}`}
          >
            <span className={`rounded-full transition-all ${i === idx ? 'w-3 h-3 bg-white' : 'w-1.5 h-1.5 bg-white/70'}`} />
          </button>
        ))}
      </div>
    </div>
  );
}
