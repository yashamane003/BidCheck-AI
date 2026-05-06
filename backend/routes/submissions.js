import express from "express";
import { create, listMine } from "../controllers/submissionController.js";
import verifyToken from "../middleware/verifyToken.js";
import { attachBidderRelativePath, bidderUpload } from "../middleware/uploadBidder.js";

const router = express.Router();

function requireBidder(req, res, next) {
  if (!req.user || req.user.role !== "bidder") {
    return res.status(403).json({ message: "Bidder access required" });
  }

  return next();
}

router.post(
  "/",
  verifyToken,
  requireBidder,
  bidderUpload.single("file"),
  attachBidderRelativePath,
  create
);

router.get("/mine", verifyToken, requireBidder, listMine);

export default router;
