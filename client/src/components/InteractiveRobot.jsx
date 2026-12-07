import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

function getSharedAudioCtx() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!window.__tangoAudioCtx) {
    window.__tangoAudioCtx = new AudioCtx();
  }
  if (window.__tangoAudioCtx.state === "suspended") {
    window.__tangoAudioCtx.resume();
  }
  return window.__tangoAudioCtx;
}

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
    } else {
      triggerSyllable(now, 0.15, 195, 290, 165, 0.2);
    }
  } catch {
    // Ignore if audio is blocked before interaction
  }
}

// ---------------------------------------------------------------------------
// TALKING-TOM VOICE: raises pitch WITHOUT changing speed.
// Step 1: WSOLA time-stretch (longer, same pitch)
// Step 2: resample back to original length (pitch goes up, duration restored)
// Net result = higher "cartoon" voice at normal speaking pace.
// ---------------------------------------------------------------------------
const TALKING_TOM_PITCH = 1.65; // ~ +8.7 semitones. Raise for squeakier, lower for deeper.

function wsolaStretch(input, stretch, sampleRate) {
  const frame = 2 * Math.round((sampleRate * 0.03) / 2); // ~30 ms
  const synHop = frame / 2;
  const anaHop = synHop / stretch;
  const seek = Math.round(sampleRate * 0.012); // +/- 12 ms search
  const outLen = Math.ceil(input.length * stretch) + frame * 2;
  const out = new Float32Array(outLen);
  const norm = new Float32Array(outLen);

  const win = new Float32Array(frame);
  for (let i = 0; i < frame; i++) {
    win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / frame);
  }

  let prevPos = 0;
  for (let n = 0; ; n++) {
    const outPos = n * synHop;
    if (outPos + frame >= outLen) break;
    const nominal = Math.round(n * anaHop);
    if (nominal >= input.length) break;

    let best = nominal;
    if (n > 0) {
      // Pick the segment that best continues the previously used one
      const target = prevPos + synHop;
      let bestScore = -Infinity;
      const lo = Math.max(0, nominal - seek);
      const hi = Math.min(input.length - frame - 1, nominal + seek);
      for (let cand = lo; cand <= hi; cand += 2) {
        let score = 0;
        for (let i = 0; i < synHop; i += 4) {
          const a = target + i < input.length ? input[target + i] : 0;
          score += a * input[cand + i];
        }
        if (score > bestScore) {
          bestScore = score;
          best = cand;
        }
      }
    }

    for (let i = 0; i < frame; i++) {
      const v = best + i < input.length ? input[best + i] : 0;
      out[outPos + i] += v * win[i];
      norm[outPos + i] += win[i];
    }
    prevPos = best;
  }

  for (let i = 0; i < outLen; i++) {
    if (norm[i] > 1e-3) out[i] /= norm[i];
  }
  return out;
}

function pitchShiftBuffer(ctx, audioBuf, ratio) {
  const sr = audioBuf.sampleRate;
  const targetLen = audioBuf.length;
  const result = ctx.createBuffer(audioBuf.numberOfChannels, targetLen, sr);

  for (let ch = 0; ch < audioBuf.numberOfChannels; ch++) {
    const stretched = wsolaStretch(audioBuf.getChannelData(ch), ratio, sr);
    const dest = result.getChannelData(ch);
    for (let i = 0; i < targetLen; i++) {
      const pos = i * ratio; // read faster => higher pitch
      const i0 = Math.floor(pos);
      const frac = pos - i0;
      const a = stretched[i0] || 0;
      const b = stretched[i0 + 1] || 0;
      dest[i] = a + (b - a) * frac;
    }
  }
  return result;
}

