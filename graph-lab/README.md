# InvestFlow Graph Lab — Financial Correlation & Knowledge Graph Engine

A standalone interactive Graph Database application built for the **InvestFlow** thesis (*Licență*) to demonstrate **how graph databases discover, compute, and explain correlations between financial assets, supply chains, macro shocks, and portfolios**.

- **Web App:** `http://localhost:3001`
- **Memgraph Bolt:** `bolt://localhost:7687`
- **PyTorch GraphSAGE API:** `http://localhost:8001`

---

## Key Capabilities

1. **Dual Graph Database Engine (Memgraph MAGE + Neo4j AuraDB)**
   - Runs **Memgraph MAGE** locally in Docker by default (in-memory Cypher + native C++ PageRank, Louvain community detection, and Betweenness centrality).
   - Switch to **Neo4j AuraDB** (`neo4j+s://...`) at any time via `.env` or the in-app **Settings** modal — with automatic Cypher/analytics compatibility fallback.
2. **Statistical + Structural Correlation Graph**
   - Fetches 1Y daily price history from Yahoo Finance (with deterministic factor-model fallback if offline), computes pairwise **Pearson correlations** (`3M / 6M / 1Y`), and writes weighted `[:CORRELATED_WITH]` edges into the Graph DB.
   - Connects **Portfolios** (`100$`, `500$`, `1000$`, `Global`, `BVB Demo`), **Assets** (US Tech, Semiconductors, Gold, Crypto, BVB `.RO`), **Sectors**, **Suppliers** (`TSMC`, `ASML`, `BNR`), **Countries**, and **MacroEvents**.
   - Interactive Cytoscape.js 2D canvas with `|r|` threshold slider, edge-layer toggles, Louvain community coloring, PageRank node sizing, and 1-click JSON portfolio import.
3. **Domino / Contagion Shock Simulator**
   - Trigger a shock on any node (e.g., *Taiwan Chip Tariffs -25%* or *TSMC -30%*) and trace 1–3 hop contagion paths via Cypher to see quantified portfolio drawdown exposure.
4. **Genuine 2-Layer Inductive PyTorch GraphSAGE (`ml-service/`)**
   - Trains a 2-layer **Sample & Aggregate** GraphSAGE model on live asset features (`beta`, `volatility`, `RSI`, `annualReturn`, `marketCap`, `degree`) and graph adjacency.
   - Visualizes 2D PCA embeddings, predicted systemic contagion risk scores, and embedding-space diversification pairs.
   - **Live Inductive Inference:** Enter any unseen Yahoo Finance ticker (e.g., `MSFT`, `ASML`, `JPM`) and infer its embedding & contagion risk *without retraining*.
5. **Multi-Provider GraphRAG Analyst**
   - Retrieves multi-hop Cypher subgraphs from Memgraph/AuraDB, highlights them live on the canvas, and grounds LLM explanations using **Gemini**, **OpenAI**, or **OpenRouter** (configurable via `.env` or Settings UI, plus a deterministic **Graph-Only Fallback** if no key is provided).
6. **Live Cypher & DB Trace Console**
   - Inspect every Cypher query executed by the backend (with latency in `ms` and active DB provider), or run custom Cypher queries directly.

---

## Quick Start (Docker Desktop)

1. Make sure **Docker Desktop** is running.
2. *(Optional)* Copy `.env.example` to `.env` if you want to preconfigure AuraDB or LLM API keys.
3. Launch all 3 containers:
   ```powershell
   docker compose up -d --build
   ```
4. Open **http://localhost:3001** in your browser.
