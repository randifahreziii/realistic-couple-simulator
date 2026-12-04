import * as THREE from 'three';
import {
  AccessoryType,
  CharacterPose,
  PersonalityType,
  RoleType,
} from '../types/game';

export interface HumanRig {
  root: THREE.Group;
  pelvisGroup: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  hairBackGroup: THREE.Group;
  hairLeftLock: THREE.Group;
  hairRightLock: THREE.Group;
  leftShoulderPivot: THREE.Group;
  leftElbowPivot: THREE.Group;
  rightShoulderPivot: THREE.Group;
  rightElbowPivot: THREE.Group;
  leftHipPivot: THREE.Group;
  leftKneePivot: THREE.Group;
  rightHipPivot: THREE.Group;
  rightKneePivot: THREE.Group;
  leftEyelid: THREE.Mesh;
  rightEyelid: THREE.Mesh;
  happyMouth: THREE.Group;
  poutMouth: THREE.Mesh;
  sleepMouth: THREE.Mesh;
  leftBrow: THREE.Mesh;
  rightBrow: THREE.Mesh;
  ribbonGroup: THREE.Group;
  glassesGroup: THREE.Group;
  earringsGroup: THREE.Group;
  shadowDisc: THREE.Mesh;
  shirtMat: THREE.MeshStandardMaterial;
  pantsMat: THREE.MeshStandardMaterial;
  hairMat: THREE.MeshStandardMaterial;
  ribbonMat: THREE.MeshStandardMaterial;
  springState: {
    pitch: number;
    pitchVel: number;
    roll: number;
    rollVel: number;
    lastYaw: number;
    blinkTimer: number;
  };
}

let cachedKnitTex: THREE.CanvasTexture | null = null;
let cachedDenimTex: THREE.CanvasTexture | null = null;
let cachedIrisTex: THREE.CanvasTexture | null = null;

function getKnitTexture(): THREE.CanvasTexture {
  if (cachedKnitTex) return cachedKnitTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 128, 128);
    for (let x = 0; x < 128; x += 8) {
      ctx.fillStyle = 'rgba(0,0,0,0.06)';
      ctx.fillRect(x, 0, 3, 128);
      for (let y = 0; y < 128; y += 8) {
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(x + 1, y + ((x / 8) % 2) * 3, 4, 3);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  cachedKnitTex = tex;
  return tex;
}

function getDenimTexture(): THREE.CanvasTexture {
  if (cachedDenimTex) return cachedDenimTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = 'rgba(20, 35, 65, 0.08)';
    ctx.lineWidth = 2;
    for (let i = -128; i < 256; i += 6) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 128, 128);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  cachedDenimTex = tex;
  return tex;
}

function getIrisTexture(): THREE.CanvasTexture {
  if (cachedIrisTex) return cachedIrisTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 12, 64, 64, 62);
    g.addColorStop(0, '#1B0E0A');
    g.addColorStop(0.32, '#2B1510');
    g.addColorStop(0.7, '#6B3D28');
    g.addColorStop(0.95, '#3A1E14');
    g.addColorStop(1, '#1A0E0A');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);

    // Warm lower iris crescent
    ctx.fillStyle = 'rgba(214, 146, 98, 0.35)';
    ctx.beginPath();
    ctx.arc(64, 80, 36, 0, Math.PI, false);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedIrisTex = tex;
  return tex;
}

function getOutfitPalette(
  p: PersonalityType,
  role: RoleType,
): { shirtHex: number; pantsHex: number; shoeHex: number; ribbonHex: number } {
  switch (p) {
    case 'ambis':
      return {
        shirtHex: role === 'cewek' ? 0xf5efe6 : 0x456b8c,
        pantsHex: 0x3b4d63,
        shoeHex: 0xf4f4f2,
        ribbonHex: 0x4b7496,
      };
    case 'bucin':
      return {
        shirtHex: role === 'cewek' ? 0xf6ebe4 : 0xe9d8cc,
        pantsHex: role === 'cewek' ? 0x6e8fb2 : 0x4d6b8a,
        shoeHex: 0xf7eef0,
        ribbonHex: 0xe87a8c,
      };
    case 'kalem':
      return {
        shirtHex: role === 'cewek' ? 0xe7efe8 : 0x5c7e6b,
        pantsHex: 0x526b7a,
        shoeHex: 0xf3f1ec,
        ribbonHex: 0x739c82,
      };
    case 'ceria':
      return {
        shirtHex: role === 'cewek' ? 0xfbf2df : 0xd99b52,
        pantsHex: 0x5d82a8,
        shoeHex: 0xf8f3ea,
        ribbonHex: 0xe59f24,
      };
    case 'pelupa':
      return {
        shirtHex: role === 'cewek' ? 0xefe9f7 : 0x7b6b9e,
        pantsHex: 0x5c6d87,
        shoeHex: 0xf4f2f8,
        ribbonHex: 0xa488c9,
      };
  }
}

