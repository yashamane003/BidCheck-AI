import express from "express";
import { getSubmission, listTenderSubmissions, overrideResult } from "../controllers/adminController.js";
import verifyToken from "../middleware/verifyToken.js";
import requireAdmin from "../middleware/requireAdmin.js";

const router = express.Router();

router.use(verifyToken, requireAdmin);

router.get("/tenders/:id/submissions", listTenderSubmissions);

router.get("/submissions/:id", getSubmission);

router.patch("/results/:id/override", overrideResult);

export default router;
