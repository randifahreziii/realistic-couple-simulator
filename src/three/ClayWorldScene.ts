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

function createClayTree(scale = 1): THREE.Group {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.28, 1.35, 12),
    new THREE.MeshStandardMaterial({ color: 0x8b6246, roughness: 0.82 }),
  );
  trunk.position.y = 0.67;
  trunk.castShadow = true;
  tree.add(trunk);

  const leafMat = new THREE.MeshStandardMaterial({ color: 0x67ad7e, roughness: 0.72 });
  const c1 = new THREE.Mesh(new THREE.SphereGeometry(0.88, 16, 14), leafMat);
  c1.position.y = 1.7;
  c1.castShadow = true;
  tree.add(c1);

  const c2 = new THREE.Mesh(new THREE.SphereGeometry(0.64, 14, 12), leafMat);
  c2.position.set(0.38, 2.2, 0.16);
  c2.castShadow = true;
  tree.add(c2);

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
  private roadsideProps: THREE.Group[] = [];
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
    this.scene.background = new THREE.Color(0xeef5fa);
    this.scene.fog = new THREE.FogExp2(0xeef5fa, 0.014);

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
      this.scene.fog = q === 'rendah' ? null : new THREE.FogExp2(0xeef5fa, 0.014);
    } else if (q === 'rendah') {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.sunLight.castShadow = false;
      this.scene.fog = null;
    } else if (q === 'sedang') {
      this.renderer.setPixelRatio(Math.min(maxDpr, 1.35));
      this.renderer.shadowMap.enabled = false;
      this.sunLight.castShadow = false;
      this.scene.fog = new THREE.FogExp2(0xeef5fa, 0.014);
    } else if (q === 'tinggi') {
      this.renderer.setPixelRatio(Math.min(maxDpr, 1.75));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(1024, 1024);
      this.scene.fog = new THREE.FogExp2(0xeef5fa, 0.014);
    } else {
      this.renderer.setPixelRatio(Math.min(maxDpr, 2.2));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(2048, 2048);
      this.scene.fog = new THREE.FogExp2(0xeef5fa, 0.012);
    }

    const visibleTraffic = q === 'rendah' ? 2 : q === 'sedang' ? 4 : 6;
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
      const floorColor =
        loc === 'pilates'
          ? 0xf4e8de
          : loc === 'kafe'
            ? 0xd6b48e
            : loc === 'kantor'
              ? 0xd9e1e8
              : loc === 'rumah_pasangan'
                ? 0xe8cbb1
                : housing === 'apartemen'
                  ? 0xeadfd2
                  : housing === 'kontrakan'
                    ? 0xe4cfb6
                    : 0xdcc0a0;

      const floor = new THREE.Mesh(
        new THREE.BoxGeometry(11.4, 0.25, 9.6),
        new THREE.MeshStandardMaterial({ color: floorColor, roughness: 0.78 }),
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
      const woodMat = new THREE.MeshStandardMaterial({ color: 0xb6865c, roughness: 0.72 });
      const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x6b4b35, roughness: 0.75 });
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
          emissiveIntensity: 0.38,
          roughness: 0.12,
        }),
      );
      winGlass.position.set(-0.2, 2.45, -4.27);
      this.roomGroup.add(winGlass);

      const curtainMat = new THREE.MeshStandardMaterial({
        color: loc === 'rumah_pasangan' ? 0xf5b5b0 : 0x99c2b2,
        roughness: 0.85,
      });
      [-1.55, 1.15].forEach((cx) => {
        const curtain = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 2.2, 12), curtainMat);
        curtain.position.set(cx, 2.38, -4.17);
        this.roomGroup.add(curtain);
      });

      const sunPatch = new THREE.Mesh(
        new THREE.PlaneGeometry(2.6, 2.4),
        new THREE.MeshBasicMaterial({
          color: 0xfff1c9,
          transparent: true,
          opacity: 0.24,
          depthWrite: false,
        }),
      );
      sunPatch.rotation.x = -Math.PI / 2;
      sunPatch.position.set(-0.2, 0.015, -2.5);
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

      // 3. Cozy Bed (Left-Back) + Collider + Sleep Hotspot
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
        new THREE.MeshStandardMaterial({ color: 0xfffaf3, roughness: 0.85 }),
      );
      mattress.position.set(-3.4, 0.54, -2.55);
      this.roomGroup.add(mattress);

      const duvet = new THREE.Mesh(
        new THREE.BoxGeometry(2.1, 0.28, 1.55),
        new THREE.MeshStandardMaterial({
          color: loc === 'rumah_pasangan' ? 0xf28482 : 0x6c96bd,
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

      // 4. Wardrobe (Lemari) + Collider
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

      // 5. Desk + Laptop + Chair + Collider + Hotspot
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

      // 6. Rug + Plush Sofa + Coffee Table + Colliders + Sit Hotspot
      const rug = new THREE.Mesh(
        new THREE.CylinderGeometry(2.0, 2.0, 0.035, 32),
        new THREE.MeshStandardMaterial({
          color: housing === 'apartemen' ? 0xd98a76 : housing === 'kontrakan' ? 0x8db596 : 0xf2c57c,
          roughness: 0.92,
        }),
      );
      rug.position.set(-0.6, 0.02, 0.85);
      rug.receiveShadow = true;
      this.roomGroup.add(rug);

      const sofaMat = new THREE.MeshStandardMaterial({
        color: housing === 'apartemen' ? 0x628b99 : 0x8bb5a4,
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

      // 7. Dining Table & Chairs (Right Side — like Panel 5!)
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
        new THREE.MeshStandardMaterial({ color: 0xe85d4a, roughness: 0.9 }),
      );
      welcomeMat.position.set(4.15, 0.015, -3.65);
      this.roomGroup.add(welcomeMat);

      this.addHotspot('pintu', 'Pintu Keluar', 'Keluar Rumah / Buka Peta', 4.15, -3.3, 1.55);
    } else if (loc === 'kantor') {
      const desk = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.8, 1.1),
        new THREE.MeshStandardMaterial({ color: 0xc29b70, roughness: 0.7 }),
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

      const shelf = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 2.3, 0.48),
        new THREE.MeshStandardMaterial({ color: 0x8b6246, roughness: 0.75 }),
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
            color: i === 0 ? 0xf2a6b3 : 0x99c2b2,
            roughness: 0.85,
          }),
        );
        mat.position.set(x, 0.03, -0.3);
        this.roomGroup.add(mat);
      });
      const gymBall = new THREE.Mesh(
        new THREE.SphereGeometry(0.48, 18, 16),
        new THREE.MeshStandardMaterial({ color: 0xe9c46a, roughness: 0.45 }),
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
      const counter = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 1.08, 0.95),
        new THREE.MeshStandardMaterial({ color: 0x7c5338, roughness: 0.72 }),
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

      const tableTop = new THREE.Mesh(
        new THREE.CylinderGeometry(0.78, 0.78, 0.08, 22),
        new THREE.MeshStandardMaterial({ color: 0xfff8ef, roughness: 0.45 }),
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
        new THREE.MeshStandardMaterial({ color: 0xe2c799, roughness: 0.9 }),
      );
      path.rotation.x = -Math.PI / 2;
      path.position.y = 0.02;
      this.roomGroup.add(path);

      const bench = new THREE.Mesh(
        new THREE.BoxGeometry(2.1, 0.46, 0.7),
        new THREE.MeshStandardMaterial({ color: 0xa67c52, roughness: 0.78 }),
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
      const cart = new THREE.Mesh(
        new THREE.BoxGeometry(2.5, 1.18, 1.1),
        new THREE.MeshStandardMaterial({ color: 0xe76f51, roughness: 0.65 }),
      );
      cart.position.set(0, 0.65, -2.2);
      cart.castShadow = true;
      this.roomGroup.add(cart);
      this.addCollider('gerobak_warung', 'Gerobak Warung', 0, -2.2, 2.55, 1.15);

      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(2.9, 0.14, 1.6),
        new THREE.MeshStandardMaterial({ color: 0xf4d35e, roughness: 0.75 }),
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
      new THREE.MeshStandardMaterial({ color: 0x8fcf8e, roughness: 0.92 }),
    );
    grass.rotation.x = -Math.PI / 2;
    grass.position.y = -0.05;
    grass.receiveShadow = true;
    this.drivingGroup.add(grass);

    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(10.5, 220),
      new THREE.MeshStandardMaterial({ color: 0x454952, roughness: 0.86 }),
    );
    road.rotation.x = -Math.PI / 2;
    road.position.y = 0.01;
    road.receiveShadow = true;
    this.drivingGroup.add(road);

    const curbMat = new THREE.MeshStandardMaterial({ color: 0xe6dccf, roughness: 0.82 });
    [-5.85, 5.85].forEach((cx) => {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.16, 220), curbMat);
      curb.position.set(cx, 0.06, 0);
      curb.receiveShadow = true;
      this.drivingGroup.add(curb);
    });

    const dashMat = new THREE.MeshStandardMaterial({ color: 0xfaf0ca, roughness: 0.65 });
    for (let i = 0; i < 18; i++) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 3.8), dashMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(0, 0.03, -90 + i * 11);
      this.drivingGroup.add(dash);
      this.roadLines.push(dash);
    }

    const bldgColors = [0xf6bd60, 0xf28482, 0x84a59d, 0xb5c9e2, 0xf5cac3];
    for (let i = 0; i < 14; i++) {
      const z = -95 + i * 15;
      [-1, 1].forEach((side) => {
        const propGroup = new THREE.Group();
        propGroup.position.set(side * (9.5 + (i % 2) * 1.4), 0, z);

        if (i % 2 === 0) {
          const h = 3.2 + ((i * 7) % 5) * 0.9;
          const bldg = new THREE.Mesh(
            new THREE.BoxGeometry(3.8, h, 4.2),
            new THREE.MeshStandardMaterial({
              color: bldgColors[(i + (side > 0 ? 2 : 0)) % bldgColors.length],
              roughness: 0.78,
            }),
          );
          bldg.position.y = h / 2;
          bldg.castShadow = true;
          bldg.receiveShadow = true;
          propGroup.add(bldg);

          const roof = new THREE.Mesh(
            new THREE.BoxGeometry(4.1, 0.3, 4.5),
            new THREE.MeshStandardMaterial({ color: 0xfff8ef, roughness: 0.7 }),
          );
          roof.position.y = h + 0.15;
          propGroup.add(roof);
        } else {
          propGroup.add(createClayTree(1.25));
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
      this.sunLight.intensity = 0.55;
      this.hemiLight.intensity = 0.62;
      this.indoorPointLight.intensity = isIndoor ? 1.55 : 0.45;
    } else if (isGolden) {
      _skyColor.setHex(0xf8cfb2);
      _fogColor.setHex(0xf8cfb2);
      _sunColor.setHex(0xffab66);
      _hemiSky.setHex(0xffd7b5);
      _hemiGround.setHex(0x8a6552);
      this.sunLight.intensity = 1.35;
      this.hemiLight.intensity = 0.88;
      this.indoorPointLight.intensity = isIndoor ? 0.95 : 0.25;
    } else {
      _skyColor.setHex(0xdff1fc);
      _fogColor.setHex(0xdff1fc);
      _sunColor.setHex(0xfff5de);
      _hemiSky.setHex(0xfff3e8);
      _hemiGround.setHex(0xb09882);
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

        _camPos.set(laneX * 0.65 + this.camAngleOffset * 2.2, 3.8, -6.9);
        _camLook.set(laneX * 0.8, 1.35, 6.5);
        this.camera.position.lerp(_camPos, 1 - Math.exp(-5 * dt));
        this.camera.lookAt(_camLook);
        const targetFov = 48 + (s.driving.speed / 120) * 11;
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
