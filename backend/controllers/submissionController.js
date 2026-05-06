import { getTenderById } from "../models/tenderModel.js";
import { createSubmission, listSubmissionsForUser } from "../models/submissionModel.js";

export async function create(req, res) {
  try {
    const { tender_id: tenderId } = req.body;

    if (!tenderId || !req.file) {
      return res.status(400).json({ message: "tender_id and file are required" });
    }

    const tender = await getTenderById(tenderId);

    if (!tender) {
      return res.status(404).json({ message: "Tender not found" });
    }

    const submission = await createSubmission({
      tenderId,
      userId: req.user.id,
      bidderFilePath: req.file.relativeFilePath,
    });

    return res.status(201).json({
      submission_id: submission.id,
      status: submission.final_status,
    });
  } catch (error) {
    return res.status(500).json({ message: error.message || "Server error" });
  }
}

export async function listMine(req, res) {
  try {
    const submissions = await listSubmissionsForUser(req.user.id);
    return res.json(submissions);
  } catch (error) {
    return res.status(500).json({ message: error.message || "Server error" });
  }
}
