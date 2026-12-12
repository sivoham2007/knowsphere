from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .database import init_db
from .routes import documents, knowledge_base, questions, reasoning, evaluation

app = FastAPI(
    title="KnowSphere 3D Deterministic QA API",
    description="Deterministic document knowledge extraction and rule-based QA without NLP or RAG.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup_event() -> None:
    init_db()


app.include_router(documents.router, prefix="/api/documents", tags=["Documents"])
app.include_router(knowledge_base.router, prefix="/api/knowledge-base", tags=["Knowledge Base"])
app.include_router(questions.router, prefix="/api/questions", tags=["Questions"])
app.include_router(reasoning.router, prefix="/api/reasoning", tags=["Reasoning"])
app.include_router(evaluation.router, prefix="/api/evaluation", tags=["Evaluation"])
