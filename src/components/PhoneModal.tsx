import {
  HeartHandshake,
  MessageCircle,
  Phone,
  PhoneOff,
  Send,
  ShoppingBag,
  Sparkles,
  Video,
  Wallet,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { soundEngine } from '../audio/soundEngine';
import {
  ChatMessage,
  CoupleRoomState,
  GENERAL_GOFOOD_ITEMS,
  MemberState,
  formatRupiah,
} from '../types/game';
import { createChibiCharacter, updateChibiStyle } from '../three/chibiCharacter';

export type PhoneTab = 'chat' | 'call' | 'gofood' | 'transfer' | 'bujuk';

interface PhoneModalProps {
  initialTab: PhoneTab;
  player: MemberState;
  partner: MemberState | null;
  room: CoupleRoomState;
  messages: ChatMessage[];
  onSendMessage: (text: string, kind?: ChatMessage['kind']) => void;
  onSendGoFood: (itemName: string, price: number, isFav: boolean) => void;
  onTransferToPartner: (amount: number) => void;
  onDepositSharedSavings: (amount: number) => void;
  onQuickRequest: (type: 'kopi' | 'jemput' | 'makan') => void;
  onCallAction: (mode: 'audio' | 'video', topic: string) => void;
  onBujukAction: (method: 'maaf' | 'gombal' | 'vc' | 'gofood_fav') => void;
  onClose: () => void;
}

function DualVideoCallView({
  player,
  partner,
}: {
  player: MemberState;
  partner: MemberState;
}) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    let renderer: THREE.WebGLRenderer | null = null;
    let frame = 0;

    try {
      const w = el.clientWidth || 320;
      const h = el.clientHeight || 190;
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      renderer.setSize(w, h);
      el.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const cam = new THREE.PerspectiveCamera(40, w / h, 0.1, 30);
      cam.position.set(0, 1.35, 3.15);

      scene.add(new THREE.HemisphereLight(0xfff5eb, 0x8f7765, 1.25));
      const key = new THREE.DirectionalLight(0xffffff, 1.15);
      key.position.set(2, 4, 4);
      scene.add(key);

      const leftRig = createChibiCharacter(player.role, player.personality);
      updateChibiStyle(leftRig, player.personality, player.isNgambek, false);
      leftRig.root.position.set(-0.78, 0, 0);
      leftRig.root.rotation.y = player.isNgambek ? -0.65 : 0.15;
      scene.add(leftRig.root);

      const rightRig = createChibiCharacter(partner.role, partner.personality);
      updateChibiStyle(rightRig, partner.personality, partner.isNgambek, false);
      rightRig.root.position.set(0.78, 0, 0);
      rightRig.root.rotation.y = partner.isNgambek ? 0.65 : -0.15;
      scene.add(rightRig.root);

      const clock = new THREE.Clock();

      const animate = () => {
        frame = requestAnimationFrame(animate);
        const t = clock.getElapsedTime();
        leftRig.bodyGroup.position.y = Math.sin(t * 2.2) * 0.025;
        rightRig.bodyGroup.position.y = Math.sin(t * 2.2 + 1.1) * 0.025;
        renderer?.render(scene, cam);
      };
      animate();

      return () => {
        cancelAnimationFrame(frame);
        renderer?.dispose();
        if (renderer?.domElement.parentNode === el) {
          el.removeChild(renderer.domElement);
        }
      };
    } catch {
      setFallback(true);
    }
  }, [player, partner]);

  return (
    <div className="relative overflow-hidden rounded-2xl border-2 border-[#2D231E] bg-gradient-to-r from-[#FCE5D8] via-[#FFF6EC] to-[#E3F1EA]">
      <div className="absolute inset-y-0 left-1/2 w-[2px] -translate-x-1/2 bg-[#2D231E]/25" />
      {fallback ? (
        <div className="grid h-44 grid-cols-2 items-center text-center text-xs font-bold">
          <div>{player.nickname}</div>
          <div>{partner.nickname}</div>
        </div>
      ) : (
        <div ref={mountRef} className="h-44 w-full" />
      )}
      <div className="grid grid-cols-2 border-t border-[#2D231E]/20 bg-white/80 px-3 py-1.5 text-center text-[11px] font-bold">
        <div>
          {player.nickname} {player.isNgambek ? '(Lagi Ngambek)' : '(Tersenyum)'}
        </div>
        <div>
          {partner.nickname} {partner.isNgambek ? '(Cemberut)' : '(Tersenyum)'}
        </div>
      </div>
    </div>
  );
}

