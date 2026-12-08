const express = require("express");
const multer = require("multer");
const cloudinary = require("cloudinary").v2;
const TangoVoice = require("../models/TangoVoice");

const router = express.Router();

// Ensure Cloudinary is configured if not already done in server.js
if (!cloudinary.config().cloud_name && process.env.CLOUDINARY_CLOUD_NAME) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2.5 * 1024 * 1024 },
});

const uploadTracker = new Map();
const rateLimitVoice = (req, res, next) => {
  const ip = req.ip || req.headers["x-forwarded-for"] || "unknown";
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const timestamps = (uploadTracker.get(ip) || []).filter(
    (t) => now - t < windowMs,
  );

  if (timestamps.length >= 8) {
    return res.status(429).json({ message: "Too many voice clips." });
  }
  timestamps.push(now);
  uploadTracker.set(ip, timestamps);
  next();
};

const verifyAdminKey = (req, res, next) => {
  const key = req.headers["x-admin-key"] || req.query.key;
  if (!process.env.TANGO_ADMIN_KEY || key !== process.env.TANGO_ADMIN_KEY) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  next();
};

router.post("/", rateLimitVoice, upload.single("audio"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "No audio file provided" });
    }

    const duration = Number(req.body.duration) || 0;
    if (duration > 12) {
      return res.status(400).json({ message: "Audio clip too long" });
    }

    const ua = req.headers["user-agent"] || "";
    const deviceType = /Mobi|Android|iPhone|iPad/i.test(ua)
      ? "mobile"
      : "desktop";

    const uploadResult = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: "tango_learned_voices",
          resource_type: "video",
          format: "mp3",
        },
        (error, result) => {
          if (error) reject(error);
          else resolve(result);
        },
      );
      stream.end(req.file.buffer);
    });

    const saved = await TangoVoice.create({
      audioUrl: uploadResult.secure_url,
      publicId: uploadResult.public_id,
      duration: Number(duration.toFixed(1)),
      deviceType,
    });

    res.status(201).json(saved);
  } catch (err) {
    console.error("Error saving Tango voice:", err);
    res.status(500).json({ message: "Failed to save voice clip" });
  }
});

router.get("/", verifyAdminKey, async (req, res) => {
  try {
    const voices = await TangoVoice.find().sort({ createdAt: -1 }).limit(100);
    res.json(voices);
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch voices" });
  }
});

router.delete("/:id", verifyAdminKey, async (req, res) => {
  try {
    const voice = await TangoVoice.findById(req.params.id);
    if (!voice) return res.status(404).json({ message: "Not found" });

    await cloudinary.uploader.destroy(voice.publicId, {
      resource_type: "video",
    });
    await voice.deleteOne();

    res.json({ message: "Deleted" });
  } catch (err) {
    res.status(500).json({ message: "Failed to delete voice" });
  }
});

module.exports = router;
