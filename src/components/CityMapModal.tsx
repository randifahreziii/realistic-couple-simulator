import { Car, Heart, MapPin, Navigation, Users, X } from 'lucide-react';
import { useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import {
  CITY_MAP_LOCATIONS,
  CityMapLocation,
  MemberState,
  SceneLocationId,
} from '../types/game';

interface CityMapModalProps {
  player: MemberState;
  partner: MemberState | null;
  livingTogether: boolean;
  navTarget: SceneLocationId | null;
  onSetNavTarget: (loc: SceneLocationId) => void;
  onDriveToLocation: (loc: SceneLocationId) => void;
  onInvitePartnerToLocation: (loc: SceneLocationId) => void;
  onClose: () => void;
}

function MiniBuildingIcon({ id, color }: { id: SceneLocationId; color: string }) {
  if (id === 'taman') {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0">
        <circle cx="12" cy="9.5" r="6" fill="#4E9968" stroke="#2D231E" strokeWidth="1.6" />
        <rect x="10.5" y="14" width="3" height="6" rx="1" fill="#8B5E3C" stroke="#2D231E" strokeWidth="1.2" />
      </svg>
    );
  }
  if (id === 'kantor') {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0">
        <polygon points="4,8 12,4 20,8 20,20 4,20" fill={color} stroke="#2D231E" strokeWidth="1.6" strokeLinejoin="round" />
        <polygon points="12,4 20,8 20,20 12,20" fill="rgba(0,0,0,0.12)" />
        <rect x="7" y="10" width="3" height="3" fill="#FFFDF8" />
        <rect x="14" y="10" width="3" height="3" fill="#FFFDF8" />
        <rect x="7" y="15" width="3" height="3" fill="#FFFDF8" />
        <rect x="14" y="15" width="3" height="3" fill="#FFFDF8" />
      </svg>
    );
  }
  if (id === 'kafe') {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0">
        <rect x="4" y="9" width="16" height="11" rx="2" fill="#FFFBF4" stroke="#2D231E" strokeWidth="1.6" />
        <path d="M3 9 L6 5 H18 L21 9 Z" fill={color} stroke="#2D231E" strokeWidth="1.5" strokeLinejoin="round" />
        <rect x="9.5" y="13.5" width="5" height="6.5" rx="1" fill="#8B5E3C" />
      </svg>
    );
  }
  if (id === 'spbu') {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0">
        <rect x="4" y="6" width="16" height="4" rx="1.2" fill={color} stroke="#2D231E" strokeWidth="1.5" />
        <rect x="7" y="10" width="4" height="10" fill="#FFFDF8" stroke="#2D231E" strokeWidth="1.4" />
        <rect x="13" y="10" width="4" height="10" fill="#FFFDF8" stroke="#2D231E" strokeWidth="1.4" />
      </svg>
    );
  }
  // Rumah / Rumah Pasangan / Pilates studio: mini 3D pitched-roof house
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0">
      <polygon points="3,11 12,4 21,11" fill={color} stroke="#2D231E" strokeWidth="1.6" strokeLinejoin="round" />
      <rect x="5" y="11" width="14" height="9" rx="1" fill="#FFFBF4" stroke="#2D231E" strokeWidth="1.6" />
      <rect x="10" y="14" width="4" height="6" fill={color} stroke="#2D231E" strokeWidth="1.1" />
    </svg>
  );
}

