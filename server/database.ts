import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const configuredDbPath = (process.env.DATABASE_PATH || '').trim();
export const DB_PATH = configuredDbPath
  ? path.resolve(configuredDbPath)
  : path.resolve(process.cwd(), 'knowsphere.db');

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

export const db = new DatabaseSync(DB_PATH);

export const DEFAULT_RULES = [
  {
    rule_name: 'Employment Inference',
    condition: 'IF ?X works_at ?Y',
    conclusion: 'THEN ?X employee_of ?Y',
    antecedent_predicate: 'works_at',
    antecedent2_predicate: null,
    join_mode: 'single',
    consequent_predicate: 'employee_of',
  },
  {
    rule_name: 'Leadership Employment',
    condition: 'IF ?X leads ?Y',
    conclusion: 'THEN ?X works_at ?Y',
    antecedent_predicate: 'leads',
    antecedent2_predicate: null,
    join_mode: 'single',
    consequent_predicate: 'works_at',
  },
  {
    rule_name: 'Management Employment',
    condition: 'IF ?X manages ?Y',
    conclusion: 'THEN ?X works_at ?Y',
    antecedent_predicate: 'manages',
    antecedent2_predicate: null,
    join_mode: 'single',
    consequent_predicate: 'works_at',
  },
  {
    rule_name: 'Work Region Transitivity',
    condition: 'IF ?X works_at ?Y AND ?Y located_in ?Z',
    conclusion: 'THEN ?X works_in_region ?Z',
    antecedent_predicate: 'works_at',
    antecedent2_predicate: 'located_in',
    join_mode: 'chain',
    consequent_predicate: 'works_in_region',
  },
  {
    rule_name: 'Headquarters Location',
    condition: 'IF ?X headquartered_in ?Y',
    conclusion: 'THEN ?X located_in ?Y',
    antecedent_predicate: 'headquartered_in',
    antecedent2_predicate: null,
    join_mode: 'single',
    consequent_predicate: 'located_in',
  },
  {
    rule_name: 'Containment Transitivity',
    condition: 'IF ?X part_of ?Y AND ?Y part_of ?Z',
    conclusion: 'THEN ?X part_of ?Z',
    antecedent_predicate: 'part_of',
    antecedent2_predicate: 'part_of',
    join_mode: 'chain',
    consequent_predicate: 'part_of',
  },
  {
    rule_name: 'Creation Authorship',
    condition: 'IF ?X developed ?Y',
    conclusion: 'THEN ?X author_of ?Y',
    antecedent_predicate: 'developed',
    antecedent2_predicate: null,
    join_mode: 'single',
    consequent_predicate: 'author_of',
  },
  {
    rule_name: 'Organizational Membership',
    condition: 'IF ?X employee_of ?Y',
    conclusion: 'THEN ?X member_of ?Y',
    antecedent_predicate: 'employee_of',
    antecedent2_predicate: null,
    join_mode: 'single',
    consequent_predicate: 'member_of',
  },
  {
    rule_name: 'Dependency Propagation',
    condition: 'IF ?X uses ?Y AND ?Y requires ?Z',
    conclusion: 'THEN ?X indirectly_requires ?Z',
    antecedent_predicate: 'uses',
    antecedent2_predicate: 'requires',
    join_mode: 'chain',
    consequent_predicate: 'indirectly_requires',
  },
];

export const DEFAULT_USER_SETTINGS: Array<[string, string]> = [
  ['theme', 'obsidian-navy'],
  ['max_inference_depth', '5'],
  ['ocr_enabled_default', 'false'],
  ['strict_evidence_threshold', '0.5'],
  ['deduplicate_triples', 'true'],
];

function hasColumn(tableName: string, columnName: string): boolean {
  const cols = db.prepare(`PRAGMA table_info(${tableName})`).all() as Array<{ name: string }>;
  return cols.some((c) => c.name === columnName);
}

