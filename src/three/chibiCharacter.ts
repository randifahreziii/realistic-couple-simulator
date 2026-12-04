import * as THREE from 'three';
import { PERSONALITY_LIST, PersonalityType, RoleType } from '../types/game';

export interface ChibiRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  hairFlowGroup: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  capGroup: THREE.Group;
  capMat: THREE.MeshStandardMaterial;
  shirtMat: THREE.MeshStandardMaterial;
  happyMouth: THREE.Group;
  poutMouth: THREE.Mesh;
  leftBrow: THREE.Mesh;
  rightBrow: THREE.Mesh;
}

function getPersonalityAccent(p: PersonalityType): { shirtHex: number; capHex: number } {
  const found = PERSONALITY_LIST.find((item) => item.id === p);
  if (!found) return { shirtHex: 0xf4bd62, capHex: 0xf47c72 };
  // Blend warm vinyl-toy signature colors with personality identity
  switch (p) {
    case 'ambis':
      return { shirtHex: 0x5c8ab5, capHex: 0x3b6e8c };
    case 'bucin':
      return { shirtHex: 0xf4bd62, capHex: 0xf27d72 };
    case 'kalem':
      return { shirtHex: 0x7db396, capHex: 0x5b8c6e };
    case 'ceria':
      return { shirtHex: 0xf6c25b, capHex: 0xf29f4b };
    case 'pelupa':
      return { shirtHex: 0xb195d6, capHex: 0x8b6bb1 };
  }
}

function createRoundedLimb(
  topRadius: number,
  bottomRadius: number,
  length: number,
  mat: THREE.Material,
): THREE.Mesh {
  const pts: THREE.Vector2[] = [];
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = -t * length;
    let r = THREE.MathUtils.lerp(topRadius, bottomRadius, t);
    if (i === 0) r *= 0.85;
    if (i === steps) r *= 0.82;
    pts.push(new THREE.Vector2(r, y));
  }
  const geo = new THREE.LatheGeometry(pts, 18);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createSculptedHand(skinMat: THREE.Material, mirrorX: number): THREE.Group {
  const hand = new THREE.Group();
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), skinMat);
  palm.scale.set(0.95, 1.05, 0.72);
  palm.castShadow = true;
  hand.add(palm);

  // Thumb
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.042, 4, 8), skinMat);
  thumb.position.set(mirrorX * -0.055, -0.01, 0.025);
  thumb.rotation.z = mirrorX * -0.55;
  hand.add(thumb);

  // Three soft rounded vinyl fingers
  [-0.028, 0, 0.028].forEach((fx, idx) => {
    const finger = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.017, idx === 1 ? 0.048 : 0.038, 4, 8),
      skinMat,
    );
    finger.position.set(fx, -0.065, 0.006);
    hand.add(finger);
  });

  return hand;
}

function createSneaker(
  upperColor: number,
  soleMat: THREE.Material,
  sockMat: THREE.Material,
  laceMat: THREE.Material,
): THREE.Group {
  const shoe = new THREE.Group();
  const upperMat = new THREE.MeshStandardMaterial({
    color: upperColor,
    roughness: 0.55,
    metalness: 0.03,
  });

  // White ankle sock cuff
  const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.078, 0.075, 14), sockMat);
  sock.position.y = 0.14;
  shoe.add(sock);

  // White rubber sole
  const sole = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.14, 8, 14), soleMat);
  sole.rotation.x = Math.PI / 2;
  sole.scale.set(1.05, 1.0, 0.48);
  sole.position.set(0, 0.045, 0.045);
  sole.castShadow = true;
  shoe.add(sole);

  // Main sneaker upper body
  const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.1, 8, 14), upperMat);
  upper.rotation.x = Math.PI / 2;
  upper.scale.set(1.0, 1.0, 0.78);
  upper.position.set(0, 0.088, 0.025);
  upper.castShadow = true;
  shoe.add(upper);

  // Rounded white toe cap
  const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.086, 14, 12), soleMat);
  toeCap.scale.set(1.0, 0.72, 1.05);
  toeCap.position.set(0, 0.072, 0.115);
  shoe.add(toeCap);

  // Crisscross white laces
  [0.05, 0.075, 0.1].forEach((lz, i) => {
    const lace = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.014, 0.014), laceMat);
    lace.position.set(0, 0.125 - i * 0.014, lz);
    shoe.add(lace);
  });

  return shoe;
}

