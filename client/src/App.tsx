import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  TrendingUp,
  LogOut,
  Plus,
  RefreshCw,
  Edit3,
  Trash2,
  FolderPlus,
  Sparkles,
  Download,
  Search,
  ArrowUpRight,
  ArrowDownRight,
  Wallet,
  PiggyBank,
  BarChart3,
  Coins,
  PencilLine,
  Banknote,
  SlidersHorizontal,
} from 'lucide-react';
import { api } from './api';
import type {
  AssetEvolution,
  Portfolio,
  PortfolioOverview,
  RangeOption,
  Transaction,
  TransactionType,
  User,
} from './types';
import { AuthView } from './components/AuthView';
import { PortfolioEvolutionChart } from './components/PortfolioEvolutionChart';
import { AssetEvolutionChart } from './components/AssetEvolutionChart';
import { AllocationChart } from './components/AllocationChart';
import { TransactionModal } from './components/TransactionModal';
import { PortfolioModal } from './components/PortfolioModal';
import { PriceModal } from './components/PriceModal';
import { DemoCashModal } from './components/DemoCashModal';
import {
  formatCurrency,
  formatPercent,
  formatQty,
  formatShortDate,
  formatSignedCurrency,
} from './utils/format';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [portfolios, setPortfolios] = useState<Portfolio[]>([]);
  const [activePortfolioId, setActivePortfolioId] = useState<number | null>(null);
  const [range, setRange] = useState<RangeOption>('ALL');

  const [overview, setOverview] = useState<PortfolioOverview | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(false);

  const [selectedSymbol, setSelectedSymbol] = useState<string | null>(null);
  const [assetData, setAssetData] = useState<AssetEvolution | null>(null);
  const [loadingAsset, setLoadingAsset] = useState(false);

  const [activeTab, setActiveTab] = useState<'holdings' | 'transactions'>('holdings');
  const [txFilterType, setTxFilterType] = useState<'ALL' | 'BUY' | 'SELL'>('ALL');
  const [txSearch, setTxSearch] = useState('');

  const [syncingPrices, setSyncingPrices] = useState(false);
  const [seedingDemo, setSeedingDemo] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Modals
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [presetTx, setPresetTx] = useState<{
    symbol?: string;
    assetName?: string;
    type?: TransactionType;
  }>({});

  const [portfolioModalOpen, setPortfolioModalOpen] = useState(false);
  const [editingPortfolio, setEditingPortfolio] = useState<Portfolio | null>(null);

  const [demoModal, setDemoModal] = useState<{ open: boolean; mode: 'create' | 'manage' }>({
    open: false,
    mode: 'create',
  });

  const [priceModal, setPriceModal] = useState<{
    open: boolean;
    symbol: string;
    price: number;
  }>({ open: false, symbol: '', price: 0 });

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4200);
  }, []);

  useEffect(() => {
    api
      .me()
      .then((res) => setUser(res.user))
      .catch(() => setUser(null))
      .finally(() => setAuthChecked(true));
  }, []);

  const loadPortfolios = useCallback(async (preferredId?: number) => {
    const res = await api.listPortfolios();
    setPortfolios(res.portfolios);
    setActivePortfolioId((prev) => {
      if (preferredId && res.portfolios.some((p) => p.id === preferredId)) return preferredId;
      if (prev && res.portfolios.some((p) => p.id === prev)) return prev;
      return res.portfolios[0]?.id ?? null;
    });
  }, []);

  useEffect(() => {
    if (!user) return;
    loadPortfolios().catch((err) => showToast('error', err.message));
  }, [user, loadPortfolios, showToast]);

  const loadOverview = useCallback(async () => {
    if (!activePortfolioId) return;
    setLoadingOverview(true);
    try {
      const data = await api.getOverview(activePortfolioId, range);
      setOverview(data);
      setSelectedSymbol((prev) => {
        if (prev && data.holdings.some((h) => h.symbol === prev)) return prev;
        return data.holdings[0]?.symbol ?? null;
      });
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Eroare la încărcarea portofoliului.');
    } finally {
      setLoadingOverview(false);
    }
  }, [activePortfolioId, range, showToast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const loadAsset = useCallback(async () => {
    if (!activePortfolioId || !selectedSymbol) {
      setAssetData(null);
      return;
    }
    setLoadingAsset(true);
    try {
      const data = await api.getAssetEvolution(activePortfolioId, selectedSymbol, range);
      setAssetData(data);
    } catch {
      setAssetData(null);
    } finally {
      setLoadingAsset(false);
    }
  }, [activePortfolioId, selectedSymbol, range]);

  useEffect(() => {
    loadAsset();
  }, [loadAsset]);

  async function handleLogout() {
    await api.logout().catch(() => {});
    setUser(null);
    setPortfolios([]);
    setActivePortfolioId(null);
    setOverview(null);
    setAssetData(null);
  }

  async function handleSyncPrices() {
    if (!activePortfolioId) return;
    setSyncingPrices(true);
    try {
      const res = await api.syncPrices(activePortfolioId);
      const okCount = res.synced.filter((s) => s.ok).length;
      if (okCount > 0) {
        showToast('success', `Cotații live Yahoo Finance actualizate pentru ${okCount} active.`);
      } else {
        showToast(
          'error',
          'Nu s-au putut prelua cotații live (folosești prețurile salvate/manuale).'
        );
      }
      await loadOverview();
      await loadAsset();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Eroare la sincronizare.');
    } finally {
      setSyncingPrices(false);
    }
  }

  async function handleSeedDemo() {
    if (!activePortfolioId) return;
    setSeedingDemo(true);
    try {
      const res = await api.seedDemo(activePortfolioId, false);
      if (res.inserted > 0) {
        showToast(
          'success',
          `S-au încărcat ${res.inserted} tranzacții exemplu cu cotații reale Yahoo Finance!`
        );
        await loadPortfolios(activePortfolioId);
        await loadOverview();
      }
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Eroare la popularea datelor demo.');
    } finally {
      setSeedingDemo(false);
    }
  }

  async function handleDeleteTransaction(tx: Transaction) {
    if (!activePortfolioId) return;
    if (
      !window.confirm(
        `Sigur dorești să ștergi tranzacția ${tx.type} ${tx.symbol} din ${formatShortDate(tx.trade_date)}?`
      )
    ) {
      return;
    }
    try {
      await api.deleteTransaction(activePortfolioId, tx.id);
      showToast('success', 'Tranzacția a fost ștearsă.');
      await loadPortfolios(activePortfolioId);
      await loadOverview();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Nu s-a putut șterge tranzacția.');
    }
  }

  async function handleDeletePortfolio() {
    if (!activePortfolio) return;
    if (portfolios.length <= 1) {
      showToast('error', 'Trebuie să păstrezi cel puțin un portofoliu activ.');
      return;
    }
    if (
      !window.confirm(
        `Sigur dorești să ștergi portofoliul „${activePortfolio.name}” și toate tranzacțiile sale?`
      )
    ) {
      return;
    }
    try {
      await api.deletePortfolio(activePortfolio.id);
      showToast('success', `Portofoliul „${activePortfolio.name}” a fost șters.`);
      await loadPortfolios();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Eroare la ștergere.');
    }
  }

  function handleExportCSV() {
    if (!overview || overview.transactions.length === 0) return;
    const headers = ['Data', 'Tip', 'Simbol', 'Activ', 'Cantitate', 'Pret', 'Comision', 'Notite'];
    const rows = overview.transactions.map((t) => [
      t.trade_date,
      t.type,
      t.symbol,
      `"${(t.asset_name || '').replace(/"/g, '""')}"`,
      t.quantity,
      t.price,
      t.fee,
      `"${(t.notes || '').replace(/"/g, '""')}"`,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${overview.portfolio.name.toLowerCase().replace(/\s+/g, '_')}_tranzactii.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const activePortfolio = useMemo(
    () => portfolios.find((p) => p.id === activePortfolioId) || null,
    [portfolios, activePortfolioId]
  );

  const filteredTransactions = useMemo(() => {
    if (!overview) return [];
    const q = txSearch.trim().toLowerCase();
    return overview.transactions.filter((tx) => {
      if (txFilterType !== 'ALL' && tx.type !== txFilterType) return false;
      if (!q) return true;
      return (
        tx.symbol.toLowerCase().includes(q) ||
        tx.asset_name.toLowerCase().includes(q) ||
        tx.notes.toLowerCase().includes(q)
      );
    });
  }, [overview, txFilterType, txSearch]);

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400 text-sm">
        Se verifică sesiunea...
      </div>
    );
  }

  if (!user) {
    return <AuthView onAuthSuccess={(u) => setUser(u)} />;
  }

  const currency = activePortfolio?.currency || 'USD';
  const summary = overview?.summary;
  const isDemo = Boolean(activePortfolio?.is_demo);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Toast notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl text-sm font-medium shadow-2xl border ${
            toast.type === 'success'
              ? 'bg-emerald-950/95 border-emerald-500/40 text-emerald-200'
              : 'bg-rose-950/95 border-rose-500/40 text-rose-200'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-slate-950/90 backdrop-blur-md border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Brand + Portfolio selector */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex items-center gap-2.5 shrink-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-emerald-400" />
              </div>
              <div className="hidden sm:block">
                <span className="font-bold text-white tracking-tight leading-none block">
                  Licenta 1
                </span>
                <span className="text-[11px] text-slate-400">Portfolio Tracker</span>
              </div>
            </div>

            <div className="h-6 w-px bg-slate-800 hidden sm:block" />

            <div className="flex items-center gap-1.5 min-w-0">
              <select
                value={activePortfolioId ?? ''}
                onChange={(e) => setActivePortfolioId(Number(e.target.value))}
                className="bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-1.5 text-sm font-medium text-white focus:outline-none focus:border-emerald-500 max-w-[165px] sm:max-w-[240px] truncate cursor-pointer"
              >
                {portfolios.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.is_demo ? '🎮 [DEMO] ' : ''}
                    {p.name} ({p.currency})
                  </option>
                ))}
              </select>

              <button
                type="button"
                title="Editează portofoliul curent"
                onClick={() => {
                  setEditingPortfolio(activePortfolio);
                  setPortfolioModalOpen(true);
                }}
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
              >
                <Edit3 className="w-4 h-4" />
              </button>

              <button
                type="button"
                title="Creează portofoliu nou"
                onClick={() => {
                  setEditingPortfolio(null);
                  setPortfolioModalOpen(true);
                }}
                className="p-2 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-slate-800 transition cursor-pointer"
              >
                <FolderPlus className="w-4 h-4" />
              </button>

              {portfolios.length > 1 && (
                <button
                  type="button"
                  title="Șterge portofoliul curent"
                  onClick={handleDeletePortfolio}
                  className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Right actions */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDemoModal({ open: true, mode: 'create' })}
              className="hidden lg:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-xs font-semibold text-amber-300 transition cursor-pointer"
            >
              <Banknote className="w-3.5 h-3.5" />
              Cont Demo Nou
            </button>

            <button
              type="button"
              disabled={syncingPrices || !overview?.holdings.length}
              onClick={handleSyncPrices}
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-xs font-medium text-slate-200 disabled:opacity-40 transition cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-cyan-400 ${syncingPrices ? 'animate-spin' : ''}`}
              />
              Prețuri live
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingTx(null);
                setPresetTx({});
                setTxModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs sm:text-sm font-semibold shadow-lg shadow-emerald-500/20 transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isDemo ? 'Investește' : 'Tranzacție'}</span>
            </button>

            <div className="h-6 w-px bg-slate-800 mx-0.5 hidden sm:block" />

            <div className="hidden xl:flex flex-col text-right leading-tight">
              <span className="text-xs font-semibold text-white">{user.name}</span>
              <span className="text-[11px] text-slate-400">{user.email}</span>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              title="Deconectare (Logout)"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-rose-500/15 hover:border-rose-500/40 hover:text-rose-300 border border-slate-800 text-xs font-medium text-slate-300 transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Portfolio header */}
        {activePortfolio && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-xl sm:text-2xl font-bold text-white">{activePortfolio.name}</h1>
                {isDemo && (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wide bg-amber-500/20 text-amber-300 border border-amber-500/40">
                    Mod Demo • Bani Virtuali
                  </span>
                )}
              </div>
              {activePortfolio.description && (
                <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                  {activePortfolio.description}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDemoModal({ open: true, mode: 'create' })}
                className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/35 text-xs font-semibold text-amber-300"
              >
                <Banknote className="w-3.5 h-3.5" />
                Cont Demo
              </button>
              {overview && overview.transactions.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={handleSyncPrices}
                    disabled={syncingPrices}
                    className="md:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-300"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${syncingPrices ? 'animate-spin' : ''}`} />
                    Live
                  </button>
                  <button
                    type="button"
                    onClick={handleExportCSV}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-300 transition cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-slate-400" />
                    Export CSV
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {/* Mod Demo Virtual Wallet Strip */}
        {isDemo && summary && (
          <div className="bg-gradient-to-r from-amber-500/10 via-slate-900 to-emerald-500/10 border border-amber-500/30 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-5 flex-1 min-w-[260px]">
              <div>
                <span className="text-[11px] uppercase tracking-wider text-amber-300/80 font-semibold block">
                  Sold disponibil (Cash)
                </span>
                <span className="text-xl sm:text-2xl font-bold text-amber-300">
                  {formatCurrency(summary.cashBalance, currency)}
                </span>
              </div>
              <div>
                <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold block">
                  Total cont (Active + Cash)
                </span>
                <span className="text-xl sm:text-2xl font-bold text-white">
                  {formatCurrency(summary.totalEquity, currency)}
                </span>
              </div>
              <div>
                <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold block">
                  Buget virtual inițial
                </span>
                <span className="text-base sm:text-lg font-semibold text-slate-200">
                  {formatCurrency(summary.initialCash, currency)}
                </span>
              </div>
              <div>
                <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold block">
                  Performanță cont demo
                </span>
                <span
                  className={`text-base sm:text-lg font-bold ${
                    summary.equityPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {formatSignedCurrency(summary.equityPnl, currency)} (
                  {formatPercent(summary.equityReturnPct)})
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingTx(null);
                  setPresetTx({ type: 'BUY' });
                  setTxModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold shadow transition cursor-pointer"
              >
                <ArrowUpRight className="w-4 h-4" />
                Cumpără la preț live
              </button>
              <button
                type="button"
                onClick={() => setDemoModal({ open: true, mode: 'manage' })}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold transition cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
                Buget / Reset
              </button>
            </div>
          </div>
        )}

        {/* Empty State CTA */}
        {!loadingOverview && overview && overview.transactions.length === 0 && (
          <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/30 border border-emerald-500/25 rounded-2xl p-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto">
              {isDemo ? (
                <Banknote className="w-7 h-7 text-amber-400" />
              ) : (
                <TrendingUp className="w-7 h-7 text-emerald-400" />
              )}
            </div>
            <div className="max-w-xl mx-auto space-y-1.5">
              <h2 className="text-lg font-bold text-white">
                {isDemo
                  ? `Ai ${formatCurrency(summary?.cashBalance || 0, currency)} virtuali pregătiți pentru investiții!`
                  : 'Portofoliul tău este gol'}
              </h2>
              <p className="text-sm text-slate-400">
                {isDemo
                  ? 'Alege orice acțiune BVB România (ex: TLV.RO, H2O.RO, SNP.RO), acțiuni SUA (AAPL, NVDA) sau Crypto (BTC-USD), preia prețul live și investește din bugetul tău virtual.'
                  : 'Adaugă prima tranzacție, deschide un Cont Demo cu bani virtuali ca să exersezi pe cotații live sau încarcă un portofoliu exemplu.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setEditingTx(null);
                  setPresetTx({ type: 'BUY' });
                  setTxModalOpen(true);
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-semibold shadow-lg shadow-emerald-500/20 transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {isDemo ? 'Cumpără primul activ (Preț Live)' : 'Adaugă prima tranzacție'}
              </button>

              {!isDemo && (
                <button
                  type="button"
                  onClick={() => setDemoModal({ open: true, mode: 'create' })}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 text-sm font-semibold transition cursor-pointer"
                >
                  <Banknote className="w-4 h-4 text-amber-400" />
                  Mod Demo — Investește bani virtuali
                </button>
              )}

              <button
                type="button"
                disabled={seedingDemo}
                onClick={handleSeedDemo}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-sm font-semibold transition cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4 text-cyan-400" />
                {seedingDemo
                  ? 'Se încarcă și se sincronizează...'
                  : currency === 'RON'
                    ? 'Încarcă exemplu BVB România'
                    : 'Încarcă portofoliu exemplu'}
              </button>
            </div>
          </div>
        )}

        {/* KPI Cards */}
        {summary && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                <span>Valoare Active</span>
                <Wallet className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="text-2xl font-bold text-white tracking-tight">
                {formatCurrency(summary.totalValue, currency)}
              </div>
              <p className="text-xs text-slate-400 mt-1.5">
                {summary.holdingsCount}{' '}
                {summary.holdingsCount === 1 ? 'activ activ' : 'active active'}
              </p>
            </div>

            <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                <span>Capital Investit</span>
                <PiggyBank className="w-4 h-4 text-cyan-400" />
              </div>
              <div className="text-2xl font-bold text-white tracking-tight">
                {formatCurrency(summary.totalInvested, currency)}
              </div>
              <p className="text-xs text-slate-400 mt-1.5">
                Comisioane totale: {formatCurrency(summary.totalFees, currency)}
              </p>
            </div>

            <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                <span>Profit / Pierdere Totală</span>
                <BarChart3
                  className={`w-4 h-4 ${
                    summary.totalPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                />
              </div>
              <div
                className={`text-2xl font-bold tracking-tight ${
                  summary.totalPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {formatSignedCurrency(summary.totalPnl, currency)}
              </div>
              <p className="text-xs text-slate-400 mt-1.5">
                Randament poziții deschise:{' '}
                <span
                  className={
                    summary.returnPct >= 0
                      ? 'text-emerald-400 font-semibold'
                      : 'text-rose-400 font-semibold'
                  }
                >
                  {formatPercent(summary.returnPct)}
                </span>
              </p>
            </div>

            <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                <span>Profit Realizat &amp; Activitate</span>
                <Coins className="w-4 h-4 text-amber-400" />
              </div>
              <div
                className={`text-2xl font-bold tracking-tight ${
                  summary.realizedPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {formatSignedCurrency(summary.realizedPnl, currency)}
              </div>
              <div className="flex items-center gap-3 text-xs mt-1.5">
                <span className="text-emerald-400 font-medium">▲ {summary.buyCount} cumpărări</span>
                <span className="text-rose-400 font-medium">▼ {summary.sellCount} vânzări</span>
              </div>
            </div>
          </div>
        )}

        {/* Primary Charts Grid */}
        {overview && overview.transactions.length > 0 && (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2">
                <PortfolioEvolutionChart
                  evolution={overview.evolution}
                  markers={overview.markers}
                  currency={currency}
                  isDemo={isDemo}
                  range={range}
                  onRangeChange={setRange}
                />
              </div>
              <AllocationChart
                allocation={overview.allocation}
                currency={currency}
                onSelectSymbol={(sym) => setSelectedSymbol(sym)}
              />
            </div>

            {/* Per-Asset Evolution with Buy/Sell Markers */}
            <AssetEvolutionChart
              holdings={overview.holdings}
              selectedSymbol={selectedSymbol}
              onSelectSymbol={setSelectedSymbol}
              assetData={assetData}
              loading={loadingAsset}
              currency={currency}
              onEditPrice={(sym, curPrice) =>
                setPriceModal({ open: true, symbol: sym, price: curPrice })
              }
            />

            {/* Holdings & Transactions Tabs */}
            <div className="bg-slate-900/80 border border-slate-800 rounded-2xl overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-800">
                <div className="inline-flex bg-slate-950 border border-slate-800 rounded-xl p-1">
                  <button
                    type="button"
                    onClick={() => setActiveTab('holdings')}
                    className={`px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer ${
                      activeTab === 'holdings'
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Dețineri ({overview.holdings.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('transactions')}
                    className={`px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer ${
                      activeTab === 'transactions'
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Istoric Tranzacții ({overview.transactions.length})
                  </button>
                </div>

                {activeTab === 'transactions' && (
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={txSearch}
                        onChange={(e) => setTxSearch(e.target.value)}
                        placeholder="Caută simbol / notă..."
                        className="pl-8 pr-3 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div className="inline-flex bg-slate-950 border border-slate-800 rounded-lg p-0.5 text-xs">
                      {(['ALL', 'BUY', 'SELL'] as const).map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setTxFilterType(f)}
                          className={`px-2.5 py-1 rounded-md font-medium transition cursor-pointer ${
                            txFilterType === f
                              ? 'bg-slate-800 text-white'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {f === 'ALL' ? 'Toate' : f === 'BUY' ? '▲ Cumpărări' : '▼ Vânzări'}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {activeTab === 'holdings' ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-slate-800/80 text-xs text-slate-400 uppercase tracking-wider">
                        <th className="py-3.5 px-5">Activ</th>
                        <th className="py-3.5 px-4 text-right">Cantitate</th>
                        <th className="py-3.5 px-4 text-right">Preț mediu</th>
                        <th className="py-3.5 px-4 text-right">Preț curent</th>
                        <th className="py-3.5 px-4 text-right">Valoare</th>
                        <th className="py-3.5 px-4 text-right">P&amp;L Nerealizat</th>
                        <th className="py-3.5 px-4 text-right">P&amp;L Realizat</th>
                        <th className="py-3.5 px-4 text-right">Pondere</th>
                        <th className="py-3.5 px-5 text-right">Acțiuni</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {overview.holdings.map((h) => {
                        const isSelected = h.symbol === selectedSymbol;
                        return (
                          <tr
                            key={h.symbol}
                            onClick={() => setSelectedSymbol(h.symbol)}
                            className={`transition cursor-pointer ${
                              isSelected ? 'bg-cyan-500/10' : 'hover:bg-slate-800/40'
                            }`}
                          >
                            <td className="py-3.5 px-5">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-white">{h.symbol}</span>
                                {h.priceSource === 'live' && (
                                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-semibold">
                                    LIVE
                                  </span>
                                )}
                                {!h.isOpen && (
                                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                                    Închis
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-slate-400">{h.assetName}</div>
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono text-slate-200">
                              {formatQty(h.quantity)}
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono text-slate-300">
                              {h.isOpen ? formatCurrency(h.avgBuyPrice, currency) : '—'}
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <div className="inline-flex items-center gap-1.5 font-mono text-cyan-300">
                                {formatCurrency(h.currentPrice, currency)}
                                <button
                                  type="button"
                                  title="Modifică preț curent"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setPriceModal({
                                      open: true,
                                      symbol: h.symbol,
                                      price: h.currentPrice,
                                    });
                                  }}
                                  className="p-1 rounded hover:bg-slate-700 text-slate-400 hover:text-white cursor-pointer"
                                >
                                  <PencilLine className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-right font-semibold text-white">
                              {formatCurrency(h.marketValue, currency)}
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              {h.isOpen ? (
                                <div
                                  className={
                                    h.unrealizedPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                                  }
                                >
                                  <div className="font-semibold">
                                    {formatSignedCurrency(h.unrealizedPnl, currency)}
                                  </div>
                                  <div className="text-xs">{formatPercent(h.unrealizedPnlPct)}</div>
                                </div>
                              ) : (
                                <span className="text-slate-500">—</span>
                              )}
                            </td>
                            <td
                              className={`py-3.5 px-4 text-right font-medium ${
                                h.realizedPnl > 0
                                  ? 'text-emerald-400'
                                  : h.realizedPnl < 0
                                    ? 'text-rose-400'
                                    : 'text-slate-500'
                              }`}
                            >
                              {h.realizedPnl !== 0
                                ? formatSignedCurrency(h.realizedPnl, currency)
                                : '—'}
                            </td>
                            <td className="py-3.5 px-4 text-right text-slate-300">
                              {h.isOpen ? `${h.allocationPct.toFixed(1)}%` : '0%'}
                            </td>
                            <td
                              className="py-3.5 px-5 text-right"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingTx(null);
                                    setPresetTx({
                                      symbol: h.symbol,
                                      assetName: h.assetName,
                                      type: 'BUY',
                                    });
                                    setTxModalOpen(true);
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-xs font-semibold cursor-pointer"
                                >
                                  + Buy
                                </button>
                                {h.isOpen && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingTx(null);
                                      setPresetTx({
                                        symbol: h.symbol,
                                        assetName: h.assetName,
                                        type: 'SELL',
                                      });
                                      setTxModalOpen(true);
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-xs font-semibold cursor-pointer"
                                  >
                                    - Sell
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-slate-800/80 text-xs text-slate-400 uppercase tracking-wider">
                        <th className="py-3.5 px-5">Data</th>
                        <th className="py-3.5 px-4">Tip</th>
                        <th className="py-3.5 px-4">Activ</th>
                        <th className="py-3.5 px-4 text-right">Cantitate</th>
                        <th className="py-3.5 px-4 text-right">Preț execuție</th>
                        <th className="py-3.5 px-4 text-right">Comision</th>
                        <th className="py-3.5 px-4 text-right">Total</th>
                        <th className="py-3.5 px-4">Notițe</th>
                        <th className="py-3.5 px-5 text-right">Acțiuni</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {filteredTransactions.map((tx) => {
                        const isBuy = tx.type === 'BUY';
                        const total = tx.quantity * tx.price;
                        return (
                          <tr key={tx.id} className="hover:bg-slate-800/40 transition">
                            <td className="py-3.5 px-5 font-mono text-xs text-slate-300">
                              {formatShortDate(tx.trade_date)}
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
                                  isBuy
                                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                    : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                                }`}
                              >
                                {isBuy ? (
                                  <ArrowUpRight className="w-3.5 h-3.5" />
                                ) : (
                                  <ArrowDownRight className="w-3.5 h-3.5" />
                                )}
                                {isBuy ? 'Cumpărare' : 'Vânzare'}
                              </span>
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="font-bold text-white">{tx.symbol}</div>
                              <div className="text-xs text-slate-400">{tx.asset_name}</div>
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono text-slate-200">
                              {formatQty(tx.quantity)}
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono text-slate-200">
                              {formatCurrency(tx.price, currency)}
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono text-slate-400">
                              {formatCurrency(tx.fee, currency)}
                            </td>
                            <td className="py-3.5 px-4 text-right font-semibold text-white">
                              {formatCurrency(total, currency)}
                            </td>
                            <td className="py-3.5 px-4 text-xs text-slate-400 max-w-[220px] truncate">
                              {tx.notes || '—'}
                            </td>
                            <td className="py-3.5 px-5 text-right">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  title="Editează tranzacția"
                                  onClick={() => {
                                    setEditingTx(tx);
                                    setPresetTx({});
                                    setTxModalOpen(true);
                                  }}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  title="Șterge tranzacția"
                                  onClick={() => handleDeleteTransaction(tx)}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                      {filteredTransactions.length === 0 && (
                        <tr>
                          <td colSpan={9} className="py-8 text-center text-sm text-slate-500">
                            Nicio tranzacție nu corespunde filtrului selectat.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </main>

      {/* Modals */}
      {activePortfolioId && (
        <TransactionModal
          open={txModalOpen}
          portfolioId={activePortfolioId}
          currency={currency}
          isDemo={isDemo}
          availableCash={summary?.cashBalance ?? 0}
          holdings={overview?.holdings ?? []}
          editingTx={editingTx}
          presetSymbol={presetTx.symbol}
          presetAssetName={presetTx.assetName}
          presetType={presetTx.type}
          onClose={() => setTxModalOpen(false)}
          onSaved={async () => {
            showToast(
              'success',
              editingTx ? 'Tranzacția a fost actualizată.' : 'Tranzacția a fost executată.'
            );
            await loadPortfolios(activePortfolioId);
            await loadOverview();
            await loadAsset();
          }}
        />
      )}

      <PortfolioModal
        open={portfolioModalOpen}
        editingPortfolio={editingPortfolio}
        onClose={() => setPortfolioModalOpen(false)}
        onSaved={async (saved) => {
          showToast(
            'success',
            editingPortfolio
              ? `Portofoliul „${saved.name}” a fost actualizat.`
              : `Portofoliul „${saved.name}” a fost creat.`
          );
          await loadPortfolios(saved.id);
        }}
      />

      <DemoCashModal
        open={demoModal.open}
        mode={demoModal.mode}
        portfolio={activePortfolio}
        onClose={() => setDemoModal((d) => ({ ...d, open: false }))}
        onSaved={async (saved, msg) => {
          showToast('success', msg);
          await loadPortfolios(saved.id);
          await loadOverview();
        }}
      />

      <PriceModal
        open={priceModal.open}
        symbol={priceModal.symbol}
        currentPrice={priceModal.price}
        currency={currency}
        onClose={() => setPriceModal((p) => ({ ...p, open: false }))}
        onSaved={async () => {
          showToast('success', `Prețul pentru ${priceModal.symbol} a fost actualizat.`);
          await loadOverview();
          await loadAsset();
        }}
      />
    </div>
  );
}
