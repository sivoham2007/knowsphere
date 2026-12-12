import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import cookieParser from 'cookie-parser';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { DB_PATH, db, DEFAULT_USER_SETTINGS, initDatabase } from './server/database.ts';
import {
  extractDocumentText,
  MAX_FILE_SIZE_BYTES,
  validateUploadFile,
} from './server/services/documentExtractor.ts';
import { extractKnowledgeFromPages } from './server/services/factExtractor.ts';
import { runBackwardChaining, runForwardChaining } from './server/services/inferenceEngine.ts';
import { answerQuestion, SUPPORTED_PATTERNS_GUIDE } from './server/services/questionEngine.ts';
import { BENCHMARK_TEST_DATASET, runSystemEvaluation } from './server/services/evaluator.ts';
import {
  type AuthenticatedRequest,
  corsMiddleware,
  getConfiguredOriginsList,
  requireAuth,
  verifyCsrfProtection,
} from './server/middleware/authMiddleware.ts';
import { isGoogleOAuthConfigured } from './server/services/authService.ts';
import { isSmtpConfigured } from './server/services/mailService.ts';
import { authRouter } from './server/routes/authRoutes.ts';

initDatabase();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.set('trust proxy', 1);
app.use(corsMiddleware);
app.use(express.json({ limit: '4mb' }));
app.use(cookieParser());
app.use('/api', verifyCsrfProtection);

// Health check for hosting platforms & Netlify connectivity verification
app.get('/api/health', (_req: Request, res: Response) => {
  try {
    db.prepare('SELECT 1 as ok').get();
    res.json({
      status: 'ok',
      service: 'KnowSphere 3D API',
      database: 'connected',
      googleConfigured: isGoogleOAuthConfigured(),
      smtpConfigured: isSmtpConfigured(),
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error('[health] Database health check failed:', err);
    res.status(503).json({
      status: 'error',
      error: 'Database unavailable.',
    });
  }
});

// Public & session auth endpoints
app.use('/api/auth', authRouter);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
});

