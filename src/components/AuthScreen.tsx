import { Heart, Sparkles, UserCheck, Users } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';

interface AuthScreenProps {
  loading: boolean;
  errorMsg: string | null;
  onGoogleLogin: () => void;
  onStartSoloDemo: () => void;
}

export function AuthScreen({
  loading,
  errorMsg,
  onGoogleLogin,
  onStartSoloDemo,
}: AuthScreenProps) {
  return (
    <div className="relative flex h-[100dvh] w-screen items-center justify-center overflow-y-auto bg-gradient-to-b from-[#FDECE2] via-[#FFFBF4] to-[#F4E6D4] p-4">
      <div className="clay-card w-full max-w-md rounded-3xl p-6 sm:p-8">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-[#2D231E] bg-[#E85D4A] text-white shadow-[0_3px_0_#2D231E]">
          <Heart className="h-8 w-8 fill-white" />
        </div>

        <div className="mt-4 text-center">
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#2D231E]">
            Realistic Couple Simulator
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#6E5D53]">
            Jalani keseharian bareng pasangan di dunia 3D yang hangat — kerja, olahraga, GoFood-in favorit, antar-jemput di jalan kota, sampai tinggal bareng.
          </p>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5 text-xs text-[#2D231E]">
          <div className="clay-card-soft rounded-2xl p-3">
            <Users className="mb-1.5 h-4 w-4 text-[#E85D4A]" />
            <div className="font-bold">Main Berdua Real-Time</div>
            <div className="mt-0.5 text-[#6E5D53]">Sinkron 2 HP pakai Kode Pasangan Permanen</div>
          </div>
          <div className="clay-card-soft rounded-2xl p-3">
            <Sparkles className="mb-1.5 h-4 w-4 text-[#3D9970]" />
            <div className="font-bold">Mode Simulasi AI</div>
            <div className="mt-0.5 text-[#6E5D53]">Langsung coba sendiri bareng pasangan AI</div>
          </div>
        </div>

        {errorMsg && (
          <div className="mt-4 rounded-2xl border border-[#E85D4A] bg-[#FDECE9] px-3.5 py-2.5 text-xs font-medium text-[#A33022]">
            {errorMsg}
          </div>
        )}

        <div className="mt-6 flex flex-col gap-3">
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playClick();
              onGoogleLogin();
            }}
            className="clay-btn flex w-full items-center justify-center gap-2.5 rounded-2xl bg-[#E85D4A] px-5 py-3.5 text-sm font-bold text-white hover:bg-[#d7503e] disabled:opacity-60"
          >
            <UserCheck className="h-4 w-4" />
            {loading ? 'Menghubungkan Akun...' : 'Masuk dengan Google'}
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playClick();
              onStartSoloDemo();
            }}
            className="clay-btn flex w-full items-center justify-center gap-2 rounded-2xl bg-[#FFFBF4] px-5 py-3 text-sm font-bold text-[#2D231E] hover:bg-[#F6EFE4] disabled:opacity-60"
          >
            Coba Main Sendiri (Simulasi bareng AI)
          </button>
        </div>

        <p className="mt-4 text-center text-[11px] text-[#6E5D53]">
          Suara & musik latar Lo-Fi otomatis aktif saat kamu mulai bermain.
        </p>
      </div>
    </div>
  );
}
