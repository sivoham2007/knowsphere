import { db } from '../database.ts';
import { answerQuestion } from './questionEngine.ts';

export interface BenchmarkTestCase {
  questionId: string;
  questionText: string;
  expectedAnswer: string;
  expectedAnswerable: boolean;
  requiredTokens: string[];
  targetFilename: string;
}

export const BENCHMARK_TEST_DATASET: BenchmarkTestCase[] = [
  {
    questionId: 'TQ-01',
    questionText: 'Who works at Microsoft?',
    expectedAnswer: 'John Carter and Elena Vance work at Microsoft.',
    expectedAnswerable: true,
    requiredTokens: ['john carter', 'microsoft'],
    targetFilename: 'Enterprise_Knowledge_Profile.txt',
  },
  {
    questionId: 'TQ-02',
    questionText: 'Where is Microsoft?',
    expectedAnswer: 'Microsoft is located in USA.',
    expectedAnswerable: true,
    requiredTokens: ['microsoft', 'usa'],
    targetFilename: 'Enterprise_Knowledge_Profile.txt',
  },
  {
    questionId: 'TQ-03',
    questionText: 'Is John Carter an employee_of Microsoft?',
    expectedAnswer: 'Yes, John Carter employee of Microsoft.',
    expectedAnswerable: true,
    requiredTokens: ['yes', 'john carter', 'employee'],
    targetFilename: 'Enterprise_Knowledge_Profile.txt',
  },
  {
    questionId: 'TQ-04',
    questionText: 'Where does John Carter work?',
    expectedAnswer: 'John Carter is located in USA.',
    expectedAnswerable: true,
    requiredTokens: ['john carter', 'usa'],
    targetFilename: 'Enterprise_Knowledge_Profile.txt',
  },
  {
    questionId: 'TQ-05',
    questionText: 'When did Microsoft happen?',
    expectedAnswer: 'Microsoft founded in 1975.',
    expectedAnswerable: true,
    requiredTokens: ['1975'],
    targetFilename: 'Enterprise_Knowledge_Profile.txt',
  },
  {
    questionId: 'TQ-06',
    questionText: 'What is the relationship between John Carter and USA?',
    expectedAnswer: 'John Carter works_at Microsoft -> Microsoft located_in USA.',
    expectedAnswerable: true,
    requiredTokens: ['john carter', 'microsoft', 'usa'],
    targetFilename: 'Enterprise_Knowledge_Profile.txt',
  },
  {
    questionId: 'TQ-07',
    questionText: 'Is Marcus Lin related to Microsoft?',
    expectedAnswer: 'Yes, Marcus Lin is related to Microsoft.',
    expectedAnswerable: true,
    requiredTokens: ['yes', 'marcus lin', 'microsoft'],
    targetFilename: 'Enterprise_Knowledge_Profile.txt',
  },
  {
    questionId: 'TQ-08',
    questionText: 'What is KnowSphere 3D?',
    expectedAnswer: 'KnowSphere 3D is a deterministic knowledge base platform.',
    expectedAnswerable: true,
    requiredTokens: ['knowsphere 3d', 'deterministic'],
    targetFilename: 'KnowSphere_Technical_Architecture.txt',
  },
  {
    questionId: 'TQ-09',
    questionText: 'Who is Dr. Priya Nair?',
    expectedAnswer: 'Dr. Priya Nair is Principal Architect at KnowSphere Labs.',
    expectedAnswerable: true,
    requiredTokens: ['priya nair', 'knowsphere labs'],
    targetFilename: 'KnowSphere_Technical_Architecture.txt',
  },
  {
    questionId: 'TQ-10',
    questionText: 'List all organizations',
    expectedAnswer: 'KnowSphere Labs, SQLite Consortium, W3C.',
    expectedAnswerable: true,
    requiredTokens: ['knowsphere labs'],
    targetFilename: 'KnowSphere_Technical_Architecture.txt',
  },
  {
    questionId: 'TQ-11',
    questionText: 'Who works at Quantum Robotics Corp?',
    expectedAnswer: 'I could not find sufficient supporting information in the selected document.',
    expectedAnswerable: false,
    requiredTokens: ['could not find sufficient supporting information'],
    targetFilename: 'Enterprise_Knowledge_Profile.txt',
  },
  {
    questionId: 'TQ-12',
    questionText: 'Where is Mars Colony Alpha?',
    expectedAnswer: 'I could not find sufficient supporting information in the selected document.',
    expectedAnswerable: false,
    requiredTokens: ['could not find sufficient supporting information'],
    targetFilename: 'KnowSphere_Technical_Architecture.txt',
  },
];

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

