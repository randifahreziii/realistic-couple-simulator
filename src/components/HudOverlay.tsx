import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarHeart,
  Car,
  Hand,
  Heart,
  Home,
  Lock,
  MessageCircle,
  Settings,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import {
  CITY_MAP_LOCATIONS,
  CharacterPose,
  CoupleEvent,
  CoupleRoomState,
  DATE_DESTINATION_OPTIONS,
  DateDestinationOption,
  DrivingSession,
  FurnitureBumpEvent,
  HOUSING_CATALOG,
  HousingTier,
  LOCATION_LABELS,
  MemberState,
  NearbyInteractable,
  SceneLocationId,
  ThoughtBubble,
  TimePriority,
  VEHICLE_CATALOG,
  VehicleTier,
  ViralSpot,
  formatGameClock,
  formatRupiah,
} from '../types/game';
import { PhoneTab } from './PhoneModal';
import { VirtualJoystick } from './VirtualJoystick';

export interface ActivePromptCard {
  id: string;
  kind: 'pickup' | 'forgot' | 'evening' | 'out_choice';
  title: string;
  detail: string;
  itemName?: string;
}

interface HudOverlayProps {
  player: MemberState;
  partner: MemberState | null;
  room: CoupleRoomState;
  pose: CharacterPose;
  driving: DrivingSession;
  bubbles: ThoughtBubble[];
  pendingEvents: CoupleEvent[];
  activePrompt: ActivePromptCard | null;
  nearbyInteractable: NearbyInteractable | null;
  bumpEvent: FurnitureBumpEvent | null;
  viralSpot: ViralSpot | null;
  navTarget: SceneLocationId | null;
  muted: boolean;
  onToggleMute: () => void;
  onOpenSettings: () => void;
  onOpenCityMap: () => void;
  onOpenPhone: (tab: PhoneTab) => void;
  onJoystickMove: (x: number, y: number) => void;
  onTriggerSpatialAction: (id: NearbyInteractable['id']) => void;
  onStandUp: () => void;
  onReportBump: (bump: FurnitureBumpEvent) => void;
  onDismissBump: () => void;
  onAcceptViralSpot: (spot: ViralSpot) => void;
  onDismissViralSpot: () => void;
  onSelectDateDestination: (opt: DateDestinationOption) => void;
  onResolvePrompt: (choice: string) => void;
  onResolveIncomingEvent: (
    event: CoupleEvent,
    resolution: 'accept' | 'decline' | 'driver' | 'antar_barang' | 'marah',
  ) => void;
  onDriveInput: (input: {
    gas?: boolean;
    brake?: boolean;
    left?: boolean;
    right?: boolean;
    horn?: boolean;
  }) => void;
  onPitStopChoice: (choice: 'mampir' | 'lanjut') => void;
  onUpgradeVehicle: (tier: VehicleTier) => void;
  onSelectHousing: (tier: HousingTier, liveTogether: boolean, priority: TimePriority) => void;
}

