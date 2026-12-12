from fastapi import APIRouter
from ..database import get_connection
from ..rules.default_rules import DEFAULT_IF_THEN_RULES
from ..services.inference_engine import forward_chain

router = APIRouter()


@router.post("/forward-chain")
def run_forward_chaining(document_id: int | None = None):
    conn = get_connection()
    if document_id:
        facts = [dict(r) for r in conn.execute("SELECT * FROM facts WHERE source_document_id = ?", (document_id,)).fetchall()]
    else:
        facts = [dict(r) for r in conn.execute("SELECT * FROM facts").fetchall()]
    conn.close()
    return forward_chain(facts, DEFAULT_IF_THEN_RULES)