export function runSystemEvaluation(userId: number): EvaluationRunSummary {
  const runId = `EVAL-${Date.now()}`;
  const timestamp = new Date().toISOString();

  const docs = db
    .prepare('SELECT id, filename FROM documents WHERE user_id = ?')
    .all(userId) as Array<{ id: number; filename: string }>;

  let tp = 0;
  let fp = 0;
  let fn = 0;
  let tn = 0;
  let unansweredQuestions = 0;

  const results: EvaluationRunSummary['results'] = [];

  const insertEvalStmt = db.prepare(`
    INSERT INTO evaluation
    (user_id, run_id, question_id, question_text, document_id, expected_answer, actual_answer, verdict, search_method, timestamp)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const tc of BENCHMARK_TEST_DATASET) {
    const matchedDoc = docs.find((d) => d.filename === tc.targetFilename) || docs[0];
    if (!matchedDoc) {
      fn++;
      unansweredQuestions++;
      results.push({
        questionId: tc.questionId,
        questionText: tc.questionText,
        documentName: 'Missing Document',
        expectedAnswer: tc.expectedAnswer,
        actualAnswer: 'No documents available in Knowledge Base.',
        verdict: 'FN',
        isCorrect: false,
        searchMethod: 'None',
      });
      continue;
    }

    // Execute real deterministic QA pipeline without polluting user question history
    const qaRes = answerQuestion(tc.questionText, matchedDoc.id, false, userId);
    const actualLower = qaRes.answer.toLowerCase();
    const systemRefused = actualLower.includes('could not find sufficient supporting information') || !qaRes.supported;

    if (systemRefused) {
      unansweredQuestions++;
    }

    const tokensMatched = tc.requiredTokens.every((tok) => actualLower.includes(tok.toLowerCase()));

    let verdict: 'TP' | 'FP' | 'FN' | 'TN';
    if (tc.expectedAnswerable) {
      if (systemRefused) {
        verdict = 'FN'; // Expected an answer, system failed to retrieve it
        fn++;
      } else if (tokensMatched) {
        verdict = 'TP'; // Expected an answer, system answered accurately
        tp++;
      } else {
        verdict = 'FP'; // System gave an answer, but did not match expected ground truth
        fp++;
      }
    } else {
      if (systemRefused) {
        verdict = 'TN'; // Expected refusal on unanswerable question, system safely refused
        tn++;
      } else {
        verdict = 'FP'; // Hallucinated / unsupported answer on unanswerable question
        fp++;
      }
    }

    insertEvalStmt.run(
      userId,
      runId,
      tc.questionId,
      tc.questionText,
      matchedDoc.id,
      tc.expectedAnswer,
      qaRes.answer,
      verdict,
      qaRes.searchMethod,
      timestamp
    );

    results.push({
      questionId: tc.questionId,
      questionText: tc.questionText,
      documentName: matchedDoc.filename,
      expectedAnswer: tc.expectedAnswer,
      actualAnswer: qaRes.answer,
      verdict,
      isCorrect: verdict === 'TP' || verdict === 'TN',
      searchMethod: qaRes.searchMethod,
    });
  }

  const total = results.length;
  const correctAnswers = tp + tn;
  const incorrectAnswers = fp + fn;

  // Zero-denominator safe formulas
  const accuracy = total > 0 ? correctAnswers / total : 0;
  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1Score = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  const correctAnswerRate = total > 0 ? correctAnswers / total : 0;
  const unsupportedAnswerRate = total > 0 ? unansweredQuestions / total : 0;

  return {
    runId,
    timestamp,
    totalQuestions: total,
    correctAnswers,
    incorrectAnswers,
    unansweredQuestions,
    tp,
    fp,
    fn,
    tn,
    accuracy,
    precision,
    recall,
    f1Score,
    correctAnswerRate,
    unsupportedAnswerRate,
    results,
  };
}
