import { db } from '../database.ts';
import { runForwardChaining, runBackwardChaining } from './inferenceEngine.ts';

export interface SupportingFactView {
  id: string;
  subject: string;
  predicate: string;
  object: string;
  pageNumber: number;
  sourceDocument: string;
  isInferred: boolean;
  extractionMethod: string;
}

export interface QuestionAnswerResponse {
  supported: boolean;
  questionType: string;
  matchedPattern: string;
  answer: string;
  supportingFacts: SupportingFactView[];
  sourceDocument: string;
  pageNumbers: number[];
  searchMethod: string;
  reasoningSteps: string[];
  confidence: number;
  confidenceExplanation: string;
}

const INSUFFICIENT_MSG = 'I could not find sufficient supporting information in the selected document.';

// Manual deterministic synonym dictionary (no NLP, no embeddings)
const PREDICATE_SYNONYMS: Record<string, string> = {
  'works at': 'works_at',
  'work at': 'works_at',
  'works for': 'works_at',
  'work for': 'works_at',
  'employed at': 'works_at',
  'employed by': 'works_at',
  'employee of': 'employee_of',
  'member of': 'member_of',
  'headquartered in': 'headquartered_in',
  'headquartered at': 'headquartered_in',
  'based in': 'located_in',
  'located in': 'located_in',
  'located at': 'located_in',
  'situated in': 'located_in',
  'operates in': 'located_in',
  'built': 'developed',
  'created': 'developed',
  'developed': 'developed',
  'authored': 'developed',
  'author of': 'author_of',
  'founded in': 'founded_in',
  'established in': 'founded_in',
  'started in': 'founded_in',
  'launched in': 'founded_in',
  'occurred in': 'founded_in',
  'occurred on': 'founded_in',
  'part of': 'part_of',
  'belongs to': 'part_of',
  'uses': 'uses',
  'utilizes': 'uses',
  'requires': 'requires',
  'indirectly requires': 'indirectly_requires',
  'leads': 'leads',
  'manages': 'manages',
  'collaborates with': 'collaborates_with',
  'partners with': 'collaborates_with',
  'role': 'has_role',
  'has role': 'has_role',
  'is': 'is_a',
};

export const SUPPORTED_PATTERNS_GUIDE = [
  'What is <Entity>?',
  'Who is <Person>?',
  'Where is <Entity>?',
  'When did <Entity> happen?',
  'Who works at <Organization>? / Which person works at <Organization>?',
  'How many <Category/Entity> are present?',
  'List all <Entities/Facts/Predicate>',
  'What is the relationship between <X> and <Y>?',
  'Compare <X> and <Y>',
  'Is <X> related to <Y>?',
  'Is <X> an employee_of <Y>? / Does <X> work at <Y>?',
];

function normalizeQuestion(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[?!.]+$/, '')
    .trim();
}

function normalizeTerm(term: string): string {
  return term.toLowerCase().trim().replace(/^(?:the|a|an)\s+/i, '');
}

function termMatches(candidate: string, query: string): boolean {
  const c = candidate.toLowerCase().trim();
  const q = normalizeTerm(query);
  if (!q) return false;
  if (c === q) return true;
  // Exact token-boundary match (no semantic similarity)
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const boundaryRegex = new RegExp(`(?:^|\\b)${escaped}(?:\\b|$)`, 'i');
  return boundaryRegex.test(c);
}

function mapPhraseToPredicate(phrase: string): string {
  const cleaned = phrase.toLowerCase().trim().replace(/\s+/g, ' ');
  if (PREDICATE_SYNONYMS[cleaned]) return PREDICATE_SYNONYMS[cleaned];
  return cleaned.replace(/\s+/g, '_');
}

