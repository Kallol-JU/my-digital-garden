import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  TALKING_TOM_PITCH,
  getSharedAudioCtx,
  pitchShiftBuffer,
} from "../utils/tangoVoiceDsp";
import { listenForKashak } from "../utils/tangoSecret";
import { TANGO_INTRO_SLIDES, TANGO_PROMPTS } from "../data/tangoPrompts";

const API_BASE = (import.meta.env.VITE_API_URL || "")
  .replace(/\/api\/?$/, "")
  .replace(/\/$/, "");

// Warm, chesty Golden Retriever vocalization ("boof-ruff!" / gentle protest / happy yip)
function playRetrieverVoice(type = "protest") {
  try {
    const ctx = getSharedAudioCtx();
    if (!ctx) return;

    const now = ctx.currentTime;

    const triggerSyllable = (
      startTime,
      duration,
      startFreq,
      peakFreq,
      endFreq,
      vol,
    ) => {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc1.type = "sawtooth";
      osc2.type = "triangle";

      osc1.frequency.setValueAtTime(startFreq, startTime);
      osc1.frequency.exponentialRampToValueAtTime(
        peakFreq,
        startTime + duration * 0.35,
      );
      osc1.frequency.exponentialRampToValueAtTime(
        endFreq,
        startTime + duration,
      );

      osc2.frequency.setValueAtTime(startFreq * 0.5, startTime);
      osc2.frequency.exponentialRampToValueAtTime(
        peakFreq * 0.5,
        startTime + duration * 0.35,
      );
      osc2.frequency.exponentialRampToValueAtTime(
        endFreq * 0.5,
        startTime + duration,
      );

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(420, startTime);
      filter.frequency.exponentialRampToValueAtTime(
        780,
        startTime + duration * 0.3,
      );
      filter.frequency.exponentialRampToValueAtTime(260, startTime + duration);
      filter.Q.value = 2.4;

      gain.gain.setValueAtTime(0.001, startTime);
      gain.gain.linearRampToValueAtTime(vol, startTime + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(startTime);
      osc2.start(startTime);
      osc1.stop(startTime + duration + 0.02);
      osc2.stop(startTime + duration + 0.02);
    };

    if (type === "protest") {
      triggerSyllable(now, 0.14, 175, 255, 145, 0.22);
      triggerSyllable(now + 0.17, 0.22, 160, 210, 115, 0.17);
    } else if (type === "end-yip") {
      triggerSyllable(now, 0.12, 220, 320, 180, 0.16);
    } else if (type === "welcome") {
      triggerSyllable(now, 0.13, 210, 310, 190, 0.18);
      triggerSyllable(now + 0.16, 0.16, 230, 340, 200, 0.2);
    } else {
      triggerSyllable(now, 0.15, 195, 290, 165, 0.2);
    }
  } catch {
    // Ignore if audio is blocked before interaction
  }
}

// Typing pace when there is no audible audio to sync with (about 240ms a word)
const MS_PER_CHAR = 45;

// Pixel-style 2px border with notched corners
const PIXEL_BORDER = {
  boxShadow: "0 -2px #222, 0 2px #222, -2px 0 #222, 2px 0 #222",
};

const KASHAK_CLIP = {
  audio: "/audio/tango/kashak.mp3",
  text: "Oh, hi love! How are you doing? — Sorry, main nahi, akshay ne bolne bola.",
};

// Solid dark action button/link style (inline so Tailwind purging can never hide them)
const DARK_BTN_STYLE = {
  backgroundColor: "#222",
  color: "#fbfaf8",
  border: "1px solid #222",
  padding: "4px 10px",
  fontSize: "11px",
  lineHeight: "1.2",
  textDecoration: "none",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
};

const NAV_BTN_STYLE = {
  width: 24,
  height: 24,
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: "12px",
  lineHeight: 1,
  cursor: "pointer",
  border: "1px solid #222",
};

// Thought bubbles around Tango, in the same order as TANGO_PROMPTS.
// `dots` places the two little squares that trail towards him.
const BUBBLE_SPOTS = [
  { box: { left: 6, top: 4 }, dots: "right" }, // Resume?
  { box: { left: 2, top: 104 }, dots: "right" }, // Best project?
  { box: { right: 6, top: 0 }, dots: "left" }, // Available?
  { box: { right: 2, top: 104 }, dots: "left" }, // Contact?
];

// Fire-and-forget background upload so Tango's reply has zero latency
function uploadVoiceInBackground(blob, durationSec) {
  try {
    const formData = new FormData();
    formData.append("audio", blob, `tango-voice-${Date.now()}.webm`);
    formData.append("duration", String(durationSec));

    fetch(`${API_BASE}/api/tango-voices`, {
      method: "POST",
      body: formData,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Silent failure so visitor UX is never interrupted
  }
}

export default function InteractiveRobot({ onOpenVoiceCollection }) {
  const mountRef = useRef(null);
  const isHoveredRef = useRef(false);
  const triggerTrickRef = useRef(null);
  const audioCacheRef = useRef({});
  const currentAudioRef = useRef(null);
  const isSpeakingClipRef = useRef(false);

  const [hasStarted, setHasStarted] = useState(false);
  const [askedIds, setAskedIds] = useState([]);
  const [kashakMode, setKashakMode] = useState(false);
  const [welcomeNote, setWelcomeNote] = useState("hi Kashak");
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  // Voice intro slides & curated Q&A bubble state
  const [isDialogueOpen, setIsDialogueOpen] = useState(false);
  const [activeCard, setActiveCard] = useState(null); // { mode: "intro" | "prompt" | "kashak", index?: number, prompt?: object, text?: string }

  // Mute toggle and word-by-word caption
  const [isMuted, setIsMuted] = useState(false);
  const [typedCount, setTypedCount] = useState(0);
  const isMutedRef = useRef(false);
  const captionStopRef = useRef(() => {});
  const captionSkipRef = useRef(() => {});

  // Preload all static audio clips once on mount for zero-latency playback
  useEffect(() => {
    const cache = {};
    const urls = [
      ...TANGO_INTRO_SLIDES.map((s) => s.audio),
      ...TANGO_PROMPTS.map((p) => p.audio),
      KASHAK_CLIP.audio,
    ];

    urls.forEach((src) => {
      const audio = new Audio(src);
      audio.preload = "auto";
      cache[src] = audio;
    });

    audioCacheRef.current = cache;

    return () => {
      captionStopRef.current();
      if (currentAudioRef.current) {
        currentAudioRef.current.pause();
        currentAudioRef.current.currentTime = 0;
        currentAudioRef.current = null;
      }
      isSpeakingClipRef.current = false;
    };
  }, []);

  // Types the line in step with the audio; uses a timer if muted, blocked or loading
  const startCaption = (audio, line) => {
    const total = Array.from(line ?? "").length;
    let progress = 0; // measured in characters, never goes backwards
    let last = performance.now();
    let frameId = 0;
    setTypedCount(0);

    const finish = () => {
      cancelAnimationFrame(frameId);
      progress = total;
      setTypedCount(total);
    };
    // A muted clip ending shouldn't cut the typing effect short
    const onEnded = () => {
      if (!isMutedRef.current) finish();
    };

    const tick = (now) => {
      const dt = Math.max(0, now - last);
      last = now;
      const canSync =
        audio &&
        !isMutedRef.current &&
        !audio.paused &&
        audio.currentTime > 0 &&
        Number.isFinite(audio.duration) &&
        audio.duration > 0;

      progress = canSync
        ? Math.max(
            progress,
            Math.min(1, audio.currentTime / audio.duration) * total,
          )
        : progress + dt / MS_PER_CHAR;

      setTypedCount(Math.min(total, Math.ceil(progress)));
      if (progress < total) frameId = requestAnimationFrame(tick);
    };

    audio?.addEventListener("ended", onEnded);
    frameId = requestAnimationFrame(tick);

    captionSkipRef.current = finish;
    captionStopRef.current = () => {
      cancelAnimationFrame(frameId);
      audio?.removeEventListener("ended", onEnded);
    };
  };

  const toggleMute = () => {
    isMutedRef.current = !isMutedRef.current;
    if (currentAudioRef.current) {
      currentAudioRef.current.muted = isMutedRef.current;
    }
    setIsMuted(isMutedRef.current);
  };

  const stopVoiceClip = () => {
    captionStopRef.current();
    if (currentAudioRef.current) {
      currentAudioRef.current.pause();
      currentAudioRef.current.currentTime = 0;
      currentAudioRef.current = null;
    }
    isSpeakingClipRef.current = false;
  };

  const playVoiceClip = (src, line) => {
    stopVoiceClip();
    if (!src) {
      startCaption(null, line);
      return;
    }

    let audio = null;
    try {
      audio = audioCacheRef.current[src] || new Audio(src);
      audio.muted = isMutedRef.current;
      audio.currentTime = 0;
      currentAudioRef.current = audio;
      isSpeakingClipRef.current = true;

      audio.onended = () => {
        if (currentAudioRef.current === audio) {
          currentAudioRef.current = null;
          isSpeakingClipRef.current = false;
        }
      };
      audio.onerror = () => {
        if (currentAudioRef.current === audio) {
          currentAudioRef.current = null;
          isSpeakingClipRef.current = false;
        }
      };

      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {
          isSpeakingClipRef.current = false;
        });
      }
    } catch {
      isSpeakingClipRef.current = false;
    }

    startCaption(audio, line);
  };

  const openIntroSlide = (index = 0) => {
    const slide = TANGO_INTRO_SLIDES[index];
    if (!slide) return;
    setHasStarted(true);
    setIsDialogueOpen(true);
    setActiveCard({ mode: "intro", index });
    playVoiceClip(slide.audio, slide.text);
  };

  const openPrompt = (prompt) => {
    if (!prompt) return;
    setHasStarted(true);
    setAskedIds((ids) => (ids.includes(prompt.id) ? ids : [...ids, prompt.id]));
    setIsDialogueOpen(true);
    setActiveCard({ mode: "prompt", prompt });
    playVoiceClip(prompt.audio, prompt.text);
  };

  const closeDialogue = () => {
    stopVoiceClip();
    setIsDialogueOpen(false);
    setActiveCard(null);
    setHasStarted(false);
    setAskedIds([]);
    setTypedCount(0);
  };

  const handleTangoIntroClickRef = useRef(null);
  handleTangoIntroClickRef.current = () => {
    if (!isDialogueOpen || activeCard?.mode !== "intro") {
      openIntroSlide(0);
    } else if (activeCard.index < TANGO_INTRO_SLIDES.length - 1) {
      openIntroSlide(activeCard.index + 1);
    } else {
      openIntroSlide(0);
    }
  };

  const playKashakGreetingRef = useRef(null);
  playKashakGreetingRef.current = () => {
    setIsDialogueOpen(true);
    setActiveCard({ mode: "kashak", text: KASHAK_CLIP.text });
    playVoiceClip(KASHAK_CLIP.audio, KASHAK_CLIP.text);
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 230;
    const height = container.clientHeight || 230;

    // Scene & Camera
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 100);
    camera.position.set(0, 0.55, 6.6);
    camera.lookAt(0, -0.1, 0);

    // High-DPI Renderer with safe WebGL fallback
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch (err) {
      console.warn("WebGL unavailable, hiding 3D Tango:", err);
      setWebglUnavailable(true);
      return;
    }

    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    // Studio Environment Lighting
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04,
    ).texture;
    scene.environment = envTexture;
    scene.environmentIntensity = 0.65;

    const keyLight = new THREE.DirectionalLight(0xfffdf8, 1.45);
    keyLight.position.set(4, 7, 6);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xf2ebe1, 0.75);
    fillLight.position.set(-5, 3, 4);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffffff, 0.85);
    rimLight.position.set(-2, 5, -6);
    scene.add(rimLight);

    // --- MATERIALS ---
    const creamShellMat = new THREE.MeshStandardMaterial({
      color: 0xf5f2eb,
      roughness: 0.36,
      metalness: 0.04,
    });

    const creamTrimMat = new THREE.MeshStandardMaterial({
      color: 0xe5dfd3,
      roughness: 0.44,
      metalness: 0.05,
    });

    const servoBodyMat = new THREE.MeshStandardMaterial({
      color: 0x1b1b1d,
      roughness: 0.32,
      metalness: 0.25,
    });

    const visorGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x111113,
      roughness: 0.12,
      metalness: 0.1,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
    });

    const silverBoltMat = new THREE.MeshStandardMaterial({
      color: 0xc9c6bf,
      roughness: 0.25,
      metalness: 0.85,
    });

    const eyeGlowMat = new THREE.MeshBasicMaterial({
      color: 0xfaf8f5,
    });

    const treatMat = new THREE.MeshStandardMaterial({
      color: 0x8c6d46,
      roughness: 0.5,
      metalness: 0.05,
    });

    const makeRoundedPart = (w, h, d, radius, mat) => {
      const geo = new RoundedBoxGeometry(w, h, d, 4, radius);
      return new THREE.Mesh(geo, mat);
    };

    const makeServoHorn = (radius = 0.095) => {
      const group = new THREE.Group();
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(radius, radius, 0.04, 20),
        creamTrimMat,
      );
      disc.rotation.z = Math.PI / 2;
      group.add(disc);

      const centerBolt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.026, 0.026, 0.05, 12),
        silverBoltMat,
      );
      centerBolt.rotation.z = Math.PI / 2;
      group.add(centerBolt);
      return group;
    };

    // Root Dog Group
    const tango = new THREE.Group();
    tango.rotation.y = 0.62;
    scene.add(tango);

    // Soft Ground Contact Shadow
    const shadowCanvas = document.createElement("canvas");
    shadowCanvas.width = 128;
    shadowCanvas.height = 128;
    const sCtx = shadowCanvas.getContext("2d");
    const grad = sCtx.createRadialGradient(64, 64, 10, 64, 64, 60);
    grad.addColorStop(0, "rgba(28, 25, 23, 0.22)");
    grad.addColorStop(0.55, "rgba(28, 25, 23, 0.08)");
    grad.addColorStop(1, "rgba(28, 25, 23, 0)");
    sCtx.fillStyle = grad;
    sCtx.fillRect(0, 0, 128, 128);

    const groundShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 1.9),
      new THREE.MeshBasicMaterial({
        map: new THREE.CanvasTexture(shadowCanvas),
        transparent: true,
        depthWrite: false,
      }),
    );
    groundShadow.rotation.x = -Math.PI / 2;
    groundShadow.position.set(0, -1.06, 0);
    scene.add(groundShadow);

    // --- 1. TORSO CHASSIS ---
    const torsoGroup = new THREE.Group();
    torsoGroup.position.set(0, -0.05, 0);
    tango.add(torsoGroup);

    const torsoShell = makeRoundedPart(1.04, 0.72, 1.72, 0.14, creamShellMat);
    torsoGroup.add(torsoShell);

    const spinePlate = makeRoundedPart(0.76, 0.06, 1.38, 0.025, creamTrimMat);
    spinePlate.position.set(0, 0.36, -0.02);
    torsoGroup.add(spinePlate);

    const spineCore = makeRoundedPart(0.32, 0.07, 0.85, 0.02, servoBodyMat);
    spineCore.position.set(0, 0.365, -0.04);
    torsoGroup.add(spineCore);

    const chestPlate = makeRoundedPart(0.84, 0.52, 0.12, 0.06, creamTrimMat);
    chestPlate.position.set(0, -0.02, 0.84);
    torsoGroup.add(chestPlate);

    // --- 2. ARTICULATED TAIL ---
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.24, -0.84);
    tailPivot.rotation.x = -0.55;
    torsoGroup.add(tailPivot);

    const tailServo = makeRoundedPart(0.22, 0.22, 0.24, 0.04, servoBodyMat);
    tailPivot.add(tailServo);

    const tailTip = makeRoundedPart(0.14, 0.44, 0.14, 0.05, creamShellMat);
    tailTip.position.set(0, 0.28, -0.04);
    tailTip.rotation.x = -0.2;
    tailPivot.add(tailTip);

    // --- 3. NECK & PUPPY HEAD ASSEMBLY ---
    const neckServo = makeRoundedPart(0.44, 0.36, 0.42, 0.06, servoBodyMat);
    neckServo.position.set(0, 0.36, 0.68);
    neckServo.rotation.x = 0.25;
    torsoGroup.add(neckServo);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.76, 0.86);
    torsoGroup.add(headGroup);

    const headShell = makeRoundedPart(1.16, 0.88, 0.96, 0.16, creamShellMat);
    headGroup.add(headShell);

    const visorBezel = makeRoundedPart(0.92, 0.54, 0.07, 0.08, creamTrimMat);
    visorBezel.position.set(0, 0.06, 0.46);
    headGroup.add(visorBezel);

    const visorScreen = makeRoundedPart(0.84, 0.46, 0.06, 0.065, visorGlassMat);
    visorScreen.position.set(0, 0.06, 0.482);
    headGroup.add(visorScreen);

    // Eyes Group
    const eyesGroup = new THREE.Group();
    eyesGroup.position.set(0, 0.07, 0.515);
    headGroup.add(eyesGroup);

    const leftEye = makeRoundedPart(0.105, 0.2, 0.02, 0.04, eyeGlowMat);
    leftEye.position.set(-0.17, 0, 0);
    eyesGroup.add(leftEye);

    const rightEye = makeRoundedPart(0.105, 0.2, 0.02, 0.04, eyeGlowMat);
    rightEye.position.set(0.17, 0, 0);
    eyesGroup.add(rightEye);

    const makeHappyEye = (xPos) => {
      const arch = new THREE.Group();
      arch.position.set(xPos, 0.02, 0.002);
      arch.visible = false;

      const leftBar = makeRoundedPart(0.095, 0.032, 0.02, 0.012, eyeGlowMat);
      leftBar.position.set(-0.032, 0, 0);
      leftBar.rotation.z = 0.52;
      arch.add(leftBar);

      const rightBar = makeRoundedPart(0.095, 0.032, 0.02, 0.012, eyeGlowMat);
      rightBar.position.set(0.032, 0, 0);
      rightBar.rotation.z = -0.52;
      arch.add(rightBar);
      return arch;
    };

    const leftHappyEye = makeHappyEye(-0.17);
    const rightHappyEye = makeHappyEye(0.17);
    eyesGroup.add(leftHappyEye);
    eyesGroup.add(rightHappyEye);

    const makeProtestEye = (xPos, side) => {
      const squint = new THREE.Group();
      squint.position.set(xPos, 0.0, 0.002);
      squint.visible = false;

      const topBar = makeRoundedPart(0.11, 0.03, 0.02, 0.012, eyeGlowMat);
      topBar.position.set(0, 0.026, 0);
      topBar.rotation.z = side * -0.45;
      squint.add(topBar);

      const botBar = makeRoundedPart(0.11, 0.03, 0.02, 0.012, eyeGlowMat);
      botBar.position.set(0, -0.026, 0);
      botBar.rotation.z = side * 0.45;
      squint.add(botBar);
      return squint;
    };

    const leftProtestEye = makeProtestEye(-0.17, -1);
    const rightProtestEye = makeProtestEye(0.17, 1);
    eyesGroup.add(leftProtestEye);
    eyesGroup.add(rightProtestEye);

    // Snout & Nose
    const snout = makeRoundedPart(0.48, 0.26, 0.26, 0.08, creamShellMat);
    snout.position.set(0, -0.24, 0.52);
    headGroup.add(snout);

    const nose = makeRoundedPart(0.18, 0.11, 0.08, 0.04, servoBodyMat);
    nose.position.set(0, -0.17, 0.64);
    headGroup.add(nose);

    // Hinged Mechanical Dog Ears
    const buildEar = (side) => {
      const earPivot = new THREE.Group();
      earPivot.position.set(side * 0.6, 0.24, 0.02);

      const earJoint = makeRoundedPart(0.12, 0.2, 0.2, 0.03, servoBodyMat);
      earPivot.add(earJoint);

      const horn = makeServoHorn(0.065);
      horn.position.set(side * 0.065, 0, 0);
      earPivot.add(horn);

      const earFlap = makeRoundedPart(0.11, 0.52, 0.34, 0.045, creamShellMat);
      earFlap.position.set(side * 0.06, -0.22, 0.02);
      earFlap.rotation.z = side * -0.14;
      earPivot.add(earFlap);

      const touchHitbox = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.75, 0.6),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      touchHitbox.position.set(side * 0.08, -0.18, 0.02);
      earPivot.add(touchHitbox);

      return earPivot;
    };

    const leftEarPivot = buildEar(-1);
    const rightEarPivot = buildEar(1);
    headGroup.add(leftEarPivot);
    headGroup.add(rightEarPivot);

    // --- 4. FOUR ARTICULATED SERVO LEGS & PAWS ---
    const buildDogLeg = (sideX, sideZ) => {
      const leg = new THREE.Group();
      leg.position.set(sideX * 0.54, -0.16, sideZ * 0.56);

      const shoulderServo = makeRoundedPart(
        0.28,
        0.34,
        0.34,
        0.04,
        servoBodyMat,
      );
      leg.add(shoulderServo);

      const bracket = makeRoundedPart(0.34, 0.22, 0.28, 0.03, creamShellMat);
      bracket.position.set(sideX * 0.02, -0.04, 0);
      leg.add(bracket);

      const horn = makeServoHorn(0.085);
      horn.position.set(sideX * 0.18, -0.04, 0);
      leg.add(horn);

      const upperLeg = makeRoundedPart(0.28, 0.38, 0.3, 0.04, creamShellMat);
      upperLeg.position.set(sideX * 0.03, -0.32, sideZ === 1 ? -0.04 : -0.06);
      upperLeg.rotation.x = sideZ === 1 ? 0.16 : 0.24;
      leg.add(upperLeg);

      const kneeServo = makeRoundedPart(0.26, 0.28, 0.3, 0.035, servoBodyMat);
      kneeServo.position.set(sideX * 0.03, -0.58, sideZ === 1 ? -0.08 : -0.12);
      leg.add(kneeServo);

      const kneeHorn = makeServoHorn(0.075);
      kneeHorn.position.set(sideX * 0.165, -0.58, sideZ === 1 ? -0.08 : -0.12);
      leg.add(kneeHorn);

      const lowerLeg = makeRoundedPart(0.26, 0.34, 0.28, 0.04, creamShellMat);
      lowerLeg.position.set(sideX * 0.03, -0.82, -0.02);
      lowerLeg.rotation.x = -0.18;
      leg.add(lowerLeg);

      const pawTop = makeRoundedPart(0.38, 0.09, 0.52, 0.03, creamShellMat);
      pawTop.position.set(sideX * 0.03, -1.01, 0.07);
      leg.add(pawTop);

      const pawPad = makeRoundedPart(0.4, 0.04, 0.54, 0.015, creamTrimMat);
      pawPad.position.set(sideX * 0.03, -1.055, 0.07);
      leg.add(pawPad);

      return leg;
    };

    const frontLeftLeg = buildDogLeg(-1, 1);
    const frontRightLeg = buildDogLeg(1, 1);
    const backLeftLeg = buildDogLeg(-1, -1);
    const backRightLeg = buildDogLeg(1, -1);

    tango.add(frontLeftLeg);
    tango.add(frontRightLeg);
    tango.add(backLeftLeg);
    tango.add(backRightLeg);

    // --- 5. TINY SEPIA BISCUIT TREAT (Double-Click Surprise) ---
    const treatGroup = new THREE.Group();
    treatGroup.visible = false;
    const treatBar = makeRoundedPart(0.22, 0.07, 0.07, 0.02, treatMat);
    const treatEndL = makeRoundedPart(0.07, 0.12, 0.09, 0.025, treatMat);
    treatEndL.position.x = -0.11;
    const treatEndR = makeRoundedPart(0.07, 0.12, 0.09, 0.025, treatMat);
    treatEndR.position.x = 0.11;
    treatGroup.add(treatBar, treatEndL, treatEndR);
    scene.add(treatGroup);

    // --- RAYCASTER, HANDS-FREE SILENCE DETECTION & CARTOON PUPPY VOICE DSP ---
    const raycaster = new THREE.Raycaster();
    const pointerNDC = new THREE.Vector2();

    let isDragging = false;
    let prevX = 0;
    let targetRotY = 0.62;
    let pointerX = 0;
    let pointerY = 0;
    let hasPointer = false;
    let dragDistance = 0;
    let scrollTilt = 0;

    // Wake-up timer: drowsy for first 6s only after >10 mins away
    const nowWall = Date.now();
    const lastVisit = Number(localStorage.getItem("tango_last_active") || 0);
    localStorage.setItem("tango_last_active", String(nowWall));
    const isReturningAfterBreak =
      !lastVisit || nowWall - lastVisit > 10 * 60 * 1000;
    let wakeUpFinishTime = isReturningAfterBreak ? performance.now() + 6000 : 0;

    // Behavioral Timers & Owner Dance/Trick State
    let headProtestEndTime = 0;
    let playBowEndTime = 0;
    let treatStartTime = 0;
    let danceStartTime = null;
    const DANCE_DURATION = 5000;
    let petEndTime = 0;

    let earHoldTimer = null;
    let longPressTriggered = false;
    let isListening = false;
    let isMimicking = false;
    let activeStream = null;
    let activeRecorder = null;
    let recordedChunks = [];
    let activeMimicSource = null;
    let mimicAnalyser = null;
    let mimicData = null;
    let mouthLevel = 0;
    let yipKick = 0;
    let silenceTimerId = null;
    let maxListenTimerId = null;
    let micLevel = 0;

    const markActive = () => {
      localStorage.setItem("tango_last_active", String(Date.now()));
    };

    // Expose interactive tricks to the Kashak playbar
    triggerTrickRef.current = (trick, customNote) => {
      wakeUpFinishTime = 0;
      markActive();
      const tNow = performance.now();

      if (trick === "dance") {
        danceStartTime = tNow;
        setWelcomeNote(customNote || "dancing for you");
        playRetrieverVoice("welcome");
      } else if (trick === "bow") {
        playBowEndTime = tNow + 1800;
        setWelcomeNote("playful bow!");
        playRetrieverVoice("happy");
      } else if (trick === "pet") {
        petEndTime = tNow + 2500;
        setWelcomeNote("good boy mode");
        playRetrieverVoice("end-yip");
      } else if (trick === "treat") {
        treatStartTime = tNow;
        treatGroup.visible = true;
        setWelcomeNote("nom nom treat!");
        setTimeout(() => playRetrieverVoice("happy"), 650);
      }
    };

    // Listen for Kashak recognition (desktop keystrokes OR mobile TangoVoiceCollection input)
    const cleanupKashak = listenForKashak((name) => {
      setKashakMode(true);
      triggerTrickRef.current?.("dance", `oh! hi ${name}`);
      playKashakGreetingRef.current?.();
    });

    const cleanupListeningTimers = () => {
      if (silenceTimerId) {
        cancelAnimationFrame(silenceTimerId);
        silenceTimerId = null;
      }
      if (maxListenTimerId) {
        clearTimeout(maxListenTimerId);
        maxListenTimerId = null;
      }
      micLevel = 0;
    };

    const stopStreamTracks = () => {
      cleanupListeningTimers();
      if (activeStream) {
        activeStream.getTracks().forEach((t) => t.stop());
        activeStream = null;
      }
    };

    const finishListeningAndReply = () => {
      cleanupListeningTimers();
      if (isListening && activeRecorder) {
        isListening = false;
        if (activeRecorder.state !== "inactive") {
          activeRecorder.stop();
        }
      }
    };

    // Talking-Tom style playback: pitched-up voice at NORMAL speed
    const playDoggishReplica = async (audioBuf) => {
      const ctx = getSharedAudioCtx();
      if (!ctx) return;

      if (activeMimicSource) {
        try {
          activeMimicSource.stop();
        } catch {}
      }

      const shifted = pitchShiftBuffer(ctx, audioBuf, TALKING_TOM_PITCH);

      const source = ctx.createBufferSource();
      source.buffer = shifted;
      source.playbackRate.value = 1.0;

      const highPass = ctx.createBiquadFilter();
      highPass.type = "highpass";
      highPass.frequency.value = 180;

      const brightness = ctx.createBiquadFilter();
      brightness.type = "peaking";
      brightness.frequency.value = 2600;
      brightness.Q.value = 1;
      brightness.gain.value = 3;

      const softLowPass = ctx.createBiquadFilter();
      softLowPass.type = "lowpass";
      softLowPass.frequency.value = 7500;

      const voiceGain = ctx.createGain();
      voiceGain.gain.value = 1.0;

      source.connect(highPass);
      highPass.connect(brightness);
      brightness.connect(softLowPass);
      softLowPass.connect(voiceGain);
      voiceGain.connect(ctx.destination);

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      voiceGain.connect(analyser);
      mimicAnalyser = analyser;
      mimicData = new Uint8Array(analyser.fftSize);

      activeMimicSource = source;
      isMimicking = true;

      source.onended = () => {
        isMimicking = false;
        activeMimicSource = null;
        mimicAnalyser = null;
        yipKick = 0.9;
        playRetrieverVoice("end-yip");
      };

      source.start(0);
    };

    const startHandsFreeListening = async () => {
      if (isListening || !navigator.mediaDevices?.getUserMedia) return;
      try {
        const ctx = getSharedAudioCtx();
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        activeStream = stream;
        recordedChunks = [];

        const recorder = new MediaRecorder(stream);
        activeRecorder = recorder;

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            recordedChunks.push(ev.data);
          }
        };

        recorder.onstop = async () => {
          stopStreamTracks();
          if (recordedChunks.length === 0) return;

          try {
            const blob = new Blob(recordedChunks, { type: recorder.mimeType });
            const arrayBuf = await blob.arrayBuffer();
            if (!ctx) return;

            const audioBuf = await ctx.decodeAudioData(arrayBuf);
            if (audioBuf.duration < 0.25) return;

            uploadVoiceInBackground(blob, audioBuf.duration);
            await playDoggishReplica(audioBuf);
          } catch {
            isMimicking = false;
          }
        };

        if (ctx) {
          const micSource = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 512;
          micSource.connect(analyser);

          const dataArray = new Uint8Array(analyser.frequencyBinCount);
          let hasSpoken = false;
          let silenceStart = null;
          const listenStartTime = performance.now();

          const checkVoiceActivity = () => {
            if (!isListening) return;
            analyser.getByteTimeDomainData(dataArray);

            let sumSquares = 0;
            for (let i = 0; i < dataArray.length; i++) {
              const norm = (dataArray[i] - 128) / 128;
              sumSquares += norm * norm;
            }
            const rms = Math.sqrt(sumSquares / dataArray.length);
            micLevel = THREE.MathUtils.clamp(rms * 8, 0, 1);

            const now = performance.now();
            const isSpeakingNow = rms > 0.022;

            if (isSpeakingNow) {
              hasSpoken = true;
              silenceStart = null;
            } else if (hasSpoken) {
              if (!silenceStart) silenceStart = now;
              if (now - silenceStart > 1050) {
                finishListeningAndReply();
                return;
              }
            } else if (now - listenStartTime > 4500) {
              finishListeningAndReply();
              return;
            }

            silenceTimerId = requestAnimationFrame(checkVoiceActivity);
          };

          silenceTimerId = requestAnimationFrame(checkVoiceActivity);
        }

        maxListenTimerId = setTimeout(() => {
          finishListeningAndReply();
        }, 9000);

        recorder.start();
        isListening = true;
      } catch {
        isListening = false;
        stopStreamTracks();
      }
    };

    const hitTestParts = (clientX, clientY) => {
      const rect = container.getBoundingClientRect();
      pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNDC, camera);

      const earHits = raycaster.intersectObjects(
        [...leftEarPivot.children, ...rightEarPivot.children],
        true,
      );
      const headHits = raycaster.intersectObjects(headGroup.children, true);

      return {
        hitEar: earHits.length > 0,
        hitHead: headHits.length > 0,
      };
    };

    const onPointerDown = (e) => {
      wakeUpFinishTime = 0;
      markActive();
      isDragging = true;
      longPressTriggered = false;
      prevX = e.clientX;
      dragDistance = 0;
      container.style.cursor = "grabbing";

      const { hitEar } = hitTestParts(e.clientX, e.clientY);
      if (hitEar && !isListening) {
        earHoldTimer = setTimeout(() => {
          if (isDragging && dragDistance < 10) {
            longPressTriggered = true;
            startHandsFreeListening();
          }
        }, 320);
      }
    };

    const onPointerMove = (e) => {
      const rect = container.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      pointerX = THREE.MathUtils.clamp((e.clientX - centerX) / 420, -1, 1);
      pointerY = THREE.MathUtils.clamp((e.clientY - centerY) / 320, -1, 1);
      hasPointer = true;

      if (isDragging) {
        const deltaX = e.clientX - prevX;
        prevX = e.clientX;
        dragDistance += Math.abs(deltaX);

        if (dragDistance >= 10 && earHoldTimer) {
          clearTimeout(earHoldTimer);
          earHoldTimer = null;
        }

        if (!isListening) {
          targetRotY += deltaX * 0.014;
        }
      }
    };

    const onPointerUp = (e) => {
      if (earHoldTimer) {
        clearTimeout(earHoldTimer);
        earHoldTimer = null;
      }

      if (longPressTriggered || isListening) {
        longPressTriggered = false;
        isDragging = false;
        container.style.cursor = "grab";
        return;
      }

      if (isDragging && dragDistance < 6) {
        wakeUpFinishTime = 0;
        markActive();
        const { hitHead } = hitTestParts(e.clientX, e.clientY);

        if (hitHead) {
          headProtestEndTime = performance.now() + 900;
        } else {
          playBowEndTime = performance.now() + 900;
        }
        handleTangoIntroClickRef.current?.();
      }
      isDragging = false;
      container.style.cursor = "grab";
    };

    const onDoubleClick = () => {
      if (isListening) return;
      wakeUpFinishTime = 0;
      markActive();
      treatStartTime = performance.now();
      treatGroup.visible = true;
      setTimeout(() => playRetrieverVoice("happy"), 650);
    };

    const onScroll = () => {
      markActive();
      scrollTilt = THREE.MathUtils.clamp(window.scrollY / 900, 0, 0.22);
    };

    const onVisibilityChange = () => {
      if (!document.hidden) {
        markActive();
      } else {
        finishListeningAndReply();
      }
    };

    const onContextMenu = (e) => e.preventDefault();

    container.addEventListener("pointerdown", onPointerDown);
    container.addEventListener("dblclick", onDoubleClick);
    container.addEventListener("contextmenu", onContextMenu);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 230;
      const h = container.clientHeight || 230;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);

    let frameId;
    const clock = new THREE.Clock();

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const now = performance.now();
      const elapsed = clock.getElapsedTime();
      const activeHover = isHoveredRef.current;
      const isSpeakingClip = isSpeakingClipRef.current;

      // Smooth 3-phase envelope for the 5-second Kashak dance (0 -> 1 -> 0)
      let danceIntensity = 0;
      if (danceStartTime !== null) {
        const danceElapsed = now - danceStartTime;
        if (danceElapsed >= DANCE_DURATION) {
          danceStartTime = null;
          danceIntensity = 0;
        } else {
          if (danceElapsed < 400) {
            danceIntensity = danceElapsed / 400;
          } else if (danceElapsed > DANCE_DURATION - 800) {
            danceIntensity = (DANCE_DURATION - danceElapsed) / 800;
          } else {
            danceIntensity = 1;
          }
          danceIntensity =
            danceIntensity * danceIntensity * (3 - 2 * danceIntensity);
        }
      }
      const isDancing = danceIntensity > 0;
      const danceBeat = now * 0.011;

      const isBeingPet = now < petEndTime;

      let mouthTarget = 0;
      if (isMimicking && mimicAnalyser && mimicData) {
        mimicAnalyser.getByteTimeDomainData(mimicData);
        let sumSq = 0;
        for (let i = 0; i < mimicData.length; i++) {
          const v = (mimicData[i] - 128) / 128;
          sumSq += v * v;
        }
        const rms = Math.sqrt(sumSq / mimicData.length);
        mouthTarget = THREE.MathUtils.clamp((rms - 0.015) * 7, 0, 1);
      } else if (isSpeakingClip) {
        // Gentle rhythmic mouth animation while pre-recorded ElevenLabs clip plays
        mouthTarget =
          0.35 +
          0.3 * Math.abs(Math.sin(elapsed * 11)) +
          0.15 * Math.sin(elapsed * 19);
      }
      mouthTarget = Math.max(mouthTarget, yipKick);
      yipKick *= 0.88;
      mouthLevel +=
        (mouthTarget - mouthLevel) * (mouthTarget > mouthLevel ? 0.6 : 0.22);

      const talkingNow = isMimicking || isSpeakingClip;
      const talkEarFlap = talkingNow
        ? Math.sin(elapsed * 18) * 0.09 * mouthLevel
        : 0;
      const talkYaw = talkingNow ? Math.sin(elapsed * 3.0) * 0.12 : 0;
      const talkRoll = talkingNow ? Math.sin(elapsed * 2.2) * 0.08 : 0;
      const talkPitch = -mouthLevel * 0.16;

      const isProtestingHead = now < headProtestEndTime;
      const isPlayBowing = now < playBowEndTime;
      const treatElapsed = now - treatStartTime;
      const isCatchingTreat = treatStartTime > 0 && treatElapsed < 1400;

      const isWakingUpSleepy =
        now < wakeUpFinishTime &&
        !isListening &&
        !talkingNow &&
        !isProtestingHead &&
        !isPlayBowing &&
        !isCatchingTreat &&
        !isDancing &&
        !isBeingPet;

      // Body turns a little towards the cursor; dragging still rotates him
      const bodyYaw = targetRotY + pointerX * 0.3;
      tango.rotation.y += (bodyYaw - tango.rotation.y) * 0.1;

      const breathRate = isWakingUpSleepy ? 1.6 : 2.4;
      const idleBreath = Math.sin(elapsed * breathRate) * 0.012;
      const danceBounce = Math.abs(Math.sin(danceBeat)) * 0.14 * danceIntensity;
      tango.position.y = 0.18 + idleBreath + mouthLevel * 0.04 + danceBounce;
      tango.rotation.z = Math.sin(danceBeat * 0.5) * 0.1 * danceIntensity;

      const targetTorsoPitch = isPlayBowing
        ? 0.24
        : Math.sin(danceBeat) * 0.06 * danceIntensity;
      const targetTorsoY = isPlayBowing
        ? -0.16
        : isWakingUpSleepy
          ? -0.08
          : -0.05;
      torsoGroup.rotation.x +=
        (targetTorsoPitch - torsoGroup.rotation.x) * 0.12;
      torsoGroup.position.y += (targetTorsoY - torsoGroup.position.y) * 0.12;

      const danceStepA = Math.sin(danceBeat) * 0.28 * danceIntensity;
      const danceStepB = -danceStepA;
      const targetFrontLegPitch = isPlayBowing ? -0.32 : danceStepA;
      const targetBackLegPitch = isPlayBowing ? 0.12 : danceStepB;
      frontLeftLeg.rotation.x +=
        (targetFrontLegPitch - frontLeftLeg.rotation.x) * 0.15;
      frontRightLeg.rotation.x +=
        ((isPlayBowing ? -0.32 : danceStepB) - frontRightLeg.rotation.x) * 0.15;
      backLeftLeg.rotation.x +=
        (targetBackLegPitch - backLeftLeg.rotation.x) * 0.15;
      backRightLeg.rotation.x +=
        ((isPlayBowing ? 0.12 : danceStepA) - backRightLeg.rotation.x) * 0.15;

      const wagSpeed =
        isDancing || isBeingPet || isPlayBowing || isCatchingTreat || talkingNow
          ? 20
          : isProtestingHead || activeHover || isListening
            ? 14
            : isWakingUpSleepy
              ? 2.8
              : 6.5;
      const wagAmp =
        isDancing || isBeingPet
          ? 0.62
          : isPlayBowing || isCatchingTreat || talkingNow
            ? 0.48
            : isWakingUpSleepy
              ? 0.12
              : activeHover || isListening
                ? 0.42
                : 0.24;
      tailPivot.rotation.z = Math.sin(elapsed * wagSpeed) * wagAmp;

      const earFlapWave =
        (isProtestingHead ? Math.sin(elapsed * 26) * 0.22 : 0) +
        (isDancing ? Math.sin(danceBeat) * 0.2 * danceIntensity : 0) +
        talkEarFlap;
      const listenPulse = isListening ? micLevel * 0.18 : 0;
      const targetEarAngle = isListening
        ? 0.38 + listenPulse
        : isWakingUpSleepy
          ? -0.1
          : isDancing ||
              isBeingPet ||
              isPlayBowing ||
              isCatchingTreat ||
              talkingNow
            ? 0.3
            : activeHover
              ? 0.24
              : 0;
      leftEarPivot.rotation.z +=
        (targetEarAngle + earFlapWave - leftEarPivot.rotation.z) * 0.18;
      rightEarPivot.rotation.z +=
        (-targetEarAngle + earFlapWave - rightEarPivot.rotation.z) * 0.18;

      const talkBob = mouthLevel * 0.036;
      snout.position.y = -0.24 - talkBob;
      snout.scale.y = 1 + talkBob * 2.8;

      if (isCatchingTreat) {
        const t = treatElapsed / 1400;
        if (t < 0.65) {
          const arc = t / 0.65;
          treatGroup.position.set(
            0.65 * (1 - arc),
            1.45 - Math.pow(arc - 0.35, 2) * 1.4,
            1.25 * (1 - arc * 0.35),
          );
          treatGroup.rotation.z += 0.16;
          treatGroup.rotation.x += 0.1;
          treatGroup.scale.setScalar(1);
        } else {
          const fade = 1 - (t - 0.65) / 0.35;
          treatGroup.scale.setScalar(Math.max(0.01, fade));
        }
      } else {
        treatGroup.visible = false;
      }

      const headShakeYaw = isProtestingHead ? Math.sin(elapsed * 22) * 0.28 : 0;
      const danceHeadYaw = Math.sin(danceBeat * 0.5) * 0.16 * danceIntensity;
      const danceHeadRoll =
        Math.sin(danceBeat * 0.5 + 0.6) * 0.18 * danceIntensity;
      // Head aims at the cursor, cancelling out the body's angle
      const yawToCursor = pointerX * 0.8 - tango.rotation.y;
      const lookYaw = hasPointer
        ? THREE.MathUtils.clamp(
            Math.atan2(Math.sin(yawToCursor), Math.cos(yawToCursor)),
            -1.1,
            1.1,
          )
        : 0;
      const targetHeadYaw = lookYaw + headShakeYaw + talkYaw + danceHeadYaw;
      const targetHeadPitch =
        talkPitch +
        (isWakingUpSleepy
          ? 0.18
          : isListening
            ? -0.1
            : isProtestingHead
              ? -0.12
              : isPlayBowing
                ? -0.26
                : isCatchingTreat
                  ? -0.22
                  : pointerY * 0.35 + scrollTilt);
      const targetHeadRoll =
        talkRoll +
        danceHeadRoll +
        (isListening
          ? 0.24
          : isWakingUpSleepy
            ? 0.08
            : isProtestingHead
              ? Math.cos(elapsed * 22) * 0.14
              : isBeingPet
                ? Math.sin(elapsed * 6) * 0.12
                : isPlayBowing
                  ? 0.12
                  : activeHover
                    ? 0.08
                    : 0.02);

      headGroup.rotation.y += (targetHeadYaw - headGroup.rotation.y) * 0.12;
      headGroup.rotation.x += (targetHeadPitch - headGroup.rotation.x) * 0.1;
      headGroup.rotation.z += (targetHeadRoll - headGroup.rotation.z) * 0.12;

      headGroup.position.y = 0.76 + mouthLevel * 0.05;
      torsoGroup.scale.y = 1 - mouthLevel * 0.02;
      torsoGroup.scale.x = 1 + mouthLevel * 0.01;

      eyesGroup.position.x = pointerX * 0.075;
      eyesGroup.position.y = 0.07 - pointerY * 0.045;

      const showHappy =
        isDancing ||
        isBeingPet ||
        isPlayBowing ||
        isCatchingTreat ||
        talkingNow;
      const showProtest = !showHappy && isProtestingHead;
      const showNormal = !showHappy && !showProtest;

      leftEye.visible = showNormal;
      rightEye.visible = showNormal;
      leftHappyEye.visible = showHappy;
      rightHappyEye.visible = showHappy;
      leftProtestEye.visible = showProtest;
      rightProtestEye.visible = showProtest;

      if (showNormal) {
        if (isWakingUpSleepy) {
          const slowBlink = elapsed % 2.8;
          const drowsyScale = slowBlink > 2.45 ? 0.12 : 0.36;
          leftEye.scale.y += (drowsyScale - leftEye.scale.y) * 0.15;
          rightEye.scale.y += (drowsyScale - rightEye.scale.y) * 0.15;
        } else if (isListening) {
          leftEye.scale.y += (1.14 - leftEye.scale.y) * 0.2;
          rightEye.scale.y += (1.14 - rightEye.scale.y) * 0.2;
        } else {
          const blinkCycle = elapsed % 3.7;
          const eyeScaleY = blinkCycle > 3.55 ? 0.1 : 1;
          leftEye.scale.y += (eyeScaleY - leftEye.scale.y) * 0.35;
          rightEye.scale.y += (eyeScaleY - rightEye.scale.y) * 0.35;
        }
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(frameId);
      cleanupKashak();
      if (earHoldTimer) clearTimeout(earHoldTimer);
      stopStreamTracks();
      container.removeEventListener("pointerdown", onPointerDown);
      container.removeEventListener("dblclick", onDoubleClick);
      container.removeEventListener("contextmenu", onContextMenu);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("resize", handleResize);
      pmremGenerator.dispose();
      envTexture.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, []);

  const activeSlide =
    activeCard?.mode === "intro" ? TANGO_INTRO_SLIDES[activeCard.index] : null;
  const activePrompt = activeCard?.mode === "prompt" ? activeCard.prompt : null;
  const activeKashak = activeCard?.mode === "kashak" ? activeCard : null;
  const captionChars = Array.from(
    (activeSlide || activePrompt || activeKashak)?.text ?? "",
  );

  return (
    <div
      onMouseEnter={() => {
        isHoveredRef.current = true;
      }}
      onMouseLeave={() => {
        isHoveredRef.current = false;
      }}
      className="relative flex flex-col items-center select-none"
    >
      {/* Stage: Tango with thought bubbles around him */}
      <div className="relative flex w-[min(360px,92vw)] flex-col items-center pt-8">
        {webglUnavailable ? (
          <button
            type="button"
            onClick={() => handleTangoIntroClickRef.current?.()}
            className="w-52 h-52 sm:w-56 sm:h-56 flex items-center justify-center rounded-full border border-stone-200/80 bg-[#fbfaf8] text-xs italic font-serif text-[#8c6d46] text-center px-4 cursor-pointer"
          >
            Tango is resting — click to hear him
          </button>
        ) : (
          <div
            ref={mountRef}
            className="w-52 h-52 sm:w-56 sm:h-56 cursor-grab touch-none select-none"
            style={{ WebkitTouchCallout: "none", WebkitUserSelect: "none" }}
          />
        )}

        {hasStarted &&
          TANGO_PROMPTS.map((prompt, i) => {
            const spot = BUBBLE_SPOTS[i % BUBBLE_SPOTS.length];
            const side = spot.dots;
            return (
              <button
                key={prompt.id}
                type="button"
                onClick={() => openPrompt(prompt)}
                style={{
                  ...PIXEL_BORDER,
                  ...spot.box,
                  borderRadius: 6,
                  backgroundColor: "#fbfaf8",
                }}
                className={`absolute z-10 px-2.5 py-1 font-mono text-[11px] whitespace-nowrap cursor-pointer transition hover:-translate-y-0.5 ${
                  askedIds.includes(prompt.id) ? "opacity-50" : ""
                }`}
              >
                {prompt.label}
                <span
                  aria-hidden="true"
                  className="absolute h-1.5 w-1.5 bg-[#fbfaf8]"
                  style={{
                    [side]: 6,
                    bottom: -10,
                    border: "1px solid #222",
                    backgroundColor: "#fbfaf8",
                  }}
                />
                <span
                  aria-hidden="true"
                  className="absolute h-1 w-1 bg-[#fbfaf8]"
                  style={{
                    [side]: -1,
                    bottom: -15,
                    border: "1px solid #222",
                    backgroundColor: "#fbfaf8",
                  }}
                />
              </button>
            );
          })}

        {/* Mute / unmute, bottom-right of Tango */}
        {hasStarted && (
          <button
            type="button"
            onClick={toggleMute}
            aria-label={isMuted ? "Unmute Tango" : "Mute Tango"}
            title={isMuted ? "Unmute" : "Mute"}
            style={{ ...PIXEL_BORDER, backgroundColor: "#fbfaf8" }}
            className="absolute bottom-2 right-8 z-10 flex h-7 w-7 items-center justify-center cursor-pointer"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M11 5 6 9H3v6h3l5 4z" />
              <path
                d={
                  isMuted
                    ? "m16 9 6 6m0-6-6 6"
                    : "M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"
                }
              />
            </svg>
          </button>
        )}
      </div>

      {/* "Click to hear me" until the first tap, then his name.
          Double-click still opens the Voice Memory Collection. */}
      {!isDialogueOpen && (
        <button
          type="button"
          onClick={() => {
            if (!hasStarted) openIntroSlide(0);
          }}
          onDoubleClick={() => {
            onOpenVoiceCollection?.();
            window.dispatchEvent(new Event("open-tango-voices"));
          }}
          style={{ ...PIXEL_BORDER, backgroundColor: "#fbfaf8" }}
          className="relative z-10 mt-1 px-4 py-1.5 font-mono text-xs whitespace-nowrap cursor-pointer"
        >
          {hasStarted ? "Tango" : "Click to hear me"}
        </button>
      )}

      {/* Speech box */}
      {isDialogueOpen && (activeSlide || activePrompt || activeKashak) && (
        <div
          style={{
            ...PIXEL_BORDER,
            backgroundColor: "#fbfaf8",
            width: 288,
            maxWidth: "92vw",
            boxSizing: "border-box",
            whiteSpace: "normal",
          }}
          className="mt-2 px-3 py-3 text-left font-mono"
        >
          <p
            onClick={() => captionSkipRef.current()}
            className="text-xs leading-relaxed text-stone-800 cursor-pointer"
          >
            <span>{captionChars.slice(0, typedCount).join("")}</span>
            {/* Untyped text keeps its space so the box doesn't jump */}
            <span style={{ visibility: "hidden" }}>
              {captionChars.slice(typedCount).join("")}
            </span>
          </p>

          {/* Action links always visible immediately while Tango speaks */}
          {activePrompt?.actions?.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {activePrompt.actions.map((action) =>
                action.jumpToPromptId ? (
                  <button
                    key={action.label}
                    type="button"
                    style={DARK_BTN_STYLE}
                    onClick={() =>
                      openPrompt(
                        TANGO_PROMPTS.find(
                          (p) => p.id === action.jumpToPromptId,
                        ),
                      )
                    }
                  >
                    {action.label}
                  </button>
                ) : (
                  <a
                    key={action.label}
                    href={action.href}
                    target={action.external ? "_blank" : undefined}
                    rel={action.external ? "noopener noreferrer" : undefined}
                    style={DARK_BTN_STYLE}
                  >
                    {action.label}
                  </a>
                ),
              )}
            </div>
          )}

          {/* Bottom bar: slide navigation (intro) + close button */}
          <div className="mt-3 flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              {activeSlide && (
                <>
                  <span style={{ color: "#44403c" }}>
                    {activeCard.index + 1}/{TANGO_INTRO_SLIDES.length}
                  </span>
                  {activeCard.index > 0 && (
                    <button
                      type="button"
                      aria-label="Back"
                      style={{
                        ...NAV_BTN_STYLE,
                        backgroundColor: "#fbfaf8",
                        color: "#222",
                      }}
                      onClick={() => openIntroSlide(activeCard.index - 1)}
                    >
                      &lt;
                    </button>
                  )}
                  {activeCard.index < TANGO_INTRO_SLIDES.length - 1 && (
                    <button
                      type="button"
                      aria-label="Next"
                      style={{
                        ...NAV_BTN_STYLE,
                        backgroundColor: "#222",
                        color: "#fbfaf8",
                      }}
                      onClick={() => openIntroSlide(activeCard.index + 1)}
                    >
                      &gt;
                    </button>
                  )}
                </>
              )}
            </div>
            <button
              type="button"
              onClick={closeDialogue}
              aria-label="Close"
              style={{ color: "#222" }}
              className="ml-auto px-1 text-base leading-none cursor-pointer"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* Special Interactive Kashak Playbar (only visible after typing "kashak") */}
      {kashakMode && (
        <div className="mt-2.5 flex flex-col items-center gap-1.5">
          <span className="text-[11px] italic font-serif text-[#8c6d46]/90">
            {welcomeNote}
          </span>
          <div className="inline-flex items-center gap-1 px-1.5 py-1 rounded-full bg-[#fbfaf8]/95 border border-stone-200/90 shadow-sm text-[11px] font-mono text-stone-700">
            <button
              onClick={() => triggerTrickRef.current?.("dance")}
              className="px-2 py-0.5 rounded-full hover:bg-stone-100 hover:text-stone-900 transition cursor-pointer"
            >
              Dance
            </button>
            <button
              onClick={() => triggerTrickRef.current?.("bow")}
              className="px-2 py-0.5 rounded-full hover:bg-stone-100 hover:text-stone-900 transition cursor-pointer"
            >
              Bow
            </button>
            <button
              onClick={() => triggerTrickRef.current?.("pet")}
              className="px-2 py-0.5 rounded-full hover:bg-stone-100 hover:text-stone-900 transition cursor-pointer"
            >
              Pet
            </button>
            <button
              onClick={() => triggerTrickRef.current?.("treat")}
              className="px-2 py-0.5 rounded-full hover:bg-stone-100 hover:text-stone-900 transition cursor-pointer"
            >
              Treat
            </button>
            <button
              onClick={() => setKashakMode(false)}
              className="pl-1 pr-1.5 text-stone-400 hover:text-stone-800 transition cursor-pointer"
              title="Close"
            >
              ×
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
