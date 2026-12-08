require("dotenv").config({ path: require("path").join(__dirname, ".env") });
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const apiRoutes = require("./routes/api");
const tangoVoiceRoutes = require("./routes/tangoVoiceRoutes");
const narrateRoute = require("./routes/narrateRoute");

const app = express();

app.set("trust proxy", 1);
app.use(cors());
app.use(express.json());

app.use("/api/tango-voices", tangoVoiceRoutes);
app.use("/api", apiRoutes);
app.use("/api/narrate", narrateRoute);

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("Connected to MongoDB"))
  .catch((err) => console.error("MongoDB connection error:", err));

app.get("/", (req, res) => {
  res.send("working");
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => {
  console.log("listening");
});
