import { HeartCrack, RotateCcw } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { CoupleRoomState, MemberState, formatRupiah } from '../types/game';

interface BreakupRecapModalProps {
  room: CoupleRoomState;
  player: MemberState;
  partner: MemberState | null;
  onRestart: () => void;
}

export function BreakupRecapModal({
  room,
  player,
  partner,
  onRestart,
}: BreakupRecapModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="clay-card w-full max-w-md rounded-3xl p-6 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-[#2D231E] bg-[#FDECE9] text-[#E85D4A]">
          <HeartCrack className="h-8 w-8" />
        </div>
        <h2 className="font-display mt-4 text-2xl font-bold text-[#2D231E]">
          Hubungan Kalian Berakhir
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-[#6E5D53]">
          Komunikasi dan Level Romantis menyentuh 0%. Terlalu jarang memberi kabar atau konflik yang dibiarkan membuat ikatan antara{' '}
          <span className="font-bold text-[#2D231E]">{player.nickname}</span> dan{' '}
          <span className="font-bold text-[#2D231E]">{partner?.nickname || 'Pasangan'}</span> berakhir di sini.
        </p>

        <div className="clay-card-soft mt-5 grid grid-cols-2 gap-3 rounded-2xl p-4 text-left text-xs">
          <div>
            <div className="text-[#6E5D53]">Total Hari Bersama</div>
            <div className="tabular-nums mt-0.5 text-base font-bold text-[#2D231E]">
              {room.dayCount} Hari
            </div>
          </div>
          <div>
            <div className="text-[#6E5D53]">Tabungan Bersama</div>
            <div className="tabular-nums mt-0.5 text-base font-bold text-[#3D9970]">
              {formatRupiah(room.sharedSavings)}
            </div>
          </div>
          <div>
            <div className="text-[#6E5D53]">Hunian Terakhir</div>
            <div className="mt-0.5 font-bold capitalize text-[#2D231E]">
              {room.housingTier}
            </div>
          </div>
          <div>
            <div className="text-[#6E5D53]">Status Ikatan</div>
            <div className="mt-0.5 font-bold text-[#E85D4A]">Terputus & Direset</div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onRestart();
          }}
          className="clay-btn mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#E85D4A] py-3 text-sm font-bold text-white"
        >
          <RotateCcw className="h-4 w-4" />
          Mulai Lembaran Baru
        </button>
      </div>
    </div>
  );
}
