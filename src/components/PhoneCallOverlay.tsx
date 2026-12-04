import { Check, Mic, MicOff, PhoneOff, User, Video, Volume2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { MemberState } from '../types/game';

interface PhoneCallOverlayProps {
  partner: MemberState | null;
  onSelectReply: (replyText: string) => void;
  onSwitchToVideoCall: () => void;
  onEndCall: () => void;
}

function formatTimer(secs: number): string {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const CALL_REPLIES = [
  'Iya, sayang ❤️',
  'Nanti dulu',
  'Aku lagi sibuk',
  'Lain kali ya',
];

export function PhoneCallOverlay({
  partner,
  onSelectReply,
  onSwitchToVideoCall,
  onEndCall,
}: PhoneCallOverlayProps) {
  const [seconds, setSeconds] = useState(1);
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(true);
  const [selectedReply, setSelectedReply] = useState<string | null>(null);

  useEffect(() => {
    const iv = window.setInterval(() => {
      setSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(iv);
  }, []);

  const partnerName = partner?.nickname || 'Ayang';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6">
      <div className="grid w-full max-w-3xl grid-cols-1 items-center gap-4 sm:grid-cols-2 sm:gap-6">
        {/* KIRI: Panel Pilihan Jawaban Saat Telpon */}
        <div className="clay-card order-2 rounded-3xl bg-[#FFFDFB] p-4 sm:order-1 sm:p-5">
          <div className="flex items-center justify-between border-b border-[#2D231E]/15 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#2D231E] bg-[#FFE7EC]">
                <User className="h-5 w-5 text-[#D95C78]" />
              </div>
              <div>
                <div className="font-display text-sm font-bold text-[#2D231E]">
                  {partnerName} ♡
                </div>
                <div className="text-[11px] font-semibold text-[#6E5D53]">
                  Sedang menelepon...
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onEndCall();
              }}
              className="rounded-xl border border-[#2D231E]/30 bg-[#F6EFE4] p-1.5 hover:bg-[#ebdcca]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3.5 space-y-2.5">
            {CALL_REPLIES.map((option) => {
              const isSelected = selectedReply === option;
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => {
                    soundEngine.playRomanticChime();
                    setSelectedReply(option);
                    onSelectReply(option);
                  }}
                  className={`flex w-full items-center justify-between rounded-2xl border-2 px-4 py-3 text-sm font-bold transition-all ${
                    isSelected
                      ? 'border-[#3D9970] bg-[#DCF8C6] text-[#1D2D24] shadow-[0_3px_0_#2D231E]'
                      : 'border-[#2D231E]/25 bg-white text-[#2D231E] hover:border-[#2D231E] hover:bg-[#FFF4F6]'
                  }`}
                >
                  <span className="mx-auto">{option}</span>
                  {isSelected && <Check className="h-4 w-4 shrink-0 text-[#3D9970]" />}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playPhoneRing();
              onSwitchToVideoCall();
            }}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-2xl border border-[#2D231E] bg-[#F6EFE4] py-2 text-xs font-bold text-[#2D231E] hover:bg-[#ebdecb]"
          >
            <Video className="h-3.5 w-3.5 text-[#E85D4A]" />
            Pindah ke Video Call 3D
          </button>
        </div>

        {/* KANAN: Layar Smartphone Realistis Gelap dengan Foto Profil & Timer */}
        <div className="order-1 mx-auto w-full max-w-[265px] rounded-[36px] border-4 border-[#3E3937] bg-[#191716] p-4 text-white shadow-2xl sm:order-2">
          {/* Speaker Notch */}
          <div className="mx-auto mb-5 h-1.5 w-14 rounded-full bg-white/20" />

          <div className="flex flex-col items-center py-6">
            <div className="flex h-24 w-24 items-center justify-center rounded-full border-2 border-white/25 bg-gradient-to-b from-[#493D3B] to-[#2C2524] shadow-lg">
              <User className="h-11 w-11 text-[#F8BBD0]" />
            </div>

            <div className="mt-4 font-display text-xl font-bold tracking-tight">
              {partnerName} ♡
            </div>
            <div className="tabular-nums mt-1 text-sm font-medium text-white/75">
              {formatTimer(seconds)}
            </div>
            {selectedReply && (
              <div className="mt-2 rounded-xl bg-white/10 px-3 py-1 text-[11px] font-medium text-[#DCF8C6]">
                "{selectedReply}"
              </div>
            )}
          </div>

          {/* Kontrol Panggilan: Mute, Tutup Merah, Speaker */}
          <div className="mt-6 flex items-center justify-center gap-5 pb-3">
            <button
              type="button"
              title={muted ? 'Nyalakan Mic' : 'Bisukan Mic'}
              onClick={() => {
                soundEngine.playClick();
                setMuted((m) => !m);
              }}
              className={`flex h-12 w-12 items-center justify-center rounded-full transition-colors ${
                muted ? 'bg-white text-[#191716]' : 'bg-white/15 text-white hover:bg-white/25'
              }`}
            >
              {muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </button>

            <button
              type="button"
              title="Tutup Telepon"
              onClick={() => {
                soundEngine.playClick();
                onEndCall();
              }}
              className="flex h-14 w-14 items-center justify-center rounded-full bg-[#E5484D] text-white shadow-lg hover:bg-[#cf373c]"
            >
              <PhoneOff className="h-6 w-6" />
            </button>

            <button
              type="button"
              title={speaker ? 'Matikan Speaker' : 'Nyalakan Speaker'}
              onClick={() => {
                soundEngine.playClick();
                setSpeaker((s) => !s);
              }}
              className={`flex h-12 w-12 items-center justify-center rounded-full transition-colors ${
                speaker ? 'bg-white/25 text-white' : 'bg-white/10 text-white/60'
              }`}
            >
              <Volume2 className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