export function CityMapModal({
  player,
  partner,
  livingTogether,
  navTarget,
  onSetNavTarget,
  onDriveToLocation,
  onInvitePartnerToLocation,
  onClose,
}: CityMapModalProps) {
  const [selected, setSelected] = useState<CityMapLocation>(
    () =>
      CITY_MAP_LOCATIONS.find((l) => l.id === (navTarget || player.location)) ||
      CITY_MAP_LOCATIONS[0],
  );

  const partnerMapLoc: SceneLocationId = !partner
    ? 'rumah_pasangan'
    : livingTogether && partner.location === 'rumah'
      ? 'rumah'
      : partner.location === 'rumah'
        ? 'rumah_pasangan'
        : partner.location;

  const originNode =
    CITY_MAP_LOCATIONS.find((l) => l.id === player.location) || CITY_MAP_LOCATIONS[0];
  const activeRouteNode = navTarget
    ? CITY_MAP_LOCATIONS.find((l) => l.id === navTarget) || null
    : selected.id !== player.location
      ? selected
      : null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-3 sm:p-5">
      <div className="clay-card flex max-h-[82dvh] w-[92vw] max-w-xl flex-col overflow-hidden rounded-3xl sm:w-[65vw]">
        {/* Header */}
        <div className="flex items-center justify-between border-b-2 border-[#2D231E] bg-[#F6EFE4] px-4 py-2.5 sm:px-5">
          <div>
            <h3 className="font-display text-base font-bold text-[#2D231E] sm:text-lg">
              Peta Kota Interaktif
            </h3>
            <p className="text-[11px] text-[#6E5D53]">
              Ketuk lokasi buat tandai rute, gas motoran ke sana, atau ajak {partner?.nickname || 'ayang'} ketemuan.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="rounded-xl border border-[#2D231E] bg-white p-1.5 hover:bg-[#ebdcca]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Kanvas Peta Navigasi Modern */}
        <div className="relative h-[235px] w-full shrink-0 overflow-hidden bg-[#F2EFE7] sm:h-[265px]">
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full"
          >
            <defs>
              <linearGradient id="cityRiverGrad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#A6DEF3" />
                <stop offset="50%" stopColor="#77C3E6" />
                <stop offset="100%" stopColor="#9BD7F0" />
              </linearGradient>
            </defs>

            {/* Blok Permukiman Kota */}
            <rect x="6" y="8" width="26" height="24" rx="4" fill="#E8E2D5" />
            <rect x="38" y="8" width="26" height="20" rx="4" fill="#EAE4D8" />
            <rect x="69" y="10" width="25" height="25" rx="4" fill="#E8E2D5" />
            <rect x="7" y="59" width="24" height="30" rx="4" fill="#EAE4D8" />
            <rect x="62" y="58" width="30" height="30" rx="4" fill="#E8E2D5" />

            {/* Area Taman Hijau */}
            <circle cx="24" cy="28" r="14.5" fill="#C7E4B6" />
            <circle cx="24" cy="28" r="9.5" fill="#B2D89D" />
            <ellipse cx="44" cy="83" rx="12" ry="7" fill="#CBE5BC" />

            {/* Sungai Kota Bergradasi */}
            <path
              d="M 0 49 Q 36 41 64 56 T 100 47"
              stroke="#C9EAF7"
              strokeWidth="6.4"
              fill="none"
            />
            <path
              d="M 0 49 Q 36 41 64 56 T 100 47"
              stroke="url(#cityRiverGrad)"
              strokeWidth="4.2"
              fill="none"
            />

            {/* Jaringan Jalan Kota Utama (Outer Casing + Clean Inner Surface) */}
            <path
              d="M 18 72 L 54 50 L 76 66 M 54 50 L 50 22 L 78 24 M 24 28 L 50 22 M 18 72 L 34 76 L 54 50 M 24 28 L 18 72"
              stroke="#C8BEAA"
              strokeWidth="5.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            <path
              d="M 18 72 L 54 50 L 76 66 M 54 50 L 50 22 L 78 24 M 24 28 L 50 22 M 18 72 L 34 76 L 54 50 M 24 28 L 18 72"
              stroke="#FFFDF9"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            <path
              d="M 18 72 L 54 50 L 76 66 M 54 50 L 50 22 L 78 24 M 24 28 L 50 22 M 18 72 L 34 76 L 54 50 M 24 28 L 18 72"
              stroke="#DDD4C3"
              strokeWidth="0.45"
              strokeDasharray="2 2"
              fill="none"
            />

            {/* Highlight Rute Navigasi Bercahaya */}
            {activeRouteNode && activeRouteNode.id !== originNode.id && (
              <>
                <line
                  x1={originNode.x}
                  y1={originNode.y}
                  x2={activeRouteNode.x}
                  y2={activeRouteNode.y}
                  stroke="#FF9E8D"
                  strokeWidth="3.8"
                  strokeLinecap="round"
                  opacity="0.55"
                />
                <line
                  x1={originNode.x}
                  y1={originNode.y}
                  x2={activeRouteNode.x}
                  y2={activeRouteNode.y}
                  stroke="#E85D4A"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeDasharray={navTarget ? undefined : '2.4 1.6'}
                />
              </>
            )}
          </svg>

          {/* Pin Lokasi dengan Mini Ikon Bangunan 3D */}
          {CITY_MAP_LOCATIONS.map((loc) => {
            const isSelected = selected.id === loc.id;
            const playerHere = player.location === loc.id;
            const partnerHere = partnerMapLoc === loc.id;
            const isNav = navTarget === loc.id;

            return (
              <button
                key={loc.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setSelected(loc);
                }}
                style={{ left: `${loc.x}%`, top: `${loc.y}%` }}
                className="group absolute -translate-x-1/2 -translate-y-1/2 focus:outline-none"
              >
                <div
                  className={`flex items-center gap-1 rounded-xl border-2 border-[#2D231E] px-2 py-0.5 text-[10px] font-bold shadow-[0_2px_0_#2D231E] transition-transform ${
                    isSelected
                      ? 'scale-108 bg-[#2D231E] text-white'
                      : isNav
                        ? 'bg-[#FFE7DF] text-[#2D231E]'
                        : 'bg-[#FFFBF4] text-[#2D231E] hover:scale-105'
                  }`}
                >
                  <MiniBuildingIcon id={loc.id} color={loc.color} />
                  <span className="whitespace-nowrap">{loc.label}</span>
                </div>

                {/* Penanda Posisi Karakter Pemain & Pasangan */}
                {(playerHere || partnerHere) && (
                  <div className="mt-0.5 flex justify-center gap-1">
                    {playerHere && (
                      <span className="rounded-md border border-[#2D231E] bg-[#3D9970] px-1.5 py-0.5 text-[8.5px] font-bold text-white">
                        Kamu
                      </span>
                    )}
                    {partnerHere && (
                      <span className="rounded-md border border-[#2D231E] bg-[#E85D4A] px-1.5 py-0.5 text-[8.5px] font-bold text-white">
                        {partner?.nickname || 'Ayang'}
                      </span>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Panel Aksi Lokasi Terpilih */}
        <div className="clay-scroll flex-1 overflow-y-auto border-t-2 border-[#2D231E] bg-[#FFFBF4] p-3.5 sm:p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-[#E85D4A]" />
                <span className="font-display text-sm font-bold text-[#2D231E] sm:text-base">
                  {selected.label}
                </span>
              </div>
              <p className="mt-0.5 text-[11px] text-[#6E5D53]">{selected.desc}</p>
            </div>
            <div className="text-[11px] font-bold text-[#3D9970]">
              {player.location === selected.id
                ? 'Kamu lagi di sini'
                : partnerMapLoc === selected.id
                  ? `${partner?.nickname || 'Ayang'} lagi di sini!`
                  : 'Siap dikunjungi'}
            </div>
          </div>

          <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onSetNavTarget(selected.id);
              }}
              className="clay-btn flex items-center justify-center gap-1.5 rounded-2xl bg-[#F6EFE4] px-3 py-2 text-xs font-bold text-[#2D231E]"
            >
              <Navigation className="h-3.5 w-3.5 text-[#3B6E8C]" />
              Tandai Rute
            </button>

            <button
              type="button"
              disabled={player.location === selected.id}
              onClick={() => {
                soundEngine.playClick();
                onDriveToLocation(selected.id);
                onClose();
              }}
              className="clay-btn flex items-center justify-center gap-1.5 rounded-2xl bg-[#3D9970] px-3 py-2 text-xs font-bold text-white disabled:opacity-45"
            >
              <Car className="h-3.5 w-3.5" />
              Berangkat ke Sini
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playRomanticChime();
                onInvitePartnerToLocation(selected.id);
                onClose();
              }}
              className="clay-btn flex items-center justify-center gap-1.5 rounded-2xl bg-[#E85D4A] px-3 py-2 text-xs font-bold text-white"
            >
              {selected.id === 'kafe' ? (
                <Heart className="h-3.5 w-3.5" />
              ) : (
                <Users className="h-3.5 w-3.5" />
              )}
              Ajak Ketemuan di Sini
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
