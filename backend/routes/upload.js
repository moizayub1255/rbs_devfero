const router = require("express").Router();
const multer = require("multer");
const cloudinary = require("../config/cloudinary");
const { requireAuth } = require("../middleware/auth");
const path = require("path");

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
});
const allowedExtensions = new Set([".pdf", ".doc", ".docx", ".rar"]);
const allowedMimeTypes = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.rar",
  "application/x-rar-compressed",
  "application/octet-stream",
]);

router.use(requireAuth);

// POST /api/upload — form-data field "file"
router.post("/", upload.single("file"), async (req, res) => {
  if (!req.file) return res.status(400).json({ message: "No file uploaded" });
  const extension = path.extname(req.file.originalname).toLowerCase();
  const isImage = req.file.mimetype.startsWith("image/");
  if (
    !isImage &&
    (!allowedExtensions.has(extension) ||
      !allowedMimeTypes.has(req.file.mimetype))
  ) {
    return res
      .status(400)
      .json({
        message: "Only images, PDF, Word, and RAR files are supported.",
      });
  }
  try {
    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder: "business-portal", resource_type: isImage ? "image" : "raw" },
        (err, r) => (err ? reject(err) : resolve(r)),
      );
      stream.end(req.file.buffer);
    });
    res.json({ url: result.secure_url, fileName: req.file.originalname });
  } catch (err) {
    console.error(err);
    res
      .status(500)
      .json({
        message: "Upload failed. Check your Cloudinary credentials in .env",
      });
  }
});

// GET /api/upload/download — download a shared file with its original name
router.get("/download", async (req, res) => {
  const { url, name } = req.query;
  let remoteUrl;
  try {
    remoteUrl = new URL(url);
    if (
      remoteUrl.protocol !== "https:" ||
      !remoteUrl.hostname.endsWith(".cloudinary.com")
    ) {
      return res.status(400).json({ message: "Invalid file URL" });
    }
  } catch {
    return res.status(400).json({ message: "Invalid file URL" });
  }

  try {
    const response = await fetch(remoteUrl);
    if (!response.ok)
      return res
        .status(response.status)
        .json({ message: "File is unavailable" });
    const fileName = path.basename(String(name || "download"));
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${fileName.replace(/[\"\r\n]+/g, "")}"`,
    );
    res.setHeader(
      "Content-Type",
      response.headers.get("content-type") || "application/octet-stream",
    );
    const buffer = Buffer.from(await response.arrayBuffer());
    res.end(buffer);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Download failed" });
  }
});

module.exports = router;
