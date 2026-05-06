import express from "express";
import multer from "multer";
import path from "path";
import { fileURLToPath } from "url";
import db, { parseCriteria } from "../db.js";
import verifyToken from "../middleware/verifyToken.js";
import requireAdmin from "../middleware/requireAdmin.js";

const router = express.Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const tenderUploadDir = path.join(__dirname, "..", "uploads", "tenders");

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, tenderUploadDir),
  filename: (_req, file, cb) => {
    const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  },
});

const upload = multer({ storage });

router.post("/", verifyToken, requireAdmin, upload.single("file"), (req, res) => {
  const { title, description } = req.body;

  if (!title || !req.file) {
    return res.status(400).json({ message: "title and file are required" });
  }

  const relativeFilePath = path.join("uploads", "tenders", req.file.filename);
  const result = db
    .prepare(
      `
        INSERT INTO tenders (title, description, tender_file_path, criteria_json)
        VALUES (?, ?, ?, NULL)
      `
    )
    .run(title, description || "", relativeFilePath);

  const tender = db
    .prepare(
      `
        SELECT id, title, description, tender_file_path, criteria_json, created_at
        FROM tenders
        WHERE id = ?
      `
    )
    .get(result.lastInsertRowid);

  return res.status(201).json(tender);
});

router.get("/", verifyToken, (_req, res) => {
  const tenders = db
    .prepare(
      `
        SELECT
          t.id,
          t.title,
          t.description,
          t.tender_file_path,
          t.criteria_json,
          t.created_at,
          COUNT(s.id) AS submission_count
        FROM tenders t
        LEFT JOIN submissions s ON s.tender_id = t.id
        GROUP BY t.id
        ORDER BY t.created_at DESC
      `
    )
    .all()
    .map((tender) => ({
      ...tender,
      submission_count: Number(tender.submission_count),
    }));

  return res.json(tenders);
});

router.get("/:id", verifyToken, (req, res) => {
  const tender = db
    .prepare(
      `
        SELECT id, title, description, tender_file_path, criteria_json, created_at
        FROM tenders
        WHERE id = ?
      `
    )
    .get(req.params.id);

  if (!tender) {
    return res.status(404).json({ message: "Tender not found" });
  }

  return res.json({
    ...tender,
    criteria_json: parseCriteria(tender.criteria_json),
  });
});

export default router;
