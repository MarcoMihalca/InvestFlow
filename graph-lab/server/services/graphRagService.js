import { graphClient } from '../db/graphClient.js';

function extractEntities(question, catalog) {
  const q = question.toLowerCase();
  const matched = [];
  for (const item of catalog) {
    const idLower = (item.id || '').toLowerCase();
    const nameLower = (item.name || '').toLowerCase();
    if (
      (idLower.length >= 2 && q.includes(idLower)) ||
      (nameLower.length >= 3 && q.includes(nameLower))
    ) {
      matched.push(item.id);
    }
  }
  // Helpful keyword aliases
  if (q.includes('1000') && !matched.includes('PF_1000')) matched.push('PF_1000');
  if (q.includes('500') && !matched.includes('PF_500')) matched.push('PF_500');
  if (q.includes('100$') && !matched.includes('PF_100')) matched.push('PF_100');
  if ((q.includes('bvb') || q.includes('romania') || q.includes('român')) && !matched.includes('PF_BVB')) {
    matched.push('PF_BVB', 'CTRY_ROMANIA');
  }
  if (q.includes('taiwan') && !matched.includes('CTRY_TAIWAN')) matched.push('CTRY_TAIWAN');
  if (q.includes('tsmc') && !matched.includes('SUP_TSMC')) matched.push('SUP_TSMC');
  if ((q.includes('semiconductor') || q.includes('chip') || q.includes('cip')) && !matched.includes('SEC_SEMICONDUCTORS')) {
    matched.push('SEC_SEMICONDUCTORS');
  }
  if ((q.includes('aur') || q.includes('gold')) && !matched.includes('GLD')) matched.push('GLD');
  if (q.includes('nvidia') && !matched.includes('NVDA')) matched.push('NVDA');

  return [...new Set(matched)];
}

async function callLLM({ provider, apiKey, model, systemPrompt, userPrompt }) {
  const cleanProvider = (provider || 'gemini').toLowerCase();

  if (cleanProvider === 'gemini') {
    const chosenModel = model || 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      chosenModel
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: { temperature: 0.25, maxOutputTokens: 900 },
      }),
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 220)}`);
    }
    const data = await res.json();
    const answer = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('\n');
    return { answer: answer || 'No response generated.', modelUsed: chosenModel, providerUsed: 'gemini' };
  }

  if (cleanProvider === 'openai' || cleanProvider === 'openrouter') {
    const isOpenRouter = cleanProvider === 'openrouter';
    const url = isOpenRouter
      ? 'https://openrouter.ai/api/v1/chat/completions'
      : 'https://api.openai.com/v1/chat/completions';
    const chosenModel = model || (isOpenRouter ? 'google/gemini-2.5-flash' : 'gpt-4o-mini');

    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    };
    if (isOpenRouter) {
      headers['HTTP-Referer'] = 'http://localhost:3001';
      headers['X-Title'] = 'InvestFlow Graph Lab';
    }

    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: chosenModel,
        temperature: 0.25,
        max_tokens: 900,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`${cleanProvider} API error (${res.status}): ${errText.slice(0, 220)}`);
    }
    const data = await res.json();
    const answer = data?.choices?.[0]?.message?.content;
    return { answer: answer || 'No response generated.', modelUsed: chosenModel, providerUsed: cleanProvider };
  }

  throw new Error(`Unsupported LLM provider: ${cleanProvider}`);
}

function buildGraphOnlyFallbackAnswer(question, entities, triples, hedges) {
  const lines = [
    `**Graph-Only Structured Analysis** *(No LLM API key configured — add a Gemini, OpenAI, or OpenRouter key in Settings for full natural-language synthesis.)*`,
    '',
    `**Matched Anchor Entities:** ${entities.length > 0 ? entities.map((e) => `\`${e}\``).join(', ') : 'Global portfolio subgraph'}`,
    '',
    `**Key Graph Relationships Retrieved (${triples.length} edges):**`,
  ];

  for (const t of triples.slice(0, 10)) {
    const metric =
      t.pearson !== null && t.pearson !== undefined
        ? ` (Pearson r = ${t.pearson})`
        : t.criticality !== null && t.criticality !== undefined
        ? ` (criticality = ${t.criticality})`
        : t.weight !== null && t.weight !== undefined
        ? ` (weight = ${Math.round(t.weight * 100)}%)`
        : '';
    lines.push(`- **${t.sourceName}** \`-[${t.relType}]->\` **${t.targetName}**${metric}`);
  }

  if (hedges.length > 0) {
    lines.push('', '**Lowest-Correlation Diversification Candidates (from Graph DB):**');
    for (const h of hedges.slice(0, 4)) {
      lines.push(`- **${h.id}** (${h.name}) — avg Pearson correlation: \`${h.avgCorr}\``);
    }
  }

  return lines.join('\n');
}

