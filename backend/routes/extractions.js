import express from "express";
import { extractTenderDetails, approveTenderDetails, getExtractionStatus } from "../controllers/extractionController.js";
import verifyToken from "../middleware/verifyToken.js";
import requireAdmin from "../middleware/requireAdmin.js";

const router = express.Router();

/**
 * POST /api/extractions/:tenderId/extract
 * Trigger extraction from uploaded tender document (async job)
 * Returns jobId for polling
 */
router.post("/:tenderId/extract", verifyToken, requireAdmin, extractTenderDetails);

/**
 * GET /api/extractions/job/:jobId
 * Check extraction job status and get results when ready
 */
router.get("/job/:jobId", verifyToken, requireAdmin, getExtractionStatus);

/**
 * POST /api/extractions/:tenderId/approve
 * Admin approves extracted details and saves to DB
 */
router.post("/:tenderId/approve", verifyToken, requireAdmin, approveTenderDetails);

export default router;
