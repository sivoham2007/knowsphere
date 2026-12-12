import { db, seedDefaultRulesForUser, seedDefaultSettingsForUser } from '../database.ts';
import { extractKnowledgeFromPages } from './factExtractor.ts';
import type { ExtractedPage } from './documentExtractor.ts';

interface SampleDocSeed {
  filename: string;
  fileType: string;
  pages: ExtractedPage[];
}

const SAMPLE_DOCUMENTS: SampleDocSeed[] = [
  {
    filename: 'Enterprise_Knowledge_Profile.txt',
    fileType: 'TXT',
    pages: [
      {
        pageNumber: 1,
        text: `Microsoft Corporation Overview
Microsoft is a global software engineering company.
Microsoft is headquartered in USA.
Microsoft was founded in 1975.
Microsoft developed TypeScript.
Microsoft developed Azure Cloud Platform.
John Carter works at Microsoft.
John Carter serves as Senior Systems Architect at Microsoft.
Elena Vance works at Microsoft.
Elena Vance leads Azure Knowledge Systems.
Azure Knowledge Systems is part of Microsoft.`,
      },
      {
        pageNumber: 2,
        text: `Research Partnerships and Engineering Teams
Marcus Lin leads Graph Indexing Lab.
Graph Indexing Lab collaborates with Microsoft.
Graph Indexing Lab is located in Canada.
Graph Indexing Lab uses SQLite Engine.
SQLite Engine requires ACID Transaction Journal.
Microsoft employs 221000 employees.
Elena Vance collaborates with Marcus Lin.`,
      },
    ],
  },
  {
    filename: 'KnowSphere_Technical_Architecture.txt',
    fileType: 'TXT',
    pages: [
      {
        pageNumber: 1,
        text: `KnowSphere 3D Platform Specification
KnowSphere 3D is a deterministic knowledge base platform.
KnowSphere Labs developed KnowSphere 3D.
KnowSphere Labs is located in Germany.
KnowSphere Labs was founded in 2024.
Dr. Priya Nair serves as Principal Architect at KnowSphere Labs.
KnowSphere 3D uses SQLite Consortium.
SQLite Consortium is located in USA.
W3C is a web standards organization.`,
      },
      {
        pageNumber: 2,
        text: `Deterministic Inference Pipeline
Forward Chaining Engine is part of KnowSphere 3D.
Backward Chaining Engine is part of KnowSphere 3D.
Forward Chaining Engine requires Horn Clause Rules.
Rule Parser uses Regular Expression Templates.
KnowSphere 3D includes Triple Extraction, Entity Typing, Forward Chaining, and Backward Chaining.
KnowSphere 3D has 8 core modules.`,
      },
    ],
  },
];

export function provisionUserWorkspace(userId: number): void {
  seedDefaultRulesForUser(userId);
  seedDefaultSettingsForUser(userId);

  const row = db
    .prepare('SELECT COUNT(*) as cnt FROM documents WHERE user_id = ?')
    .get(userId) as { cnt: number };
  if (row.cnt > 0) return;

  for (const sample of SAMPLE_DOCUMENTS) {
    const fullText = sample.pages.map((p) => `[Page ${p.pageNumber}]\n${p.text}`).join('\n\n');
    const now = new Date().toISOString();

    const insertDoc = db.prepare(`
      INSERT INTO documents (user_id, filename, file_type, file_size, upload_date, processing_status, page_count, raw_text, ocr_used)
      VALUES (?, ?, ?, ?, ?, 'completed', ?, ?, 0)
    `);
    const info = insertDoc.run(
      userId,
      sample.filename,
      sample.fileType,
      Buffer.byteLength(fullText, 'utf-8'),
      now,
      sample.pages.length,
      fullText
    );
    const docId = Number(info.lastInsertRowid);

    const { triples, entities } = extractKnowledgeFromPages(sample.pages, sample.filename);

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
  }
}
