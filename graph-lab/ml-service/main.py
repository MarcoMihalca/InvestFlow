from typing import List, Optional
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

from graphsage_model import engine

app = FastAPI(title="InvestFlow PyTorch GraphSAGE Service", version="1.0.0")


class AssetNode(BaseModel):
    id: str
    name: Optional[str] = None
    sector: Optional[str] = "Other"
    beta: float = 1.0
    volatility: float = 0.25
    rsi: float = 50.0
    annualReturn: float = 0.10
    marketCapB: float = 50.0
    degree: float = 1.0


class EdgeItem(BaseModel):
    source: str
    target: str
    weight: float = 0.5


class TrainPayload(BaseModel):
    nodes: List[AssetNode]
    edges: List[EdgeItem]
    epochs: int = 120


class NeighborItem(BaseModel):
    id: str
    weight: float = 0.5


class InferPayload(BaseModel):
    node: AssetNode
    neighbors: List[NeighborItem] = []


@app.get("/health")
def health():
    return {"status": "ok", "trained": engine.last_response is not None}


@app.post("/train")
def train(payload: TrainPayload):
    try:
        return engine.train(
            nodes=[n.model_dump() for n in payload.nodes],
            edges=[e.model_dump() for e in payload.edges],
            epochs=payload.epochs,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/embeddings")
def embeddings():
    if engine.last_response is None:
        raise HTTPException(status_code=404, detail="Model not trained yet")
    return engine.last_response


@app.post("/infer-node")
def infer_node(payload: InferPayload):
    try:
        return engine.infer_unseen_node(
            node=payload.node.model_dump(),
            neighbors=[nb.model_dump() for nb in payload.neighbors],
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