export function createChibiCharacter(
  role: RoleType,
  personality: PersonalityType,
): ChibiRig {
  const colors = getPersonalityAccent(personality);
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Soft vinyl-toy PBR materials (roughness ~0.55)
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xf7c9b0,
    roughness: 0.54,
    metalness: 0.02,
  });
  const blushMat = new THREE.MeshStandardMaterial({
    color: 0xf19c8e,
    roughness: 0.65,
    metalness: 0.01,
  });
  const noseMat = new THREE.MeshStandardMaterial({
    color: 0xeba588,
    roughness: 0.56,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: colors.shirtHex,
    roughness: 0.58,
    metalness: 0.02,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: colors.capHex,
    roughness: 0.52,
    metalness: 0.04,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x2f2826,
    roughness: 0.48,
    metalness: 0.06,
  });
  const whiteTrimMat = new THREE.MeshStandardMaterial({
    color: 0xfbf7f2,
    roughness: 0.5,
  });
  const denimMat = new THREE.MeshStandardMaterial({
    color: role === 'cowok' ? 0x4b85b3 : 0xf27d72,
    roughness: 0.62,
  });
  const cuffMat = new THREE.MeshStandardMaterial({
    color: 0xd9e1e8,
    roughness: 0.68,
  });
  const backpackMat = new THREE.MeshStandardMaterial({
    color: 0x4c87b8,
    roughness: 0.56,
  });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 });
  const irisMat = new THREE.MeshStandardMaterial({ color: 0x522818, roughness: 0.2 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x160e0b, roughness: 0.15 });
  const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  // Ground contact shadow
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.36, 24),
    new THREE.MeshBasicMaterial({
      color: 0x241914,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
    }),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.015;
  root.add(shadowDisc);

  // ---------------- LEGS & SNEAKERS ----------------
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.115, 0.52, 0);
  bodyGroup.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.115, 0.52, 0);
  bodyGroup.add(rightLegPivot);

  [leftLegPivot, rightLegPivot].forEach((legPivot) => {
    const legSkin = createRoundedLimb(0.082, 0.066, 0.36, skinMat);
    legPivot.add(legSkin);

    if (role === 'cowok') {
      const shortLeg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.102, 0.098, 0.2, 16),
        denimMat,
      );
      shortLeg.position.y = -0.07;
      shortLeg.castShadow = true;
      legPivot.add(shortLeg);

      const cuff = new THREE.Mesh(
        new THREE.TorusGeometry(0.096, 0.02, 10, 18),
        cuffMat,
      );
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = -0.17;
      legPivot.add(cuff);
    } else {
      const underShort = new THREE.Mesh(
        new THREE.CylinderGeometry(0.092, 0.088, 0.14, 14),
        denimMat,
      );
      underShort.position.y = -0.04;
      legPivot.add(underShort);
    }

    const sneaker = createSneaker(
      role === 'cowok' ? 0x5b9bd5 : 0xf48da0,
      whiteTrimMat,
      whiteTrimMat,
      whiteTrimMat,
    );
    sneaker.position.y = -0.52;
    legPivot.add(sneaker);
  });

  // ---------------- TORSO / DRESS / POLO / BACKPACK ----------------
  const torsoPts: THREE.Vector2[] =
    role === 'cowok'
      ? [
          new THREE.Vector2(0.09, 0.52), // neck base
          new THREE.Vector2(0.22, 0.45), // shoulders
          new THREE.Vector2(0.24, 0.25), // chest
          new THREE.Vector2(0.25, 0.05), // shirt hem
          new THREE.Vector2(0.21, 0.0),
        ]
      : [
          new THREE.Vector2(0.085, 0.54), // neck base
          new THREE.Vector2(0.2, 0.46), // shoulders
          new THREE.Vector2(0.22, 0.26), // waist
          new THREE.Vector2(0.31, -0.04), // A-line dress hem
          new THREE.Vector2(0.26, -0.06),
        ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 24);
  const torsoMesh = new THREE.Mesh(torsoGeo, shirtMat);
  torsoMesh.scale.set(1.04, 1.0, 0.86);
  torsoMesh.position.y = 0.55;
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  bodyGroup.add(torsoMesh);

  if (role === 'cowok') {
    // Denim pelvis/shorts bridge
    const pelvis = new THREE.Mesh(
      new THREE.SphereGeometry(0.225, 16, 12),
      denimMat,
    );
    pelvis.scale.set(1.0, 0.68, 0.85);
    pelvis.position.y = 0.54;
    pelvis.castShadow = true;
    bodyGroup.add(pelvis);

    // Polo collar flaps
    [-0.06, 0.06].forEach((cx) => {
      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, 0.08), shirtMat);
      collar.position.set(cx, 1.04, 0.09);
      collar.rotation.z = cx > 0 ? -0.35 : 0.35;
      collar.rotation.y = cx > 0 ? -0.25 : 0.25;
      bodyGroup.add(collar);
    });

    // Cute Blue Backpack
    const pack = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.16, 0.18, 8, 14),
      backpackMat,
    );
    pack.scale.set(1.05, 1.0, 0.65);
    pack.position.set(0, 0.84, -0.22);
    pack.castShadow = true;
    bodyGroup.add(pack);

    // Shoulder straps
    [-0.125, 0.125].forEach((sx) => {
      const strap = new THREE.Mesh(
        new THREE.TorusGeometry(0.15, 0.024, 8, 16, Math.PI * 1.15),
        backpackMat,
      );
      strap.rotation.y = Math.PI / 2;
      strap.rotation.z = -0.3;
      strap.position.set(sx, 0.89, -0.02);
      bodyGroup.add(strap);
    });
  } else {
    // Girl cute white dress patch on front chest
    const patch = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.075, 0.08, 6, 12),
      whiteTrimMat,
    );
    patch.scale.set(1.0, 1.0, 0.3);
    patch.position.set(0, 0.79, 0.19);
    bodyGroup.add(patch);
  }

  // Slender neck
  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.082, 0.16, 16),
    skinMat,
  );
  neck.position.y = 1.09;
  bodyGroup.add(neck);

  // ---------------- ARMS & HANDS ----------------
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.23, 0.99, 0);
  bodyGroup.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.23, 0.99, 0);
  bodyGroup.add(rightArmPivot);

  [
    { pivot: leftArmPivot, sign: -1 },
    { pivot: rightArmPivot, sign: 1 },
  ].forEach(({ pivot, sign }) => {
    const sleeve = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.075, 0.1, 8, 12),
      shirtMat,
    );
    sleeve.position.set(sign * 0.03, -0.06, 0);
    sleeve.rotation.z = sign * 0.28;
    sleeve.castShadow = true;
    pivot.add(sleeve);

    const armMesh = createRoundedLimb(0.056, 0.048, 0.25, skinMat);
    armMesh.position.set(sign * 0.055, -0.1, 0);
    armMesh.rotation.z = sign * 0.14;
    pivot.add(armMesh);

    const hand = createSculptedHand(skinMat, sign);
    hand.position.set(sign * 0.09, -0.36, 0.01);
    pivot.add(hand);
  });

  // ---------------- CHIBI HEAD & EXPRESSIVE FACE ----------------
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.46, 0);
  bodyGroup.add(headGroup);

  // Smooth rounded chibi head
  const headBase = new THREE.Mesh(new THREE.SphereGeometry(0.35, 28, 24), skinMat);
  headBase.scale.set(1.06, 0.96, 1.0);
  headBase.castShadow = true;
  headBase.receiveShadow = true;
  headGroup.add(headBase);

  // Chubby lower cheeks (blended softly)
  [-0.16, 0.16].forEach((cx) => {
    const chubbyCheek = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 14), skinMat);
    chubbyCheek.scale.set(1.0, 0.85, 0.88);
    chubbyCheek.position.set(cx, -0.09, 0.21);
    headGroup.add(chubbyCheek);

    const blush = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), blushMat);
    blush.scale.set(1.25, 0.75, 0.35);
    blush.position.set(cx * 1.18, -0.07, 0.295);
    headGroup.add(blush);
  });

  // Curved Ears on both sides
  [-1, 1].forEach((side) => {
    const earOuter = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 12), skinMat);
    earOuter.scale.set(0.55, 1.12, 0.78);
    earOuter.position.set(side * 0.355, -0.02, -0.01);
    earOuter.rotation.z = side * -0.15;
    headGroup.add(earOuter);

    const earInner = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), noseMat);
    earInner.scale.set(0.4, 0.85, 0.65);
    earInner.position.set(side * 0.358, -0.02, 0.015);
    headGroup.add(earInner);
  });

  // Cute round button nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), noseMat);
  nose.scale.set(1.15, 0.9, 0.85);
  nose.position.set(0, -0.035, 0.355);
  headGroup.add(nose);

  // Large expressive dark-brown eyes with white catchlights
  [-0.135, 0.135].forEach((ex) => {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(ex, 0.035, 0.305);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 14), eyeWhiteMat);
    sclera.scale.set(1.0, 1.08, 0.55);
    eyeGroup.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 12), irisMat);
    iris.scale.set(1.0, 1.08, 0.48);
    iris.position.set(0, 0, 0.024);
    eyeGroup.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.031, 12, 10), pupilMat);
    pupil.scale.set(1.0, 1.05, 0.45);
    pupil.position.set(0, 0, 0.038);
    eyeGroup.add(pupil);

    const catchBig = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), catchlightMat);
    catchBig.position.set(-0.018, 0.022, 0.05);
    eyeGroup.add(catchBig);

    const catchSmall = new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 8), catchlightMat);
    catchSmall.position.set(0.018, -0.014, 0.048);
    eyeGroup.add(catchSmall);

    headGroup.add(eyeGroup);
  });

  // Curved arched eyebrows
  const browGeo = new THREE.CapsuleGeometry(0.014, 0.085, 4, 10);
  browGeo.rotateZ(Math.PI / 2);
  const leftBrow = new THREE.Mesh(browGeo, hairMat);
  leftBrow.position.set(-0.135, 0.135, 0.315);
  leftBrow.rotation.z = 0.12;
  headGroup.add(leftBrow);

  const rightBrow = new THREE.Mesh(browGeo, hairMat);
  rightBrow.position.set(0.135, 0.135, 0.315);
  rightBrow.rotation.z = -0.12;
  headGroup.add(rightBrow);

  // Sweet Smile Mouth (with cute teeth curve) vs Pout
  const happyMouth = new THREE.Group();
  happyMouth.position.set(0, -0.13, 0.325);
  const mouthLip = new THREE.Mesh(
    new THREE.TorusGeometry(0.068, 0.016, 8, 16, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0xa6443d, roughness: 0.4 }),
  );
  mouthLip.rotation.z = Math.PI;
  happyMouth.add(mouthLip);

  const teeth = new THREE.Mesh(
    new THREE.BoxGeometry(0.095, 0.026, 0.018),
    whiteTrimMat,
  );
  teeth.position.set(0, -0.016, -0.004);
  happyMouth.add(teeth);
  headGroup.add(happyMouth);

  const poutMouth = new THREE.Mesh(
    new THREE.TorusGeometry(0.055, 0.016, 8, 16, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0x993e38, roughness: 0.45 }),
  );
  poutMouth.position.set(0, -0.165, 0.325);
  poutMouth.visible = false;
  headGroup.add(poutMouth);

  // ---------------- HAIR & WAVY ENDS + CASUAL BASEBALL CAP ----------------
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.372, 22, 18, 0, Math.PI * 2, 0, Math.PI * 0.6),
    hairMat,
  );
  hairCap.scale.set(1.05, 0.96, 1.02);
  hairCap.rotation.x = -0.28;
  hairCap.position.y = 0.025;
  hairCap.castShadow = true;
  headGroup.add(hairCap);

  // Fluffy scalloped front bangs
  const bangCount = role === 'cowok' ? 5 : 4;
  for (let i = 0; i < bangCount; i++) {
    const t = i / (bangCount - 1) - 0.5;
    const bang = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), hairMat);
    bang.scale.set(0.95, 1.1, 0.68);
    bang.position.set(
      t * 0.38,
      0.19 - Math.abs(t) * 0.08,
      0.305 - Math.abs(t) * 0.14,
    );
    bang.rotation.x = 0.25;
    headGroup.add(bang);
  }

  const hairFlowGroup = new THREE.Group();
  headGroup.add(hairFlowGroup);

  if (role === 'cewek') {
    // Shoulder-length softly flaring wavy hair
    const backHairPts = [
      new THREE.Vector2(0.01, 0.2),
      new THREE.Vector2(0.35, 0.15),
      new THREE.Vector2(0.34, -0.1),
      new THREE.Vector2(0.37, -0.34),
      new THREE.Vector2(0.42, -0.45),
      new THREE.Vector2(0.28, -0.48),
      new THREE.Vector2(0.01, -0.45),
    ];
    const backHair = new THREE.Mesh(
      new THREE.LatheGeometry(backHairPts, 20, Math.PI * 0.45, Math.PI * 1.1),
      hairMat,
    );
    backHair.position.set(0, 0.02, -0.04);
    backHair.castShadow = true;
    hairFlowGroup.add(backHair);

    // Flared wavy curls on left & right shoulders
    [-1, 1].forEach((side) => {
      const wave = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.32, 8, 14), hairMat);
      wave.position.set(side * 0.34, -0.19, -0.05);
      wave.rotation.z = side * 0.24;
      wave.castShadow = true;
      hairFlowGroup.add(wave);

      const curlEnd = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), hairMat);
      curlEnd.scale.set(1.12, 0.9, 1.0);
      curlEnd.position.set(side * 0.4, -0.37, -0.02);
      curlEnd.castShadow = true;
      hairFlowGroup.add(curlEnd);
    });
  } else {
    // Sideburns
    [-1, 1].forEach((side) => {
      const burn = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.12, 6, 10), hairMat);
      burn.position.set(side * 0.31, 0.07, 0.12);
      headGroup.add(burn);
    });
  }

  // Casual Baseball Cap with curved visor & white front emblem
  const capGroup = new THREE.Group();
  capGroup.position.set(0, 0.145, -0.01);
  capGroup.rotation.x = -0.14;
  headGroup.add(capGroup);

  const capDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.382, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.49),
    capMat,
  );
  capDome.scale.set(1.04, 0.94, 1.03);
  capDome.castShadow = true;
  capGroup.add(capDome);

  // Curved front visor
  const visor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.39, 0.43, 0.036, 22, 1, false, -Math.PI * 0.36, Math.PI * 0.72),
    capMat,
  );
  visor.scale.set(1.0, 1.0, 1.38);
  visor.position.set(0, 0.02, 0.15);
  visor.rotation.x = 0.22;
  visor.castShadow = true;
  capGroup.add(visor);

  // White circular front emblem
  const emblem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095, 0.095, 0.025, 18),
    whiteTrimMat,
  );
  emblem.rotation.x = Math.PI / 2 - 0.55;
  emblem.position.set(0, 0.21, 0.335);
  capGroup.add(emblem);

  // Cap top button
  const capBtn = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), capMat);
  capBtn.position.set(0, 0.36, 0);
  capGroup.add(capBtn);

  return {
    root,
    bodyGroup,
    headGroup,
    hairFlowGroup,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    capGroup,
    capMat,
    shirtMat,
    happyMouth,
    poutMouth,
    leftBrow,
    rightBrow,
  };
}

