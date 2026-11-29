import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { X, ArrowUpRight, ArrowDownRight, Radio, Banknote } from 'lucide-react';
import { api } from '../api';
import type { Holding, LiveQuote, SymbolSuggestion, Transaction, TransactionType } from '../types';
import { formatCurrency, formatQty } from '../utils/format';

interface Props {
  open: boolean;
  portfolioId: number;
  currency: string;
  isDemo: boolean;
  availableCash: number;
  holdings: Holding[];
  editingTx: Transaction | null;
  presetSymbol?: string;
  presetAssetName?: string;
  presetType?: TransactionType;
  onClose: () => void;
  onSaved: () => void;
}

export function TransactionModal({
  open,
  portfolioId,
  currency,
  isDemo,
  availableCash,
  holdings,
  editingTx,
  presetSymbol,
  presetAssetName,
  presetType,
  onClose,
  onSaved,
}: Props) {
  const [type, setType] = useState<TransactionType>('BUY');
  const [symbol, setSymbol] = useState('');
  const [assetName, setAssetName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [price, setPrice] = useState('');
  const [fee, setFee] = useState('0');
  const [tradeDate, setTradeDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [suggestions, setSuggestions] = useState<SymbolSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [liveQuote, setLiveQuote] = useState<LiveQuote | null>(null);
  const [fetchingQuote, setFetchingQuote] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function fetchLivePriceFor(sym: string) {
    const clean = sym.trim().toUpperCase();
    if (!clean) return;
    setFetchingQuote(true);
    try {
      const q = await api.getLiveQuote(clean);
      setLiveQuote(q);
      setPrice(String(q.price));
      if (q.name) setAssetName(q.name);
    } catch {
      setLiveQuote(null);
    } finally {
      setFetchingQuote(false);
    }
  }

  useEffect(() => {
    if (!open) return;
    setError('');
    setLiveQuote(null);
    if (editingTx) {
      setType(editingTx.type);
      setSymbol(editingTx.symbol);
      setAssetName(editingTx.asset_name);
      setQuantity(String(editingTx.quantity));
      setPrice(String(editingTx.price));
      setFee(String(editingTx.fee));
      setTradeDate(editingTx.trade_date);
      setNotes(editingTx.notes);
    } else {
      setType(presetType || 'BUY');
      setSymbol(presetSymbol || '');
      setAssetName(presetAssetName || '');
      setQuantity('');
      setPrice('');
      setFee('0');
      setTradeDate(new Date().toISOString().slice(0, 10));
      setNotes('');
      if (presetSymbol) {
        fetchLivePriceFor(presetSymbol);
      }
    }
  }, [open, editingTx, presetSymbol, presetAssetName, presetType]);

  useEffect(() => {
    if (!open) return;
    api
      .searchSymbols(symbol)
      .then((res) => setSuggestions(res.symbols.slice(0, 8)))
      .catch(() => setSuggestions([]));
  }, [symbol, open]);

  const ownedQtyForSymbol = useMemo(() => {
    const norm = symbol.trim().toUpperCase();
    return holdings.find((h) => h.symbol === norm)?.quantity || 0;
  }, [holdings, symbol]);

  if (!open) return null;

  const numQty = Number(quantity) || 0;
  const numPrice = Number(price) || 0;
  const numFee = Number(fee) || 0;
  const grossTotal = numQty * numPrice;
  const totalWithFee = type === 'BUY' ? grossTotal + numFee : Math.max(0, grossTotal - numFee);

  const cashAfter =
    type === 'BUY' ? availableCash - totalWithFee : availableCash + totalWithFee;
  const insufficientDemoFunds = isDemo && !editingTx && type === 'BUY' && cashAfter < -0.01;

  function applyQuickPercent(pct: number) {
    if (type === 'BUY') {
      if (numPrice <= 0 || availableCash <= 0) return;
      const budget = Math.max(0, availableCash * pct - numFee);
      const rawQty = budget / numPrice;
      const isCrypto = symbol.includes('-USD');
      const rounded = isCrypto ? Number(rawQty.toFixed(5)) : Math.floor(rawQty * 100) / 100;
      if (rounded > 0) setQuantity(String(rounded));
    } else {
      if (ownedQtyForSymbol <= 0) return;
      const rawQty = ownedQtyForSymbol * pct;
      const rounded = pct === 1 ? ownedQtyForSymbol : Number(rawQty.toFixed(4));
      if (rounded > 0) setQuantity(String(rounded));
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        symbol: symbol.trim().toUpperCase(),
        asset_name: assetName.trim(),
        type,
        quantity: Number(quantity),
        price: Number(price),
        fee: Number(fee) || 0,
        trade_date: tradeDate,
        notes: notes.trim(),
      };
      if (editingTx) {
        await api.updateTransaction(portfolioId, editingTx.id, payload);
      } else {
        await api.createTransaction(portfolioId, payload);
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Eroare la salvarea tranzacției.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden max-h-[95vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 shrink-0">
          <div>
            <h3 className="text-base font-bold text-white">
              {editingTx
                ? 'Editează tranzacția'
                : isDemo
                  ? 'Ordin Demo (Buget Virtual)'
                  : 'Adaugă tranzacție nouă'}
            </h3>
            {isDemo && !editingTx && (
              <p className="text-xs text-amber-300 flex items-center gap-1 mt-0.5">
                <Banknote className="w-3.5 h-3.5" />
                Sold disponibil: <strong>{formatCurrency(availableCash, currency)}</strong>
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {/* BUY / SELL toggle */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-950 border border-slate-800">
            <button
              type="button"
              onClick={() => setType('BUY')}
              className={`py-2.5 rounded-lg text-sm font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                type === 'BUY'
                  ? 'bg-emerald-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <ArrowUpRight className="w-4 h-4" /> Cumpărare (▲)
            </button>
            <button
              type="button"
              onClick={() => setType('SELL')}
              className={`py-2.5 rounded-lg text-sm font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                type === 'SELL'
                  ? 'bg-rose-500 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <ArrowDownRight className="w-4 h-4" /> Vânzare (▼)
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="relative">
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Simbol / Ticker *
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  required
                  value={symbol}
                  onFocus={() => setShowSuggestions(true)}
                  onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
                  onChange={(e) => setSymbol(e.target.value.toUpperCase())}
                  placeholder="TLV.RO, AAPL, NVDA"
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white uppercase placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="button"
                  disabled={!symbol.trim() || fetchingQuote}
                  onClick={() => fetchLivePriceFor(symbol)}
                  title="Preia prețul live din piață (Yahoo Finance)"
                  className="px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-cyan-300 text-xs font-medium shrink-0 disabled:opacity-40 cursor-pointer flex items-center gap-1"
                >
                  <Radio className={`w-3.5 h-3.5 ${fetchingQuote ? 'animate-pulse' : ''}`} />
                  Live
                </button>
              </div>

              {showSuggestions && suggestions.length > 0 && (
                <div className="absolute z-20 left-0 right-0 mt-1 bg-slate-950 border border-slate-700 rounded-xl shadow-xl max-h-52 overflow-y-auto">
                  {suggestions.map((s) => (
                    <button
                      key={s.symbol}
                      type="button"
                      onMouseDown={() => {
                        setSymbol(s.symbol);
                        setAssetName(s.name);
                        setShowSuggestions(false);
                        fetchLivePriceFor(s.symbol);
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-slate-800 flex items-center justify-between text-xs cursor-pointer"
                    >
                      <div className="min-w-0 pr-2">
                        <span className="font-bold text-white">{s.symbol}</span>
                        <span className="text-slate-400 ml-2 truncate">{s.name}</span>
                      </div>
                      <span className="text-[10px] text-slate-500 shrink-0">{s.category}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Denumire activ
              </label>
              <input
                type="text"
                value={assetName}
                onChange={(e) => setAssetName(e.target.value)}
                placeholder="Ex: Banca Transilvania S.A."
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {liveQuote && (
            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-cyan-500/10 border border-cyan-500/25 text-xs">
              <span className="text-cyan-200 flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5 text-cyan-400" />
                {liveQuote.source === 'live' ? 'Preț live Yahoo Finance' : 'Preț referință'}:{' '}
                <strong>
                  {liveQuote.price} {liveQuote.currency || currency}
                </strong>
              </span>
              {liveQuote.exchange && (
                <span className="text-[11px] px-2 py-0.5 rounded bg-slate-900 text-cyan-300 font-semibold">
                  {liveQuote.exchange}
                </span>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Cantitate *</label>
              <input
                type="number"
                required
                step="any"
                min="0.000001"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="10"
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Preț unitar ({currency}) *
              </label>
              <input
                type="number"
                required
                step="any"
                min="0.0001"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder={fetchingQuote ? 'Se încarcă...' : '36.40'}
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Comision ({currency})
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={fee}
                onChange={(e) => setFee(e.target.value)}
                placeholder="0"
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Quick allocation pills in Demo Mode or when selling owned shares */}
          {!editingTx && ((isDemo && type === 'BUY' && numPrice > 0) || (type === 'SELL' && ownedQtyForSymbol > 0)) && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-400">
                {type === 'BUY'
                  ? 'Alocă din bugetul disponibil:'
                  : `Deții ${formatQty(ownedQtyForSymbol)} ${symbol}:`}
              </span>
              <div className="flex items-center gap-1.5">
                {(type === 'BUY' ? [0.25, 0.5, 0.75, 1] : [0.25, 0.5, 1]).map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => applyQuickPercent(pct)}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold cursor-pointer"
                  >
                    {pct === 1 ? 'Max' : `${pct * 100}%`}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Data tranzacției *
              </label>
              <input
                type="date"
                required
                value={tradeDate}
                onChange={(e) => setTradeDate(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                {type === 'BUY' ? 'Cost total ordin' : 'Încasare netă'}
              </label>
              <div
                className={`w-full px-3.5 py-2.5 bg-slate-950/60 border rounded-xl text-sm font-semibold ${
                  insufficientDemoFunds
                    ? 'border-rose-500/50 text-rose-400'
                    : 'border-slate-800/80 text-emerald-300'
                }`}
              >
                {formatCurrency(totalWithFee, currency)}
              </div>
            </div>
          </div>

          {isDemo && !editingTx && (
            <div
              className={`px-3.5 py-2.5 rounded-xl border text-xs flex items-center justify-between ${
                insufficientDemoFunds
                  ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                  : 'bg-slate-950/70 border-slate-800 text-slate-300'
              }`}
            >
              <span>
                {insufficientDemoFunds
                  ? 'Fonduri insuficiente în contul demo!'
                  : 'Sold virtual estimat după ordin:'}
              </span>
              <strong className={insufficientDemoFunds ? 'text-rose-300' : 'text-amber-300'}>
                {formatCurrency(cashAfter, currency)}
              </strong>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Notițe (opțional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: Achiziție BVB / Marcare parțială profit"
              className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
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
              disabled={saving || insufficientDemoFunds}
              className={`px-5 py-2 rounded-xl text-sm font-semibold transition cursor-pointer disabled:opacity-50 ${
                type === 'BUY'
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                  : 'bg-rose-500 hover:bg-rose-400 text-white'
              }`}
            >
              {saving
                ? 'Se salvează...'
                : editingTx
                  ? 'Salvează modificările'
                  : type === 'BUY'
                    ? 'Executare Cumpărare'
                    : 'Executare Vânzare'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
