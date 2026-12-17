import { useEffect, useRef, useState } from "react";
import {
  TALKING_TOM_PITCH,
  getSharedAudioCtx,
  pitchShiftBuffer,
} from "../utils/tangoVoiceDsp";

import { triggerKashakMode } from "../utils/tangoSecret";

const API_BASE = (import.meta.env.VITE_API_URL || "")
  .replace(/\/api\/?$/, "")
  .replace(/\/$/, "");

export default function TangoVoiceCollection({ isOpen, onClose }) {
  const [adminKey, setAdminKey] = useState(
    () => localStorage.getItem("tango_admin_key") || "",
  );
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [voices, setVoices] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [playingId, setPlayingId] = useState(null);
  const [playMode, setPlayMode] = useState("puppy");

  const activeAudioRef = useRef(null);
  const activeSourceRef = useRef(null);

  const stopPlayback = () => {
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current = null;
    }
    if (activeSourceRef.current) {
      try {
        activeSourceRef.current.stop();
      } catch {}
      activeSourceRef.current = null;
    }
    setPlayingId(null);
  };

  const fetchVoices = async (keyToUse) => {
    if (!keyToUse) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/tango-voices`, {
        headers: { "x-admin-key": keyToUse },
      });
      if (!res.ok) {
        setIsUnlocked(false);
        setError(
          res.status === 401
            ? "Invalid passcode"
            : `Server error (${res.status}) — check backend`,
        );
        setLoading(false);
        return;
      }
      const data = await res.json();
      localStorage.setItem("tango_admin_key", keyToUse);
      setVoices(data);
      setIsUnlocked(true);
    } catch {
      setError("Could not reach server");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && adminKey) {
      fetchVoices(adminKey);
    }
    if (!isOpen) {
      stopPlayback();
    }
  }, [isOpen]);

  const handlePlay = async (voice) => {
    if (playingId === voice._id) {
      stopPlayback();
      return;
    }
    stopPlayback();
    setPlayingId(voice._id);

    try {
      if (playMode === "original") {
        const audio = new Audio(voice.audioUrl);
        audio.crossOrigin = "anonymous";
        activeAudioRef.current = audio;
        audio.onended = () => setPlayingId(null);
        audio.onerror = () => setPlayingId(null);
        await audio.play();
      } else {
        const ctx = getSharedAudioCtx();
        const res = await fetch(voice.audioUrl);
        const arrayBuf = await res.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arrayBuf);
        const shifted = pitchShiftBuffer(ctx, decoded, TALKING_TOM_PITCH);

        const source = ctx.createBufferSource();
        source.buffer = shifted;
        source.connect(ctx.destination);
        activeSourceRef.current = source;
        source.onended = () => setPlayingId(null);
        source.start(0);
      }
    } catch {
      setPlayingId(null);
    }
  };

  const handleDelete = async (id) => {
    if (playingId === id) stopPlayback();
    try {
      const res = await fetch(`${API_BASE}/api/tango-voices/${id}`, {
        method: "DELETE",
        headers: { "x-admin-key": adminKey },
      });
      if (res.ok) {
        setVoices((prev) => prev.filter((v) => v._id !== id));
      }
    } catch {}
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
      <div className="w-full max-w-md bg-[#fbfaf8] border border-stone-200 rounded-2xl shadow-xl p-5 font-mono text-stone-800">
        <div className="flex items-center justify-between pb-3 border-b border-stone-200">
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-stone-900">
              Tango’s Learned Voices
            </h2>
            <p className="text-[11px] text-stone-500">
              {isUnlocked
                ? `${voices.length} recorded visitor clips`
                : "Private voice archive"}
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-xs px-2.5 py-1 rounded-md border border-stone-200 hover:bg-stone-100"
          >
            esc
          </button>
        </div>

        {!isUnlocked ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (adminKey.trim().toLowerCase() === "kashak") {
                setAdminKey("");
                setError("");
                onClose();
                setTimeout(() => triggerKashakMode(), 150);
                return;
              }
              fetchVoices(adminKey);
            }}
            className="mt-4 space-y-3"
          >
            <input
              type="password"
              value={adminKey}
              onChange={(e) => setAdminKey(e.target.value)}
              placeholder="Enter TANGO_ADMIN_KEY..."
              className="w-full px-3 py-2 text-xs bg-white border border-stone-300 rounded-lg focus:outline-none focus:border-stone-800"
            />
            {error && <p className="text-xs text-red-600">{error}</p>}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2 text-xs bg-stone-900 text-white rounded-lg hover:bg-stone-800 disabled:opacity-50"
            >
              {loading ? "Unlocking..." : "Open Voice Archive"}
            </button>
          </form>
        ) : (
          <div className="mt-3">
            <div className="flex items-center justify-between bg-stone-100 p-1 rounded-lg mb-3 text-[11px]">
              <button
                onClick={() => {
                  stopPlayback();
                  setPlayMode("puppy");
                }}
                className={`flex-1 py-1 rounded-md transition ${
                  playMode === "puppy"
                    ? "bg-white text-stone-900 shadow-xs font-medium"
                    : "text-stone-500"
                }`}
              >
                Tango Puppy Voice
              </button>
              <button
                onClick={() => {
                  stopPlayback();
                  setPlayMode("original");
                }}
                className={`flex-1 py-1 rounded-md transition ${
                  playMode === "original"
                    ? "bg-white text-stone-900 shadow-xs font-medium"
                    : "text-stone-500"
                }`}
              >
                Original Visitor
              </button>
            </div>

            <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
              {voices.length === 0 ? (
                <p className="text-xs text-stone-400 text-center py-8">
                  No voices collected yet. Long-press Tango’s ear to test!
                </p>
              ) : (
                voices.map((v) => {
                  const isPlaying = playingId === v._id;
                  return (
                    <div
                      key={v._id}
                      className="flex items-center justify-between px-3 py-2 bg-white border border-stone-200/80 rounded-xl"
                    >
                      <div className="flex items-center gap-2.5">
                        <button
                          onClick={() => handlePlay(v)}
                          className="w-7 h-7 flex items-center justify-center rounded-full bg-stone-900 text-white text-[10px] hover:bg-stone-700"
                        >
                          {isPlaying ? "■" : "▶"}
                        </button>
                        <div>
                          <div className="text-xs font-medium text-stone-800">
                            {new Date(v.createdAt).toLocaleDateString(
                              undefined,
                              {
                                month: "short",
                                day: "numeric",
                              },
                            )}{" "}
                            ·{" "}
                            {new Date(v.createdAt).toLocaleTimeString(
                              undefined,
                              {
                                hour: "2-digit",
                                minute: "2-digit",
                              },
                            )}
                          </div>
                          <div className="text-[10px] text-stone-400">
                            {v.duration}s · {v.deviceType}
                          </div>
                        </div>
                      </div>

                      <button
                        onClick={() => handleDelete(v._id)}
                        className="text-[11px] text-stone-400 hover:text-red-600 px-1.5"
                        title="Delete clip"
                      >
                        ✕
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
