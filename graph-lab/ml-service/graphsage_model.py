"""
Genuine 2-layer Inductive GraphSAGE (Hamilton et al.) in PyTorch.
Computes financial asset embeddings via Sample & Aggregate (Weighted Mean Aggregator),
predicts systemic contagion risk scores, and supports inductive inference on unseen tickers
without retraining.
"""

from __future__ import annotations

import math
from typing import Dict, List, Tuple

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F


class GraphSAGELayer(nn.Module):
    """Single GraphSAGE Mean-Aggregator layer: h_v' = sigma(W * CONCAT(h_v, MEAN(h_N(v))))."""

    def __init__(self, in_dim: int, out_dim: int, activate: bool = True):
        super().__init__()
        self.linear = nn.Linear(in_dim * 2, out_dim)
        self.activate = activate

    def forward(self, x: torch.Tensor, adj_norm: torch.Tensor) -> torch.Tensor:
        # adj_norm: [N, N] row-normalized weighted adjacency
        neigh_agg = torch.matmul(adj_norm, x)
        combined = torch.cat([x, neigh_agg], dim=-1)
        out = self.linear(combined)
        if self.activate:
            out = F.relu(out)
        return F.normalize(out, p=2, dim=-1)


class FinancialGraphSAGE(nn.Module):
    """2-layer GraphSAGE encoder + Contagion Risk prediction head."""

    def __init__(self, in_dim: int = 6, hidden_dim: int = 24, emb_dim: int = 16):
        super().__init__()
        self.sage1 = GraphSAGELayer(in_dim, hidden_dim, activate=True)
        self.sage2 = GraphSAGELayer(hidden_dim, emb_dim, activate=False)
        self.risk_head = nn.Sequential(
            nn.Linear(emb_dim + in_dim, 16),
            nn.ReLU(),
            nn.Linear(16, 1),
            nn.Sigmoid(),
        )

    def encode(self, x: torch.Tensor, adj_norm: torch.Tensor) -> torch.Tensor:
        h1 = self.sage1(x, adj_norm)
        h2 = self.sage2(h1, adj_norm)
        return h2

    def forward(self, x: torch.Tensor, adj_norm: torch.Tensor) -> Tuple[torch.Tensor, torch.Tensor]:
        emb = self.encode(x, adj_norm)
        risk = self.risk_head(torch.cat([emb, x], dim=-1)).squeeze(-1)
        return emb, risk


def _extract_raw_features(node: dict) -> List[float]:
    beta = float(node.get("beta", 1.0))
    vol = float(node.get("volatility", 0.25))
    rsi = float(node.get("rsi", 50.0)) / 100.0
    ret = float(node.get("annualReturn", 0.10))
    mcap_log = math.log1p(max(0.1, float(node.get("marketCapB", 50.0))))
    deg_log = math.log1p(max(0.0, float(node.get("degree", 1.0))))
    return [beta, vol, rsi, ret, mcap_log, deg_log]


