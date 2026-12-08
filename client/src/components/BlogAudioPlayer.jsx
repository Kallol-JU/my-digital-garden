import { useEffect, useRef, useState } from "react";

const API_BASE = (import.meta.env.VITE_API_URL || "")
  .replace(/\/api\/?$/, "")
  .replace(/\/$/, "");

export default function BlogAudioPlayer({
  variant = "desktop",
  title,
  subtitle,
  content,
}) {
  const [status, setStatus] = useState("idle"); // "idle" | "loading" | "playing" | "paused"
  const [progress, setProgress] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [isHovered, setIsHovered] = useState(false);

  const audioRef = useRef(null);
  const audioUrlRef = useRef(null);

  const wordCount = (content || "").trim().split(/\s+/).filter(Boolean).length;
  const estMinutes = Math.max(1, Math.round(wordCount / 150));

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
      }
      window.speechSynthesis?.cancel();
    };
  }, [title]);

  const startFallbackSpeech = () => {
    if (!window.speechSynthesis) {
      setStatus("idle");
      return;
    }
    window.speechSynthesis.cancel();

    const cleanText =
      `${title}. ${subtitle || ""}. ` +
      (content || "")
        .replace(
          /!\[([^\]]*)\]\([^)]+\)/g,
          " Now, there is a visual diagram right here on the screen—you'll have to look at it yourself! ",
        )
        .replace(/[#*`_>-]/g, " ");

    const utterance = new SpeechSynthesisUtterance(cleanText);
    const voices = window.speechSynthesis.getVoices();
    const deepVoice =
      voices.find((v) =>
        /Daniel|Andrew|Christopher|Guy|Google UK English Male/i.test(v.name),
      ) || voices.find((v) => /en/i.test(v.lang));

    if (deepVoice) utterance.voice = deepVoice;
    utterance.pitch = 0.88;
    utterance.rate = speed;

    utterance.onend = () => {
      setStatus("idle");
      setProgress(0);
    };

    window.speechSynthesis.speak(utterance);
    setStatus("playing");
  };

  const handleTogglePlay = async () => {
    if (status === "playing") {
      if (audioRef.current) audioRef.current.pause();
      else window.speechSynthesis?.pause();
      setStatus("paused");
      return;
    }

    if (status === "paused") {
      if (audioRef.current) await audioRef.current.play();
      else window.speechSynthesis?.resume();
      setStatus("playing");
      return;
    }

    if (audioRef.current) {
      audioRef.current.currentTime = 0;
      await audioRef.current.play();
      setStatus("playing");
      return;
    }

    setStatus("loading");
    try {
      const res = await fetch(`${API_BASE}/api/narrate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, subtitle, content }),
      });

      if (!res.ok) throw new Error("TTS endpoint unavailable");

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      audioUrlRef.current = url;

      const audio = new Audio(url);
      audio.playbackRate = speed;
      audioRef.current = audio;

      audio.ontimeupdate = () => {
        if (audio.duration) {
          setProgress((audio.currentTime / audio.duration) * 100);
        }
      };

      audio.onended = () => {
        setStatus("idle");
        setProgress(0);
      };

      await audio.play();
      setStatus("playing");
    } catch {
      startFallbackSpeech();
    }
  };

  const cycleSpeed = () => {
    const next = speed === 1 ? 1.25 : speed === 1.25 ? 1.5 : 1;
    setSpeed(next);
    if (audioRef.current) {
      audioRef.current.playbackRate = next;
    }
  };

  const stopAll = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    window.speechSynthesis?.cancel();
    setStatus("idle");
    setProgress(0);
  };

  const isActive = status === "playing" || status === "paused";

  if (variant === "desktop") {
    return (
      <div
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-sepia/30 bg-[#fbfaf8] hover:border-sepia transition-all duration-300 not-italic"
      >
        <button
          onClick={handleTogglePlay}
          disabled={status === "loading"}
          className="inline-flex items-center gap-1.5 text-xs text-sepia hover:text-ink cursor-pointer"
          aria-label="Listen to essay"
        >
          <span className="text-[11px]">
            {status === "loading" ? "…" : status === "playing" ? "❚❚" : "🔊"}
          </span>

          <span
            className={`overflow-hidden whitespace-nowrap italic transition-all duration-300 ${
              isHovered || isActive || status === "loading"
                ? "max-w-xs opacity-100 pr-0.5"
                : "max-w-0 opacity-0"
            }`}
          >
            {status === "loading"
              ? "Preparing voice..."
              : status === "playing"
                ? "Listening..."
                : status === "paused"
                  ? "Paused"
                  : `Listen (${estMinutes} min)`}
          </span>
        </button>

        {isActive && (
          <div className="inline-flex items-center gap-1.5 pl-1.5 border-l border-sepia/30 text-[10px] font-mono text-muted">
            <button
              onClick={cycleSpeed}
              className="hover:text-ink cursor-pointer"
              title="Playback speed"
            >
              {speed}x
            </button>
            <button
              onClick={stopAll}
              className="hover:text-ink cursor-pointer"
              title="Stop"
            >
              ✕
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <>
      {/* Mobile Top Pill (Always visible, zero hover required) */}
      <div className="flex sm:hidden justify-center mt-5 not-italic">
        <button
          onClick={handleTogglePlay}
          disabled={status === "loading"}
          className="w-full max-w-xs flex items-center justify-between px-4 py-2 rounded-full border border-sepia/35 bg-[#fbfaf8] active:scale-[0.99] transition shadow-2xs"
        >
          <div className="flex items-center gap-2.5">
            <span className="w-6 h-6 flex items-center justify-center rounded-full bg-ink text-[#fbfaf8] text-[10px]">
              {status === "loading" ? "…" : status === "playing" ? "❚❚" : "▶"}
            </span>
            <span className="text-xs italic text-ink">
              {status === "loading"
                ? "Preparing voice..."
                : status === "playing"
                  ? "Listening to note"
                  : status === "paused"
                    ? "Paused"
                    : `Listen to note · ${estMinutes} min`}
            </span>
          </div>
          <span className="text-xs text-sepia">
            {isActive ? `${Math.round(progress)}%` : "🔊"}
          </span>
        </button>
      </div>

      {/* Mobile Sticky Mini-Player while active */}
      {isActive && (
        <div className="fixed sm:hidden bottom-4 left-4 right-4 z-40 bg-ink text-[#fbfaf8] rounded-2xl px-4 py-3 shadow-xl border border-stone-700 not-italic">
          <div className="flex items-center justify-between gap-3">
            <button
              onClick={handleTogglePlay}
              className="w-8 h-8 shrink-0 flex items-center justify-center rounded-full bg-[#fbfaf8] text-ink text-xs font-bold"
            >
              {status === "playing" ? "❚❚" : "▶"}
            </button>
            <div className="min-w-0 flex-1 text-left">
              <p className="text-xs truncate">{title}</p>
              <div className="w-full h-1 bg-stone-700 rounded-full mt-1.5 overflow-hidden">
                <div
                  className="h-full bg-[#d4b483] transition-all duration-200"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
            <button
              onClick={cycleSpeed}
              className="text-[11px] font-mono px-2 py-1 rounded bg-stone-800 text-stone-200"
            >
              {speed}x
            </button>
            <button
              onClick={stopAll}
              className="text-xs text-stone-400 hover:text-white px-1"
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </>
  );
}
