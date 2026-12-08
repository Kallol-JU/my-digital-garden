const express = require("express");
const { MsEdgeTTS, OUTPUT_FORMAT } = require("msedge-tts");

const router = express.Router();

// Witty lines injected whenever the narrator reaches an image/diagram
const IMAGE_CALLOUTS = [
  "Now, there is a diagram right here on the screen. I am not going to describe it for you—you will actually have to look at your screen for this one.",
  "Pause for a second and look at the visual right here. Trust me, it makes way more sense when you see it with your own eyes.",
  "I put a diagram right here to save us both a thousand words. Take a quick look at the screen before we move on.",
  "There is an image right here that I cannot read out loud—unless you want me to make beep-boop noises. Glance at the screen for a second.",
];

// Converts raw Markdown into a natural, storyteller-style spoken script
function buildSpokenScript(title, subtitle, markdown) {
  let imageIndex = 0;

  let clean = markdown
    // Replace markdown images ![alt](url) with a humorous callout
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, () => {
      const line = IMAGE_CALLOUTS[imageIndex % IMAGE_CALLOUTS.length];
      imageIndex++;
      return `\n\n${line}\n\n`;
    })
    // Remove code blocks with a brief spoken note
    .replace(
      /```[\s\S]*?```/g,
      "\nI've included a code snippet here on the page if you want to check the exact implementation.\n",
    )
    // Convert headings into natural spoken transitions
    .replace(/^###\s+(.+)$/gm, "\n\nNext, let's talk about $1.\n")
    .replace(/^##\s+(.+)$/gm, "\n\nMoving on to $1.\n")
    // Strip markdown links [text](url) -> text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    // Strip bold/italic/inline-code markers
    .replace(/[*_`>#-]+/g, " ")
    // Collapse extra whitespace
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  const intro = `${title}. ${subtitle ? subtitle + "." : ""} Written by Kallol Mukherjee.\n\n`;
  const outro = `\n\nThat wraps up this note. Thanks for listening.`;

  return intro + clean + outro;
}

router.post("/", async (req, res) => {
  try {
    const { title = "", subtitle = "", content = "" } = req.body;
    if (!content.trim()) {
      return res.status(400).json({ message: "No blog content provided" });
    }

    const script = buildSpokenScript(title, subtitle, content);

    const tts = new MsEdgeTTS();
    // Deep, warm, authoritative storytelling voice (also try "en-US-ChristopherNeural")
    await tts.setMetadata(
      "en-US-AndrewNeural",
      OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3,
    );

    const { audioStream } = tts.toStream(script);

    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader("Cache-Control", "public, max-age=86400");
    audioStream.pipe(res);
  } catch (err) {
    console.error("TTS generation error:", err);
    res.status(500).json({ message: "Failed to generate narration" });
  }
});

module.exports = router;
