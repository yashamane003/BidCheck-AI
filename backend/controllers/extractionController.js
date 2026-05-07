import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { supabase } from "../config/db.js";
import { extractionQueue, isQueueAvailable } from "../queues/extractionQueue.js";
import { runPythonExtraction } from "../workers/extractionWorker.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Extract tender details from uploaded PDF using async job queue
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

    if (!isQueueAvailable) {
      const pythonPath = path.join(process.cwd(), "../ai/python/tender_parser.py");
      const extractedDetails = await runPythonExtraction(pythonPath, filePath, 0);

      return res.json({
        message: "Extraction completed",
        jobId: null,
        tenderId,
        tenderTitle: tender.title,
        status: "completed",
        extractedDetails,
      });
    }

    // Queue extraction job instead of running sync
    const job = await extractionQueue.add(
      {
        tenderId,
        filePath,
        filename: tender.tender_file_path,
        isTempFile: false,
      },
      {
        jobId: `tender-${tenderId}`,
      }
    );

    return res.json({
      message: "Extraction started",
      jobId: job.id,
      tenderId,
      tenderTitle: tender.title,
      status: "processing",
    });
  } catch (error) {
    console.error("Extraction error:", error);
    return res.status(500).json({ message: error.message || "Extraction failed" });
  }
}

/**
 * Check extraction job status and get results when ready
 */
export async function getExtractionStatus(req, res) {
  try {
    if (!isQueueAvailable) {
      return res.status(503).json({
        jobId: req.params.jobId,
        status: "unavailable",
        message: "Redis queue is unavailable; extraction runs synchronously in fallback mode.",
      });
    }

    const { jobId } = req.params;

    if (!jobId) {
      return res.status(400).json({ message: "jobId is required" });
    }

    // Get job from queue
    const job = await extractionQueue.getJob(jobId);

    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }

    const state = await job.getState();
    const progress = job._progress;
    const logs = job.logs || [];

    // If job is completed, get the result from database
    if (state === "completed") {
      const jobData = job.data;
      const { data: result, error } = await supabase
        .from("extraction_results")
        .select("*")
        .eq("tender_id", jobData.tenderId)
        .single();

      if (error || !result) {
        return res.json({
          jobId,
          status: "completed",
          progress: 100,
          message: "Job completed but result not found",
        });
      }

      return res.json({
        jobId,
        status: "completed",
        progress: 100,
        extractedDetails: result.extracted_details,
        extractionId: jobData.tenderId,
      });
    }

    // If job failed, return error
    if (state === "failed") {
      const failedReason = job.failedReason || "Unknown error";
      return res.json({
        jobId,
        status: "failed",
        progress: progress || 0,
        error: failedReason,
      });
    }

    // Job is still processing
    return res.json({
      jobId,
      status: "processing",
      progress: progress || 0,
      logs: logs.slice(-5), // Return last 5 logs
    });
  } catch (error) {
    console.error("Status check error:", error);
    return res.status(500).json({ message: error.message || "Status check failed" });
  }
}

/**
 * Approve extracted tender details and save criteria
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
 * Extract details from an uploaded tender PDF before the tender is created (async).
 */
export async function extractUploadedTenderDetails(req, res) {
  try {
    if (!req.file?.path) {
      return res.status(400).json({ message: "tender file is required" });
    }

    // Create a temporary tender ID for tracking this extraction
    const tempTenderId = `temp-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    if (!isQueueAvailable) {
      const pythonPath = path.join(process.cwd(), "../ai/python/tender_parser.py");
      const extractedDetails = await runPythonExtraction(pythonPath, req.file.path, 0);

      if (req.file?.path && fs.existsSync(req.file.path)) {
        try {
          fs.unlinkSync(req.file.path);
        } catch (err) {
          console.error("Failed to clean up temp file:", err);
        }
      }

      return res.json({
        message: "Extraction completed",
        jobId: null,
        extractionId: tempTenderId,
        status: "completed",
        file: {
          originalName: req.file.originalname,
          filename: req.file.filename,
        },
        extractedDetails,
      });
    }

    // Queue extraction job
    const job = await extractionQueue.add(
      {
        tenderId: tempTenderId,
        filePath: req.file.path,
        filename: req.file.originalname,
        isTempFile: true,
      },
      {
        jobId: `extraction-${tempTenderId}`,
      }
    );

    return res.json({
      message: "Extraction started",
      jobId: job.id,
      extractionId: tempTenderId,
      status: "processing",
      file: {
        originalName: req.file.originalname,
        filename: req.file.filename,
      },
    });
  } catch (error) {
    console.error("Pre-create extraction error:", error);
    // Clean up temp file on error
    if (req.file?.path && fs.existsSync(req.file.path)) {
      try {
        fs.unlinkSync(req.file.path);
      } catch (err) {
        console.error("Failed to clean up temp file:", err);
      }
    }
    return res.status(500).json({ message: error.message || "Extraction failed" });
  }
}

// Python extraction logic moved to workers/extractionWorker.js