export default function InteractiveRobot() {
  const mountRef = useRef(null);
  const isHoveredRef = useRef(false);
  const [hovered, setHovered] = useState(false);
  const [statusLabel, setStatusLabel] = useState("Tango");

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

    // High-DPI Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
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

    // Hinged Mechanical Dog Ears (Long-press either ear once to talk hands-free!)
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

      // Generous invisible touch hitbox for effortless mobile thumb long-press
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
    let dragDistance = 0;
    let scrollTilt = 0;

    // Wake-up timer: drowsy for first 6s only after >10 mins away
    const nowWall = Date.now();
    const lastVisit = Number(localStorage.getItem("tango_last_active") || 0);
    localStorage.setItem("tango_last_active", String(nowWall));
    const isReturningAfterBreak =
      !lastVisit || nowWall - lastVisit > 10 * 60 * 1000;
    let wakeUpFinishTime = isReturningAfterBreak ? performance.now() + 6000 : 0;

    // Behavioral Timers & Hands-Free Mimicry State
    let headProtestEndTime = 0;
    let playBowEndTime = 0;
    let treatStartTime = 0;
    let currentMood = "Tango";

    let earHoldTimer = null;
    let longPressTriggered = false;
    let isListening = false;
    let isMimicking = false;
    let activeStream = null;
    let activeRecorder = null;
    let recordedChunks = [];
    let activeMimicSource = null;
    let mimicAnalyser = null; // live loudness of Tango's reply (drives the mouth)
    let mimicData = null;
    let mouthLevel = 0; // smoothed 0..1 mouth opening
    let yipKick = 0; // little mouth pop for the closing yip
    let silenceTimerId = null;
    let maxListenTimerId = null;
    let micLevel = 0;

    const updateMood = (nextMood) => {
      if (currentMood !== nextMood) {
        currentMood = nextMood;
        setStatusLabel(nextMood);
      }
    };

    const markActive = () => {
      localStorage.setItem("tango_last_active", String(Date.now()));
    };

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

      // Pitch up without speeding up (see pitchShiftBuffer above)
      const shifted = pitchShiftBuffer(ctx, audioBuf, TALKING_TOM_PITCH);

      const source = ctx.createBufferSource();
      source.buffer = shifted;
      source.playbackRate.value = 1.0; // never change speed

      // Light tone shaping only: remove rumble, add a little brightness, tame hiss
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

      // Tap the output so the mouth can follow the real audio
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      voiceGain.connect(analyser);
      mimicAnalyser = analyser;
      mimicData = new Uint8Array(analyser.fftSize);

      activeMimicSource = source;
      isMimicking = true;
      setHovered(true);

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

            await playDoggishReplica(audioBuf);
          } catch {
            isMimicking = false;
          }
        };

        // --- REAL-TIME SILENCE DETECTOR (Hands-free Talking Tom auto-stop!) ---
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
              // User spoke and has now paused for 1.05s -> auto-stop & reply!
              if (!silenceStart) silenceStart = now;
              if (now - silenceStart > 1050) {
                finishListeningAndReply();
                return;
              }
            } else if (now - listenStartTime > 4500) {
              // Nobody spoke within 4.5s -> cleanly stop listening
              finishListeningAndReply();
              return;
            }

            silenceTimerId = requestAnimationFrame(checkVoiceActivity);
          };

          silenceTimerId = requestAnimationFrame(checkVoiceActivity);
        }

        // Hard cap at 9 seconds max recording
        maxListenTimerId = setTimeout(() => {
          finishListeningAndReply();
        }, 9000);

        recorder.start();
        isListening = true;
        setHovered(true);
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
        // Hold ear for 320ms -> starts hands-free listening (you can let go right after!)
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

      pointerX = THREE.MathUtils.clamp((e.clientX - centerX) / 280, -1, 1);
      pointerY = THREE.MathUtils.clamp((e.clientY - centerY) / 280, -1, 1);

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

      // If long-press already activated hands-free listening, letting go does NOT cut off recording!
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
          headProtestEndTime = performance.now() + 1400;
          playRetrieverVoice("protest");
        } else {
          playBowEndTime = performance.now() + 1350;
        }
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

      // --- Talking-Tom lip-sync: mouth follows the loudness of the reply ---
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
      }
      mouthTarget = Math.max(mouthTarget, yipKick);
      yipKick *= 0.88;
      // Fast attack, slower release = snappy, natural chomping
      mouthLevel += (mouthTarget - mouthLevel) * (mouthTarget > mouthLevel ? 0.6 : 0.22);
      const talkEarFlap = isMimicking ? Math.sin(elapsed * 20) * 0.1 * mouthLevel : 0;
      const talkYaw = isMimicking ? Math.sin(elapsed * 3.2) * 0.14 : 0;
      const talkRoll = isMimicking ? Math.sin(elapsed * 2.3) * 0.1 : 0;
      const talkPitch = -mouthLevel * 0.2; // chin lifts as the mouth opens

      const isProtestingHead = now < headProtestEndTime;
      const isPlayBowing = now < playBowEndTime;
      const treatElapsed = now - treatStartTime;
      const isCatchingTreat = treatStartTime > 0 && treatElapsed < 1400;

      const isWakingUpSleepy =
        now < wakeUpFinishTime &&
        !isListening &&
        !isMimicking &&
        !isProtestingHead &&
        !isPlayBowing &&
        !isCatchingTreat;

      // 1-to-1 Rule: Pill status always matches Tango's visible state
      if (isListening) {
        updateMood("Tango · listening");
      } else if (isMimicking) {
        updateMood("Tango · talking");
      } else if (isProtestingHead) {
        updateMood("Tango · boof!");
      } else if (isCatchingTreat) {
        updateMood("Tango · treat!");
      } else if (isPlayBowing) {
        updateMood("Tango · playful");
      } else if (isWakingUpSleepy) {
        updateMood("Tango · sleepy");
      } else {
        updateMood("Tango");
      }

      // Smooth 360° rotational inertia
      tango.rotation.y += (targetRotY - tango.rotation.y) * 0.1;

      // Breathing rhythm
      const breathRate = isWakingUpSleepy ? 1.6 : 2.4;
      const idleBreath = Math.sin(elapsed * breathRate) * 0.012;
      tango.position.y = 0.18 + idleBreath + mouthLevel * 0.05;

      // Posture
      const targetTorsoPitch = isPlayBowing ? 0.24 : 0;
      const targetTorsoY = isPlayBowing
        ? -0.16
        : isWakingUpSleepy
          ? -0.08
          : -0.05;
      torsoGroup.rotation.x +=
        (targetTorsoPitch - torsoGroup.rotation.x) * 0.12;
      torsoGroup.position.y += (targetTorsoY - torsoGroup.position.y) * 0.12;

      const targetFrontLegPitch = isPlayBowing ? -0.32 : 0;
      const targetBackLegPitch = isPlayBowing ? 0.12 : 0;
      frontLeftLeg.rotation.x +=
        (targetFrontLegPitch - frontLeftLeg.rotation.x) * 0.12;
      frontRightLeg.rotation.x +=
        (targetFrontLegPitch - frontRightLeg.rotation.x) * 0.12;
      backLeftLeg.rotation.x +=
        (targetBackLegPitch - backLeftLeg.rotation.x) * 0.12;
      backRightLeg.rotation.x +=
        (targetBackLegPitch - backRightLeg.rotation.x) * 0.12;

      // Tail wagging
      const wagSpeed =
        isPlayBowing || isCatchingTreat || isMimicking
          ? 20
          : isProtestingHead || activeHover || isListening
            ? 14
            : isWakingUpSleepy
              ? 2.8
              : 6.5;
      const wagAmp =
        isPlayBowing || isCatchingTreat || isMimicking
          ? 0.54
          : isWakingUpSleepy
            ? 0.12
            : activeHover || isListening
              ? 0.42
              : 0.24;
      tailPivot.rotation.z = Math.sin(elapsed * wagSpeed) * wagAmp;

      // Ears: perked wide & reacting slightly to your voice volume while listening!
      const earFlapWave =
        (isProtestingHead ? Math.sin(elapsed * 26) * 0.22 : 0) + talkEarFlap;
      const listenPulse = isListening ? micLevel * 0.18 : 0;
      const targetEarAngle = isListening
        ? 0.38 + listenPulse
        : isWakingUpSleepy
          ? -0.1
          : isPlayBowing || isCatchingTreat || isMimicking
            ? 0.32
            : activeHover
              ? 0.24
              : 0;
      leftEarPivot.rotation.z +=
        (targetEarAngle + earFlapWave - leftEarPivot.rotation.z) * 0.18;
      rightEarPivot.rotation.z +=
        (-targetEarAngle + earFlapWave - rightEarPivot.rotation.z) * 0.18;

      // Original snout talk motion, now following the voice loudness
      const talkBob = mouthLevel * 0.036;
      snout.position.y = -0.24 - talkBob;
      snout.scale.y = 1 + talkBob * 2.8;

      // Treat arc animation (double-click)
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

      // Head posture: curious head-tilt while listening hands-free
      const headShakeYaw = isProtestingHead ? Math.sin(elapsed * 22) * 0.28 : 0;
      const targetHeadYaw = pointerX * 0.28 + headShakeYaw + talkYaw;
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
                : pointerY * 0.16 + scrollTilt);
      const targetHeadRoll =
        talkRoll +
        (isListening
        ? 0.24
        : isWakingUpSleepy
          ? 0.08
          : isProtestingHead
            ? Math.cos(elapsed * 22) * 0.14
            : isPlayBowing
              ? 0.12
              : activeHover
                ? 0.08
                : 0.02);

      headGroup.rotation.y += (targetHeadYaw - headGroup.rotation.y) * 0.12;
      headGroup.rotation.x += (targetHeadPitch - headGroup.rotation.x) * 0.1;
      headGroup.rotation.z += (targetHeadRoll - headGroup.rotation.z) * 0.12;

      // Squash & stretch + bounce on every syllable
      headGroup.position.y = 0.76 + mouthLevel * 0.06;
      torsoGroup.scale.y = 1 - mouthLevel * 0.025;
      torsoGroup.scale.x = 1 + mouthLevel * 0.012;

      eyesGroup.position.x = pointerX * 0.075;
      eyesGroup.position.y = 0.07 - pointerY * 0.045;

      // Facial expressions strictly synced to mood
      const showHappy = isPlayBowing || isCatchingTreat || isMimicking;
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

  const showPill = hovered || statusLabel !== "Tango";

  return (
    <div
      onMouseEnter={() => {
        isHoveredRef.current = true;
        setHovered(true);
      }}
      onMouseLeave={() => {
        isHoveredRef.current = false;
        setHovered(false);
      }}
      className="relative flex flex-col items-center select-none"
    >
      <div
        ref={mountRef}
        className="w-52 h-52 sm:w-56 sm:h-56 cursor-grab touch-none select-none"
        style={{ WebkitTouchCallout: "none", WebkitUserSelect: "none" }}
      />

      {/* Editorial Status Pill */}
      <div
        className={`-mt-2 pointer-events-none transition-all duration-300 ease-out ${
          showPill ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-1"
        }`}
      >
        <span className="px-2.5 py-0.5 text-xs italic font-serif tracking-wide text-[#8c6d46] bg-[#fbfaf8]/90 border border-stone-200/80 rounded-full shadow-sm whitespace-nowrap">
          {statusLabel}
        </span>
      </div>
    </div>
  );
}
