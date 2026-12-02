const mongoose = require("mongoose");

const bookSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    author: { type: String, required: true },
    coverUrl: { type: String, required: true },
    goodreadsUrl: { type: String, required: true },
    status: {
      type: String,
      enum: ["reading", "read", "shelved"],
      default: "read",
    },
    subStatus: {
      type: String,
      default: "",
    },
    rating: {
      type: Number,
      min: 0,
      max: 5,
      default: 0,
    },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Book", bookSchema);