export function updateChibiStyle(
  rig: ChibiRig,
  personality: PersonalityType,
  isNgambek: boolean,
  _wearingHelmet: boolean,
) {
  const colors = getPersonalityAccent(personality);
  rig.shirtMat.color.setHex(colors.shirtHex);
  rig.capMat.color.setHex(colors.capHex);

  rig.happyMouth.visible = !isNgambek;
  rig.poutMouth.visible = isNgambek;
  if (isNgambek) {
    rig.leftBrow.rotation.z = -0.38;
    rig.rightBrow.rotation.z = 0.38;
  } else {
    rig.leftBrow.rotation.z = 0.12;
    rig.rightBrow.rotation.z = -0.12;
  }
}

export function animateChibiWalk(
  rig: ChibiRig,
  elapsed: number,
  speedNorm: number,
  pose: 'idle' | 'pilates' | 'sit' = 'idle',
) {
  if (speedNorm > 0.05) {
    const strideFreq = 9.5;
    const swing = Math.sin(elapsed * strideFreq) * 0.65 * speedNorm;
    rig.leftLegPivot.rotation.x = swing;
    rig.rightLegPivot.rotation.x = -swing;
    rig.leftArmPivot.rotation.x = -swing * 0.78;
    rig.rightArmPivot.rotation.x = swing * 0.78;
    rig.leftArmPivot.rotation.z = 0.08;
    rig.rightArmPivot.rotation.z = -0.08;

    // Cute bouncy stride & hair sway
    rig.bodyGroup.position.y = Math.abs(Math.sin(elapsed * strideFreq)) * 0.055 * speedNorm;
    rig.hairFlowGroup.rotation.x = 0.08 * speedNorm + Math.sin(elapsed * strideFreq * 2) * 0.04;
    rig.hairFlowGroup.rotation.z = Math.cos(elapsed * strideFreq) * 0.05 * speedNorm;
  } else if (pose === 'pilates') {
    rig.leftLegPivot.rotation.x = 0;
    rig.rightLegPivot.rotation.x = 0;
    rig.leftArmPivot.rotation.x = 0;
    rig.rightArmPivot.rotation.x = 0;
    rig.leftArmPivot.rotation.z = -0.85 - Math.sin(elapsed * 2) * 0.25;
    rig.rightArmPivot.rotation.z = 0.85 + Math.sin(elapsed * 2) * 0.25;
    rig.bodyGroup.position.y = Math.sin(elapsed * 2) * 0.03;
  } else {
    rig.leftLegPivot.rotation.x = THREE.MathUtils.lerp(rig.leftLegPivot.rotation.x, 0, 0.2);
    rig.rightLegPivot.rotation.x = THREE.MathUtils.lerp(rig.rightLegPivot.rotation.x, 0, 0.2);
    rig.leftArmPivot.rotation.x = THREE.MathUtils.lerp(rig.leftArmPivot.rotation.x, 0, 0.2);
    rig.rightArmPivot.rotation.x = THREE.MathUtils.lerp(rig.rightArmPivot.rotation.x, 0, 0.2);
    rig.leftArmPivot.rotation.z = 0.06;
    rig.rightArmPivot.rotation.z = -0.06;
    rig.bodyGroup.position.y = Math.sin(elapsed * 2.4) * 0.022;
    rig.hairFlowGroup.rotation.x = Math.sin(elapsed * 2.0) * 0.02;
    rig.hairFlowGroup.rotation.z = 0;
  }
}
