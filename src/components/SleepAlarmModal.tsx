import { AlarmClock, Moon, X } from 'lucide-react';
import { useState } from 'react';
import { soundEngine } from '../audio/soundEngine';

interface SleepAlarmModalProps {
  onConfirm: (withAlarm: boolean) => void;
  onClose: () => void;
}

export function SleepAlarmModal({ onConfirm, onClose }: SleepAlarmModalProps) {
  const [withAlarm, setWithAlarm] = useState(true);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
      <div className="clay-card w-full max-w-xs rounded-3xl bg-[#FFF7F5] p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#2D231E] bg-[#FDE4EA]">
              <Moon className="h-4 w-4 text-[#D95C78]" />
            </div>
            <h3 className="font-display text-base font-bold text-[#2D231E]">Sebelum Tidur:</h3>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="rounded-lg border border-[#2D231E]/40 bg-white p-1 hover:bg-[#f6efe4]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <p className="mt-2 text-xs text-[#6E5D53]">
          Mau pasang alarm biar bangun pagi jam 07.00 atau tidur santai tanpa alarm?
        </p>

        <div className="mt-3.5 space-y-2.5">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setWithAlarm(true);
            }}
            className={`flex w-full items-center justify-between rounded-2xl border-2 px-3.5 py-2.5 text-left text-xs font-bold transition-colors ${
              withAlarm
                ? 'border-[#D95C78] bg-[#FFE8EE] text-[#2D231E]'
                : 'border-[#2D231E]/25 bg-white text-[#6E5D53]'
            }`}
          >
            <span className="flex items-center gap-2">
              <AlarmClock className="h-4 w-4 text-[#D95C78]" />
              Pasang Alarm (pukul 07.00)
            </span>
            <span
              className={`h-4 w-4 rounded-full border-2 ${
                withAlarm ? 'border-[#D95C78] bg-[#D95C78]' : 'border-[#6E5D53]/50 bg-white'
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setWithAlarm(false);
            }}
            className={`flex w-full items-center justify-between rounded-2xl border-2 px-3.5 py-2.5 text-left text-xs font-bold transition-colors ${
              !withAlarm
                ? 'border-[#D95C78] bg-[#FFE8EE] text-[#2D231E]'
                : 'border-[#2D231E]/25 bg-white text-[#6E5D53]'
            }`}
          >
            <span>Tidak</span>
            <span
              className={`h-4 w-4 rounded-full border-2 ${
                !withAlarm ? 'border-[#D95C78] bg-[#D95C78]' : 'border-[#6E5D53]/50 bg-white'
              }`}
            />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.playRomanticChime();
            onConfirm(withAlarm);
          }}
          className="clay-btn mt-4 w-full rounded-2xl bg-[#E98A9F] py-2.5 text-xs font-bold text-white hover:bg-[#dc758c]"
        >
          OK
        </button>
      </div>
    </div>
  );
}