export function initDatabase(): void {
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA journal_mode = WAL;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT,
      google_id TEXT UNIQUE,
      avatar_url TEXT,
      email_verified INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      remember_me INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS auth_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      purpose TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      filename TEXT NOT NULL,
      file_type TEXT NOT NULL,
      file_size INTEGER NOT NULL DEFAULT 0,
      upload_date TEXT NOT NULL,
      processing_status TEXT NOT NULL DEFAULT 'completed',
      page_count INTEGER NOT NULL DEFAULT 1,
      raw_text TEXT NOT NULL DEFAULT '',
      ocr_used INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS entities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entity_name TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      source_document_id INTEGER NOT NULL,
      FOREIGN KEY (source_document_id) REFERENCES documents(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS facts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      subject TEXT NOT NULL,
      predicate TEXT NOT NULL,
      object TEXT NOT NULL,
      source_document_id INTEGER NOT NULL,
      page_number INTEGER NOT NULL DEFAULT 1,
      extraction_method TEXT NOT NULL,
      FOREIGN KEY (source_document_id) REFERENCES documents(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      rule_name TEXT NOT NULL,
      condition TEXT NOT NULL,
      conclusion TEXT NOT NULL,
      antecedent_predicate TEXT NOT NULL,
      antecedent2_predicate TEXT,
      join_mode TEXT NOT NULL DEFAULT 'single',
      consequent_predicate TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question_text TEXT NOT NULL,
      document_id INTEGER NOT NULL,
      generated_answer TEXT NOT NULL,
      search_method TEXT NOT NULL,
      reasoning_steps TEXT NOT NULL DEFAULT '[]',
      supporting_facts TEXT NOT NULL DEFAULT '[]',
      confidence REAL NOT NULL DEFAULT 0,
      timestamp TEXT NOT NULL,
      FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS evaluation (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      run_id TEXT NOT NULL,
      question_id TEXT NOT NULL,
      question_text TEXT NOT NULL,
      document_id INTEGER,
      expected_answer TEXT NOT NULL,
      actual_answer TEXT NOT NULL,
      verdict TEXT NOT NULL,
      search_method TEXT NOT NULL,
      timestamp TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_settings (
      user_id INTEGER NOT NULL,
      key TEXT NOT NULL,
      value TEXT NOT NULL,
      PRIMARY KEY (user_id, key),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  // Safe migrations for pre-existing single-tenant databases
  if (!hasColumn('documents', 'user_id')) {
    db.exec('ALTER TABLE documents ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE CASCADE;');
  }

  if (!hasColumn('evaluation', 'user_id')) {
    db.exec('ALTER TABLE evaluation ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE CASCADE;');
  }

  if (!hasColumn('rules', 'user_id')) {
    // Recreate rules table to swap global UNIQUE(rule_name) for per-user uniqueness
    db.exec(`
      CREATE TABLE rules_v2 (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        rule_name TEXT NOT NULL,
        condition TEXT NOT NULL,
        conclusion TEXT NOT NULL,
        antecedent_predicate TEXT NOT NULL,
        antecedent2_predicate TEXT,
        join_mode TEXT NOT NULL DEFAULT 'single',
        consequent_predicate TEXT NOT NULL,
        enabled INTEGER NOT NULL DEFAULT 1,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
      INSERT INTO rules_v2 (id, user_id, rule_name, condition, conclusion, antecedent_predicate, antecedent2_predicate, join_mode, consequent_predicate, enabled)
      SELECT id, NULL, rule_name, condition, conclusion, antecedent_predicate, antecedent2_predicate, join_mode, consequent_predicate, enabled FROM rules;
      DROP TABLE rules;
      ALTER TABLE rules_v2 RENAME TO rules;
    `);
  }

  db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_rules_user_name ON rules(COALESCE(user_id, 0), LOWER(rule_name));
    CREATE INDEX IF NOT EXISTS idx_documents_user ON documents(user_id);
    CREATE INDEX IF NOT EXISTS idx_evaluation_user ON evaluation(user_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token_hash);
    CREATE INDEX IF NOT EXISTS idx_auth_tokens_hash ON auth_tokens(token_hash);
  `);
}

export function seedDefaultRulesForUser(userId: number): void {
  const countRow = db
    .prepare('SELECT COUNT(*) as cnt FROM rules WHERE user_id = ?')
    .get(userId) as { cnt: number };
  if (countRow.cnt > 0) return;

  const insertStmt = db.prepare(`
    INSERT OR IGNORE INTO rules
    (user_id, rule_name, condition, conclusion, antecedent_predicate, antecedent2_predicate, join_mode, consequent_predicate, enabled)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);

  for (const r of DEFAULT_RULES) {
    insertStmt.run(
      userId,
      r.rule_name,
      r.condition,
      r.conclusion,
      r.antecedent_predicate,
      r.antecedent2_predicate,
      r.join_mode,
      r.consequent_predicate
    );
  }
}

export function seedDefaultSettingsForUser(userId: number): void {
  const stmt = db.prepare('INSERT OR IGNORE INTO user_settings (user_id, key, value) VALUES (?, ?, ?)');
  for (const [k, v] of DEFAULT_USER_SETTINGS) {
    stmt.run(userId, k, v);
  }
}
