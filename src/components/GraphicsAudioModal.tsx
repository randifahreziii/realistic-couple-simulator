import { Check, Copy, LogOut, Monitor, Sliders, Volume2, VolumeX, X } from 'lucide-react';
import { useState } from 'react';
import { AudioSettings, soundEngine } from '../audio/soundEngine';
import { GRAPHICS_LABELS, GraphicsQuality } from '../types/game';

interface GraphicsAudioModalProps {
  quality: GraphicsQuality;
  audio: AudioSettings;
  timeSpeed: 1 | 2;
  myPairCode?: string;
  isOnlineMode: boolean;
  onChangeQuality: (q: GraphicsQuality) => void;
  onChangeAudio: (next: Partial<AudioSettings>) => void;
  onChangeTimeSpeed: (s: 1 | 2) => void;
  onSkipToEvening: () => void;
  onLeaveGame: () => void;
  onClose: () => void;
}

export function GraphicsAudioModal({
  quality,
  audio,
  timeSpeed,
  myPairCode,
  isOnlineMode,
  onChangeQuality,
  onChangeAudio,
  onChangeTimeSpeed,
  onSkipToEvening,
  onLeaveGame,
  onClose,
}: GraphicsAudioModalProps) {
  const [copied, setCopied] = useState(false);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/45 p-4">
      <div className="clay-card clay-scroll max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-3xl p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sliders className="h-5 w-5 text-[#E85D4A]" />
            <h3 className="font-display text-xl font-bold text-[#2D231E]">
              Pengaturan Grafik, Suara & Waktu
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="rounded-xl border border-[#2D231E] bg-[#F6EFE4] p-1.5 hover:bg-[#e7dac5]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Kualitas Grafik 3D */}
        <div className="mt-4">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#2D231E]">
            <Monitor className="h-4 w-4 text-[#3D9970]" />
            Kualitas Grafik 3D (Tersimpan Otomatis)
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {(['rendah', 'sedang', 'tinggi', 'tertinggi'] as GraphicsQuality[]).map(
              (tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onChangeQuality(tier);
                  }}
                  className={`rounded-2xl border-2 border-[#2D231E] p-3 text-left transition-colors ${
                    quality === tier
                      ? 'bg-[#FFE7DF]'
                      : 'bg-[#F6EFE4] hover:bg-[#efe2ce]'
                  }`}
                >
                  <div className="text-xs font-bold text-[#2D231E]">
                    {GRAPHICS_LABELS[tier].title}
                  </div>
                  <div className="mt-0.5 text-[11px] leading-snug text-[#6E5D53]">
                    {GRAPHICS_LABELS[tier].desc}
                  </div>
                </button>
              ),
            )}
          </div>
        </div>

        {/* Pengaturan Audio */}
        <div className="clay-card-soft mt-4 rounded-2xl p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-bold text-[#2D231E]">
              {audio.muted ? (
                <VolumeX className="h-4 w-4 text-[#E85D4A]" />
              ) : (
                <Volume2 className="h-4 w-4 text-[#3D9970]" />
              )}
              Pengaturan Suara & Musik
            </span>
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                onChangeAudio({ muted: !audio.muted });
              }}
              className={`rounded-xl border border-[#2D231E] px-3 py-1 text-xs font-bold ${
                audio.muted ? 'bg-[#E85D4A] text-white' : 'bg-[#3D9970] text-white'
              }`}
            >
              {audio.muted ? 'Sedang Bisu' : 'Suara Aktif'}
            </button>
          </div>

          <div className="space-y-3">
            <div>
              <div className="flex justify-between text-xs font-semibold">
                <span>Volume Musik Latar (Lo-Fi Cozy)</span>
                <span className="tabular-nums font-bold">
                  {Math.round(audio.bgmVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(audio.bgmVolume * 100)}
                onChange={(e) =>
                  onChangeAudio({ bgmVolume: Number(e.target.value) / 100 })
                }
                className="mt-1 w-full accent-[#3D9970]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold">
                <span>Volume Efek Suara (Chat, Koin, Klakson)</span>
                <span className="tabular-nums font-bold">
                  {Math.round(audio.sfxVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(audio.sfxVolume * 100)}
                onChange={(e) =>
                  onChangeAudio({ sfxVolume: Number(e.target.value) / 100 })
                }
                className="mt-1 w-full accent-[#E85D4A]"
              />
            </div>
          </div>
        </div>

        {/* Kecepatan Waktu */}
        <div className="clay-card-soft mt-4 rounded-2xl p-4">
          <div className="text-xs font-bold text-[#2D231E]">
            Kecepatan Alur Waktu Harian
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onChangeTimeSpeed(1);
              }}
              className={`rounded-xl border border-[#2D231E] px-3 py-1.5 text-xs font-bold ${
                timeSpeed === 1 ? 'bg-[#E59F24] text-[#2D231E]' : 'bg-white'
              }`}
            >
              Santai (1x)
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onChangeTimeSpeed(2);
              }}
              className={`rounded-xl border border-[#2D231E] px-3 py-1.5 text-xs font-bold ${
                timeSpeed === 2 ? 'bg-[#E59F24] text-[#2D231E]' : 'bg-white'
              }`}
            >
              Cepat (2x)
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onSkipToEvening();
                onClose();
              }}
              className="rounded-xl border border-[#2D231E] bg-[#3D9970] px-3 py-1.5 text-xs font-bold text-white"
            >
              Lompat ke Jam Pulang Kerja
            </button>
          </div>
        </div>

        {isOnlineMode && myPairCode && (
          <div className="mt-4 flex items-center justify-between rounded-2xl border border-[#2D231E] bg-[#F6EFE4] px-3.5 py-2.5 text-xs">
            <div>
              <div className="text-[10px] text-[#6E5D53]">Kode Pasangan Permanen</div>
              <div className="font-mono font-bold tracking-wider">{myPairCode}</div>
            </div>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                navigator.clipboard?.writeText(myPairCode).catch(() => {});
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
              className="flex items-center gap-1 rounded-lg border border-[#2D231E] bg-white px-2.5 py-1 font-bold"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-[#3D9970]" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Disalin' : 'Salin'}
            </button>
          </div>
        )}

        <div className="mt-5 flex justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onLeaveGame();
            }}
            className="flex items-center gap-1.5 rounded-xl border-2 border-[#2D231E] bg-[#FDECE9] px-4 py-2 text-xs font-bold text-[#A33022]"
          >
            <LogOut className="h-3.5 w-3.5" />
            Keluar ke Menu Awal
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="clay-btn rounded-xl bg-[#E85D4A] px-5 py-2 text-xs font-bold text-white"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
