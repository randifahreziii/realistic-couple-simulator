import {
  Ban,
  Check,
  Copy,
  Gem,
  Glasses,
  HeartHandshake,
  Lock,
  Pencil,
  Ribbon,
  Shield,
  Sliders,
  User,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { soundEngine } from '../audio/soundEngine';
import {
  HumanRig,
  animateHumanCharacter,
  createHumanCharacter,
  updateHumanStyle,
} from '../three/humanCharacter';
import {
  ACCESSORY_OPTIONS,
  AccessoryType,
  ActivityPath,
  CharacterConfig,
  HAIR_COLOR_PALETTE,
  PERSONALITY_LIST,
  PersonalityType,
  RoleType,
} from '../types/game';

interface CharacterCreatorProps {
  mode: 'solo' | 'online';
  initialConfig?: Partial<CharacterConfig>;
  myPairCode?: string;
  isPaired?: boolean;
  pairLoading?: boolean;
  pairError?: string | null;
  onPairWithCode?: (code: string) => void;
  onSaveProfile: (config: CharacterConfig) => void;
  onBackToAuth?: () => void;
}

function CharacterPreviewCanvas({
  role,
  personality,
  hairColor,
  accessory,
}: {
  role: RoleType;
  personality: PersonalityType;
  hairColor: string;
  accessory: AccessoryType;
}) {
  const mountRef = useRef<HTMLDivElement>(null);
  const rigRef = useRef<HumanRig | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const yawOffsetRef = useRef(0.18);
  const dragRef = useRef<{ active: boolean; lastX: number }>({ active: false, lastX: 0 });
  const [fallback, setFallback] = useState(false);

  const styleRef = useRef({ role, personality, hairColor, accessory });
  styleRef.current = { role, personality, hairColor, accessory };

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let pmrem: THREE.PMREMGenerator | null = null;
    let envRT: THREE.WebGLRenderTarget | null = null;
    let frame = 0;

    try {
      const w = el.clientWidth || 260;
      const h = el.clientHeight || 310;
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
      renderer.setSize(w, h);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.06;
      el.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      sceneRef.current = scene;

      pmrem = new THREE.PMREMGenerator(renderer);
      envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = envRT.texture;
      scene.environmentIntensity = 0.48;

      const cam = new THREE.PerspectiveCamera(34, w / h, 0.1, 20);
      cam.position.set(0, 1.18, 2.38);
      cam.lookAt(0, 1.04, 0);

      scene.add(new THREE.HemisphereLight(0xfff6f0, 0x9c8274, 1.05));
      const key = new THREE.DirectionalLight(0xfff8ee, 1.2);
      key.position.set(2.2, 3.8, 3.2);
      scene.add(key);

      const rim = new THREE.DirectionalLight(0xffe1eb, 0.6);
      rim.position.set(-2.5, 2.2, -2.5);
      scene.add(rim);

      const podium = new THREE.Mesh(
        new THREE.CylinderGeometry(0.56, 0.62, 0.06, 28),
        new THREE.MeshStandardMaterial({ color: 0xf7e3e7, roughness: 0.78 }),
      );
      podium.position.y = -0.03;
      scene.add(podium);

      const clock = new THREE.Clock();
      const tick = () => {
        frame = requestAnimationFrame(tick);
        const dt = Math.min(clock.getDelta(), 0.05);
        const t = clock.getElapsedTime();
        if (rigRef.current) {
          if (!dragRef.current.active) {
            yawOffsetRef.current += dt * 0.16;
          }
          rigRef.current.root.rotation.y = Math.sin(yawOffsetRef.current) * 0.45;
          animateHumanCharacter(rigRef.current, t, dt, 0, 'idle');
        }
        renderer?.render(scene, cam);
      };
      tick();

      const handleResize = () => {
        if (!el || !renderer) return;
        const nw = el.clientWidth || 260;
        const nh = el.clientHeight || 310;
        cam.aspect = nw / nh;
        cam.updateProjectionMatrix();
        renderer.setSize(nw, nh);
      };
      window.addEventListener('resize', handleResize);

      return () => {
        window.removeEventListener('resize', handleResize);
        cancelAnimationFrame(frame);
        envRT?.dispose();
        pmrem?.dispose();
        renderer?.dispose();
        if (renderer?.domElement.parentNode === el) {
          el.removeChild(renderer.domElement);
        }
      };
    } catch {
      setFallback(true);
    }
  }, []);

  // Rebuild rig when role changes, otherwise live-update style instantly
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (rigRef.current) {
      scene.remove(rigRef.current.root);
    }
    const rig = createHumanCharacter(role, personality, hairColor, accessory);
    rigRef.current = rig;
    scene.add(rig.root);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role]);

  useEffect(() => {
    if (!rigRef.current) return;
    updateHumanStyle(rigRef.current, role, personality, hairColor, accessory, false, 'idle');
  }, [role, personality, hairColor, accessory]);

  return (
    <div
      onPointerDown={(e) => {
        dragRef.current = { active: true, lastX: e.clientX };
      }}
      onPointerMove={(e) => {
        if (!dragRef.current.active) return;
        const dx = e.clientX - dragRef.current.lastX;
        dragRef.current.lastX = e.clientX;
        yawOffsetRef.current += dx * 0.015;
      }}
      onPointerUp={() => {
        dragRef.current.active = false;
      }}
      onPointerLeave={() => {
        dragRef.current.active = false;
      }}
      className="relative flex h-[230px] w-full cursor-grab items-center justify-center overflow-hidden rounded-3xl border-2 border-[#2D231E] bg-gradient-to-b from-[#FCEAEF] via-[#FFF6F2] to-[#F4E6DC] active:cursor-grabbing sm:h-full sm:min-h-[360px]"
    >
      {fallback ? (
        <div className="text-center text-xs font-bold text-[#6E5D53]">
          Pratinjau Karakter {role === 'cewek' ? 'Cewek' : 'Cowok'}
        </div>
      ) : (
        <div ref={mountRef} className="h-full w-full" />
      )}
      <div className="pointer-events-none absolute bottom-2.5 rounded-xl border border-[#2D231E]/20 bg-white/90 px-2.5 py-1 text-[10px] font-semibold text-[#6E5D53]">
        Geser untuk putar karakter
      </div>
    </div>
  );
}

