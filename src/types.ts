export type ModuleId =
  | 'dashboard'
  | 'upload'
  | 'knowledge-base'
  | 'ask'
  | 'reasoning'
  | 'evaluation'
  | 'history'
  | 'settings';

export type AuthViewMode = 'login' | 'register' | 'forgot-password' | 'reset-password' | 'verify-email';

export interface AuthUser {
  id: number;
  full_name: string;
  email: string;
  avatar_url: string | null;
  email_verified: number;
  has_password: boolean;
  google_connected: boolean;
  created_at: string;
}

export interface AuthConfig {
  googleEnabled: boolean;
  googleClientId: string | null;
  smtpConfigured: boolean;
  backendOrigin?: string;
}

export interface DocumentItem {
  id: number;
  filename: string;
  file_type: string;
  file_size: number;
  upload_date: string;
  processing_status: string;
  page_count: number;
  ocr_used: number;
  fact_count?: number;
  entity_count?: number;
  question_count?: number;
  raw_text?: string;
}

export interface FactItem {
  id: number;
  subject: string;
  predicate: string;
  object: string;
  source_document_id: number;
  page_number: number;
  extraction_method: string;
  source_document?: string;
}

export interface EntityItem {
  id: number;
  entity_name: string;
  entity_type: string;
  source_document_id: number;
  source_document?: string;
}

export interface GraphNode {
  id: string;
  label: string;
  entityType: string;
  degree: number;
  documents: string[];
}

export interface GraphEdge {
  id: number;
  source: string;
  target: string;
  predicate: string;
  pageNumber: number;
  sourceDocument: string;
  extractionMethod: string;
}

export interface RuleItem {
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

export interface QuestionHistoryItem {
  id: number;
  question_text: string;
  document_id: number;
  filename: string;
  generated_answer: string;
  search_method: string;
  reasoning_steps: string[];
  supporting_facts: SupportingFactView[];
  confidence: number;
  timestamp: string;
}

export interface ForwardChainResponse {
  initialFacts: FactItem[];
  appliedRules: RuleItem[];
  intermediateSteps: Array<{
    stepNumber: number;
    ruleName: string;
    matchedPremises: string[];
    derivedFact: string;
    depth: number;
  }>;
  inferredFacts: Array<{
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
  }>;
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

export interface EvaluationRunSummary {
  runId: string;
  timestamp: string;
  totalQuestions: number;
  correctAnswers: number;
  incorrectAnswers: number;
  unansweredQuestions: number;
  tp: number;
  fp: number;
  fn: number;
  tn: number;
  accuracy: number;
  precision: number;
  recall: number;
  f1Score: number;
  correctAnswerRate: number;
  unsupportedAnswerRate: number;
  results: Array<{
    questionId: string;
    questionText: string;
    documentName: string;
    expectedAnswer: string;
    actualAnswer: string;
    verdict: 'TP' | 'FP' | 'FN' | 'TN';
    isCorrect: boolean;
    searchMethod: string;
  }>;
}

export interface DashboardStats {
  totals: {
    documents: number;
    facts: number;
    entities: number;
    relationships: number;
    questions: number;
    accuracy: number | null;
  };
  recentDocuments: DocumentItem[];
  recentQuestions: Array<{
    id: number;
    question_text: string;
    generated_answer: string;
    search_method: string;
    confidence: number;
    timestamp: string;
    filename: string;
  }>;
  kbGrowth: Array<{ name: string; facts: number; entities: number; questions: number }>;
  evaluationTrend: Array<{ run: string; accuracy: number; total: number }>;
  predicateBreakdown: Array<{ name: string; count: number }>;
}
