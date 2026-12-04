import {
  ArrowLeft,
  ArrowRight,
  Car,
  Fuel,
  Hand,
  Heart,
  Home,
  Lock,
  Map,
  MessageCircle,
  Settings,
  Smartphone,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import {
  CITY_MAP_LOCATIONS,
  CoupleEvent,
  CoupleRoomState,
  DrivingSession,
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
  driving: DrivingSession;
  bubbles: ThoughtBubble[];
  pendingEvents: CoupleEvent[];
  activePrompt: ActivePromptCard | null;
  nearbyInteractable: NearbyInteractable | null;
  navTarget: SceneLocationId | null;
  muted: boolean;
  onToggleMute: () => void;
  onOpenSettings: () => void;
  onOpenCityMap: () => void;
  onOpenPhone: (tab: PhoneTab) => void;
  onJoystickMove: (x: number, y: number) => void;
  onTriggerSpatialAction: (id: NearbyInteractable['id']) => void;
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

function getTimeLabel(hour: number): string {
  if (hour < 11) return 'Pagi Cerah';
  if (hour < 15.5) return 'Siang Hangat';
  if (hour < 19) return 'Sore Senja';
  return 'Malam Kota';
}

export function HudOverlay({
  player,
  partner,
  room,
  driving,
  bubbles,
  pendingEvents,
  activePrompt,
  nearbyInteractable,
  navTarget,
  muted,
  onToggleMute,
  onOpenSettings,
  onOpenCityMap,
  onOpenPhone,
  onJoystickMove,
  onTriggerSpatialAction,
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

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-2.5 sm:p-4">
      {/* BARIS ATAS: Mini-Map Interaktif (Kiri) & Status/Notifikasi (Kanan) */}
      <div className="flex items-start justify-between gap-2">
        {/* Pojok Kiri Atas: Mini-Map Klikable + Lokasi + Waktu + Bensin/Kecepatan */}
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onOpenCityMap();
          }}
          className="pointer-events-auto clay-card w-[196px] rounded-2xl p-2.5 text-left transition-transform hover:scale-[1.02] active:scale-[0.99] sm:w-[242px] sm:p-3"
        >
          <div className="flex items-center gap-2.5">
            <div className="relative h-14 w-16 shrink-0 overflow-hidden rounded-xl border border-[#2D231E] bg-[#E6F0DF]">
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
                    strokeWidth="4"
                    strokeDasharray="5 4"
                  />
                )}
                {CITY_MAP_LOCATIONS.map((loc) => (
                  <circle key={loc.id} cx={loc.x} cy={loc.y} r="4.5" fill="#6E5D53" />
                ))}
                <circle cx={partnerMapNode.x} cy={partnerMapNode.y} r="7.5" fill="#E85D4A" />
                <circle cx={playerMapNode.x} cy={playerMapNode.y} r="7.5" fill="#3D9970" />
              </svg>
              <span className="absolute bottom-0.5 right-0.5 rounded bg-[#2D231E]/80 px-1 text-[8px] font-bold text-white">
                Peta
              </span>
            </div>

            <div className="min-w-0 flex-1">
              <div className="tabular-nums text-[11px] font-bold text-[#6E5D53]">
                Hari {room.dayCount} · {formatGameClock(room.gameHour)}
              </div>
              <div className="truncate text-xs font-bold text-[#2D231E]">
                {driving.active
                  ? `Menuju ${driving.destinationLabel}`
                  : LOCATION_LABELS[player.location]}
              </div>
              <div className="truncate text-[10px] font-semibold text-[#3D9970]">
                {driving.active ? getTimeLabel(room.gameHour) : 'Ketuk untuk buka Peta Kota'}
              </div>
            </div>
          </div>

          {driving.active ? (
            <div className="mt-2 grid grid-cols-2 gap-2 border-t border-[#2D231E]/15 pt-2 text-[10px] font-bold">
              <div className="flex items-center gap-1">
                <Car className="h-3.5 w-3.5 text-[#E85D4A]" />
                <span className="tabular-nums">{Math.round(driving.speed)} km/j</span>
              </div>
              <div className="flex items-center gap-1">
                <Fuel className="h-3.5 w-3.5 text-[#E59F24]" />
                <span className="tabular-nums">Bensin {Math.round(driving.fuel)}%</span>
              </div>
            </div>
          ) : (
            <div className="mt-2 flex items-center justify-between border-t border-[#2D231E]/15 pt-1.5 text-[10px] font-bold text-[#6E5D53]">
              <span>Energi {Math.round(player.energy)}%</span>
              <span>Mood {Math.round(player.mood)}%</span>
            </div>
          )}
        </button>

        {/* Pojok Kanan Atas: Dompet, Bar Romantis & Komunikasi, Audio/Pengaturan */}
        <div className="flex flex-col items-end gap-2">
          <div className="pointer-events-auto clay-card w-[198px] rounded-2xl p-2.5 sm:w-[250px] sm:p-3">
            <div className="flex items-center justify-between gap-1.5">
              <div className="min-w-0">
                <div className="text-[10px] font-semibold text-[#6E5D53]">
                  Dompet / Tabungan
                </div>
                <div className="tabular-nums truncate text-xs font-bold text-[#2D231E]">
                  {formatRupiah(player.personalMoney)}
                </div>
                <div className="tabular-nums truncate text-[10px] font-bold text-[#3D9970]">
                  Bersama: {formatRupiah(room.sharedSavings)}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  title={muted ? 'Aktifkan Suara' : 'Bisukan Suara'}
                  onClick={() => {
                    soundEngine.unlock();
                    onToggleMute();
                  }}
                  className="rounded-xl border border-[#2D231E] bg-[#F6EFE4] p-1.5 hover:bg-[#ebdcca]"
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
                  className="rounded-xl border border-[#2D231E] bg-[#F6EFE4] p-1.5 hover:bg-[#ebdcca]"
                >
                  <Settings className="h-3.5 w-3.5 text-[#2D231E]" />
                </button>
              </div>
            </div>

            <div className="mt-2 space-y-1.5 border-t border-[#2D231E]/15 pt-2">
              <div>
                <div className="flex justify-between text-[10px] font-bold">
                  <span className="flex items-center gap-1 text-[#E85D4A]">
                    <Heart className="h-3 w-3 fill-[#E85D4A]" /> Romantis
                  </span>
                  <span className="tabular-nums">{Math.round(room.romanticLevel)}%</span>
                </div>
                <div className="mt-0.5 h-2 w-full overflow-hidden rounded-full border border-[#2D231E] bg-[#F6EFE4]">
                  <div
                    className="h-full bg-[#E85D4A] transition-all duration-300"
                    style={{ width: `${Math.max(0, Math.min(100, room.romanticLevel))}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[10px] font-bold">
                  <span className="flex items-center gap-1 text-[#3D9970]">
                    <MessageCircle className="h-3 w-3" /> Komunikasi
                  </span>
                  <span className="tabular-nums">{Math.round(room.communicationLevel)}%</span>
                </div>
                <div className="mt-0.5 h-2 w-full overflow-hidden rounded-full border border-[#2D231E] bg-[#F6EFE4]">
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
                className="mt-2 w-full rounded-xl border border-[#E85D4A] bg-[#FFE7DF] py-1 text-[10px] font-bold text-[#A33022]"
              >
                {partnerName} Lagi Ngambek! Ketuk untuk Bujuk
              </button>
            )}
          </div>

          {/* Notifikasi Aksi Cepat */}
          {activePrompt && (
            <div className="pointer-events-auto clay-card w-[235px] rounded-2xl bg-[#FFFDF8] p-3 sm:w-[270px]">
              <div className="text-xs font-bold text-[#E85D4A]">{activePrompt.title}</div>
              <p className="mt-0.5 text-[11px] leading-snug text-[#2D231E]">
                {activePrompt.detail}
              </p>

              {activePrompt.kind === 'pickup' && (
                <div className="mt-2 flex flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onResolvePrompt('jemput');
                    }}
                    className="clay-btn rounded-xl bg-[#3D9970] py-1.5 text-[11px] font-bold text-white"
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
                      className="clay-btn rounded-xl bg-[#E59F24] py-1.5 text-[11px] font-bold text-[#2D231E]"
                    >
                      Suruh Penjaga / Driver Pribadi
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onResolvePrompt('tolak');
                    }}
                    className="rounded-xl border border-[#2D231E] bg-[#F6EFE4] py-1.5 text-[11px] font-bold"
                  >
                    Lagi Nggak Bisa Jemput
                  </button>
                </div>
              )}

              {activePrompt.kind === 'forgot' && (
                <div className="mt-2 flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onResolvePrompt('anterin');
                    }}
                    className="clay-btn flex-1 rounded-xl bg-[#3D9970] py-1.5 text-[11px] font-bold text-white"
                  >
                    Anterin / Ambilin
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onResolvePrompt('marah');
                    }}
                    className="clay-btn flex-1 rounded-xl bg-[#E85D4A] py-1.5 text-[11px] font-bold text-white"
                  >
                    Marah / Ngomel
                  </button>
                </div>
              )}

              {activePrompt.kind === 'evening' && (
                <div className="mt-2 flex flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onResolvePrompt('date');
                    }}
                    className="clay-btn rounded-xl bg-[#E85D4A] py-1.5 text-[11px] font-bold text-white"
                  >
                    Janjian Ketemu (Nge-date)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onResolvePrompt('istirahat');
                    }}
                    className="rounded-xl border border-[#2D231E] bg-[#F6EFE4] py-1.5 text-[11px] font-bold"
                  >
                    Pulang Istirahat Masing-Masing
                  </button>
                </div>
              )}

              {activePrompt.kind === 'out_choice' && (
                <div className="mt-2 flex flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onResolvePrompt('sendiri');
                    }}
                    className="rounded-xl border border-[#2D231E] bg-[#FFFBF4] py-1.5 text-[11px] font-bold"
                  >
                    Berangkat Sendiri
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onResolvePrompt('teman');
                    }}
                    className="rounded-xl border border-[#2D231E] bg-[#FFF4DC] py-1.5 text-[11px] font-bold"
                  >
                    Bareng Teman
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onResolvePrompt('diantar');
                    }}
                    className="clay-btn rounded-xl bg-[#E85D4A] py-1.5 text-[11px] font-bold text-white"
                  >
                    Minta Diantar Pasangan Dulu
                  </button>
                </div>
              )}
            </div>
          )}

          {pendingEvents.slice(0, 2).map((ev) => (
            <div
              key={ev.id}
              className="pointer-events-auto clay-card w-[235px] rounded-2xl bg-[#FFFDF8] p-3 sm:w-[270px]"
            >
              <div className="text-xs font-bold text-[#E85D4A]">{ev.title}</div>
              <p className="mt-0.5 text-[11px] leading-snug text-[#2D231E]">{ev.detail}</p>
              {ev.type === 'pickup_request' ? (
                <div className="mt-2 flex flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onResolveIncomingEvent(ev, 'accept');
                    }}
                    className="clay-btn rounded-xl bg-[#3D9970] py-1.5 text-[11px] font-bold text-white"
                  >
                    Luangin Waktu Jemput
                  </button>
                  {player.protectiveLevel > 70 && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        onResolveIncomingEvent(ev, 'driver');
                      }}
                      className="clay-btn rounded-xl bg-[#E59F24] py-1.5 text-[11px] font-bold text-[#2D231E]"
                    >
                      Suruh Penjaga / Driver Pribadi
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onResolveIncomingEvent(ev, 'decline');
                    }}
                    className="rounded-xl border border-[#2D231E] bg-[#F6EFE4] py-1.5 text-[11px] font-bold"
                  >
                    Lagi Nggak Bisa
                  </button>
                </div>
              ) : ev.type === 'forgot_item' ? (
                <div className="mt-2 flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onResolveIncomingEvent(ev, 'antar_barang');
                    }}
                    className="clay-btn flex-1 rounded-xl bg-[#3D9970] py-1.5 text-[11px] font-bold text-white"
                  >
                    Anterin
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onResolveIncomingEvent(ev, 'marah');
                    }}
                    className="clay-btn flex-1 rounded-xl bg-[#E85D4A] py-1.5 text-[11px] font-bold text-white"
                  >
                    Ngomel
                  </button>
                </div>
              ) : (
                <div className="mt-2 flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onResolveIncomingEvent(ev, 'accept');
                    }}
                    className="clay-btn flex-1 rounded-xl bg-[#3D9970] py-1.5 text-[11px] font-bold text-white"
                  >
                    Terima
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onResolveIncomingEvent(ev, 'decline');
                    }}
                    className="rounded-xl border border-[#2D231E] bg-[#F6EFE4] px-3 py-1.5 text-[11px] font-bold"
                  >
                    Nanti
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* TENGAH: Balon Chat & Pikiran Mengambang */}
      <div className="pointer-events-none mx-auto flex w-full max-w-md flex-col items-center gap-1.5 px-2">
        {bubbles.slice(-2).map((b) => (
          <div
            key={b.id}
            className={`rounded-2xl border-2 border-[#2D231E] px-3.5 py-2 text-center text-xs font-semibold shadow-[0_3px_0_#2D231E] ${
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

      {/* BAWAH: Kontrol Mengemudi ATAU Joystick Free-Roam + Interaksi Spasial + Menu Ringkas */}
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
                      ? 'Mampir Beli Jajanan (Rp 20rb)'
                      : 'Mampir Isi Bensin (Rp 30rb)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onPitStopChoice('lanjut');
                    }}
                    className="rounded-xl border-2 border-[#2D231E] bg-white px-4 py-2 text-xs font-bold"
                  >
                    Lanjut Jalan
                  </button>
                </div>
              </div>
            )}

            <div className="clay-card rounded-3xl p-3">
              <div className="mb-2 flex items-center justify-between text-[11px] font-bold">
                <span>
                  Perjalanan menuju {driving.destinationLabel}
                  {driving.together ? ` (Bareng ${partnerName})` : ''}
                </span>
                <span className="tabular-nums text-[#3D9970]">
                  {Math.min(100, Math.round(driving.progress))}%
                </span>
              </div>
              <div className="mb-3 h-2.5 w-full overflow-hidden rounded-full border border-[#2D231E] bg-[#F6EFE4]">
                <div
                  className="h-full bg-[#3D9970] transition-all duration-150"
                  style={{ width: `${Math.min(100, driving.progress)}%` }}
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onPointerDown={() => onDriveInput({ left: true })}
                    onPointerUp={() => onDriveInput({ left: false })}
                    onPointerLeave={() => onDriveInput({ left: false })}
                    className="clay-btn flex h-12 w-14 items-center justify-center rounded-2xl bg-[#F6EFE4]"
                  >
                    <ArrowLeft className="h-6 w-6" />
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => onDriveInput({ right: true })}
                    onPointerUp={() => onDriveInput({ right: false })}
                    onPointerLeave={() => onDriveInput({ right: false })}
                    className="clay-btn flex h-12 w-14 items-center justify-center rounded-2xl bg-[#F6EFE4]"
                  >
                    <ArrowRight className="h-6 w-6" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onDriveInput({ horn: true })}
                  className="clay-btn h-12 rounded-2xl bg-[#E59F24] px-4 text-xs font-bold text-[#2D231E]"
                >
                  Tin! Klakson
                </button>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onPointerDown={() => onDriveInput({ brake: true })}
                    onPointerUp={() => onDriveInput({ brake: false })}
                    onPointerLeave={() => onDriveInput({ brake: false })}
                    className="clay-btn h-12 rounded-2xl bg-[#FFE7DF] px-4 text-xs font-bold text-[#A33022]"
                  >
                    Rem
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => onDriveInput({ gas: true })}
                    onPointerUp={() => onDriveInput({ gas: false })}
                    onPointerLeave={() => onDriveInput({ gas: false })}
                    className="clay-btn h-12 rounded-2xl bg-[#3D9970] px-5 text-xs font-bold text-white"
                  >
                    Gas
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-end justify-between gap-3">
            {/* Pojok Kiri Bawah: Analog Virtual Joystick */}
            <div className="pointer-events-auto">
              <VirtualJoystick onMove={onJoystickMove} />
            </div>

            {/* Tengah / Kanan Bawah: Tombol Interaksi Spasial + Drawer + Menu Ringkas */}
            <div className="pointer-events-auto flex flex-col items-end gap-2">
              {subDrawer === 'kendaraan' && (
                <div className="clay-card w-[290px] rounded-2xl p-3 sm:w-[340px]">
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
                  <div className="space-y-2">
                    {(['ojek', 'motor', 'mobil'] as VehicleTier[]).map((tier) => {
                      const info = VEHICLE_CATALOG[tier];
                      const owned = player.vehicleTier === tier;
                      const unlocked = player.totalEarned >= info.unlockEarned;
                      return (
                        <div
                          key={tier}
                          className="flex items-center justify-between rounded-xl border border-[#2D231E] bg-[#F6EFE4] px-3 py-2 text-xs"
                        >
                          <div>
                            <div className="font-bold">{info.label}</div>
                            <div className="text-[10px] text-[#6E5D53]">
                              {owned
                                ? 'Sedang dipakai'
                                : unlocked
                                  ? `Harga: ${formatRupiah(info.price)}`
                                  : `Terbuka di penghasilan ${formatRupiah(info.unlockEarned)}`}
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
                            className="clay-btn rounded-xl bg-[#E59F24] px-3 py-1.5 text-[11px] font-bold text-[#2D231E] disabled:opacity-40"
                          >
                            {owned ? 'Aktif' : 'Beli'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {subDrawer === 'hunian' && (
                <div className="clay-card w-[300px] rounded-2xl p-3.5 sm:w-[390px]">
                  <div className="mb-2 flex items-center justify-between text-xs font-bold">
                    <span>Status Hunian & Tinggal Bareng</span>
                    <button
                      type="button"
                      onClick={() => setSubDrawer('none')}
                      className="text-[#E85D4A]"
                    >
                      Tutup
                    </button>
                  </div>

                  {!isLivingUnlocked ? (
                    <div className="space-y-2 rounded-xl border border-[#E85D4A] bg-[#FFEFE9] p-3 text-xs">
                      <div className="flex items-center gap-1.5 font-bold text-[#A33022]">
                        <Lock className="h-4 w-4" />
                        Fitur Tinggal Bareng Masih Terkunci
                      </div>
                      <p className="text-[11px] leading-relaxed text-[#2D231E]">
                        Sekarang kalian masih tinggal di rumah masing-masing. Capai Level Romantis{' '}
                        <span className="font-bold text-[#E85D4A]">80%</span> lewat ngobrol, GoFood-in favorit, antar-jemput, atau nge-date untuk membuka opsi Tinggal Bareng!
                      </p>
                      <div>
                        <div className="flex justify-between text-[10px] font-bold">
                          <span>Progres Romantis Saat Ini</span>
                          <span className="tabular-nums text-[#E85D4A]">
                            {Math.round(room.romanticLevel)}% / 80%
                          </span>
                        </div>
                        <div className="mt-1 h-2 w-full overflow-hidden rounded-full border border-[#2D231E] bg-white">
                          <div
                            className="h-full bg-[#E85D4A]"
                            style={{
                              width: `${Math.min(100, (room.romanticLevel / 80) * 100)}%`,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="text-[11px] font-bold text-[#3D9970]">
                        Terbuka! Pilih Hunian Bersama (Tabungan: {formatRupiah(room.sharedSavings)})
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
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
                              className={`rounded-xl border-2 border-[#2D231E] p-2 text-left text-[11px] disabled:opacity-45 ${
                                active ? 'bg-[#DCF4E6]' : 'bg-[#F6EFE4] hover:bg-[#ebdcca]'
                              }`}
                            >
                              <div className="font-bold">{info.label}</div>
                              <div className="tabular-nums font-bold text-[#3D9970]">
                                {info.cost === 0 ? 'Gratis' : formatRupiah(info.cost)}
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            onSelectHousing(room.housingTier, false, 'pasangan');
                            setSubDrawer('none');
                          }}
                          className="rounded-xl border border-[#2D231E] bg-[#FFF4DC] py-2 text-[10px] font-bold"
                        >
                          Tetap Terpisah (Prioritas Pasangan)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            onSelectHousing(room.housingTier, false, 'seimbang');
                            setSubDrawer('none');
                          }}
                          className="rounded-xl border border-[#2D231E] bg-[#F6EFE4] py-2 text-[10px] font-bold"
                        >
                          Tetap Terpisah (Seimbang)
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Tombol Interaksi Spasial Langsung saat Dekat Objek 3D */}
              {nearbyInteractable && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onTriggerSpatialAction(nearbyInteractable.id);
                  }}
                  className="clay-btn flex items-center gap-2 rounded-2xl bg-[#E59F24] px-4 py-2.5 text-xs font-bold text-[#2D231E]"
                >
                  <Hand className="h-4 w-4" />
                  <span>
                    {nearbyInteractable.label}: {nearbyInteractable.actionText}
                  </span>
                </button>
              )}

              {/* Menu Bawah Ringkas agar Layar Luas */}
              <div className="clay-card flex flex-wrap items-center justify-end gap-1.5 rounded-2xl p-1.5 sm:gap-2 sm:p-2">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onOpenPhone('chat');
                  }}
                  className="clay-btn flex items-center gap-1.5 rounded-xl bg-[#3D9970] px-3 py-2 text-xs font-bold text-white"
                >
                  <Smartphone className="h-4 w-4" />
                  HP / Chat & GoFood
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onOpenCityMap();
                  }}
                  className="clay-btn flex items-center gap-1 rounded-xl bg-[#FFFBF4] px-3 py-2 text-xs font-bold text-[#2D231E]"
                >
                  <Map className="h-4 w-4 text-[#E85D4A]" />
                  Peta
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setSubDrawer((s) => (s === 'kendaraan' ? 'none' : 'kendaraan'));
                  }}
                  className="clay-btn flex items-center gap-1 rounded-xl bg-[#F6EFE4] px-2.5 py-2 text-xs font-bold text-[#2D231E]"
                >
                  <Car className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setSubDrawer((s) => (s === 'hunian' ? 'none' : 'hunian'));
                  }}
                  className={`clay-btn flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-bold ${
                    isLivingUnlocked
                      ? 'bg-[#E85D4A] text-white'
                      : 'bg-[#F6EFE4] text-[#6E5D53]'
                  }`}
                >
                  {isLivingUnlocked ? (
                    <Sparkles className="h-4 w-4" />
                  ) : (
                    <Lock className="h-3.5 w-3.5" />
                  )}
                  <Home className="h-3.5 w-3.5" />
                  <span className="tabular-nums text-[11px]">
                    {isLivingUnlocked
                      ? 'Tinggal Bareng'
                      : `${Math.round(room.romanticLevel)}%/80%`}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
