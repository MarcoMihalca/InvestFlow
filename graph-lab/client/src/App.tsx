import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from './api';
import { translations } from './i18n/translations';
import { TopBar } from './components/TopBar';
import { GraphCanvas } from './components/GraphCanvas';
import { GraphControls } from './components/GraphControls';
import { NodeInspector } from './components/NodeInspector';
import { ShockSimulator } from './components/ShockSimulator';
import { GraphSageLab } from './components/GraphSageLab';
import { GraphRagAnalyst } from './components/GraphRagAnalyst';
import { CypherConsole } from './components/CypherConsole';
import { SettingsModal } from './components/SettingsModal';
import type {
  ActiveTab,
  AlgorithmsPayload,
  ColorByMode,
  CypherTrace,
  DbConfig,
  GraphNode,
  GraphPayload,
  GraphRagResponse,
  GraphSagePayload,
  Lang,
  LayoutMode,
  LlmSettings,
  ShockResult,
  Theme,
  ViewLens,
} from './types';

const LLM_STORAGE_KEY = 'investflow_graph_llm_settings';

function loadLlmSettings(): LlmSettings {
  try {
    const raw = localStorage.getItem(LLM_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return { provider: 'gemini', apiKey: '', model: '' };
}

export default function App() {
  const [lang, setLang] = useState<Lang>('en');
  const [theme, setTheme] = useState<Theme>('dark');
  const [activeTab, setActiveTab] = useState<ActiveTab>('explorer');

  const [graphData, setGraphData] = useState<GraphPayload | null>(null);
  const [algorithms, setAlgorithms] = useState<AlgorithmsPayload | null>(null);
  const [graphSage, setGraphSage] = useState<GraphSagePayload | null>(null);
  const [traces, setTraces] = useState<CypherTrace[]>([]);
  const [dbConfig, setDbConfig] = useState<DbConfig>({
    provider: 'memgraph',
    uri: 'bolt://memgraph:7687',
    user: '',
    hasPassword: false,
  });
  const [dbConnected, setDbConnected] = useState(true);

  const [minCorr, setMinCorr] = useState(0.50);
  const [timeWindow, setTimeWindow] = useState<'3m' | '6m' | '1y'>('1y');
  const [portfolioFilter, setPortfolioFilter] = useState('ALL');
  const [colorBy, setColorBy] = useState<ColorByMode>('community');
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('cose');
  const [viewLens, setViewLens] = useState<ViewLens>('correlations');
  const [enabledEdgeTypes, setEnabledEdgeTypes] = useState<Record<string, boolean>>({
    CORRELATED_WITH: true,
    HOLDS: false,
    DEPENDS_ON: false,
    IN_SECTOR: false,
    LOCATED_IN: false,
    IMPACTS: false,
  });

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [highlightedNodeIds, setHighlightedNodeIds] = useState<string[]>([]);

  // Shock simulator state
  const [shockTriggerId, setShockTriggerId] = useState('EVT_TAIWAN_TARIFFS');
  const [shockPercent, setShockPercent] = useState(-25);
  const [shockHops, setShockHops] = useState(3);
  const [shockLoading, setShockLoading] = useState(false);
  const [shockResult, setShockResult] = useState<ShockResult | null>(null);

  // GraphRAG state
  const [ragResponse, setRagResponse] = useState<GraphRagResponse | null>(null);
  const [llmSettings, setLlmSettings] = useState<LlmSettings>(loadLlmSettings);

  // UI chrome state
  const [showConsole, setShowConsole] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [sageLoading, setSageLoading] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const t = translations[lang];

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
  }, [theme]);

  const refreshTraces = useCallback(async () => {
    try {
      const res = await api.getCypherTraces();
      setTraces(res.traces);
    } catch {
      // ignore
    }
  }, []);

  const loadGraphAndAlgos = useCallback(async () => {
    try {
      setErrorBanner(null);
      const [g, alg, cfg] = await Promise.all([
        api.getGraph(minCorr, portfolioFilter),
        api.getAlgorithms(),
        api.getDbConfig(),
      ]);
      setGraphData(g);
      setAlgorithms(alg);
      setDbConfig(cfg);
      setDbConnected(true);
      await refreshTraces();
    } catch (err: any) {
      setDbConnected(false);
      setErrorBanner(err.message);
    }
  }, [minCorr, portfolioFilter, refreshTraces]);

  useEffect(() => {
    loadGraphAndAlgos();
  }, [loadGraphAndAlgos]);

  // Lazy load GraphSAGE embeddings when entering tab
  useEffect(() => {
    if (activeTab === 'graphsage' && !graphSage) {
      setSageLoading(true);
      api
        .getGraphSageEmbeddings()
        .then((res) => {
          setGraphSage(res);
          refreshTraces();
        })
        .catch((err) => setErrorBanner(err.message))
        .finally(() => setSageLoading(false));
    }
  }, [activeTab, graphSage, refreshTraces]);

  const nodes = graphData?.nodes || [];
  const edges = graphData?.edges || [];

  const handleSelectLens = useCallback((lens: ViewLens) => {
    setViewLens(lens);
    setSelectedNodeId(null);
    setHighlightedNodeIds([]);
    if (lens === 'correlations') {
      setPortfolioFilter('ALL');
      setLayoutMode('cose');
      setColorBy('community');
      setMinCorr(0.50);
      setEnabledEdgeTypes({
        CORRELATED_WITH: true,
        HOLDS: false,
        DEPENDS_ON: false,
        IN_SECTOR: false,
        LOCATED_IN: false,
        IMPACTS: false,
      });
    } else if (lens === 'layered') {
      setPortfolioFilter('ALL');
      setLayoutMode('layered');
      setColorBy('type');
      setMinCorr(0.60);
      setEnabledEdgeTypes({
        CORRELATED_WITH: true,
        HOLDS: true,
        DEPENDS_ON: true,
        IN_SECTOR: true,
        LOCATED_IN: false,
        IMPACTS: true,
      });
    } else if (lens === 'domino') {
      setPortfolioFilter('PF_1000');
      setLayoutMode('layered');
      setColorBy('type');
      setMinCorr(0.65);
      setEnabledEdgeTypes({
        CORRELATED_WITH: false,
        HOLDS: true,
        DEPENDS_ON: true,
        IN_SECTOR: true,
        LOCATED_IN: true,
        IMPACTS: true,
      });
    }
  }, []);

  // In "Pure Correlation Map" lens, display only Asset nodes so clusters are crystal-clear
  const visibleNodes = useMemo(() => {
    if (activeTab === 'explorer' && viewLens === 'correlations') {
      return nodes.filter((n) => n.type === 'Asset');
    }
    return nodes;
  }, [activeTab, viewLens, nodes]);

  const nodesById = useMemo(() => {
    const m = new Map<string, GraphNode>();
    for (const n of nodes) m.set(n.id, n);
    return m;
  }, [nodes]);

  const portfolios = useMemo(() => nodes.filter((n) => n.type === 'Portfolio'), [nodes]);
  const selectedNode = selectedNodeId ? nodesById.get(selectedNodeId) || null : null;

  const handleChangeWindow = async (w: '3m' | '6m' | '1y') => {
    setTimeWindow(w);
    setRefreshing(true);
    try {
      await api.recomputeCorrelations(w);
      await loadGraphAndAlgos();
    } catch (err: any) {
      setErrorBanner(err.message);
    } finally {
      setRefreshing(false);
    }
  };

  const handleRefreshMarket = async () => {
    setRefreshing(true);
    try {
      await api.recomputeCorrelations(timeWindow);
      await loadGraphAndAlgos();
    } catch (err: any) {
      setErrorBanner(err.message);
    } finally {
      setRefreshing(false);
    }
  };

  const handleRunShock = async (overrideTriggerId?: string) => {
    const trig = overrideTriggerId || shockTriggerId;
    setShockLoading(true);
    try {
      const res = await api.simulateShock(trig, shockPercent, shockHops);
      setShockResult(res);
      setColorBy('shock');
      setHighlightedNodeIds(res.affectedNodes.map((n) => n.nodeId));
      await refreshTraces();
    } catch (err: any) {
      setErrorBanner(err.message);
    } finally {
      setShockLoading(false);
    }
  };

  const handleTriggerShockFromInspector = (nodeId: string) => {
    setShockTriggerId(nodeId);
    setActiveTab('shock');
    handleRunShock(nodeId);
  };

  const handleRetrainSage = async () => {
    setSageLoading(true);
    try {
      const res = await api.trainGraphSage();
      setGraphSage(res);
      await loadGraphAndAlgos();
    } catch (err: any) {
      setErrorBanner(err.message);
    } finally {
      setSageLoading(false);
    }
  };

  const handleAskGraphRag = async (question: string) => {
    const res = await api.queryGraphRag(question, llmSettings);
    setRagResponse(res);
    setHighlightedNodeIds(res.highlightedNodeIds);
    await refreshTraces();
    return res;
  };

  const handleImportPortfolio = async (jsonText: string) => {
    const parsed = JSON.parse(jsonText);
    await api.importPortfolio(parsed);
    await loadGraphAndAlgos();
  };

  const handleSaveLlm = (next: LlmSettings) => {
    setLlmSettings(next);
    localStorage.setItem(LLM_STORAGE_KEY, JSON.stringify(next));
  };

  const handleTabChange = (tab: ActiveTab) => {
    setActiveTab(tab);
    if (tab === 'explorer') {
      setHighlightedNodeIds([]);
      if (colorBy === 'shock') setColorBy('type');
    } else if (tab === 'shock' && shockResult) {
      setColorBy('shock');
      setHighlightedNodeIds(shockResult.affectedNodes.map((n) => n.nodeId));
    } else if (tab === 'graphrag' && ragResponse) {
      setColorBy('type');
      setHighlightedNodeIds(ragResponse.highlightedNodeIds);
    }
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-slate-50 dark:bg-[#070b14] text-slate-900 dark:text-slate-100 overflow-hidden">
      <TopBar
        t={t}
        activeTab={activeTab}
        setActiveTab={handleTabChange}
        provider={dbConfig.provider}
        dbConnected={dbConnected}
        lang={lang}
        setLang={setLang}
        theme={theme}
        setTheme={setTheme}
        showConsole={showConsole}
        setShowConsole={setShowConsole}
        onOpenSettings={() => setShowSettings(true)}
        onRefreshMarket={handleRefreshMarket}
        refreshing={refreshing}
      />

      {errorBanner && (
        <div className="px-4 py-2 bg-rose-500/15 border-b border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs flex items-center justify-between">
          <span>{errorBanner}</span>
          <button onClick={() => setErrorBanner(null)} className="underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* Main Workspace */}
      <main className="flex-1 flex min-h-0 overflow-hidden">
        {activeTab === 'explorer' && (
          <>
            <GraphControls
              t={t}
              minCorr={minCorr}
              setMinCorr={setMinCorr}
              timeWindow={timeWindow}
              onChangeWindow={handleChangeWindow}
              portfolioFilter={portfolioFilter}
              setPortfolioFilter={setPortfolioFilter}
              portfolios={portfolios}
              enabledEdgeTypes={enabledEdgeTypes}
              toggleEdgeType={(type) =>
                setEnabledEdgeTypes((prev) => ({ ...prev, [type]: prev[type] === false }))
              }
              colorBy={colorBy}
              setColorBy={setColorBy}
              layoutMode={layoutMode}
              setLayoutMode={setLayoutMode}
              algorithms={algorithms}
              onImportPortfolio={handleImportPortfolio}
            />
            <div className="flex-1 min-w-0 relative">
              <GraphCanvas
                nodes={visibleNodes}
                edges={edges}
                enabledEdgeTypes={enabledEdgeTypes}
                colorBy={colorBy}
                layoutMode={layoutMode}
                viewLens={viewLens}
                onSelectLens={handleSelectLens}
                theme={theme}
                selectedNodeId={selectedNodeId}
                highlightedNodeIds={highlightedNodeIds}
                nodeMetrics={algorithms?.nodeMetrics || {}}
                shockResult={shockResult}
                onSelectNode={setSelectedNodeId}
              />
            </div>
            <NodeInspector
              t={t}
              node={selectedNode}
              edges={edges}
              nodesById={nodesById}
              metric={selectedNodeId ? algorithms?.nodeMetrics?.[selectedNodeId] : undefined}
              onSelectNode={setSelectedNodeId}
              onTriggerShock={handleTriggerShockFromInspector}
            />
          </>
        )}

        {activeTab === 'shock' && (
          <>
            <ShockSimulator
              t={t}
              nodes={nodes}
              triggerId={shockTriggerId}
              setTriggerId={setShockTriggerId}
              shockPercent={shockPercent}
              setShockPercent={setShockPercent}
              maxHops={shockHops}
              setMaxHops={setShockHops}
              loading={shockLoading}
              result={shockResult}
              onRun={() => handleRunShock()}
            />
            <div className="flex-1 min-w-0 relative">
              <GraphCanvas
                nodes={nodes}
                edges={edges}
                enabledEdgeTypes={enabledEdgeTypes}
                colorBy="shock"
                layoutMode="layered"
                theme={theme}
                selectedNodeId={selectedNodeId}
                highlightedNodeIds={highlightedNodeIds}
                nodeMetrics={algorithms?.nodeMetrics || {}}
                shockResult={shockResult}
                onSelectNode={setSelectedNodeId}
              />
            </div>
          </>
        )}

        {activeTab === 'graphsage' && (
          <GraphSageLab
            t={t}
            data={graphSage}
            loading={sageLoading}
            onRetrain={handleRetrainSage}
            onInferTicker={async (sym) => {
              const res = await api.inferGraphSageNode(sym);
              await refreshTraces();
              return res;
            }}
          />
        )}

        {activeTab === 'graphrag' && (
          <>
            <GraphRagAnalyst
              t={t}
              llmSettings={llmSettings}
              onOpenSettings={() => setShowSettings(true)}
              onAsk={handleAskGraphRag}
              lastResponse={ragResponse}
            />
            <div className="flex-1 min-w-0 relative">
              <GraphCanvas
                nodes={nodes}
                edges={edges}
                enabledEdgeTypes={enabledEdgeTypes}
                colorBy="type"
                layoutMode="layered"
                theme={theme}
                selectedNodeId={selectedNodeId}
                highlightedNodeIds={highlightedNodeIds}
                nodeMetrics={algorithms?.nodeMetrics || {}}
                shockResult={null}
                onSelectNode={setSelectedNodeId}
              />
            </div>
          </>
        )}
      </main>

      {/* Collapsible Live Cypher Console */}
      {showConsole && (
        <CypherConsole
          traces={traces}
          provider={dbConfig.provider}
          onClose={() => setShowConsole(false)}
          onQueryExecuted={refreshTraces}
        />
      )}

      {/* Dual DB & LLM Settings Modal */}
      {showSettings && (
        <SettingsModal
          t={t}
          dbConfig={dbConfig}
          llmSettings={llmSettings}
          onClose={() => setShowSettings(false)}
          onDbUpdated={loadGraphAndAlgos}
          onSaveLlm={handleSaveLlm}
        />
      )}
    </div>
  );
}
