import { Router } from "express";
import multer from "multer";
import path from "path";
import crypto from "crypto";
import { requireAuth } from "../middlewares/authMiddleware";

const router = Router();
router.use(requireAuth);

function decodeOriginalName(raw: string): string {
  try {
    return Buffer.from(raw, "latin1").toString("utf8");
  } catch {
    return raw;
  }
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, path.join(process.cwd(), "uploads"));
  },
  filename: (_req, file, cb) => {
    const originalName = decodeOriginalName(file.originalname);
    const ext = path.extname(originalName);
    const unique = crypto.randomUUID();
    cb(null, `${unique}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB
});

router.post("/", upload.single("file"), (req, res) => {
  if (!req.file) return res.status(400).json({ error: "No file provided" });

  const fileUrl = `/api/uploads/${req.file.filename}`;
  return res.json({
    fileUrl,
    fileName: decodeOriginalName(req.file.originalname),
    fileSize: req.file.size,
  });
});

export default router;
