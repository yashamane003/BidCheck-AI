import bcrypt from "bcryptjs";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";
import "./env.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPath = path.join(__dirname, "database.sqlite");

const db = new Database(dbPath);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('admin', 'bidder')),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS tenders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT,
    tender_file_path TEXT,
    criteria_json TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS submissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tender_id INTEGER REFERENCES tenders(id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    bidder_file_path TEXT,
    final_status TEXT CHECK(final_status IN ('ELIGIBLE', 'NOT_ELIGIBLE', 'REVIEW', 'PENDING')),
    submitted_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS results (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    submission_id INTEGER REFERENCES submissions(id) ON DELETE CASCADE,
    criterion_id TEXT,
    criterion_label TEXT,
    value_found TEXT,
    source_file TEXT,
    status TEXT CHECK(status IN ('PASS', 'FAIL', 'REVIEW')),
    reason TEXT,
    admin_override TEXT CHECK(admin_override IN ('PASS', 'FAIL') OR admin_override IS NULL)
  );
`);

function upsertDefaultUser(email, password, role) {
  const normalizedEmail = email.trim().toLowerCase();
  const passwordHash = bcrypt.hashSync(password, 10);
  const existingUser = db.prepare("SELECT id FROM users WHERE email = ?").get(normalizedEmail);

  if (existingUser) {
    db.prepare(
      `
        UPDATE users
        SET password_hash = ?, role = ?
        WHERE email = ?
      `
    ).run(passwordHash, role, normalizedEmail);
    return;
  }

  db.prepare(
    `
      INSERT INTO users (email, password_hash, role)
      VALUES (?, ?, ?)
    `
  ).run(normalizedEmail, passwordHash, role);
}

upsertDefaultUser(process.env.ADMIN_EMAIL || "admin@crpf.local", process.env.ADMIN_PASSWORD || "Admin@123", "admin");
upsertDefaultUser(
  process.env.BIDDER_EMAIL || "bidder@crpf.local",
  process.env.BIDDER_PASSWORD || "Bidder@123",
  "bidder"
);

export function parseCriteria(criteriaJson) {
  if (!criteriaJson) {
    return null;
  }

  try {
    return JSON.parse(criteriaJson);
  } catch {
    return null;
  }
}

export function computeSubmissionFinalStatus(submissionId) {
  const results = db
    .prepare(
      `
        SELECT id, status, admin_override
        FROM results
        WHERE submission_id = ?
      `
    )
    .all(submissionId);

  if (!results.length) {
    return "PENDING";
  }

  const hasFail = results.some(
    (result) => result.admin_override === "FAIL" || (result.status === "FAIL" && result.admin_override !== "PASS")
  );

  if (hasFail) {
    return "NOT_ELIGIBLE";
  }

  const hasReview = results.some(
    (result) => result.status === "REVIEW" && result.admin_override == null
  );

  if (hasReview) {
    return "REVIEW";
  }

  return "ELIGIBLE";
}

export function updateSubmissionFinalStatus(submissionId) {
  const finalStatus = computeSubmissionFinalStatus(submissionId);

  db.prepare(
    `
      UPDATE submissions
      SET final_status = ?
      WHERE id = ?
    `
  ).run(finalStatus, submissionId);

  return finalStatus;
}

export default db;