// 1. Dashboard Telemetry & Stats (Scoped per Authenticated User)
app.get('/api/dashboard/stats', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;

  const docCount = (
    db.prepare('SELECT COUNT(*) as c FROM documents WHERE user_id = ?').get(userId) as { c: number }
  ).c;
  const factCount = (
    db
      .prepare(
        `SELECT COUNT(*) as c FROM facts f
         JOIN documents d ON d.id = f.source_document_id
         WHERE d.user_id = ?`
      )
      .get(userId) as { c: number }
  ).c;
  const entityCount = (
    db
      .prepare(
        `SELECT COUNT(DISTINCT LOWER(e.entity_name)) as c FROM entities e
         JOIN documents d ON d.id = e.source_document_id
         WHERE d.user_id = ?`
      )
      .get(userId) as { c: number }
  ).c;
  const relationshipCount = (
    db
      .prepare(
        `SELECT COUNT(DISTINCT f.predicate) as c FROM facts f
         JOIN documents d ON d.id = f.source_document_id
         WHERE d.user_id = ?`
      )
      .get(userId) as { c: number }
  ).c;
  const questionCount = (
    db
      .prepare(
        `SELECT COUNT(*) as c FROM questions q
         JOIN documents d ON d.id = q.document_id
         WHERE d.user_id = ?`
      )
      .get(userId) as { c: number }
  ).c;

  const latestRun = db
    .prepare('SELECT run_id FROM evaluation WHERE user_id = ? ORDER BY id DESC LIMIT 1')
    .get(userId) as { run_id: string } | undefined;

  let accuracyRate: number | null = null;
  if (latestRun) {
    const evalRows = db
      .prepare('SELECT verdict FROM evaluation WHERE run_id = ? AND user_id = ?')
      .all(latestRun.run_id, userId) as Array<{ verdict: string }>;
    const correct = evalRows.filter((r) => r.verdict === 'TP' || r.verdict === 'TN').length;
    accuracyRate = evalRows.length > 0 ? Math.round((correct / evalRows.length) * 1000) / 10 : null;
  }

  const recentDocuments = db
    .prepare(
      `SELECT d.id, d.filename, d.file_type, d.file_size, d.upload_date, d.processing_status, d.page_count,
              (SELECT COUNT(*) FROM facts f WHERE f.source_document_id = d.id) as fact_count,
              (SELECT COUNT(*) FROM entities e WHERE e.source_document_id = d.id) as entity_count
       FROM documents d
       WHERE d.user_id = ?
       ORDER BY d.id DESC
       LIMIT 6`
    )
    .all(userId);

  const recentQuestions = db
    .prepare(
      `SELECT q.id, q.question_text, q.generated_answer, q.search_method, q.confidence, q.timestamp, d.filename
       FROM questions q
       JOIN documents d ON d.id = q.document_id
       WHERE d.user_id = ?
       ORDER BY q.id DESC
       LIMIT 6`
    )
    .all(userId);

  const kbGrowth = db
    .prepare(
      `SELECT d.filename as name,
              (SELECT COUNT(*) FROM facts f WHERE f.source_document_id = d.id) as facts,
              (SELECT COUNT(*) FROM entities e WHERE e.source_document_id = d.id) as entities,
              (SELECT COUNT(*) FROM questions q WHERE q.document_id = d.id) as questions
       FROM documents d
       WHERE d.user_id = ?
       ORDER BY d.id ASC`
    )
    .all(userId);

  const evalHistory = db
    .prepare(
      `SELECT run_id,
              MIN(timestamp) as timestamp,
              COUNT(*) as total,
              SUM(CASE WHEN verdict IN ('TP', 'TN') THEN 1 ELSE 0 END) as correct
       FROM evaluation
       WHERE user_id = ?
       GROUP BY run_id
       ORDER BY MIN(id) ASC
       LIMIT 10`
    )
    .all(userId) as Array<{ run_id: string; timestamp: string; total: number; correct: number }>;

  const evaluationTrend = evalHistory.map((row, idx) => ({
    run: `Run ${idx + 1}`,
    accuracy: row.total > 0 ? Math.round((row.correct / row.total) * 1000) / 10 : 0,
    total: row.total,
  }));

  const predicateBreakdown = db
    .prepare(
      `SELECT f.predicate as name, COUNT(*) as count
       FROM facts f
       JOIN documents d ON d.id = f.source_document_id
       WHERE d.user_id = ?
       GROUP BY f.predicate
       ORDER BY count DESC
       LIMIT 8`
    )
    .all(userId);

  res.json({
    totals: {
      documents: docCount,
      facts: factCount,
      entities: entityCount,
      relationships: relationshipCount,
      questions: questionCount,
      accuracy: accuracyRate,
    },
    recentDocuments,
    recentQuestions,
    kbGrowth,
    evaluationTrend,
    predicateBreakdown,
  });
});

// 2. Documents & Upload Pipeline (Scoped per Authenticated User)
app.get('/api/documents', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const rows = db
    .prepare(
      `SELECT d.id, d.filename, d.file_type, d.file_size, d.upload_date, d.processing_status, d.page_count, d.ocr_used,
              (SELECT COUNT(*) FROM facts f WHERE f.source_document_id = d.id) as fact_count,
              (SELECT COUNT(*) FROM entities e WHERE e.source_document_id = d.id) as entity_count,
              (SELECT COUNT(*) FROM questions q WHERE q.document_id = d.id) as question_count
       FROM documents d
       WHERE d.user_id = ?
       ORDER BY d.id DESC`
    )
    .all(userId);
  res.json({ documents: rows });
});

app.get('/api/documents/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: 'Invalid document ID.' });
    return;
  }
  const doc = db.prepare('SELECT * FROM documents WHERE id = ? AND user_id = ?').get(id, userId);
  if (!doc) {
    res.status(404).json({ error: 'Document not found.' });
    return;
  }
  const facts = db
    .prepare('SELECT * FROM facts WHERE source_document_id = ? ORDER BY page_number ASC, id ASC')
    .all(id);
  const entities = db
    .prepare('SELECT * FROM entities WHERE source_document_id = ? ORDER BY id ASC')
    .all(id);
  res.json({ document: doc, facts, entities });
});

