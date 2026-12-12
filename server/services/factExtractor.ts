import type { ExtractedPage } from './documentExtractor.ts';

export interface ExtractedTriple {
  subject: string;
  predicate: string;
  object: string;
  pageNumber: number;
  extractionMethod: string;
}

export interface ExtractedEntity {
  entityName: string;
  entityType: string;
}

export interface KnowledgeExtractionOutput {
  triples: ExtractedTriple[];
  entities: ExtractedEntity[];
}

const ORG_HINTS = new Set([
  'microsoft',
  'google',
  'openai',
  'anthropic',
  'ibm',
  'oracle',
  'amazon',
  'apple',
  'meta',
  'nvidia',
  'knowsphere',
  'stanford',
  'mit',
  'harvard',
  'oxford',
  'cern',
]);

const ORG_SUFFIX_REGEX = /\b(Inc|Corp|Corporation|Ltd|LLC|Institute|University|Consortium|Labs|Systems|Technologies|Foundation|Group|Company|Department|Center)\b/i;

const LOCATION_HINTS = new Set([
  'usa',
  'united states',
  'uk',
  'united kingdom',
  'germany',
  'france',
  'india',
  'japan',
  'canada',
  'australia',
  'singapore',
  'switzerland',
  'seattle',
  'redmond',
  'london',
  'berlin',
  'tokyo',
  'new york',
  'san francisco',
  'boston',
  'california',
  'europe',
  'asia',
]);

const PERSON_PREFIX_REGEX = /^(?:Dr\.|Mr\.|Ms\.|Mrs\.|Prof\.)\s+/;

