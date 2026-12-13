import {
  Activity,
  Brain,
  Database,
  Flame,
  Moon,
  Network,
  RefreshCw,
  Settings,
  Sparkles,
  Sun,
  Terminal,
} from 'lucide-react';
import type { ActiveTab, Lang, Theme } from '../types';

interface TopBarProps {
  t: Record<string, string>;
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  provider: string;
  dbConnected: boolean;
  lang: Lang;
  setLang: (l: Lang) => void;
  theme: Theme;
  setTheme: (th: Theme) => void;
  showConsole: boolean;
  setShowConsole: (v: boolean) => void;
  onOpenSettings: () => void;
  onRefreshMarket: () => void;
  refreshing: boolean;
}

export function TopBar({
  t,
  activeTab,
  setActiveTab,
  provider,
  dbConnected,
  lang,
  setLang,
  theme,
  setTheme,
  showConsole,
  setShowConsole,
  onOpenSettings,
  onRefreshMarket,
  refreshing,
}: TopBarProps) {
  const tabs: Array<{ id: ActiveTab; label: string; icon: React.ReactNode }> = [
    { id: 'explorer', label: t.tabExplorer, icon: <Network className="w-4 h-4" /> },
    { id: 'shock', label: t.tabShock, icon: <Flame className="w-4 h-4" /> },
    { id: 'graphsage', label: t.tabGraphSage, icon: <Brain className="w-4 h-4" /> },
    { id: 'graphrag', label: t.tabGraphRag, icon: <Sparkles className="w-4 h-4" /> },
  ];

  const isMemgraph = provider.toLowerCase() === 'memgraph';

  return (
    <header className="h-14 shrink-0 border-b border-slate-200 dark:border-slate-800/90 bg-white/90 dark:bg-slate-950/90 backdrop-blur px-4 flex items-center justify-between gap-3 z-20">
      {/* Brand */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-500 to-indigo-600 flex items-center justify-center text-white shadow-sm shrink-0">
          <Activity className="w-4 h-4" />
        </div>
        <div className="leading-tight truncate">
          <div className="font-semibold text-sm tracking-tight text-slate-900 dark:text-slate-100 truncate">
            {t.appTitle}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:block truncate">
            {t.appSubtitle}
          </div>
        </div>
      </div>

      {/* Primary Navigation */}
      <nav className="flex items-center gap-1 bg-slate-100 dark:bg-slate-900 p-1 rounded-lg border border-slate-200/80 dark:border-slate-800">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer ${
                active
                  ? 'bg-white dark:bg-slate-800 text-cyan-600 dark:text-cyan-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {tab.icon}
              <span className="hidden md:inline">{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Right Controls */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Active DB Badge */}
        <button
          onClick={onOpenSettings}
          title={t.settings}
          className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono font-medium border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 hover:border-cyan-500/50 transition cursor-pointer"
        >
          <span
            className={`w-2 h-2 rounded-full ${
              dbConnected ? 'bg-emerald-500 shadow-[0_0_6px_#10b981]' : 'bg-rose-500'
            }`}
          />
          <Database className="w-3 h-3 text-slate-400" />
          <span className="text-slate-700 dark:text-slate-200">
            {isMemgraph ? 'MEMGRAPH MAGE' : 'NEO4J AURADB'}
          </span>
        </button>

        <button
          onClick={onRefreshMarket}
          disabled={refreshing}
          title={t.recompute}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-cyan-500' : ''}`} />
          <span className="hidden xl:inline">{t.recompute}</span>
        </button>

        <button
          onClick={() => setShowConsole(!showConsole)}
          title={t.cypherConsole}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
            showConsole
              ? 'border-cyan-500/60 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400'
              : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Terminal className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">Cypher</span>
        </button>

        <button
          onClick={() => setLang(lang === 'en' ? 'ro' : 'en')}
          className="px-2 py-1.5 rounded-lg text-xs font-mono font-semibold border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
        >
          {lang.toUpperCase()}
        </button>

        <button
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        <button
          onClick={onOpenSettings}
          title={t.settings}
          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
