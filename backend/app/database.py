import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).resolve().parent.parent / "knowsphere_py.db"


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def init_db() -> None:
    conn = get_connection()
    with conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS documents (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                filename TEXT NOT NULL,
                file_type TEXT NOT NULL,
                upload_date TEXT NOT NULL,
                processing_status TEXT NOT NULL DEFAULT 'completed'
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
                rule_name TEXT NOT NULL UNIQUE,
                condition TEXT NOT NULL,
                conclusion TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS questions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                question_text TEXT NOT NULL,
                document_id INTEGER NOT NULL,
                generated_answer TEXT NOT NULL,
                search_method TEXT NOT NULL,
                timestamp TEXT NOT NULL,
                FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
            );
            CREATE TABLE IF NOT EXISTS evaluation (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                question_id TEXT NOT NULL,
                expected_answer TEXT NOT NULL,
                actual TEXT NOT NULL,
                verdict TEXT NOT NULL,
                timestamp TEXT NOT NULL
            );
            """
        )
    conn.close()
