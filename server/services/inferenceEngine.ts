import { db } from '../database.ts';

export interface FactRecord {
  id: number;
  subject: string;
  predicate: string;
  object: string;
  source_document_id: number;
  page_number: number;
  extraction_method: string;
  filename?: string;
}

export interface RuleRecord {
  id: number;
  rule_name: string;
  condition: string;
  conclusion: string;
  antecedent_predicate: string;
  antecedent2_predicate: string | null;
  join_mode: string;
  consequent_predicate: string;
  enabled: number;
}

export interface InferredFact {
  inferredId: string;
  subject: string;
  predicate: string;
  object: string;
  ruleId: number;
  ruleName: string;
  ruleCondition: string;
  ruleConclusion: string;
  sourceFactRefs: string[];
  stepDepth: number;
}

export interface InferenceStepLog {
  stepNumber: number;
  ruleName: string;
  matchedPremises: string[];
  derivedFact: string;
  depth: number;
}

export interface ForwardChainResult {
  initialFacts: FactRecord[];
  appliedRules: RuleRecord[];
  intermediateSteps: InferenceStepLog[];
  inferredFacts: InferredFact[];
  allFactsCombined: Array<{
    id: string;
    subject: string;
    predicate: string;
    object: string;
    isInferred: boolean;
    sourceDocumentId: number;
    pageNumber: number;
    extractionMethod: string;
    ruleName?: string;
    sourceFactRefs?: string[];
  }>;
}

export interface BackwardProofNode {
  goal: string;
  satisfied: boolean;
  source: 'direct_fact' | 'rule_inference' | 'unproven';
  factId?: number;
  pageNumber?: number;
  ruleName?: string;
  children: BackwardProofNode[];
}

export function loadFacts(documentId?: number | null, userId?: number | null): FactRecord[] {
  if (documentId && userId) {
    return db
      .prepare(
        `SELECT f.*, d.filename
         FROM facts f
         JOIN documents d ON d.id = f.source_document_id
         WHERE f.source_document_id = ? AND d.user_id = ?
         ORDER BY f.id ASC`
      )
      .all(documentId, userId) as unknown as FactRecord[];
  }
  if (documentId) {
    return db
      .prepare(
        `SELECT f.*, d.filename
         FROM facts f
         JOIN documents d ON d.id = f.source_document_id
         WHERE f.source_document_id = ?
         ORDER BY f.id ASC`
      )
      .all(documentId) as unknown as FactRecord[];
  }
  if (userId) {
    return db
      .prepare(
        `SELECT f.*, d.filename
         FROM facts f
         JOIN documents d ON d.id = f.source_document_id
         WHERE d.user_id = ?
         ORDER BY f.id ASC`
      )
      .all(userId) as unknown as FactRecord[];
  }
  return db
    .prepare(
      `SELECT f.*, d.filename
       FROM facts f
       JOIN documents d ON d.id = f.source_document_id
       ORDER BY f.id ASC`
    )
    .all() as unknown as FactRecord[];
}

export function loadEnabledRules(userId?: number | null): RuleRecord[] {
  if (userId) {
    return db
      .prepare('SELECT * FROM rules WHERE enabled = 1 AND user_id = ? ORDER BY id ASC')
      .all(userId) as unknown as RuleRecord[];
  }
  return db
    .prepare('SELECT * FROM rules WHERE enabled = 1 AND user_id IS NULL ORDER BY id ASC')
    .all() as unknown as RuleRecord[];
}

