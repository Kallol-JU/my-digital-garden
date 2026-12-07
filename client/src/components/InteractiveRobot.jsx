import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

// Warm, chesty Golden Retriever vocalization ("boof-ruff!" / gentle protest)
function playRetrieverVoice(type = "protest") {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!window.__tangoAudioCtx) {
      window.__tangoAudioCtx = new AudioCtx();
    }
    const ctx = window.__tangoAudioCtx;
    if (ctx.state === "suspended") ctx.resume();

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
    } else {
      triggerSyllable(now, 0.15, 195, 290, 165, 0.2);
    }
  } catch {
    // Ignore if audio is blocked before interaction
  }
}

export default function InteractiveRobot() {
  const mountRef = useRef(null);
  const isHoveredRef = useRef(false);
  const [hovered, setHovered] = useState(false);
  const [statusLabel, setStatusLabel] = useState("Tango");
  const [dogBubble, setDogBubble] = useState("");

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

    // Eyes Group: Normal Pill Eyes, Happy (^ ^), Protest Squint (> <), and Sleeping (- -)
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

    // Protest squint eyes (> <) when head is tapped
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

    // Calm sleeping lines (- -) when napping
    const leftSleepEye = makeRoundedPart(0.14, 0.026, 0.02, 0.01, eyeGlowMat);
    leftSleepEye.position.set(-0.17, -0.02, 0.002);
    leftSleepEye.visible = false;
    eyesGroup.add(leftSleepEye);

    const rightSleepEye = makeRoundedPart(0.14, 0.026, 0.02, 0.01, eyeGlowMat);
    rightSleepEye.position.set(0.17, -0.02, 0.002);
    rightSleepEye.visible = false;
    eyesGroup.add(rightSleepEye);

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

    // --- RAYCASTER & INTERACTION STATE ---
    const raycaster = new THREE.Raycaster();
    const pointerNDC = new THREE.Vector2();

    let isDragging = false;
    let prevX = 0;
    let targetRotY = 0.62;
    let pointerX = 0;
    let pointerY = 0;
    let dragDistance = 0;
    let scrollTilt = 0;

    // Behavioral Timers
    let lastInteractionTime = performance.now();
    let headProtestEndTime = 0;
    let playBowEndTime = 0;
    let treatStartTime = 0;
    let isNapping = false;
    let currentMood = "Tango";
    let bubbleTimeoutId = null;

    const showBubble = (text, duration = 1750) => {
      setDogBubble(text);
      if (bubbleTimeoutId) clearTimeout(bubbleTimeoutId);
      bubbleTimeoutId = setTimeout(() => setDogBubble(""), duration);
    };

    const updateMood = (nextMood) => {
      if (currentMood !== nextMood) {
        currentMood = nextMood;
        setStatusLabel(nextMood);
      }
    };

    const wakeUp = () => {
      lastInteractionTime = performance.now();
      isNapping = false;
    };

    const onPointerDown = (e) => {
      wakeUp();
      isDragging = true;
      prevX = e.clientX;
      dragDistance = 0;
      container.style.cursor = "grabbing";
    };

    const onPointerMove = (e) => {
      const rect = container.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      pointerX = THREE.MathUtils.clamp((e.clientX - centerX) / 280, -1, 1);
      pointerY = THREE.MathUtils.clamp((e.clientY - centerY) / 280, -1, 1);

      if (
        Math.abs(e.clientX - centerX) < 180 &&
        Math.abs(e.clientY - centerY) < 180
      ) {
        wakeUp();
      }

      if (isDragging) {
        const deltaX = e.clientX - prevX;
        prevX = e.clientX;
        dragDistance += Math.abs(deltaX);
        targetRotY += deltaX * 0.014;
      }
    };

    const onPointerUp = (e) => {
      if (isDragging && dragDistance < 5) {
        wakeUp();
        const rect = container.getBoundingClientRect();
        pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

        raycaster.setFromCamera(pointerNDC, camera);
        const headHits = raycaster.intersectObjects(headGroup.children, true);

        if (headHits.length > 0) {
          headProtestEndTime = performance.now() + 1400;
          playRetrieverVoice("protest");
          const lines = [
            "boof! not the head",
            "ruff-ruff! no head taps",
            "grr-boof! pet my back instead",
          ];
          const pick = lines[Math.floor(Math.random() * lines.length)];
          showBubble(pick, 1750);
        } else {
          playBowEndTime = performance.now() + 1350;
        }
      }
      isDragging = false;
      container.style.cursor = "grab";
    };

    const onDoubleClick = () => {
      wakeUp();
      treatStartTime = performance.now();
      treatGroup.visible = true;
      setTimeout(() => playRetrieverVoice("happy"), 650);
    };

    const onScroll = () => {
      scrollTilt = THREE.MathUtils.clamp(window.scrollY / 900, 0, 0.22);
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        isNapping = true;
      } else {
        wakeUp();
      }
    };

    container.addEventListener("pointerdown", onPointerDown);
    container.addEventListener("dblclick", onDoubleClick);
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

      const hour = new Date().getHours();
      const isNightTime = hour >= 22 || hour < 6;
      const idleThreshold = isNightTime ? 10000 : 20000;

      if (
        !activeHover &&
        !isDragging &&
        now - lastInteractionTime > idleThreshold
      ) {
        isNapping = true;
      }

      const isProtestingHead = now < headProtestEndTime;
      const isPlayBowing = now < playBowEndTime;
      const treatElapsed = now - treatStartTime;
      const isCatchingTreat = treatStartTime > 0 && treatElapsed < 1400;

      // Drowsy state: late at night when calm (not mid-action)
      const isDrowsy =
        !isNapping &&
        isNightTime &&
        !isProtestingHead &&
        !isPlayBowing &&
        !isCatchingTreat;

      // 1-to-1 Rule: Only append a status when Tango's face & body visibly show it!
      if (isNapping) {
        updateMood("Tango · napping");
      } else if (isProtestingHead) {
        updateMood("Tango · boof!");
      } else if (isCatchingTreat) {
        updateMood("Tango · treat!");
      } else if (isPlayBowing) {
        updateMood("Tango · playful");
      } else if (isDrowsy) {
        updateMood("Tango · sleepy");
      } else {
        updateMood("Tango");
      }

      // Smooth 360° rotational inertia
      tango.rotation.y += (targetRotY - tango.rotation.y) * 0.1;

      // Breathing rhythm
      const breathRate = isNapping ? 1.4 : isDrowsy ? 1.8 : 2.4;
      const idleBreath = Math.sin(elapsed * breathRate) * 0.012;
      tango.position.y = 0.18 + idleBreath;

      // Posture
      const targetTorsoPitch = isPlayBowing ? 0.24 : 0;
      const targetTorsoY = isPlayBowing
        ? -0.16
        : isNapping || isDrowsy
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
      const wagSpeed = isNapping
        ? 1.5
        : isPlayBowing || isCatchingTreat
          ? 22
          : isProtestingHead || activeHover
            ? 15
            : isDrowsy
              ? 3.2
              : 6.5;
      const wagAmp = isNapping
        ? 0.06
        : isPlayBowing || isCatchingTreat
          ? 0.58
          : isDrowsy
            ? 0.14
            : activeHover
              ? 0.44
              : 0.24;
      tailPivot.rotation.z = Math.sin(elapsed * wagSpeed) * wagAmp;

      // Ears: droopy when napping/sleepy, flapping during protest, perked when alert
      const earFlapWave = isProtestingHead ? Math.sin(elapsed * 26) * 0.22 : 0;
      const targetEarAngle = isNapping
        ? -0.14
        : isDrowsy
          ? -0.09
          : isPlayBowing || isCatchingTreat
            ? 0.34
            : activeHover
              ? 0.24
              : 0;
      leftEarPivot.rotation.z +=
        (targetEarAngle + earFlapWave - leftEarPivot.rotation.z) * 0.16;
      rightEarPivot.rotation.z +=
        (-targetEarAngle + earFlapWave - rightEarPivot.rotation.z) * 0.16;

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

      // Head posture
      const headShakeYaw = isProtestingHead ? Math.sin(elapsed * 22) * 0.28 : 0;
      const targetHeadYaw = isNapping ? 0.05 : pointerX * 0.28 + headShakeYaw;
      const targetHeadPitch = isNapping
        ? 0.28
        : isDrowsy
          ? 0.16 // Slightly heavy, droopy head
          : isProtestingHead
            ? -0.12
            : isPlayBowing
              ? -0.26
              : isCatchingTreat
                ? -0.22
                : pointerY * 0.16 + scrollTilt;
      const targetHeadRoll = isNapping
        ? 0.06
        : isDrowsy
          ? 0.08
          : isProtestingHead
            ? Math.cos(elapsed * 22) * 0.14
            : isPlayBowing
              ? 0.12
              : activeHover
                ? 0.08
                : 0.02;

      headGroup.rotation.y += (targetHeadYaw - headGroup.rotation.y) * 0.12;
      headGroup.rotation.x += (targetHeadPitch - headGroup.rotation.x) * 0.1;
      headGroup.rotation.z += (targetHeadRoll - headGroup.rotation.z) * 0.12;

      eyesGroup.position.x = isNapping ? 0 : pointerX * 0.075;
      eyesGroup.position.y = isNapping ? 0.05 : 0.07 - pointerY * 0.045;

      // Facial expressions strictly synced to mood
      const showHappy = !isNapping && (isPlayBowing || isCatchingTreat);
      const showProtest = !isNapping && !showHappy && isProtestingHead;
      const showNormal = !isNapping && !showHappy && !showProtest;

      leftEye.visible = showNormal;
      rightEye.visible = showNormal;
      leftHappyEye.visible = showHappy;
      rightHappyEye.visible = showHappy;
      leftProtestEye.visible = showProtest;
      rightProtestEye.visible = showProtest;
      leftSleepEye.visible = isNapping;
      rightSleepEye.visible = isNapping;

      if (showNormal) {
        if (isDrowsy) {
          // Heavy half-closed sleepy eyelids + slow blinks so his face actually looks sleepy!
          const slowBlink = elapsed % 3.2;
          const drowsyScale = slowBlink > 2.85 ? 0.12 : 0.42;
          leftEye.scale.y += (drowsyScale - leftEye.scale.y) * 0.15;
          rightEye.scale.y += (drowsyScale - rightEye.scale.y) * 0.15;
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
      if (bubbleTimeoutId) clearTimeout(bubbleTimeoutId);
      container.removeEventListener("pointerdown", onPointerDown);
      container.removeEventListener("dblclick", onDoubleClick);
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
      {/* Floating Dog Protest Speech Bubble when Head is Tapped */}
      <div
        className={`absolute -top-2 z-10 pointer-events-none transition-all duration-300 ease-out ${
          dogBubble
            ? "opacity-100 translate-y-0 scale-100"
            : "opacity-0 translate-y-1.5 scale-95"
        }`}
      >
        <span className="px-2.5 py-1 text-[11px] italic font-serif text-[#1c1917] bg-[#fbfaf8]/95 border border-[#8c6d46]/35 rounded-full shadow-sm whitespace-nowrap">
          {dogBubble}
        </span>
      </div>

      <div
        ref={mountRef}
        className="w-52 h-52 sm:w-56 sm:h-56 cursor-grab touch-none"
      />

      {/* Editorial Hover Status Pill */}
      <div
        className={`-mt-2 pointer-events-none transition-all duration-300 ease-out ${
          hovered ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-1"
        }`}
      >
        <span className="px-2.5 py-0.5 text-xs italic font-serif tracking-wide text-[#8c6d46] bg-[#fbfaf8]/90 border border-stone-200/80 rounded-full shadow-sm whitespace-nowrap">
          {statusLabel}
        </span>
      </div>
    </div>
  );
}
