import {
  Check,
  CheckCheck,
  HeartHandshake,
  MessageCircle,
  Phone,
  PhoneOff,
  Plus,
  ReceiptText,
  Search,
  Send,
  ShoppingBag,
  Sparkles,
  Star,
  User,
  Video,
  Wallet,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { soundEngine } from '../audio/soundEngine';
import {
  animateHumanCharacter,
  createHumanCharacter,
  updateHumanStyle,
} from '../three/humanCharacter';
import {
  ChatMessage,
  CoupleRoomState,
  GOFOOD_RESTAURANTS,
  MemberState,
  formatRupiah,
} from '../types/game';

export type PhoneTab = 'chat' | 'call' | 'gofood' | 'transfer' | 'bujuk';

interface PhoneModalProps {
  initialTab: PhoneTab;
  player: MemberState;
  partner: MemberState | null;
  room: CoupleRoomState;
  messages: ChatMessage[];
  onSendMessage: (text: string, kind?: ChatMessage['kind']) => void;
  onSendGoFood: (itemName: string, price: number, isFav: boolean) => void;
  onTransferToPartner: (amount: number, sendReceipt?: boolean) => void;
  onDepositSharedSavings: (amount: number) => void;
  onQuickRequest: (type: 'kopi' | 'jemput' | 'makan') => void;
  onStartPhoneCall: () => void;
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
      const h = el.clientHeight || 195;
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      renderer.setSize(w, h);
      el.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const cam = new THREE.PerspectiveCamera(36, w / h, 0.1, 20);
      cam.position.set(0, 1.4, 2.25);
      cam.lookAt(0, 1.32, 0);

      scene.add(new THREE.HemisphereLight(0xfff5eb, 0x8f7765, 1.25));
      const key = new THREE.DirectionalLight(0xffffff, 1.15);
      key.position.set(2, 4, 4);
      scene.add(key);

      const leftRig = createHumanCharacter(
        player.role,
        player.personality,
        player.hairColor || '#2D201B',
        player.accessory || 'none',
      );
      updateHumanStyle(
        leftRig,
        player.role,
        player.personality,
        player.hairColor || '#2D201B',
        player.accessory || 'none',
        player.isNgambek,
        'idle',
      );
      leftRig.root.position.set(-0.46, 0, 0);
      leftRig.root.rotation.y = player.isNgambek ? -0.55 : 0.16;
      scene.add(leftRig.root);

      const rightRig = createHumanCharacter(
        partner.role,
        partner.personality,
        partner.hairColor || '#5C3A2B',
        partner.accessory || 'none',
      );
      updateHumanStyle(
        rightRig,
        partner.role,
        partner.personality,
        partner.hairColor || '#5C3A2B',
        partner.accessory || 'none',
        partner.isNgambek,
        'idle',
      );
      rightRig.root.position.set(0.46, 0, 0);
      rightRig.root.rotation.y = partner.isNgambek ? 0.55 : -0.16;
      scene.add(rightRig.root);

      const clock = new THREE.Clock();

      const animate = () => {
        frame = requestAnimationFrame(animate);
        const dt = Math.min(clock.getDelta(), 0.05);
        const t = clock.getElapsedTime();
        animateHumanCharacter(leftRig, t, dt, 0, 'idle');
        animateHumanCharacter(rightRig, t + 0.9, dt, 0, 'idle');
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
      <div className="grid grid-cols-2 border-t border-[#2D231E]/20 bg-white/85 px-3 py-1.5 text-center text-[11px] font-bold">
        <div>
          {player.nickname} {player.isNgambek ? '(Lagi Bete)' : '(Senyum)'}
        </div>
        <div>
          {partner.nickname} {partner.isNgambek ? '(Cemberut)' : '(Senyum)'}
        </div>
      </div>
    </div>
  );
}

function formatMsgTime(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`;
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
  onStartPhoneCall,
  onCallAction,
  onBujukAction,
  onClose,
}: PhoneModalProps) {
  const [tab, setTab] = useState<PhoneTab>(initialTab);
  const [chatInput, setChatInput] = useState('');
  const [transferNominal, setTransferNominal] = useState('50000');
  const [sendReceipt, setSendReceipt] = useState(true);
  const [goFoodSearch, setGoFoodSearch] = useState('');
  const [goFoodOrderedToast, setGoFoodOrderedToast] = useState<string | null>(null);
  const [videoCallActive, setVideoCallActive] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, tab]);

  const partnerName = partner?.nickname || 'Ayang';
  const partnerFavFood = partner?.favoriteFood || 'Seblak Ceker';
  const partnerFavDrink = partner?.favoriteDrink || 'Matcha Latte';

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    soundEngine.playClick();
    onSendMessage(chatInput.trim(), 'chat');
    setChatInput('');
  };

  const tabs: { id: PhoneTab; label: string; icon: typeof MessageCircle; highlight?: boolean }[] = [
    { id: 'chat', label: 'WhatsApp', icon: MessageCircle },
    { id: 'call', label: 'Telpon / VC', icon: Phone },
    { id: 'gofood', label: 'GoFood', icon: ShoppingBag },
    { id: 'transfer', label: 'Transfer', icon: Wallet },
    ...(partner?.isNgambek
      ? [{ id: 'bujuk' as const, label: 'Ngebujuk', icon: HeartHandshake, highlight: true }]
      : []),
  ];

  // Combine partner favorites + realistic GoFood restaurants list
  const allRestaurants = [
    {
      id: 'fav_food',
      name: partnerFavFood,
      rating: '4.9',
      reviews: '10rb+',
      eta: '22 min',
      price: 35000,
      kind: 'makanan' as const,
      accentColor: '#E85D4A',
      isFav: true,
    },
    {
      id: 'fav_drink',
      name: partnerFavDrink,
      rating: '4.9',
      reviews: '8rb+',
      eta: '16 min',
      price: 25000,
      kind: 'minuman' as const,
      accentColor: '#3D9970',
      isFav: true,
    },
    ...GOFOOD_RESTAURANTS.map((r) => ({
      ...r,
      isFav:
        r.name.toLowerCase().includes(partnerFavFood.toLowerCase()) ||
        r.name.toLowerCase().includes(partnerFavDrink.toLowerCase()),
    })),
  ].filter((r) => r.name.toLowerCase().includes(goFoodSearch.trim().toLowerCase()));

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/45 p-3 sm:p-4">
      <div className="clay-card flex h-[86dvh] max-h-[690px] w-full max-w-md flex-col overflow-hidden rounded-3xl">
        {/* Header HP Bergaya Kontak WA */}
        <div className="flex items-center justify-between border-b-2 border-[#2D231E] bg-[#F6EFE4] px-4 py-2.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#2D231E] bg-[#FCE2E8]">
              <User className="h-4 w-4 text-[#D95C78]" />
            </div>
            <div>
              <div className="font-display text-sm font-bold text-[#2D231E]">
                {partnerName} ♡
              </div>
              <div className="text-[11px] font-semibold text-[#3D9970]">
                {partner ? `Online · ${partner.activityLabel}` : 'Menunggu pasangan'}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              title="Video Call 3D"
              onClick={() => {
                soundEngine.playPhoneRing();
                setTab('call');
                setVideoCallActive(true);
                onCallAction('video', 'Video call tatap muka bentar yuk!');
              }}
              className="rounded-xl border border-[#2D231E]/40 bg-white p-1.5 text-[#2D231E] hover:bg-[#ebdcca]"
            >
              <Video className="h-4 w-4" />
            </button>
            <button
              type="button"
              title="Telepon Ayang"
              onClick={() => {
                soundEngine.playPhoneRing();
                onStartPhoneCall();
              }}
              className="rounded-xl border border-[#2D231E]/40 bg-white p-1.5 text-[#3D9970] hover:bg-[#ebdcca]"
            >
              <Phone className="h-4 w-4" />
            </button>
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
        </div>

        {/* Navigasi Tab HP */}
        <div className="flex gap-1 overflow-x-auto border-b border-[#2D231E]/20 bg-[#FFFBF4] px-2 py-2">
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
              {/* Tombol Chat Cepat Gen-Z */}
              <div className="mb-2 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onSendMessage('Makan yuk? 🥺', 'quick');
                  }}
                  className="rounded-xl border border-[#2D231E]/35 bg-[#FFF2D6] px-2.5 py-1 text-[10px] font-bold hover:bg-[#fbe6b5]"
                >
                  Makan yuk? 🥺
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onSendMessage('Lagi dimana ayang?', 'quick');
                  }}
                  className="rounded-xl border border-[#2D231E]/35 bg-[#E3F4EB] px-2.5 py-1 text-[10px] font-bold hover:bg-[#cbead9]"
                >
                  Lagi dimana ayang?
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onSendMessage('Okeee, aku otw!', 'quick');
                  }}
                  className="rounded-xl border border-[#2D231E]/35 bg-[#E7F0FF] px-2.5 py-1 text-[10px] font-bold hover:bg-[#d3e2ff]"
                >
                  Okeee, aku otw!
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onQuickRequest('jemput');
                  }}
                  className="rounded-xl border border-[#2D231E]/35 bg-[#FFE7DF] px-2.5 py-1 text-[10px] font-bold hover:bg-[#ffd6c9]"
                >
                  Jemput aku yaa
                </button>
              </div>

              {/* Daftar Pesan WhatsApp */}
              <div className="clay-scroll flex-1 space-y-2 overflow-y-auto rounded-2xl border border-[#2D231E]/20 bg-[#ECE5DD] p-3">
                {messages.length === 0 && (
                  <p className="py-8 text-center text-xs text-[#6E5D53]">
                    Belum ada chat nih hari ini. Sapa {partnerName} dulu gih!
                  </p>
                )}
                {messages.map((m) => {
                  const isMine = m.senderUid === player.uid;
                  const isSystem = m.kind === 'system';
                  if (isSystem) {
                    return (
                      <div
                        key={m.id}
                        className="mx-auto max-w-[90%] rounded-xl bg-white/90 px-3 py-1.5 text-center text-[11px] font-medium text-[#6E5D53] shadow-xs"
                      >
                        {m.text}
                      </div>
                    );
                  }

                  // Visual Transfer Receipt Card inside WA Chat
                  if (m.kind === 'transfer' && m.text.startsWith('STRUK_TRANSFER|')) {
                    const [, amtStr, bankInfo, recipient] = m.text.split('|');
                    const amtNum = Number(amtStr || '0');
                    return (
                      <div
                        key={m.id}
                        className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                      >
                        <div className="w-[228px] overflow-hidden rounded-2xl border border-[#2D231E]/25 bg-white shadow-sm">
                          <div className="flex items-center justify-between bg-[#3D9970] px-3 py-1.5 text-[10px] font-bold text-white">
                            <span className="flex items-center gap-1">
                              <ReceiptText className="h-3.5 w-3.5" />
                              BUKTI TRANSFER BERHASIL
                            </span>
                            <Check className="h-3.5 w-3.5" />
                          </div>
                          <div className="space-y-1 p-3 text-[11px] text-[#2D231E]">
                            <div className="text-[10px] text-[#6E5D53]">Penerima</div>
                            <div className="font-bold">{recipient || `${partnerName} ♡`}</div>
                            <div className="text-[10px] text-[#6E5D53]">{bankInfo || 'BCA • 1234 5678 90'}</div>
                            <div className="border-t border-dashed border-[#2D231E]/20 pt-1.5">
                              <div className="text-[10px] text-[#6E5D53]">Nominal</div>
                              <div className="tabular-nums text-base font-bold text-[#3D9970]">
                                {formatRupiah(amtNum)}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center justify-end gap-1 bg-[#DCF8C6] px-2.5 py-1 text-[9px] text-[#6E5D53]">
                            <span>{formatMsgTime(m.createdAtMs)}</span>
                            {isMine && <CheckCheck className="h-3 w-3 text-[#34B7F1]" />}
                          </div>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[82%] rounded-2xl px-3 py-2 text-xs leading-relaxed shadow-xs ${
                          isMine
                            ? 'rounded-tr-xs bg-[#DCF8C6] text-[#1D2D24]'
                            : 'rounded-tl-xs bg-white text-[#2D231E]'
                        }`}
                      >
                        <div>{m.text}</div>
                        <div className="mt-0.5 flex items-center justify-end gap-1 text-[9px] text-[#6E5D53]">
                          <span>{formatMsgTime(m.createdAtMs)}</span>
                          {isMine && <CheckCheck className="h-3 w-3 text-[#34B7F1]" />}
                        </div>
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
                  placeholder="Ketik pesan..."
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
            <div className="space-y-3.5">
              {videoCallActive && partner ? (
                <>
                  <DualVideoCallView player={player} partner={partner} />
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-[#2D231E]">
                      Pilih Jawaban / Topik Obrolan:
                    </div>
                    {['Iya, sayang ❤️', 'Kangen banget tauuu 🥺', 'Nanti kita ketemuan yuk!'].map(
                      (reply) => (
                        <button
                          key={reply}
                          type="button"
                          onClick={() => {
                            soundEngine.playRomanticChime();
                            onCallAction('video', reply);
                          }}
                          className="w-full rounded-xl border border-[#2D231E]/35 bg-white px-3 py-2 text-xs font-bold hover:bg-[#F6EFE4]"
                        >
                          {reply}
                        </button>
                      ),
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setVideoCallActive(false);
                      }}
                      className="clay-btn flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#A33022] py-2.5 text-xs font-bold text-white"
                    >
                      <PhoneOff className="h-4 w-4" />
                      Tutup Video Call
                    </button>
                  </div>
                </>
              ) : (
                <div className="space-y-3">
                  <div className="clay-card-soft rounded-2xl p-5 text-center">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#2D231E] bg-[#FFE7DF]">
                      <Phone className="h-6 w-6 text-[#3D9970]" />
                    </div>
                    <div className="mt-2 font-display text-lg font-bold">
                      Telepon {partnerName} ♡
                    </div>
                    <p className="mt-1 text-xs text-[#6E5D53]">
                      Mulai panggilan telepon realistis dengan pilihan jawaban interaktif atau Video Call 3D tatap muka.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playPhoneRing();
                        onStartPhoneCall();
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
                        setVideoCallActive(true);
                        onCallAction('video', 'Video call tatap muka');
                      }}
                      className="clay-btn flex flex-col items-center gap-1.5 rounded-2xl bg-[#E85D4A] py-4 text-xs font-bold text-white"
                    >
                      <Video className="h-5 w-5" />
                      Video Call 3D
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'gofood' && (
            <div className="space-y-3">
              {/* Header Aplikasi GoFood Realistis */}
              <div className="rounded-2xl border border-[#2D231E]/25 bg-white p-3 shadow-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#EE2737] text-xs font-extrabold text-white">
                      G
                    </span>
                    <span className="font-display text-base font-bold text-[#2D231E]">gofood</span>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-[#6E5D53]">Kirim ke {partnerName}</div>
                    <div className="tabular-nums text-xs font-bold text-[#3D9970]">
                      {formatRupiah(player.personalMoney)}
                    </div>
                  </div>
                </div>

                <div className="relative mt-2.5 flex items-center">
                  <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#6E5D53]" />
                  <input
                    type="text"
                    value={goFoodSearch}
                    onChange={(e) => setGoFoodSearch(e.target.value)}
                    placeholder="Cari makanan..."
                    className="w-full rounded-xl border border-[#2D231E]/25 bg-[#F7F6F4] py-2 pl-8 pr-3 text-xs outline-none focus:border-[#EE2737]"
                  />
                </div>
              </div>

              {goFoodOrderedToast && (
                <div className="rounded-xl border border-[#3D9970] bg-[#DCF8C6] px-3 py-2 text-xs font-bold text-[#1D4B33]">
                  {goFoodOrderedToast}
                </div>
              )}

              <div className="space-y-2.5">
                {allRestaurants.map((resto) => (
                  <div
                    key={resto.id}
                    className={`flex items-center justify-between gap-2.5 rounded-2xl border bg-white p-2.5 shadow-xs ${
                      resto.isFav ? 'border-[#E85D4A]' : 'border-[#2D231E]/20'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div
                        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-lg text-white"
                        style={{ backgroundColor: resto.accentColor }}
                      >
                        {resto.kind === 'minuman' ? '🧋' : '🍛'}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-bold text-[#2D231E]">
                            {resto.name}
                          </span>
                          {resto.isFav && (
                            <span className="shrink-0 text-[9px] font-bold text-[#E85D4A]">
                              • Favorit
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1 text-[10px] font-medium text-[#6E5D53]">
                          <Star className="h-3 w-3 fill-[#F4B400] text-[#F4B400]" />
                          <span className="font-bold text-[#2D231E]">{resto.rating}</span>
                          <span>({resto.reviews})</span>
                          <span>• {resto.eta}</span>
                        </div>
                        <div className="tabular-nums mt-0.5 text-[11px] font-bold text-[#2D231E]">
                          {formatRupiah(resto.price)}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      title={`Pesan ${resto.name}`}
                      disabled={player.personalMoney < resto.price}
                      onClick={() => {
                        soundEngine.playCoin();
                        onSendGoFood(resto.name, resto.price, resto.isFav);
                        setGoFoodOrderedToast(
                          `Pesanan ${resto.name} langsung meluncur ke ${partnerName}! 🛵`,
                        );
                      }}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EE2737] text-white shadow-xs transition-transform hover:scale-105 active:scale-95 disabled:opacity-40"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'transfer' && (
            <div className="space-y-3.5">
              <div className="rounded-3xl border border-[#2D231E]/20 bg-white p-4 shadow-xs">
                <div className="text-center font-display text-base font-bold text-[#2D231E]">
                  Transfer ke
                </div>

                {/* Kartu Rekening Pasangan */}
                <div className="mt-3 flex items-center gap-3 rounded-2xl border border-[#2D231E]/15 bg-[#FFF9F7] p-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#2D231E]/30 bg-[#FCE2E8]">
                    <User className="h-5 w-5 text-[#D95C78]" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#2D231E]">{partnerName} ♡</div>
                    <div className="font-mono text-[11px] text-[#6E5D53]">
                      BCA • 1234 5678 90
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex justify-between text-[11px] text-[#6E5D53]">
                  <span>Saldo Dompetmu:</span>
                  <span className="tabular-nums font-bold text-[#2D231E]">
                    {formatRupiah(player.personalMoney)}
                  </span>
                </div>

                {/* Input Nominal */}
                <div className="mt-2">
                  <input
                    type="number"
                    min={1000}
                    step={5000}
                    value={transferNominal}
                    onChange={(e) => setTransferNominal(e.target.value)}
                    className="tabular-nums w-full rounded-2xl border-2 border-[#2D231E]/25 bg-[#FFFBF4] px-3.5 py-3 text-center text-2xl font-bold text-[#2D231E] outline-none focus:border-[#E98A9F]"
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
                        className="flex-1 rounded-xl border border-[#2D231E]/30 bg-[#F6EFE4] py-1.5 text-[11px] font-bold hover:bg-[#e8dcc7]"
                      >
                        {nom / 1000}rb
                      </button>
                    ))}
                  </div>
                </div>

                {/* Kirim Bukti Transfer Card */}
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setSendReceipt((v) => !v);
                  }}
                  className="mt-3 flex w-full items-center justify-between rounded-2xl border border-[#2D231E]/20 bg-[#FAF7F5] px-3.5 py-2.5 text-xs font-semibold text-[#2D231E]"
                >
                  <span className="flex items-center gap-2">
                    <ReceiptText className="h-4 w-4 text-[#E85D4A]" />
                    Kirim bukti transfer?
                  </span>
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-md border ${
                      sendReceipt
                        ? 'border-[#3D9970] bg-[#3D9970] text-white'
                        : 'border-[#2D231E]/40 bg-white'
                    }`}
                  >
                    {sendReceipt && <Check className="h-3.5 w-3.5" />}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={
                    Number(transferNominal) <= 0 ||
                    Number(transferNominal) > player.personalMoney
                  }
                  onClick={() => {
                    const amt = Number(transferNominal);
                    soundEngine.playCoin();
                    onTransferToPartner(amt, sendReceipt);
                    // Otomatis tutup bank & langsung buka kontak WhatsApp pasangan!
                    setTab('chat');
                  }}
                  className="clay-btn mt-4 w-full rounded-2xl bg-[#E98A9F] py-3 text-sm font-bold text-white hover:bg-[#de758c] disabled:opacity-45"
                >
                  Kirim
                </button>
              </div>

              <button
                type="button"
                disabled={
                  Number(transferNominal) <= 0 ||
                  Number(transferNominal) > player.personalMoney
                }
                onClick={() => {
                  const amt = Number(transferNominal);
                  soundEngine.playCoin();
                  onDepositSharedSavings(amt);
                }}
                className="clay-btn w-full rounded-2xl bg-[#3D9970] py-2.5 text-xs font-bold text-white disabled:opacity-45"
              >
                Nabung ke Tabungan Bersama ({formatRupiah(room.sharedSavings)})
              </button>
            </div>
          )}

          {tab === 'bujuk' && partner && (
            <div className="space-y-3">
              <div className="rounded-2xl border-2 border-[#E85D4A] bg-[#FFE7DF] p-3.5 text-xs">
                <div className="font-bold text-[#A33022]">
                  Mode Ngebujuk: {partnerName} Lagi Bete!
                </div>
                <div className="mt-1 text-[#2D231E]">
                  Alasan: {partner.ngambekReason || 'Lagi kesel sama kamu barusan.'}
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
                    setVideoCallActive(true);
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