function createSolidLimbSegment(
  topR: number,
  botR: number,
  length: number,
  mat: THREE.Material,
  capEnds = true,
): THREE.Mesh {
  const pts: THREE.Vector2[] = [];
  if (capEnds) pts.push(new THREE.Vector2(0.001, 0));
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = -t * length;
    const bulge = Math.sin(t * Math.PI) * 0.004;
    const r = THREE.MathUtils.lerp(topR, botR, t) + bulge;
    pts.push(new THREE.Vector2(r, y));
  }
  if (capEnds) pts.push(new THREE.Vector2(0.001, -length));
  const geo = new THREE.LatheGeometry(pts, 20);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createHumanHand(skinMat: THREE.Material, side: number): THREE.Group {
  const hand = new THREE.Group();
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.032, 14, 12), skinMat);
  palm.scale.set(0.82, 1.15, 0.56);
  palm.position.set(0, -0.025, 0);
  palm.castShadow = true;
  hand.add(palm);

  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.028, 4, 8), skinMat);
  thumb.position.set(side * -0.022, -0.02, 0.015);
  thumb.rotation.z = side * -0.45;
  thumb.rotation.x = 0.2;
  hand.add(thumb);

  [-0.014, -0.004, 0.006, 0.016].forEach((fx, idx) => {
    const len = idx === 1 || idx === 2 ? 0.038 : 0.03;
    const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.0072, len, 4, 8), skinMat);
    finger.position.set(fx, -0.062, 0.003);
    finger.rotation.x = 0.08;
    hand.add(finger);
  });

  return hand;
}

function createDetailedShoe(shoeMat: THREE.Material, soleMat: THREE.Material): THREE.Group {
  const shoe = new THREE.Group();

  const sole = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.11, 8, 14), soleMat);
  sole.rotation.x = Math.PI / 2;
  sole.scale.set(0.95, 1.0, 0.36);
  sole.position.set(0, 0.018, 0.038);
  sole.castShadow = true;
  shoe.add(sole);

  const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.095, 8, 14), shoeMat);
  upper.rotation.x = Math.PI / 2;
  upper.scale.set(0.92, 1.0, 0.65);
  upper.position.set(0, 0.042, 0.032);
  upper.castShadow = true;
  shoe.add(upper);

  const ankleCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.041, 0.045, 16), shoeMat);
  ankleCollar.position.set(0, 0.062, -0.012);
  shoe.add(ankleCollar);

  return shoe;
}

function createSculptedHairStrand(
  points: THREE.Vector3[],
  radiusStart: number,
  radiusEnd: number,
  mat: THREE.Material,
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points);
  const tubularSegs = 16;
  const radialSegs = 10;
  const geo = new THREE.TubeGeometry(curve, tubularSegs, radiusStart, radialSegs, false);

  // Taper radius gently toward tip
  const pos = geo.attributes.position;
  const center = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    curve.getPointAt(t, center);
    const scale = THREE.MathUtils.lerp(1.0, radiusEnd / Math.max(0.001, radiusStart), t * t);
    for (let j = 0; j <= radialSegs; j++) {
      const idx = i * (radialSegs + 1) + j;
      v.fromBufferAttribute(pos, idx).sub(center);
      v.multiplyScalar(scale);
      v.z *= 0.65; // Flatten slightly into natural hair ribbon
      v.add(center);
      pos.setXYZ(idx, v.x, v.y, v.z);
    }
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  return mesh;
}

