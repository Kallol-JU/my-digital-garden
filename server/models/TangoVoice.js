const mongoose = require("mongoose");

const tangoVoiceSchema = new mongoose.Schema(
  {
    audioUrl: { type: String, required: true },
    publicId: { type: String, required: true },
    duration: { type: Number, default: 0 },
    deviceType: {
      type: String,
      enum: ["mobile", "desktop"],
      default: "desktop",
    },
  },
  { timestamps: true },
);

module.exports = mongoose.model("TangoVoice", tangoVoiceSchema);