export function runForwardChaining(
  documentId?: number | null,
  maxDepth = 5,
  userId?: number | null
): ForwardChainResult {
  const initialFacts = loadFacts(documentId, userId);
  const rules = loadEnabledRules(userId);

  const knownKeys = new Set<string>();
  const workingSet: Array<{
    refId: string;
    subject: string;
    predicate: string;
    object: string;
    isInferred: boolean;
    sourceDocumentId: number;
    pageNumber: number;
    extractionMethod: string;
    ruleName?: string;
    sourceFactRefs?: string[];
  }> = [];

  for (const f of initialFacts) {
    const key = `${f.subject.toLowerCase()}|${f.predicate.toLowerCase()}|${f.object.toLowerCase()}`;
    if (!knownKeys.has(key)) {
      knownKeys.add(key);
      workingSet.push({
        id: `F-${f.id}`,
        refId: `F-${f.id}`,
        subject: f.subject,
        predicate: f.predicate,
        object: f.object,
        isInferred: false,
        sourceDocumentId: f.source_document_id,
        pageNumber: f.page_number,
        extractionMethod: f.extraction_method,
      } as typeof workingSet[number]);
    }
  }

  const inferredFacts: InferredFact[] = [];
  const intermediateSteps: InferenceStepLog[] = [];
  const appliedRuleIds = new Set<number>();

  let depth = 1;
  while (depth <= maxDepth) {
    let addedInPass = false;
    const snapshot = [...workingSet];

    for (const rule of rules) {
      if (rule.join_mode === 'single' || !rule.antecedent2_predicate) {
        for (const fact of snapshot) {
          if (fact.predicate.toLowerCase() === rule.antecedent_predicate.toLowerCase()) {
            const key = `${fact.subject.toLowerCase()}|${rule.consequent_predicate.toLowerCase()}|${fact.object.toLowerCase()}`;
            if (!knownKeys.has(key)) {
              knownKeys.add(key);
              const inferredId = `INF-${inferredFacts.length + 1}`;
              const inf: InferredFact = {
                inferredId,
                subject: fact.subject,
                predicate: rule.consequent_predicate,
                object: fact.object,
                ruleId: rule.id,
                ruleName: rule.rule_name,
                ruleCondition: rule.condition,
                ruleConclusion: rule.conclusion,
                sourceFactRefs: [fact.refId],
                stepDepth: depth,
              };
              inferredFacts.push(inf);
              appliedRuleIds.add(rule.id);
              intermediateSteps.push({
                stepNumber: intermediateSteps.length + 1,
                ruleName: rule.rule_name,
                matchedPremises: [`[${fact.refId}] ${fact.subject} ${fact.predicate} ${fact.object}`],
                derivedFact: `[${inferredId}] ${inf.subject} ${inf.predicate} ${inf.object}`,
                depth,
              });
              workingSet.push({
                refId: inferredId,
                subject: inf.subject,
                predicate: inf.predicate,
                object: inf.object,
                isInferred: true,
                sourceDocumentId: fact.sourceDocumentId,
                pageNumber: fact.pageNumber,
                extractionMethod: `forward_chain:${rule.rule_name}`,
                ruleName: rule.rule_name,
                sourceFactRefs: [fact.refId],
              });
              addedInPass = true;
            }
          }
        }
      } else if (rule.join_mode === 'chain' && rule.antecedent2_predicate) {
        for (const f1 of snapshot) {
          if (f1.predicate.toLowerCase() !== rule.antecedent_predicate.toLowerCase()) continue;
          for (const f2 of snapshot) {
            if (f2.predicate.toLowerCase() !== rule.antecedent2_predicate.toLowerCase()) continue;
            if (f1.object.toLowerCase() === f2.subject.toLowerCase() && f1.subject.toLowerCase() !== f2.object.toLowerCase()) {
              const key = `${f1.subject.toLowerCase()}|${rule.consequent_predicate.toLowerCase()}|${f2.object.toLowerCase()}`;
              if (!knownKeys.has(key)) {
                knownKeys.add(key);
                const inferredId = `INF-${inferredFacts.length + 1}`;
                const inf: InferredFact = {
                  inferredId,
                  subject: f1.subject,
                  predicate: rule.consequent_predicate,
                  object: f2.object,
                  ruleId: rule.id,
                  ruleName: rule.rule_name,
                  ruleCondition: rule.condition,
                  ruleConclusion: rule.conclusion,
                  sourceFactRefs: [f1.refId, f2.refId],
                  stepDepth: depth,
                };
                inferredFacts.push(inf);
                appliedRuleIds.add(rule.id);
                intermediateSteps.push({
                  stepNumber: intermediateSteps.length + 1,
                  ruleName: rule.rule_name,
                  matchedPremises: [
                    `[${f1.refId}] ${f1.subject} ${f1.predicate} ${f1.object}`,
                    `[${f2.refId}] ${f2.subject} ${f2.predicate} ${f2.object}`,
                  ],
                  derivedFact: `[${inferredId}] ${inf.subject} ${inf.predicate} ${inf.object}`,
                  depth,
                });
                workingSet.push({
                  refId: inferredId,
                  subject: inf.subject,
                  predicate: inf.predicate,
                  object: inf.object,
                  isInferred: true,
                  sourceDocumentId: f1.sourceDocumentId,
                  pageNumber: f1.pageNumber,
                  extractionMethod: `forward_chain:${rule.rule_name}`,
                  ruleName: rule.rule_name,
                  sourceFactRefs: [f1.refId, f2.refId],
                });
                addedInPass = true;
              }
            }
          }
        }
      }
    }

    if (!addedInPass) break;
    depth++;
  }

  return {
    initialFacts,
    appliedRules: rules.filter((r) => appliedRuleIds.has(r.id)),
    intermediateSteps,
    inferredFacts,
    allFactsCombined: workingSet.map((w) => ({
      id: w.refId,
      subject: w.subject,
      predicate: w.predicate,
      object: w.object,
      isInferred: w.isInferred,
      sourceDocumentId: w.sourceDocumentId,
      pageNumber: w.pageNumber,
      extractionMethod: w.extractionMethod,
      ruleName: w.ruleName,
      sourceFactRefs: w.sourceFactRefs,
    })),
  };
}

