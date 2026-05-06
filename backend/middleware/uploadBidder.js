import multer from "multer";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const bidderUploadDir = path.join(__dirname, "..", "uploads", "bidders");

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, bidderUploadDir),
  filename: (_req, file, cb) => {
    const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  },
});

export const bidderUpload = multer({ storage });

export function attachBidderRelativePath(req, _res, next) {
  if (req.file) {
    req.file.relativeFilePath = path.join("uploads", "bidders", req.file.filename);
  }

  return next();
}