export function createHumanCharacter(
  role: RoleType,
  personality: PersonalityType,
  hairColorHex = '#2D201B',
  accessory: AccessoryType = 'none',
): HumanRig {
  const palette = getOutfitPalette(personality, role);
  const root = new THREE.Group();

  // Solid, opaque materials (transparent: false, depthWrite: true, FrontSide)
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xf7d2be,
    roughness: 0.56,
    metalness: 0.01,
    transparent: false,
    depthWrite: true,
    side: THREE.FrontSide,
  });
  const blushMat = new THREE.MeshStandardMaterial({
    color: 0xf09d93,
    roughness: 0.72,
    transparent: false,
    depthWrite: true,
    side: THREE.FrontSide,
  });
  const lipMat = new THREE.MeshStandardMaterial({
    color: 0xd17772,
    roughness: 0.45,
    transparent: false,
    depthWrite: true,
    side: THREE.FrontSide,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: palette.shirtHex,
    map: getKnitTexture(),
    roughness: 0.82,
    metalness: 0.02,
    transparent: false,
    depthWrite: true,
    side: THREE.FrontSide,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: palette.pantsHex,
    map: getDenimTexture(),
    roughness: 0.78,
    metalness: 0.02,
    transparent: false,
    depthWrite: true,
    side: THREE.FrontSide,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: palette.shoeHex,
    roughness: 0.52,
    metalness: 0.04,
    transparent: false,
    depthWrite: true,
    side: THREE.FrontSide,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: 0xfaf7f2,
    roughness: 0.65,
    transparent: false,
    depthWrite: true,
    side: THREE.FrontSide,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(hairColorHex),
    roughness: 0.44,
    metalness: 0.08,
    transparent: false,
    depthWrite: true,
    side: THREE.FrontSide,
  });
  const ribbonMat = new THREE.MeshStandardMaterial({
    color: palette.ribbonHex,
    roughness: 0.46,
    metalness: 0.06,
    transparent: false,
    depthWrite: true,
    side: THREE.FrontSide,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xdab977,
    roughness: 0.25,
    metalness: 0.85,
  });
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.22 });
  const irisMat = new THREE.MeshStandardMaterial({
    map: getIrisTexture(),
    roughness: 0.18,
    metalness: 0.05,
  });
  const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  // Ground contact shadow
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.32, 24),
    new THREE.MeshBasicMaterial({
      color: 0x241914,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
    }),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.012;
  root.add(shadowDisc);

  // ---------------- PELVIS & HIP ROOT (y = 0.88m) ----------------
  const pelvisGroup = new THREE.Group();
  pelvisGroup.position.set(0, 0.88, 0);
  root.add(pelvisGroup);

  const pelvisWidth = role === 'cewek' ? 1.05 : 0.98;
  const pelvisMesh = new THREE.Mesh(new THREE.SphereGeometry(0.125, 20, 16), pantsMat);
  pelvisMesh.scale.set(pelvisWidth, 0.82, 0.78);
  pelvisMesh.position.y = 0.0;
  pelvisMesh.castShadow = true;
  pelvisMesh.receiveShadow = true;
  pelvisGroup.add(pelvisMesh);

  // High-waist trouser waistband (solid, no gap)
  const waistband = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.122, 0.065, 22), pantsMat);
  waistband.scale.set(pelvisWidth * 0.95, 1.0, 0.78);
  waistband.position.y = 0.08;
  pelvisGroup.add(waistband);

  // ---------------- ARTICULATED LEGS (Pants shell IS the leg — zero skin clipping) ----------------
  const hipOffsetX = role === 'cewek' ? 0.072 : 0.076;
  const leftHipPivot = new THREE.Group();
  leftHipPivot.position.set(-hipOffsetX, -0.02, 0);
  pelvisGroup.add(leftHipPivot);

  const rightHipPivot = new THREE.Group();
  rightHipPivot.position.set(hipOffsetX, -0.02, 0);
  pelvisGroup.add(rightHipPivot);

  const thighLen = 0.41;
  const shinLen = 0.37;

  function buildLeg(hipPivot: THREE.Group): THREE.Group {
    // Hip joint sphere in solid pants material
    const hipBall = new THREE.Mesh(new THREE.SphereGeometry(0.064, 16, 14), pantsMat);
    hipPivot.add(hipBall);

    // Thigh segment
    const thigh = createSolidLimbSegment(0.064, 0.052, thighLen, pantsMat, true);
    hipPivot.add(thigh);

    // Knee Pivot
    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -thighLen, 0);
    hipPivot.add(kneePivot);

    const kneeJoint = new THREE.Mesh(new THREE.SphereGeometry(0.051, 14, 12), pantsMat);
    kneePivot.add(kneeJoint);

    // Shin segment (solid jeans/trousers)
    const shin = createSolidLimbSegment(0.051, 0.044, shinLen, pantsMat, true);
    kneePivot.add(shin);

    // Tiny ankle skin peek inside shoe collar (only below trouser cuff)
    const ankle = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.026, 0.045, 14), skinMat);
    ankle.position.y = -shinLen - 0.01;
    kneePivot.add(ankle);

    // Sneaker
    const shoe = createDetailedShoe(shoeMat, soleMat);
    shoe.position.set(0, -shinLen - 0.07, 0);
    kneePivot.add(shoe);

    return kneePivot;
  }

  const leftKneePivot = buildLeg(leftHipPivot);
  const rightKneePivot = buildLeg(rightHipPivot);

  // ---------------- TORSO (Knit Sweater / Casual Top — Solid Shell) ----------------
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.09, 0);
  pelvisGroup.add(torsoGroup);

  const torsoPts: THREE.Vector2[] =
    role === 'cewek'
      ? [
          new THREE.Vector2(0.001, 0.0),
          new THREE.Vector2(0.116, 0.0), // waist hem overlaps waistband cleanly
          new THREE.Vector2(0.105, 0.11), // slender waist
          new THREE.Vector2(0.128, 0.25), // bust / ribcage
          new THREE.Vector2(0.14, 0.36), // shoulders
          new THREE.Vector2(0.065, 0.415), // neckline
          new THREE.Vector2(0.001, 0.42),
        ]
      : [
          new THREE.Vector2(0.001, 0.0),
          new THREE.Vector2(0.118, 0.0),
          new THREE.Vector2(0.115, 0.12),
          new THREE.Vector2(0.142, 0.28),
          new THREE.Vector2(0.156, 0.38),
          new THREE.Vector2(0.072, 0.43),
          new THREE.Vector2(0.001, 0.435),
        ];

  const torsoGeo = new THREE.LatheGeometry(torsoPts, 24);
  const torsoMesh = new THREE.Mesh(torsoGeo, shirtMat);
  torsoMesh.scale.set(1.06, 1.0, 0.72);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  torsoGroup.add(torsoMesh);

  // Subtle ribbed hem & collar trim (adds solid garment thickness like Panel 3)
  const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.015, 10, 22), shirtMat);
  collarRing.rotation.x = Math.PI / 2 + 0.18;
  collarRing.scale.set(1.05, 0.85, 1.0);
  collarRing.position.set(0, 0.405, 0.012);
  torsoGroup.add(collarRing);

  if (role === 'cewek') {
    // Delicate small ribbon detail on knit top chest (Panel 3)
    const tinyKnot = new THREE.Mesh(new THREE.SphereGeometry(0.013, 10, 8), shirtMat);
    tinyKnot.position.set(0, 0.325, 0.095);
    torsoGroup.add(tinyKnot);
    [-0.016, 0.016].forEach((bx) => {
      const loop = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.014, 4, 8), shirtMat);
      loop.position.set(bx, 0.325, 0.095);
      loop.rotation.z = bx > 0 ? 1.2 : -1.2;
      torsoGroup.add(loop);
    });
  }

  // Slender neck (starts inside collar, never pokes out sides)
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.125, 16), skinMat);
  neck.position.set(0, 0.445, 0.004);
  neck.castShadow = true;
  torsoGroup.add(neck);

  // ---------------- ARTICULATED ARMS (Shoulder + Elbow + Hand) ----------------
  const shoulderX = role === 'cewek' ? 0.152 : 0.172;
  const shoulderY = role === 'cewek' ? 0.355 : 0.37;

  const leftShoulderPivot = new THREE.Group();
  leftShoulderPivot.position.set(-shoulderX, shoulderY, 0);
  torsoGroup.add(leftShoulderPivot);

  const rightShoulderPivot = new THREE.Group();
  rightShoulderPivot.position.set(shoulderX, shoulderY, 0);
  torsoGroup.add(rightShoulderPivot);

  const upperArmLen = 0.24;
  const forearmLen = 0.22;
  const longSleeve = role === 'cewek' ? personality !== 'ceria' : personality === 'kalem';

  function buildArm(shoulderPivot: THREE.Group, side: number): THREE.Group {
    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.048, 14, 12), shirtMat);
    shoulderCap.castShadow = true;
    shoulderPivot.add(shoulderCap);

    if (longSleeve) {
      const sleeveUpper = createSolidLimbSegment(0.047, 0.041, upperArmLen, shirtMat, true);
      shoulderPivot.add(sleeveUpper);
    } else {
      const shortSleeve = createSolidLimbSegment(0.049, 0.046, 0.12, shirtMat, true);
      shoulderPivot.add(shortSleeve);
      const bareUpper = createSolidLimbSegment(0.036, 0.032, upperArmLen - 0.1, skinMat, true);
      bareUpper.position.y = -0.1;
      shoulderPivot.add(bareUpper);
    }

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0, -upperArmLen, 0);
    shoulderPivot.add(elbowPivot);

    if (longSleeve) {
      const elbowSleeve = new THREE.Mesh(new THREE.SphereGeometry(0.041, 14, 12), shirtMat);
      elbowPivot.add(elbowSleeve);
      const sleeveFore = createSolidLimbSegment(0.041, 0.036, forearmLen - 0.04, shirtMat, true);
      elbowPivot.add(sleeveFore);
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 8, 16), shirtMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = -(forearmLen - 0.04);
      elbowPivot.add(cuff);
      const wristSkin = createSolidLimbSegment(0.025, 0.022, 0.05, skinMat, true);
      wristSkin.position.y = -(forearmLen - 0.045);
      elbowPivot.add(wristSkin);
    } else {
      const elbowSkin = new THREE.Mesh(new THREE.SphereGeometry(0.031, 12, 10), skinMat);
      elbowPivot.add(elbowSkin);
      const foreSkin = createSolidLimbSegment(0.031, 0.024, forearmLen, skinMat, true);
      elbowPivot.add(foreSkin);
    }

    const hand = createHumanHand(skinMat, side);
    hand.position.set(0, -forearmLen, 0.004);
    elbowPivot.add(hand);

    return elbowPivot;
  }

  const leftElbowPivot = buildArm(leftShoulderPivot, -1);
  const rightElbowPivot = buildArm(rightShoulderPivot, 1);

  // ---------------- SEMI-REALISTIC ANIME-3D HEAD & EXPRESSIVE FACE ----------------
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.59, 0.01);
  torsoGroup.add(headGroup);

  // Oval sculpted cranium + soft jawline
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.112, 28, 24), skinMat);
  cranium.scale.set(0.92, 1.06, 0.96);
  cranium.castShadow = true;
  cranium.receiveShadow = true;
  headGroup.add(cranium);

  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.086, 22, 18), skinMat);
  jaw.scale.set(0.86, 0.88, 0.84);
  jaw.position.set(0, -0.042, 0.016);
  headGroup.add(jaw);

  // Soft cheek blush
  [-0.048, 0.048].forEach((cx) => {
    const blush = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), blushMat);
    blush.scale.set(1.3, 0.7, 0.35);
    blush.position.set(cx, -0.022, 0.088);
    headGroup.add(blush);
  });

  // Sculpted ears
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), skinMat);
    ear.scale.set(0.42, 1.05, 0.72);
    ear.position.set(side * 0.102, -0.012, -0.008);
    ear.rotation.z = side * -0.12;
    headGroup.add(ear);
  });

  // Delicate nose bridge
  const nose = new THREE.Mesh(new THREE.CapsuleGeometry(0.007, 0.018, 4, 8), skinMat);
  nose.position.set(0, -0.018, 0.105);
  nose.rotation.x = -0.22;
  headGroup.add(nose);

  // Expressive anime-3D eyes with eyelids (for natural blinking)
  const eyelids: THREE.Mesh[] = [];
  [-0.039, 0.039].forEach((ex, idx) => {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(ex, 0.008, 0.091);
    eyeGroup.rotation.y = idx === 0 ? -0.14 : 0.14;

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.024, 16, 14), scleraMat);
    sclera.scale.set(1.12, 0.92, 0.45);
    eyeGroup.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0185, 16, 14), irisMat);
    iris.scale.set(1.0, 1.04, 0.42);
    iris.position.set(0, -0.001, 0.006);
    eyeGroup.add(iris);

    const catchBig = new THREE.Mesh(new THREE.SphereGeometry(0.0052, 8, 8), catchlightMat);
    catchBig.position.set(-0.006, 0.007, 0.014);
    eyeGroup.add(catchBig);

    const catchSmall = new THREE.Mesh(new THREE.SphereGeometry(0.0026, 8, 8), catchlightMat);
    catchSmall.position.set(0.006, -0.005, 0.013);
    eyeGroup.add(catchSmall);

    // Upper dark lash line
    const lash = new THREE.Mesh(
      new THREE.TorusGeometry(0.024, 0.0032, 6, 14, Math.PI * 0.85),
      hairMat,
    );
    lash.rotation.z = Math.PI * 0.08;
    lash.position.set(0, 0.002, 0.009);
    eyeGroup.add(lash);

    // Blinking eyelid cover
    const eyelid = new THREE.Mesh(
      new THREE.SphereGeometry(0.0255, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      skinMat,
    );
    eyelid.scale.set(1.15, 0.15, 0.55);
    eyelid.position.set(0, 0.018, 0.003);
    eyeGroup.add(eyelid);
    eyelids.push(eyelid);

    headGroup.add(eyeGroup);
  });

  // Eyebrows
  const browGeo = new THREE.CapsuleGeometry(0.0038, 0.034, 4, 8);
  browGeo.rotateZ(Math.PI / 2);
  const leftBrow = new THREE.Mesh(browGeo, hairMat);
  leftBrow.position.set(-0.04, 0.044, 0.095);
  leftBrow.rotation.z = 0.08;
  headGroup.add(leftBrow);

  const rightBrow = new THREE.Mesh(browGeo, hairMat);
  rightBrow.position.set(0.04, 0.044, 0.095);
  rightBrow.rotation.z = -0.08;
  headGroup.add(rightBrow);

  // Lips: gentle smile / pout / sleep
  const happyMouth = new THREE.Group();
  happyMouth.position.set(0, -0.056, 0.096);
  const smileArc = new THREE.Mesh(
    new THREE.TorusGeometry(0.016, 0.0038, 6, 14, Math.PI * 0.85),
    lipMat,
  );
  smileArc.rotation.z = Math.PI + Math.PI * 0.075;
  happyMouth.add(smileArc);
  headGroup.add(happyMouth);

  const poutMouth = new THREE.Mesh(
    new THREE.TorusGeometry(0.014, 0.004, 6, 14, Math.PI * 0.85),
    lipMat,
  );
  poutMouth.position.set(0, -0.068, 0.096);
  poutMouth.rotation.z = Math.PI * 0.075;
  poutMouth.visible = false;
  headGroup.add(poutMouth);

  const sleepMouth = new THREE.Mesh(new THREE.CapsuleGeometry(0.003, 0.014, 4, 8), lipMat);
  sleepMouth.rotation.z = Math.PI / 2;
  sleepMouth.position.set(0, -0.059, 0.097);
  sleepMouth.visible = false;
  headGroup.add(sleepMouth);

  // ---------------- NATURAL LAYERED HAIR & SPRING GROUPS ----------------
  const hairCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.118, 26, 20, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat,
  );
  hairCrown.scale.set(0.95, 1.05, 0.99);
  hairCrown.rotation.x = -0.26;
  hairCrown.position.set(0, 0.012, -0.005);
  hairCrown.castShadow = true;
  headGroup.add(hairCrown);

  // Soft parted curtain bangs & wispy brow strands
  const bangStrands: THREE.Vector3[][] =
    role === 'cewek'
      ? [
          [new THREE.Vector3(0.0, 0.115, 0.04), new THREE.Vector3(-0.05, 0.075, 0.098), new THREE.Vector3(-0.09, 0.01, 0.09)],
          [new THREE.Vector3(0.0, 0.115, 0.04), new THREE.Vector3(0.05, 0.075, 0.098), new THREE.Vector3(0.09, 0.01, 0.09)],
          [new THREE.Vector3(-0.015, 0.112, 0.05), new THREE.Vector3(-0.028, 0.065, 0.106), new THREE.Vector3(-0.036, 0.025, 0.105)],
          [new THREE.Vector3(0.015, 0.112, 0.05), new THREE.Vector3(0.028, 0.065, 0.106), new THREE.Vector3(0.036, 0.025, 0.105)],
        ]
      : [
          [new THREE.Vector3(0.0, 0.115, 0.035), new THREE.Vector3(-0.042, 0.072, 0.102), new THREE.Vector3(-0.065, 0.025, 0.095)],
          [new THREE.Vector3(0.0, 0.115, 0.035), new THREE.Vector3(0.0, 0.076, 0.106), new THREE.Vector3(-0.01, 0.032, 0.104)],
          [new THREE.Vector3(0.01, 0.115, 0.035), new THREE.Vector3(0.048, 0.072, 0.102), new THREE.Vector3(0.074, 0.022, 0.09)],
        ];
  bangStrands.forEach((pts) => {
    headGroup.add(createSculptedHairStrand(pts, 0.026, 0.008, hairMat));
  });

  // Dynamic swaying hair groups
  const hairBackGroup = new THREE.Group();
  hairBackGroup.position.set(0, 0.02, -0.055);
  headGroup.add(hairBackGroup);

  const hairLeftLock = new THREE.Group();
  hairLeftLock.position.set(-0.088, 0.035, 0.032);
  headGroup.add(hairLeftLock);

  const hairRightLock = new THREE.Group();
  hairRightLock.position.set(0.088, 0.035, 0.032);
  headGroup.add(hairRightLock);

  if (role === 'cewek') {
    // Soft flowing mid-back layered hair (Panel 2 & 4)
    const backAngles = [-0.75, -0.45, -0.2, 0, 0.2, 0.45, 0.75];
    backAngles.forEach((ang, idx) => {
      const xTop = Math.sin(ang) * 0.095;
      const zTop = -Math.cos(ang) * 0.052;
      const xMid = Math.sin(ang) * 0.135;
      const zMid = -Math.cos(ang) * 0.07 - 0.02;
      const xEnd = Math.sin(ang) * (0.145 + (idx % 2) * 0.015);
      const zEnd = -Math.cos(ang) * 0.065 - (idx % 2 === 0 ? 0.04 : 0.01);
      const yEnd = -0.34 - (1 - Math.abs(ang)) * 0.07;

      hairBackGroup.add(
        createSculptedHairStrand(
          [
            new THREE.Vector3(xTop, 0.05, zTop),
            new THREE.Vector3(xMid, -0.14, zMid),
            new THREE.Vector3(xEnd, yEnd, zEnd),
          ],
          0.044,
          0.016,
          hairMat,
        ),
      );
    });

    // Face-framing front shoulder locks
    hairLeftLock.add(
      createSculptedHairStrand(
        [
          new THREE.Vector3(0, 0.02, 0),
          new THREE.Vector3(-0.022, -0.12, 0.02),
          new THREE.Vector3(-0.01, -0.26, 0.04),
        ],
        0.026,
        0.009,
        hairMat,
      ),
    );
    hairRightLock.add(
      createSculptedHairStrand(
        [
          new THREE.Vector3(0, 0.02, 0),
          new THREE.Vector3(0.022, -0.12, 0.02),
          new THREE.Vector3(0.01, -0.26, 0.04),
        ],
        0.026,
        0.009,
        hairMat,
      ),
    );
  } else {
    // Male natural layered nape crop
    [-0.5, -0.22, 0, 0.22, 0.5].forEach((ang) => {
      const x = Math.sin(ang) * 0.09;
      const z = -Math.cos(ang) * 0.052;
      hairBackGroup.add(
        createSculptedHairStrand(
          [
            new THREE.Vector3(x, 0.05, z),
            new THREE.Vector3(x * 1.02, -0.05, z - 0.008),
            new THREE.Vector3(x * 0.9, -0.12, z + 0.008),
          ],
          0.036,
          0.012,
          hairMat,
        ),
      );
    });
  }

  // ---------------- ACCESSORIES (Pita, Kacamata Bulat, Anting) ----------------
  // 1. Pita Rambut (Satin Ribbon Bow)
  const ribbonGroup = new THREE.Group();
  ribbonGroup.position.set(role === 'cewek' ? 0.072 : 0.0, 0.115, role === 'cewek' ? -0.068 : -0.088);
  ribbonGroup.rotation.y = role === 'cewek' ? 0.5 : 0;
  const rKnot = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 10), ribbonMat);
  ribbonGroup.add(rKnot);
  [-1, 1].forEach((s) => {
    const loop = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.036, 6, 10), ribbonMat);
    loop.scale.set(1.0, 1.0, 0.55);
    loop.position.set(s * 0.036, 0.008, 0);
    loop.rotation.z = s * 1.15;
    ribbonGroup.add(loop);

    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.048, 4, 8), ribbonMat);
    tail.position.set(s * 0.018, -0.036, -0.005);
    tail.rotation.z = s * 0.35;
    ribbonGroup.add(tail);
  });
  ribbonGroup.visible = accessory === 'pita';
  headGroup.add(ribbonGroup);

  // 2. Kacamata Bulat (Thin Round Frame Glasses)
  const glassesGroup = new THREE.Group();
  glassesGroup.position.set(0, 0.008, 0.112);
  [-0.039, 0.039].forEach((gx) => {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.0032, 8, 22), metalMat);
    rim.position.x = gx;
    glassesGroup.add(rim);
  });
  const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.024, 8), metalMat);
  bridge.rotation.z = Math.PI / 2;
  bridge.position.set(0, 0.003, 0);
  glassesGroup.add(bridge);
  glassesGroup.visible = accessory === 'kacamata';
  headGroup.add(glassesGroup);

  // 3. Anting (Pearl & Gold Drop Earrings)
  const earringsGroup = new THREE.Group();
  [-1, 1].forEach((s) => {
    const stud = new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 8), metalMat);
    stud.position.set(s * 0.104, -0.034, -0.002);
    earringsGroup.add(stud);

    const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 10), soleMat);
    pearl.position.set(s * 0.104, -0.05, -0.002);
    earringsGroup.add(pearl);
  });
  earringsGroup.visible = accessory === 'anting';
  headGroup.add(earringsGroup);

  return {
    root,
    pelvisGroup,
    torsoGroup,
    headGroup,
    hairBackGroup,
    hairLeftLock,
    hairRightLock,
    leftShoulderPivot,
    leftElbowPivot,
    rightShoulderPivot,
    rightElbowPivot,
    leftHipPivot,
    leftKneePivot,
    rightHipPivot,
    rightKneePivot,
    leftEyelid: eyelids[0],
    rightEyelid: eyelids[1],
    happyMouth,
    poutMouth,
    sleepMouth,
    leftBrow,
    rightBrow,
    ribbonGroup,
    glassesGroup,
    earringsGroup,
    shadowDisc,
    shirtMat,
    pantsMat,
    hairMat,
    ribbonMat,
    springState: {
      pitch: 0,
      pitchVel: 0,
      roll: 0,
      rollVel: 0,
      lastYaw: 0,
      blinkTimer: 2.0 + Math.random() * 2.5,
    },
  };
}