export function runBackwardChaining(
  goalSubject: string,
  goalPredicate: string,
  goalObject: string,
  documentId?: number | null,
  maxDepth = 4,
  userId?: number | null
): BackwardProofNode {
  const facts = loadFacts(documentId, userId);
  const rules = loadEnabledRules(userId);
  const visited = new Set<string>();

  function prove(subj: string, pred: string, obj: string, depth: number): BackwardProofNode {
    const goalLabel = `${subj || '?X'} ${pred} ${obj || '?Y'}`;
    const visitKey = `${subj.toLowerCase()}|${pred.toLowerCase()}|${obj.toLowerCase()}`;

    // 1. Check direct facts
    const directMatch = facts.find((f) => {
      const sOk = !subj || subj === '?' || f.subject.toLowerCase() === subj.toLowerCase();
      const pOk = f.predicate.toLowerCase() === pred.toLowerCase();
      const oOk = !obj || obj === '?' || f.object.toLowerCase() === obj.toLowerCase();
      return sOk && pOk && oOk;
    });

    if (directMatch) {
      return {
        goal: `${directMatch.subject} ${directMatch.predicate} ${directMatch.object}`,
        satisfied: true,
        source: 'direct_fact',
        factId: directMatch.id,
        pageNumber: directMatch.page_number,
        children: [],
      };
    }

    if (depth >= maxDepth || visited.has(visitKey)) {
      return { goal: goalLabel, satisfied: false, source: 'unproven', children: [] };
    }
    visited.add(visitKey);

    // 2. Match rules whose consequent predicate matches goal predicate
    const candidateRules = rules.filter((r) => r.consequent_predicate.toLowerCase() === pred.toLowerCase());

    for (const rule of candidateRules) {
      if (rule.join_mode === 'single' || !rule.antecedent2_predicate) {
        const subProof = prove(subj, rule.antecedent_predicate, obj, depth + 1);
        if (subProof.satisfied) {
          return {
            goal: goalLabel,
            satisfied: true,
            source: 'rule_inference',
            ruleName: rule.rule_name,
            children: [subProof],
          };
        }
      } else if (rule.join_mode === 'chain' && rule.antecedent2_predicate) {
        // Find candidate bridge ?Y from facts matching antecedent_predicate or antecedent2_predicate
        const bridges = new Set<string>();
        for (const f of facts) {
          if (f.predicate.toLowerCase() === rule.antecedent_predicate.toLowerCase()) {
            if (!subj || subj === '?' || f.subject.toLowerCase() === subj.toLowerCase()) {
              bridges.add(f.object);
            }
          }
          if (f.predicate.toLowerCase() === rule.antecedent2_predicate.toLowerCase()) {
            if (!obj || obj === '?' || f.object.toLowerCase() === obj.toLowerCase()) {
              bridges.add(f.subject);
            }
          }
        }

        for (const bridge of bridges) {
          const left = prove(subj, rule.antecedent_predicate, bridge, depth + 1);
          if (!left.satisfied) continue;
          const right = prove(bridge, rule.antecedent2_predicate, obj, depth + 1);
          if (right.satisfied) {
            return {
              goal: goalLabel,
              satisfied: true,
              source: 'rule_inference',
              ruleName: rule.rule_name,
              children: [left, right],
            };
          }
        }
      }
    }

    return { goal: goalLabel, satisfied: false, source: 'unproven', children: [] };
  }

  return prove(goalSubject.trim(), goalPredicate.trim(), goalObject.trim(), 0);
}
