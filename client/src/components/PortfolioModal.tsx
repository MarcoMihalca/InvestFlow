import { useEffect, useState, type FormEvent } from 'react';
import { X, Banknote, Briefcase } from 'lucide-react';
import { api } from '../api';
import type { Portfolio } from '../types';
import { usePreferences } from '../context/PreferencesContext';

interface Props {
  open: boolean;
  editingPortfolio: Portfolio | null;
  onClose: () => void;
  onSaved: (portfolio: Portfolio) => void;
}

export function PortfolioModal({ open, editingPortfolio, onClose, onSaved }: Props) {
  const { t } = usePreferences();
  const [name, setName] = useState('');
  const [currency, setCurrency] = useState<'USD' | 'EUR' | 'RON' | 'GBP'>('USD');
  const [description, setDescription] = useState('');
  const [isDemo, setIsDemo] = useState(false);
  const [initialCash, setInitialCash] = useState('10000');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingPortfolio) {
      setName(editingPortfolio.name);
      setCurrency(editingPortfolio.currency);
      setDescription(editingPortfolio.description);
      setIsDemo(Boolean(editingPortfolio.is_demo));
      setInitialCash(String(editingPortfolio.initial_cash || 10000));
    } else {
      setName('');
      setCurrency('USD');
      setDescription('');
      setIsDemo(false);
      setInitialCash('10000');
    }
  }, [open, editingPortfolio]);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        name,
        currency,
        description,
        is_demo: isDemo,
        initial_cash: isDemo ? Number(initialCash) : 0,
      };
      const res = editingPortfolio
        ? await api.updatePortfolio(editingPortfolio.id, payload)
        : await api.createPortfolio(payload);
      onSaved(res.portfolio);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <h3 className="text-base font-bold text-white">
            {editingPortfolio ? t.portEditTitle : t.portNewTitle}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-950 border border-slate-800">
            <button
              type="button"
              onClick={() => setIsDemo(false)}
              className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                !isDemo ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Briefcase className="w-3.5 h-3.5" /> {t.stdPortfolio}
            </button>
            <button
              type="button"
              onClick={() => setIsDemo(true)}
              className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                isDemo ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Banknote className="w-3.5 h-3.5" /> {t.demoModeBudget}
            </button>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              {t.portNameLabel}
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isDemo ? 'Demo BVB / US' : 'US Stocks / BVB'}
              className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                {t.baseCurrency}
              </label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as Portfolio['currency'])}
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="RON">RON (lei)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
              </select>
            </div>

            {isDemo && (
              <div>
                <label className="block text-xs font-medium text-amber-300 mb-1">
                  {t.virtualBudgetLabel} ({currency}) *
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  step="any"
                  value={initialCash}
                  onChange={(e) => setInitialCash(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-amber-500/40 rounded-xl text-sm font-semibold text-amber-300 focus:outline-none focus:border-amber-400"
                />
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              {t.descOptional}
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t.descPlaceholder}
              className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm text-slate-200 font-medium cursor-pointer"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-semibold transition cursor-pointer disabled:opacity-50"
            >
              {saving ? t.saving : editingPortfolio ? t.updateBtn : t.createPortBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
