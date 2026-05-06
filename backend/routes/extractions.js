import express from "express";
import { extractTenderDetails, approveTenderDetails } from "../controllers/extractionController.js";
import verifyToken from "../middleware/verifyToken.js";
import requireAdmin from "../middleware/requireAdmin.js";

const router = express.Router();

/**
 * POST /api/extractions/:tenderId/extract
 * Trigger extraction from uploaded tender document
 * Returns preview of extracted details
 */
router.post("/:tenderId/extract", verifyToken, requireAdmin, extractTenderDetails);

/**
 * POST /api/extractions/:tenderId/approve
 * Admin approves extracted details and saves to DB
 */
router.post("/:tenderId/approve", verifyToken, requireAdmin, approveTenderDetails);

export default router;
