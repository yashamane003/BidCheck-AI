import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createTender, deleteTenderById, getTenderById, listTendersWithSubmissionCounts } from "../models/tenderModel.js";
import { parseCriteria } from "../models/common.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export async function create(req, res) {
  try {
    const { title, description, criteria_json } = req.body;

    if (!title || !req.file) {
      return res.status(400).json({ message: "title and file are required" });
    }

    const tender = await createTender({
      title,
      description,
      tenderFilePath: req.file.relativeFilePath,
      criteriaJson: criteria_json,
    });

    return res.status(201).json({ ...tender, criteria_json: parseCriteria(tender.criteria_json) });
  } catch (error) {
    return res.status(500).json({ message: error.message || "Server error" });
  }
}

export async function list(_req, res) {
  try {
    const tenders = await listTendersWithSubmissionCounts();
    return res.json(tenders);
  } catch (error) {
    return res.status(500).json({ message: error.message || "Server error" });
  }
}

export async function getById(req, res) {
  try {
    const tender = await getTenderById(req.params.id);

    if (!tender) {
      return res.status(404).json({ message: "Tender not found" });
    }

    return res.json({
      ...tender,
      criteria_json: parseCriteria(tender.criteria_json),
    });
  } catch (error) {
    return res.status(500).json({ message: error.message || "Server error" });
  }
}

export async function deleteTender(req, res) {
  try {
    const tender = await getTenderById(req.params.id);

    if (!tender) {
      return res.status(404).json({ message: "Tender not found" });
    }

    const deletedTender = await deleteTenderById(req.params.id);

    const filePath = deletedTender?.tender_file_path || tender.tender_file_path;
    if (filePath) {
      const absolutePath = path.join(process.cwd(), filePath);
      if (fs.existsSync(absolutePath)) {
        fs.unlinkSync(absolutePath);
      }
    }

    return res.json({ message: "Tender deleted successfully" });
  } catch (error) {
    return res.status(500).json({ message: error.message || "Server error" });
  }
}
