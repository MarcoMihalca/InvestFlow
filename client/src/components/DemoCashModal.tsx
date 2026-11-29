import { useEffect, useState, type FormEvent } from 'react';
import { X, Banknote, RotateCcw, PlusCircle } from 'lucide-react';
import { api } from '../api';
import type { Portfolio } from '../types';

interface Props {
  open: boolean;
  mode: 'create' | 'manage';
  portfolio?: Portfolio | null;
  onClose: () => void;
  onSaved: (portfolio: Portfolio, message: string) => void;
}

const PRESETS = [10000, 25000, 50000, 100000];

export function DemoCashModal({ open, mode, portfolio, onClose, onSaved }: Props) {
  const [name, setName] = useState('Cont Demo Investiții');
  const [currency, setCurrency] = useState<'RON' | 'USD' | 'EUR' | 'GBP'>('RON');
  const [amount, setAmount] = useState('50000');
  const [action, setAction] = useState<'deposit' | 'set' | 'reset'>('deposit');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    if (mode === 'create') {
      setName('Cont Demo BVB / Global');
      setCurrency('RON');
      setAmount('50000');
    } else {
      setAction('deposit');
      setAmount('10000');
    }
  }, [open, mode]);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const numericAmount = Number(amount);
      if (mode === 'create') {
        const res = await api.createPortfolio({
          name: name.trim() || 'Cont Demo Investiții',
          currency,
          description: `Cont simulare (Mod Demo) cu buget virtual de ${numericAmount.toLocaleString('ro-RO')} ${currency}`,
          is_demo: true,
          initial_cash: numericAmount,
        });
        onSaved(
          res.portfolio,
          `Contul Demo „${res.portfolio.name}” a fost creat cu ${numericAmount.toLocaleString('ro-RO')} ${currency} disponibili!`
        );
      } else if (portfolio) {
        if (
          action === 'reset' &&
          !window.confirm(
            'Resetarea va șterge toate tranzacțiile din acest cont demo și va reporni cu bugetul ales. Continui?'
          )
        ) {
          setSaving(false);
          return;
        }
        const res = await api.manageDemoCash(portfolio.id, {
          action,
          amount: numericAmount,
        });
        const msg =
          action === 'deposit'
            ? `Ai adăugat +${numericAmount.toLocaleString('ro-RO')} ${portfolio.currency} în bugetul virtual.`
            : action === 'set'
              ? `Bugetul inițial virtual a fost actualizat la ${numericAmount.toLocaleString('ro-RO')} ${portfolio.currency}.`
              : `Contul demo a fost resetat cu ${numericAmount.toLocaleString('ro-RO')} ${portfolio.currency}.`;
        onSaved(res.portfolio, msg);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Eroare la actualizarea contului demo.');
    } finally {
      setSaving(false);
    }
  }

  const activeCurrency = mode === 'create' ? currency : portfolio?.currency || 'USD';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-md bg-slate-900 border border-amber-500/30 rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-amber-500/5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
              <Banknote className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                {mode === 'create' ? 'Deschide Cont Demo (Buget Virtual)' : 'Administrează Buget Virtual'}
              </h3>
              <p className="text-[11px] text-amber-300/80">
                Simulare investiții cu prețuri live fără risc financiar
              </p>
            </div>
          </div>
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

          {mode === 'create' ? (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Nume cont demo
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Monedă cont</label>
                <div className="grid grid-cols-4 gap-2">
                  {(['RON', 'USD', 'EUR', 'GBP'] as const).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        setCurrency(c);
                        if (c === 'RON' && amount === '10000') setAmount('50000');
                        if (c !== 'RON' && amount === '50000') setAmount('10000');
                      }}
                      className={`py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                        currency === c
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-slate-500 mt-1.5">
                  Sfat: Alege <span className="text-slate-300 font-medium">RON</span> pentru acțiuni
                  BVB (TLV.RO, H2O.RO, SNP.RO) sau{' '}
                  <span className="text-slate-300 font-medium">USD</span> pentru acțiuni SUA / Crypto.
                </p>
              </div>
            </>
          ) : (
            <div className="grid grid-cols-3 gap-2 p-1 rounded-xl bg-slate-950 border border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setAction('deposit');
                  setAmount('10000');
                }}
                className={`py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition cursor-pointer ${
                  action === 'deposit'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <PlusCircle className="w-3.5 h-3.5" /> Depune
              </button>
              <button
                type="button"
                onClick={() => {
                  setAction('set');
                  setAmount(String(portfolio?.initial_cash || 10000));
                }}
                className={`py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  action === 'set'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Setează buget
              </button>
              <button
                type="button"
                onClick={() => {
                  setAction('reset');
                  setAmount(String(portfolio?.initial_cash || 10000));
                }}
                className={`py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition cursor-pointer ${
                  action === 'reset'
                    ? 'bg-rose-500 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset
              </button>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              {mode === 'create'
                ? `Sumă virtuală de start (${activeCurrency})`
                : action === 'deposit'
                  ? `Sumă de adăugat (${activeCurrency})`
                  : action === 'set'
                    ? `Buget inițial total (${activeCurrency})`
                    : `Buget nou după resetare (${activeCurrency})`}
            </label>
            <input
              type="number"
              required
              min="1"
              step="any"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-base font-semibold text-amber-300 focus:outline-none focus:border-amber-500"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {PRESETS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setAmount(String(p))}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 font-medium cursor-pointer"
                >
                  {p.toLocaleString('ro-RO')} {activeCurrency}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm text-slate-200 font-medium cursor-pointer"
            >
              Anulează
            </button>
            <button
              type="submit"
              disabled={saving}
              className={`px-5 py-2 rounded-xl text-sm font-semibold transition cursor-pointer disabled:opacity-50 ${
                mode === 'manage' && action === 'reset'
                  ? 'bg-rose-500 hover:bg-rose-400 text-white'
                  : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
              }`}
            >
              {saving
                ? 'Se procesează...'
                : mode === 'create'
                  ? 'Creează Cont Demo'
                  : action === 'deposit'
                    ? 'Adaugă fonduri virtuale'
                    : action === 'set'
                      ? 'Actualizează buget'
                      : 'Resetează contul demo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
