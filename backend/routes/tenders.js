import express from "express";
import { create, deleteTender, getById, list } from "../controllers/tenderController.js";
import {
  extractUploadedTenderDetails,
  getExtractionStatus,
  approveTenderDetails,
} from "../controllers/extractionController.js";
import verifyToken from "../middleware/verifyToken.js";
import requireAdmin from "../middleware/requireAdmin.js";
import { attachTenderRelativePath, tenderUpload } from "../middleware/uploadTender.js";

const router = express.Router();

router.post(
  "/",
  verifyToken,
  requireAdmin,
  tenderUpload.single("file"),
  attachTenderRelativePath,
  create
);

router.post(
  "/extract",
  verifyToken,
  requireAdmin,
  tenderUpload.single("file"),
  extractUploadedTenderDetails
);

// Check extraction job status
router.get(
  "/extraction/status/:jobId",
  verifyToken,
  requireAdmin,
  getExtractionStatus
);

// Approve and save extracted details
router.post(
  "/:tenderId/approve-extraction",
  verifyToken,
  requireAdmin,
  approveTenderDetails
);

router.delete("/:id", verifyToken, requireAdmin, deleteTender);

router.get("/", verifyToken, list);

router.get("/:id", verifyToken, getById);

export default router;
