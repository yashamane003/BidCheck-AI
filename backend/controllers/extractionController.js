import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { supabase } from "../config/db.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Extract tender details from uploaded PDF using Python script
 */
export async function extractTenderDetails(req, res) {
  try {
    const { tenderId } = req.params;

    if (!tenderId) {
      return res.status(400).json({ message: "tenderId is required" });
    }

    // Get tender from DB
    const { data: tender, error: tenderError } = await supabase
      .from("tenders")
      .select("id, title, tender_file_path")
      .eq("id", tenderId)
      .single();

    if (tenderError || !tender) {
      return res.status(404).json({ message: "Tender not found" });
    }

    if (!tender.tender_file_path) {
      return res.status(400).json({ message: "Tender file not found" });
    }

    // Construct full file path
    const uploadDir = path.join(process.cwd(), "uploads", "tenders");
    const filePath = path.join(uploadDir, tender.tender_file_path);

    // Call Python extraction script
    const pythonPath = path.join(__dirname, "../..", "ai/python/tender_parser.py");
    const extractedDetails = await runPythonExtraction(pythonPath, filePath);

    return res.json({
      tenderId,
      tenderTitle: tender.title,
      extractedDetails,
      status: "preview", // Not yet saved
    });
  } catch (error) {
    console.error("Extraction error:", error);
    return res.status(500).json({ message: error.message || "Extraction failed" });
  }
}

/**
 * Approve and save extracted tender details to DB
 */
export async function approveTenderDetails(req, res) {
  try {
    const { tenderId } = req.params;
    const { criteria } = req.body;

    if (!tenderId || !criteria) {
      return res.status(400).json({ message: "tenderId and criteria are required" });
    }

    // Validate that criteria is a valid JSON object or array
    let criteriaJson = criteria;
    if (typeof criteria === "string") {
      try {
        criteriaJson = JSON.parse(criteria);
      } catch {
        return res.status(400).json({ message: "criteria must be valid JSON" });
      }
    }

    // Update tender with criteria
    const { data, error } = await supabase
      .from("tenders")
      .update({
        criteria_json: JSON.stringify(criteriaJson),
      })
      .eq("id", tenderId)
      .select("id, title, criteria_json, created_at")
      .single();

    if (error) {
      throw new Error(`Failed to update tender: ${error.message}`);
    }

    return res.json({
      message: "Tender details approved and saved",
      tender: data,
    });
  } catch (error) {
    console.error("Approval error:", error);
    return res.status(500).json({ message: error.message || "Approval failed" });
  }
}

/**
 * Extract details from an uploaded tender PDF before the tender is created.
 */
export async function extractUploadedTenderDetails(req, res) {
  try {
    if (!req.file?.path) {
      return res.status(400).json({ message: "tender file is required" });
    }

    const pythonPath = path.join(__dirname, "../..", "ai/python/tender_parser.py");
    const extractedDetails = await runPythonExtraction(pythonPath, req.file.path);

    return res.json({
      extractedDetails,
      status: "preview",
      file: {
        originalName: req.file.originalname,
        filename: req.file.filename,
      },
    });
  } catch (error) {
    console.error("Pre-create extraction error:", error);
    return res.status(500).json({ message: error.message || "Extraction failed" });
  } finally {
    if (req.file?.path && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
  }
}

/**
 * Helper: Run Python extraction script and return result
 */
function runPythonExtraction(pythonScript, filePath) {
  return new Promise((resolve, reject) => {
    const pythonCandidates = [
      path.join(__dirname, "../../.venv/bin/python"),
      path.join(__dirname, "../../ai/.venv/bin/python"),
      process.env.PYTHON_CMD,
      "python3",
    ].filter(Boolean);

    const pythonExecutable = pythonCandidates.find((candidate) => {
      if (candidate === "python3") {
        return true;
      }

      return fs.existsSync(candidate);
    });

    const python = spawn(pythonExecutable, [pythonScript, filePath]);

    let stdout = "";
    let stderr = "";

    python.stdout.on("data", (data) => {
      stdout += data.toString();
    });

    python.stderr.on("data", (data) => {
      stderr += data.toString();
    });

    python.on("close", (code) => {
      if (code !== 0) {
        return reject(new Error(`Python script failed: ${stderr}`));
      }

      try {
        const result = JSON.parse(stdout);
        resolve(result);
      } catch (parseError) {
        reject(new Error(`Failed to parse extraction result: ${parseError.message}`));
      }
    });

    python.on("error", (error) => {
      reject(new Error(`Failed to execute Python script: ${error.message}`));
    });
  });
}
