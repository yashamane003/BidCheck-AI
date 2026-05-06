import express from "express";
import multer from "multer";
import path from "path";
import { fileURLToPath } from "url";
import db from "../db.js";
import verifyToken from "../middleware/verifyToken.js";

const router = express.Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const bidderUploadDir = path.join(__dirname, "..", "uploads", "bidders");

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, bidderUploadDir),
  filename: (_req, file, cb) => {
    const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  },
});

const upload = multer({ storage });

function requireBidder(req, res, next) {
  if (!req.user || req.user.role !== "bidder") {
    return res.status(403).json({ message: "Bidder access required" });
  }

  return next();
}

function groupResultsBySubmission(rows) {
  const map = new Map();

  rows.forEach((row) => {
    if (!map.has(row.id)) {
      map.set(row.id, {
        id: row.id,
        tender_id: row.tender_id,
        user_id: row.user_id,
        bidder_file_path: row.bidder_file_path,
        final_status: row.final_status,
        submitted_at: row.submitted_at,
        tender_title: row.tender_title,
        results: [],
      });
    }

    if (row.result_id) {
      map.get(row.id).results.push({
        id: row.result_id,
        criterion_id: row.criterion_id,
        criterion_label: row.criterion_label,
        value_found: row.value_found,
        source_file: row.source_file,
        status: row.status,
        reason: row.reason,
        admin_override: row.admin_override,
      });
    }
  });

  return Array.from(map.values());
}

router.post("/", verifyToken, requireBidder, upload.single("file"), (req, res) => {
  const { tender_id: tenderId } = req.body;

  if (!tenderId || !req.file) {
    return res.status(400).json({ message: "tender_id and file are required" });
  }

  const tender = db.prepare("SELECT id FROM tenders WHERE id = ?").get(tenderId);

  if (!tender) {
    return res.status(404).json({ message: "Tender not found" });
  }

  const relativeFilePath = path.join("uploads", "bidders", req.file.filename);
  const result = db
    .prepare(
      `
        INSERT INTO submissions (tender_id, user_id, bidder_file_path, final_status)
        VALUES (?, ?, ?, 'PENDING')
      `
    )
    .run(tenderId, req.user.id, relativeFilePath);

  return res.status(201).json({
    submission_id: result.lastInsertRowid,
    status: "PENDING",
  });
});

router.get("/mine", verifyToken, requireBidder, (req, res) => {
  const rows = db
    .prepare(
      `
        SELECT
          s.id,
          s.tender_id,
          s.user_id,
          s.bidder_file_path,
          s.final_status,
          s.submitted_at,
          t.title AS tender_title,
          r.id AS result_id,
          r.criterion_id,
          r.criterion_label,
          r.value_found,
          r.source_file,
          r.status,
          r.reason,
          r.admin_override
        FROM submissions s
        INNER JOIN tenders t ON t.id = s.tender_id
        LEFT JOIN results r ON r.submission_id = s.id
        WHERE s.user_id = ?
        ORDER BY s.submitted_at DESC, r.id ASC
      `
    )
    .all(req.user.id);

  return res.json(groupResultsBySubmission(rows));
});

export default router;
