import { useState } from 'react';
import { CheckCircle2, Database, Key, X } from 'lucide-react';
import { api } from '../api';
import type { DbConfig, LlmSettings } from '../types';

interface SettingsModalProps {
  t: Record<string, string>;
  dbConfig: DbConfig;
  llmSettings: LlmSettings;
  onClose: () => void;
  onDbUpdated: () => Promise<void>;
  onSaveLlm: (next: LlmSettings) => void;
}

export function SettingsModal({
  t,
  dbConfig,
  llmSettings,
  onClose,
  onDbUpdated,
  onSaveLlm,
}: SettingsModalProps) {
  const [provider, setProvider] = useState<string>(dbConfig.provider || 'memgraph');
  const [uri, setUri] = useState(dbConfig.uri || 'bolt://memgraph:7687');
  const [user, setUser] = useState(dbConfig.user || '');
  const [password, setPassword] = useState('');
  const [dbSaving, setDbSaving] = useState(false);
  const [dbMsg, setDbMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [llmProvider, setLlmProvider] = useState<LlmSettings['provider']>(llmSettings.provider);
  const [apiKey, setApiKey] = useState(llmSettings.apiKey);
  const [model, setModel] = useState(llmSettings.model);
  const [llmSaved, setLlmSaved] = useState(false);

  const switchPreset = (p: 'memgraph' | 'auradb') => {
    setProvider(p);
    if (p === 'memgraph') {
      setUri('bolt://memgraph:7687');
      setUser('');
      setPassword('');
    } else {
      setUri('neo4j+s://YOUR_INSTANCE_ID.databases.neo4j.io');
      setUser('neo4j');
    }
  };

  const handleDbSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setDbSaving(true);
    setDbMsg(null);
    try {
      await api.updateDbConfig({ provider, uri, user, password, autoSeed: true });
      setDbMsg({ ok: true, text: `Connected to ${provider.toUpperCase()} successfully!` });
      await onDbUpdated();
    } catch (err: any) {
      setDbMsg({ ok: false, text: err.message });
    } finally {
      setDbSaving(false);
    }
  };

  const handleLlmSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveLlm({ provider: llmProvider, apiKey: apiKey.trim(), model: model.trim() });
    setLlmSaved(true);
    setTimeout(() => setLlmSaved(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden text-xs">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">{t.settingsTitle}</h2>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-6 max-h-[80vh] overflow-y-auto">
          {/* Dual Graph DB Engine */}
          <form onSubmit={handleDbSave} className="space-y-3">
            <div className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-100 text-sm">
              <Database className="w-4 h-4 text-cyan-500" />
              {t.dbSection}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => switchPreset('memgraph')}
                className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                  provider === 'memgraph'
                    ? 'border-cyan-500 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                }`}
              >
                <div className="font-semibold">Memgraph MAGE (Local Docker)</div>
                <div className="text-[10px] opacity-80">In-memory Cypher + native PageRank/Louvain</div>
              </button>
              <button
                type="button"
                onClick={() => switchPreset('auradb')}
                className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                  provider === 'auradb'
                    ? 'border-cyan-500 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                }`}
              >
                <div className="font-semibold">Neo4j AuraDB (Cloud)</div>
                <div className="text-[10px] opacity-80">Managed neo4j+s:// cloud instance</div>
              </button>
            </div>

            <div className="space-y-2">
              <input
                type="text"
                value={uri}
                onChange={(e) => setUri(e.target.value)}
                placeholder="bolt://memgraph:7687 or neo4j+s://xxxx.databases.neo4j.io"
                className="w-full px-3 py-2 rounded-lg font-mono bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={user}
                  onChange={(e) => setUser(e.target.value)}
                  placeholder="Username (blank for Memgraph)"
                  className="px-3 py-2 rounded-lg font-mono bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="px-3 py-2 rounded-lg font-mono bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            {dbMsg && (
              <div
                className={`p-2.5 rounded-lg text-[11px] ${
                  dbMsg.ok ? 'bg-emerald-500/10 text-emerald-500' : 'bg-rose-500/10 text-rose-500'
                }`}
              >
                {dbMsg.text}
              </div>
            )}

            <button
              type="submit"
              disabled={dbSaving}
              className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-semibold transition cursor-pointer disabled:opacity-50"
            >
              {dbSaving ? 'Connecting...' : t.saveConnect}
            </button>
          </form>

          {/* LLM Provider Settings */}
          <form
            onSubmit={handleLlmSave}
            className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800"
          >
            <div className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-100 text-sm">
              <Key className="w-4 h-4 text-indigo-500" />
              {t.llmSection}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Stored only in your browser localStorage and sent per GraphRAG request (never committed to git).
            </p>

            <div className="grid grid-cols-3 gap-2">
              {(['gemini', 'openai', 'openrouter'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setLlmProvider(p)}
                  className={`py-2 rounded-lg font-mono font-semibold border uppercase cursor-pointer ${
                    llmProvider === p
                      ? 'border-indigo-500 bg-indigo-500/15 text-indigo-500'
                      : 'border-slate-200 dark:border-slate-800 text-slate-500'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>

            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={`Paste ${llmProvider.toUpperCase()} API Key (optional — Graph-Only fallback works without one)`}
              className="w-full px-3 py-2 rounded-lg font-mono bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
            />
            <input
              type="text"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder={
                llmProvider === 'gemini'
                  ? 'Optional model (default: gemini-2.5-flash)'
                  : llmProvider === 'openai'
                  ? 'Optional model (default: gpt-4o-mini)'
                  : 'Optional model (default: google/gemini-2.5-flash)'
              }
              className="w-full px-3 py-2 rounded-lg font-mono bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
            />

            <div className="flex items-center gap-3">
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold transition cursor-pointer"
              >
                {t.saveLlm}
              </button>
              {llmSaved && (
                <span className="flex items-center gap-1 text-emerald-500 font-medium">
                  <CheckCircle2 className="w-4 h-4" /> Saved
                </span>
              )}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
