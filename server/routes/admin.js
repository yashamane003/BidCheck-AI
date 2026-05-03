import express from "express";
import db, { updateSubmissionFinalStatus } from "../db.js";
import verifyToken from "../middleware/verifyToken.js";
import requireAdmin from "../middleware/requireAdmin.js";

const router = express.Router();

router.use(verifyToken, requireAdmin);

router.get("/tenders/:id/submissions", (req, res) => {
  const tender = db.prepare("SELECT id FROM tenders WHERE id = ?").get(req.params.id);

  if (!tender) {
    return res.status(404).json({ message: "Tender not found" });
  }

  const submissions = db
    .prepare(
      `
        SELECT
          s.id,
          s.tender_id,
          s.user_id,
          s.bidder_file_path,
          s.final_status,
          s.submitted_at,
          u.email
        FROM submissions s
        INNER JOIN users u ON u.id = s.user_id
        WHERE s.tender_id = ?
        ORDER BY s.submitted_at DESC
      `
    )
    .all(req.params.id);

  const counts = submissions.reduce(
    (acc, submission) => {
      if (acc[submission.final_status] !== undefined) {
        acc[submission.final_status] += 1;
      }
      return acc;
    },
    {
      ELIGIBLE: 0,
      NOT_ELIGIBLE: 0,
      REVIEW: 0,
      PENDING: 0,
    }
  );

  return res.json({ submissions, counts });
});

router.get("/submissions/:id", (req, res) => {
  const submission = db
    .prepare(
      `
        SELECT
          s.id,
          s.tender_id,
          s.user_id,
          s.bidder_file_path,
          s.final_status,
          s.submitted_at,
          u.email,
          t.title AS tender_title
        FROM submissions s
        INNER JOIN users u ON u.id = s.user_id
        INNER JOIN tenders t ON t.id = s.tender_id
        WHERE s.id = ?
      `
    )
    .get(req.params.id);

  if (!submission) {
    return res.status(404).json({ message: "Submission not found" });
  }

  const results = db
    .prepare(
      `
        SELECT
          id,
          criterion_id,
          criterion_label,
          value_found,
          source_file,
          status,
          reason,
          admin_override
        FROM results
        WHERE submission_id = ?
        ORDER BY id ASC
      `
    )
    .all(req.params.id);

  return res.json({ ...submission, results });
});

router.patch("/results/:id/override", (req, res) => {
  const { override } = req.body;

  if (!["PASS", "FAIL"].includes(override)) {
    return res.status(400).json({ message: "override must be PASS or FAIL" });
  }

  const resultRow = db
    .prepare(
      `
        SELECT id, submission_id
        FROM results
        WHERE id = ?
      `
    )
    .get(req.params.id);

  if (!resultRow) {
    return res.status(404).json({ message: "Result not found" });
  }

  db.prepare(
    `
      UPDATE results
      SET admin_override = ?
      WHERE id = ?
    `
  ).run(override, req.params.id);

  const finalStatus = updateSubmissionFinalStatus(resultRow.submission_id);

  return res.json({
    submission_id: resultRow.submission_id,
    final_status: finalStatus,
  });
});

export default router;
