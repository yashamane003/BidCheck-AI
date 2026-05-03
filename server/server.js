import express from "express";
import cors from "cors";
import multer from "multer";
import path from "path";
import fs from "fs";

// Ensure uploads directory exists
const uploadDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir);
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + '-' + file.originalname);
  }
});

const upload = multer({ storage });

const app = express();
app.use(cors());

// POST /process endpoint
app.post(
  "/process",
  upload.fields([
    { name: "tender", maxCount: 1 },
    { name: "bidders", maxCount: 20 }
  ]),
  (req, res) => {
    try {
      const tenderFile = req.files["tender"]?.[0];
      const bidderFiles = req.files["bidders"] || [];

      if (!tenderFile) {
        return res.status(400).json({ message: "Missing 'tender' file." });
      }

      const tenderPath = path.relative(process.cwd(), tenderFile.path);
      const biddersPaths = bidderFiles.map(f => path.relative(process.cwd(), f.path));

      return res.json({
        tender: tenderPath,
        bidders: biddersPaths,
        message: "Files uploaded successfully"
      });
    } catch (err) {
      return res.status(500).json({ message: "Upload failed", error: err.message });
    }
  }
);

// Basic error handler
app.use((err, req, res, next) => {
  res.status(500).json({ message: "Server error", error: err.message });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
