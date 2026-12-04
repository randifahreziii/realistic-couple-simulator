import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  CharacterPose,
  DrivingSession,
  GraphicsQuality,
  HousingTier,
  MemberState,
  NearbyInteractable,
  RoleType,
  SceneLocationId,
  VehicleTier,
} from '../types/game';
import {
  HumanRig,
  animateHumanCharacter,
  createHumanCharacter,
  updateHumanStyle,
} from './humanCharacter';

const GRAPHICS_STORAGE_KEY = 'rcs_graphics_quality_v1';

export function loadSavedGraphicsQuality(): GraphicsQuality {
  try {
    const raw = localStorage.getItem(GRAPHICS_STORAGE_KEY);
    if (raw === 'rendah' || raw === 'sedang' || raw === 'tinggi' || raw === 'tertinggi') {
      return raw;
    }
  } catch {
    // ignore
  }
  return 'sedang';
}

export function saveGraphicsQuality(q: GraphicsQuality) {
  try {
    localStorage.setItem(GRAPHICS_STORAGE_KEY, q);
  } catch {
    // ignore
  }
}

export interface ClaySceneRenderState {
  location: SceneLocationId;
  housingTier: HousingTier;
  gameHour: number;
  player: MemberState;
  partner: MemberState | null;
  partnerTogetherHere: boolean;
  pose: CharacterPose;
  driving: DrivingSession;
  quality: GraphicsQuality;
}

interface HotspotPoint {
  id: NearbyInteractable['id'];
  label: string;
  actionText: string;
  x: number;
  z: number;
  radius: number;
  ring?: THREE.Mesh;
}

interface FurnitureCollider {
  id: string;
  label: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface SceneCallbacks {
  onProximityChange?: (nearby: NearbyInteractable | null) => void;
  onFurnitureBump?: (hit: { id: string; label: string }) => void;
  onCancelPose?: () => void;
}

const _camPos = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const _skyColor = new THREE.Color();
const _fogColor = new THREE.Color();
const _sunColor = new THREE.Color();
const _hemiSky = new THREE.Color();
const _hemiGround = new THREE.Color();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

const _textureCache = new Map<string, THREE.CanvasTexture>();

function getWoodPlankTexture(baseHex: string, repeatX = 2, repeatY = 2): THREE.CanvasTexture {
  const key = `wood_${baseHex}_${repeatX}_${repeatY}`;
  const cached = _textureCache.get(key);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);
    const plankH = 32;
    for (let y = 0; y < 256; y += plankH) {
      const shade = ((y / plankH) % 2 === 0 ? 1 : -1) * 0.04;
      ctx.fillStyle = shade > 0 ? 'rgba(255,255,255,0.06)' : 'rgba(40,20,10,0.06)';
      ctx.fillRect(0, y, 256, plankH);

      // Subtle wood grain lines
      ctx.strokeStyle = 'rgba(55,32,16,0.12)';
      ctx.lineWidth = 1;
      for (let g = 0; g < 5; g++) {
        const gy = y + 5 + g * 5.5;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(85, gy + (g % 2 === 0 ? 2 : -2), 170, gy + (g % 2 === 0 ? -2 : 2), 256, gy);
        ctx.stroke();
      }

      // Plank border & stagger seam
      ctx.fillStyle = 'rgba(45,28,16,0.22)';
      ctx.fillRect(0, y + plankH - 1.5, 256, 1.5);
      const seamX = (((y / plankH) * 97 + 44) % 220) + 18;
      ctx.fillRect(seamX, y, 1.5, plankH);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  _textureCache.set(key, tex);
  return tex;
}

function getFabricWeaveTexture(baseHex: string, repeatX = 3, repeatY = 3): THREE.CanvasTexture {
  const key = `fabric_${baseHex}_${repeatX}_${repeatY}`;
  const cached = _textureCache.get(key);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    for (let i = 0; i < 128; i += 4) {
      ctx.fillRect(i, 0, 1, 128);
    }
    ctx.fillStyle = 'rgba(30,20,15,0.07)';
    for (let j = 0; j < 128; j += 4) {
      ctx.fillRect(0, j, 128, 1);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  _textureCache.set(key, tex);
  return tex;
}

function getSidewalkPavingTexture(): THREE.CanvasTexture {
  const key = 'sidewalk_paving';
  const cached = _textureCache.get(key);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#ddd3c5';
    ctx.fillRect(0, 0, 128, 256);
    const tileW = 32;
    const tileH = 32;
    for (let row = 0; row < 8; row++) {
      const offset = row % 2 === 0 ? 0 : tileW / 2;
      for (let col = -1; col < 5; col++) {
        const shade = ((row + col) % 3 === 0) ? '#d3c7b6' : ((row + col) % 2 === 0 ? '#e3dad0' : '#d9cfc2');
        ctx.fillStyle = shade;
        ctx.fillRect(col * tileW + offset + 1.5, row * tileH + 1.5, tileW - 3, tileH - 3);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 90);
  _textureCache.set(key, tex);
  return tex;
}

function getAsphaltRoadTexture(): THREE.CanvasTexture {
  const key = 'asphalt_road';
  const cached = _textureCache.get(key);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#3f444d';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      const x = (i * 73) % 256;
      const y = (i * 137) % 256;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(10, 0, 4, 256);
    ctx.fillRect(242, 0, 4, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 36);
  _textureCache.set(key, tex);
  return tex;
}

function getBuildingWallTexture(baseHex: string, trimHex: string): THREE.CanvasTexture {
  const key = `bldg_${baseHex}_${trimHex}`;
  const cached = _textureCache.get(key);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);
    // Subtle architectural horizontal masonry bands
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    for (let y = 0; y < 256; y += 32) {
      ctx.fillRect(0, y, 256, 2);
    }
    // Ground floor stone plinth
    ctx.fillStyle = trimHex;
    ctx.fillRect(0, 206, 256, 50);
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, 204, 256, 4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _textureCache.set(key, tex);
  return tex;
}

function getSignboardTexture(label: string, bgHex: string, textHex: string): THREE.CanvasTexture {
  const key = `sign_${label}_${bgHex}`;
  const cached = _textureCache.get(key);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 256, 64);
    ctx.strokeStyle = '#2D231E';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 250, 58);
    ctx.fillStyle = textHex;
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 128, 33);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _textureCache.set(key, tex);
  return tex;
}

function getContactShadowTexture(): THREE.CanvasTexture {
  const key = 'contact_shadow';
  const cached = _textureCache.get(key);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 12, 64, 64, 62);
    grad.addColorStop(0, 'rgba(38, 25, 18, 0.34)');
    grad.addColorStop(0.65, 'rgba(38, 25, 18, 0.14)');
    grad.addColorStop(1, 'rgba(38, 25, 18, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _textureCache.set(key, tex);
  return tex;
}

function createContactShadow(width: number, depth: number): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      depthWrite: false,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.008;
  return mesh;
}

function createClayTree(scale = 1): THREE.Group {
  const tree = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({
    map: getWoodPlankTexture('#85583c', 1, 2),
    roughness: 0.85,
  });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.3, 1.45, 12), trunkMat);
  trunk.position.y = 0.72;
  trunk.castShadow = true;
  tree.add(trunk);

  const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 0.65, 8), trunkMat);
  branch.position.set(0.22, 1.28, 0.06);
  branch.rotation.z = -0.55;
  branch.castShadow = true;
  tree.add(branch);

  const leafMatA = new THREE.MeshStandardMaterial({ color: 0x5ca672, roughness: 0.7 });
  const leafMatB = new THREE.MeshStandardMaterial({ color: 0x73be85, roughness: 0.66 });
  const leafMatC = new THREE.MeshStandardMaterial({ color: 0x4b8f62, roughness: 0.74 });

  const puffs: [number, number, number, number, THREE.MeshStandardMaterial][] = [
    [0, 1.82, 0, 0.88, leafMatA],
    [-0.52, 1.62, 0.2, 0.62, leafMatC],
    [0.52, 1.72, -0.15, 0.66, leafMatB],
    [0.14, 2.38, 0.1, 0.64, leafMatB],
    [-0.22, 2.18, -0.25, 0.56, leafMatA],
  ];
  puffs.forEach(([x, y, z, r, mat]) => {
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 14), mat);
    sphere.position.set(x, y, z);
    sphere.castShadow = true;
    sphere.receiveShadow = true;
    tree.add(sphere);
  });

  // Base bush tufts & tiny blossoms
  const bush1 = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), leafMatC);
  bush1.position.set(0.35, 0.22, 0.25);
  bush1.scale.set(1.2, 0.75, 1);
  tree.add(bush1);

  const bush2 = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), leafMatB);
  bush2.position.set(-0.34, 0.18, -0.2);
  bush2.scale.set(1.15, 0.72, 1);
  tree.add(bush2);

  const shadow = createContactShadow(2.2, 2.2);
  tree.add(shadow);

  tree.scale.setScalar(scale);
  return tree;
}

function createPottedPlant(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.19, 0.42, 16),
    new THREE.MeshStandardMaterial({ color: 0xe38f6e, roughness: 0.65 }),
  );
  pot.position.y = 0.21;
  pot.castShadow = true;
  g.add(pot);

  const soil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.24, 0.05, 14),
    new THREE.MeshStandardMaterial({ color: 0x4b382d, roughness: 0.9 }),
  );
  soil.position.y = 0.4;
  g.add(soil);

  const leafMat = new THREE.MeshStandardMaterial({ color: 0x4e9968, roughness: 0.6 });
  [
    [0, 0.75, 0, 0.1],
    [-0.18, 0.68, 0.1, 0.45],
    [0.19, 0.7, -0.08, -0.4],
    [0.05, 0.84, -0.15, -0.25],
  ].forEach(([lx, ly, lz, rz]) => {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), leafMat);
    leaf.scale.set(0.8, 1.35, 0.35);
    leaf.position.set(lx, ly, lz);
    leaf.rotation.z = rz;
    leaf.castShadow = true;
    g.add(leaf);
  });

  g.scale.setScalar(scale);
  return g;
}

function createZzzSprite(text: string): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 64, 64);
    ctx.font = 'bold 42px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#6E5D53';
    ctx.lineWidth = 6;
    ctx.strokeText(text, 32, 34);
    ctx.fillText(text, 32, 34);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(0.38, 0.38, 0.38);
  return sprite;
}

