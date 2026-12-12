from datetime import datetime, timezone
from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from ..database import get_connection
from ..services.document_extractor import validate_file, extract_pages
from ..services.fact_extractor import extract_facts_from_pages

router = APIRouter()


@router.get("")
def list_documents():
    conn = get_connection()
    rows = conn.execute("SELECT * FROM documents ORDER BY id DESC").fetchall()
    conn.close()
    return {"documents": [dict(r) for r in rows]}


@router.post("/upload")
async def upload_document(file: UploadFile = File(...), enable_ocr: bool = Form(False)):
    content = await file.read()
    try:
        validate_file(file.filename or "upload.txt", len(content))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    pages = extract_pages(content, file.filename or "upload.txt", enable_ocr=enable_ocr)
    facts = extract_facts_from_pages(pages)
    conn = get_connection()
    with conn:
        cur = conn.execute(
            "INSERT INTO documents (filename, file_type, upload_date, processing_status) VALUES (?, ?, ?, ?)",
            (file.filename, (file.filename or "").split(".")[-1].upper(), datetime.now(timezone.utc).isoformat(), "completed"),
        )
        doc_id = cur.lastrowid
        for f in facts:
            conn.execute(
                "INSERT INTO facts (subject, predicate, object, source_document_id, page_number, extraction_method) VALUES (?, ?, ?, ?, ?, ?)",
                (f["subject"], f["predicate"], f["object"], doc_id, f["page_number"], f["extraction_method"]),
            )
    conn.close()
    return {"document_id": doc_id, "fact_count": len(facts)}
