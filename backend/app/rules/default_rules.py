DEFAULT_IF_THEN_RULES = [
    {
        "rule_name": "Employment Inference",
        "condition": "IF ?X works_at ?Y",
        "conclusion": "THEN ?X employee_of ?Y",
        "antecedent": "works_at",
        "antecedent2": None,
        "consequent": "employee_of",
    },
    {
        "rule_name": "Work Region Transitivity",
        "condition": "IF ?X works_at ?Y AND ?Y located_in ?Z",
        "conclusion": "THEN ?X works_in_region ?Z",
        "antecedent": "works_at",
        "antecedent2": "located_in",
        "consequent": "works_in_region",
    },
    {
        "rule_name": "Headquarters Location",
        "condition": "IF ?X headquartered_in ?Y",
        "conclusion": "THEN ?X located_in ?Y",
        "antecedent": "headquartered_in",
        "antecedent2": None,
        "consequent": "located_in",
    },
    {
        "rule_name": "Organizational Membership",
        "condition": "IF ?X employee_of ?Y",
        "conclusion": "THEN ?X member_of ?Y",
        "antecedent": "employee_of",
        "antecedent2": None,
        "consequent": "member_of",
    },
]
