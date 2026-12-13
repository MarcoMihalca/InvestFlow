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
  Banknote,
  SlidersHorizontal,
  Sun,
  Moon,
  Globe,
  Network,
  ExternalLink,
  X,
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
import { DemoCashModal } from './components/DemoCashModal';
import { IndicatorsModal } from './components/IndicatorsModal';
import { DEFAULT_ACTIVE_INDICATORS, type IndicatorId } from './utils/indicators';
import { usePreferences } from './context/PreferencesContext';
import {
  formatCurrency,
  formatPercent,
  formatQty,
  formatShortDate,
  formatSignedCurrency,
} from './utils/format';

export default function App() {
  const { lang, toggleLang, theme, toggleTheme, t } = usePreferences();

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

  const [indicatorsModalOpen, setIndicatorsModalOpen] = useState(false);
  const [graphLabOpen, setGraphLabOpen] = useState(false);

  const openGraphLab = useCallback(async () => {
    setGraphLabOpen(true);
    if (activePortfolioId) {
      fetch(`/api/graph-sync/${activePortfolioId}`, { method: 'POST', credentials: 'include' }).catch(
        () => {}
      );
    }
  }, [activePortfolioId]);
  const [activeIndicators, setActiveIndicators] = useState<IndicatorId[]>(() => {
    try {
      const saved = localStorage.getItem('investflow_indicators');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed as IndicatorId[];
      }
    } catch {}
    return [...DEFAULT_ACTIVE_INDICATORS];
  });

  useEffect(() => {
    try {
      localStorage.setItem('investflow_indicators', JSON.stringify(activeIndicators));
    } catch {}
  }, [activeIndicators]);

  const toggleIndicator = useCallback((id: IndicatorId) => {
    setActiveIndicators((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }, []);

  useEffect(() => {
    if (!user) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (txModalOpen || portfolioModalOpen || demoModal.open) {
        return;
      }
      e.preventDefault();
      setIndicatorsModalOpen(true);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [user, txModalOpen, portfolioModalOpen, demoModal.open]);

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
      showToast('error', err instanceof Error ? err.message : 'Error');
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
        showToast(
          'success',
          lang === 'en'
            ? `Synced live Yahoo Finance quotes for ${okCount} assets.`
            : `Cotații live Yahoo Finance actualizate pentru ${okCount} active.`
        );
      } else {
        showToast(
          'error',
          lang === 'en'
            ? 'Could not fetch live quotes (using saved/manual prices).'
            : 'Nu s-au putut prelua cotații live (folosești prețurile salvate/manuale).'
        );
      }
      await loadOverview();
      await loadAsset();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Error');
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
          lang === 'en'
            ? `Loaded ${res.inserted} sample trades with live Yahoo Finance quotes!`
            : `S-au încărcat ${res.inserted} tranzacții exemplu cu cotații reale Yahoo Finance!`
        );
        await loadPortfolios(activePortfolioId);
        await loadOverview();
      }
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Error');
    } finally {
      setSeedingDemo(false);
    }
  }

  async function handleDeleteTransaction(tx: Transaction) {
    if (!activePortfolioId) return;
    const msg =
      lang === 'en'
        ? `Delete ${tx.type} ${tx.symbol} on ${formatShortDate(tx.trade_date)}?`
        : `Sigur dorești să ștergi tranzacția ${tx.type} ${tx.symbol} din ${formatShortDate(tx.trade_date)}?`;
    if (!window.confirm(msg)) return;
    try {
      await api.deleteTransaction(activePortfolioId, tx.id);
      showToast('success', lang === 'en' ? 'Transaction deleted.' : 'Tranzacția a fost ștearsă.');
      await loadPortfolios(activePortfolioId);
      await loadOverview();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Error');
    }
  }

  async function handleDeletePortfolio() {
    if (!activePortfolio) return;
    if (portfolios.length <= 1) {
      showToast(
        'error',
        lang === 'en'
          ? 'You must keep at least one active portfolio.'
          : 'Trebuie să păstrezi cel puțin un portofoliu activ.'
      );
      return;
    }
    const msg =
      lang === 'en'
        ? `Delete portfolio "${activePortfolio.name}" and all its transactions?`
        : `Sigur dorești să ștergi portofoliul „${activePortfolio.name}” și toate tranzacțiile sale?`;
    if (!window.confirm(msg)) return;
    try {
      await api.deletePortfolio(activePortfolio.id);
      showToast(
        'success',
        lang === 'en'
          ? `Portfolio "${activePortfolio.name}" deleted.`
          : `Portofoliul „${activePortfolio.name}” a fost șters.`
      );
      await loadPortfolios();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Error');
    }
  }

  function handleExportCSV() {
    if (!overview || overview.transactions.length === 0) return;
    const headers = ['Date', 'Type', 'Symbol', 'Asset', 'Quantity', 'Price', 'Fee', 'Notes'];
    const rows = overview.transactions.map((tr) => [
      tr.trade_date,
      tr.type,
      tr.symbol,
      `"${(tr.asset_name || '').replace(/"/g, '""')}"`,
      tr.quantity,
      tr.price,
      tr.fee,
      `"${(tr.notes || '').replace(/"/g, '""')}"`,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${overview.portfolio.name.toLowerCase().replace(/\s+/g, '_')}_transactions.csv`;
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
        {t.loadingSession}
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
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2.5">
          {/* Brand + Portfolio selector */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex items-center gap-2 shrink-0">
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

            <div className="flex items-center gap-1 min-w-0">
              <select
                value={activePortfolioId ?? ''}
                onChange={(e) => setActivePortfolioId(Number(e.target.value))}
                className="bg-slate-900 border border-slate-700/80 rounded-xl px-2.5 py-1.5 text-sm font-medium text-white focus:outline-none focus:border-emerald-500 max-w-[145px] sm:max-w-[220px] truncate cursor-pointer"
              >
                {portfolios.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.is_demo ? '[DEMO] ' : ''}
                    {p.name} ({p.currency})
                  </option>
                ))}
              </select>

              <button
                type="button"
                title={t.editPortfolioTitle}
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
                title={t.newPortfolioTitle}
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
                  title={t.deletePortfolioTitle}
                  onClick={handleDeletePortfolio}
                  className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Right actions + Language + Theme */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDemoModal({ open: true, mode: 'create' })}
              className="hidden lg:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-xs font-semibold text-amber-300 transition cursor-pointer"
            >
              <Banknote className="w-3.5 h-3.5" />
              {t.newDemoAccount}
            </button>

            <button
              type="button"
              onClick={openGraphLab}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/35 text-xs font-semibold text-cyan-300 transition cursor-pointer"
            >
              <Network className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Graph Lab</span>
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
              {t.livePrices}
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingTx(null);
                setPresetTx({});
                setTxModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs sm:text-sm font-semibold shadow-lg shadow-emerald-500/20 transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isDemo ? t.investBtn : t.transactionBtn}</span>
            </button>

            {/* Language Toggle EN / RO */}
            <button
              type="button"
              onClick={toggleLang}
              title={lang === 'ro' ? 'Switch to English' : 'Comută în Română'}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-bold text-slate-200 transition cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-emerald-400" />
              <span>{lang.toUpperCase()}</span>
            </button>

            {/* Theme Toggle Light / Dark */}
            <button
              type="button"
              onClick={toggleTheme}
              title={theme === 'dark' ? t.lightMode : t.darkMode}
              className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 transition cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-600" />
              )}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              title={t.logout}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-slate-900 hover:bg-rose-500/15 hover:border-rose-500/40 hover:text-rose-300 border border-slate-800 text-xs font-medium text-slate-300 transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden xl:inline">{t.logout}</span>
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
                    {t.demoBadge}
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
                {t.demoAccountShort}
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
                    {t.exportCsv}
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
                  {t.availableCash}
                </span>
                <span className="text-xl sm:text-2xl font-bold text-amber-300">
                  {formatCurrency(summary.cashBalance, currency)}
                </span>
              </div>
              <div>
                <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold block">
                  {t.totalAccount}
                </span>
                <span className="text-xl sm:text-2xl font-bold text-white">
                  {formatCurrency(summary.totalEquity, currency)}
                </span>
              </div>
              <div>
                <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold block">
                  {t.initialBudget}
                </span>
                <span className="text-base sm:text-lg font-semibold text-slate-200">
                  {formatCurrency(summary.initialCash, currency)}
                </span>
              </div>
              <div>
                <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold block">
                  {t.demoPerformance}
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
                {t.buyAtLive}
              </button>
              <button
                type="button"
                onClick={() => setDemoModal({ open: true, mode: 'manage' })}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold transition cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
                {t.budgetReset}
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
                  ? t.emptyDemoTitle(formatCurrency(summary?.cashBalance || 0, currency))
                  : t.emptyStdTitle}
              </h2>
              <p className="text-sm text-slate-400">
                {isDemo ? t.emptyDemoDesc : t.emptyStdDesc}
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
                {isDemo ? t.emptyBuyFirst : t.emptyAddFirst}
              </button>

              {!isDemo && (
                <button
                  type="button"
                  onClick={() => setDemoModal({ open: true, mode: 'create' })}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 text-sm font-semibold transition cursor-pointer"
                >
                  <Banknote className="w-4 h-4 text-amber-400" />
                  {t.emptyOpenDemo}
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
                  ? t.seedingText
                  : currency === 'RON'
                    ? t.emptySeedBvb
                    : t.emptySeedStd}
              </button>
            </div>
          </div>
        )}

        {/* KPI Cards */}
        {summary && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                <span>{t.kpiAssetValue}</span>
                <Wallet className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="text-2xl font-bold text-white tracking-tight">
                {formatCurrency(summary.totalValue, currency)}
              </div>
              <p className="text-xs text-slate-400 mt-1.5">
                {summary.holdingsCount}{' '}
                {summary.holdingsCount === 1 ? t.activeAsset : t.activeAssets}
              </p>
            </div>

            <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                <span>{t.kpiInvested}</span>
                <PiggyBank className="w-4 h-4 text-cyan-400" />
              </div>
              <div className="text-2xl font-bold text-white tracking-tight">
                {formatCurrency(summary.totalInvested, currency)}
              </div>
              <p className="text-xs text-slate-400 mt-1.5">
                {t.kpiTotalFees}: {formatCurrency(summary.totalFees, currency)}
              </p>
            </div>

            <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                <span>{t.kpiTotalPnl}</span>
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
                {t.kpiOpenReturn}:{' '}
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
                <span>{t.kpiRealizedActivity}</span>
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
                <span className="text-emerald-400 font-medium">
                  ▲ {summary.buyCount} {t.buys}
                </span>
                <span className="text-rose-400 font-medium">
                  ▼ {summary.sellCount} {t.sells}
                </span>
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
                  activeIndicators={activeIndicators}
                  onOpenIndicators={() => setIndicatorsModalOpen(true)}
                  onToggleIndicator={toggleIndicator}
                />
              </div>
              <AllocationChart
                allocation={overview.allocation}
                currency={currency}
                onSelectSymbol={(sym) => setSelectedSymbol(sym)}
              />
            </div>

            <AssetEvolutionChart
              holdings={overview.holdings}
              selectedSymbol={selectedSymbol}
              onSelectSymbol={setSelectedSymbol}
              assetData={assetData}
              loading={loadingAsset}
              currency={currency}
              activeIndicators={activeIndicators}
              onOpenIndicators={() => setIndicatorsModalOpen(true)}
              onToggleIndicator={toggleIndicator}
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
                    {t.holdingsTab} ({overview.holdings.length})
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
                    {t.transactionsTab} ({overview.transactions.length})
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
                        placeholder={t.searchTxPlaceholder}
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
                          {f === 'ALL' ? t.all : f === 'BUY' ? `▲ ${t.buy}` : `▼ ${t.sell}`}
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
                        <th className="py-3.5 px-5">{t.colAsset}</th>
                        <th className="py-3.5 px-4 text-right">{t.colQty}</th>
                        <th className="py-3.5 px-4 text-right">{t.colAvgPrice}</th>
                        <th className="py-3.5 px-4 text-right">{t.colCurrentPrice}</th>
                        <th className="py-3.5 px-4 text-right">{t.colValue}</th>
                        <th className="py-3.5 px-4 text-right">{t.unrealizedPnl}</th>
                        <th className="py-3.5 px-4 text-right">{t.realizedPnl}</th>
                        <th className="py-3.5 px-4 text-right">{t.colWeight}</th>
                        <th className="py-3.5 px-5 text-right">{t.colActions}</th>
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
                                    {t.closed}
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
                            <td className="py-3.5 px-4 text-right font-mono text-cyan-300">
                              {formatCurrency(h.currentPrice, currency)}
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
                        <th className="py-3.5 px-5">{t.colDate}</th>
                        <th className="py-3.5 px-4">{t.colType}</th>
                        <th className="py-3.5 px-4">{t.colAsset}</th>
                        <th className="py-3.5 px-4 text-right">{t.colQty}</th>
                        <th className="py-3.5 px-4 text-right">{t.colExecPrice}</th>
                        <th className="py-3.5 px-4 text-right">{t.colFee}</th>
                        <th className="py-3.5 px-4 text-right">{t.colTotal}</th>
                        <th className="py-3.5 px-4">{t.colNotes}</th>
                        <th className="py-3.5 px-5 text-right">{t.colActions}</th>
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
                                {isBuy ? t.buy : t.sell}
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
                                  title={t.editTxTooltip}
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
                                  title={t.deleteTxTooltip}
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
                            {t.noTxMatch}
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
              lang === 'en'
                ? editingTx
                  ? 'Transaction updated.'
                  : 'Transaction executed.'
                : editingTx
                  ? 'Tranzacția a fost actualizată.'
                  : 'Tranzacția a fost executată.'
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
            lang === 'en'
              ? editingPortfolio
                ? `Portfolio "${saved.name}" updated.`
                : `Portfolio "${saved.name}" created.`
              : editingPortfolio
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

      <IndicatorsModal
        open={indicatorsModalOpen}
        activeIndicators={activeIndicators}
        onToggle={toggleIndicator}
        onApplyPreset={(ids) => setActiveIndicators(ids)}
        onClose={() => setIndicatorsModalOpen(false)}
      />

      {graphLabOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-sm flex flex-col">
          <div className="h-12 px-4 border-b border-slate-800 bg-slate-950 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 font-semibold text-cyan-400">
              <Network className="w-4 h-4" />
              <span>InvestFlow Graph Correlation Lab (Memgraph MAGE / AuraDB + GraphSAGE + GraphRAG)</span>
            </div>
            <div className="flex items-center gap-2">
              <a
                href="http://localhost:3001"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-700 text-slate-300 hover:text-white hover:border-cyan-500 transition"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open in New Tab
              </a>
              <button
                type="button"
                onClick={() => setGraphLabOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <iframe
            src="http://localhost:3001"
            title="InvestFlow Graph Lab"
            className="flex-1 w-full border-0 bg-slate-950"
          />
        </div>
      )}
    </div>
  );
}
