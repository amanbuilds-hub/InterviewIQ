import sqlite3 from 'sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const DB_PATH = resolve(process.cwd(), 'data', 'interviewai.db');
mkdirSync(dirname(DB_PATH), { recursive: true });

const db = new sqlite3.Database(DB_PATH);

const run = (sql, params = []) =>
  new Promise((resolvePromise, rejectPromise) => {
    db.run(sql, params, function onRun(error) {
      if (error) return rejectPromise(error);
      resolvePromise({ id: this.lastID, changes: this.changes });
    });
  });

const get = (sql, params = []) =>
  new Promise((resolvePromise, rejectPromise) => {
    db.get(sql, params, (error, row) => {
      if (error) return rejectPromise(error);
      resolvePromise(row);
    });
  });

const all = (sql, params = []) =>
  new Promise((resolvePromise, rejectPromise) => {
    db.all(sql, params, (error, rows) => {
      if (error) return rejectPromise(error);
      resolvePromise(rows);
    });
  });

async function initDb() {
  await run(`
    CREATE TABLE IF NOT EXISTS interview_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NULL,
      role TEXT NOT NULL,
      config_json TEXT NOT NULL,
      resume_text TEXT NOT NULL,
      resume_profile_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'created',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER NOT NULL,
      order_index INTEGER NOT NULL,
      type TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      prompt TEXT NOT NULL,
      metadata_json TEXT,
      FOREIGN KEY (session_id) REFERENCES interview_sessions(id)
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS answers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question_id INTEGER NOT NULL,
      answer_text TEXT,
      answer_mode TEXT,
      code_text TEXT,
      duration_seconds INTEGER,
      FOREIGN KEY (question_id) REFERENCES questions(id)
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS evaluations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER NOT NULL,
      overall_score INTEGER,
      grade TEXT,
      strengths_json TEXT,
      weaknesses_json TEXT,
      topics_json TEXT,
      prep_plan_json TEXT,
      raw_feedback_json TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (session_id) REFERENCES interview_sessions(id)
    )
  `);
}

export { db, run, get, all, initDb };
