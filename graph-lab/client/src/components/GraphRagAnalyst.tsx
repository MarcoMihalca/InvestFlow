import { useState, type ReactNode } from 'react';
import { Code2, Send, Settings, Sparkles } from 'lucide-react';
import type { GraphRagResponse, LlmSettings } from '../types';

interface GraphRagAnalystProps {
  t: Record<string, string>;
  llmSettings: LlmSettings;
  onOpenSettings: () => void;
  onAsk: (question: string) => Promise<GraphRagResponse>;
  lastResponse: GraphRagResponse | null;
}

const SUGGESTED_PROMPTS = [
  'Cum îmi este afectat portofoliul 1000$ de restricțiile pe semiconductori și tensiunile din Taiwan?',
  'Which assets in my 1000$ portfolio share hidden supply-chain dependencies on TSMC, and what low-correlation hedges should I add?',
  'Analyze correlation clusters between US Tech (NVDA, AMD) and BVB Romania (TLV.RO, H2O.RO) for diversification.',
];

// Lightweight, XSS-safe inline Markdown parser (**bold**, *italic*, `code`)
function renderInline(text: string): ReactNode[] {
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 mx-0.5 rounded bg-cyan-500/12 border border-cyan-500/20 text-cyan-700 dark:text-cyan-300 font-mono text-[10.5px]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic text-slate-600 dark:text-slate-300">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function FormattedMarkdown({ content }: { content: string }) {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: ReactNode[] = [];
  let listItems: ReactNode[] = [];
  let orderedList = false;

  const flushList = (keyPrefix: number) => {
    if (listItems.length === 0) return;
    if (orderedList) {
      blocks.push(
        <ol
          key={`ol-${keyPrefix}`}
          className="list-decimal list-inside space-y-1.5 pl-1 text-slate-700 dark:text-slate-200"
        >
          {listItems}
        </ol>
      );
    } else {
      blocks.push(
        <ul key={`ul-${keyPrefix}`} className="space-y-1.5 pl-1">
          {listItems}
        </ul>
      );
    }
    listItems = [];
  };

  lines.forEach((rawLine, i) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(i);
      return;
    }

    // Headings
    const headingMatch = line.match(/^(#{1,3})\s+(.*)$/);
    if (headingMatch) {
      flushList(i);
      const level = headingMatch[1].length;
      const cls =
        level === 1
          ? 'text-sm font-bold text-slate-900 dark:text-white pt-1'
          : 'text-xs font-bold text-cyan-700 dark:text-cyan-400 uppercase tracking-wide pt-1';
      blocks.push(
        <h4 key={`h-${i}`} className={cls}>
          {renderInline(headingMatch[2])}
        </h4>
      );
      return;
    }

    // Unordered list item
    const ulMatch = line.match(/^[-•*]\s+(.*)$/);
    if (ulMatch) {
      if (listItems.length > 0 && orderedList) flushList(i);
      orderedList = false;
      listItems.push(
        <li key={`li-${i}`} className="flex items-start gap-2 leading-relaxed">
          <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 mt-1.5 shrink-0" />
          <span className="flex-1 min-w-0">{renderInline(ulMatch[1])}</span>
        </li>
      );
      return;
    }

    // Ordered list item
    const olMatch = line.match(/^\d+\.\s+(.*)$/);
    if (olMatch) {
      if (listItems.length > 0 && !orderedList) flushList(i);
      orderedList = true;
      listItems.push(
        <li key={`oli-${i}`} className="leading-relaxed">
          {renderInline(olMatch[1])}
        </li>
      );
      return;
    }

    flushList(i);
    blocks.push(
      <p key={`p-${i}`} className="leading-relaxed text-slate-700 dark:text-slate-200">
        {renderInline(line)}
      </p>
    );
  });

  flushList(lines.length);

  return <div className="space-y-2.5 text-xs">{blocks}</div>;
}

export function GraphRagAnalyst({
  t,
  llmSettings,
  onOpenSettings,
  onAsk,
  lastResponse,
}: GraphRagAnalystProps) {
  const [question, setQuestion] = useState(SUGGESTED_PROMPTS[0]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showCypher, setShowCypher] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;
    setLoading(true);
    setError(null);
    try {
      await onAsk(question.trim());
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-[460px] shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 flex flex-col h-full text-xs">
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-cyan-500" />
            {t.ragTitle}
          </h2>
          <button
            onClick={onOpenSettings}
            className="flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-mono border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-cyan-500 cursor-pointer"
          >
            <Settings className="w-3 h-3" />
            {llmSettings.apiKey ? `${llmSettings.provider.toUpperCase()} KEY SET` : 'GRAPH-ONLY MODE'}
          </button>
        </div>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">{t.ragSubtitle}</p>

        {/* Suggested prompts */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          {SUGGESTED_PROMPTS.map((prompt, idx) => (
            <button
              key={idx}
              onClick={() => setQuestion(prompt)}
              className="text-left px-2 py-1 rounded-md text-[10px] bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-cyan-500/60 text-slate-600 dark:text-slate-300 line-clamp-1 cursor-pointer"
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>

      {/* Response Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {error && (
          <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-500">
            {error}
          </div>
        )}

        {lastResponse ? (
          <div className="space-y-3">
            {/* Metadata chips */}
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
              <span className="px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-600 dark:text-cyan-400">
                {lastResponse.mode === 'llm-grounded'
                  ? `LLM: ${lastResponse.providerUsed} / ${lastResponse.modelUsed}`
                  : 'Deterministic Graph Synthesis'}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300">
                {lastResponse.retrievedTriplesCount} triples • {lastResponse.durationMs}ms
              </span>
              <button
                onClick={() => setShowCypher(!showCypher)}
                className="px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center gap-1 cursor-pointer"
              >
                <Code2 className="w-3 h-3" />
                {showCypher ? 'Hide Cypher' : 'View Cypher'}
              </button>
            </div>

            {lastResponse.llmError && (
              <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-[11px]">
                LLM fallback triggered: {lastResponse.llmError}
              </div>
            )}

            {showCypher && (
              <pre className="p-3 rounded-lg bg-slate-900 text-cyan-300 font-mono text-[10px] overflow-x-auto border border-slate-800">
                {lastResponse.cypher}
              </pre>
            )}

            {/* Highlighted Anchor Entities */}
            <div className="flex flex-wrap gap-1">
              {lastResponse.matchedEntities.map((id) => (
                <span
                  key={id}
                  className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-mono text-[10px]"
                >
                  anchor: {id}
                </span>
              ))}
            </div>

            {/* Formatted Markdown Answer */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800">
              <FormattedMarkdown content={lastResponse.answer} />
            </div>
          </div>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 px-6">
            <Sparkles className="w-8 h-8 mb-2 opacity-40" />
            <p className="text-xs">
              Ask a question below. The backend will query the Graph DB via Cypher, highlight the
              exact retrieved subgraph on the right canvas, and synthesize an answer.
            </p>
          </div>
        )}
      </div>

      {/* Input Form */}
      <form
        onSubmit={handleSubmit}
        className="p-3 border-t border-slate-200 dark:border-slate-800 flex gap-2"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={t.askPlaceholder}
          className="flex-1 px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
        />
        <button
          type="submit"
          disabled={loading}
          className="px-3.5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-semibold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
        >
          <Send className="w-3.5 h-3.5" />
          {loading ? '...' : t.askBtn}
        </button>
      </form>
    </div>
  );
}
