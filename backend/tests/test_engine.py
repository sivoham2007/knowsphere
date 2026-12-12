from app.services.fact_extractor import extract_facts_from_pages
from app.services.inference_engine import forward_chain


def test_deterministic_extraction_and_inference():
    pages = [{"page_number": 1, "text": "John works at Microsoft.\nMicrosoft is located in USA."}]
    facts = extract_facts_from_pages(pages)
    assert len(facts) == 2
    result = forward_chain(facts)
    inferred_preds = {(f["subject"], f["predicate"], f["object"]) for f in result["inferred_facts"]}
    assert ("John", "employee_of", "Microsoft") in inferred_preds
    assert ("John", "works_in_region", "USA") in inferred_preds