function cleanTerm(raw: string): string {
  return raw
    .replace(/^["'`(\[]+|["'`)\].:,;!?]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizePredicate(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function isValidEntityTerm(term: string): boolean {
  if (!term || term.length < 2 || term.length > 90) return false;
  const lower = term.toLowerCase();
  const stopWords = new Set(['it', 'this', 'that', 'they', 'he', 'she', 'we', 'you', 'there', 'here', 'which', 'who', 'what']);
  if (stopWords.has(lower)) return false;
  return /[a-zA-Z0-9]/.test(term);
}

interface PatternRule {
  name: string;
  regex: RegExp;
  extract: (m: RegExpMatchArray) => Array<{ subject: string; predicate: string; object: string }>;
}

const DETERMINISTIC_PATTERNS: PatternRule[] = [
  {
    name: 'regex_role_at_org',
    regex: /^([A-Z][A-Za-z0-9 .'-]{1,50}?)\s+(?:serves as|acts as|works as|is the|is a)\s+([A-Za-z][A-Za-z0-9 -]{2,45}?)\s+(?:at|of|for)\s+([A-Z][A-Za-z0-9 &.'-]{1,55})$/,
    extract: (m) => [
      { subject: cleanTerm(m[1]), predicate: 'has_role', object: cleanTerm(m[2]) },
      { subject: cleanTerm(m[1]), predicate: 'works_at', object: cleanTerm(m[3]) },
    ],
  },
  {
    name: 'regex_employment_pattern',
    regex: /^([A-Z][A-Za-z0-9 .'-]{1,50}?)\s+(?:works at|works for|is employed at|is employed by|joined)\s+([A-Z][A-Za-z0-9 &.'-]{1,60})$/,
    extract: (m) => [{ subject: cleanTerm(m[1]), predicate: 'works_at', object: cleanTerm(m[2]) }],
  },
  {
    name: 'regex_leadership_pattern',
    regex: /^([A-Z][A-Za-z0-9 .'-]{1,50}?)\s+(?:leads|manages|directs|heads)\s+([A-Z][A-Za-z0-9 &.'-]{1,60})$/,
    extract: (m) => [{ subject: cleanTerm(m[1]), predicate: 'leads', object: cleanTerm(m[2]) }],
  },
  {
    name: 'regex_headquarters_pattern',
    regex: /^([A-Z][A-Za-z0-9 &.'-]{1,55}?)\s+(?:is headquartered in|headquartered in|has headquarters in)\s+([A-Z][A-Za-z0-9 ,.'-]{1,55})$/,
    extract: (m) => [{ subject: cleanTerm(m[1]), predicate: 'headquartered_in', object: cleanTerm(m[2]) }],
  },
  {
    name: 'regex_location_pattern',
    regex: /^([A-Z][A-Za-z0-9 &.'-]{1,55}?)\s+(?:is located in|located in|is based in|based in|operates in|is situated in)\s+([A-Z][A-Za-z0-9 ,.'-]{1,55})$/,
    extract: (m) => [{ subject: cleanTerm(m[1]), predicate: 'located_in', object: cleanTerm(m[2]) }],
  },
  {
    name: 'regex_temporal_pattern',
    regex: /^([A-Z][A-Za-z0-9 &.'-]{1,55}?)\s+(?:was founded in|founded in|was established in|established in|started in|launched in|occurred on|occurred in|happened in)\s+([A-Za-z0-9, -]{2,40})$/,
    extract: (m) => [{ subject: cleanTerm(m[1]), predicate: 'founded_in', object: cleanTerm(m[2]) }],
  },
  {
    name: 'regex_creation_pattern',
    regex: /^([A-Z][A-Za-z0-9 &.'-]{1,55}?)\s+(?:developed|created|built|designed|authored|invented|released|produces)\s+(?:the\s+)?([A-Za-z0-9 &.'+/-]{2,70})$/,
    extract: (m) => [{ subject: cleanTerm(m[1]), predicate: 'developed', object: cleanTerm(m[2]) }],
  },
  {
    name: 'regex_part_of_pattern',
    regex: /^([A-Z][A-Za-z0-9 &.'-]{1,55}?)\s+(?:is part of|belongs to|reports to|is a division of|is a module of)\s+(?:the\s+)?([A-Z][A-Za-z0-9 &.'-]{1,60})$/,
    extract: (m) => [{ subject: cleanTerm(m[1]), predicate: 'part_of', object: cleanTerm(m[2]) }],
  },
  {
    name: 'regex_dependency_pattern',
    regex: /^([A-Z][A-Za-z0-9 &.'-]{1,55}?)\s+(?:uses|utilizes|relies on|depends on)\s+(?:the\s+)?([A-Za-z0-9 &.'+/-]{2,70})$/,
    extract: (m) => [{ subject: cleanTerm(m[1]), predicate: 'uses', object: cleanTerm(m[2]) }],
  },
  {
    name: 'regex_requires_pattern',
    regex: /^([A-Z][A-Za-z0-9 &.'-]{1,55}?)\s+(?:requires|needs|mandates)\s+(?:the\s+)?([A-Za-z0-9 &.'+/-]{2,70})$/,
    extract: (m) => [{ subject: cleanTerm(m[1]), predicate: 'requires', object: cleanTerm(m[2]) }],
  },
  {
    name: 'regex_collaboration_pattern',
    regex: /^([A-Z][A-Za-z0-9 &.'-]{1,55}?)\s+(?:collaborates with|partners with|works with)\s+([A-Z][A-Za-z0-9 &.'-]{1,60})$/,
    extract: (m) => [{ subject: cleanTerm(m[1]), predicate: 'collaborates_with', object: cleanTerm(m[2]) }],
  },
  {
    name: 'regex_quantitative_pattern',
    regex: /^([A-Z][A-Za-z0-9 &.'-]{1,55}?)\s+(?:has|contains|includes|employs|supports)\s+(\d[\d,.]*(?:\s+[A-Za-z0-9%-]+){0,5})$/,
    extract: (m) => [{ subject: cleanTerm(m[1]), predicate: 'has_metric', object: cleanTerm(m[2]) }],
  },
  {
    name: 'regex_definition_pattern',
    regex: /^([A-Z][A-Za-z0-9 &.'-]{1,55}?)\s+(?:is|are|was|were)\s+(?:a|an|the)?\s*([A-Za-z0-9 ,&.'+/-]{3,80})$/,
    extract: (m) => [{ subject: cleanTerm(m[1]), predicate: 'is_a', object: cleanTerm(m[2]) }],
  },
];

function inferEntityType(name: string, roleHint: 'subject' | 'object', predicate: string): string {
  const lower = name.toLowerCase();
  if (PERSON_PREFIX_REGEX.test(name)) return 'Person';
  if (predicate === 'works_at' || predicate === 'leads' || predicate === 'manages' || predicate === 'has_role') {
    if (roleHint === 'subject') return 'Person';
    if (roleHint === 'object' && predicate !== 'has_role') return 'Organization';
  }
  if (predicate === 'located_in' || predicate === 'headquartered_in') {
    if (roleHint === 'object') return 'Location';
  }
  if (predicate === 'founded_in' && roleHint === 'object') {
    return 'Date';
  }
  if (/^\d{4}$/.test(name) || /^(?:January|February|March|April|May|June|July|August|September|October|November|December)\b/i.test(name)) {
    return 'Date';
  }
  if (LOCATION_HINTS.has(lower)) return 'Location';
  if (ORG_HINTS.has(lower) || ORG_SUFFIX_REGEX.test(name)) return 'Organization';
  if (/^\d[\d,.]*(\s|$)/.test(name)) return 'Metric';
  if (predicate === 'uses' || predicate === 'requires' || predicate === 'developed') {
    if (roleHint === 'object') return 'Technology';
  }
  if (/^[A-Z][a-z]+\s+[A-Z][a-z]+$/.test(name) && !ORG_SUFFIX_REGEX.test(name)) {
    return 'Person';
  }
  return 'Concept';
}

export function extractKnowledgeFromPages(pages: ExtractedPage[], fallbackDocTitle: string): KnowledgeExtractionOutput {
  const triples: ExtractedTriple[] = [];
  const tripleKeys = new Set<string>();
  const entityMap = new Map<string, string>();

  const addTriple = (t: ExtractedTriple) => {
    if (!isValidEntityTerm(t.subject) || !isValidEntityTerm(t.object) || !t.predicate) return;
    if (t.subject.toLowerCase() === t.object.toLowerCase()) return;
    const key = `${t.subject.toLowerCase()}|${t.predicate.toLowerCase()}|${t.object.toLowerCase()}|${t.pageNumber}`;
    if (tripleKeys.has(key)) return;
    tripleKeys.add(key);
    triples.push(t);

    const subjType = inferEntityType(t.subject, 'subject', t.predicate);
    const objType = inferEntityType(t.object, 'object', t.predicate);
    if (!entityMap.has(t.subject) || entityMap.get(t.subject) === 'Concept') {
      entityMap.set(t.subject, subjType);
    }
    if (!entityMap.has(t.object) || entityMap.get(t.object) === 'Concept') {
      entityMap.set(t.object, objType);
    }
  };

  let activeSectionSubject = cleanTerm(fallbackDocTitle.replace(/\.[a-z0-9]+$/i, '')) || 'Document';

  for (const page of pages) {
    const lines = page.text.split(/\n+/);
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;

      // Heading tracking for contextual key-value lines
      if (/^(?:#{1,3}\s+|[A-Z][A-Za-z0-9 &/-]{2,45}$)/.test(line) && !line.endsWith('.') && !line.includes(':')) {
        activeSectionSubject = cleanTerm(line.replace(/^#{1,3}\s+/, ''));
        continue;
      }

      // Key-Value deterministic line rule: "Key: Value"
      const kvMatch = line.match(/^([A-Za-z][A-Za-z0-9 _-]{1,35}):\s+(.{2,120})$/);
      if (kvMatch) {
        const pred = normalizePredicate(kvMatch[1]);
        const val = cleanTerm(kvMatch[2]);
        if (pred && isValidEntityTerm(val)) {
          addTriple({
            subject: activeSectionSubject,
            predicate: pred,
            object: val,
            pageNumber: page.pageNumber,
            extractionMethod: 'key_value_rule',
          });
        }
        continue;
      }

      // Sentence splitting via punctuation boundary regex (preserving Dr./Mr./Ms./Prof. titles)
      const protectedLine = line.replace(/\b(Dr|Mr|Ms|Mrs|Prof|St|Inc|Ltd|Corp)\./g, '$1__DOT__');
      const sentences = protectedLine
        .split(/(?<=[.!?])\s+/)
        .map((s) => s.replace(/__DOT__/g, '.').replace(/[.!?]+$/, '').trim());
      for (const sentence of sentences) {
        if (sentence.length < 6) continue;

        let matched = false;
        for (const rule of DETERMINISTIC_PATTERNS) {
          const m = sentence.match(rule.regex);
          if (m) {
            const extracted = rule.extract(m);
            for (const item of extracted) {
              addTriple({
                subject: item.subject,
                predicate: item.predicate,
                object: item.object,
                pageNumber: page.pageNumber,
                extractionMethod: rule.name,
              });
            }
            matched = true;
            break;
          }
        }

        // Comma-separated list rule: "X contains A, B, and C" or "X includes A, B, C"
        if (!matched) {
          const listMatch = sentence.match(/^([A-Z][A-Za-z0-9 &.'-]{1,50}?)\s+(?:contains|includes|consists of|supports)\s+(.+)$/);
          if (listMatch) {
            const subj = cleanTerm(listMatch[1]);
            const rawItems = listMatch[2].split(/,\s*(?:and\s+)?|\s+and\s+/i);
            for (const item of rawItems) {
              const obj = cleanTerm(item);
              if (isValidEntityTerm(obj)) {
                addTriple({
                  subject: subj,
                  predicate: 'includes',
                  object: obj,
                  pageNumber: page.pageNumber,
                  extractionMethod: 'list_enumeration_rule',
                });
              }
            }
          }
        }
      }
    }
  }

  const entities: ExtractedEntity[] = Array.from(entityMap.entries()).map(([entityName, entityType]) => ({
    entityName,
    entityType,
  }));

  return { triples, entities };
}