export function PhoneModal({
  initialTab,
  player,
  partner,
  room,
  messages,
  onSendMessage,
  onSendGoFood,
  onTransferToPartner,
  onDepositSharedSavings,
  onQuickRequest,
  onCallAction,
  onBujukAction,
  onClose,
}: PhoneModalProps) {
  const [tab, setTab] = useState<PhoneTab>(initialTab);
  const [chatInput, setChatInput] = useState('');
  const [transferNominal, setTransferNominal] = useState('50000');
  const [callMode, setCallMode] = useState<'idle' | 'audio' | 'video'>('idle');
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, tab]);

  const partnerName = partner?.nickname || 'Ayang';
  const partnerFavFood = partner?.favoriteFood || 'Seblak Ceker';
  const partnerFavDrink = partner?.favoriteDrink || 'Boba Brown Sugar';

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    soundEngine.playClick();
    onSendMessage(chatInput.trim(), 'chat');
    setChatInput('');
  };

  const tabs: { id: PhoneTab; label: string; icon: typeof MessageCircle; highlight?: boolean }[] = [
    { id: 'chat', label: 'Chat WA', icon: MessageCircle },
    { id: 'call', label: 'Telepon / VC', icon: Video },
    { id: 'gofood', label: 'GoFood-in', icon: ShoppingBag },
    { id: 'transfer', label: 'Transfer', icon: Wallet },
    ...(partner?.isNgambek
      ? [{ id: 'bujuk' as const, label: 'Ngebujuk', icon: HeartHandshake, highlight: true }]
      : []),
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/45 p-3 sm:p-4">
      <div className="clay-card flex h-[86dvh] max-h-[680px] w-full max-w-md flex-col overflow-hidden rounded-3xl">
        {/* Header HP */}
        <div className="flex items-center justify-between border-b-2 border-[#2D231E] bg-[#F6EFE4] px-4 py-3">
          <div>
            <div className="font-display text-base font-bold text-[#2D231E]">
              HP {player.nickname}
            </div>
            <div className="text-[11px] text-[#6E5D53]">
              {partner
                ? `${partnerName} sedang ${partner.activityLabel.toLowerCase()}`
                : 'Menunggu pasangan'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="rounded-xl border border-[#2D231E] bg-white p-1.5 hover:bg-[#ebdfc9]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigasi Tab HP */}
        <div className="flex gap-1 border-b border-[#2D231E]/20 bg-[#FFFBF4] px-2 py-2 overflow-x-auto">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setTab(t.id);
                }}
                className={`flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                  active
                    ? 'border-[#2D231E] bg-[#E85D4A] text-white'
                    : t.highlight
                      ? 'border-[#E85D4A] bg-[#FFE7DF] text-[#A33022]'
                      : 'border-transparent bg-[#F6EFE4] text-[#2D231E] hover:border-[#2D231E]/40'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Konten Tab */}
        <div className="clay-scroll flex-1 overflow-y-auto p-3.5">
          {tab === 'chat' && (
            <div className="flex h-full flex-col">
              {/* Tombol Minta Cepat */}
              <div className="mb-2.5 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onQuickRequest('kopi');
                  }}
                  className="rounded-xl border border-[#2D231E] bg-[#FFF2D6] px-2.5 py-1 text-[11px] font-bold hover:bg-[#fbe6b5]"
                >
                  Ayang mau kopi/boba dong
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onQuickRequest('jemput');
                  }}
                  className="rounded-xl border border-[#2D231E] bg-[#E3F4EB] px-2.5 py-1 text-[11px] font-bold hover:bg-[#cbead9]"
                >
                  Nanti jemput aku ya
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onQuickRequest('makan');
                  }}
                  className="rounded-xl border border-[#2D231E] bg-[#FFE7DF] px-2.5 py-1 text-[11px] font-bold hover:bg-[#ffd6c9]"
                >
                  Transferin buat makan siang ya
                </button>
              </div>

              {/* Daftar Pesan WA */}
              <div className="clay-scroll flex-1 space-y-2 overflow-y-auto rounded-2xl border border-[#2D231E]/20 bg-[#F3ECE0] p-3">
                {messages.length === 0 && (
                  <p className="py-8 text-center text-xs text-[#6E5D53]">
                    Belum ada obrolan hari ini. Sapa {partnerName} dulu yuk!
                  </p>
                )}
                {messages.map((m) => {
                  const isMine = m.senderUid === player.uid;
                  const isSystem = m.kind === 'system';
                  if (isSystem) {
                    return (
                      <div
                        key={m.id}
                        className="mx-auto max-w-[90%] rounded-xl bg-white/80 px-3 py-1.5 text-center text-[11px] font-medium text-[#6E5D53]"
                      >
                        {m.text}
                      </div>
                    );
                  }
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[82%] rounded-2xl border border-[#2D231E] px-3 py-2 text-xs leading-relaxed ${
                          isMine
                            ? 'bg-[#DCF4E6] text-[#1D2D24]'
                            : 'bg-white text-[#2D231E]'
                        }`}
                      >
                        <div className="mb-0.5 text-[10px] font-bold opacity-70">
                          {m.senderName}
                        </div>
                        {m.text}
                      </div>
                    </div>
                  );
                })}
                <div ref={chatEndRef} />
              </div>

              <form onSubmit={handleSendChat} className="mt-2.5 flex gap-2">
                <input
                  type="text"
                  maxLength={240}
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Ketik pesan ke pasangan (sensor otomatis aktif)..."
                  className="flex-1 rounded-xl border-2 border-[#2D231E] bg-white px-3 py-2 text-xs outline-none focus:border-[#E85D4A]"
                />
                <button
                  type="submit"
                  className="clay-btn flex items-center justify-center rounded-xl bg-[#3D9970] px-3.5 text-white"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </div>
          )}

          {tab === 'call' && (
            <div className="space-y-4">
              {callMode === 'video' && partner ? (
                <DualVideoCallView player={player} partner={partner} />
              ) : (
                <div className="clay-card-soft rounded-2xl p-5 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#2D231E] bg-[#FFE7DF]">
                    {callMode === 'audio' ? (
                      <Phone className="h-6 w-6 text-[#3D9970]" />
                    ) : (
                      <Video className="h-6 w-6 text-[#E85D4A]" />
                    )}
                  </div>
                  <div className="mt-2 font-display text-lg font-bold">
                    {callMode === 'audio'
                      ? `Sedang Teleponan bareng ${partnerName}`
                      : `Hubungi ${partnerName} Sekarang`}
                  </div>
                  <p className="mt-1 text-xs text-[#6E5D53]">
                    {callMode === 'audio'
                      ? 'Pilih topik obrolan hangat di bawah ini biar makin dekat.'
                      : 'Telepon suara atau Video Call tatap muka 3D langsung menaikkan bar Komunikasi.'}
                  </p>
                </div>
              )}

              {callMode === 'idle' ? (
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playPhoneRing();
                      setCallMode('audio');
                      onCallAction('audio', 'Sapa kangen lewat telepon');
                    }}
                    className="clay-btn flex flex-col items-center gap-1.5 rounded-2xl bg-[#3D9970] py-4 text-xs font-bold text-white"
                  >
                    <Phone className="h-5 w-5" />
                    Telepon Suara
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playPhoneRing();
                      setCallMode('video');
                      onCallAction('video', 'Video call tatap muka');
                    }}
                    className="clay-btn flex flex-col items-center gap-1.5 rounded-2xl bg-[#E85D4A] py-4 text-xs font-bold text-white"
                  >
                    <Video className="h-5 w-5" />
                    Video Call 3D
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="text-xs font-bold text-[#2D231E]">
                    Pilih Topik Obrolan Hangat:
                  </div>
                  {[
                    'Ceritain hari kamu tadi dong, capek nggak?',
                    'Nanti akhir pekan kita jalan ke kafe yuk!',
                    'Aku kangen banget sama suara & senyummu.',
                    'Udah makan belum? Jangan sampai telat makan ya.',
                  ].map((topic) => (
                    <button
                      key={topic}
                      type="button"
                      onClick={() => {
                        soundEngine.playRomanticChime();
                        onCallAction(callMode, topic);
                      }}
                      className="w-full rounded-xl border border-[#2D231E] bg-[#F6EFE4] px-3 py-2.5 text-left text-xs font-semibold hover:bg-[#ebdcca]"
                    >
                      {topic}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setCallMode('idle');
                    }}
                    className="clay-btn flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#A33022] py-2.5 text-xs font-bold text-white"
                  >
                    <PhoneOff className="h-4 w-4" />
                    Tutup Panggilan
                  </button>
                </div>
              )}
            </div>
          )}

          {tab === 'gofood' && (
            <div className="space-y-3">
              <div className="rounded-2xl border border-[#2D231E] bg-[#FFF4DC] p-3 text-xs">
                <div className="font-bold text-[#2D231E]">
                  Kirim GoFood-in ke Lokasi {partnerName}
                </div>
                <div className="mt-0.5 text-[#6E5D53]">
                  Saldo kamu: <span className="tabular-nums font-bold text-[#2D231E]">{formatRupiah(player.personalMoney)}</span>. Mengirim makanan/minuman favoritnya memberi bonus ekstra & mencairkan ngambek!
                </div>
              </div>

              <div className="text-xs font-bold text-[#E85D4A]">
                Selera Favorit {partnerName}
              </div>
              <div className="space-y-2">
                {[
                  { name: partnerFavFood, price: 35000, tag: 'Makanan Favoritnya' },
                  { name: partnerFavDrink, price: 25000, tag: 'Minuman Favoritnya' },
                ].map((fav) => (
                  <div
                    key={fav.name}
                    className="flex items-center justify-between rounded-2xl border-2 border-[#E85D4A] bg-[#FFEFE9] p-3"
                  >
                    <div>
                      <div className="text-[10px] font-bold text-[#E85D4A]">
                        {fav.tag} (Bonus Ekstra!)
                      </div>
                      <div className="text-xs font-bold text-[#2D231E]">{fav.name}</div>
                      <div className="tabular-nums text-[11px] font-semibold text-[#6E5D53]">
                        {formatRupiah(fav.price)}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={player.personalMoney < fav.price}
                      onClick={() => {
                        soundEngine.playCoin();
                        onSendGoFood(fav.name, fav.price, true);
                      }}
                      className="clay-btn rounded-xl bg-[#E85D4A] px-3.5 py-2 text-xs font-bold text-white disabled:opacity-45"
                    >
                      Kirim
                    </button>
                  </div>
                ))}
              </div>

              <div className="pt-1 text-xs font-bold text-[#2D231E]">Menu Umum Lainnya</div>
              <div className="space-y-2">
                {GENERAL_GOFOOD_ITEMS.map((item) => {
                  const isFav =
                    item.name.toLowerCase() === partnerFavFood.toLowerCase() ||
                    item.name.toLowerCase() === partnerFavDrink.toLowerCase();
                  return (
                    <div
                      key={item.name}
                      className="flex items-center justify-between rounded-2xl border border-[#2D231E] bg-[#F6EFE4] p-2.5"
                    >
                      <div>
                        <div className="text-xs font-bold text-[#2D231E]">{item.name}</div>
                        <div className="tabular-nums text-[11px] text-[#6E5D53]">
                          {formatRupiah(item.price)}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={player.personalMoney < item.price}
                        onClick={() => {
                          soundEngine.playCoin();
                          onSendGoFood(item.name, item.price, isFav);
                        }}
                        className="clay-btn rounded-xl bg-[#3D9970] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-45"
                      >
                        Pesan
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'transfer' && (
            <div className="space-y-4">
              <div className="clay-card-soft rounded-2xl p-3.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#6E5D53]">Dompet Pribadi Kamu</span>
                  <span className="tabular-nums font-bold text-[#2D231E]">
                    {formatRupiah(player.personalMoney)}
                  </span>
                </div>
                <div className="mt-1.5 flex justify-between">
                  <span className="text-[#6E5D53]">Tabungan Bersama</span>
                  <span className="tabular-nums font-bold text-[#3D9970]">
                    {formatRupiah(room.sharedSavings)}
                  </span>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#2D231E]">
                  Nominal Transfer Bebas (Rp)
                </label>
                <input
                  type="number"
                  min={1000}
                  step={5000}
                  value={transferNominal}
                  onChange={(e) => setTransferNominal(e.target.value)}
                  className="tabular-nums w-full rounded-xl border-2 border-[#2D231E] bg-white px-3.5 py-2.5 text-sm font-bold outline-none focus:border-[#E85D4A]"
                />
                <div className="mt-2 flex gap-2">
                  {[25000, 50000, 100000, 250000].map((nom) => (
                    <button
                      key={nom}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setTransferNominal(String(nom));
                      }}
                      className="flex-1 rounded-lg border border-[#2D231E] bg-[#F6EFE4] py-1.5 text-[11px] font-bold hover:bg-[#e8dcc7]"
                    >
                      {nom / 1000}rb
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={
                    Number(transferNominal) <= 0 ||
                    Number(transferNominal) > player.personalMoney
                  }
                  onClick={() => {
                    soundEngine.playCoin();
                    onTransferToPartner(Number(transferNominal));
                  }}
                  className="clay-btn w-full rounded-2xl bg-[#E85D4A] py-3 text-xs font-bold text-white disabled:opacity-45"
                >
                  Transfer ke Dompet {partnerName}
                </button>
                <button
                  type="button"
                  disabled={
                    Number(transferNominal) <= 0 ||
                    Number(transferNominal) > player.personalMoney
                  }
                  onClick={() => {
                    soundEngine.playCoin();
                    onDepositSharedSavings(Number(transferNominal));
                  }}
                  className="clay-btn w-full rounded-2xl bg-[#3D9970] py-3 text-xs font-bold text-white disabled:opacity-45"
                >
                  Masukin ke Tabungan Bersama (Buat Hunian/Date)
                </button>
              </div>
            </div>
          )}

          {tab === 'bujuk' && partner && (
            <div className="space-y-3">
              <div className="rounded-2xl border-2 border-[#E85D4A] bg-[#FFE7DF] p-3.5 text-xs">
                <div className="font-bold text-[#A33022]">
                  Mode Ngebujuk: {partnerName} Lagi Ngambek!
                </div>
                <div className="mt-1 text-[#2D231E]">
                  Alasan: {partner.ngambekReason || 'Lagi kesel sama sikapmu barusan.'}
                </div>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={player.personalMoney < 35000}
                  onClick={() => {
                    soundEngine.playRomanticChime();
                    onBujukAction('gofood_fav');
                  }}
                  className="clay-btn flex w-full items-center justify-between rounded-2xl bg-[#FFF4DC] px-4 py-3 text-left text-xs font-bold disabled:opacity-45"
                >
                  <span>GoFood-in {partnerFavFood} Favoritnya</span>
                  <span className="tabular-nums text-[#E85D4A]">Rp 35.000</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playRomanticChime();
                    onBujukAction('maaf');
                  }}
                  className="clay-btn flex w-full items-center gap-2 rounded-2xl bg-[#FFFBF4] px-4 py-3 text-left text-xs font-bold"
                >
                  <HeartHandshake className="h-4 w-4 text-[#3D9970]" />
                  Minta Maaf Tulus & Akui Salah
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playRomanticChime();
                    onBujukAction('gombal');
                  }}
                  className="clay-btn flex w-full items-center gap-2 rounded-2xl bg-[#FFFBF4] px-4 py-3 text-left text-xs font-bold"
                >
                  <Sparkles className="h-4 w-4 text-[#E59F24]" />
                  Rayu Manja & Gombalin Biar Ketawa
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playPhoneRing();
                    setTab('call');
                    setCallMode('video');
                    onBujukAction('vc');
                  }}
                  className="clay-btn flex w-full items-center gap-2 rounded-2xl bg-[#E85D4A] px-4 py-3 text-left text-xs font-bold text-white"
                >
                  <Video className="h-4 w-4" />
                  Video Call Sekarang & Tatap Muka
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