export function HudOverlay({
  player,
  partner,
  room,
  pose,
  driving,
  bubbles,
  pendingEvents,
  activePrompt,
  nearbyInteractable,
  bumpEvent,
  viralSpot,
  navTarget,
  muted,
  onToggleMute,
  onOpenSettings,
  onOpenCityMap,
  onOpenPhone,
  onJoystickMove,
  onTriggerSpatialAction,
  onStandUp,
  onReportBump,
  onDismissBump,
  onAcceptViralSpot,
  onDismissViralSpot,
  onSelectDateDestination,
  onResolvePrompt,
  onResolveIncomingEvent,
  onDriveInput,
  onPitStopChoice,
  onUpgradeVehicle,
  onSelectHousing,
}: HudOverlayProps) {
  const [subDrawer, setSubDrawer] = useState<'none' | 'kendaraan' | 'hunian'>('none');

  const partnerName = partner?.nickname || 'Ayang';
  const partnerPinLoc: SceneLocationId = !partner
    ? 'rumah_pasangan'
    : room.livingTogether && partner.location === 'rumah'
      ? 'rumah'
      : partner.location === 'rumah'
        ? 'rumah_pasangan'
        : partner.location;

  const currentLocId = driving.active ? driving.destination : player.location;
  const playerMapNode =
    CITY_MAP_LOCATIONS.find((l) => l.id === currentLocId) || CITY_MAP_LOCATIONS[0];
  const partnerMapNode =
    CITY_MAP_LOCATIONS.find((l) => l.id === partnerPinLoc) || CITY_MAP_LOCATIONS[1];
  const navNode = navTarget ? CITY_MAP_LOCATIONS.find((l) => l.id === navTarget) : null;

  const isLivingUnlocked = room.romanticLevel >= 80;
  const maxVehicleSpeed = VEHICLE_CATALOG[player.vehicleTier].maxSpeed;
  const speedRatio = Math.min(1, driving.speed / maxVehicleSpeed);

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-2.5 sm:p-3.5">
      {/* BARIS ATAS: Mini-Map Radar Ringkas (Kiri) + Push Banner Tempat Viral (Tengah) + Hari/Dompet (Kanan) */}
      <div className="flex items-start justify-between gap-2">
        {/* Pojok Kiri Atas: Radar Mini-Map Kecil */}
        <div className="flex flex-col items-start gap-1">
          <button
            type="button"
            title="Buka Peta Kota"
            onClick={() => {
              soundEngine.playClick();
              onOpenCityMap();
            }}
            className="pointer-events-auto relative h-20 w-20 overflow-hidden rounded-full border-2 border-[#2D231E] bg-[#E8F1DF] shadow-[0_3px_0_#2D231E] transition-transform hover:scale-105 active:scale-95 sm:h-24 sm:w-24"
          >
            <svg viewBox="0 0 100 100" className="h-full w-full">
              <path
                d="M 18 72 L 54 50 L 76 66 M 54 50 L 50 22 L 78 24 M 24 28 L 50 22 M 18 72 L 34 76 L 54 50"
                stroke="#C9BEA8"
                strokeWidth="7"
                strokeLinecap="round"
                fill="none"
              />
              {(driving.active || navNode) && (
                <line
                  x1={playerMapNode.x}
                  y1={playerMapNode.y}
                  x2={(navNode || playerMapNode).x}
                  y2={(navNode || playerMapNode).y}
                  stroke="#E85D4A"
                  strokeWidth="4.5"
                  strokeDasharray="5 4"
                />
              )}
              {CITY_MAP_LOCATIONS.map((loc) => (
                <circle key={loc.id} cx={loc.x} cy={loc.y} r="4.5" fill="#6E5D53" />
              ))}
              <circle cx={partnerMapNode.x} cy={partnerMapNode.y} r="7.5" fill="#E85D4A" />
              <circle cx={playerMapNode.x} cy={playerMapNode.y} r="7.5" fill="#3D9970" />
            </svg>
          </button>
          <div className="rounded-lg border border-[#2D231E]/60 bg-[#FFFBF4]/95 px-2 py-0.5 text-[10px] font-bold text-[#2D231E]">
            {driving.active
              ? `${driving.destinationLabel} · Bensin ${Math.round(driving.fuel)}%`
              : LOCATION_LABELS[player.location]}
          </div>
        </div>

        {/* Tengah Atas: Push-Notification Banner Tempat Viral Hari Ini (Setiap 3 Hari) */}
        {viralSpot && !driving.active && (
          <div className="pointer-events-auto clay-card hidden max-w-[300px] items-center gap-2.5 rounded-2xl bg-[#FFFDFB] p-2.5 sm:flex">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#FFE3EA] text-[#D95C78]">
              <Heart className="h-5 w-5 fill-[#D95C78]" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2 text-[10px]">
                <span className="font-bold text-[#2D231E]">Tempat Viral Hari Ini! ✨</span>
                <span className="text-[#6E5D53]">now</span>
              </div>
              <div className="truncate text-[11px] font-bold text-[#D95C78]">{viralSpot.name}</div>
              <div className="truncate text-[10px] text-[#6E5D53]">{viralSpot.subtitle}</div>
            </div>
            <div className="flex flex-col items-end gap-1">
              <button
                type="button"
                onClick={onDismissViralSpot}
                className="text-[10px] font-bold text-[#6E5D53]"
              >
                ×
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playRomanticChime();
                  onAcceptViralSpot(viralSpot);
                }}
                className="rounded-xl border border-[#2D231E] bg-[#F7B6C4] px-2.5 py-1 text-[10px] font-bold text-[#2D231E] hover:bg-[#f29eb0]"
              >
                Ajak?
              </button>
            </div>
          </div>
        )}

        {/* Pojok Kanan Atas: Status Hari/Jam, Dompet & Bar Kecil */}
        <div className="flex flex-col items-end gap-1.5">
          <div className="pointer-events-auto flex items-center gap-1.5">
            <div className="clay-card rounded-xl px-2.5 py-1 text-[11px] font-bold text-[#2D231E]">
              <span className="tabular-nums">
                Hari {room.dayCount}, {formatGameClock(room.gameHour)}
              </span>
            </div>
            <button
              type="button"
              title={muted ? 'Aktifkan Suara' : 'Bisukan Suara'}
              onClick={() => {
                soundEngine.unlock();
                onToggleMute();
              }}
              className="rounded-xl border-2 border-[#2D231E] bg-[#FFFBF4] p-1.5 shadow-[0_2px_0_#2D231E] hover:bg-[#ebdcca]"
            >
              {muted ? (
                <VolumeX className="h-3.5 w-3.5 text-[#E85D4A]" />
              ) : (
                <Volume2 className="h-3.5 w-3.5 text-[#3D9970]" />
              )}
            </button>
            <button
              type="button"
              title="Pengaturan Grafik & Audio"
              onClick={() => {
                soundEngine.playClick();
                onOpenSettings();
              }}
              className="rounded-xl border-2 border-[#2D231E] bg-[#FFFBF4] p-1.5 shadow-[0_2px_0_#2D231E] hover:bg-[#ebdcca]"
            >
              <Settings className="h-3.5 w-3.5 text-[#2D231E]" />
            </button>
          </div>

          <div className="pointer-events-auto clay-card w-[168px] rounded-2xl px-2.5 py-2 sm:w-[190px]">
            <div className="flex items-center justify-between text-[11px] font-bold">
              <span className="tabular-nums text-[#2D231E]">
                {formatRupiah(player.personalMoney)}
              </span>
              <span className="tabular-nums text-[10px] text-[#3D9970]">
                +{formatRupiah(room.sharedSavings)}
              </span>
            </div>

            <div className="mt-1.5 grid grid-cols-2 gap-1.5">
              <div>
                <div className="flex items-center justify-between text-[9px] font-bold text-[#E85D4A]">
                  <span className="flex items-center gap-0.5">
                    <Heart className="h-2.5 w-2.5 fill-[#E85D4A]" /> Cinta
                  </span>
                  <span className="tabular-nums">{Math.round(room.romanticLevel)}%</span>
                </div>
                <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full border border-[#2D231E]/60 bg-[#F6EFE4]">
                  <div
                    className="h-full bg-[#E85D4A] transition-all duration-300"
                    style={{ width: `${Math.max(0, Math.min(100, room.romanticLevel))}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-[9px] font-bold text-[#3D9970]">
                  <span className="flex items-center gap-0.5">
                    <MessageCircle className="h-2.5 w-2.5" /> Kom
                  </span>
                  <span className="tabular-nums">{Math.round(room.communicationLevel)}%</span>
                </div>
                <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full border border-[#2D231E]/60 bg-[#F6EFE4]">
                  <div
                    className="h-full bg-[#3D9970] transition-all duration-300"
                    style={{ width: `${Math.max(0, Math.min(100, room.communicationLevel))}%` }}
                  />
                </div>
              </div>
            </div>

            {partner?.isNgambek && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onOpenPhone('bujuk');
                }}
                className="mt-1.5 w-full rounded-lg border border-[#E85D4A] bg-[#FFE7DF] py-0.5 text-[9px] font-bold text-[#A33022]"
              >
                {partnerName} Lagi Bete · Bujuk
              </button>
            )}
          </div>

          {/* Mobile Push Banner Tempat Viral */}
          {viralSpot && !driving.active && (
            <div className="pointer-events-auto clay-card w-[205px] rounded-2xl bg-[#FFFDFB] p-2.5 sm:hidden">
              <div className="flex items-start justify-between gap-1">
                <div className="text-[10px] font-bold text-[#D95C78]">
                  Tempat Viral Hari Ini! ✨
                </div>
                <button
                  type="button"
                  onClick={onDismissViralSpot}
                  className="text-[10px] font-bold text-[#6E5D53]"
                >
                  ×
                </button>
              </div>
              <div className="mt-0.5 text-[11px] font-bold text-[#2D231E]">{viralSpot.name}</div>
              <div className="text-[10px] text-[#6E5D53]">{viralSpot.subtitle}</div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playRomanticChime();
                  onAcceptViralSpot(viralSpot);
                }}
                className="clay-btn mt-1.5 w-full rounded-xl bg-[#F4A6B8] py-1 text-[11px] font-bold text-[#2D231E]"
              >
                Ajak?
              </button>
            </div>
          )}

          {/* Panel Pilihan Tujuan Saat Motoran Date ("Mau kemana nih?") */}
          {driving.active && driving.together && !driving.dateChoiceMade && (
            <div className="pointer-events-auto clay-card w-[172px] rounded-2xl p-2.5 sm:w-[190px]">
              <div className="mb-2 text-center text-[11px] font-extrabold text-[#1F2937]">
                Pilih Destinasi Date:
              </div>
              <div className="flex flex-col gap-1.5">
                {DATE_DESTINATION_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playPop();
                      onSelectDateDestination(opt);
                    }}
                    className="rounded-xl border-2 border-[#2D231E] bg-[#F4EFE6] px-3 py-1.5 text-center text-xs font-extrabold text-[#1F2937] shadow-[0_2px_0_#2D231E] transition-colors hover:border-[#D95C78] hover:bg-[#FCE2E8] active:bg-[#F7B6C4]"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Prompt Harian / Request Pasangan */}
          {!driving.active && activePrompt && (
            <div className="pointer-events-auto clay-card w-[210px] rounded-2xl p-2.5">
              <div className="text-[11px] font-bold text-[#E85D4A]">{activePrompt.title}</div>
              <p className="mt-0.5 text-[10px] leading-snug text-[#2D231E]">
                {activePrompt.detail}
              </p>

              {activePrompt.kind === 'pickup' && (
                <div className="mt-2 flex flex-col gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onResolvePrompt('jemput');
                    }}
                    className="clay-btn rounded-xl bg-[#3D9970] py-1 text-[10px] font-bold text-white"
                  >
                    Luangin Waktu Jemput
                  </button>
                  {player.protectiveLevel > 70 && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        onResolvePrompt('driver');
                      }}
                      className="clay-btn rounded-xl bg-[#E59F24] py-1 text-[10px] font-bold text-[#2D231E]"
                    >
                      Kirim Driver Pribadi
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onResolvePrompt('tolak');
                    }}
                    className="rounded-xl border border-[#2D231E] bg-[#F6EFE4] py-1 text-[10px] font-bold"
                  >
                    Lagi Nggak Bisa
                  </button>
                </div>
              )}

              {activePrompt.kind === 'forgot' && (
                <div className="mt-2 flex gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onResolvePrompt('anterin');
                    }}
                    className="clay-btn flex-1 rounded-xl bg-[#3D9970] py-1 text-[10px] font-bold text-white"
                  >
                    Anterin
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onResolvePrompt('marah');
                    }}
                    className="clay-btn flex-1 rounded-xl bg-[#E85D4A] py-1 text-[10px] font-bold text-white"
                  >
                    Ngomel
                  </button>
                </div>
              )}

              {activePrompt.kind === 'evening' && (
                <div className="mt-2 flex flex-col gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onResolvePrompt('date');
                    }}
                    className="clay-btn rounded-xl bg-[#E85D4A] py-1 text-[10px] font-bold text-white"
                  >
                    Janjian Nge-date
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onResolvePrompt('istirahat');
                    }}
                    className="rounded-xl border border-[#2D231E] bg-[#F6EFE4] py-1 text-[10px] font-bold"
                  >
                    Istirahat di Rumah
                  </button>
                </div>
              )}
            </div>
          )}

          {!driving.active &&
            pendingEvents.slice(0, 1).map((ev) => (
            <div
              key={ev.id}
              className="pointer-events-auto clay-card w-[210px] rounded-2xl p-2.5"
            >
              <div className="text-[11px] font-bold text-[#E85D4A]">{ev.title}</div>
              <p className="mt-0.5 text-[10px] leading-snug text-[#2D231E]">{ev.detail}</p>
              <div className="mt-2 flex gap-1">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onResolveIncomingEvent(ev, 'accept');
                  }}
                  className="clay-btn flex-1 rounded-xl bg-[#3D9970] py-1 text-[10px] font-bold text-white"
                >
                  Terima
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onResolveIncomingEvent(ev, 'decline');
                  }}
                  className="rounded-xl border border-[#2D231E] bg-[#F6EFE4] px-2.5 py-1 text-[10px] font-bold"
                >
                  Nanti
                </button>
              </div>
            </div>
            ))}
        </div>
      </div>

      {/* TENGAH: Pop-up "Infokan ke ayangg ♡" saat Nabrak Furnitur + Balon Chat */}
      <div className="pointer-events-none mx-auto flex w-full max-w-md flex-col items-center gap-2 px-2">
        {bumpEvent && !driving.active && (
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                soundEngine.playPop();
                onReportBump(bumpEvent);
              }}
              className="clay-btn flex items-center gap-2 rounded-2xl bg-white px-3.5 py-2 text-xs font-bold text-[#2D231E] hover:bg-[#FFF0F3]"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#E85D4A] text-white">
                <AlertCircle className="h-3.5 w-3.5" />
              </span>
              <span>Infokan ke ayangg ♡</span>
            </button>
            <button
              type="button"
              onClick={onDismissBump}
              className="rounded-full border border-[#2D231E]/40 bg-white/90 px-2 py-1 text-[10px] font-bold text-[#6E5D53]"
            >
              ×
            </button>
          </div>
        )}

        {bubbles.slice(-2).map((b) => (
          <div
            key={b.id}
            className={`rounded-2xl border-2 border-[#2D231E] px-3 py-1.5 text-center text-xs font-semibold shadow-[0_3px_0_#2D231E] ${
              b.tone === 'ngambek'
                ? 'bg-[#FFE3DC] text-[#8F2417]'
                : b.tone === 'love'
                  ? 'bg-[#FFF0F3] text-[#2D231E]'
                  : b.tone === 'alert'
                    ? 'bg-[#FFF3CC] text-[#2D231E]'
                    : 'bg-[#FFFBF4] text-[#2D231E]'
            }`}
          >
            <span className="font-bold text-[#E85D4A]">{b.name}: </span>
            {b.text}
          </div>
        ))}
      </div>

      {/* BAWAH: Kontrol Mengemudi (Belok Kiri/Kanan, Gas/Rem, Speedometer) ATAU Joystick Free-Roam */}
      <div className="pointer-events-none w-full">
        {driving.active ? (
          <div className="pointer-events-auto mx-auto max-w-3xl space-y-2">
            {driving.pitStopTriggered !== 'none' && !driving.pitStopResolved && (
              <div className="clay-card mx-auto flex max-w-md flex-col items-center gap-2 rounded-2xl bg-[#FFF7E6] p-3 text-center">
                <div className="text-xs font-bold text-[#E85D4A]">
                  {driving.pitStopTriggered === 'warung'
                    ? 'Ada Warung Jajanan Pinggir Jalan yang Wangi Banget!'
                    : 'Bensin Mulai Menipis — Ada SPBU di Depan!'}
                </div>
                <div className="flex w-full gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playCoin();
                      onPitStopChoice('mampir');
                    }}
                    className="clay-btn flex-1 rounded-xl bg-[#3D9970] py-2 text-xs font-bold text-white"
                  >
                    {driving.pitStopTriggered === 'warung'
                      ? 'Mampir Jajan (Rp 20rb)'
                      : 'Isi Bensin (Rp 30rb)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onPitStopChoice('lanjut');
                    }}
                    className="rounded-xl border-2 border-[#2D231E] bg-white px-4 py-2 text-xs font-bold"
                  >
                    Lanjut
                  </button>
                </div>
              </div>
            )}

            <div className="flex items-end justify-between gap-2 sm:gap-3">
              {/* Kiri Bawah: Tombol Belok Kiri / Kanan */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Belok Kiri"
                  onPointerDown={() => onDriveInput({ left: true })}
                  onPointerUp={() => onDriveInput({ left: false })}
                  onPointerLeave={() => onDriveInput({ left: false })}
                  onPointerCancel={() => onDriveInput({ left: false })}
                  className="clay-btn flex h-13 w-13 touch-none select-none items-center justify-center rounded-full bg-[#2D231E] text-white hover:bg-[#42352E] sm:h-14 sm:w-14"
                >
                  <ArrowLeft className="h-6 w-6" />
                </button>
                <button
                  type="button"
                  aria-label="Belok Kanan"
                  onPointerDown={() => onDriveInput({ right: true })}
                  onPointerUp={() => onDriveInput({ right: false })}
                  onPointerLeave={() => onDriveInput({ right: false })}
                  onPointerCancel={() => onDriveInput({ right: false })}
                  className="clay-btn flex h-13 w-13 touch-none select-none items-center justify-center rounded-full bg-[#2D231E] text-white hover:bg-[#42352E] sm:h-14 sm:w-14"
                >
                  <ArrowRight className="h-6 w-6" />
                </button>
              </div>

              {/* Tengah Bawah: Info Rute Ringkas + Klakson */}
              <div className="clay-card flex max-w-[230px] flex-1 items-center gap-2 rounded-2xl px-2.5 py-2 sm:max-w-[280px]">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between text-[10px] font-bold">
                    <span className="truncate text-[#2D231E]">
                      {driving.destinationLabel}
                      {driving.together ? ` · ${partnerName}` : ''}
                    </span>
                    <span className="ml-1 tabular-nums text-[#3D9970]">
                      {Math.min(100, Math.round(driving.progress))}%
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full border border-[#2D231E] bg-[#F6EFE4]">
                    <div
                      className="h-full bg-[#3D9970] transition-all duration-150"
                      style={{ width: `${Math.min(100, driving.progress)}%` }}
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDriveInput({ horn: true })}
                  className="clay-btn shrink-0 rounded-xl bg-[#E59F24] px-2.5 py-1.5 text-[11px] font-extrabold text-[#2D231E]"
                >
                  Tin!
                </button>
              </div>

              {/* Kanan Bawah: Tombol REM & GAS + Speedometer Bulat */}
              <div className="flex items-end gap-2">
                <button
                  type="button"
                  onPointerDown={() => onDriveInput({ brake: true })}
                  onPointerUp={() => onDriveInput({ brake: false })}
                  onPointerLeave={() => onDriveInput({ brake: false })}
                  onPointerCancel={() => onDriveInput({ brake: false })}
                  className="clay-btn flex h-12 touch-none select-none items-center justify-center rounded-2xl bg-[#FFE7DF] px-4 text-xs font-extrabold tracking-wide text-[#A33022] hover:bg-[#ffd5c8] sm:h-13 sm:px-5"
                >
                  REM
                </button>
                <button
                  type="button"
                  onPointerDown={() => onDriveInput({ gas: true })}
                  onPointerUp={() => onDriveInput({ gas: false })}
                  onPointerLeave={() => onDriveInput({ gas: false })}
                  onPointerCancel={() => onDriveInput({ gas: false })}
                  className="clay-btn flex h-12 touch-none select-none items-center justify-center rounded-2xl bg-[#3D9970] px-4 text-xs font-extrabold tracking-wide text-white hover:bg-[#33825f] sm:h-13 sm:px-5"
                >
                  GAS
                </button>

                {/* Speedometer Bulat */}
                <div className="relative flex h-15 w-15 shrink-0 flex-col items-center justify-center rounded-full border-2 border-[#2D231E] bg-[#1F1B1A] text-white shadow-md sm:h-16 sm:w-16">
                  <svg viewBox="0 0 60 60" className="absolute inset-0 h-full w-full -rotate-90">
                    <circle
                      cx="30"
                      cy="30"
                      r="24"
                      fill="none"
                      stroke="rgba(255,255,255,0.16)"
                      strokeWidth="4"
                    />
                    <circle
                      cx="30"
                      cy="30"
                      r="24"
                      fill="none"
                      stroke="#F4A6B8"
                      strokeWidth="4"
                      strokeDasharray={`${speedRatio * 150.8} 150.8`}
                      strokeLinecap="round"
                    />
                  </svg>
                  <span className="tabular-nums text-xs font-extrabold leading-none">
                    {Math.round(driving.speed)}
                  </span>
                  <span className="text-[8px] text-white/70">km/j</span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-end justify-between gap-3">
            {/* Pojok Kiri Bawah: Analog Joystick Ringkas */}
            <div className="pointer-events-auto">
              <VirtualJoystick onMove={onJoystickMove} />
            </div>

            {/* Tengah: Tombol Interaksi Spasial atau Berdiri */}
            <div className="pointer-events-auto mb-1 flex flex-col items-center gap-2">
              {(pose === 'sit' || pose === 'sleep') && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onStandUp();
                  }}
                  className="clay-btn rounded-2xl bg-[#FFFBF4] px-4 py-2 text-xs font-bold text-[#2D231E]"
                >
                  Berdiri
                </button>
              )}

              {pose !== 'sit' && pose !== 'sleep' && nearbyInteractable && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onTriggerSpatialAction(nearbyInteractable.id);
                  }}
                  className="clay-btn flex items-center gap-2 rounded-2xl bg-[#E59F24] px-3.5 py-2 text-xs font-bold text-[#2D231E]"
                >
                  <Hand className="h-4 w-4" />
                  <span>{nearbyInteractable.actionText}</span>
                </button>
              )}
            </div>

            {/* Pojok Kanan Bawah: Dock Ikon Vertikal Ringkas + Subdrawer */}
            <div className="pointer-events-auto flex items-end gap-2">
              {subDrawer === 'kendaraan' && (
                <div className="clay-card w-[260px] rounded-2xl p-3 sm:w-[300px]">
                  <div className="mb-2 flex items-center justify-between text-xs font-bold">
                    <span>Upgrade Kendaraan 3D</span>
                    <button
                      type="button"
                      onClick={() => setSubDrawer('none')}
                      className="text-[#E85D4A]"
                    >
                      Tutup
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {(['ojek', 'motor', 'mobil'] as VehicleTier[]).map((tier) => {
                      const info = VEHICLE_CATALOG[tier];
                      const owned = player.vehicleTier === tier;
                      const unlocked = player.totalEarned >= info.unlockEarned;
                      return (
                        <div
                          key={tier}
                          className="flex items-center justify-between rounded-xl border border-[#2D231E] bg-[#F6EFE4] px-2.5 py-1.5 text-[11px]"
                        >
                          <div>
                            <div className="font-bold">{info.label}</div>
                            <div className="text-[10px] text-[#6E5D53]">
                              {owned
                                ? 'Aktif'
                                : unlocked
                                  ? formatRupiah(info.price)
                                  : `Buka di ${formatRupiah(info.unlockEarned)}`}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={owned || !unlocked || player.personalMoney < info.price}
                            onClick={() => {
                              soundEngine.playCoin();
                              onUpgradeVehicle(tier);
                              setSubDrawer('none');
                            }}
                            className="clay-btn rounded-lg bg-[#E59F24] px-2.5 py-1 text-[10px] font-bold text-[#2D231E] disabled:opacity-40"
                          >
                            {owned ? 'Dipakai' : 'Beli'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {subDrawer === 'hunian' && (
                <div className="clay-card w-[275px] rounded-2xl p-3 sm:w-[340px]">
                  <div className="mb-2 flex items-center justify-between text-xs font-bold">
                    <span>Hunian & Tinggal Bareng</span>
                    <button
                      type="button"
                      onClick={() => setSubDrawer('none')}
                      className="text-[#E85D4A]"
                    >
                      Tutup
                    </button>
                  </div>

                  {!isLivingUnlocked ? (
                    <div className="space-y-2 rounded-xl border border-[#E85D4A] bg-[#FFEFE9] p-2.5 text-[11px]">
                      <div className="flex items-center gap-1.5 font-bold text-[#A33022]">
                        <Lock className="h-3.5 w-3.5" />
                        Terkunci (Romantis {Math.round(room.romanticLevel)}% / 80%)
                      </div>
                      <p className="text-[10px] leading-relaxed text-[#2D231E]">
                        Capai Level Romantis 80% lewat ngobrol, GoFood-in, atau nge-date biar bisa tinggal bareng!
                      </p>
                      <div className="h-1.5 w-full overflow-hidden rounded-full border border-[#2D231E] bg-white">
                        <div
                          className="h-full bg-[#E85D4A]"
                          style={{
                            width: `${Math.min(100, (room.romanticLevel / 80) * 100)}%`,
                          }}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="text-[10px] font-bold text-[#3D9970]">
                        Terbuka! Tabungan: {formatRupiah(room.sharedSavings)}
                      </div>
                      <div className="space-y-1.5">
                        {(['kost', 'kontrakan', 'apartemen'] as HousingTier[]).map((h) => {
                          const info = HOUSING_CATALOG[h];
                          const active = room.livingTogether && room.housingTier === h;
                          return (
                            <button
                              key={h}
                              type="button"
                              disabled={!active && room.sharedSavings < info.cost}
                              onClick={() => {
                                soundEngine.playRomanticChime();
                                onSelectHousing(h, true, 'pasangan');
                                setSubDrawer('none');
                              }}
                              className={`flex w-full items-center justify-between rounded-xl border border-[#2D231E] px-2.5 py-1.5 text-left text-[11px] disabled:opacity-45 ${
                                active ? 'bg-[#DCF4E6]' : 'bg-[#F6EFE4] hover:bg-[#ebdcca]'
                              }`}
                            >
                              <span className="font-bold">{info.label}</span>
                              <span className="tabular-nums font-bold text-[#3D9970]">
                                {info.cost === 0 ? 'Gratis' : formatRupiah(info.cost)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Vertical Compact Icon Dock */}
              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  title="WhatsApp & Transfer"
                  onClick={() => {
                    soundEngine.playClick();
                    onOpenPhone('chat');
                  }}
                  className="clay-btn flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FFFBF4] text-[#2D231E]"
                >
                  <Smartphone className="h-4.5 w-4.5 text-[#3D9970]" />
                </button>

                <button
                  type="button"
                  title="GoFood-in Pasangan"
                  onClick={() => {
                    soundEngine.playClick();
                    onOpenPhone('gofood');
                  }}
                  className="clay-btn flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FFFBF4] text-[#2D231E]"
                >
                  <ShoppingBag className="h-4.5 w-4.5 text-[#E85D4A]" />
                </button>

                <button
                  type="button"
                  title="Peta & Jalan Date"
                  onClick={() => {
                    soundEngine.playClick();
                    onOpenCityMap();
                  }}
                  className="clay-btn flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FFFBF4] text-[#2D231E]"
                >
                  <CalendarHeart className="h-4.5 w-4.5 text-[#D95C78]" />
                </button>

                <button
                  type="button"
                  title="Kendaraan"
                  onClick={() => {
                    soundEngine.playClick();
                    setSubDrawer((s) => (s === 'kendaraan' ? 'none' : 'kendaraan'));
                  }}
                  className="clay-btn flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FFFBF4] text-[#2D231E]"
                >
                  <Car className="h-4.5 w-4.5 text-[#3B6E8C]" />
                </button>

                <button
                  type="button"
                  title={isLivingUnlocked ? 'Tinggal Bareng' : `Terkunci (${Math.round(room.romanticLevel)}%/80%)`}
                  onClick={() => {
                    soundEngine.playClick();
                    setSubDrawer((s) => (s === 'hunian' ? 'none' : 'hunian'));
                  }}
                  className={`clay-btn flex h-10 w-10 items-center justify-center rounded-2xl ${
                    isLivingUnlocked
                      ? 'bg-[#E85D4A] text-white'
                      : 'bg-[#F6EFE4] text-[#6E5D53]'
                  }`}
                >
                  {isLivingUnlocked ? <Sparkles className="h-4.5 w-4.5" /> : <Home className="h-4.5 w-4.5" />}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
