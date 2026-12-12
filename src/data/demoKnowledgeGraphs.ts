import { GraphEdge, GraphNode } from '../types';

export type DemoDatasetKey = 'enterprise' | 'architecture';

export interface DemoSampleQuestion {
  id: string;
  question: string;
  matchedPattern: string;
  answer: string;
  confidence: number;
  focusNodeId: string;
  supportingEdgeIds: number[];
  reasoningSteps: string[];
}

export interface DemoGraphDataset {
  key: DemoDatasetKey;
  label: string;
  filename: string;
  tagline: string;
  stats: {
    entities: number;
    facts: number;
    pages: number;
  };
  nodes: GraphNode[];
  edges: GraphEdge[];
  sampleQuestions: DemoSampleQuestion[];
}

export const DEMO_GRAPH_DATASETS: Record<DemoDatasetKey, DemoGraphDataset> = {
  enterprise: {
    key: 'enterprise',
    label: 'Enterprise Knowledge Profile',
    filename: 'Enterprise_Knowledge_Profile.txt',
    tagline: 'Organizational structure, leadership hierarchy, technical dependencies, and research collaborations.',
    stats: {
      entities: 13,
      facts: 15,
      pages: 2,
    },
    nodes: [
      { id: 'Microsoft', label: 'Microsoft', entityType: 'Organization', degree: 8, documents: ['Enterprise_Knowledge_Profile.txt'] },
      { id: 'Graph Indexing Lab', label: 'Graph Indexing Lab', entityType: 'Organization', degree: 4, documents: ['Enterprise_Knowledge_Profile.txt'] },
      { id: 'Elena Vance', label: 'Elena Vance', entityType: 'Person', degree: 3, documents: ['Enterprise_Knowledge_Profile.txt'] },
      { id: 'John Carter', label: 'John Carter', entityType: 'Person', degree: 2, documents: ['Enterprise_Knowledge_Profile.txt'] },
      { id: 'Marcus Lin', label: 'Marcus Lin', entityType: 'Person', degree: 2, documents: ['Enterprise_Knowledge_Profile.txt'] },
      { id: 'Azure Knowledge Systems', label: 'Azure Knowledge Systems', entityType: 'Organization', degree: 2, documents: ['Enterprise_Knowledge_Profile.txt'] },
      { id: 'SQLite Engine', label: 'SQLite Engine', entityType: 'Technology', degree: 2, documents: ['Enterprise_Knowledge_Profile.txt'] },
      { id: 'USA', label: 'USA', entityType: 'Location', degree: 1, documents: ['Enterprise_Knowledge_Profile.txt'] },
      { id: '1975', label: '1975', entityType: 'Date', degree: 1, documents: ['Enterprise_Knowledge_Profile.txt'] },
      { id: 'TypeScript', label: 'TypeScript', entityType: 'Technology', degree: 1, documents: ['Enterprise_Knowledge_Profile.txt'] },
      { id: 'Azure Cloud Platform', label: 'Azure Cloud Platform', entityType: 'Technology', degree: 1, documents: ['Enterprise_Knowledge_Profile.txt'] },
      { id: 'Senior Systems Architect', label: 'Senior Systems Architect', entityType: 'Concept', degree: 1, documents: ['Enterprise_Knowledge_Profile.txt'] },
      { id: 'Canada', label: 'Canada', entityType: 'Location', degree: 1, documents: ['Enterprise_Knowledge_Profile.txt'] },
      { id: 'ACID Transaction Journal', label: 'ACID Transaction Journal', entityType: 'Technology', degree: 1, documents: ['Enterprise_Knowledge_Profile.txt'] },
      { id: '221000 employees', label: '221000 employees', entityType: 'Metric', degree: 1, documents: ['Enterprise_Knowledge_Profile.txt'] },
    ],
    edges: [
      { id: 101, source: 'Microsoft', target: 'USA', predicate: 'headquartered_in', pageNumber: 1, sourceDocument: 'Enterprise_Knowledge_Profile.txt', extractionMethod: 'regex_headquarters_pattern' },
      { id: 102, source: 'Microsoft', target: '1975', predicate: 'founded_in', pageNumber: 1, sourceDocument: 'Enterprise_Knowledge_Profile.txt', extractionMethod: 'regex_temporal_pattern' },
      { id: 103, source: 'Microsoft', target: 'TypeScript', predicate: 'developed', pageNumber: 1, sourceDocument: 'Enterprise_Knowledge_Profile.txt', extractionMethod: 'regex_creation_pattern' },
      { id: 104, source: 'Microsoft', target: 'Azure Cloud Platform', predicate: 'developed', pageNumber: 1, sourceDocument: 'Enterprise_Knowledge_Profile.txt', extractionMethod: 'regex_creation_pattern' },
      { id: 105, source: 'John Carter', target: 'Microsoft', predicate: 'works_at', pageNumber: 1, sourceDocument: 'Enterprise_Knowledge_Profile.txt', extractionMethod: 'regex_employment_pattern' },
      { id: 106, source: 'John Carter', target: 'Senior Systems Architect', predicate: 'has_role', pageNumber: 1, sourceDocument: 'Enterprise_Knowledge_Profile.txt', extractionMethod: 'regex_role_at_org' },
      { id: 107, source: 'Elena Vance', target: 'Microsoft', predicate: 'works_at', pageNumber: 1, sourceDocument: 'Enterprise_Knowledge_Profile.txt', extractionMethod: 'regex_employment_pattern' },
      { id: 108, source: 'Elena Vance', target: 'Azure Knowledge Systems', predicate: 'leads', pageNumber: 1, sourceDocument: 'Enterprise_Knowledge_Profile.txt', extractionMethod: 'regex_leadership_pattern' },
      { id: 109, source: 'Azure Knowledge Systems', target: 'Microsoft', predicate: 'part_of', pageNumber: 1, sourceDocument: 'Enterprise_Knowledge_Profile.txt', extractionMethod: 'regex_part_of_pattern' },
      { id: 110, source: 'Marcus Lin', target: 'Graph Indexing Lab', predicate: 'leads', pageNumber: 2, sourceDocument: 'Enterprise_Knowledge_Profile.txt', extractionMethod: 'regex_leadership_pattern' },
      { id: 111, source: 'Graph Indexing Lab', target: 'Microsoft', predicate: 'collaborates_with', pageNumber: 2, sourceDocument: 'Enterprise_Knowledge_Profile.txt', extractionMethod: 'regex_collaboration_pattern' },
      { id: 112, source: 'Graph Indexing Lab', target: 'Canada', predicate: 'located_in', pageNumber: 2, sourceDocument: 'Enterprise_Knowledge_Profile.txt', extractionMethod: 'regex_location_pattern' },
      { id: 113, source: 'Graph Indexing Lab', target: 'SQLite Engine', predicate: 'uses', pageNumber: 2, sourceDocument: 'Enterprise_Knowledge_Profile.txt', extractionMethod: 'regex_dependency_pattern' },
      { id: 114, source: 'SQLite Engine', target: 'ACID Transaction Journal', predicate: 'requires', pageNumber: 2, sourceDocument: 'Enterprise_Knowledge_Profile.txt', extractionMethod: 'regex_requires_pattern' },
      { id: 115, source: 'Microsoft', target: '221000 employees', predicate: 'has_metric', pageNumber: 2, sourceDocument: 'Enterprise_Knowledge_Profile.txt', extractionMethod: 'regex_quantitative_pattern' },
    ],
    sampleQuestions: [
      {
        id: 'ent-q1',
        question: 'Where is Microsoft headquartered and when was it founded?',
        matchedPattern: 'headquartered_in + founded_in lookup',
        answer: 'Microsoft is headquartered in USA and was founded in 1975.',
        confidence: 98,
        focusNodeId: 'Microsoft',
        supportingEdgeIds: [101, 102],
        reasoningSteps: [
          'Matched subject entity "Microsoft" via deterministic template.',
          'Retrieved direct triple (Microsoft, headquartered_in, USA) [Page 1].',
          'Retrieved direct triple (Microsoft, founded_in, 1975) [Page 1].',
        ],
      },
      {
        id: 'ent-q2',
        question: 'Which organization does Elena Vance lead and how does it connect to Microsoft?',
        matchedPattern: 'leads + part_of chain traversal',
        answer: 'Elena Vance leads Azure Knowledge Systems, which is part of Microsoft.',
        confidence: 96,
        focusNodeId: 'Elena Vance',
        supportingEdgeIds: [108, 109],
        reasoningSteps: [
          'Matched (Elena Vance, leads, Azure Knowledge Systems) [Page 1].',
          'Joined relational link (Azure Knowledge Systems, part_of, Microsoft) [Page 1].',
          'Horn-clause rule derives affiliation with Microsoft.',
        ],
      },
      {
        id: 'ent-q3',
        question: 'What engine does Graph Indexing Lab use and what does it require?',
        matchedPattern: 'uses + requires transitive dependency',
        answer: 'Graph Indexing Lab uses SQLite Engine, which requires ACID Transaction Journal.',
        confidence: 95,
        focusNodeId: 'Graph Indexing Lab',
        supportingEdgeIds: [113, 114],
        reasoningSteps: [
          'Resolved (Graph Indexing Lab, uses, SQLite Engine) [Page 2].',
          'Expanded dependency (SQLite Engine, requires, ACID Transaction Journal) [Page 2].',
          'Returned verified two-hop dependency path.',
        ],
      },
    ],
  },
  architecture: {
    key: 'architecture',
    label: 'KnowSphere Technical Architecture',
    filename: 'KnowSphere_Technical_Architecture.txt',
    tagline: 'Deterministic extraction modules, rule parser templates, relational storage, and Horn-clause inference chains.',
    stats: {
      entities: 14,
      facts: 14,
      pages: 2,
    },
    nodes: [
      { id: 'KnowSphere 3D', label: 'KnowSphere 3D', entityType: 'Concept', degree: 8, documents: ['KnowSphere_Technical_Architecture.txt'] },
      { id: 'KnowSphere Labs', label: 'KnowSphere Labs', entityType: 'Organization', degree: 4, documents: ['KnowSphere_Technical_Architecture.txt'] },
      { id: 'Forward Chaining Engine', label: 'Forward Chaining Engine', entityType: 'Concept', degree: 2, documents: ['KnowSphere_Technical_Architecture.txt'] },
      { id: 'SQLite Consortium', label: 'SQLite Consortium', entityType: 'Organization', degree: 2, documents: ['KnowSphere_Technical_Architecture.txt'] },
      { id: 'Dr. Priya Nair', label: 'Dr. Priya Nair', entityType: 'Person', degree: 2, documents: ['KnowSphere_Technical_Architecture.txt'] },
      { id: 'Germany', label: 'Germany', entityType: 'Location', degree: 1, documents: ['KnowSphere_Technical_Architecture.txt'] },
      { id: '2024', label: '2024', entityType: 'Date', degree: 1, documents: ['KnowSphere_Technical_Architecture.txt'] },
      { id: 'Principal Architect', label: 'Principal Architect', entityType: 'Concept', degree: 1, documents: ['KnowSphere_Technical_Architecture.txt'] },
      { id: 'USA', label: 'USA', entityType: 'Location', degree: 1, documents: ['KnowSphere_Technical_Architecture.txt'] },
      { id: 'Backward Chaining Engine', label: 'Backward Chaining Engine', entityType: 'Concept', degree: 1, documents: ['KnowSphere_Technical_Architecture.txt'] },
      { id: 'Horn Clause Rules', label: 'Horn Clause Rules', entityType: 'Technology', degree: 1, documents: ['KnowSphere_Technical_Architecture.txt'] },
      { id: 'Rule Parser', label: 'Rule Parser', entityType: 'Concept', degree: 1, documents: ['KnowSphere_Technical_Architecture.txt'] },
      { id: 'Regular Expression Templates', label: 'Regular Expression Templates', entityType: 'Technology', degree: 1, documents: ['KnowSphere_Technical_Architecture.txt'] },
      { id: '8 core modules', label: '8 core modules', entityType: 'Metric', degree: 1, documents: ['KnowSphere_Technical_Architecture.txt'] },
    ],
    edges: [
      { id: 201, source: 'KnowSphere Labs', target: 'KnowSphere 3D', predicate: 'developed', pageNumber: 1, sourceDocument: 'KnowSphere_Technical_Architecture.txt', extractionMethod: 'regex_creation_pattern' },
      { id: 202, source: 'KnowSphere Labs', target: 'Germany', predicate: 'located_in', pageNumber: 1, sourceDocument: 'KnowSphere_Technical_Architecture.txt', extractionMethod: 'regex_location_pattern' },
      { id: 203, source: 'KnowSphere Labs', target: '2024', predicate: 'founded_in', pageNumber: 1, sourceDocument: 'KnowSphere_Technical_Architecture.txt', extractionMethod: 'regex_temporal_pattern' },
      { id: 204, source: 'Dr. Priya Nair', target: 'KnowSphere Labs', predicate: 'works_at', pageNumber: 1, sourceDocument: 'KnowSphere_Technical_Architecture.txt', extractionMethod: 'regex_role_at_org' },
      { id: 205, source: 'Dr. Priya Nair', target: 'Principal Architect', predicate: 'has_role', pageNumber: 1, sourceDocument: 'KnowSphere_Technical_Architecture.txt', extractionMethod: 'regex_role_at_org' },
      { id: 206, source: 'KnowSphere 3D', target: 'SQLite Consortium', predicate: 'uses', pageNumber: 1, sourceDocument: 'KnowSphere_Technical_Architecture.txt', extractionMethod: 'regex_dependency_pattern' },
      { id: 207, source: 'SQLite Consortium', target: 'USA', predicate: 'located_in', pageNumber: 1, sourceDocument: 'KnowSphere_Technical_Architecture.txt', extractionMethod: 'regex_location_pattern' },
      { id: 208, source: 'Forward Chaining Engine', target: 'KnowSphere 3D', predicate: 'part_of', pageNumber: 2, sourceDocument: 'KnowSphere_Technical_Architecture.txt', extractionMethod: 'regex_part_of_pattern' },
      { id: 209, source: 'Backward Chaining Engine', target: 'KnowSphere 3D', predicate: 'part_of', pageNumber: 2, sourceDocument: 'KnowSphere_Technical_Architecture.txt', extractionMethod: 'regex_part_of_pattern' },
      { id: 210, source: 'Forward Chaining Engine', target: 'Horn Clause Rules', predicate: 'requires', pageNumber: 2, sourceDocument: 'KnowSphere_Technical_Architecture.txt', extractionMethod: 'regex_requires_pattern' },
      { id: 211, source: 'Rule Parser', target: 'Regular Expression Templates', predicate: 'uses', pageNumber: 2, sourceDocument: 'KnowSphere_Technical_Architecture.txt', extractionMethod: 'regex_dependency_pattern' },
      { id: 212, source: 'KnowSphere 3D', target: '8 core modules', predicate: 'has_metric', pageNumber: 2, sourceDocument: 'KnowSphere_Technical_Architecture.txt', extractionMethod: 'regex_quantitative_pattern' },
    ],
    sampleQuestions: [
      {
        id: 'arch-q1',
        question: 'Who developed KnowSphere 3D and where are they located?',
        matchedPattern: 'developed + located_in join query',
        answer: 'KnowSphere Labs developed KnowSphere 3D and is located in Germany.',
        confidence: 98,
        focusNodeId: 'KnowSphere Labs',
        supportingEdgeIds: [201, 202],
        reasoningSteps: [
          'Located triple (KnowSphere Labs, developed, KnowSphere 3D) [Page 1].',
          'Joined subject fact (KnowSphere Labs, located_in, Germany) [Page 1].',
          'Verified answer from 2 explicit extracted triples.',
        ],
      },
      {
        id: 'arch-q2',
        question: 'What does the Forward Chaining Engine require to derive new facts?',
        matchedPattern: 'part_of + requires reasoning lookup',
        answer: 'Forward Chaining Engine is part of KnowSphere 3D and requires Horn Clause Rules.',
        confidence: 97,
        focusNodeId: 'Forward Chaining Engine',
        supportingEdgeIds: [208, 210],
        reasoningSteps: [
          'Matched (Forward Chaining Engine, part_of, KnowSphere 3D) [Page 2].',
          'Matched (Forward Chaining Engine, requires, Horn Clause Rules) [Page 2].',
          'Synthesized deterministic proof with Page 2 provenance.',
        ],
      },
      {
        id: 'arch-q3',
        question: 'What role does Dr. Priya Nair serve in at KnowSphere Labs?',
        matchedPattern: 'role_at_org dual-triple match',
        answer: 'Dr. Priya Nair has role Principal Architect and works at KnowSphere Labs.',
        confidence: 99,
        focusNodeId: 'Dr. Priya Nair',
        supportingEdgeIds: [204, 205],
        reasoningSteps: [
          'Matched regex_role_at_org extraction output on Page 1.',
          'Verified (Dr. Priya Nair, has_role, Principal Architect) [Page 1].',
          'Verified (Dr. Priya Nair, works_at, KnowSphere Labs) [Page 1].',
        ],
      },
    ],
  },
};
