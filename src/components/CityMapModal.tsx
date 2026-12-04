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

  // Determine partner's map pin location accurately
  const partnerMapLoc: SceneLocationId = !partner
    ? 'rumah_pasangan'
    : livingTogether && partner.location === 'rumah'
      ? 'rumah'
      : partner.location === 'rumah'
        ? 'rumah_pasangan'
        : partner.location;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-3 sm:p-5">
      <div className="clay-card flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b-2 border-[#2D231E] bg-[#F6EFE4] px-4 py-3 sm:px-5">
          <div>
            <h3 className="font-display text-lg font-bold text-[#2D231E] sm:text-xl">
              Peta Kota Interaktif
            </h3>
            <p className="text-[11px] text-[#6E5D53]">
              Ketuk lokasi untuk menandai rute, naik kendaraan ke sana, atau ajak {partner?.nickname || 'pasangan'} ketemuan.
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

        {/* Kanvas Peta Kota */}
        <div className="relative h-[300px] w-full shrink-0 overflow-hidden bg-[#E6F0DF] sm:h-[340px]">
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full"
          >
            {/* Area Hijau & Sungai */}
            <circle cx="24" cy="28" r="14" fill="#CBE4BE" />
            <path
              d="M 0 48 Q 38 42 64 56 T 100 48"
              stroke="#B7E2F0"
              strokeWidth="4.5"
              fill="none"
            />
            {/* Jalan Kota Utama */}
            <path
              d="M 18 72 L 54 50 L 76 66 M 54 50 L 50 22 L 78 24 M 24 28 L 50 22 M 18 72 L 34 76 L 54 50 M 24 28 L 18 72"
              stroke="#D5CBB8"
              strokeWidth="4.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            <path
              d="M 18 72 L 54 50 L 76 66 M 54 50 L 50 22 L 78 24 M 24 28 L 50 22 M 18 72 L 34 76 L 54 50 M 24 28 L 18 72"
              stroke="#FFF8EE"
              strokeWidth="0.6"
              strokeDasharray="2 2"
              fill="none"
            />
            {/* Garis Rute Navigasi Aktif */}
            {navTarget &&
              (() => {
                const origin =
                  CITY_MAP_LOCATIONS.find((l) => l.id === player.location) ||
                  CITY_MAP_LOCATIONS[0];
                const dest = CITY_MAP_LOCATIONS.find((l) => l.id === navTarget);
                if (!dest || origin.id === dest.id) return null;
                return (
                  <line
                    x1={origin.x}
                    y1={origin.y}
                    x2={dest.x}
                    y2={dest.y}
                    stroke="#E85D4A"
                    strokeWidth="1.6"
                    strokeDasharray="2.2 1.5"
                  />
                );
              })()}
          </svg>

          {/* Pin Lokasi */}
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
                  className={`flex items-center gap-1 rounded-2xl border-2 border-[#2D231E] px-2.5 py-1 text-[10px] font-bold shadow-[0_2px_0_#2D231E] transition-transform ${
                    isSelected
                      ? 'scale-110 bg-[#2D231E] text-white'
                      : isNav
                        ? 'bg-[#FFE7DF] text-[#2D231E]'
                        : 'bg-[#FFFBF4] text-[#2D231E] hover:scale-105'
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full border border-[#2D231E]"
                    style={{ backgroundColor: loc.color }}
                  />
                  <span className="whitespace-nowrap">{loc.label}</span>
                </div>

                {/* Penanda Posisi Karakter Pemain & Pasangan */}
                <div className="mt-1 flex justify-center gap-1">
                  {playerHere && (
                    <span className="rounded-md border border-[#2D231E] bg-[#3D9970] px-1.5 py-0.5 text-[9px] font-bold text-white">
                      Kamu
                    </span>
                  )}
                  {partnerHere && (
                    <span className="rounded-md border border-[#2D231E] bg-[#E85D4A] px-1.5 py-0.5 text-[9px] font-bold text-white">
                      {partner?.nickname || 'Ayang'}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Panel Aksi Lokasi Terpilih */}
        <div className="clay-scroll flex-1 overflow-y-auto border-t-2 border-[#2D231E] bg-[#FFFBF4] p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-[#E85D4A]" />
                <span className="font-display text-base font-bold text-[#2D231E]">
                  {selected.label}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#6E5D53]">{selected.desc}</p>
            </div>
            <div className="text-[11px] font-bold text-[#3D9970]">
              {player.location === selected.id
                ? 'Kamu sedang di lokasi ini'
                : partnerMapLoc === selected.id
                  ? `${partner?.nickname || 'Pasangan'} sedang di sini!`
                  : 'Siap dikunjungi'}
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onSetNavTarget(selected.id);
              }}
              className="clay-btn flex items-center justify-center gap-1.5 rounded-2xl bg-[#F6EFE4] px-3 py-2.5 text-xs font-bold text-[#2D231E]"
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
              className="clay-btn flex items-center justify-center gap-1.5 rounded-2xl bg-[#3D9970] px-3 py-2.5 text-xs font-bold text-white disabled:opacity-45"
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
              className="clay-btn flex items-center justify-center gap-1.5 rounded-2xl bg-[#E85D4A] px-3 py-2.5 text-xs font-bold text-white"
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