export function updateHumanStyle(
  rig: HumanRig,
  role: RoleType,
  personality: PersonalityType,
  hairColorHex: string,
  accessory: AccessoryType,
  isNgambek: boolean,
  pose: CharacterPose = 'idle',
) {
  const pal = getOutfitPalette(personality, role);
  rig.shirtMat.color.setHex(pal.shirtHex);
  rig.pantsMat.color.setHex(pal.pantsHex);
  rig.ribbonMat.color.setHex(pal.ribbonHex);
  if (hairColorHex) {
    rig.hairMat.color.set(hairColorHex);
  }

  rig.ribbonGroup.visible = accessory === 'pita';
  rig.glassesGroup.visible = accessory === 'kacamata';
  rig.earringsGroup.visible = accessory === 'anting';

  const isSleeping = pose === 'sleep';
  rig.happyMouth.visible = !isNgambek && !isSleeping;
  rig.poutMouth.visible = isNgambek && !isSleeping;
  rig.sleepMouth.visible = isSleeping;

  if (isNgambek) {
    rig.leftBrow.rotation.z = -0.26;
    rig.rightBrow.rotation.z = 0.26;
  } else {
    rig.leftBrow.rotation.z = 0.08;
    rig.rightBrow.rotation.z = -0.08;
  }
}