export function CharacterCreator({
  mode,
  initialConfig,
  myPairCode,
  isPaired,
  pairLoading,
  pairError,
  onPairWithCode,
  onSaveProfile,
  onBackToAuth,
}: CharacterCreatorProps) {
  const [nickname, setNickname] = useState(initialConfig?.nickname || '');
  const [role, setRole] = useState<RoleType>(initialConfig?.role || 'cewek');
  const [activityPath, setActivityPath] = useState<ActivityPath>(
    initialConfig?.activityPath || 'kerja',
  );
  const [favoriteFood, setFavoriteFood] = useState(
    initialConfig?.favoriteFood || 'nasi goreng gila',
  );
  const [favoriteDrink, setFavoriteDrink] = useState(
    initialConfig?.favoriteDrink || 'matcha latte',
  );
  const [hairColor, setHairColor] = useState(initialConfig?.hairColor || HAIR_COLOR_PALETTE[0].hex);
  const [accessory, setAccessory] = useState<AccessoryType>(initialConfig?.accessory || 'none');
  const [personality, setPersonality] = useState<PersonalityType>(
    initialConfig?.personality || 'bucin',
  );
  const [jealousyLevel, setJealousyLevel] = useState(initialConfig?.jealousyLevel ?? 55);
  const [possessiveLevel, setPossessiveLevel] = useState(initialConfig?.possessiveLevel ?? 45);
  const [noOppositeSexFriends, setNoOppositeSexFriends] = useState(
    initialConfig?.noOppositeSexFriends ?? false,
  );
  const [protectiveLevel, setProtectiveLevel] = useState(initialConfig?.protectiveLevel ?? 75);

  const [partnerCodeInput, setPartnerCodeInput] = useState('');
  const [copied, setCopied] = useState(false);
  const [formError, setFormError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    soundEngine.playClick();
    if (!nickname.trim()) {
      setFormError('Isi nama panggilan dulu ya biar ayang gampang manggil.');
      return;
    }
    if (!favoriteFood.trim() || !favoriteDrink.trim()) {
      setFormError('Ketik makanan dan minuman kesukaanmu dulu ya!');
      return;
    }
    setFormError('');
    onSaveProfile({
      nickname: nickname.trim(),
      role,
      activityPath,
      favoriteFood: favoriteFood.trim(),
      favoriteDrink: favoriteDrink.trim(),
      personality,
      hairColor,
      accessory,
      jealousyLevel,
      possessiveLevel,
      noOppositeSexFriends,
      protectiveLevel,
    });
  };

  const handleCopyCode = () => {
    if (!myPairCode) return;
    soundEngine.playClick();
    navigator.clipboard?.writeText(myPairCode).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const accessoryIconMap = {
    none: Ban,
    pita: Ribbon,
    kacamata: Glasses,
    anting: Gem,
  } as const;

  return (
    <div className="flex h-[100dvh] w-screen items-center justify-center overflow-y-auto bg-gradient-to-b from-[#FCEAEF] via-[#FFF9F4] to-[#F6E6DC] p-2.5 sm:p-5">
      <form
        onSubmit={handleSubmit}
        className="clay-card clay-scroll my-auto max-h-[95dvh] w-full max-w-4xl overflow-y-auto rounded-3xl p-4 sm:p-6"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#2D231E]/15 pb-3">
          <div>
            <h2 className="font-display text-xl font-bold text-[#2D231E] sm:text-2xl">
              Tell us about yourself ♡
            </h2>
            <p className="text-xs text-[#6E5D53]">
              Atur karakter, rambut, aksesoris, dan kepribadianmu dengan bebas sebelum mulai.
            </p>
          </div>
          {onBackToAuth && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onBackToAuth();
              }}
              className="rounded-xl border border-[#2D231E] bg-[#F6EFE4] px-3 py-1.5 text-xs font-semibold text-[#2D231E] hover:bg-[#ebdcca]"
            >
              Keluar
            </button>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-12">
          {/* Kiri: Pratinjau 3D Karakter Langsung */}
          <div className="sm:col-span-5">
            <CharacterPreviewCanvas
              role={role}
              personality={personality}
              hairColor={hairColor}
              accessory={accessory}
            />
          </div>

          {/* Kanan: Pengaturan Bebas Ketik, Warna Rambut, Aksesoris, Sifat */}
          <div className="space-y-4 sm:col-span-7">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-[#2D231E]">
                  <User className="h-3.5 w-3.5 text-[#E85D4A]" />
                  Nama Panggilan
                </label>
                <input
                  type="text"
                  maxLength={28}
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="Misal: Bella atau Dika"
                  className="w-full rounded-xl border-2 border-[#2D231E] bg-white px-3.5 py-2 text-sm font-medium outline-none focus:border-[#E85D4A]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#2D231E]">
                  Peran Karakter
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['cowok', 'cewek'] as RoleType[]).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setRole(r);
                      }}
                      className={`rounded-xl border-2 border-[#2D231E] py-2 text-xs font-bold transition-colors ${
                        role === r
                          ? 'bg-[#E85D4A] text-white'
                          : 'bg-[#F6EFE4] text-[#2D231E] hover:bg-[#ece1d0]'
                      }`}
                    >
                      {r === 'cowok' ? 'Cowok' : 'Cewek'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Warna Rambut */}
            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#2D231E]">
                Warna Rambut:
              </label>
              <div className="flex flex-wrap items-center gap-2.5">
                {HAIR_COLOR_PALETTE.map((c) => {
                  const selected = hairColor.toLowerCase() === c.hex.toLowerCase();
                  return (
                    <button
                      key={c.id}
                      type="button"
                      title={c.label}
                      onClick={() => {
                        soundEngine.playClick();
                        setHairColor(c.hex);
                      }}
                      className={`h-8 w-8 rounded-full border-2 transition-transform ${
                        selected
                          ? 'scale-110 border-[#2D231E] ring-2 ring-[#E85D4A] ring-offset-2'
                          : 'border-[#2D231E]/50 hover:scale-105'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  );
                })}
              </div>
            </div>

            {/* Aksesoris */}
            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#2D231E]">
                Aksesoris:
              </label>
              <div className="grid grid-cols-4 gap-2">
                {ACCESSORY_OPTIONS.map((opt) => {
                  const Icon = accessoryIconMap[opt.id];
                  const active = accessory === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setAccessory(opt.id);
                      }}
                      className={`flex flex-col items-center gap-1 rounded-2xl border-2 px-2 py-2 text-[11px] font-bold transition-colors ${
                        active
                          ? 'border-[#E85D4A] bg-[#FFE6EC] text-[#2D231E]'
                          : 'border-[#2D231E]/35 bg-[#FFFBF4] text-[#6E5D53] hover:bg-[#F6EFE4]'
                      }`}
                    >
                      <Icon className={`h-4 w-4 ${active ? 'text-[#E85D4A]' : ''}`} />
                      <span className="truncate">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Makanan & Minuman Kesukaan (Bebas Ketik Tanpa Pilihan Terbatas) */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#2D231E]">
                  Makanan kesukaan kamu?
                </label>
                <div className="relative flex items-center">
                  <input
                    type="text"
                    maxLength={42}
                    value={favoriteFood}
                    onChange={(e) => setFavoriteFood(e.target.value)}
                    placeholder="Contoh: nasi goreng gila, seblak"
                    className="w-full rounded-xl border-2 border-[#2D231E] bg-white py-2 pl-3 pr-8 text-xs font-semibold outline-none focus:border-[#E85D4A]"
                  />
                  <Pencil className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-[#6E5D53]" />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#2D231E]">
                  Minuman kesukaan kamu?
                </label>
                <div className="relative flex items-center">
                  <input
                    type="text"
                    maxLength={42}
                    value={favoriteDrink}
                    onChange={(e) => setFavoriteDrink(e.target.value)}
                    placeholder="Contoh: matcha latte, es kopi susu"
                    className="w-full rounded-xl border-2 border-[#2D231E] bg-white py-2 pl-3 pr-8 text-xs font-semibold outline-none focus:border-[#E85D4A]"
                  />
                  <Pencil className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-[#6E5D53]" />
                </div>
              </div>
            </div>

            {/* Jalur Aktivitas */}
            <div>
              <label className="mb-1 block text-xs font-bold text-[#2D231E]">
                Jalur Aktivitas Harian
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setActivityPath('kerja');
                  }}
                  className={`rounded-2xl border-2 border-[#2D231E] p-2.5 text-left transition-colors ${
                    activityPath === 'kerja'
                      ? 'bg-[#3D9970] text-white'
                      : 'bg-[#F6EFE4] text-[#2D231E]'
                  }`}
                >
                  <div className="text-xs font-bold">Jalur Kerja</div>
                  <div className="mt-0.5 text-[10px] opacity-85">
                    Kerja pagi–sore buat nambah uang pribadi & tabungan.
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setActivityPath('santai');
                  }}
                  className={`rounded-2xl border-2 border-[#2D231E] p-2.5 text-left transition-colors ${
                    activityPath === 'santai'
                      ? 'bg-[#E59F24] text-[#2D231E]'
                      : 'bg-[#F6EFE4] text-[#2D231E]'
                  }`}
                >
                  <div className="text-xs font-bold">Santai / Me-Time</div>
                  <div className="mt-0.5 text-[10px] opacity-85">
                    Pilates, yoga, lari taman, atau nongkrong di kafe.
                  </div>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Kepribadian Dasar */}
        <div className="mt-4">
          <label className="mb-1.5 block text-xs font-bold text-[#2D231E]">
            Kepribadian Dasar (Membentuk Warna Baju & Gaya Bicara)
          </label>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {PERSONALITY_LIST.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setPersonality(item.id);
                }}
                className={`flex items-start gap-2 rounded-2xl border-2 border-[#2D231E] p-2.5 text-left transition-colors ${
                  personality === item.id
                    ? 'bg-[#FFE7DF]'
                    : 'bg-[#F6EFE4] hover:bg-[#efe4d2]'
                }`}
              >
                <span
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded-full border border-[#2D231E]"
                  style={{ backgroundColor: item.outfitColor }}
                />
                <div>
                  <div className="text-xs font-bold text-[#2D231E]">{item.label}</div>
                  <div className="text-[10px] leading-snug text-[#6E5D53]">{item.shortDesc}</div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Pengaturan Sifat Terhadap Pasangan */}
        <div className="clay-card-soft mt-4 rounded-2xl p-3.5">
          <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-[#2D231E]">
            <Sliders className="h-4 w-4 text-[#E85D4A]" />
            Pengaturan Sifat Terhadap Pasangan
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <div className="flex justify-between text-xs font-semibold">
                <span>Cemburuan</span>
                <span className="tabular-nums font-bold text-[#E85D4A]">{jealousyLevel}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={jealousyLevel}
                onChange={(e) => setJealousyLevel(Number(e.target.value))}
                className="mt-1 w-full accent-[#E85D4A]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold">
                <span>Posesif</span>
                <span className="tabular-nums font-bold text-[#E85D4A]">{possessiveLevel}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={possessiveLevel}
                onChange={(e) => setPossessiveLevel(Number(e.target.value))}
                className="mt-1 w-full accent-[#E85D4A]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold">
                <span className="flex items-center gap-1">
                  <Shield className="h-3.5 w-3.5 text-[#3D9970]" />
                  Protektif
                </span>
                <span className="tabular-nums font-bold text-[#3D9970]">{protectiveLevel}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={protectiveLevel}
                onChange={(e) => setProtectiveLevel(Number(e.target.value))}
                className="mt-1 w-full accent-[#3D9970]"
              />
            </div>
          </div>

          <label className="mt-2.5 flex cursor-pointer items-center gap-2 text-xs font-medium text-[#2D231E]">
            <input
              type="checkbox"
              checked={noOppositeSexFriends}
              onChange={(e) => {
                soundEngine.playClick();
                setNoOppositeSexFriends(e.target.checked);
              }}
              className="h-4 w-4 accent-[#E85D4A]"
            />
            <span>Aturan: Nggak boleh jalan bareng teman lawan jenis</span>
          </label>
        </div>

        {/* Ikatan Pasangan Eksklusif (Mode Online) */}
        {mode === 'online' && myPairCode && (
          <div className="clay-card-soft mt-4 rounded-2xl p-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#2D231E]">
                {isPaired ? (
                  <Lock className="h-4 w-4 text-[#3D9970]" />
                ) : (
                  <HeartHandshake className="h-4 w-4 text-[#E85D4A]" />
                )}
                Ikatan Pasangan Eksklusif (Sinkron 2 HP)
              </div>
              {isPaired && (
                <span className="text-[11px] font-bold text-[#3D9970]">
                  Sudah Terikat Permanen
                </span>
              )}
            </div>

            <div className="mt-2 flex items-center justify-between rounded-xl border border-[#2D231E] bg-white px-3 py-2">
              <div>
                <div className="text-[10px] text-[#6E5D53]">Kode Pasangan Kamu</div>
                <div className="font-mono text-base font-bold tracking-wider text-[#2D231E]">
                  {myPairCode}
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopyCode}
                className="flex items-center gap-1 rounded-lg border border-[#2D231E] bg-[#F6EFE4] px-2.5 py-1.5 text-xs font-bold hover:bg-[#e8dcc7]"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[#3D9970]" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Tersalin' : 'Salin'}
              </button>
            </div>

            {!isPaired && onPairWithCode && (
              <div className="mt-2.5">
                <label className="mb-1 block text-[11px] font-semibold text-[#6E5D53]">
                  Masukkan Kode Pasangan dari HP pacarmu untuk langsung terhubung:
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={12}
                    value={partnerCodeInput}
                    onChange={(e) => setPartnerCodeInput(e.target.value.toUpperCase())}
                    placeholder="CONTOH: ABCD1234"
                    className="flex-1 rounded-xl border-2 border-[#2D231E] bg-white px-3 py-2 font-mono text-xs font-bold uppercase outline-none focus:border-[#E85D4A]"
                  />
                  <button
                    type="button"
                    disabled={pairLoading || !partnerCodeInput.trim()}
                    onClick={() => {
                      soundEngine.playClick();
                      onPairWithCode(partnerCodeInput);
                    }}
                    className="clay-btn rounded-xl bg-[#3D9970] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
                  >
                    {pairLoading ? 'Menghubungkan...' : 'Hubungkan'}
                  </button>
                </div>
              </div>
            )}

            {pairError && (
              <div className="mt-2 text-xs font-semibold text-[#E85D4A]">{pairError}</div>
            )}
          </div>
        )}

        {formError && (
          <div className="mt-3 rounded-xl border border-[#E85D4A] bg-[#FDECE9] px-3 py-2 text-xs font-semibold text-[#A33022]">
            {formError}
          </div>
        )}

        <button
          type="submit"
          className="clay-btn mt-5 w-full rounded-2xl bg-[#E98A9F] py-3 text-sm font-bold text-white hover:bg-[#de748b]"
        >
          {mode === 'online'
            ? isPaired
              ? 'Lanjut Masuk ke Dunia Pasangan'
              : 'Simpan Profil & Sambungkan Pasangan'
            : 'Lanjut Mulai Simulasi'}
        </button>
      </form>
    </div>
  );
}
