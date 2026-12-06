import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  X,
  Check,
  Activity,
  TrendingUp,
  Bookmark,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  DEFAULT_ACTIVE_INDICATORS,
  INDICATOR_CATALOG,
  type IndicatorDefinition,
  type IndicatorId,
} from '../utils/indicators';
import { usePreferences } from '../context/PreferencesContext';

interface Props {
  open: boolean;
  activeIndicators: IndicatorId[];
  onToggle: (id: IndicatorId) => void;
  onApplyPreset: (ids: IndicatorId[]) => void;
  onClose: () => void;
}

export function IndicatorsModal({
  open,
  activeIndicators,
  onToggle,
  onApplyPreset,
  onClose,
}: Props) {
  const { lang, t } = usePreferences();
  const [query, setQuery] = useState('');
  const [highlightIdx, setHighlightIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return INDICATOR_CATALOG;
    return INDICATOR_CATALOG.filter((item) => {
      const desc = lang === 'en' ? item.descriptionEn : item.description;
      return (
        item.shortName.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        desc.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [query, lang]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setHighlightIdx(0);
    setTimeout(() => inputRef.current?.focus(), 20);
  }, [open]);

  useEffect(() => {
    setHighlightIdx(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setHighlightIdx((i) => (filtered.length ? (i + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setHighlightIdx((i) =>
          filtered.length ? (i - 1 + filtered.length) % filtered.length : 0
        );
      } else if (e.key === 'Enter' && filtered[highlightIdx]) {
        e.preventDefault();
        onToggle(filtered[highlightIdx].id);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, filtered, highlightIdx, onToggle, onClose]);

  if (!open) return null;

  const categoryMeta: Record<
    IndicatorDefinition['category'],
    { label: string; icon: typeof TrendingUp }
  > = {
    overlay: { label: t.catOverlay, icon: TrendingUp },
    oscillator: { label: t.catOscillator, icon: Activity },
    marker: { label: t.catMarker, icon: Bookmark },
  };

  const grouped: Array<{
    category: IndicatorDefinition['category'];
    items: Array<{ item: IndicatorDefinition; flatIndex: number }>;
  }> = [];

  for (const cat of ['overlay', 'oscillator', 'marker'] as const) {
    const items = filtered
      .map((item, flatIndex) => ({ item, flatIndex }))
      .filter((entry) => entry.item.category === cat);
    if (items.length > 0) grouped.push({ category: cat, items });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/75 backdrop-blur-sm p-4 pt-[8vh]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[82vh]">
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-800 bg-slate-950/60">
          <Search className="w-4 h-4 text-emerald-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.indSearchPlaceholder}
            className="flex-1 bg-transparent text-sm text-white placeholder-slate-500 focus:outline-none"
          />
          <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono text-slate-400 bg-slate-800 border border-slate-700 rounded">
            ESC
          </kbd>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 py-2.5 border-b border-slate-800/80 bg-slate-900/90 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-slate-400 flex items-center gap-1 mr-1">
              <Sparkles className="w-3 h-3 text-amber-400" /> {t.presetsLabel}
            </span>
            <button
              type="button"
              onClick={() => onApplyPreset(['markers', 'costline', 'sma20', 'sma50'])}
              className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-medium text-slate-200 cursor-pointer"
            >
              {t.presetTrend}
            </button>
            <button
              type="button"
              onClick={() =>
                onApplyPreset(['markers', 'costline', 'ema12', 'ema26', 'rsi14', 'macd'])
              }
              className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-medium text-slate-200 cursor-pointer"
            >
              {t.presetMomentum}
            </button>
            <button
              type="button"
              onClick={() => onApplyPreset(['markers', 'bb20', 'rsi14', 'highlow'])}
              className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-medium text-slate-200 cursor-pointer"
            >
              {t.presetVolatility}
            </button>
            <button
              type="button"
              onClick={() => onApplyPreset(['markers', 'kalman', 'wavelet'])}
              className="px-2 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-[11px] font-semibold text-emerald-300 cursor-pointer"
            >
              {t.presetQuant}
            </button>
          </div>

          <button
            type="button"
            onClick={() => onApplyPreset([...DEFAULT_ACTIVE_INDICATORS])}
            className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-rose-300 transition cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" /> {t.reset}
          </button>
        </div>

        <div className="overflow-y-auto p-3 space-y-4">
          {grouped.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">{t.indNoMatch(query)}</div>
          ) : (
            grouped.map(({ category, items }) => {
              const Meta = categoryMeta[category];
              const Icon = Meta.icon;
              return (
                <div key={category} className="space-y-1.5">
                  <div className="px-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <Icon className="w-3.5 h-3.5 text-slate-500" />
                    {Meta.label}
                  </div>
                  <div className="space-y-1">
                    {items.map(({ item, flatIndex }) => {
                      const active = activeIndicators.includes(item.id);
                      const highlighted = flatIndex === highlightIdx;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onMouseEnter={() => setHighlightIdx(flatIndex)}
                          onClick={() => onToggle(item.id)}
                          className={`w-full text-left px-3 py-2.5 rounded-xl border transition flex items-center justify-between gap-3 cursor-pointer ${
                            active
                              ? 'bg-emerald-500/10 border-emerald-500/35'
                              : highlighted
                                ? 'bg-slate-800/80 border-slate-700'
                                : 'bg-slate-950/40 border-transparent hover:bg-slate-800/50'
                          }`}
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-full mt-1.5 shrink-0"
                              style={{ backgroundColor: item.color }}
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-semibold text-white">
                                  {item.shortName}
                                </span>
                                <span className="text-xs text-slate-400 truncate">{item.name}</span>
                              </div>
                              <p className="text-xs text-slate-400 mt-0.5">
                                {lang === 'en' ? item.descriptionEn : item.description}
                              </p>
                            </div>
                          </div>

                          <div
                            className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition ${
                              active
                                ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                                : 'border-slate-700 bg-slate-900'
                            }`}
                          >
                            {active && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-slate-800 bg-slate-950/70 flex items-center justify-between text-[11px] text-slate-500">
          <div className="flex items-center gap-3">
            <span>
              <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">↑↓</kbd>{' '}
              {t.navHint}
            </span>
            <span>
              <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                Enter
              </kbd>{' '}
              {t.toggleHint}
            </span>
          </div>
          <span className="text-emerald-400 font-medium">
            {t.activeOnChart(activeIndicators.length)}
          </span>
        </div>
      </div>
    </div>
  );
}
