import { Check, Copy, HeartHandshake, Lock, Shield, Sliders, User } from 'lucide-react';
import { useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import {
  ActivityPath,
  CharacterConfig,
  FAVORITE_DRINK_PRESETS,
  FAVORITE_FOOD_PRESETS,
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
  const [role, setRole] = useState<RoleType>(initialConfig?.role || 'cowok');
  const [activityPath, setActivityPath] = useState<ActivityPath>(
    initialConfig?.activityPath || 'kerja',
  );
  const [favoriteFood, setFavoriteFood] = useState(
    initialConfig?.favoriteFood || 'Nasi Goreng Spesial',
  );
  const [favoriteDrink, setFavoriteDrink] = useState(
    initialConfig?.favoriteDrink || 'Es Kopi Susu Gula Aren',
  );
  const [personality, setPersonality] = useState<PersonalityType>(
    initialConfig?.personality || 'bucin',
  );
  const [jealousyLevel, setJealousyLevel] = useState(
    initialConfig?.jealousyLevel ?? 55,
  );
  const [possessiveLevel, setPossessiveLevel] = useState(
    initialConfig?.possessiveLevel ?? 45,
  );
  const [noOppositeSexFriends, setNoOppositeSexFriends] = useState(
    initialConfig?.noOppositeSexFriends ?? false,
  );
  const [protectiveLevel, setProtectiveLevel] = useState(
    initialConfig?.protectiveLevel ?? 75,
  );

  const [partnerCodeInput, setPartnerCodeInput] = useState('');
  const [copied, setCopied] = useState(false);
  const [formError, setFormError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    soundEngine.playClick();
    if (!nickname.trim()) {
      setFormError('Isi nama panggilan dulu ya biar pasanganmu gampang manggil.');
      return;
    }
    if (!favoriteFood.trim() || !favoriteDrink.trim()) {
      setFormError('Jangan lupa isi makanan & minuman favoritmu!');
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

  return (
    <div className="flex h-[100dvh] w-screen items-center justify-center overflow-y-auto bg-gradient-to-b from-[#FDECE2] via-[#FFFBF4] to-[#F4E6D4] p-3 sm:p-6">
      <form
        onSubmit={handleSubmit}
        className="clay-card clay-scroll my-auto max-h-[94dvh] w-full max-w-2xl overflow-y-auto rounded-3xl p-5 sm:p-7"
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#2D231E]">
              Atur Karakter & Sifat Pasangan
            </h2>
            <p className="text-xs text-[#6E5D53]">
              Kenalkan dirimu & aturan main hubungan biar makin realistis.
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

        {/* Bagian 1: Profil Dasar */}
        <div className="mt-5 space-y-4">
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
                placeholder="Misal: Dika atau Bella"
                className="w-full rounded-xl border-2 border-[#2D231E] bg-white px-3.5 py-2.5 text-sm font-medium outline-none focus:border-[#E85D4A]"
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
                    className={`rounded-xl border-2 border-[#2D231E] py-2.5 text-xs font-bold transition-colors ${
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

          {/* Jalur Aktivitas */}
          <div>
            <label className="mb-1 block text-xs font-bold text-[#2D231E]">
              Jalur Aktivitas Harian
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setActivityPath('kerja');
                }}
                className={`rounded-2xl border-2 border-[#2D231E] p-3 text-left transition-colors ${
                  activityPath === 'kerja'
                    ? 'bg-[#3D9970] text-white'
                    : 'bg-[#F6EFE4] text-[#2D231E]'
                }`}
              >
                <div className="text-xs font-bold">Jalur Kerja</div>
                <div className="mt-0.5 text-[11px] opacity-85">
                  Kerja pagi–sore buat nambah uang pribadi & tabungan.
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setActivityPath('santai');
                }}
                className={`rounded-2xl border-2 border-[#2D231E] p-3 text-left transition-colors ${
                  activityPath === 'santai'
                    ? 'bg-[#E59F24] text-[#2D231E]'
                    : 'bg-[#F6EFE4] text-[#2D231E]'
                }`}
              >
                <div className="text-xs font-bold">Nggak Kerja / Santai</div>
                <div className="mt-0.5 text-[11px] opacity-85">
                  Bebas olahraga pilates, yoga, lari, atau nongkrong.
                </div>
              </button>
            </div>
          </div>

          {/* Makanan & Minuman Favorit */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#2D231E]">
                Makanan Favorit (buat GoFood-in)
              </label>
              <input
                type="text"
                maxLength={38}
                value={favoriteFood}
                onChange={(e) => setFavoriteFood(e.target.value)}
                className="w-full rounded-xl border-2 border-[#2D231E] bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-[#E85D4A]"
              />
              <div className="mt-1.5 flex flex-wrap gap-1">
                {FAVORITE_FOOD_PRESETS.slice(0, 4).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setFavoriteFood(f);
                    }}
                    className="rounded-lg border border-[#2D231E]/40 bg-[#F6EFE4] px-2 py-0.5 text-[10px] font-semibold hover:bg-[#ebdfc9]"
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#2D231E]">
                Minuman Favorit (buat GoFood-in)
              </label>
              <input
                type="text"
                maxLength={38}
                value={favoriteDrink}
                onChange={(e) => setFavoriteDrink(e.target.value)}
                className="w-full rounded-xl border-2 border-[#2D231E] bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-[#E85D4A]"
              />
              <div className="mt-1.5 flex flex-wrap gap-1">
                {FAVORITE_DRINK_PRESETS.slice(0, 4).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setFavoriteDrink(d);
                    }}
                    className="rounded-lg border border-[#2D231E]/40 bg-[#F6EFE4] px-2 py-0.5 text-[10px] font-semibold hover:bg-[#ebdfc9]"
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Kepribadian Dasar */}
          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#2D231E]">
              Kepribadian Dasar (Membentuk Warna Baju, Helm & Gaya Bicara)
            </label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {PERSONALITY_LIST.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setPersonality(item.id);
                  }}
                  className={`flex items-start gap-2.5 rounded-2xl border-2 border-[#2D231E] p-2.5 text-left transition-colors ${
                    personality === item.id
                      ? 'bg-[#FFE7DF]'
                      : 'bg-[#F6EFE4] hover:bg-[#efe4d2]'
                  }`}
                >
                  <span
                    className="mt-0.5 h-4 w-4 shrink-0 rounded-full border border-[#2D231E]"
                    style={{ backgroundColor: item.outfitColor }}
                  />
                  <div>
                    <div className="text-xs font-bold text-[#2D231E]">{item.label}</div>
                    <div className="text-[11px] leading-snug text-[#6E5D53]">
                      {item.shortDesc}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Slider Sifat Terhadap Pasangan */}
          <div className="clay-card-soft rounded-2xl p-4">
            <div className="mb-3 flex items-center gap-1.5 text-xs font-bold text-[#2D231E]">
              <Sliders className="h-4 w-4 text-[#E85D4A]" />
              Pengaturan Sifat Terhadap Pasangan
            </div>

            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs font-semibold">
                  <span>Tingkat Cemburuan</span>
                  <span className="tabular-nums font-bold text-[#E85D4A]">
                    {jealousyLevel}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={jealousyLevel}
                  onChange={(e) => setJealousyLevel(Number(e.target.value))}
                  className="mt-1 w-full accent-[#E85D4A]"
                />
                <p className="text-[10px] text-[#6E5D53]">
                  Semakin tinggi, semakin sensitif mood turun kalau pasangan pergi tanpa kabar.
                </p>
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold">
                  <span>Tingkat Posesif</span>
                  <span className="tabular-nums font-bold text-[#E85D4A]">
                    {possessiveLevel}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={possessiveLevel}
                  onChange={(e) => setPossessiveLevel(Number(e.target.value))}
                  className="mt-1 w-full accent-[#E85D4A]"
                />
                <label className="mt-1.5 flex cursor-pointer items-center gap-2 text-xs font-medium text-[#2D231E]">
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

              <div>
                <div className="flex justify-between text-xs font-semibold">
                  <span className="flex items-center gap-1">
                    <Shield className="h-3.5 w-3.5 text-[#3D9970]" />
                    Tingkat Protektif
                  </span>
                  <span className="tabular-nums font-bold text-[#3D9970]">
                    {protectiveLevel}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={protectiveLevel}
                  onChange={(e) => setProtectiveLevel(Number(e.target.value))}
                  className="mt-1 w-full accent-[#3D9970]"
                />
                <p className="text-[10px] text-[#6E5D53]">
                  Di atas 70%, saat lagi kerja sibuk otomatis muncul opsi kirim Penjaga / Driver Pribadi buat nemenin pasangan.
                </p>
              </div>
            </div>
          </div>

          {/* Ikatan Pasangan Eksklusif (Mode Online) */}
          {mode === 'online' && myPairCode && (
            <div className="clay-card-soft rounded-2xl p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#2D231E]">
                  {isPaired ? (
                    <Lock className="h-4 w-4 text-[#3D9970]" />
                  ) : (
                    <HeartHandshake className="h-4 w-4 text-[#E85D4A]" />
                  )}
                  Ikatan Pasangan Eksklusif (Anti-Selingkuh)
                </div>
                {isPaired && (
                  <span className="text-[11px] font-bold text-[#3D9970]">
                    Sudah Terikat Permanen
                  </span>
                )}
              </div>

              <div className="mt-2.5 flex items-center justify-between rounded-xl border border-[#2D231E] bg-white px-3 py-2">
                <div>
                  <div className="text-[10px] text-[#6E5D53]">Kode Pasangan Permanen Kamu</div>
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
                <div className="mt-3">
                  <label className="mb-1 block text-[11px] font-semibold text-[#6E5D53]">
                    Punya kode pasangan dari HP pacarmu? Masukkan di sini untuk langsung terhubung:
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
                      {pairLoading ? 'Menghubungkan...' : 'Tambah Pasangan'}
                    </button>
                  </div>
                </div>
              )}

              {pairError && (
                <div className="mt-2 text-xs font-semibold text-[#E85D4A]">{pairError}</div>
              )}
            </div>
          )}
        </div>

        {formError && (
          <div className="mt-3 rounded-xl border border-[#E85D4A] bg-[#FDECE9] px-3 py-2 text-xs font-semibold text-[#A33022]">
            {formError}
          </div>
        )}

        <button
          type="submit"
          className="clay-btn mt-5 w-full rounded-2xl bg-[#E85D4A] py-3.5 text-sm font-bold text-white hover:bg-[#d7503e]"
        >
          {mode === 'online'
            ? isPaired
              ? 'Masuk ke Dunia Pasangan'
              : 'Simpan Profil & Tunggu / Sambungkan Pasangan'
            : 'Mulai Simulasi Sekarang'}
        </button>
      </form>
    </div>
  );
}
