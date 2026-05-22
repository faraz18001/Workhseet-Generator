"""
api/main.py — FastAPI backend for the Cambridge Past-Paper Worksheet Generator.

Endpoints mirror the existing demo_runner.py pipeline but expose the
inverted index operations as RESTful JSON API calls consumed by the
React frontend.
"""

import os
import json
import time
import random
import sys
from pathlib import Path
from contextlib import asynccontextmanager
from typing import Any, Dict, List, Optional
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

# Add project root to sys.path so we can import existing modules
PROJECT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PROJECT_ROOT))

from config import (
    A_LEVEL_SUBJECTS,
    INDEX_PATH,
    KEYWORD_MAP_PATH,
    O_LEVEL_SUBJECTS,
    OUTPUT_DIR,
    SUBJECTS,
)
from inverted_index import InvertedIndex
from build_index import build_master_index
from worksheet_generator import generate_worksheet


# ── Lifespan — load or build the index once on startup ─────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.index = _load_or_build_index()
    app.state.keyword_map = _load_keyword_map()
    yield


def _load_or_build_index() -> InvertedIndex:
    index = InvertedIndex(keyword_map_path=str(KEYWORD_MAP_PATH))
    index_path = str(INDEX_PATH)
    if os.path.exists(index_path):
        index.load(index_path)
        s = index.stats()
        print(f"  index loaded: {s['n_keys']} keys, {s['n_questions']} questions")
        return index
    print("  no cached index found — building from PDFs...")
    index = build_master_index("data/papers/qp", str(KEYWORD_MAP_PATH))
    return index


def _load_keyword_map() -> Dict[str, Any]:
    if KEYWORD_MAP_PATH and os.path.isfile(str(KEYWORD_MAP_PATH)):
        with open(str(KEYWORD_MAP_PATH), "r", encoding="utf-8") as f:
            return json.load(f)
    return {}


# ── FastAPI app ──────────────────────────────────────────────────

app = FastAPI(
    title="Worksheet Generator API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Pydantic models ──────────────────────────────────────────────

class SearchRequest(BaseModel):
    subject: str
    topics: List[str]
    paper_types: List[str]
    year_from: int
    year_to: int


class GenerateRequest(BaseModel):
    question_ids: List[str]
    title: str = "Worksheet"


# ── Helper ────────────────────────────────────────────────────────

def _resolve_paper_variants(
    index: InvertedIndex,
    subject: str,
    tier: str,
    paper_style: str,
) -> List[str]:
    available = index.list_paper_types(subject)
    if not available:
        return []
    if tier == "AS":
        tier_filtered = [p for p in available if p[-1] in {"1", "2", "3"}]
    elif tier == "A2":
        tier_filtered = [p for p in available if p[-1] in {"4", "5"}]
    else:
        tier_filtered = available
    if paper_style == "MCQ":
        return [p for p in tier_filtered if p.startswith("p1")]
    elif paper_style == "Theory":
        return [p for p in tier_filtered if p.startswith("p2") or p.startswith("p4")]
    return tier_filtered


# ── Endpoints ─────────────────────────────────────────────────────

@app.get("/api/subjects")
def list_subjects(level: Optional[str] = Query(None, description="O-Level or A-Level")):
    index: InvertedIndex = app.state.index
    available = index.list_subjects()
    target_set = None
    if level == "A-Level":
        target_set = A_LEVEL_SUBJECTS
    elif level == "O-Level":
        target_set = O_LEVEL_SUBJECTS
    if target_set:
        available = [s for s in available if s in target_set]
    result = []
    for code in available:
        result.append({
            "code": code,
            "name": SUBJECTS.get(code, code),
            "level": "A-Level" if code in A_LEVEL_SUBJECTS else "O-Level",
        })
    return {"subjects": result}


@app.get("/api/subjects/{code}/topics")
def list_topics(
    code: str,
    tier: str = Query("ALL", description="AS, A2, or ALL"),
):
    index: InvertedIndex = app.state.index
    kw = app.state.keyword_map
    all_indexed_topics = set(index.list_topics(code))
    subj_map = kw.get(code, {})
    if "ALL" in subj_map or tier == "ALL":
        allowed = set()
        for tier_key, topic_dict in subj_map.items():
            allowed.update(topic_dict.keys())
        topics = sorted(all_indexed_topics & allowed) if allowed else sorted(all_indexed_topics)
    else:
        tier_topics = set(subj_map.get(tier, {}).keys())
        topics = sorted(all_indexed_topics & tier_topics)
        if not topics:
            topics = sorted(all_indexed_topics)
    return {"topics": topics}


@app.get("/api/subjects/{code}/papers")
def list_papers(
    code: str,
    tier: str = Query("ALL"),
    style: str = Query("Theory"),
):
    index: InvertedIndex = app.state.index
    variants = _resolve_paper_variants(index, code, tier, style)
    return {"papers": variants}


@app.get("/api/subjects/{code}/years")
def list_years(code: str):
    index: InvertedIndex = app.state.index
    years = index.list_years(code)
    return {"years": years}


@app.post("/api/search")
def search(req: SearchRequest):
    index: InvertedIndex = app.state.index
    keys = index.keys_for(req.subject, req.topics, req.paper_types)
    candidate_ids = index.union(keys)
    candidates = index.fetch_documents(candidate_ids, req.year_from, req.year_to)
    # Copy records to prevent mutating the in-memory master question store
    safe_candidates = []
    for c in candidates:
        c_copy = c.copy()
        c_copy.pop("pdf", None)
        safe_candidates.append(c_copy)
    return {"questions": safe_candidates, "count": len(safe_candidates)}


@app.post("/api/generate")
def generate(req: GenerateRequest):
    index: InvertedIndex = app.state.index
    selected = index.fetch_documents(req.question_ids)
    if not selected:
        raise HTTPException(status_code=400, detail="No questions found for the given IDs")
    total_marks = sum(q.get("marks", 0) for q in selected)
    safe_title = req.title.replace(" ", "_").replace("/", "_")
    filename = f"{safe_title}_{total_marks}marks.pdf"
    output_path = os.path.join(str(OUTPUT_DIR), filename)
    os.makedirs(str(OUTPUT_DIR), exist_ok=True)
    generate_worksheet(selected, output_path, req.title)
    return {"filename": filename, "path": output_path, "marks": total_marks}


@app.get("/api/download/{filename:path}")
def download(filename: str):
    filepath = os.path.join(str(OUTPUT_DIR), filename)
    if not os.path.exists(filepath):
        raise HTTPException(status_code=404, detail="File not found")
    # Serve with 'inline' disposition so it displays inside the iframe instead of downloading
    headers = {"Content-Disposition": f"inline; filename=\"{filename}\""}
    return FileResponse(filepath, media_type="application/pdf", headers=headers)


@app.get("/api/stats")
def stats():
    index: InvertedIndex = app.state.index
    return index.stats()


# ── Serve built frontend (production) ──────────────────────────

FRONTEND_DIST = PROJECT_ROOT / "frontend" / "dist"

if FRONTEND_DIST.exists():
    app.mount("/assets", StaticFiles(directory=str(FRONTEND_DIST / "assets")), name="assets")

    @app.get("/{full_path:path}")
    async def serve_frontend(full_path: str):
        file_path = FRONTEND_DIST / full_path
        if file_path.exists() and file_path.is_file():
            return FileResponse(str(file_path))
        index_path = FRONTEND_DIST / "index.html"
        if index_path.exists():
            return HTMLResponse(index_path.read_text())
        return HTMLResponse("<h1>Frontend not built</h1>")