export function answerQuestion(
  rawQuestion: string,
  documentId: number,
  persistHistory = true,
  userId?: number | null
): QuestionAnswerResponse {
  const doc = (
    userId
      ? db.prepare('SELECT id, filename FROM documents WHERE id = ? AND user_id = ?').get(documentId, userId)
      : db.prepare('SELECT id, filename FROM documents WHERE id = ?').get(documentId)
  ) as { id: number; filename: string } | undefined;

  if (!doc) {
    return {
      supported: false,
      questionType: 'ERROR',
      matchedPattern: 'None',
      answer: 'Selected document does not exist in your Knowledge Base.',
      supportingFacts: [],
      sourceDocument: 'None',
      pageNumbers: [],
      searchMethod: 'Document Lookup',
      reasoningSteps: ['Document ID lookup failed in SQLite documents table.'],
      confidence: 0,
      confidenceExplanation: '0% (No document selected)',
    };
  }

  const normalized = normalizeQuestion(rawQuestion);
  const steps: string[] = [
    `1. Normalized input: "${normalized}"`,
    `2. Loaded structured facts for document "${doc.filename}" (ID #${doc.id})`,
  ];

  // Run deterministic forward chaining to materialize inferred facts alongside extracted facts
  const chainResult = runForwardChaining(doc.id, 5, userId);
  const allFacts = chainResult.allFactsCombined.map((f) => ({
    ...f,
    sourceDocument: doc.filename,
  }));
  const entities = db
    .prepare('SELECT entity_name, entity_type FROM entities WHERE source_document_id = ?')
    .all(doc.id) as Array<{ entity_name: string; entity_type: string }>;

  steps.push(
    `3. Knowledge Base working memory: ${chainResult.initialFacts.length} direct facts + ${chainResult.inferredFacts.length} inferred facts via ${chainResult.appliedRules.length} active IF-THEN rules.`
  );

  const finalize = (res: QuestionAnswerResponse): QuestionAnswerResponse => {
    if (persistHistory) {
      db.prepare(
        `INSERT INTO questions
         (question_text, document_id, generated_answer, search_method, reasoning_steps, supporting_facts, confidence, timestamp)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        rawQuestion.trim(),
        doc.id,
        res.answer,
        res.searchMethod,
        JSON.stringify(res.reasoningSteps),
        JSON.stringify(res.supportingFacts),
        res.confidence,
        new Date().toISOString()
      );
    }
    return res;
  };

  const toView = (f: (typeof allFacts)[number]): SupportingFactView => ({
    id: f.id,
    subject: f.subject,
    predicate: f.predicate,
    object: f.object,
    pageNumber: f.pageNumber,
    sourceDocument: doc.filename,
    isInferred: f.isInferred,
    extractionMethod: f.extractionMethod,
  });

  // 1. Relationship between X and Y (BFS path traversal)
  const relMatch = normalized.match(/^what is the relationship between (.+?) and (.+)$/);
  const isRelMatch = normalized.match(/^is (.+?) related to (.+)$/);
  if (relMatch || isRelMatch) {
    const x = (relMatch ? relMatch[1] : isRelMatch![1]).trim();
    const y = (relMatch ? relMatch[2] : isRelMatch![2]).trim();
    const patternName = relMatch ? 'RELATIONSHIP_BETWEEN' : 'IS_RELATED';
    steps.push(`4. Matched regex template: ${patternName} (X="${x}", Y="${y}")`);

    // Build undirected adjacency graph over SPO triples
    const startNodes = new Set(
      allFacts
        .flatMap((f) => [f.subject, f.object])
        .filter((n) => termMatches(n, x))
    );
    const targetNodes = new Set(
      allFacts
        .flatMap((f) => [f.subject, f.object])
        .filter((n) => termMatches(n, y))
    );

    if (startNodes.size === 0 || targetNodes.size === 0) {
      steps.push(`5. Entity lookup failed: one or both entities not present in document facts.`);
      return finalize({
        supported: true,
        questionType: patternName,
        matchedPattern: relMatch ? 'What is the relationship between X and Y?' : 'Is X related to Y?',
        answer: INSUFFICIENT_MSG,
        supportingFacts: [],
        sourceDocument: doc.filename,
        pageNumbers: [],
        searchMethod: 'Deterministic Graph BFS Traversal',
        reasoningSteps: steps,
        confidence: 0,
        confidenceExplanation: '0% deterministic evidence coverage (0 of 2 entities matched in graph)',
      });
    }

    // BFS shortest path up to 4 hops (prefer direct facts first so full multi-hop provenance is shown)
    type EdgeStep = { fact: (typeof allFacts)[number]; nextNode: string };
    const findBfsPath = (factsPool: typeof allFacts): EdgeStep[] | null => {
      const queue: Array<{ node: string; path: EdgeStep[] }> = [];
      const visited = new Set<string>();
      for (const s of startNodes) {
        queue.push({ node: s, path: [] });
        visited.add(s.toLowerCase());
      }
      while (queue.length > 0) {
        const curr = queue.shift()!;
        if (targetNodes.has(curr.node) && curr.path.length > 0) {
          return curr.path;
        }
        if (curr.path.length >= 4) continue;
        for (const f of factsPool) {
          if (f.subject.toLowerCase() === curr.node.toLowerCase()) {
            const next = f.object;
            if (!visited.has(next.toLowerCase())) {
              visited.add(next.toLowerCase());
              queue.push({ node: next, path: [...curr.path, { fact: f, nextNode: next }] });
            }
          } else if (f.object.toLowerCase() === curr.node.toLowerCase()) {
            const next = f.subject;
            if (!visited.has(next.toLowerCase())) {
              visited.add(next.toLowerCase());
              queue.push({ node: next, path: [...curr.path, { fact: f, nextNode: next }] });
            }
          }
        }
      }
      return null;
    };

    const foundPath = findBfsPath(allFacts.filter((f) => !f.isInferred)) || findBfsPath(allFacts);

    if (!foundPath) {
      steps.push(`5. BFS graph traversal completed (max depth 4): no connecting path found.`);
      return finalize({
        supported: true,
        questionType: patternName,
        matchedPattern: relMatch ? 'What is the relationship between X and Y?' : 'Is X related to Y?',
        answer: isRelMatch
          ? `No, there is no recorded relationship path between ${x} and ${y} in ${doc.filename}.`
          : INSUFFICIENT_MSG,
        supportingFacts: [],
        sourceDocument: doc.filename,
        pageNumbers: [],
        searchMethod: 'Deterministic Graph BFS Traversal',
        reasoningSteps: steps,
        confidence: isRelMatch ? 0.85 : 0,
        confidenceExplanation: isRelMatch
          ? 'Both entities exist in Knowledge Base; exhaustive depth-4 BFS confirmed zero connecting triples.'
          : '0% path coverage.',
      });
    }

    const usedFacts = foundPath.map((p) => toView(p.fact));
    const chainDesc = foundPath.map((p) => `${p.fact.subject} ${p.fact.predicate} ${p.fact.object}`).join(' -> ');
    steps.push(`5. BFS discovered ${foundPath.length}-hop relationship path: ${chainDesc}`);
    const pages = Array.from(new Set(usedFacts.map((f) => f.pageNumber))).sort((a, b) => a - b);

    return finalize({
      supported: true,
      questionType: patternName,
      matchedPattern: relMatch ? 'What is the relationship between X and Y?' : 'Is X related to Y?',
      answer: isRelMatch
        ? `Yes. ${Array.from(startNodes)[0]} is related to ${Array.from(targetNodes)[0]} through: ${chainDesc}.`
        : `Relationship path (${foundPath.length} step${foundPath.length > 1 ? 's' : ''}): ${chainDesc}.`,
      supportingFacts: usedFacts,
      sourceDocument: doc.filename,
      pageNumbers: pages,
      searchMethod: 'Deterministic Graph BFS + Forward Chaining',
      reasoningSteps: steps,
      confidence: 1.0,
      confidenceExplanation: `100% deterministic path coverage (${foundPath.length}/${foundPath.length} connecting triples verified).`,
    });
  }

  // 2. Compare X and Y
  const compareMatch = normalized.match(/^compare (.+?) (?:and|with|vs) (.+)$/);
  if (compareMatch) {
    const x = compareMatch[1].trim();
    const y = compareMatch[2].trim();
    steps.push(`4. Matched regex template: COMPARE (X="${x}", Y="${y}")`);

    const factsX = allFacts.filter((f) => termMatches(f.subject, x));
    const factsY = allFacts.filter((f) => termMatches(f.subject, y));

    if (factsX.length === 0 && factsY.length === 0) {
      steps.push(`5. Neither "${x}" nor "${y}" has stored subject triples.`);
      return finalize({
        supported: true,
        questionType: 'COMPARE',
        matchedPattern: 'Compare X and Y',
        answer: INSUFFICIENT_MSG,
        supportingFacts: [],
        sourceDocument: doc.filename,
        pageNumbers: [],
        searchMethod: 'Entity Attribute Comparison',
        reasoningSteps: steps,
        confidence: 0,
        confidenceExplanation: '0% coverage (0/2 comparison entities found).',
      });
    }

    const summaryX =
      factsX.length > 0
        ? factsX.map((f) => `${f.predicate.replace(/_/g, ' ')} ${f.object}`).join('; ')
        : 'no recorded attributes';
    const summaryY =
      factsY.length > 0
        ? factsY.map((f) => `${f.predicate.replace(/_/g, ' ')} ${f.object}`).join('; ')
        : 'no recorded attributes';

    const combined = [...factsX, ...factsY].slice(0, 12);
    const pages = Array.from(new Set(combined.map((f) => f.pageNumber))).sort((a, b) => a - b);
    const coverage = ((factsX.length > 0 ? 1 : 0) + (factsY.length > 0 ? 1 : 0)) / 2;
    steps.push(`5. Retrieved ${factsX.length} facts for "${x}" and ${factsY.length} facts for "${y}".`);

    return finalize({
      supported: true,
      questionType: 'COMPARE',
      matchedPattern: 'Compare X and Y',
      answer: `Comparison: ${x} -> ${summaryX}. In contrast, ${y} -> ${summaryY}.`,
      supportingFacts: combined.map(toView),
      sourceDocument: doc.filename,
      pageNumbers: pages,
      searchMethod: 'Deterministic Multi-Entity Fact Alignment',
      reasoningSteps: steps,
      confidence: coverage,
      confidenceExplanation: `${Math.round(coverage * 100)}% deterministic entity coverage (${factsX.length > 0 ? 1 : 0} + ${factsY.length > 0 ? 1 : 0} of 2 entities matched).`,
    });
  }

  // 3. Who works at X? / Which person works at X?
  const worksAtMatch = normalized.match(
    /^(?:which (?:person|people|employees?)|who) (?:works at|work at|works for|work for|is employed at|is an employee of|are employees of|leads|manages) (.+)$/
  );
  if (worksAtMatch) {
    const org = worksAtMatch[1].trim();
    const isEmployeeQuery = normalized.includes('employee');
    const targetPred = normalized.includes('leads')
      ? 'leads'
      : normalized.includes('manages')
        ? 'manages'
        : isEmployeeQuery
          ? 'employee_of'
          : 'works_at';

    steps.push(`4. Matched regex template: WHO_WORKS_AT (Organization="${org}", TargetPredicate="${targetPred}")`);
    const matches = allFacts.filter(
      (f) =>
        (f.predicate === targetPred || f.predicate === 'works_at' || f.predicate === 'employee_of' || f.predicate === 'leads') &&
        termMatches(f.object, org)
    );

    if (matches.length === 0) {
      steps.push(`5. Zero facts matched (*, ${targetPred}, ${org}).`);
      return finalize({
        supported: true,
        questionType: 'WHO_WORKS_AT',
        matchedPattern: 'Who works at X?',
        answer: INSUFFICIENT_MSG,
        supportingFacts: [],
        sourceDocument: doc.filename,
        pageNumbers: [],
        searchMethod: 'Exact Predicate-Object Lookup + Forward Chaining',
        reasoningSteps: steps,
        confidence: 0,
        confidenceExplanation: '0% evidence coverage.',
      });
    }

    const uniquePeople = Array.from(new Set(matches.map((m) => m.subject)));
    const pages = Array.from(new Set(matches.map((m) => m.pageNumber))).sort((a, b) => a - b);
    const hasInferred = matches.some((m) => m.isInferred);
    steps.push(`5. Matched ${matches.length} triple(s); identified subjects: ${uniquePeople.join(', ')}.`);

    return finalize({
      supported: true,
      questionType: 'WHO_WORKS_AT',
      matchedPattern: 'Who works at X?',
      answer: `${uniquePeople.join(', ')} ${uniquePeople.length === 1 ? 'works at' : 'work at'} ${matches[0].object}.`,
      supportingFacts: matches.map(toView),
      sourceDocument: doc.filename,
      pageNumbers: pages,
      searchMethod: hasInferred ? 'Exact Triple Match + Rule-Based Forward Chaining' : 'Exact Triple Match',
      reasoningSteps: steps,
      confidence: 1.0,
      confidenceExplanation: `100% deterministic match (${matches.length} verified supporting triple${matches.length > 1 ? 's' : ''}).`,
    });
  }

  // 4. Boolean verification: "Is X an employee_of Y?" / "Does X work at Y?"
  const boolMatch = normalized.match(/^(?:is|does|did) (.+?) (?:an? )?(employee_of|employee of|member_of|member of|works_at|work at|works at|located_in|located in|author_of|author of|part_of|part of|uses|requires|leads|manages) (.+)$/);
  if (boolMatch) {
    const subj = boolMatch[1].trim();
    const rawPred = boolMatch[2].trim();
    const obj = boolMatch[3].trim();
    const mappedPred = mapPhraseToPredicate(rawPred);
    steps.push(`4. Matched regex template: BOOLEAN_FACT_CHECK (${subj}, ${mappedPred}, ${obj})`);

    // Use backward chaining proof tree!
    const proof = runBackwardChaining(subj, mappedPred, obj, doc.id, 4, userId);
    if (!proof.satisfied) {
      // Also check substring-normalized match against forward-chained working memory
      const fallback = allFacts.find(
        (f) => f.predicate === mappedPred && termMatches(f.subject, subj) && termMatches(f.object, obj)
      );
      if (!fallback) {
        steps.push(`5. Backward chaining proof failed for goal (${subj}, ${mappedPred}, ${obj}).`);
        return finalize({
          supported: true,
          questionType: 'BOOLEAN_FACT_CHECK',
          matchedPattern: 'Is/Does X <predicate> Y?',
          answer: INSUFFICIENT_MSG,
          supportingFacts: [],
          sourceDocument: doc.filename,
          pageNumbers: [],
          searchMethod: 'Backward Chaining Goal Verification',
          reasoningSteps: steps,
          confidence: 0,
          confidenceExplanation: '0% proof satisfaction.',
        });
      }
      steps.push(`5. Verified via normalized forward-chained triple: ${fallback.subject} ${fallback.predicate} ${fallback.object}`);
      return finalize({
        supported: true,
        questionType: 'BOOLEAN_FACT_CHECK',
        matchedPattern: 'Is/Does X <predicate> Y?',
        answer: `Yes, ${fallback.subject} ${fallback.predicate.replace(/_/g, ' ')} ${fallback.object}.`,
        supportingFacts: [toView(fallback)],
        sourceDocument: doc.filename,
        pageNumbers: [fallback.pageNumber],
        searchMethod: 'Forward Chaining + Normalized Verification',
        reasoningSteps: steps,
        confidence: 1.0,
        confidenceExplanation: '100% deterministic verification.',
      });
    }

    // Collect proof chain triples
    const matchedFacts = allFacts.filter(
      (f) =>
        (termMatches(f.subject, subj) || termMatches(f.object, obj)) &&
        (f.predicate === mappedPred || proof.ruleName !== undefined)
    );
    const traceFacts = matchedFacts.filter((f) => termMatches(f.subject, subj)).slice(0, 5);
    const pages = Array.from(new Set(traceFacts.map((f) => f.pageNumber))).sort((a, b) => a - b);

    if (proof.ruleName) {
      steps.push(`5. Backward chaining proved goal using rule "${proof.ruleName}" -> ${proof.children.map((c) => c.goal).join(' & ')}.`);
    } else {
      steps.push(`5. Direct fact satisfied goal: ${proof.goal} (Page ${proof.pageNumber || 1}).`);
    }

    return finalize({
      supported: true,
      questionType: 'BOOLEAN_FACT_CHECK',
      matchedPattern: 'Is/Does X <predicate> Y?',
      answer: `Yes, ${subj} ${mappedPred.replace(/_/g, ' ')} ${obj}${proof.ruleName ? ` (inferred via rule "${proof.ruleName}")` : ''}.`,
      supportingFacts: traceFacts.map(toView),
      sourceDocument: doc.filename,
      pageNumbers: pages,
      searchMethod: proof.ruleName ? 'Backward Chaining Rule Inference' : 'Direct SPO Verification',
      reasoningSteps: steps,
      confidence: 1.0,
      confidenceExplanation: '100% goal proof tree satisfied.',
    });
  }

  // 5. Where is X? / Where does X work?
  const whereMatch = normalized.match(/^where (?:is|are|was|were|does|did) (.+?)(?: located| based| headquartered| situated| work| operate)?$/);
  if (whereMatch) {
    const target = whereMatch[1].trim();
    steps.push(`4. Matched regex template: WHERE_IS (Entity="${target}")`);

    const locFacts = allFacts.filter(
      (f) =>
        termMatches(f.subject, target) &&
        (f.predicate === 'located_in' || f.predicate === 'headquartered_in' || f.predicate === 'works_in_region')
    );

    if (locFacts.length === 0) {
      steps.push(`5. No location or region triples found for "${target}".`);
      return finalize({
        supported: true,
        questionType: 'WHERE_IS',
        matchedPattern: 'Where is X?',
        answer: INSUFFICIENT_MSG,
        supportingFacts: [],
        sourceDocument: doc.filename,
        pageNumbers: [],
        searchMethod: 'Location Predicate Lookup + Transitive Inference',
        reasoningSteps: steps,
        confidence: 0,
        confidenceExplanation: '0% evidence coverage.',
      });
    }

    const pages = Array.from(new Set(locFacts.map((f) => f.pageNumber))).sort((a, b) => a - b);
    const hasInferred = locFacts.some((f) => f.isInferred);
    const locations = Array.from(new Set(locFacts.map((f) => f.object)));
    steps.push(`5. Resolved location triple(s): ${locFacts.map((f) => `${f.subject} ${f.predicate} ${f.object}`).join('; ')}`);

    return finalize({
      supported: true,
      questionType: 'WHERE_IS',
      matchedPattern: 'Where is X?',
      answer: `${locFacts[0].subject} is located in ${locations.join(', ')}.`,
      supportingFacts: locFacts.map(toView),
      sourceDocument: doc.filename,
      pageNumbers: pages,
      searchMethod: hasInferred ? 'Transitive Forward Chaining + Location Lookup' : 'Exact Location Predicate Lookup',
      reasoningSteps: steps,
      confidence: 1.0,
      confidenceExplanation: `100% deterministic location match (${locFacts.length} triple${locFacts.length > 1 ? 's' : ''}).`,
    });
  }

  // 6. When did X happen? / When was X founded?
  const whenMatch = normalized.match(/^when (?:did|was|were) (.+?)(?: happen| occur| founded| established| start| launch| created)?$/);
  if (whenMatch) {
    const target = whenMatch[1].trim();
    steps.push(`4. Matched regex template: WHEN_DID (Entity="${target}")`);

    const dateFacts = allFacts.filter(
      (f) =>
        termMatches(f.subject, target) &&
        (f.predicate === 'founded_in' || f.predicate === 'occurred_on' || f.predicate === 'date' || f.predicate === 'year')
    );

    if (dateFacts.length === 0) {
      steps.push(`5. No temporal/date triples found for "${target}".`);
      return finalize({
        supported: true,
        questionType: 'WHEN_DID',
        matchedPattern: 'When did X happen?',
        answer: INSUFFICIENT_MSG,
        supportingFacts: [],
        sourceDocument: doc.filename,
        pageNumbers: [],
        searchMethod: 'Temporal Predicate Lookup',
        reasoningSteps: steps,
        confidence: 0,
        confidenceExplanation: '0% temporal evidence coverage.',
      });
    }

    const pages = Array.from(new Set(dateFacts.map((f) => f.pageNumber))).sort((a, b) => a - b);
    steps.push(`5. Matched temporal triple: ${dateFacts[0].subject} ${dateFacts[0].predicate} ${dateFacts[0].object}`);

    return finalize({
      supported: true,
      questionType: 'WHEN_DID',
      matchedPattern: 'When did X happen?',
      answer: `${dateFacts[0].subject} (${dateFacts[0].predicate.replace(/_/g, ' ')}): ${dateFacts.map((d) => d.object).join(', ')}.`,
      supportingFacts: dateFacts.map(toView),
      sourceDocument: doc.filename,
      pageNumbers: pages,
      searchMethod: 'Exact Temporal Predicate Lookup',
      reasoningSteps: steps,
      confidence: 1.0,
      confidenceExplanation: `100% deterministic match (${dateFacts.length} temporal triple${dateFacts.length > 1 ? 's' : ''}).`,
    });
  }

  // 7. How many X are present?
  const howManyMatch = normalized.match(/^how many (.+?)(?: are present| are there| exist| are in the document| does .+ have)?$/);
  if (howManyMatch) {
    const category = normalizeTerm(howManyMatch[1]);
    steps.push(`4. Matched regex template: HOW_MANY (Target="${category}")`);

    if (category === 'fact' || category === 'facts' || category === 'triple' || category === 'triples') {
      steps.push(`5. Counted ${chainResult.initialFacts.length} extracted facts (${allFacts.length} including inferred).`);
      return finalize({
        supported: true,
        questionType: 'HOW_MANY',
        matchedPattern: 'How many X are present?',
        answer: `There are ${chainResult.initialFacts.length} directly extracted facts (and ${chainResult.inferredFacts.length} inferred facts, ${allFacts.length} total) in ${doc.filename}.`,
        supportingFacts: allFacts.slice(0, 6).map(toView),
        sourceDocument: doc.filename,
        pageNumbers: Array.from(new Set(allFacts.map((f) => f.pageNumber))).sort((a, b) => a - b),
        searchMethod: 'SQLite Aggregate Count',
        reasoningSteps: steps,
        confidence: 1.0,
        confidenceExplanation: '100% exact count over stored SQLite records.',
      });
    }

    if (category === 'entity' || category === 'entities') {
      steps.push(`5. Counted ${entities.length} distinct entities in SQLite entities table.`);
      return finalize({
        supported: true,
        questionType: 'HOW_MANY',
        matchedPattern: 'How many X are present?',
        answer: `There are ${entities.length} extracted entities in ${doc.filename}.`,
        supportingFacts: allFacts.slice(0, 6).map(toView),
        sourceDocument: doc.filename,
        pageNumbers: Array.from(new Set(allFacts.map((f) => f.pageNumber))).sort((a, b) => a - b),
        searchMethod: 'SQLite Entity Aggregate Count',
        reasoningSteps: steps,
        confidence: 1.0,
        confidenceExplanation: '100% exact count over stored SQLite entity records.',
      });
    }

    // Match entity_type (e.g., "people", "organizations", "locations", "technologies")
    const singularCat = category.replace(/ies$/, 'y').replace(/s$/, '');
    const typeAliases: Record<string, string> = {
      person: 'Person',
      people: 'Person',
      employee: 'Person',
      organization: 'Organization',
      company: 'Organization',
      companies: 'Organization',
      location: 'Location',
      country: 'Location',
      countries: 'Location',
      technology: 'Technology',
      concept: 'Concept',
    };
    const mappedType = typeAliases[category] || typeAliases[singularCat];

    if (mappedType) {
      const matchedEntities = entities.filter((e) => e.entity_type.toLowerCase() === mappedType.toLowerCase());
      const supporting = allFacts.filter((f) =>
        matchedEntities.some((e) => e.entity_name === f.subject || e.entity_name === f.object)
      );
      steps.push(`5. Filtered entities where entity_type = "${mappedType}": found ${matchedEntities.length}.`);
      return finalize({
        supported: true,
        questionType: 'HOW_MANY',
        matchedPattern: 'How many X are present?',
        answer:
          matchedEntities.length > 0
            ? `There are ${matchedEntities.length} ${mappedType.toLowerCase()} entities present: ${matchedEntities.map((e) => e.entity_name).join(', ')}.`
            : INSUFFICIENT_MSG,
        supportingFacts: supporting.slice(0, 8).map(toView),
        sourceDocument: doc.filename,
        pageNumbers: Array.from(new Set(supporting.map((f) => f.pageNumber))).sort((a, b) => a - b),
        searchMethod: 'Deterministic Entity-Type Filter & Count',
        reasoningSteps: steps,
        confidence: matchedEntities.length > 0 ? 1.0 : 0,
        confidenceExplanation:
          matchedEntities.length > 0
            ? `100% deterministic entity-type count (${matchedEntities.length} verified records).`
            : '0% matches.',
      });
    }

    // Match quantitative metric triples or keyword occurrences
    const metricFacts = allFacts.filter(
      (f) => f.predicate === 'has_metric' && (termMatches(f.subject, category) || termMatches(f.object, category))
    );
    if (metricFacts.length > 0) {
      steps.push(`5. Matched quantitative triple: ${metricFacts[0].subject} ${metricFacts[0].predicate} ${metricFacts[0].object}`);
      return finalize({
        supported: true,
        questionType: 'HOW_MANY',
        matchedPattern: 'How many X are present?',
        answer: `${metricFacts[0].subject} has ${metricFacts[0].object}.`,
        supportingFacts: metricFacts.map(toView),
        sourceDocument: doc.filename,
        pageNumbers: Array.from(new Set(metricFacts.map((f) => f.pageNumber))).sort((a, b) => a - b),
        searchMethod: 'Quantitative Metric Triple Lookup',
        reasoningSteps: steps,
        confidence: 1.0,
        confidenceExplanation: '100% exact quantitative triple match.',
      });
    }

    const matchingFacts = allFacts.filter(
      (f) => termMatches(f.subject, singularCat) || termMatches(f.object, singularCat) || termMatches(f.predicate, singularCat)
    );
    if (matchingFacts.length === 0) {
      steps.push(`5. No matching entities or triples for "${category}".`);
      return finalize({
        supported: true,
        questionType: 'HOW_MANY',
        matchedPattern: 'How many X are present?',
        answer: INSUFFICIENT_MSG,
        supportingFacts: [],
        sourceDocument: doc.filename,
        pageNumbers: [],
        searchMethod: 'Keyword Count Search',
        reasoningSteps: steps,
        confidence: 0,
        confidenceExplanation: '0% evidence coverage.',
      });
    }

    return finalize({
      supported: true,
      questionType: 'HOW_MANY',
      matchedPattern: 'How many X are present?',
      answer: `Found ${matchingFacts.length} matching fact record(s) referencing "${category}".`,
      supportingFacts: matchingFacts.slice(0, 8).map(toView),
      sourceDocument: doc.filename,
      pageNumbers: Array.from(new Set(matchingFacts.map((f) => f.pageNumber))).sort((a, b) => a - b),
      searchMethod: 'Deterministic Keyword Count',
      reasoningSteps: steps,
      confidence: 1.0,
      confidenceExplanation: `100% deterministic count (${matchingFacts.length} matching records).`,
    });
  }

  // 8. List all X
  const listMatch = normalized.match(/^(?:list|show|enumerate) (?:all )?(.+)$/);
  if (listMatch) {
    const target = normalizeTerm(listMatch[1]);
    steps.push(`4. Matched regex template: LIST_ALL (Target="${target}")`);

    const singular = target.replace(/ies$/, 'y').replace(/s$/, '');
    const typeAliases: Record<string, string> = {
      person: 'Person',
      people: 'Person',
      organization: 'Organization',
      company: 'Organization',
      companies: 'Organization',
      location: 'Location',
      technology: 'Technology',
      technologies: 'Technology',
      concept: 'Concept',
    };
    const mappedType = typeAliases[target] || typeAliases[singular];

    if (target === 'facts' || target === 'triples') {
      const subset = allFacts.slice(0, 15);
      steps.push(`5. Enumerated ${subset.length} of ${allFacts.length} facts.`);
      return finalize({
        supported: true,
        questionType: 'LIST_ALL',
        matchedPattern: 'List all X',
        answer: subset.map((f) => `${f.subject} ${f.predicate} ${f.object}`).join('; '),
        supportingFacts: subset.map(toView),
        sourceDocument: doc.filename,
        pageNumbers: Array.from(new Set(subset.map((f) => f.pageNumber))).sort((a, b) => a - b),
        searchMethod: 'Full Knowledge Base Enumeration',
        reasoningSteps: steps,
        confidence: 1.0,
        confidenceExplanation: '100% direct enumeration.',
      });
    }

    if (mappedType) {
      const matched = entities.filter((e) => e.entity_type.toLowerCase() === mappedType.toLowerCase());
      if (matched.length === 0) {
        return finalize({
          supported: true,
          questionType: 'LIST_ALL',
          matchedPattern: 'List all X',
          answer: INSUFFICIENT_MSG,
          supportingFacts: [],
          sourceDocument: doc.filename,
          pageNumbers: [],
          searchMethod: 'Entity-Type Enumeration',
          reasoningSteps: [...steps, `5. Zero entities found with type "${mappedType}".`],
          confidence: 0,
          confidenceExplanation: '0% evidence coverage.',
        });
      }
      const supporting = allFacts.filter((f) =>
        matched.some((m) => m.entity_name === f.subject || m.entity_name === f.object)
      );
      steps.push(`5. Enumerated ${matched.length} entities of type "${mappedType}".`);
      return finalize({
        supported: true,
        questionType: 'LIST_ALL',
        matchedPattern: 'List all X',
        answer: `${mappedType} entities (${matched.length}): ${matched.map((m) => m.entity_name).join(', ')}.`,
        supportingFacts: supporting.slice(0, 10).map(toView),
        sourceDocument: doc.filename,
        pageNumbers: Array.from(new Set(supporting.map((f) => f.pageNumber))).sort((a, b) => a - b),
        searchMethod: 'Deterministic Entity-Type Enumeration',
        reasoningSteps: steps,
        confidence: 1.0,
        confidenceExplanation: `100% coverage (${matched.length} matching entities).`,
      });
    }

    // List matching facts for a subject or predicate
    const matchedFacts = allFacts.filter(
      (f) => termMatches(f.subject, target) || termMatches(f.predicate.replace(/_/g, ' '), target) || termMatches(f.object, target)
    );
    if (matchedFacts.length === 0) {
      steps.push(`5. Zero matching facts for "${target}".`);
      return finalize({
        supported: true,
        questionType: 'LIST_ALL',
        matchedPattern: 'List all X',
        answer: INSUFFICIENT_MSG,
        supportingFacts: [],
        sourceDocument: doc.filename,
        pageNumbers: [],
        searchMethod: 'Keyword Enumeration',
        reasoningSteps: steps,
        confidence: 0,
        confidenceExplanation: '0% evidence coverage.',
      });
    }

    steps.push(`5. Enumerated ${matchedFacts.length} matching fact(s) for "${target}".`);
    return finalize({
      supported: true,
      questionType: 'LIST_ALL',
      matchedPattern: 'List all X',
      answer: matchedFacts.map((f) => `${f.subject} ${f.predicate.replace(/_/g, ' ')} ${f.object}`).join('; '),
      supportingFacts: matchedFacts.slice(0, 12).map(toView),
      sourceDocument: doc.filename,
      pageNumbers: Array.from(new Set(matchedFacts.map((f) => f.pageNumber))).sort((a, b) => a - b),
      searchMethod: 'Exact Keyword Enumeration',
      reasoningSteps: steps,
      confidence: 1.0,
      confidenceExplanation: `100% deterministic match (${matchedFacts.length} records).`,
    });
  }

  // 9. What is X? / Who is X?
  const whatWhoMatch = normalized.match(/^(what|who) (?:is|are|was|were) (.+)$/);
  if (whatWhoMatch) {
    const qWord = whatWhoMatch[1];
    const target = whatWhoMatch[2].trim();
    const patternLabel = qWord === 'who' ? 'WHO_IS' : 'WHAT_IS';
    steps.push(`4. Matched regex template: ${patternLabel} (Target="${target}")`);

    const subjectFacts = allFacts.filter((f) => termMatches(f.subject, target));
    const objectFacts = subjectFacts.length === 0 ? allFacts.filter((f) => termMatches(f.object, target)) : [];
    const matched = subjectFacts.length > 0 ? subjectFacts : objectFacts;

    if (matched.length === 0) {
      steps.push(`5. No facts matched subject or object "${target}".`);
      return finalize({
        supported: true,
        questionType: patternLabel,
        matchedPattern: qWord === 'who' ? 'Who is X?' : 'What is X?',
        answer: INSUFFICIENT_MSG,
        supportingFacts: [],
        sourceDocument: doc.filename,
        pageNumbers: [],
        searchMethod: 'Exact Entity-Subject Lookup',
        reasoningSteps: steps,
        confidence: 0,
        confidenceExplanation: '0% evidence coverage.',
      });
    }

    // Prioritize definition (is_a) or role/employment triples first
    const ordered = [...matched].sort((a, b) => {
      const priority = (p: string) => (p === 'is_a' ? 0 : p === 'has_role' ? 1 : p === 'works_at' ? 2 : 3);
      return priority(a.predicate) - priority(b.predicate);
    });

    const clauses = ordered.slice(0, 5).map((f) => `${f.subject} ${f.predicate.replace(/_/g, ' ')} ${f.object}`);
    const hasInferred = ordered.some((f) => f.isInferred);
    const pages = Array.from(new Set(ordered.map((f) => f.pageNumber))).sort((a, b) => a - b);
    steps.push(`5. Matched ${ordered.length} triple(s) for "${target}".`);

    return finalize({
      supported: true,
      questionType: patternLabel,
      matchedPattern: qWord === 'who' ? 'Who is X?' : 'What is X?',
      answer: `${clauses.join('. ')}.`,
      supportingFacts: ordered.slice(0, 8).map(toView),
      sourceDocument: doc.filename,
      pageNumbers: pages,
      searchMethod: hasInferred ? 'Exact Subject Lookup + Forward Chaining' : 'Exact Subject Lookup',
      reasoningSteps: steps,
      confidence: 1.0,
      confidenceExplanation: `100% deterministic entity match (${ordered.length} supporting triple${ordered.length > 1 ? 's' : ''}).`,
    });
  }

  // 10. Generic Subject + Action: "What did X develop?" / "What does X use?"
  const actionMatch = normalized.match(/^(?:what|which) (?:does|did) (.+?) (develop|create|build|use|utilize|require|lead|manage|include|contain)$/);
  if (actionMatch) {
    const subj = actionMatch[1].trim();
    const verb = mapPhraseToPredicate(actionMatch[2].trim());
    const predCandidates = verb === 'develop' ? ['developed', 'author_of'] : verb === 'use' ? ['uses'] : verb === 'require' ? ['requires', 'indirectly_requires'] : [verb, `${verb}s`, `${verb}d`, `${verb}ed`];

    steps.push(`4. Matched regex template: SUBJECT_PREDICATE_QUERY (${subj}, [${predCandidates.join(', ')}])`);
    const matched = allFacts.filter(
      (f) => termMatches(f.subject, subj) && predCandidates.some((p) => f.predicate.toLowerCase().startsWith(p.slice(0, 4)))
    );

    if (matched.length === 0) {
      steps.push(`5. No matching triples for (${subj}, ${verb}, ?).`);
      return finalize({
        supported: true,
        questionType: 'SUBJECT_PREDICATE_QUERY',
        matchedPattern: 'What does/did X <action>?',
        answer: INSUFFICIENT_MSG,
        supportingFacts: [],
        sourceDocument: doc.filename,
        pageNumbers: [],
        searchMethod: 'Subject-Predicate Pattern Lookup',
        reasoningSteps: steps,
        confidence: 0,
        confidenceExplanation: '0% evidence coverage.',
      });
    }

    const pages = Array.from(new Set(matched.map((f) => f.pageNumber))).sort((a, b) => a - b);
    steps.push(`5. Retrieved ${matched.length} triple(s).`);

    return finalize({
      supported: true,
      questionType: 'SUBJECT_PREDICATE_QUERY',
      matchedPattern: 'What does/did X <action>?',
      answer: `${matched.map((f) => `${f.subject} ${f.predicate.replace(/_/g, ' ')} ${f.object}`).join('. ')}.`,
      supportingFacts: matched.map(toView),
      sourceDocument: doc.filename,
      pageNumbers: pages,
      searchMethod: matched.some((m) => m.isInferred) ? 'Predicate Lookup + Forward Chaining' : 'Subject-Predicate Lookup',
      reasoningSteps: steps,
      confidence: 1.0,
      confidenceExplanation: `100% deterministic match (${matched.length} triple${matched.length > 1 ? 's' : ''}).`,
    });
  }

  // Unsupported question syntax: do not claim arbitrary NLP understanding!
  steps.push('4. Input did not match any predefined deterministic regex question template.');
  return finalize({
    supported: false,
    questionType: 'UNSUPPORTED_PATTERN',
    matchedPattern: 'None',
    answer: `Unsupported question structure. KnowSphere 3D uses deterministic template matching without NLP. Please rephrase using one of the supported templates (e.g., "What is X?", "Who works at X?", "Where is X?", "What is the relationship between X and Y?").`,
    supportingFacts: [],
    sourceDocument: doc.filename,
    pageNumbers: [],
    searchMethod: 'Deterministic Template Validator',
    reasoningSteps: steps,
    confidence: 0,
    confidenceExplanation: '0% (No question template matched)',
  });
}
