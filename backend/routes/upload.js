const router = require("express").Router();
const multer = require("multer");
const cloudinary = require("../config/cloudinary");
const { requireAuth } = require("../middleware/auth");
const path = require("path");
const fs = require("fs");
const os = require("os");
const crypto = require("crypto");

const upload = multer({
  storage: multer.diskStorage({
    destination: os.tmpdir(),
    filename: (_req, file, callback) => {
      callback(
        null,
        `${crypto.randomUUID()}${path.extname(file.originalname)}`,
      );
    },
  }),
});
const allowedExtensions = new Set([".pdf", ".doc", ".docx", ".rar"]);

// POST /api/upload — form-data field "file"
router.post(
  "/",
  requireAuth,
  (req, res, next) => {
    upload.single("file")(req, res, (error) => {
      if (!error) return next();
      return res
        .status(400)
        .json({ message: "Could not read the uploaded file." });
    });
  },
  async (req, res) => {
    if (!req.file) return res.status(400).json({ message: "No file uploaded" });
    const extension = path.extname(req.file.originalname).toLowerCase();
    const isImage = req.file.mimetype.startsWith("image/");
    if (!isImage && !allowedExtensions.has(extension)) {
      return res.status(400).json({
        message: "Only images, PDF, Word, and RAR files are supported.",
      });
    }
    try {
      const safeFileName = path
        .basename(req.file.originalname)
        .replace(/[^a-zA-Z0-9._-]/g, "_");
      const result = await new Promise((resolve, reject) => {
        const uploadMethod = isImage
          ? cloudinary.uploader.upload_stream.bind(cloudinary.uploader)
          : cloudinary.uploader.upload_chunked_stream.bind(cloudinary.uploader);
        const stream = uploadMethod(
          {
            folder: "business-portal",
            resource_type: isImage ? "image" : "raw",
            ...(isImage ? {} : { chunk_size: 20 * 1024 * 1024 }),
            ...(isImage ? {} : { public_id: `${Date.now()}-${safeFileName}` }),
          },
          (err, r) => (err ? reject(err) : resolve(r)),
        );
        const fileStream = fs.createReadStream(req.file.path);
        fileStream.on("error", reject);
        fileStream.pipe(stream);
      });
      res.json({ url: result.secure_url, fileName: req.file.originalname });
    } catch (err) {
      console.error(err);
      res.status(500).json({
        message: "Upload failed. Check your Cloudinary credentials in .env",
      });
    } finally {
      await fs.promises.unlink(req.file.path).catch(() => {});
    }
  },
);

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
    const pathParts = remoteUrl.pathname.split("/");
    const uploadIndex = pathParts.indexOf("upload");
    const deliveryParts = pathParts.slice(uploadIndex + 1);
    if (/^v\d+$/.test(deliveryParts[0])) deliveryParts.shift();
    const publicPath = decodeURIComponent(deliveryParts.join("/"));
    const fileName = path.basename(String(name || "download"));
    const format = path.extname(fileName).slice(1).toLowerCase();
    const downloadUrl = cloudinary.utils.private_download_url(
      publicPath,
      format,
      {
        resource_type: "raw",
        type: "upload",
        attachment: true,
      },
    );
    const response = await fetch(downloadUrl);
    if (!response.ok)
      return res.status(502).json({ message: "File is unavailable" });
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
