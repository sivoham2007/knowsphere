import re
from datetime import datetime, timezone
from fastapi import APIRouter
from ..database import get_connection
from ..models.schemas import QuestionAskIn
from ..services.inference_engine import forward_chain

router = APIRouter()


@router.post("/ask")
def ask_question(payload: QuestionAskIn):
    q = payload.question_text.lower().strip().rstrip("?.!")
    conn = get_connection()
    facts = [dict(r) for r in conn.execute("SELECT * FROM facts WHERE source_document_id = ?", (payload.document_id,)).fetchall()]
    chained = forward_chain(facts)["all_facts"]

    answer = "I could not find sufficient supporting information in the selected document."
    m_who = re.match(r"^who works at (.+)$", q)
    m_where = re.match(r"^where is (.+)$", q)
    if m_who:
        org = m_who.group(1).strip()
        matches = [f["subject"] for f in chained if f["predicate"] in {"works_at", "employee_of"} and org in f["object"].lower()]
        if matches:
            answer = f"{', '.join(dict.fromkeys(matches))} works at {org}."
    elif m_where:
        target = m_where.group(1).strip()
        matches = [f["object"] for f in chained if f["predicate"] == "located_in" and target in f["subject"].lower()]
        if matches:
            answer = f"{target} is located in {', '.join(dict.fromkeys(matches))}."

    with conn:
        conn.execute(
            "INSERT INTO questions (question_text, document_id, generated_answer, search_method, timestamp) VALUES (?, ?, ?, ?, ?)",
            (payload.question_text, payload.document_id, answer, "Deterministic Regex + Forward Chaining", datetime.now(timezone.utc).isoformat()),
        )
    conn.close()
    return {"answer": answer}