export async function answerGraphRagQuestion({ question, llmConfig = {} }) {
  if (!question || !question.trim()) {
    throw new Error('Question cannot be empty.');
  }

  // 1. Load node catalog for entity linking
  const catalogRes = await graphClient.run(
    'MATCH (n) RETURN n.id AS id, coalesce(n.name, n.title, n.id) AS name, labels(n)[0] AS type',
    {},
    { label: 'GraphRAG: Entity Linking Catalog', record: false }
  );
  const entities = extractEntities(question, catalogRes.rows);
  const seedIds = entities.length > 0 ? entities : ['PF_1000', 'SUP_TSMC', 'CTRY_TAIWAN'];

  // 2. Multi-hop Cypher Subgraph Retrieval
  const retrievalCypher = `
    MATCH (seed)
    WHERE seed.id IN $seedIds
    MATCH (seed)-[r]-(nbr)
    OPTIONAL MATCH (nbr)-[r2:DEPENDS_ON|IN_SECTOR|LOCATED_IN|IMPACTS]-(hop2)
    WITH collect(DISTINCT {
           sourceId: startNode(r).id,
           sourceName: coalesce(startNode(r).name, startNode(r).id),
           relType: type(r),
           targetId: endNode(r).id,
           targetName: coalesce(endNode(r).name, endNode(r).id),
           pearson: r.pearson,
           criticality: r.criticality,
           weight: r.weight
         }) AS hop1Edges,
         collect(DISTINCT CASE WHEN r2 IS NOT NULL THEN {
           sourceId: startNode(r2).id,
           sourceName: coalesce(startNode(r2).name, startNode(r2).id),
           relType: type(r2),
           targetId: endNode(r2).id,
           targetName: coalesce(endNode(r2).name, endNode(r2).id),
           pearson: r2.pearson,
           criticality: r2.criticality,
           weight: r2.weight
         } END) AS hop2Edges
    RETURN hop1Edges, [x IN hop2Edges WHERE x IS NOT NULL] AS hop2Edges
  `;

  const subRes = await graphClient.run(
    retrievalCypher,
    { seedIds },
    { label: `GraphRAG: Multi-Hop Subgraph Retrieval (${seedIds.join(', ')})` }
  );

  const row = subRes.rows[0] || { hop1Edges: [], hop2Edges: [] };
  const allTriples = [...(row.hop1Edges || []), ...(row.hop2Edges || [])];

  // Deduplicate triples
  const seen = new Set();
  const uniqueTriples = [];
  const highlightNodeIds = new Set(seedIds);
  for (const t of allTriples) {
    if (!t?.sourceId || !t?.targetId) continue;
    const key = `${t.sourceId}-${t.relType}-${t.targetId}`;
    if (!seen.has(key)) {
      seen.add(key);
      uniqueTriples.push(t);
      highlightNodeIds.add(t.sourceId);
      highlightNodeIds.add(t.targetId);
    }
  }

  // Also fetch lowest-correlation hedges for diversification context
  const hedgeRes = await graphClient.run(
    `MATCH (a:Asset)-[c:CORRELATED_WITH]-(b:Asset)
     WHERE a.id IN $nodeIds
     WITH b, avg(c.pearson) AS avgCorr
     RETURN b.id AS id, b.name AS name, round(avgCorr * 1000) / 1000.0 AS avgCorr
     ORDER BY avgCorr ASC
     LIMIT 5`,
    { nodeIds: [...highlightNodeIds] },
    { label: 'GraphRAG: Retrieve Low-Correlation Hedges', record: false }
  );

  // Resolve LLM credentials (request headers take precedence over .env)
  const provider = (llmConfig.provider || process.env.LLM_PROVIDER || 'gemini').toLowerCase();
  const envKeyMap = {
    gemini: process.env.GEMINI_API_KEY,
    openai: process.env.OPENAI_API_KEY,
    openrouter: process.env.OPENROUTER_API_KEY,
  };
  const apiKey = llmConfig.apiKey || envKeyMap[provider] || '';
  const model = llmConfig.model || process.env.LLM_MODEL || '';

  const contextLines = uniqueTriples.slice(0, 45).map((t) => {
    const props = [];
    if (t.pearson != null) props.push(`pearson=${t.pearson}`);
    if (t.criticality != null) props.push(`criticality=${t.criticality}`);
    if (t.weight != null) props.push(`weight=${t.weight}`);
    return `(${t.sourceId}: ${t.sourceName}) -[:${t.relType}${props.length ? ` {${props.join(', ')}}` : ''}]-> (${t.targetId}: ${t.targetName})`;
  });

  const hedgeLines = hedgeRes.rows.map(
    (h) => `${h.id} (${h.name}): avg Pearson correlation = ${h.avgCorr}`
  );

  let answer;
  let mode = 'graph-only-fallback';
  let modelUsed = 'deterministic-graph-synthesis';
  let providerUsed = 'none';
  let llmError = null;

  if (apiKey) {
    const systemPrompt = `You are InvestFlow GraphRAG Analyst, a quantitative financial risk & knowledge-graph specialist.
Answer the user's question strictly grounded in the retrieved Knowledge Graph triples and correlation metrics below.
Explain:
1. Direct and indirect multi-hop exposure paths (e.g., Portfolio -> Asset -> Supplier -> Country).
2. Statistical correlations (Pearson r) and hidden concentration risks.
3. Concrete diversification / rebalancing ideas using low or negatively correlated assets from the graph.
Respond in the same language as the user's question (Romanian or English). Keep it crisp, structured with bullet points, and cite exact node IDs and numbers.`;

    const userPrompt = `User Question: ${question}

Retrieved Knowledge Graph Subgraph (${uniqueTriples.length} relationships):
${contextLines.join('\n')}

Lowest-Correlation Assets in Graph:
${hedgeLines.join('\n') || 'None available'}`;

    try {
      const llmRes = await callLLM({ provider, apiKey, model, systemPrompt, userPrompt });
      answer = llmRes.answer;
      mode = 'llm-grounded';
      modelUsed = llmRes.modelUsed;
      providerUsed = llmRes.providerUsed;
    } catch (err) {
      llmError = err.message;
      answer = buildGraphOnlyFallbackAnswer(question, entities, uniqueTriples, hedgeRes.rows);
    }
  } else {
    answer = buildGraphOnlyFallbackAnswer(question, entities, uniqueTriples, hedgeRes.rows);
  }

  return {
    question,
    mode,
    providerUsed,
    modelUsed,
    llmError,
    matchedEntities: seedIds,
    highlightedNodeIds: [...highlightNodeIds],
    retrievedTriplesCount: uniqueTriples.length,
    cypher: retrievalCypher.trim(),
    durationMs: subRes.durationMs,
    answer,
  };
}
