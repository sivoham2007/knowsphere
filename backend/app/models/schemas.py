from pydantic import BaseModel


class DocumentOut(BaseModel):
    id: int
    filename: str
    file_type: str
    upload_date: str
    processing_status: str


class EntityOut(BaseModel):
    id: int
    entity_name: str
    entity_type: str


class FactOut(BaseModel):
    id: int
    subject: str
    predicate: str
    object: str
    source_document_id: int
    page_number: int
    extraction_method: str


class RuleOut(BaseModel):
    id: int
    rule_name: str
    condition: str
    conclusion: str


class QuestionAskIn(BaseModel):
    question_text: str
    document_id: int