function createVehicleModel(tier: VehicleTier): {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  headlights: THREE.PointLight[];
} {
  const group = new THREE.Group();
  const wheels: THREE.Mesh[] = [];
  const headlights: THREE.PointLight[] = [];

  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x262626, roughness: 0.85 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd9d4cc, roughness: 0.3, metalness: 0.7 });

  if (tier === 'mobil') {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0xf4a261,
      roughness: 0.3,
      metalness: 0.12,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x98d2eb,
      roughness: 0.12,
      metalness: 0.2,
      transparent: true,
      opacity: 0.72,
    });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.75, 4.1), bodyMat);
    chassis.position.y = 0.72;
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    group.add(chassis);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.72, 2.35), bodyMat);
    cabin.position.set(0, 1.38, -0.15);
    cabin.castShadow = true;
    group.add(cabin);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.52, 2.42), glassMat);
    windshield.position.set(0, 1.36, -0.15);
    group.add(windshield);

    const bumperF = new THREE.Mesh(
      new THREE.BoxGeometry(2.08, 0.24, 0.22),
      new THREE.MeshStandardMaterial({ color: 0x363636, roughness: 0.7 }),
    );
    bumperF.position.set(0, 0.42, 2.02);
    group.add(bumperF);

    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xfff6cc,
      emissive: 0xffe484,
      emissiveIntensity: 0.9,
    });
    [-0.68, 0.68].forEach((x) => {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), lampMat);
      lamp.position.set(x, 0.74, 2.04);
      group.add(lamp);
    });

    const spot = new THREE.PointLight(0xffe7a3, 0, 14, 1.8);
    spot.position.set(0, 0.8, 2.4);
    group.add(spot);
    headlights.push(spot);

    const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 16);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelOffsets: [number, number, number][] = [
      [-0.98, 0.36, 1.25],
      [0.98, 0.36, 1.25],
      [-0.98, 0.36, -1.25],
      [0.98, 0.36, -1.25],
    ];
    wheelOffsets.forEach(([wx, wy, wz]) => {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(wx, wy, wz);
      w.castShadow = true;
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.28, 12), rimMat);
      hub.rotation.z = Math.PI / 2;
      w.add(hub);
      group.add(w);
      wheels.push(w);
    });
  } else {
    const bodyColor = tier === 'ojek' ? 0x2f9e5b : 0xe76f51;
    const scooterMat = new THREE.MeshStandardMaterial({
      color: bodyColor,
      roughness: 0.32,
      metalness: 0.1,
    });
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x3b2f2f, roughness: 0.8 });

    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 1.55), scooterMat);
    deck.position.set(0, 0.38, 0);
    deck.castShadow = true;
    group.add(deck);

    const frontShield = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.78, 0.32), scooterMat);
    frontShield.position.set(0, 0.72, 0.65);
    frontShield.rotation.x = -0.22;
    frontShield.castShadow = true;
    group.add(frontShield);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.2, 0.95), seatMat);
    seat.position.set(0, 0.68, -0.22);
    seat.castShadow = true;
    group.add(seat);

    const handleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.78, 10), rimMat);
    handleBar.rotation.z = Math.PI / 2;
    handleBar.position.set(0, 1.15, 0.56);
    group.add(handleBar);

    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 10, 10),
      new THREE.MeshStandardMaterial({
        color: 0xfff7d1,
        emissive: 0xffe484,
        emissiveIntensity: 0.9,
      }),
    );
    lamp.position.set(0, 0.95, 0.82);
    group.add(lamp);

    const headLight = new THREE.PointLight(0xffe7a3, 0, 12, 1.8);
    headLight.position.set(0, 0.95, 1.1);
    group.add(headLight);
    headlights.push(headLight);

    const wheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.18, 16);
    wheelGeo.rotateZ(Math.PI / 2);
    [0.72, -0.72].forEach((wz) => {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(0, 0.28, wz);
      w.castShadow = true;
      group.add(w);
      wheels.push(w);
    });
  }

  return { group, wheels, headlights };
}