app.post('/api/documents/upload', requireAuth, upload.single('file'), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'No file provided.' });
      return;
    }

    const safeFilename = path.basename(file.originalname).replace(/[^a-zA-Z0-9._ -]/g, '_');
    const validation = validateUploadFile(safeFilename, file.size);
    if (!validation.valid) {
      res.status(400).json({ error: validation.error });
      return;
    }

    const enableOcr = req.body?.enableOcr === 'true' || req.body?.enableOcr === true;
    const extracted = await extractDocumentText(file.buffer, safeFilename, enableOcr);

    const now = new Date().toISOString();
    const { triples, entities } = extractKnowledgeFromPages(extracted.pages, safeFilename);

    const insertDoc = db.prepare(`
      INSERT INTO documents (user_id, filename, file_type, file_size, upload_date, processing_status, page_count, raw_text, ocr_used)
      VALUES (?, ?, ?, ?, ?, 'completed', ?, ?, ?)
    `);
    const docInfo = insertDoc.run(
      userId,
      safeFilename,
      extracted.fileType,
      file.size,
      now,
      extracted.pageCount,
      extracted.fullText,
      extracted.ocrUsed ? 1 : 0
    );
    const docId = Number(docInfo.lastInsertRowid);

    const insertEntity = db.prepare(
      'INSERT INTO entities (entity_name, entity_type, source_document_id) VALUES (?, ?, ?)'
    );
    for (const ent of entities) {
      insertEntity.run(ent.entityName, ent.entityType, docId);
    }

    const insertFact = db.prepare(`
      INSERT INTO facts (subject, predicate, object, source_document_id, page_number, extraction_method)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    for (const tr of triples) {
      insertFact.run(tr.subject, tr.predicate, tr.object, docId, tr.pageNumber, tr.extractionMethod);
    }

    const pipelineStages = [
      { stage: 'Upload', status: 'completed', detail: `${safeFilename} (${(file.size / 1024).toFixed(1)} KB)` },
      {
        stage: 'Text Extraction',
        status: 'completed',
        detail: `${extracted.pageCount} page(s), ${extracted.fullText.length} characters${extracted.ocrUsed ? ' (OCR)' : ''}`,
      },
      { stage: 'Rule-Based Fact Extraction', status: 'completed', detail: `${triples.length} SPO triples matched` },
      { stage: 'Entity Identification', status: 'completed', detail: `${entities.length} typed entities resolved` },
      {
        stage: 'Relationship Identification',
        status: 'completed',
        detail: `${new Set(triples.map((t) => t.predicate)).size} predicate types mapped`,
      },
      { stage: 'Knowledge Base Construction', status: 'completed', detail: 'Indexed into relational SPO tables' },
      { stage: 'SQLite Storage', status: 'completed', detail: `Committed as Document #${docId}` },
    ];

    res.status(201).json({
      document: {
        id: docId,
        filename: safeFilename,
        file_type: extracted.fileType,
        file_size: file.size,
        upload_date: now,
        processing_status: 'completed',
        page_count: extracted.pageCount,
        ocr_used: extracted.ocrUsed ? 1 : 0,
        fact_count: triples.length,
        entity_count: entities.length,
      },
      previewText: extracted.fullText.slice(0, 6000),
      triples,
      entities,
      pipelineStages,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to extract document.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/documents/text-ingest', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { title, content } = req.body as { title?: string; content?: string };
    if (!title?.trim() || !content?.trim()) {
      res.status(400).json({ error: 'Both title and content are required.' });
      return;
    }
    const safeName = `${path.basename(title.trim()).replace(/[^a-zA-Z0-9._ -]/g, '_')}.txt`;
    const buf = Buffer.from(content.trim(), 'utf-8');
    const extracted = await extractDocumentText(buf, safeName, false);
    const { triples, entities } = extractKnowledgeFromPages(extracted.pages, safeName);
    const now = new Date().toISOString();

    const docInfo = db
      .prepare(
        `INSERT INTO documents (user_id, filename, file_type, file_size, upload_date, processing_status, page_count, raw_text, ocr_used)
         VALUES (?, ?, 'TXT', ?, ?, 'completed', ?, ?, 0)`
      )
      .run(userId, safeName, buf.length, now, extracted.pageCount, extracted.fullText);
    const docId = Number(docInfo.lastInsertRowid);

    const insertEntity = db.prepare(
      'INSERT INTO entities (entity_name, entity_type, source_document_id) VALUES (?, ?, ?)'
    );
    for (const ent of entities) {
      insertEntity.run(ent.entityName, ent.entityType, docId);
    }

    const insertFact = db.prepare(
      `INSERT INTO facts (subject, predicate, object, source_document_id, page_number, extraction_method)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    for (const tr of triples) {
      insertFact.run(tr.subject, tr.predicate, tr.object, docId, tr.pageNumber, tr.extractionMethod);
    }

    res.status(201).json({
      document: {
        id: docId,
        filename: safeName,
        file_type: 'TXT',
        file_size: buf.length,
        upload_date: now,
        processing_status: 'completed',
        page_count: extracted.pageCount,
        fact_count: triples.length,
        entity_count: entities.length,
      },
      previewText: extracted.fullText,
      triples,
      entities,
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Ingestion failed.' });
  }
});

app.delete('/api/documents/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: 'Invalid document ID.' });
    return;
  }
  const result = db.prepare('DELETE FROM documents WHERE id = ? AND user_id = ?').run(id, userId);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Document not found.' });
    return;
  }
  res.json({ deleted: true, id });
});

app.delete('/api/documents', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  db.prepare('DELETE FROM documents WHERE user_id = ?').run(userId);
  db.prepare('DELETE FROM evaluation WHERE user_id = ?').run(userId);
  res.json({ cleared: true });
});

// 3. Knowledge Base Explorer & 3D Graph (Scoped per Authenticated User)
app.get('/api/knowledge-base', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const documentIdParam = req.query.documentId ? Number(req.query.documentId) : null;
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
  const predicateFilter = typeof req.query.predicate === 'string' ? req.query.predicate.trim() : '';

  const allDocs = db
    .prepare('SELECT id, filename FROM documents WHERE user_id = ? ORDER BY id DESC')
    .all(userId) as Array<{ id: number; filename: string }>;

  const baseFacts = (
    documentIdParam
      ? db
          .prepare(
            `SELECT f.*, d.filename as source_document
             FROM facts f JOIN documents d ON d.id = f.source_document_id
             WHERE f.source_document_id = ? AND d.user_id = ? ORDER BY f.id ASC`
          )
          .all(documentIdParam, userId)
      : db
          .prepare(
            `SELECT f.*, d.filename as source_document
             FROM facts f JOIN documents d ON d.id = f.source_document_id
             WHERE d.user_id = ?
             ORDER BY f.id ASC`
          )
          .all(userId)
  ) as Array<{
    id: number;
    subject: string;
    predicate: string;
    object: string;
    source_document_id: number;
    page_number: number;
    extraction_method: string;
    source_document: string;
  }>;

  const entities = (
    documentIdParam
      ? db
          .prepare(
            `SELECT e.*, d.filename as source_document
             FROM entities e JOIN documents d ON d.id = e.source_document_id
             WHERE e.source_document_id = ? AND d.user_id = ?`
          )
          .all(documentIdParam, userId)
      : db
          .prepare(
            `SELECT e.*, d.filename as source_document
             FROM entities e JOIN documents d ON d.id = e.source_document_id
             WHERE d.user_id = ?`
          )
          .all(userId)
  ) as Array<{
    id: number;
    entity_name: string;
    entity_type: string;
    source_document_id: number;
    source_document: string;
  }>;

  const filteredFacts = baseFacts.filter((f) => {
    const matchesSearch =
      !search ||
      f.subject.toLowerCase().includes(search) ||
      f.predicate.toLowerCase().includes(search) ||
      f.object.toLowerCase().includes(search) ||
      f.source_document.toLowerCase().includes(search);
    const matchesPred = !predicateFilter || f.predicate === predicateFilter;
    return matchesSearch && matchesPred;
  });

  const entityTypeMap = new Map<string, string>();
  for (const e of entities) {
    entityTypeMap.set(e.entity_name.toLowerCase(), e.entity_type);
  }

  const nodeMap = new Map<
    string,
    { id: string; label: string; entityType: string; degree: number; documents: string[] }
  >();
  const edges: Array<{
    id: number;
    source: string;
    target: string;
    predicate: string;
    pageNumber: number;
    sourceDocument: string;
    extractionMethod: string;
  }> = [];

  for (const f of filteredFacts) {
    const sKey = f.subject;
    const oKey = f.object;
    if (!nodeMap.has(sKey)) {
      nodeMap.set(sKey, {
        id: sKey,
        label: sKey,
        entityType: entityTypeMap.get(sKey.toLowerCase()) || 'Concept',
        degree: 0,
        documents: [],
      });
    }
    if (!nodeMap.has(oKey)) {
      nodeMap.set(oKey, {
        id: oKey,
        label: oKey,
        entityType: entityTypeMap.get(oKey.toLowerCase()) || 'Concept',
        degree: 0,
        documents: [],
      });
    }
    const sNode = nodeMap.get(sKey)!;
    const oNode = nodeMap.get(oKey)!;
    sNode.degree++;
    oNode.degree++;
    if (!sNode.documents.includes(f.source_document)) sNode.documents.push(f.source_document);
    if (!oNode.documents.includes(f.source_document)) oNode.documents.push(f.source_document);

    edges.push({
      id: f.id,
      source: sKey,
      target: oKey,
      predicate: f.predicate,
      pageNumber: f.page_number,
      sourceDocument: f.source_document,
      extractionMethod: f.extraction_method,
    });
  }

  const predicates = Array.from(new Set(baseFacts.map((f) => f.predicate))).sort();

  res.json({
    totals: {
      facts: baseFacts.length,
      filteredFacts: filteredFacts.length,
      entities: new Set(entities.map((e) => e.entity_name.toLowerCase())).size,
      relationships: predicates.length,
    },
    documents: allDocs,
    predicates,
    facts: filteredFacts,
    entities,
    graph: {
      nodes: Array.from(nodeMap.values()),
      edges,
    },
  });
});

// 4. Ask Your Document (Deterministic QA, Scoped per Authenticated User)
app.post('/api/questions/ask', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const { questionText, documentId } = req.body as { questionText?: string; documentId?: number };
  if (!questionText?.trim() || !documentId) {
    res.status(400).json({ error: 'Please select a document and enter a question.' });
    return;
  }
  const result = answerQuestion(questionText, Number(documentId), true, userId);
  res.json(result);
});

app.get('/api/questions/history', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const rows = db
    .prepare(
      `SELECT q.*, d.filename
       FROM questions q
       JOIN documents d ON d.id = q.document_id
       WHERE d.user_id = ?
       ORDER BY q.id DESC
       LIMIT 50`
    )
    .all(userId) as Array<Record<string, unknown>>;

  const formatted = rows.map((r) => ({
    ...r,
    reasoning_steps: JSON.parse(String(r.reasoning_steps || '[]')),
    supporting_facts: JSON.parse(String(r.supporting_facts || '[]')),
  }));
  res.json({ history: formatted });
});

app.get('/api/questions/patterns', requireAuth, (_req: Request, res: Response) => {
  res.json({ patterns: SUPPORTED_PATTERNS_GUIDE });
});

// 5. Reasoning Engine (Forward & Backward Chaining + IF-THEN Rules, Scoped per User)
app.get('/api/reasoning/rules', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const rules = db
    .prepare('SELECT * FROM rules WHERE user_id = ? ORDER BY id ASC')
    .all(req.user!.id);
  res.json({ rules });
});

app.post('/api/reasoning/rules', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const { ruleName, antecedentPredicate, antecedent2Predicate, consequentPredicate } = req.body as {
    ruleName?: string;
    antecedentPredicate?: string;
    antecedent2Predicate?: string;
    consequentPredicate?: string;
  };
  if (!ruleName?.trim() || !antecedentPredicate?.trim() || !consequentPredicate?.trim()) {
    res.status(400).json({ error: 'Rule name, antecedent predicate, and consequent predicate are required.' });
    return;
  }
  const ant1 = antecedentPredicate.trim().toLowerCase().replace(/\s+/g, '_');
  const ant2 = antecedent2Predicate?.trim() ? antecedent2Predicate.trim().toLowerCase().replace(/\s+/g, '_') : null;
  const cons = consequentPredicate.trim().toLowerCase().replace(/\s+/g, '_');
  const joinMode = ant2 ? 'chain' : 'single';
  const condition = ant2 ? `IF ?X ${ant1} ?Y AND ?Y ${ant2} ?Z` : `IF ?X ${ant1} ?Y`;
  const conclusion = ant2 ? `THEN ?X ${cons} ?Z` : `THEN ?X ${cons} ?Y`;

  try {
    const info = db
      .prepare(
        `INSERT INTO rules (user_id, rule_name, condition, conclusion, antecedent_predicate, antecedent2_predicate, join_mode, consequent_predicate, enabled)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`
      )
      .run(userId, ruleName.trim(), condition, conclusion, ant1, ant2, joinMode, cons);
    const created = db.prepare('SELECT * FROM rules WHERE id = ? AND user_id = ?').get(Number(info.lastInsertRowid), userId);
    res.status(201).json({ rule: created });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Rule already exists or invalid.' });
  }
});

app.patch('/api/reasoning/rules/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const id = Number(req.params.id);
  const { enabled } = req.body as { enabled?: boolean };
  if (!Number.isFinite(id) || typeof enabled !== 'boolean') {
    res.status(400).json({ error: 'Invalid rule update payload.' });
    return;
  }
  const info = db
    .prepare('UPDATE rules SET enabled = ? WHERE id = ? AND user_id = ?')
    .run(enabled ? 1 : 0, id, userId);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Rule not found.' });
    return;
  }
  const updated = db.prepare('SELECT * FROM rules WHERE id = ? AND user_id = ?').get(id, userId);
  res.json({ rule: updated });
});

app.delete('/api/reasoning/rules/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: 'Invalid rule ID.' });
    return;
  }
  const info = db.prepare('DELETE FROM rules WHERE id = ? AND user_id = ?').run(id, userId);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Rule not found.' });
    return;
  }
  res.json({ deleted: true });
});

app.post('/api/reasoning/forward-chain', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const { documentId, maxDepth } = req.body as { documentId?: number | null; maxDepth?: number };
  const depth = Math.min(Math.max(Number(maxDepth) || 5, 1), 10);
  const result = runForwardChaining(documentId ? Number(documentId) : null, depth, userId);
  res.json(result);
});

app.post('/api/reasoning/backward-chain', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const { documentId, subject, predicate, object } = req.body as {
    documentId?: number | null;
    subject?: string;
    predicate?: string;
    object?: string;
  };
  if (!predicate?.trim()) {
    res.status(400).json({ error: 'Target goal predicate is required for backward chaining.' });
    return;
  }
  const proofTree = runBackwardChaining(
    subject || '',
    predicate.trim().toLowerCase().replace(/\s+/g, '_'),
    object || '',
    documentId ? Number(documentId) : null,
    5,
    userId
  );
  res.json({ proofTree });
});

// 6. Evaluation Center (Scoped per Authenticated User)
app.get('/api/evaluation/dataset', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const pastRuns = db
    .prepare(
      `SELECT run_id, MIN(timestamp) as timestamp, COUNT(*) as total,
              SUM(CASE WHEN verdict = 'TP' THEN 1 ELSE 0 END) as tp,
              SUM(CASE WHEN verdict = 'FP' THEN 1 ELSE 0 END) as fp,
              SUM(CASE WHEN verdict = 'FN' THEN 1 ELSE 0 END) as fn,
              SUM(CASE WHEN verdict = 'TN' THEN 1 ELSE 0 END) as tn
       FROM evaluation
       WHERE user_id = ?
       GROUP BY run_id
       ORDER BY MIN(id) DESC
       LIMIT 10`
    )
    .all(userId);

  const latestRunRow = pastRuns[0] as { run_id: string } | undefined;
  const latestResults = latestRunRow
    ? db
        .prepare('SELECT * FROM evaluation WHERE run_id = ? AND user_id = ? ORDER BY id ASC')
        .all(latestRunRow.run_id, userId)
    : [];

  res.json({
    dataset: BENCHMARK_TEST_DATASET,
    pastRuns,
    latestResults,
  });
});

app.post('/api/evaluation/run', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const summary = runSystemEvaluation(req.user!.id);
  res.json(summary);
});

// 7. Settings (Scoped per Authenticated User)
app.get('/api/settings', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const settings: Record<string, string> = {};
  for (const [k, v] of DEFAULT_USER_SETTINGS) settings[k] = v;

  const rows = db
    .prepare('SELECT key, value FROM user_settings WHERE user_id = ?')
    .all(userId) as Array<{ key: string; value: string }>;
  for (const r of rows) settings[r.key] = r.value;

  res.json({
    settings,
    systemInfo: {
      appName: 'KnowSphere 3D',
      engine: 'Deterministic Rule-Based SPO Knowledge Graph + Horn-Clause Inference',
      nlpUsed: false,
      ragUsed: false,
      vectorDbUsed: false,
      llmUsed: false,
      database: 'SQLite (WAL Relational SPO Schema)',
      supportedFormats: [
        'PDF (pdfjs-dist / PyMuPDF)',
        'DOCX (mammoth / python-docx)',
        'TXT (UTF-8)',
        'PNG/JPG (Optional Tesseract OCR)',
      ],
    },
  });
});

app.put('/api/settings', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const updates = req.body as Record<string, string | number | boolean>;
  const stmt = db.prepare('INSERT OR REPLACE INTO user_settings (user_id, key, value) VALUES (?, ?, ?)');
  for (const [k, v] of Object.entries(updates)) {
    stmt.run(userId, k, String(v));
  }
  res.json({ saved: true });
});

// Return clean JSON 404 for unknown API routes (never fall through to SPA HTML)
app.use('/api', (req: Request, res: Response) => {
  res.status(404).json({ error: `API endpoint not found: ${req.method} ${req.originalUrl}` });
});

// Global Express JSON error handler
app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof multer.MulterError) {
    const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    res.status(status).json({ error: err.message });
    return;
  }
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({ error: 'Malformed JSON request body.' });
    return;
  }
  console.error(`[server] Unhandled error on ${req.method} ${req.originalUrl}:`, err);
  if (res.headersSent) {
    return;
  }
  const message = err instanceof Error ? err.message : 'Internal server error.';
  res.status(500).json({ error: message });
});

// Mount Vite in dev or serve static dist / API root in production
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    } else {
      app.get('/', (_req: Request, res: Response) => {
        res.json({
          service: 'KnowSphere 3D API',
          status: 'ok',
          health: '/api/health',
        });
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    const origins = getConfiguredOriginsList();
    console.log(`KnowSphere 3D server listening on http://0.0.0.0:${PORT}`);
    console.log(
      `[config] env=${process.env.NODE_ENV || 'development'} db=${DB_PATH} googleOAuth=${isGoogleOAuthConfigured()} smtp=${isSmtpConfigured()}`
    );
    console.log(
      `[config] BACKEND_URL=${process.env.BACKEND_URL || '(auto)'} FRONTEND_URL=${process.env.FRONTEND_URL || '(auto)'} allowedOrigins=${origins.join(', ') || '(same-origin)'}`
    );
    if (process.env.NODE_ENV === 'production' && !process.env.AUTH_SESSION_SECRET) {
      console.warn(
        '[config] Warning: AUTH_SESSION_SECRET is not set. Ephemeral OAuth state keys reset on server restart.'
      );
    }
  });
}

startServer().catch((err) => {
  console.error('[server] Fatal startup error:', err);
  process.exit(1);
});
