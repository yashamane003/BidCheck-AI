import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { supabase } from "../config/db.js";
import { extractionQueue } from "../queues/extractionQueue.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Process extraction jobs from the queue
 */
extractionQueue.process(1, async (job) => {
  const { tenderId, filePath, filename, isTempFile, jobId, pageCount } = job.data;

  try {
    // Update job progress: 0%
    await job.progress(0);
    job.log(`Starting extraction for ${filename}`);

    // Run Python extraction with progress callback
    const pythonPath = path.join(__dirname, "../../ai/python/tender_parser.py");
    const extractedDetails = await runPythonExtraction(pythonPath, filePath, pageCount, (progress) => {
      job.progress(progress);
    });

    // Save extracted details to database (cache)
    await saveExtractionResult(tenderId, extractedDetails, "completed");

    // Update job progress: 100%
    await job.progress(100);
    job.log("Extraction completed successfully");

    return {
      status: "completed",
      extractedDetails,
      tenderId,
      jobId,
    };
  } catch (error) {
    job.log(`Error: ${error.message}`);
    console.error(`Extraction job ${job.id} failed:`, error);

    // Save error to database
    await saveExtractionResult(tenderId, { error: error.message }, "failed");

    throw error;
  } finally {
    // Clean up temp file if it was a temp upload
    if (isTempFile && filePath && fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
        job.log("Temp file cleaned up");
      } catch (err) {
        console.error("Failed to clean up temp file:", err);
      }
    }
  }
});

/**
 * Run Python extraction script with progress tracking
 */
function runPythonExtraction(pythonScript, filePath, pageCount = 0, onProgress = () => {}) {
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

    if (!pythonExecutable) {
      return reject(new Error("Python interpreter not found"));
    }

    const python = spawn(pythonExecutable, [pythonScript, filePath]);

    let stdout = "";
    let stderr = "";
    const startTime = Date.now();

    // Track progress based on elapsed time
    // OCR typically takes ~15 seconds for 18 pages, LLM takes ~30 seconds
    const progressInterval = setInterval(() => {
      const elapsed = Date.now() - startTime;
      let progress;

      if (elapsed < 15000) {
        // OCR phase: 0-70%
        progress = Math.min(70, Math.floor((elapsed / 15000) * 70));
      } else if (elapsed < 45000) {
        // LLM phase: 70-100%
        progress = Math.min(100, 70 + Math.floor(((elapsed - 15000) / 30000) * 30));
      } else {
        progress = 100;
      }

      onProgress(progress);
    }, 1000);

    python.stderr.on("data", (data) => {
      stderr += data.toString();
      console.error(`[Python] ${data.toString()}`);
    });

    python.stdout.on("data", (data) => {
      stdout += data.toString();
    });

    python.on("close", (code) => {
      clearInterval(progressInterval);
      onProgress(100);

      if (code !== 0) {
        return reject(new Error(`Python script failed with code ${code}: ${stderr}`));
      }

      try {
        const result = JSON.parse(stdout);
        resolve(result);
      } catch (parseError) {
        reject(new Error(`Failed to parse extraction result: ${parseError.message}`));
      }
    });

    python.on("error", (error) => {
      clearInterval(progressInterval);
      reject(new Error(`Failed to execute Python script: ${error.message}`));
    });
  });
}

/**
 * Save extraction result to Supabase
 */
async function saveExtractionResult(tenderId, details, status) {
  try {
    const { error } = await supabase.from("extraction_results").upsert(
      {
        tender_id: tenderId,
        status: status,
        extracted_details: details,
        updated_at: new Date().toISOString(),
      },
      {
        onConflict: "tender_id",
      }
    );

    if (error) {
      console.error("Failed to save extraction result:", error);
    }
  } catch (err) {
    console.error("Error saving extraction result:", err);
  }
}

export { runPythonExtraction };
