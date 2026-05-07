import cors from "cors";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import "./env.js";
import { checkDatabaseConnection } from "./config/db.js";
import { initExtractionQueue } from "./queues/extractionQueue.js";
import "./workers/extractionWorker.js"; // Initialize extraction worker
import adminRoutes from "./routes/admin.js";
import authRoutes from "./routes/auth.js";
import submissionsRoutes from "./routes/submissions.js";
import tendersRoutes from "./routes/tenders.js";
import extractionsRoutes from "./routes/extractions.js";

const app = express();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const uploadsRoot = path.join(__dirname, "uploads");
const tenderUploads = path.join(uploadsRoot, "tenders");
const bidderUploads = path.join(uploadsRoot, "bidders");

[uploadsRoot, tenderUploads, bidderUploads].forEach((dirPath) => {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
});

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use("/uploads", express.static(uploadsRoot));

app.get("/api/health", async (_req, res) => {
  const dbStatus = await checkDatabaseConnection();

  res.json({
    ok: true,
    python_cmd: process.env.PYTHON_CMD,
    database: dbStatus,
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/tenders", tendersRoutes);
app.use("/api/submissions", submissionsRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/extractions", extractionsRoutes);

app.use((err, _req, res, _next) => {
  if (err?.name === "MulterError") {
    return res.status(400).json({ message: err.message });
  }

  return res.status(500).json({ message: err.message || "Server error" });
});

const port = Number(process.env.PORT || 5001);

async function startServer() {
  const dbStatus = await checkDatabaseConnection();

  if (dbStatus.connected) {
    console.log("Database connection: OK");
  } else {
    console.warn(`Database connection: FAILED - ${dbStatus.error}`);
  }

  // Initialize extraction queue
  initExtractionQueue();
  console.log("Extraction queue initialized");

  app.listen(port, () => {
    console.log(`Server running on port ${port}`);
  });
}

startServer();
