"""Local React workspace and its server-sent NDJSON turn stream."""

import csv
import json
import logging
import os
import re
from collections import OrderedDict
from concurrent.futures import ThreadPoolExecutor
from contextlib import asynccontextmanager, nullcontext
from dataclasses import dataclass, field
from threading import Condition, Lock
from time import perf_counter
from uuid import UUID

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, StringConstraints
from typing_extensions import Annotated

from . import ROOT
from .db import DEFAULT_DB, Store
from .graph import ESCALATION, TOOL_FOR, Assistant
from .model import CATEGORIES, LocalQwen, Qwen
from .retrieval import LexicalSearch, PolicySearch, read_policy
from .tools import Tools
from .trace import elapsed

LOGGER = logging.getLogger(__name__)
DIST = ROOT / "frontend" / "dist"
MAX_SESSIONS = 128
RETAINED_TURNS = 6
RESULT_FILES = {
    "main": "main_table.csv", "cpu": "cpu_scenarios.csv",
    "training": "training_notebook_e1.csv",
}
FIGURES = {
    "fig1_main.png": "Task success and grounding flags",
    "fig3_data_budget.png": "Training data budget",
    "fig4_router_confusion.png": "Router confusion matrix",
    "fig5_latency.png": "Turn latency",
    "fig1_cpu.png": "Exploratory CPU comparison",
}


class TurnRequest(BaseModel):
    session: UUID
    turn: UUID
    customer: str
    query: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]


@dataclass
class Turn:
    query: str
    created_at: float = field(default_factory=perf_counter)
    events: list = field(default_factory=list)
    changed: Condition = field(default_factory=Condition)
    done: bool = False

    def publish(self, event):
        with self.changed:
            self.events.append(event)
            self.changed.notify_all()

    def finish(self):
        with self.changed:
            self.done = True
            self.changed.notify_all()

    def stream(self):
        offset = 0
        while True:
            with self.changed:
                self.changed.wait_for(lambda: len(self.events) > offset or self.done, timeout=10)
                batch = self.events[offset:]
                done = self.done
            if not batch and not done:
                yield '{"type":"heartbeat"}\n'
            for event in batch:
                yield json.dumps(event, ensure_ascii=False) + "\n"
            offset += len(batch)
            if done:
                return


@dataclass
class Session:
    customer: str
    context: dict = field(default_factory=dict)
    history: list = field(default_factory=list)
    turns: OrderedDict = field(default_factory=OrderedDict)
    active: bool = False