def _pca_2d(embeddings: np.ndarray) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Deterministic 2D PCA via SVD (zero extra dependencies)."""
    mean = embeddings.mean(axis=0, keepdims=True)
    centered = embeddings - mean
    _, _, vt = np.linalg.svd(centered, full_matrices=False)
    basis = vt[:2].T  # [D, 2]
    if basis.shape[1] < 2:
        pad = np.zeros((basis.shape[0], 2 - basis.shape[1]))
        basis = np.hstack([basis, pad])
    coords = centered @ basis
    return coords, mean, basis


class GraphSAGEEngine:
    def __init__(self):
        self.model: FinancialGraphSAGE | None = None
        self.nodes_meta: List[dict] = []
        self.id_to_idx: Dict[str, int] = {}
        self.feat_mean: np.ndarray | None = None
        self.feat_std: np.ndarray | None = None
        self.x_norm_tensor: torch.Tensor | None = None
        self.adj_norm_tensor: torch.Tensor | None = None
        self.h1_cache: torch.Tensor | None = None
        self.embeddings_np: np.ndarray | None = None
        self.pca_mean: np.ndarray | None = None
        self.pca_basis: np.ndarray | None = None
        self.last_response: dict | None = None

    def train(self, nodes: List[dict], edges: List[dict], epochs: int = 120) -> dict:
        if len(nodes) < 2:
            raise ValueError("Need at least 2 asset nodes to train GraphSAGE.")

        torch.manual_seed(42)
        np.random.seed(42)

        self.nodes_meta = nodes
        self.id_to_idx = {n["id"]: i for i, n in enumerate(nodes)}
        n_nodes = len(nodes)

        raw = np.array([_extract_raw_features(n) for n in nodes], dtype=np.float32)
        self.feat_mean = raw.mean(axis=0, keepdims=True)
        self.feat_std = raw.std(axis=0, keepdims=True) + 1e-6
        x_norm = (raw - self.feat_mean) / self.feat_std

        adj = np.zeros((n_nodes, n_nodes), dtype=np.float32)
        for e in edges:
            u = self.id_to_idx.get(e["source"])
            v = self.id_to_idx.get(e["target"])
            if u is not None and v is not None and u != v:
                w = float(e.get("weight", 0.5))
                adj[u, v] = max(adj[u, v], w)
                adj[v, u] = max(adj[v, u], w)

        row_sum = adj.sum(axis=1, keepdims=True)
        # Isolated nodes fall back to self-loop for aggregation stability
        for i in range(n_nodes):
            if row_sum[i, 0] < 1e-6:
                adj[i, i] = 1.0
                row_sum[i, 0] = 1.0
        adj_norm = adj / row_sum

        # Target systemic contagion risk: combines own beta/volatility + neighbor stress
        own_stress = np.clip(
            0.40 * np.clip(raw[:, 0] / 2.2, 0, 1)  # beta
            + 0.45 * np.clip(raw[:, 1] / 0.65, 0, 1)  # volatility
            + 0.15 * np.clip(raw[:, 5] / 3.0, 0, 1),  # degree centrality
            0.05,
            0.98,
        )
        neigh_stress = adj_norm @ own_stress
        target_risk = np.clip(0.58 * own_stress + 0.42 * neigh_stress, 0.05, 0.98).astype(np.float32)

        x_t = torch.tensor(x_norm, dtype=torch.float32)
        adj_t = torch.tensor(adj_norm, dtype=torch.float32)
        pos_mask = torch.tensor((adj > 0).astype(np.float32), dtype=torch.float32)
        risk_t = torch.tensor(target_risk, dtype=torch.float32)

        model = FinancialGraphSAGE(in_dim=raw.shape[1], hidden_dim=24, emb_dim=16)
        optimizer = torch.optim.Adam(model.parameters(), lr=0.02, weight_decay=1e-4)

        final_loss = 0.0
        model.train()
        for _ in range(epochs):
            optimizer.zero_grad()
            emb, pred_risk = model(x_t, adj_t)

            # Unsupervised link-proximity loss (pull connected nodes together, push disconnected apart)
            sim_logits = torch.matmul(emb, emb.T) * 3.0
            eye_mask = 1.0 - torch.eye(n_nodes)
            link_loss = (
                F.binary_cross_entropy_with_logits(sim_logits, pos_mask, reduction="none") * eye_mask
            ).mean()

            risk_loss = F.mse_loss(pred_risk, risk_t)
            loss = link_loss + 2.0 * risk_loss
            loss.backward()
            optimizer.step()
            final_loss = float(loss.item())

        model.eval()
        with torch.no_grad():
            h1 = model.sage1(x_t, adj_t)
            emb, pred_risk = model(x_t, adj_t)

        emb_np = emb.numpy()
        risk_np = pred_risk.numpy()
        coords_2d, pca_mean, pca_basis = _pca_2d(emb_np)

        self.model = model
        self.x_norm_tensor = x_t
        self.adj_norm_tensor = adj_t
        self.h1_cache = h1
        self.embeddings_np = emb_np
        self.pca_mean = pca_mean
        self.pca_basis = pca_basis

        # Compute cosine similarity matrix in embedding space to find best diversification pairs
        sim_mat = emb_np @ emb_np.T
        anti_pairs = []
        for i in range(n_nodes):
            for j in range(i + 1, n_nodes):
                anti_pairs.append(
                    {
                        "source": nodes[i]["id"],
                        "target": nodes[j]["id"],
                        "embeddingSimilarity": round(float(sim_mat[i, j]), 4),
                    }
                )
        anti_pairs.sort(key=lambda item: item["embeddingSimilarity"])

        node_results = []
        for i, n in enumerate(nodes):
            node_results.append(
                {
                    "id": n["id"],
                    "name": n.get("name", n["id"]),
                    "sector": n.get("sector", "Other"),
                    "x": round(float(coords_2d[i, 0]), 4),
                    "y": round(float(coords_2d[i, 1]), 4),
                    "riskScore": round(float(risk_np[i]) * 100.0, 1),
                    "beta": round(float(n.get("beta", 1.0)), 2),
                    "volatility": round(float(n.get("volatility", 0.25)) * 100.0, 1),
                }
            )

        node_results.sort(key=lambda item: item["riskScore"], reverse=True)

        self.last_response = {
            "architecture": "2-Layer Inductive GraphSAGE (PyTorch CPU, Weighted Mean Aggregator)",
            "embeddingDim": 16,
            "epochs": epochs,
            "finalLoss": round(final_loss, 4),
            "nodes": node_results,
            "diversificationPairs": anti_pairs[:10],
        }
        return self.last_response

    def infer_unseen_node(self, node: dict, neighbors: List[dict]) -> dict:
        """
        True Inductive Inference (Hamilton et al.):
        Computes embedding & contagion risk for an unseen ticker using its features
        and aggregated neighbor representations WITHOUT retraining the GNN.
        """
        if self.model is None or self.x_norm_tensor is None or self.h1_cache is None:
            raise ValueError("GraphSAGE model is not trained yet.")

        raw = np.array([_extract_raw_features(node)], dtype=np.float32)
        x_new = (raw - self.feat_mean) / self.feat_std
        x_new_t = torch.tensor(x_new, dtype=torch.float32)  # [1, F]

        # Build normalized neighbor weight vector over existing graph nodes
        n_existing = len(self.nodes_meta)
        weights = np.zeros((1, n_existing), dtype=np.float32)
        valid_neighbors = []
        for nb in neighbors:
            idx = self.id_to_idx.get(nb["id"])
            if idx is not None:
                weights[0, idx] = max(0.05, float(nb.get("weight", 0.5)))
                valid_neighbors.append(nb["id"])

        w_sum = weights.sum()
        if w_sum > 1e-6:
            weights /= w_sum
            w_t = torch.tensor(weights, dtype=torch.float32)
            neigh_h0 = torch.matmul(w_t, self.x_norm_tensor)
            neigh_h1 = torch.matmul(w_t, self.h1_cache)
        else:
            neigh_h0 = x_new_t
            neigh_h1 = None

        self.model.eval()
        with torch.no_grad():
            # Layer 1 inductive forward
            h1_new = F.normalize(
                F.relu(self.model.sage1.linear(torch.cat([x_new_t, neigh_h0], dim=-1))),
                p=2,
                dim=-1,
            )
            # Layer 2 inductive forward
            if neigh_h1 is None:
                neigh_h1 = h1_new
            emb_new = F.normalize(
                self.model.sage2.linear(torch.cat([h1_new, neigh_h1], dim=-1)),
                p=2,
                dim=-1,
            )
            risk_new = self.model.risk_head(torch.cat([emb_new, x_new_t], dim=-1)).item()

        emb_np = emb_new.numpy()  # [1, D]
        coord = ((emb_np - self.pca_mean) @ self.pca_basis)[0]

        sims = (self.embeddings_np @ emb_np.T).squeeze(-1)
        ranked = [
            {
                "id": self.nodes_meta[i]["id"],
                "name": self.nodes_meta[i].get("name", self.nodes_meta[i]["id"]),
                "sector": self.nodes_meta[i].get("sector", "Other"),
                "embeddingSimilarity": round(float(sims[i]), 4),
            }
            for i in range(n_existing)
        ]
        ranked.sort(key=lambda r: r["embeddingSimilarity"], reverse=True)

        return {
            "id": node["id"],
            "name": node.get("name", node["id"]),
            "inductive": True,
            "retrained": False,
            "x": round(float(coord[0]), 4),
            "y": round(float(coord[1]), 4),
            "riskScore": round(float(risk_new) * 100.0, 1),
            "usedNeighbors": valid_neighbors,
            "mostSimilarPeers": ranked[:4],
            "bestDiversificationHedges": list(reversed(ranked[-4:])),
        }


engine = GraphSAGEEngine()
