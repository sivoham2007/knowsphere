import re
from typing import List, Dict, Any

PATTERNS = [
    ("regex_employment", re.compile(r"^([A-Z][A-Za-z0-9 .'-]+?)\s+(?:works at|works for|is employed at)\s+([A-Z][A-Za-z0-9 &.'-]+)$"), "works_at"),
    ("regex_location", re.compile(r"^([A-Z][A-Za-z0-9 &.'-]+?)\s+(?:is located in|located in|is headquartered in|headquartered in)\s+([A-Z][A-Za-z0-9 ,.'-]+)$"), "located_in"),
    ("regex_founded", re.compile(r"^([A-Z][A-Za-z0-9 &.'-]+?)\s+(?:was founded in|founded in)\s+([A-Za-z0-9, -]+)$"), "founded_in"),
    ("regex_developed", re.compile(r"^([A-Z][A-Za-z0-9 &.'-]+?)\s+(?:developed|created|built)\s+(.+)$"), "developed"),
    ("regex_definition", re.compile(r"^([A-Z][A-Za-z0-9 &.'-]+?)\s+(?:is|are)\s+(?:a|an|the)?\s*(.+)$"), "is_a"),
]


def extract_facts_from_pages(pages: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    facts: List[Dict[str, Any]] = []
    for page in pages:
        page_num = page["page_number"]
        for line in page["text"].splitlines():
            for sentence in re.split(r"(?<=[.!?])\s+", line.strip()):
                clean = sentence.rstrip(".!?").strip()
                if len(clean) < 6:
                    continue
                for method, regex, predicate in PATTERNS:
                    m = regex.match(clean)
                    if m:
                        facts.append(
                            {
                                "subject": m.group(1).strip(),
                                "predicate": predicate,
                                "object": m.group(2).strip(),
                                "page_number": page_num,
                                "extraction_method": method,
                            }
                        )
                        break
    return facts
