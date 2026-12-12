from typing import List, Dict, Any, Set, Tuple
from ..rules.default_rules import DEFAULT_IF_THEN_RULES


def forward_chain(facts: List[Dict[str, Any]], rules=DEFAULT_IF_THEN_RULES, max_depth: int = 5) -> Dict[str, Any]:
    known: Set[Tuple[str, str, str]] = {
        (f["subject"].lower(), f["predicate"].lower(), f["object"].lower()) for f in facts
    }
    working = list(facts)
    inferred: List[Dict[str, Any]] = []

    for depth in range(1, max_depth + 1):
        added = False
        snapshot = list(working)
        for rule in rules:
            if not rule["antecedent2"]:
                for f in snapshot:
                    if f["predicate"].lower() == rule["antecedent"].lower():
                        key = (f["subject"].lower(), rule["consequent"].lower(), f["object"].lower())
                        if key not in known:
                            known.add(key)
                            new_fact = {
                                "subject": f["subject"],
                                "predicate": rule["consequent"],
                                "object": f["object"],
                                "rule_name": rule["rule_name"],
                                "depth": depth,
                            }
                            inferred.append(new_fact)
                            working.append(new_fact)
                            added = True
            else:
                for f1 in snapshot:
                    if f1["predicate"].lower() != rule["antecedent"].lower():
                        continue
                    for f2 in snapshot:
                        if f2["predicate"].lower() != rule["antecedent2"].lower():
                            continue
                        if f1["object"].lower() == f2["subject"].lower():
                            key = (f1["subject"].lower(), rule["consequent"].lower(), f2["object"].lower())
                            if key not in known:
                                known.add(key)
                                new_fact = {
                                    "subject": f1["subject"],
                                    "predicate": rule["consequent"],
                                    "object": f2["object"],
                                    "rule_name": rule["rule_name"],
                                    "depth": depth,
                                }
                                inferred.append(new_fact)
                                working.append(new_fact)
                                added = True
        if not added:
            break
    return {"initial_facts": facts, "inferred_facts": inferred, "all_facts": working}