export function animateHumanCharacter(
  rig: HumanRig,
  elapsed: number,
  dt: number,
  speedNorm: number,
  pose: CharacterPose = 'idle',
) {
  const safeDt = Math.min(Math.max(dt, 0.001), 0.06);

  // Target joint angles
  let pelvisY = 0.88;
  let pelvisRotX = 0;
  let torsoRotX = 0;
  let torsoRotZ = 0;
  let headRotX = 0;
  let headRotY = 0;
  let lHipX = 0;
  let rHipX = 0;
  let lKneeX = 0;
  let rKneeX = 0;
  let lShoulderX = 0;
  let rShoulderX = 0;
  let lShoulderZ = 0.09;
  let rShoulderZ = -0.09;
  let lElbowX = -0.14;
  let rElbowX = -0.14;

  if (pose === 'sleep') {
    // Lying flat supine on mattress (root is already positioned at bed level)
    pelvisY = 0.09;
    pelvisRotX = -Math.PI / 2;
    torsoRotX = 0.04;
    headRotX = 0.14;
    headRotY = Math.sin(elapsed * 0.6) * 0.05;
    lShoulderX = 0.08;
    rShoulderX = -0.15;
    lShoulderZ = 0.18;
    rShoulderZ = -0.16;
    lElbowX = -0.25;
    rElbowX = -0.55;
    lHipX = 0.04;
    rHipX = -0.04;
    lKneeX = 0.08;
    rKneeX = 0.12;
    rig.shadowDisc.visible = false;
  } else if (pose === 'sit') {
    // Seated comfortably on sofa cushion: 90-deg hip & knee flex, hands resting on thighs
    pelvisY = 0.44;
    pelvisRotX = -0.06;
    torsoRotX = -0.12;
    headRotX = 0.08;
    headRotY = Math.sin(elapsed * 0.9) * 0.08;
    lHipX = -1.42;
    rHipX = -1.42;
    lKneeX = 1.46;
    rKneeX = 1.46;
    lShoulderX = -0.45;
    rShoulderX = -0.45;
    lShoulderZ = 0.12;
    rShoulderZ = -0.12;
    lElbowX = -0.82;
    rElbowX = -0.82;
    rig.shadowDisc.visible = false;
  } else if (pose === 'pilates') {
    pelvisY = 0.87 + Math.sin(elapsed * 2.0) * 0.018;
    torsoRotX = 0.04;
    lShoulderZ = -1.15 - Math.sin(elapsed * 2.0) * 0.3;
    rShoulderZ = 1.15 + Math.sin(elapsed * 2.0) * 0.3;
    lElbowX = -0.25;
    rElbowX = -0.25;
    rig.shadowDisc.visible = true;
  } else if (speedNorm > 0.05) {
    // Smooth articulated human walk / light jog
    const freq = 7.4 + speedNorm * 2.1;
    const phase = elapsed * freq;
    const stride = 0.56 * speedNorm;
    const sinP = Math.sin(phase);
    const cosP = Math.cos(phase);

    pelvisY = 0.875 + Math.abs(cosP) * 0.028 * speedNorm;
    torsoRotX = 0.05 * speedNorm;
    torsoRotZ = sinP * 0.03 * speedNorm;
    headRotX = -0.03 * speedNorm;

    lHipX = sinP * stride;
    rHipX = -sinP * stride;
    // Knee bends smoothly during swing phase (never hyperextends backward)
    lKneeX = Math.max(0.05, -cosP * 0.62 * speedNorm + 0.18 * speedNorm);
    rKneeX = Math.max(0.05, cosP * 0.62 * speedNorm + 0.18 * speedNorm);

    // Opposite natural arm swing with bent elbows
    lShoulderX = -sinP * stride * 0.72;
    rShoulderX = sinP * stride * 0.72;
    lElbowX = -0.24 - Math.max(0, -sinP) * 0.32 * speedNorm;
    rElbowX = -0.24 - Math.max(0, sinP) * 0.32 * speedNorm;
    lShoulderZ = 0.1;
    rShoulderZ = -0.1;
    rig.shadowDisc.visible = true;
  } else {
    // Natural human idle: soft chest breathing & relaxed gesture
    const breath = Math.sin(elapsed * 2.1);
    pelvisY = 0.88 + breath * 0.005;
    torsoRotX = breath * 0.015;
    headRotY = Math.sin(elapsed * 0.75) * 0.06;
    headRotX = Math.sin(elapsed * 1.1) * 0.025;
    lShoulderZ = 0.095 + breath * 0.012;
    rShoulderZ = -0.095 - breath * 0.012;
    lElbowX = -0.18 + Math.sin(elapsed * 1.4) * 0.03;
    rElbowX = -0.18 - Math.sin(elapsed * 1.4) * 0.03;
    rig.shadowDisc.visible = true;
  }

  const dampRate = pose === 'sit' || pose === 'sleep' ? 10 : 12;
  rig.pelvisGroup.position.y = THREE.MathUtils.damp(rig.pelvisGroup.position.y, pelvisY, dampRate, safeDt);
  rig.pelvisGroup.rotation.x = THREE.MathUtils.damp(rig.pelvisGroup.rotation.x, pelvisRotX, dampRate, safeDt);
  rig.torsoGroup.rotation.x = THREE.MathUtils.damp(rig.torsoGroup.rotation.x, torsoRotX, dampRate, safeDt);
  rig.torsoGroup.rotation.z = THREE.MathUtils.damp(rig.torsoGroup.rotation.z, torsoRotZ, dampRate, safeDt);
  rig.headGroup.rotation.x = THREE.MathUtils.damp(rig.headGroup.rotation.x, headRotX, dampRate, safeDt);
  rig.headGroup.rotation.y = THREE.MathUtils.damp(rig.headGroup.rotation.y, headRotY, dampRate, safeDt);

  rig.leftHipPivot.rotation.x = THREE.MathUtils.damp(rig.leftHipPivot.rotation.x, lHipX, dampRate, safeDt);
  rig.rightHipPivot.rotation.x = THREE.MathUtils.damp(rig.rightHipPivot.rotation.x, rHipX, dampRate, safeDt);
  rig.leftKneePivot.rotation.x = THREE.MathUtils.damp(rig.leftKneePivot.rotation.x, lKneeX, dampRate, safeDt);
  rig.rightKneePivot.rotation.x = THREE.MathUtils.damp(rig.rightKneePivot.rotation.x, rKneeX, dampRate, safeDt);

  rig.leftShoulderPivot.rotation.x = THREE.MathUtils.damp(rig.leftShoulderPivot.rotation.x, lShoulderX, dampRate, safeDt);
  rig.rightShoulderPivot.rotation.x = THREE.MathUtils.damp(rig.rightShoulderPivot.rotation.x, rShoulderX, dampRate, safeDt);
  rig.leftShoulderPivot.rotation.z = THREE.MathUtils.damp(rig.leftShoulderPivot.rotation.z, lShoulderZ, dampRate, safeDt);
  rig.rightShoulderPivot.rotation.z = THREE.MathUtils.damp(rig.rightShoulderPivot.rotation.z, rShoulderZ, dampRate, safeDt);
  rig.leftElbowPivot.rotation.x = THREE.MathUtils.damp(rig.leftElbowPivot.rotation.x, lElbowX, dampRate, safeDt);
  rig.rightElbowPivot.rotation.x = THREE.MathUtils.damp(rig.rightElbowPivot.rotation.x, rElbowX, dampRate, safeDt);

  // Subtle chest breathing scale
  const chestScale = 1 + Math.sin(elapsed * 2.1) * 0.012;
  rig.torsoGroup.scale.set(chestScale, 1, chestScale);

  // Natural automatic eye blinking (closed continuously while sleeping)
  const sp = rig.springState;
  let lidScaleY = 0.14;
  if (pose === 'sleep') {
    lidScaleY = 1.05;
  } else {
    sp.blinkTimer -= safeDt;
    if (sp.blinkTimer < 0) {
      if (sp.blinkTimer > -0.14) {
        const blinkCurve = Math.sin(((-sp.blinkTimer) / 0.14) * Math.PI);
        lidScaleY = THREE.MathUtils.lerp(0.14, 1.05, blinkCurve);
      } else {
        sp.blinkTimer = 2.6 + Math.random() * 2.8;
      }
    }
  }
  rig.leftEyelid.scale.y = lidScaleY;
  rig.rightEyelid.scale.y = lidScaleY;

  // Secondary spring physics for layered hair sway
  let yawDelta = rig.root.rotation.y - sp.lastYaw;
  while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
  while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
  sp.lastYaw = rig.root.rotation.y;

  const targetPitch =
    pose === 'sleep'
      ? 0.04
      : 0.14 * speedNorm + Math.sin(elapsed * 1.9) * 0.025 + Math.abs(Math.sin(elapsed * 7.5)) * 0.04 * speedNorm;
  const targetRoll =
    THREE.MathUtils.clamp(-yawDelta * 2.8, -0.25, 0.25) +
    Math.sin(elapsed * 1.45) * 0.022 +
    Math.cos(elapsed * 7.5) * 0.04 * speedNorm;

  const stiffness = 68;
  const damping = 9.5;
  sp.pitchVel += (-stiffness * (sp.pitch - targetPitch) - damping * sp.pitchVel) * safeDt;
  sp.pitch += sp.pitchVel * safeDt;
  sp.rollVel += (-stiffness * (sp.roll - targetRoll) - damping * sp.rollVel) * safeDt;
  sp.roll += sp.rollVel * safeDt;

  rig.hairBackGroup.rotation.x = THREE.MathUtils.clamp(sp.pitch, -0.2, 0.45);
  rig.hairBackGroup.rotation.z = THREE.MathUtils.clamp(sp.roll, -0.3, 0.3);
  rig.hairLeftLock.rotation.x = THREE.MathUtils.clamp(sp.pitch * 0.65, -0.15, 0.28);
  rig.hairLeftLock.rotation.z = THREE.MathUtils.clamp(sp.roll * 0.55 - 0.03, -0.22, 0.2);
  rig.hairRightLock.rotation.x = THREE.MathUtils.clamp(sp.pitch * 0.65, -0.15, 0.28);
  rig.hairRightLock.rotation.z = THREE.MathUtils.clamp(sp.roll * 0.55 + 0.03, -0.2, 0.22);
}
