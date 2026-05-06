import {
  getResultById,
  getSubmissionById,
  getTenderById,
  listResultsForSubmission,
  listSubmissionsForTender,
  updateResultOverride,
  updateSubmissionFinalStatus,
} from "../models/adminModel.js";

export async function listTenderSubmissions(req, res) {
  try {
    const tender = await getTenderById(req.params.id);

    if (!tender) {
      return res.status(404).json({ message: "Tender not found" });
    }

    const submissions = await listSubmissionsForTender(req.params.id);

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
  } catch (error) {
    return res.status(500).json({ message: error.message || "Server error" });
  }
}

export async function getSubmission(req, res) {
  try {
    const submission = await getSubmissionById(req.params.id);

    if (!submission) {
      return res.status(404).json({ message: "Submission not found" });
    }

    const results = await listResultsForSubmission(req.params.id);

    return res.json({ ...submission, results });
  } catch (error) {
    return res.status(500).json({ message: error.message || "Server error" });
  }
}

export async function overrideResult(req, res) {
  try {
    const { override } = req.body;

    if (!["PASS", "FAIL"].includes(override)) {
      return res.status(400).json({ message: "override must be PASS or FAIL" });
    }

    const resultRow = await getResultById(req.params.id);

    if (!resultRow) {
      return res.status(404).json({ message: "Result not found" });
    }

    await updateResultOverride(req.params.id, override);

    const finalStatus = await updateSubmissionFinalStatus(resultRow.submission_id);

    return res.json({
      submission_id: resultRow.submission_id,
      final_status: finalStatus,
    });
  } catch (error) {
    return res.status(500).json({ message: error.message || "Server error" });
  }
}