class Workspace:
    def __init__(self):
        self.demo = os.getenv("SAHAYAK_DEMO") == "1"
        self.store = Store(os.getenv("SAHAYAK_DB", str(DEFAULT_DB)))
        self.store.seed()
        self.customers = {row["customer_id"]: row["city"] for row in self.store.customers()}
        self.sessions = OrderedDict()
        self.sessions_lock = Lock()
        self.runtime_lock = Lock()
        self.model_lock = Lock()
        self.assistant = None
        self.workers = ThreadPoolExecutor(max_workers=4, thread_name_prefix="sahayak-turn")
        sections, _ = read_policy()
        self.sections = {section["id"]: section for section in sections}

    def runtime(self):
        with self.runtime_lock:
            if self.assistant is None:
                model = None
                if not self.demo:
                    endpoint = os.getenv("SAHAYAK_LOCAL_SERVER")
                    model = LocalQwen(endpoint) if endpoint else Qwen(nf4=os.getenv("SAHAYAK_NF4") == "1")
                retrieval = LexicalSearch() if self.demo else PolicySearch()
                self.assistant = Assistant(Tools(self.store, retrieval), model=model)
            return self.assistant

    def accept(self, body):
        if body.customer not in self.customers:
            raise HTTPException(404, "Unknown demo account.")
        with self.sessions_lock:
            session = self.sessions.get(body.session)
            if session is None:
                if len(self.sessions) >= MAX_SESSIONS:
                    idle = next((key for key, entry in self.sessions.items() if not entry.active), None)
                    if idle is None:
                        raise HTTPException(503, "All support sessions are busy. Try again shortly.")
                    del self.sessions[idle]
                session = Session(body.customer)
                self.sessions[body.session] = session
            if session.customer != body.customer:
                raise HTTPException(409, "Start a new chat to switch demo accounts.")
            self.sessions.move_to_end(body.session)
            if turn := session.turns.get(body.turn):
                if turn.query != body.query:
                    raise HTTPException(409, "Turn ID is already in use.")
                return turn
            if session.active:
                raise HTTPException(409, "This conversation already has a turn in progress.")
            if len(session.turns) >= RETAINED_TURNS:
                session.turns.popitem(last=False)
            turn = Turn(body.query)
            session.turns[body.turn] = turn
            session.active = True
            turn.publish({"type": "accepted", "turn": str(body.turn)})
            self.workers.submit(self.run, session, turn)
            return turn

    def run(self, session, turn):
        start = turn.created_at
        system_stage = "runtime"
        stage_start = start
        try:
            turn.publish({"type": "stage_started", "stage": "runtime", "key": "runtime"})
            # The in-process inference runtime is shared, so wait before entering the graph.
            with nullcontext() if self.demo else self.model_lock:
                assistant = self.runtime()
                turn.publish({"type": "stage_finished", "stage": "runtime", "key": "runtime", "ms": elapsed(start)})
                system_stage = None
                result = None
                for mode, event in assistant.stream(session.customer, turn.query, session.context, session.history):
                    if mode == "custom":
                        turn.publish(event)
                    else:
                        result = event
            stage_start = perf_counter()
            system_stage = "delivery"
            turn.publish({"type": "stage_started", "stage": "delivery", "key": "delivery"})
            answer = result["answer"]
            citations = []
            for filename, number in dict.fromkeys(re.findall(r"\[([\w-]+\.md) #(\d+)\]", answer)):
                reference = f"{filename} #{number}"
                if section := self.sections.get(reference):
                    citations.append({"id": reference, "title": section["heading"], "text": section["text"]})
            context = result["next_context"]
            with self.sessions_lock:
                session.context = context
                session.history = [*session.history, {"role": "user", "content": turn.query},
                                   {"role": "assistant", "content": answer}][-12:]
            turn.publish({"type": "stage_finished", "stage": "delivery", "key": "delivery", "ms": elapsed(stage_start)})
            system_stage = None
            turn.publish({"type": "reply", "answer": answer, "citations": citations,
                          "confirmation": context.get("kind") == "confirm",
                          "new_address": context.get("arguments", {}).get("new_address") if context.get("kind") == "confirm" else None,
                          "steps": result["steps"], "ms": elapsed(start)})
        except Exception:
            LOGGER.exception("Support turn failed")
            if system_stage:
                turn.publish({"type": "stage_failed", "stage": system_stage, "key": system_stage, "ms": elapsed(stage_start)})
            turn.publish({"type": "error", "message": "The support runtime couldn't finish this turn. Check the API logs and try again."})
        finally:
            with self.sessions_lock:
                session.active = False
                turn.finish()


@asynccontextmanager
async def lifespan(app):
    app.state.workspace = Workspace()
    yield
    app.state.workspace.workers.shutdown()


app = FastAPI(title="Sahayak support workspace", lifespan=lifespan)


@app.get("/api/bootstrap")
def bootstrap(request: Request):
    workspace = request.app.state.workspace
    return {
        "mode": "demo" if workspace.demo else "qwen",
        "customers": [{"id": customer, "city": city} for customer, city in workspace.customers.items()],
        "intents": [{"id": intent, "category": category, "branch": "action" if intent in TOOL_FOR or intent in ESCALATION else "knowledge"}
                    for intent, category in CATEGORIES.items()],
    }


@app.post("/api/chat")
def chat(body: TurnRequest, request: Request):
    turn = request.app.state.workspace.accept(body)
    return StreamingResponse(turn.stream(), media_type="application/x-ndjson",
                             headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"})


@app.get("/api/records/{customer}")
def records(customer: str, request: Request):
    workspace = request.app.state.workspace
    if customer not in workspace.customers:
        raise HTTPException(404, "Unknown demo account.")
    orders, refunds = workspace.store.customer_records(customer)
    return {"orders": orders, "refunds": refunds}


@app.get("/api/experiments")
def experiments():
    results = {}
    for key, name in RESULT_FILES.items():
        path = ROOT / "results" / name
        if path.is_file():
            with path.open(encoding="utf-8", newline="") as handle:
                results[key] = list(csv.DictReader(handle))
    retrieval = ROOT / "results" / "retrieval.json"
    if retrieval.is_file():
        results["retrieval"] = json.loads(retrieval.read_text(encoding="utf-8"))
    results["figures"] = [{"name": name, "caption": caption} for name, caption in FIGURES.items()
                          if (ROOT / "figures" / name).is_file()]
    return results


@app.get("/api/figures/{name}")
def figure(name: str):
    path = ROOT / "figures" / name
    if name not in FIGURES or not path.is_file():
        raise HTTPException(404, "Unknown figure.")
    return FileResponse(path)


@app.get("/", include_in_schema=False)
def index():
    if not (DIST / "index.html").is_file():
        raise HTTPException(503, "Build the React frontend or use the Vite dev server.")
    return FileResponse(DIST / "index.html")


app.mount("/assets", StaticFiles(directory=DIST / "assets", check_dir=False), name="assets")