export class ClayWorldScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private quality: GraphicsQuality;

  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private indoorPointLight: THREE.PointLight;

  private roomGroup = new THREE.Group();
  private drivingGroup = new THREE.Group();
  private actorsGroup = new THREE.Group();
  private sleepZzzGroup = new THREE.Group();
  private zzzSprites: THREE.Sprite[] = [];

  private playerRig: HumanRig;
  private playerRigKey = '';
  private partnerRig: HumanRig;
  private partnerRigKey = '';
  private companionRig: HumanRig;
  private companionRigKey = '';

  private activeVehicle: {
    tier: VehicleTier;
    group: THREE.Group;
    wheels: THREE.Mesh[];
    headlights: THREE.PointLight[];
  } | null = null;

  private roadLines: THREE.Mesh[] = [];
  private zebraLines: THREE.Group[] = [];
  private roadsideProps: THREE.Group[] = [];
  private buildingWindowMats: THREE.MeshStandardMaterial[] = [];
  private skyDome!: THREE.Mesh;
  private skyUniforms = {
    topColor: { value: new THREE.Color(0x76b8eb) },
    horizonColor: { value: new THREE.Color(0xdff1fc) },
  };
  private npcVehicles: {
    group: THREE.Group;
    laneX: number;
    speed: number;
    z: number;
    kind: 'car' | 'moto' | 'ped';
  }[] = [];
  private streetLamps: THREE.PointLight[] = [];

  private currentLocationKey = '';
  private currentHousingKey = '';
  private latestState: ClaySceneRenderState | null = null;
  private lastPose: CharacterPose = 'idle';

  // Free-Roam player transform, colliders & hotspots
  private moveInput = { x: 0, y: 0 };
  private playerPos = new THREE.Vector2(0.1, 1.85);
  private playerYaw = Math.PI;
  private hotspots: HotspotPoint[] = [];
  private colliders: FurnitureCollider[] = [];
  private lastNearbyId: string | null = null;
  private lastBumpAt = 0;
  private lastBumpedId = '';
  private callbacks: SceneCallbacks;

  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private camAngleOffset = 0.28;
  private pointerDown = false;
  private lastPointerX = 0;

  constructor(
    container: HTMLElement,
    initialQuality: GraphicsQuality,
    callbacks: SceneCallbacks = {},
  ) {
    this.container = container;
    this.quality = initialQuality;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && initialQuality === 'tertinggi',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.setSize(width, height);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xdff1fc);
    this.scene.fog = new THREE.FogExp2(0xdff1fc, 0.011);

    const skyGeo = new THREE.SphereGeometry(148, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldPos = worldPos.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 horizonColor;
        varying vec3 vWorldPos;
        void main() {
          float h = normalize(vWorldPos).y;
          float t = clamp(h * 1.45 + 0.08, 0.0, 1.0);
          gl_FragColor = vec4(mix(horizonColor, topColor, pow(t, 0.72)), 1.0);
        }
      `,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyDome);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 180);
    this.camera.position.set(1.5, 5.2, 8.8);

    this.hemiLight = new THREE.HemisphereLight(0xfff4e8, 0xa88f7a, 0.92);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff2da, 1.25);
    this.sunLight.position.set(7, 12, 8);
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 45;
    const d = 14;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0xcce4ff, 0.36);
    this.rimLight.position.set(-8, 6, -8);
    this.scene.add(this.rimLight);

    this.indoorPointLight = new THREE.PointLight(0xffdca8, 0.78, 18, 1.4);
    this.indoorPointLight.position.set(0, 3.8, 0);
    this.scene.add(this.indoorPointLight);

    this.scene.add(this.roomGroup);
    this.scene.add(this.drivingGroup);
    this.scene.add(this.actorsGroup);

    // Floating Zzz group for sleeping on bed
    ['Z', 'z', 'z'].forEach((ch, idx) => {
      const sp = createZzzSprite(ch);
      sp.position.set(-3.1 + idx * 0.22, 1.25 + idx * 0.25, -2.85);
      this.sleepZzzGroup.add(sp);
      this.zzzSprites.push(sp);
    });
    this.sleepZzzGroup.visible = false;
    this.scene.add(this.sleepZzzGroup);

    this.playerRig = createHumanCharacter('cowok', 'bucin');
    this.playerRigKey = 'cowok_bucin';
    this.partnerRig = createHumanCharacter('cewek', 'ceria');
    this.partnerRigKey = 'cewek_ceria';
    this.companionRig = createHumanCharacter('cewek', 'kalem');
    this.companionRigKey = 'cewek_kalem';
    this.actorsGroup.add(this.playerRig.root);
    this.actorsGroup.add(this.partnerRig.root);
    this.actorsGroup.add(this.companionRig.root);

    this.buildDrivingEnvironment();
    this.applyQuality(initialQuality);

    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.tick();
  }

  public setMoveInput(x: number, y: number) {
    this.moveInput.x = THREE.MathUtils.clamp(x, -1, 1);
    this.moveInput.y = THREE.MathUtils.clamp(y, -1, 1);
  }

  private onContextLost = (e: Event) => {
    e.preventDefault();
  };

  private onPointerDown = (e: PointerEvent) => {
    this.pointerDown = true;
    this.lastPointerX = e.clientX;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.pointerDown) return;
    const dx = e.clientX - this.lastPointerX;
    this.lastPointerX = e.clientX;
    this.camAngleOffset = THREE.MathUtils.clamp(this.camAngleOffset - dx * 0.0055, -1.4, 1.4);
  };

  private onPointerUp = () => {
    this.pointerDown = false;
  };

  private handleResize = () => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  public applyQuality(q: GraphicsQuality) {
    this.quality = q;
    const maxDpr = window.devicePixelRatio || 1;
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.sunLight.castShadow = false;
      this.scene.fog = q === 'rendah' ? null : new THREE.FogExp2(0xdff1fc, 0.011);
    } else if (q === 'rendah') {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.sunLight.castShadow = false;
      this.scene.fog = null;
    } else if (q === 'sedang') {
      this.renderer.setPixelRatio(Math.min(maxDpr, 1.35));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(1024, 1024);
      this.scene.fog = new THREE.FogExp2(0xdff1fc, 0.011);
    } else if (q === 'tinggi') {
      this.renderer.setPixelRatio(Math.min(maxDpr, 1.75));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(1024, 1024);
      this.scene.fog = new THREE.FogExp2(0xdff1fc, 0.011);
    } else {
      this.renderer.setPixelRatio(Math.min(maxDpr, 2.2));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(2048, 2048);
      this.scene.fog = new THREE.FogExp2(0xdff1fc, 0.01);
    }

    const visibleTraffic = q === 'rendah' ? 4 : q === 'sedang' ? 8 : 12;
    this.npcVehicles.forEach((v, idx) => {
      v.group.visible = idx < visibleTraffic;
    });
  }

  private ensureRigs(state: ClaySceneRenderState) {
    const pKey = `${state.player.role}_${state.player.personality}`;
    if (pKey !== this.playerRigKey) {
      this.actorsGroup.remove(this.playerRig.root);
      this.playerRig = createHumanCharacter(
        state.player.role,
        state.player.personality,
        state.player.hairColor || '#2D201B',
        state.player.accessory || 'none',
      );
      this.playerRigKey = pKey;
      this.actorsGroup.add(this.playerRig.root);
    }

    if (state.partner) {
      const ptKey = `${state.partner.role}_${state.partner.personality}`;
      if (ptKey !== this.partnerRigKey) {
        this.actorsGroup.remove(this.partnerRig.root);
        this.partnerRig = createHumanCharacter(
          state.partner.role,
          state.partner.personality,
          state.partner.hairColor || '#5C3A2B',
          state.partner.accessory || 'none',
        );
        this.partnerRigKey = ptKey;
        this.actorsGroup.add(this.partnerRig.root);
      }
    }

    const desiredCompRole: RoleType =
      state.player.companionType === 'driver'
        ? 'cowok'
        : state.player.companionType === 'sesama'
          ? state.player.role
          : state.player.role === 'cowok'
            ? 'cewek'
            : 'cowok';
    const compKey = `${desiredCompRole}_ceria`;
    if (compKey !== this.companionRigKey) {
      this.actorsGroup.remove(this.companionRig.root);
      this.companionRig = createHumanCharacter(desiredCompRole, 'ceria', '#2D201B', 'none');
      this.companionRigKey = compKey;
      this.actorsGroup.add(this.companionRig.root);
    }
  }

  public syncState(state: ClaySceneRenderState) {
    this.latestState = state;
    if (state.quality !== this.quality) {
      this.applyQuality(state.quality);
    }
    this.ensureRigs(state);

    // If standing up from sit/sleep, gently offset beside furniture so character doesn't get stuck inside collider
    if (this.lastPose === 'sit' && state.pose !== 'sit') {
      this.playerPos.set(0.2, 1.02);
      this.playerYaw = 0;
    } else if (this.lastPose === 'sleep' && state.pose !== 'sleep') {
      this.playerPos.set(-1.5, -1.6);
      this.playerYaw = Math.PI / 2;
    }
    this.lastPose = state.pose;

    const effectiveLoc = state.driving.active ? 'jalan' : state.location;
    if (
      effectiveLoc !== this.currentLocationKey ||
      state.housingTier !== this.currentHousingKey
    ) {
      this.currentLocationKey = effectiveLoc;
      this.currentHousingKey = state.housingTier;
      this.playerPos.set(0.1, 2.05);
      this.lastNearbyId = null;
      this.callbacks.onProximityChange?.(null);
      this.rebuildLocationProps(effectiveLoc, state.housingTier);
    }

    this.syncVehicleForDriving(state);
  }

  private clearGroup(group: THREE.Group) {
    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }
  }

  private addHotspot(
    id: NearbyInteractable['id'],
    label: string,
    actionText: string,
    x: number,
    z: number,
    radius = 1.55,
  ) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.38, 0.5, 24),
      new THREE.MeshBasicMaterial({
        color: 0xe85d4a,
        transparent: true,
        opacity: 0.5,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.03, z);
    this.roomGroup.add(ring);

    this.hotspots.push({ id, label, actionText, x, z, radius, ring });
  }

  private addCollider(
    id: string,
    label: string,
    centerX: number,
    centerZ: number,
    width: number,
    depth: number,
  ) {
    this.colliders.push({
      id,
      label,
      minX: centerX - width / 2,
      maxX: centerX + width / 2,
      minZ: centerZ - depth / 2,
      maxZ: centerZ + depth / 2,
    });
  }

  private rebuildLocationProps(loc: SceneLocationId, housing: HousingTier) {
    this.clearGroup(this.roomGroup);
    this.hotspots = [];
    this.colliders = [];
    this.drivingGroup.visible = loc === 'jalan';
    this.roomGroup.visible = loc !== 'jalan';

    if (loc === 'jalan') {
      return;
    }

    const isOutdoor = loc === 'taman' || loc === 'warung' || loc === 'spbu';
    const isHome = loc === 'rumah' || loc === 'rumah_pasangan';

    if (isOutdoor) {
      const floorColor = loc === 'taman' ? 0x8ccf8e : 0x7a7f85;
      const floor = new THREE.Mesh(
        new THREE.CylinderGeometry(28, 28, 0.3, 44),
        new THREE.MeshStandardMaterial({ color: floorColor, roughness: 0.88 }),
      );
      floor.position.y = -0.15;
      floor.receiveShadow = true;
      this.roomGroup.add(floor);
    } else {
      const floorHex =
        loc === 'pilates'
          ? '#f0e0d1'
          : loc === 'kafe'
            ? '#c9a176'
            : loc === 'kantor'
              ? '#cfd7df'
              : loc === 'rumah_pasangan'
                ? '#e3c1a2'
                : housing === 'apartemen'
                  ? '#e6d6c3'
                  : housing === 'kontrakan'
                    ? '#dec4a6'
                    : '#d7b793';

      const floor = new THREE.Mesh(
        new THREE.BoxGeometry(11.4, 0.25, 9.6),
        new THREE.MeshStandardMaterial({
          map: getWoodPlankTexture(floorHex, 4, 4),
          roughness: 0.72,
        }),
      );
      floor.position.set(0, -0.125, 0.2);
      floor.receiveShadow = true;
      this.roomGroup.add(floor);

      const wallColor =
        loc === 'pilates'
          ? 0xfdf4ed
          : loc === 'kafe'
            ? 0xf7e8d4
            : loc === 'kantor'
              ? 0xeef3f7
              : loc === 'rumah_pasangan'
                ? 0xfff0ea
                : housing === 'apartemen'
                  ? 0xfaf7f2
                  : 0xf9efe2;
      const wallMat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.85 });

      const backWall = new THREE.Mesh(new THREE.BoxGeometry(11.4, 4.6, 0.3), wallMat);
      backWall.position.set(0, 2.3, -4.45);
      backWall.receiveShadow = true;
      this.roomGroup.add(backWall);

      const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.6, 9.6), wallMat);
      leftWall.position.set(-5.6, 2.3, 0.2);
      leftWall.receiveShadow = true;
      this.roomGroup.add(leftWall);

      const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.6, 9.6), wallMat);
      rightWall.position.set(5.6, 2.3, 0.2);
      rightWall.receiveShadow = true;
      this.roomGroup.add(rightWall);

      const trimMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 });
      const backTrim = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.16, 0.08), trimMat);
      backTrim.position.set(0, 0.08, -4.28);
      this.roomGroup.add(backTrim);
    }

    if (isHome) {
      const woodMat = new THREE.MeshStandardMaterial({
        map: getWoodPlankTexture('#b6865c', 2, 2),
        roughness: 0.68,
      });
      const darkWoodMat = new THREE.MeshStandardMaterial({
        map: getWoodPlankTexture('#6b4b35', 1, 2),
        roughness: 0.74,
      });
      const brassMat = new THREE.MeshStandardMaterial({
        color: 0xe6b95c,
        roughness: 0.3,
        metalness: 0.7,
      });

      // 1. Sunlit Window with Curtains
      const winFrame = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 1.9, 0.12),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 }),
      );
      winFrame.position.set(-0.2, 2.45, -4.29);
      this.roomGroup.add(winFrame);

      const winGlass = new THREE.Mesh(
        new THREE.BoxGeometry(2.3, 1.6, 0.14),
        new THREE.MeshStandardMaterial({
          color: 0xc5ebff,
          emissive: 0xffe9bd,
          emissiveIntensity: 0.44,
          roughness: 0.12,
        }),
      );
      winGlass.position.set(-0.2, 2.45, -4.27);
      this.roomGroup.add(winGlass);

      const curtainMat = new THREE.MeshStandardMaterial({
        map: getFabricWeaveTexture(loc === 'rumah_pasangan' ? '#f5b5b0' : '#99c2b2', 2, 4),
        roughness: 0.85,
      });
      [-1.55, 1.15].forEach((cx) => {
        const curtain = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 2.2, 12), curtainMat);
        curtain.position.set(cx, 2.38, -4.17);
        this.roomGroup.add(curtain);
      });

      const sunPatch = new THREE.Mesh(
        new THREE.PlaneGeometry(2.8, 2.6),
        new THREE.MeshBasicMaterial({
          color: 0xfff1c9,
          transparent: true,
          opacity: 0.24,
          depthWrite: false,
        }),
      );
      sunPatch.rotation.x = -Math.PI / 2;
      sunPatch.position.set(-0.2, 0.014, -2.4);
      this.roomGroup.add(sunPatch);

      // 2. Wall Art Frames
      [-2.9, -5.42].forEach((pos, idx) => {
        const artFrame = new THREE.Mesh(
          new THREE.BoxGeometry(idx === 0 ? 1.1 : 0.08, 0.85, idx === 0 ? 0.08 : 1.1),
          darkWoodMat,
        );
        artFrame.position.set(idx === 0 ? pos : -5.42, 2.5, idx === 0 ? -4.29 : -0.6);
        this.roomGroup.add(artFrame);

        const canvas = new THREE.Mesh(
          new THREE.BoxGeometry(idx === 0 ? 0.92 : 0.1, 0.68, idx === 0 ? 0.1 : 0.92),
          new THREE.MeshStandardMaterial({
            color: idx === 0 ? 0xf6c28b : 0xa3d2ca,
            roughness: 0.7,
          }),
        );
        canvas.position.copy(artFrame.position);
        this.roomGroup.add(canvas);
      });

      // 3. Cozy Bed (Left-Back) + Contact Shadow + Collider + Sleep Hotspot
      const bedShadow = createContactShadow(2.55, 2.95);
      bedShadow.position.set(-3.4, 0.008, -2.55);
      this.roomGroup.add(bedShadow);

      const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.42, 2.6), woodMat);
      bedFrame.position.set(-3.4, 0.21, -2.55);
      bedFrame.castShadow = true;
      bedFrame.receiveShadow = true;
      this.roomGroup.add(bedFrame);

      const headboard = new THREE.Mesh(new THREE.BoxGeometry(2.25, 1.15, 0.2), woodMat);
      headboard.position.set(-3.4, 0.74, -3.76);
      headboard.castShadow = true;
      this.roomGroup.add(headboard);

      const mattress = new THREE.Mesh(
        new THREE.BoxGeometry(2.04, 0.26, 2.4),
        new THREE.MeshStandardMaterial({
          map: getFabricWeaveTexture('#fffaf3', 3, 3),
          roughness: 0.85,
        }),
      );
      mattress.position.set(-3.4, 0.54, -2.55);
      this.roomGroup.add(mattress);

      const duvet = new THREE.Mesh(
        new THREE.BoxGeometry(2.1, 0.28, 1.55),
        new THREE.MeshStandardMaterial({
          map: getFabricWeaveTexture(loc === 'rumah_pasangan' ? '#f28482' : '#6c96bd', 3, 3),
          roughness: 0.88,
        }),
      );
      duvet.position.set(-3.4, 0.58, -2.08);
      duvet.castShadow = true;
      this.roomGroup.add(duvet);

      [-3.85, -2.95].forEach((px) => {
        const pillow = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.17, 0.34, 6, 12),
          new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }),
        );
        pillow.rotation.z = Math.PI / 2;
        pillow.scale.set(0.75, 1, 1);
        pillow.position.set(px, 0.73, -3.35);
        this.roomGroup.add(pillow);
      });
      this.addCollider('kasur', 'Kasur', -3.4, -2.55, 2.25, 2.65);
      this.addHotspot('kasur', 'Kasur Empuk', 'Tidur di Kasur', -2.0, -2.2, 1.5);

      // 4. Wardrobe (Lemari) + Contact Shadow + Collider
      const wardrobeShadow = createContactShadow(1.3, 2.15);
      wardrobeShadow.position.set(-4.95, 0.008, 1.45);
      this.roomGroup.add(wardrobeShadow);

      const wardrobe = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 2.5, 1.85),
        new THREE.MeshStandardMaterial({ color: 0xf4ece1, roughness: 0.65 }),
      );
      wardrobe.position.set(-4.95, 1.25, 1.45);
      wardrobe.castShadow = true;
      wardrobe.receiveShadow = true;
      this.roomGroup.add(wardrobe);
      [-0.1, 0.1].forEach((kz) => {
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), brassMat);
        knob.position.set(-4.44, 1.25, 1.45 + kz);
        this.roomGroup.add(knob);
      });
      this.addCollider('lemari', 'Lemari', -4.95, 1.45, 1.0, 1.9);

      // 5. Desk + Laptop + Chair + Contact Shadow + Collider + Hotspot
      const deskShadow = createContactShadow(2.2, 1.25);
      deskShadow.position.set(1.85, 0.008, -3.6);
      this.roomGroup.add(deskShadow);

      const deskTop = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.1, 0.92), woodMat);
      deskTop.position.set(1.85, 0.8, -3.65);
      deskTop.castShadow = true;
      this.roomGroup.add(deskTop);
      [-0.78, 0.78].forEach((dx) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.78, 0.82), darkWoodMat);
        leg.position.set(1.85 + dx, 0.39, -3.65);
        this.roomGroup.add(leg);
      });

      const laptopBase = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.03, 0.38),
        new THREE.MeshStandardMaterial({ color: 0xd0d5dd, roughness: 0.3, metalness: 0.6 }),
      );
      laptopBase.position.set(1.8, 0.87, -3.6);
      this.roomGroup.add(laptopBase);

      const laptopScreen = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.36, 0.03),
        new THREE.MeshStandardMaterial({
          color: 0x263238,
          emissive: 0x80ced7,
          emissiveIntensity: 0.45,
        }),
      );
      laptopScreen.position.set(1.8, 1.05, -3.78);
      laptopScreen.rotation.x = -0.18;
      this.roomGroup.add(laptopScreen);

      const chairSeat = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.28, 0.1, 16),
        new THREE.MeshStandardMaterial({ color: 0xe59f24, roughness: 0.7 }),
      );
      chairSeat.position.set(1.8, 0.48, -2.95);
      this.roomGroup.add(chairSeat);
      const chairStem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.18, 0.45, 10), darkWoodMat);
      chairStem.position.set(1.8, 0.24, -2.95);
      this.roomGroup.add(chairStem);

      this.addCollider('meja_kerja', 'Meja Kerja', 1.85, -3.55, 1.9, 1.15);
      this.addCollider('kursi_kerja', 'Kursi Kerja', 1.8, -2.95, 0.62, 0.62);
      this.addHotspot('meja', 'Meja & Laptop', 'Pakai Laptop (Kerja / Santai)', 1.85, -2.25, 1.45);

      // 6. Textured Rug + Plush Sofa + Coffee Table + Contact Shadows + Colliders + Sit Hotspot
      const rugHex =
        housing === 'apartemen' ? '#d98a76' : housing === 'kontrakan' ? '#8db596' : '#f2c57c';
      const rug = new THREE.Mesh(
        new THREE.CylinderGeometry(2.0, 2.0, 0.035, 32),
        new THREE.MeshStandardMaterial({
          map: getFabricWeaveTexture(rugHex, 5, 5),
          roughness: 0.92,
        }),
      );
      rug.position.set(-0.6, 0.02, 0.85);
      rug.receiveShadow = true;
      this.roomGroup.add(rug);

      const sofaShadow = createContactShadow(2.45, 1.2);
      sofaShadow.position.set(-0.6, 0.042, 0.12);
      this.roomGroup.add(sofaShadow);

      const sofaMat = new THREE.MeshStandardMaterial({
        map: getFabricWeaveTexture(housing === 'apartemen' ? '#628b99' : '#8bb5a4', 3, 2),
        roughness: 0.85,
      });
      const sofaSeat = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.42, 0.9), sofaMat);
      sofaSeat.position.set(-0.6, 0.21, 0.12);
      sofaSeat.castShadow = true;
      sofaSeat.receiveShadow = true;
      this.roomGroup.add(sofaSeat);

      const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.68, 0.26), sofaMat);
      sofaBack.position.set(-0.6, 0.64, -0.22);
      sofaBack.castShadow = true;
      this.roomGroup.add(sofaBack);

      [-1.58, 0.38].forEach((ax) => {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.52, 0.9), sofaMat);
        arm.position.set(ax, 0.4, 0.12);
        arm.castShadow = true;
        this.roomGroup.add(arm);
      });

      const tableShadow = createContactShadow(1.3, 1.3);
      tableShadow.position.set(-0.6, 0.042, 1.38);
      this.roomGroup.add(tableShadow);

      const coffeeTable = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.07, 22), woodMat);
      coffeeTable.position.set(-0.6, 0.42, 1.38);
      coffeeTable.castShadow = true;
      this.roomGroup.add(coffeeTable);
      const tableLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.22, 0.4, 12), darkWoodMat);
      tableLeg.position.set(-0.6, 0.2, 1.38);
      this.roomGroup.add(tableLeg);

      this.addCollider('sofa', 'Sofa', -0.6, 0.1, 2.2, 0.95);
      this.addCollider('meja_tamu', 'Meja Tamu', -0.6, 1.38, 1.12, 1.12);
      this.addHotspot('sofa', 'Sofa Empuk', 'Duduk di Sofa', -0.6, 0.82, 1.35);

      // 7. Dining Table & Chairs (Right Side) + Contact Shadow
      const diningShadow = createContactShadow(2.4, 1.5);
      diningShadow.position.set(3.25, 0.008, 1.35);
      this.roomGroup.add(diningShadow);

      const diningTop = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.09, 1.15), woodMat);
      diningTop.position.set(3.25, 0.78, 1.35);
      diningTop.castShadow = true;
      this.roomGroup.add(diningTop);
      [
        [-0.65, -0.45],
        [0.65, -0.45],
        [-0.65, 0.45],
        [0.65, 0.45],
      ].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.76, 8), darkWoodMat);
        leg.position.set(3.25 + lx, 0.38, 1.35 + lz);
        this.roomGroup.add(leg);
      });
      [-0.95, 0.95].forEach((cx) => {
        const dChairSeat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.42), woodMat);
        dChairSeat.position.set(3.25 + cx, 0.45, 1.35);
        this.roomGroup.add(dChairSeat);
        const dChairBack = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.48, 0.42), woodMat);
        dChairBack.position.set(3.25 + cx + (cx > 0 ? 0.18 : -0.18), 0.7, 1.35);
        this.roomGroup.add(dChairBack);
      });
      this.addCollider('meja_makan', 'Meja Makan', 3.25, 1.35, 2.1, 1.25);

      // 8. Potted Plants
      const plant1 = createPottedPlant(1.1);
      plant1.position.set(4.75, 0, -1.6);
      this.roomGroup.add(plant1);
      this.addCollider('tanaman_1', 'Pot Tanaman', 4.75, -1.6, 0.65, 0.65);

      const plant2 = createPottedPlant(0.95);
      plant2.position.set(-4.8, 0, -0.35);
      this.roomGroup.add(plant2);
      this.addCollider('tanaman_2', 'Pot Tanaman', -4.8, -0.35, 0.6, 0.6);

      // 9. Front Door + Welcome Mat + Hotspot
      const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.42, 2.55, 0.2), darkWoodMat);
      doorFrame.position.set(4.15, 1.27, -4.31);
      this.roomGroup.add(doorFrame);

      const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.38, 0.22), woodMat);
      doorPanel.position.set(4.15, 1.2, -4.29);
      this.roomGroup.add(doorPanel);

      const doorHandle = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), brassMat);
      doorHandle.position.set(3.68, 1.18, -4.15);
      this.roomGroup.add(doorHandle);

      const welcomeMat = new THREE.Mesh(
        new THREE.BoxGeometry(1.25, 0.03, 0.72),
        new THREE.MeshStandardMaterial({
          map: getFabricWeaveTexture('#e85d4a', 3, 2),
          roughness: 0.9,
        }),
      );
      welcomeMat.position.set(4.15, 0.015, -3.65);
      this.roomGroup.add(welcomeMat);

      this.addHotspot('pintu', 'Pintu Keluar', 'Keluar Rumah / Buka Peta', 4.15, -3.3, 1.55);
    } else if (loc === 'kantor') {
      const officeShadow = createContactShadow(2.9, 1.4);
      officeShadow.position.set(0, 0.008, -1.7);
      this.roomGroup.add(officeShadow);

      const desk = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.8, 1.1),
        new THREE.MeshStandardMaterial({
          map: getWoodPlankTexture('#c29b70', 2, 1),
          roughness: 0.68,
        }),
      );
      desk.position.set(0, 0.4, -1.7);
      desk.castShadow = true;
      this.roomGroup.add(desk);
      this.addCollider('meja_kantor', 'Meja Kantor', 0, -1.7, 2.65, 1.15);

      const monitor = new THREE.Mesh(
        new THREE.BoxGeometry(1.05, 0.6, 0.06),
        new THREE.MeshStandardMaterial({
          color: 0x263238,
          emissive: 0x62b6cb,
          emissiveIntensity: 0.4,
        }),
      );
      monitor.position.set(0, 1.18, -1.85);
      this.roomGroup.add(monitor);

      const shelfShadow = createContactShadow(1.9, 0.8);
      shelfShadow.position.set(-3.4, 0.008, -3.6);
      this.roomGroup.add(shelfShadow);

      const shelf = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 2.3, 0.48),
        new THREE.MeshStandardMaterial({
          map: getWoodPlankTexture('#8b6246', 1, 2),
          roughness: 0.72,
        }),
      );
      shelf.position.set(-3.4, 1.15, -3.6);
      shelf.castShadow = true;
      this.roomGroup.add(shelf);
      this.addCollider('rak_kantor', 'Rak Dokumen', -3.4, -3.6, 1.65, 0.55);

      const plant = createPottedPlant(1.1);
      plant.position.set(4.1, 0, -3.1);
      this.roomGroup.add(plant);
      this.addCollider('tanaman_kantor', 'Pot Tanaman', 4.1, -3.1, 0.65, 0.65);

      this.addHotspot('meja', 'Meja Kerja', 'Kerja Shift Sekarang', 0, -0.7, 1.6);
      this.addHotspot('pintu', 'Pintu Kantor', 'Pulang / Buka Peta', 4.0, -3.4, 1.5);
    } else if (loc === 'pilates') {
      [-1.5, 1.5].forEach((x, i) => {
        const mat = new THREE.Mesh(
          new THREE.BoxGeometry(1.3, 0.05, 2.5),
          new THREE.MeshStandardMaterial({
            map: getFabricWeaveTexture(i === 0 ? '#f2a6b3' : '#99c2b2', 3, 5),
            roughness: 0.85,
          }),
        );
        mat.position.set(x, 0.03, -0.3);
        this.roomGroup.add(mat);
      });
      const ballShadow = createContactShadow(1.1, 1.1);
      ballShadow.position.set(-3.2, 0.008, -2.1);
      this.roomGroup.add(ballShadow);

      const gymBall = new THREE.Mesh(
        new THREE.SphereGeometry(0.48, 18, 16),
        new THREE.MeshStandardMaterial({ color: 0xe9c46a, roughness: 0.42 }),
      );
      gymBall.position.set(-3.2, 0.48, -2.1);
      gymBall.castShadow = true;
      this.roomGroup.add(gymBall);
      this.addCollider('bola_pilates', 'Bola Pilates', -3.2, -2.1, 0.96, 0.96);

      const plant = createPottedPlant(1.0);
      plant.position.set(4.1, 0, -3.1);
      this.roomGroup.add(plant);
      this.addCollider('tanaman_pilates', 'Pot Tanaman', 4.1, -3.1, 0.65, 0.65);

      this.addHotspot('pilates_mat', 'Matras Pilates & Yoga', 'Mulai Latihan Pilates / Yoga', -1.5, -0.2, 1.6);
      this.addHotspot('pintu', 'Pintu Studio', 'Keluar / Buka Peta', 4.0, -3.4, 1.5);
    } else if (loc === 'kafe') {
      const counterShadow = createContactShadow(3.7, 1.25);
      counterShadow.position.set(-1.8, 0.008, -2.5);
      this.roomGroup.add(counterShadow);

      const counter = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 1.08, 0.95),
        new THREE.MeshStandardMaterial({
          map: getWoodPlankTexture('#7c5338', 3, 2),
          roughness: 0.7,
        }),
      );
      counter.position.set(-1.8, 0.54, -2.5);
      counter.castShadow = true;
      this.roomGroup.add(counter);
      this.addCollider('bar_kafe', 'Meja Bar Kafe', -1.8, -2.5, 3.45, 1.0);

      const espresso = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.56, 0.46),
        new THREE.MeshStandardMaterial({ color: 0xd0d5dd, roughness: 0.25, metalness: 0.7 }),
      );
      espresso.position.set(-2.2, 1.35, -2.5);
      this.roomGroup.add(espresso);

      const kafeTableShadow = createContactShadow(1.65, 1.65);
      kafeTableShadow.position.set(1.5, 0.008, 0.4);
      this.roomGroup.add(kafeTableShadow);

      const tableTop = new THREE.Mesh(
        new THREE.CylinderGeometry(0.78, 0.78, 0.08, 22),
        new THREE.MeshStandardMaterial({
          map: getWoodPlankTexture('#f5ead8', 2, 2),
          roughness: 0.48,
        }),
      );
      tableTop.position.set(1.5, 0.78, 0.4);
      tableTop.castShadow = true;
      this.roomGroup.add(tableTop);
      this.addCollider('meja_kafe', 'Meja Kafe', 1.5, 0.4, 1.55, 1.55);

      const tableLeg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.26, 0.76, 12),
        new THREE.MeshStandardMaterial({ color: 0x2d231e, roughness: 0.5 }),
      );
      tableLeg.position.set(1.5, 0.38, 0.4);
      this.roomGroup.add(tableLeg);

      const plant = createPottedPlant(1.1);
      plant.position.set(4.1, 0, -2.5);
      this.roomGroup.add(plant);

      this.addHotspot('kafe_bar', 'Meja & Bar Kafe', 'Pesan Kopi / Santai di Kafe', 1.5, 1.4, 1.5);
      this.addHotspot('pintu', 'Pintu Kafe', 'Keluar Kafe / Buka Peta', 4.0, -3.4, 1.5);
    } else if (loc === 'taman') {
      const path = new THREE.Mesh(
        new THREE.RingGeometry(3.2, 5.4, 40),
        new THREE.MeshStandardMaterial({
          map: getSidewalkPavingTexture(),
          roughness: 0.88,
        }),
      );
      path.rotation.x = -Math.PI / 2;
      path.position.y = 0.02;
      this.roomGroup.add(path);

      const benchShadow = createContactShadow(2.4, 1.0);
      benchShadow.position.set(0, 0.008, -2.6);
      this.roomGroup.add(benchShadow);

      const bench = new THREE.Mesh(
        new THREE.BoxGeometry(2.1, 0.46, 0.7),
        new THREE.MeshStandardMaterial({
          map: getWoodPlankTexture('#a67c52', 2, 1),
          roughness: 0.74,
        }),
      );
      bench.position.set(0, 0.23, -2.6);
      bench.castShadow = true;
      this.roomGroup.add(bench);
      this.addCollider('bangku_taman', 'Bangku Taman', 0, -2.6, 2.15, 0.75);

      [
        [-4.2, -3.2, 1.2],
        [4.2, -2.8, 1.3],
        [-4.8, 2.4, 1.0],
        [4.5, 2.8, 1.15],
      ].forEach(([tx, tz, sc], idx) => {
        const t = createClayTree(sc);
        t.position.set(tx, 0, tz);
        this.roomGroup.add(t);
        this.addCollider(`pohon_${idx}`, 'Pohon Taman', tx, tz, 0.9, 0.9);
      });

      this.addHotspot('jogging', 'Jalur Lari Taman', 'Lari Pagi / Olahraga', 0, -1.3, 1.8);
    } else if (loc === 'warung') {
      const cartShadow = createContactShadow(2.8, 1.4);
      cartShadow.position.set(0, 0.008, -2.2);
      this.roomGroup.add(cartShadow);

      const cart = new THREE.Mesh(
        new THREE.BoxGeometry(2.5, 1.18, 1.1),
        new THREE.MeshStandardMaterial({
          map: getWoodPlankTexture('#e76f51', 2, 2),
          roughness: 0.65,
        }),
      );
      cart.position.set(0, 0.65, -2.2);
      cart.castShadow = true;
      this.roomGroup.add(cart);
      this.addCollider('gerobak_warung', 'Gerobak Warung', 0, -2.2, 2.55, 1.15);

      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(2.9, 0.14, 1.6),
        new THREE.MeshStandardMaterial({
          map: getFabricWeaveTexture('#f4d35e', 3, 2),
          roughness: 0.75,
        }),
      );
      awning.position.set(0, 2.28, -2.05);
      awning.rotation.x = 0.14;
      this.roomGroup.add(awning);

      this.addHotspot('warung_jajan', 'Gerobak Jajanan', 'Beli Jajanan Enak', 0, -0.8, 1.8);
    } else if (loc === 'spbu') {
      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(5.8, 0.45, 3.2),
        new THREE.MeshStandardMaterial({ color: 0xd62828, roughness: 0.45 }),
      );
      canopy.position.set(0, 3.1, -1.8);
      canopy.castShadow = true;
      this.roomGroup.add(canopy);

      [-1.6, 1.6].forEach((x, idx) => {
        const pumpShadow = createContactShadow(1.1, 0.9);
        pumpShadow.position.set(x, 0.008, -1.8);
        this.roomGroup.add(pumpShadow);

        const pump = new THREE.Mesh(
          new THREE.BoxGeometry(0.78, 1.62, 0.62),
          new THREE.MeshStandardMaterial({ color: 0xf7f7f7, roughness: 0.4 }),
        );
        pump.position.set(x, 0.8, -1.8);
        pump.castShadow = true;
        this.roomGroup.add(pump);
        this.addCollider(`pompa_${idx}`, 'Pompa Bensin', x, -1.8, 0.85, 0.7);
      });

      this.addHotspot('spbu_pompa', 'Pompa SPBU', 'Isi Bensin Penuh', 0, -0.5, 2.0);
    }
  }

  private buildDrivingEnvironment() {
    this.drivingGroup.visible = false;

    const grass = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 220),
      new THREE.MeshStandardMaterial({ color: 0x7ec47e, roughness: 0.92 }),
    );
    grass.rotation.x = -Math.PI / 2;
    grass.position.y = -0.05;
    grass.receiveShadow = true;
    this.drivingGroup.add(grass);

    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(10.5, 220),
      new THREE.MeshStandardMaterial({
        map: getAsphaltRoadTexture(),
        roughness: 0.85,
      }),
    );
    road.rotation.x = -Math.PI / 2;
    road.position.y = 0.01;
    road.receiveShadow = true;
    this.drivingGroup.add(road);

    // Textured paving stone sidewalks + raised stone curb borders
    const pavingTex = getSidewalkPavingTexture();
    const curbMat = new THREE.MeshStandardMaterial({
      map: pavingTex,
      roughness: 0.82,
    });
    const borderMat = new THREE.MeshStandardMaterial({ color: 0xc5bbb0, roughness: 0.78 });
    [-6.1, 6.1].forEach((cx, idx) => {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.16, 220), curbMat);
      curb.position.set(cx, 0.06, 0);
      curb.receiveShadow = true;
      this.drivingGroup.add(curb);

      const border = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 220), borderMat);
      border.position.set(idx === 0 ? -5.22 : 5.22, 0.07, 0);
      border.receiveShadow = true;
      this.drivingGroup.add(border);
    });

    // Crisp dashed lane dividers
    const dashMat = new THREE.MeshStandardMaterial({ color: 0xfaf0ca, roughness: 0.65 });
    for (let i = 0; i < 18; i++) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 3.6), dashMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(0, 0.025, -90 + i * 11);
      this.drivingGroup.add(dash);
      this.roadLines.push(dash);
    }

    // White Zebra Crossings across the road
    const zebraMat = new THREE.MeshStandardMaterial({ color: 0xfafafa, roughness: 0.7 });
    for (let zIdx = 0; zIdx < 3; zIdx++) {
      const zebra = new THREE.Group();
      for (let s = -4; s <= 4; s++) {
        const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 2.5), zebraMat);
        stripe.rotation.x = -Math.PI / 2;
        stripe.position.set(s * 1.08, 0.028, 0);
        zebra.add(stripe);
      }
      zebra.position.set(0, 0, -55 + zIdx * 68);
      this.drivingGroup.add(zebra);
      this.zebraLines.push(zebra);
    }

    // Detailed Multi-Tier Urban Buildings + Shop Signs + Trees + Benches + Traffic Signs
    const bldgConfigs = [
      { wall: '#f3d8b6', trim: '#c7a480', roof: '#8f5f47', sign: 'KOPI SENJA', signBg: '#2D231E', signFg: '#FFFBF4' },
      { wall: '#f5cac3', trim: '#d2958b', roof: '#c86a62', sign: 'ROTI HANGAT', signBg: '#E85D4A', signFg: '#FFFFFF' },
      { wall: '#dce7ef', trim: '#9eb4c4', roof: '#4e6b82', sign: 'MINIMARKET', signBg: '#3D9970', signFg: '#FFFFFF' },
      { wall: '#efe2ba', trim: '#c4b17e', roof: '#7c6b4d', sign: 'BAKMI KOTA', signBg: '#E59F24', signFg: '#2D231E' },
      { wall: '#e4d8ee', trim: '#b49ec7', roof: '#6a557c', sign: 'STUDIO FOTO', signBg: '#2D231E', signFg: '#F7B6C4' },
    ];
    const windowMat = new THREE.MeshStandardMaterial({
      color: 0xaedbf0,
      emissive: 0xffdf99,
      emissiveIntensity: 0.08,
      roughness: 0.16,
      metalness: 0.25,
    });
    this.buildingWindowMats.push(windowMat);
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xf7f2eb, roughness: 0.6 });
    const awningMatA = new THREE.MeshStandardMaterial({ color: 0xe85d4a, roughness: 0.72 });
    const awningMatB = new THREE.MeshStandardMaterial({ color: 0x3d9970, roughness: 0.72 });

    for (let i = 0; i < 14; i++) {
      const z = -95 + i * 15;
      [-1, 1].forEach((side) => {
        const propGroup = new THREE.Group();
        propGroup.position.set(side * (9.7 + (i % 2) * 1.1), 0, z);

        if (i % 2 === 0) {
          const cfg = bldgConfigs[(i + (side > 0 ? 2 : 0)) % bldgConfigs.length];
          const h = 4.4 + ((i * 3) % 4) * 1.1;
          const bldgW = 4.2;
          const bldgD = 4.8;

          // Main textured building tower
          const bldg = new THREE.Mesh(
            new THREE.BoxGeometry(bldgW, h, bldgD),
            new THREE.MeshStandardMaterial({
              map: getBuildingWallTexture(cfg.wall, cfg.trim),
              roughness: 0.78,
            }),
          );
          bldg.position.y = h / 2;
          bldg.castShadow = true;
          bldg.receiveShadow = true;
          propGroup.add(bldg);

          // Stepped roof cornice & upper penthouse box
          const roofLedge = new THREE.Mesh(
            new THREE.BoxGeometry(bldgW + 0.36, 0.32, bldgD + 0.36),
            new THREE.MeshStandardMaterial({ color: cfg.roof, roughness: 0.65 }),
          );
          roofLedge.position.y = h + 0.16;
          roofLedge.castShadow = true;
          propGroup.add(roofLedge);

          const penthouse = new THREE.Mesh(
            new THREE.BoxGeometry(bldgW * 0.52, 0.85, bldgD * 0.52),
            new THREE.MeshStandardMaterial({ color: cfg.trim, roughness: 0.72 }),
          );
          penthouse.position.set(side * 0.25, h + 0.7, 0);
          penthouse.castShadow = true;
          propGroup.add(penthouse);

          // Street-facing windows (facing road at x = -side * bldgW / 2)
          const faceX = -side * (bldgW / 2 + 0.03);
          const floors = Math.max(1, Math.floor((h - 1.6) / 1.35));
          for (let fl = 0; fl < floors; fl++) {
            [-1.15, 0, 1.15].forEach((wz) => {
              const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.88, 0.76), frameMat);
              winFrame.position.set(faceX, 2.25 + fl * 1.32, wz);
              propGroup.add(winFrame);

              const glass = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.72, 0.6), windowMat);
              glass.position.set(faceX, 2.25 + fl * 1.32, wz);
              propGroup.add(glass);
            });
          }

          // Ground-floor shop entrance, awning & crisp signboard
          const door = new THREE.Mesh(
            new THREE.BoxGeometry(0.1, 1.28, 0.96),
            new THREE.MeshStandardMaterial({ color: 0x5c3e2b, roughness: 0.65 }),
          );
          door.position.set(faceX, 0.64, 0);
          propGroup.add(door);

          const awning = new THREE.Mesh(
            new THREE.BoxGeometry(0.95, 0.16, 2.95),
            side < 0 ? awningMatA : awningMatB,
          );
          awning.position.set(faceX - side * 0.42, 1.48, 0);
          awning.rotation.z = side * 0.24;
          awning.castShadow = true;
          propGroup.add(awning);

          const signFace = new THREE.Mesh(
            new THREE.BoxGeometry(0.12, 0.52, 2.4),
            new THREE.MeshStandardMaterial({
              map: getSignboardTexture(cfg.sign, cfg.signBg, cfg.signFg),
              roughness: 0.5,
            }),
          );
          signFace.position.set(faceX - side * 0.04, 1.88, 0);
          propGroup.add(signFace);
        } else {
          propGroup.add(createClayTree(1.28));

          // Cozy wooden park bench along sidewalk beside trees
          if (i % 4 === 1) {
            const benchWood = new THREE.MeshStandardMaterial({
              map: getWoodPlankTexture('#a46e46', 2, 1),
              roughness: 0.75,
            });
            const bench = new THREE.Group();
            const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 1.5), benchWood);
            seat.position.y = 0.44;
            seat.castShadow = true;
            bench.add(seat);
            const back = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.45, 1.5), benchWood);
            back.position.set(side * 0.22, 0.68, 0);
            bench.add(back);
            [-0.55, 0.55].forEach((bz) => {
              const leg = new THREE.Mesh(
                new THREE.BoxGeometry(0.45, 0.42, 0.08),
                new THREE.MeshStandardMaterial({ color: 0x353535 }),
              );
              leg.position.set(0, 0.21, bz);
              bench.add(leg);
            });
            bench.position.set(-side * 3.1, 0.12, 1.8);
            propGroup.add(bench);
          }

          // Road traffic sign on sidewalk edge
          if (i % 4 === 3) {
            const signGroup = new THREE.Group();
            const post = new THREE.Mesh(
              new THREE.CylinderGeometry(0.045, 0.055, 2.2, 8),
              new THREE.MeshStandardMaterial({ color: 0x7c828a, metalness: 0.5, roughness: 0.4 }),
            );
            post.position.y = 1.1;
            signGroup.add(post);

            const board = new THREE.Mesh(
              new THREE.BoxGeometry(0.58, 0.58, 0.06),
              new THREE.MeshStandardMaterial({
                color: side > 0 ? 0xf4c430 : 0x3b82f6,
                roughness: 0.4,
              }),
            );
            board.position.y = 2.15;
            if (side > 0) board.rotation.z = Math.PI / 4;
            signGroup.add(board);

            signGroup.position.set(-side * 3.7, 0.12, -2.0);
            propGroup.add(signGroup);
          }
        }

        if (i % 3 === 0) {
          const pole = new THREE.Mesh(
            new THREE.CylinderGeometry(0.08, 0.1, 4.2, 8),
            new THREE.MeshStandardMaterial({ color: 0x3b3b3b }),
          );
          pole.position.set(-side * 3.1, 2.1, 0);
          propGroup.add(pole);

          const bulb = new THREE.Mesh(
            new THREE.SphereGeometry(0.2, 8, 8),
            new THREE.MeshStandardMaterial({
              color: 0xffe8a3,
              emissive: 0xffc857,
              emissiveIntensity: 0.9,
            }),
          );
          bulb.position.set(-side * 2.5, 4.1, 0);
          propGroup.add(bulb);

          const lamp = new THREE.PointLight(0xffcf70, 0, 12, 1.8);
          lamp.position.set(-side * 2.5, 3.9, 0);
          propGroup.add(lamp);
          this.streetLamps.push(lamp);
        }

        this.drivingGroup.add(propGroup);
        this.roadsideProps.push(propGroup);
      });
    }

    // Realistic stylized NPC Cars & Motorcycles on the road
    const npcColors = [0x6d9dc5, 0xe9c46a, 0xa8dadc, 0xe5989b, 0x95d5b2, 0xb8b8ff, 0xf29e8e, 0x8ecae6];
    const npcWheelMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.85 });
    const npcGlassMat = new THREE.MeshStandardMaterial({ color: 0x9ad1e8, roughness: 0.2, metalness: 0.15 });
    const npcSkinMat = new THREE.MeshStandardMaterial({ color: 0xf6c9b4, roughness: 0.65 });
    const npcHelmetMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.28 });

    for (let i = 0; i < 8; i++) {
      const isCar = i % 2 === 0;
      const npc = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({ color: npcColors[i], roughness: 0.35 });

      if (isCar) {
        const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.62, 3.65), bodyMat);
        chassis.position.y = 0.54;
        chassis.castShadow = true;
        npc.add(chassis);

        const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.56, 2.05), bodyMat);
        cabin.position.set(0, 1.06, -0.1);
        cabin.castShadow = true;
        npc.add(cabin);

        const win = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.42, 2.12), npcGlassMat);
        win.position.set(0, 1.04, -0.1);
        npc.add(win);

        const wGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12);
        wGeo.rotateZ(Math.PI / 2);
        [
          [-0.86, 0.32, 1.12],
          [0.86, 0.32, 1.12],
          [-0.86, 0.32, -1.12],
          [0.86, 0.32, -1.12],
        ].forEach(([wx, wy, wz]) => {
          const w = new THREE.Mesh(wGeo, npcWheelMat);
          w.position.set(wx, wy, wz);
          npc.add(w);
        });
      } else {
        // Stylized NPC Motorcycle + Rider
        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.32, 1.48), bodyMat);
        frame.position.set(0, 0.42, 0);
        frame.castShadow = true;
        npc.add(frame);

        const shield = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.56, 0.26), bodyMat);
        shield.position.set(0, 0.66, 0.56);
        shield.rotation.x = -0.2;
        npc.add(shield);

        const wGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.16, 12);
        wGeo.rotateZ(Math.PI / 2);
        [0.62, -0.62].forEach((wz) => {
          const w = new THREE.Mesh(wGeo, npcWheelMat);
          w.position.set(0, 0.25, wz);
          npc.add(w);
        });

        const riderTorso = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.16, 0.32, 4, 8),
          new THREE.MeshStandardMaterial({ color: i % 3 === 0 ? 0x3b6e8c : 0x5b8c6e, roughness: 0.72 }),
        );
        riderTorso.position.set(0, 0.96, -0.08);
        npc.add(riderTorso);

        const riderHelmet = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), npcHelmetMat);
        riderHelmet.position.set(0, 1.32, -0.06);
        npc.add(riderHelmet);
      }

      const laneX = i % 2 === 0 ? -2.45 : 2.35;
      const z = -75 + i * 23;
      npc.position.set(laneX, 0, z);
      if (laneX < 0) npc.rotation.y = Math.PI;
      this.drivingGroup.add(npc);
      this.npcVehicles.push({
        group: npc,
        laneX,
        speed: isCar ? 12 : 16,
        z,
        kind: isCar ? 'car' : 'moto',
      });
    }

    // Pedestrian NPCs strolling on sidewalk curbs
    const pedShirtColors = [0xf4a2b2, 0x8ecae6, 0xf6bd60, 0xbde0fe];
    for (let p = 0; p < 4; p++) {
      const ped = new THREE.Group();
      const legs = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.12, 0.48, 4, 8),
        new THREE.MeshStandardMaterial({ color: 0x3d485b, roughness: 0.8 }),
      );
      legs.position.y = 0.36;
      ped.add(legs);

      const torso = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.15, 0.34, 4, 8),
        new THREE.MeshStandardMaterial({ color: pedShirtColors[p], roughness: 0.72 }),
      );
      torso.position.y = 0.94;
      ped.add(torso);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), npcSkinMat);
      head.position.y = 1.32;
      ped.add(head);

      const hair = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0x2d201b, roughness: 0.75 }),
      );
      hair.position.set(0, 1.35, -0.02);
      ped.add(hair);

      const sideX = p % 2 === 0 ? 5.85 : -5.85;
      const z = -40 + p * 34;
      ped.position.set(sideX, 0.14, z);
      this.drivingGroup.add(ped);
      this.npcVehicles.push({
        group: ped,
        laneX: sideX,
        speed: 1.6,
        z,
        kind: 'ped',
      });
    }
  }

  private syncVehicleForDriving(state: ClaySceneRenderState) {
    const neededTier = state.player.vehicleTier;
    if (!this.activeVehicle || this.activeVehicle.tier !== neededTier) {
      if (this.activeVehicle) {
        this.drivingGroup.remove(this.activeVehicle.group);
      }
      const created = createVehicleModel(neededTier);
      this.activeVehicle = { tier: neededTier, ...created };
      this.drivingGroup.add(this.activeVehicle.group);
    }
    this.activeVehicle.group.visible = state.driving.active;
  }

  private updateAtmosphere(hour: number, isIndoor: boolean) {
    const isNight = hour >= 19 || hour < 5.5;
    const isGolden = hour >= 16 && hour < 19;

    if (isNight) {
      _skyColor.setHex(0x1f253d);
      _fogColor.setHex(0x1f253d);
      _sunColor.setHex(0x88a4d4);
      _hemiSky.setHex(0x3a4973);
      _hemiGround.setHex(0x282124);
      this.skyUniforms.topColor.value.lerp(new THREE.Color(0x0f162b), 0.08);
      this.skyUniforms.horizonColor.value.lerp(new THREE.Color(0x263252), 0.08);
      this.sunLight.intensity = 0.55;
      this.hemiLight.intensity = 0.62;
      this.indoorPointLight.intensity = isIndoor ? 1.55 : 0.45;
    } else if (isGolden) {
      _skyColor.setHex(0xf8cfb2);
      _fogColor.setHex(0xf8cfb2);
      _sunColor.setHex(0xffab66);
      _hemiSky.setHex(0xffd7b5);
      _hemiGround.setHex(0x8a6552);
      this.skyUniforms.topColor.value.lerp(new THREE.Color(0x6e85be), 0.08);
      this.skyUniforms.horizonColor.value.lerp(new THREE.Color(0xf8b98b), 0.08);
      this.sunLight.intensity = 1.35;
      this.hemiLight.intensity = 0.88;
      this.indoorPointLight.intensity = isIndoor ? 0.95 : 0.25;
    } else {
      _skyColor.setHex(0xdff1fc);
      _fogColor.setHex(0xdff1fc);
      _sunColor.setHex(0xfff5de);
      _hemiSky.setHex(0xfff3e8);
      _hemiGround.setHex(0xb09882);
      this.skyUniforms.topColor.value.lerp(new THREE.Color(0x76b8eb), 0.08);
      this.skyUniforms.horizonColor.value.lerp(new THREE.Color(0xdff1fc), 0.08);
      this.sunLight.intensity = 1.25;
      this.hemiLight.intensity = 0.92;
      this.indoorPointLight.intensity = isIndoor ? 0.65 : 0.15;
    }

    (this.scene.background as THREE.Color).lerp(_skyColor, 0.08);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.lerp(_fogColor, 0.08);
    }
    this.sunLight.color.lerp(_sunColor, 0.08);
    this.hemiLight.color.lerp(_hemiSky, 0.08);
    this.hemiLight.groundColor.lerp(_hemiGround, 0.08);

    const lampIntensity = isNight ? 1.8 : 0;
    this.streetLamps.forEach((l) => {
      l.intensity = THREE.MathUtils.lerp(l.intensity, lampIntensity, 0.08);
    });
    this.buildingWindowMats.forEach((m) => {
      m.emissiveIntensity = THREE.MathUtils.lerp(m.emissiveIntensity, isNight ? 0.85 : 0.08, 0.08);
    });
    if (this.activeVehicle) {
      this.activeVehicle.headlights.forEach((h) => {
        h.intensity = THREE.MathUtils.lerp(h.intensity, isNight ? 2.1 : 0.2, 0.08);
      });
    }
  }

  private resolveCollisionsAndCheckBump(
    dx: number,
    dz: number,
    isIndoor: boolean,
  ) {
    const r = 0.27;
    let bumped: FurnitureCollider | null = null;

    // Step X
    this.playerPos.x += dx;
    for (const c of this.colliders) {
      if (
        this.playerPos.x + r > c.minX &&
        this.playerPos.x - r < c.maxX &&
        this.playerPos.y + r > c.minZ &&
        this.playerPos.y - r < c.maxZ
      ) {
        if (dx > 0) this.playerPos.x = c.minX - r;
        else if (dx < 0) this.playerPos.x = c.maxX + r;
        bumped = c;
      }
    }

    // Step Z
    this.playerPos.y += dz;
    for (const c of this.colliders) {
      if (
        this.playerPos.x + r > c.minX &&
        this.playerPos.x - r < c.maxX &&
        this.playerPos.y + r > c.minZ &&
        this.playerPos.y - r < c.maxZ
      ) {
        if (dz > 0) this.playerPos.y = c.minZ - r;
        else if (dz < 0) this.playerPos.y = c.maxZ + r;
        bumped = c;
      }
    }

    // Room wall or outdoor perimeter clamp
    if (isIndoor) {
      this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x, -5.05, 5.05);
      this.playerPos.y = THREE.MathUtils.clamp(this.playerPos.y, -3.95, 4.4);
    } else {
      const dist = this.playerPos.length();
      if (dist > 9.5) {
        this.playerPos.multiplyScalar(9.5 / dist);
      }
    }

    if (bumped) {
      const now = performance.now();
      if (now - this.lastBumpAt > 2800 || this.lastBumpedId !== bumped.id) {
        this.lastBumpAt = now;
        this.lastBumpedId = bumped.id;
        this.callbacks.onFurnitureBump?.({ id: bumped.id, label: bumped.label });
      }
    }
  }

  private tick = () => {
    if (this.disposed) return;

    const dt = Math.min(this.clock.getDelta(), 0.08);
    const elapsed = this.clock.getElapsedTime();

    if (this.latestState) {
      const s = this.latestState;
      const isIndoor =
        !s.driving.active &&
        (s.location === 'rumah' ||
          s.location === 'rumah_pasangan' ||
          s.location === 'kantor' ||
          s.location === 'pilates' ||
          s.location === 'kafe');

      this.updateAtmosphere(s.gameHour, isIndoor);

      if (s.driving.active && this.activeVehicle) {
        this.sleepZzzGroup.visible = false;
        const speedMps = (s.driving.speed / 3.6) * 0.48;
        const laneX = THREE.MathUtils.damp(
          this.activeVehicle.group.position.x,
          s.driving.laneOffset * 2.35,
          7,
          dt,
        );
        this.activeVehicle.group.position.x = laneX;
        this.activeVehicle.group.rotation.z = THREE.MathUtils.damp(
          this.activeVehicle.group.rotation.z,
          -(s.driving.laneOffset * 2.35 - laneX) * 0.18,
          8,
          dt,
        );

        this.activeVehicle.wheels.forEach((w) => {
          w.rotation.x += speedMps * dt * 2.8;
        });

        this.roadLines.forEach((dash) => {
          dash.position.z -= speedMps * dt;
          if (dash.position.z < -95) dash.position.z += 198;
        });

        this.zebraLines.forEach((zebra) => {
          zebra.position.z -= speedMps * dt;
          if (zebra.position.z < -95) zebra.position.z += 204;
        });

        this.roadsideProps.forEach((prop) => {
          prop.position.z -= speedMps * dt;
          if (prop.position.z < -105) prop.position.z += 210;
        });

        this.npcVehicles.forEach((npc, idx) => {
          if (!npc.group.visible) return;
          if (npc.kind === 'ped') {
            npc.z -= (speedMps + npc.speed) * dt;
            npc.group.position.y = 0.14 + Math.abs(Math.sin(elapsed * 5 + idx)) * 0.04;
          } else {
            const relSpeed = npc.laneX < 0 ? speedMps + npc.speed * 0.4 : speedMps - npc.speed * 0.35;
            npc.z -= relSpeed * dt;
          }
          if (npc.z < -95) npc.z = 110;
          if (npc.z > 115) npc.z = -90;
          npc.group.position.z = npc.z;
        });

        updateHumanStyle(
          this.playerRig,
          s.player.role,
          s.player.personality,
          s.player.hairColor || '#2D201B',
          s.player.accessory || 'none',
          s.player.isNgambek,
          'sit',
        );
        this.playerRig.root.visible = true;
        this.playerRig.root.scale.setScalar(s.player.vehicleTier === 'mobil' ? 0.56 : 0.72);
        animateHumanCharacter(this.playerRig, elapsed, dt, 0, 'sit');

        if (s.player.vehicleTier === 'mobil') {
          this.playerRig.root.position.set(laneX - 0.38, 0.32, 0.1);
          this.playerRig.root.rotation.y = 0;
        } else {
          this.playerRig.root.position.set(laneX, 0.34, 0.14);
          this.playerRig.root.rotation.y = 0;
        }

        if (s.driving.together && s.partner) {
          this.partnerRig.root.visible = true;
          updateHumanStyle(
            this.partnerRig,
            s.partner.role,
            s.partner.personality,
            s.partner.hairColor || '#5C3A2B',
            s.partner.accessory || 'none',
            s.partner.isNgambek,
            'sit',
          );
          this.partnerRig.root.scale.setScalar(s.player.vehicleTier === 'mobil' ? 0.56 : 0.72);
          animateHumanCharacter(this.partnerRig, elapsed, dt, 0, 'sit');
          if (s.player.vehicleTier === 'mobil') {
            this.partnerRig.root.position.set(laneX + 0.38, 0.32, 0.1);
            this.partnerRig.root.rotation.y = 0;
          } else {
            this.partnerRig.root.position.set(laneX, 0.4, -0.44);
            this.partnerRig.root.rotation.y = 0;
          }
        } else {
          this.partnerRig.root.visible = false;
        }
        this.companionRig.root.visible = false;

        // Close third-person chase camera behind motorcycle/car
        _camPos.set(laneX * 0.78 + this.camAngleOffset * 1.25, 2.15, -3.45);
        _camLook.set(laneX * 0.88, 1.15, 3.8);
        this.camera.position.lerp(_camPos, 1 - Math.exp(-6.5 * dt));
        this.camera.lookAt(_camLook);
        const targetFov = 45 + (s.driving.speed / 120) * 8;
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5, dt);
        this.camera.updateProjectionMatrix();
      } else {
        // FREE-ROAM ON-FOOT / SIT / SLEEP
        this.playerRig.root.scale.setScalar(1);
        this.partnerRig.root.scale.setScalar(1);

        const mag = Math.hypot(this.moveInput.x, this.moveInput.y);
        const clampedMag = Math.min(1, mag);

        if ((s.pose === 'sit' || s.pose === 'sleep') && clampedMag > 0.28) {
          this.callbacks.onCancelPose?.();
        }

        let activePose: CharacterPose = s.pose;
        if (s.pose === 'sleep') {
          this.playerRig.root.position.set(-3.4, 0.66, -2.55);
          this.playerRig.root.rotation.y = Math.PI;
          this.sleepZzzGroup.visible = true;
          this.zzzSprites.forEach((sp, i) => {
            const cycle = (elapsed * 0.65 + i * 0.33) % 1;
            sp.position.y = 1.15 + cycle * 0.7;
            sp.position.x = -3.4 + i * 0.18 + Math.sin(elapsed * 2 + i) * 0.08;
            sp.material.opacity = Math.sin(cycle * Math.PI);
          });
        } else if (s.pose === 'sit') {
          this.sleepZzzGroup.visible = false;
          this.playerRig.root.position.set(-0.6, 0.0, 0.25);
          this.playerRig.root.rotation.y = 0;
        } else {
          this.sleepZzzGroup.visible = false;
          if (clampedMag > 0.06) {
            const walkSpeed = 3.15 * clampedMag;
            const sinA = Math.sin(this.camAngleOffset);
            const cosA = Math.cos(this.camAngleOffset);
            const worldDx = this.moveInput.x * cosA - this.moveInput.y * sinA;
            const worldDz = -this.moveInput.x * sinA - this.moveInput.y * cosA;
            const normLen = Math.hypot(worldDx, worldDz) || 1;
            const vx = (worldDx / normLen) * walkSpeed * dt;
            const vz = (worldDz / normLen) * walkSpeed * dt;

            this.resolveCollisionsAndCheckBump(vx, vz, isIndoor);

            const targetYaw = Math.atan2(worldDx, worldDz);
            let diff = targetYaw - this.playerYaw;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            this.playerYaw += diff * Math.min(1, 11 * dt);
            activePose = 'walk';
          } else if (s.location === 'pilates') {
            activePose = 'pilates';
          }

          this.playerRig.root.position.set(this.playerPos.x, 0, this.playerPos.y);
          this.playerRig.root.rotation.y = this.playerYaw;
        }

        updateHumanStyle(
          this.playerRig,
          s.player.role,
          s.player.personality,
          s.player.hairColor || '#2D201B',
          s.player.accessory || 'none',
          s.player.isNgambek,
          activePose,
        );
        this.playerRig.root.visible = true;
        animateHumanCharacter(
          this.playerRig,
          elapsed,
          dt,
          activePose === 'walk' ? clampedMag : 0,
          activePose,
        );

        // Partner position when present in current scene
        const partnerPosX = 0.85;
        const partnerPosZ = 0.65;
        if (s.partnerTogetherHere && s.partner) {
          this.partnerRig.root.visible = true;
          updateHumanStyle(
            this.partnerRig,
            s.partner.role,
            s.partner.personality,
            s.partner.hairColor || '#5C3A2B',
            s.partner.accessory || 'none',
            s.partner.isNgambek,
            'idle',
          );
          this.partnerRig.root.position.set(partnerPosX, 0, partnerPosZ);
          if (s.partner.isNgambek) {
            this.partnerRig.root.rotation.y = Math.PI * 0.75;
          } else {
            this.partnerRig.root.rotation.y = Math.atan2(
              this.playerPos.x - partnerPosX,
              this.playerPos.y - partnerPosZ,
            );
          }
          animateHumanCharacter(this.partnerRig, elapsed + 0.7, dt, 0, 'idle');
        } else {
          this.partnerRig.root.visible = false;
        }

        // Companion NPC
        if (
          s.player.companionType === 'sesama' ||
          s.player.companionType === 'lawan' ||
          s.player.companionType === 'driver'
        ) {
          this.companionRig.root.visible = true;
          updateHumanStyle(
            this.companionRig,
            s.player.companionType === 'driver' ? 'cowok' : s.player.role,
            s.player.companionType === 'driver' ? 'ambis' : 'ceria',
            '#2D201B',
            'none',
            false,
            'idle',
          );
          this.companionRig.root.position.set(-1.3, 0, -0.3);
          this.companionRig.root.rotation.y = 0.35;
          animateHumanCharacter(this.companionRig, elapsed + 1.4, dt, 0, 'idle');
        } else {
          this.companionRig.root.visible = false;
        }

        // Hotspots & Proximity
        let closest: NearbyInteractable | null = null;
        let bestDist = Infinity;

        if (s.pose !== 'sit' && s.pose !== 'sleep') {
          for (const h of this.hotspots) {
            if (h.ring) {
              const pulse = 0.94 + Math.sin(elapsed * 3.5) * 0.06;
              h.ring.scale.setScalar(pulse);
            }
            const dist = Math.hypot(this.playerPos.x - h.x, this.playerPos.y - h.z);
            if (dist <= h.radius && dist < bestDist) {
              bestDist = dist;
              closest = { id: h.id, label: h.label, actionText: h.actionText };
            }
          }

          if (s.partnerTogetherHere && s.partner) {
            const pDist = Math.hypot(this.playerPos.x - partnerPosX, this.playerPos.y - partnerPosZ);
            if (pDist <= 1.75 && pDist < bestDist) {
              closest = {
                id: 'pasangan',
                label: s.partner.nickname,
                actionText: `Ngobrol / Peluk ${s.partner.nickname}`,
              };
            }
          }
        }

        const nextKey = closest ? closest.id : null;
        if (nextKey !== this.lastNearbyId) {
          this.lastNearbyId = nextKey;
          this.callbacks.onProximityChange?.(closest);
        }

        // Wider Comfortable Camera View (shows whole room & character clearly)
        const targetX = s.pose === 'sleep' ? -2.2 : s.pose === 'sit' ? -0.3 : this.playerPos.x * 0.65;
        const targetZ = s.pose === 'sleep' ? -1.8 : s.pose === 'sit' ? 0.3 : this.playerPos.y * 0.65;
        const camDist = 7.45;
        const camHeight = 4.65;
        _camPos.set(
          targetX + Math.sin(this.camAngleOffset) * camDist,
          camHeight,
          targetZ + Math.cos(this.camAngleOffset) * camDist,
        );
        _camLook.set(targetX, 1.0, targetZ);
        this.camera.position.lerp(_camPos, 1 - Math.exp(-6.0 * dt));
        this.camera.lookAt(_camLook);
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 46, 5, dt);
        this.camera.updateProjectionMatrix();
      }
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.scheduleAfterDraw();
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private scheduleAfterDraw() {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(this.tick, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(this.tick, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);

    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
