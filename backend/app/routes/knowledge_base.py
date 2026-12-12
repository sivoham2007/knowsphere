from fastapi import APIRouter
from ..database import get_connection

router = APIRouter()


@router.get("")
def get_knowledge_base(document_id: int | None = None):
    conn = get_connection()
    if document_id:
        facts = conn.execute("SELECT * FROM facts WHERE source_document_id = ?", (document_id,)).fetchall()
    else:
        facts = conn.execute("SELECT * FROM facts").fetchall()
    conn.close()
    return {"facts": [dict(r) for r in facts]}
