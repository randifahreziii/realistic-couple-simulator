export type RoleType = 'cowok' | 'cewek';
export type ActivityPath = 'kerja' | 'santai';
export type PersonalityType = 'ambis' | 'bucin' | 'kalem' | 'ceria' | 'pelupa';
export type VehicleTier = 'ojek' | 'motor' | 'mobil';
export type HousingTier = 'kost' | 'kontrakan' | 'apartemen';
export type GraphicsQuality = 'rendah' | 'sedang' | 'tinggi' | 'tertinggi';
export type SceneLocationId =
  | 'rumah'
  | 'rumah_pasangan'
  | 'kantor'
  | 'pilates'
  | 'kafe'
  | 'taman'
  | 'warung'
  | 'spbu'
  | 'jalan';

export type TimePriority = 'pasangan' | 'seimbang';

export interface CharacterConfig {
  nickname: string;
  role: RoleType;
  activityPath: ActivityPath;
  favoriteFood: string;
  favoriteDrink: string;
  personality: PersonalityType;
  jealousyLevel: number;
  possessiveLevel: number;
  noOppositeSexFriends: boolean;
  protectiveLevel: number;
}

export interface MemberState extends CharacterConfig {
  uid: string;
  personalMoney: number;
  totalEarned: number;
  vehicleTier: VehicleTier;
  energy: number;
  mood: number;
  location: SceneLocationId;
  activityLabel: string;
  isNgambek: boolean;
  ngambekReason: string;
  forgotItem: string;
  companionType: 'none' | 'sesama' | 'lawan' | 'driver' | 'pasangan';
}

export interface CoupleRoomState {
  coupleId: string;
  userA: string;
  userB: string;
  status: 'active' | 'broken';
  romanticLevel: number;
  communicationLevel: number;
  sharedSavings: number;
  housingTier: HousingTier;
  livingTogether: boolean;
  timePriority: TimePriority;
  dayCount: number;
  gameHour: number;
}

export interface ChatMessage {
  id: string;
  senderUid: string;
  senderName: string;
  text: string;
  kind: 'chat' | 'quick' | 'system' | 'gofood' | 'transfer';
  createdAtMs: number;
}

export type CoupleEventType =
  | 'pickup_request'
  | 'gofood'
  | 'transfer'
  | 'call'
  | 'videocall'
  | 'forgot_item'
  | 'bujuk'
  | 'date_invite';

export interface CoupleEvent {
  id: string;
  fromUid: string;
  toUid: string;
  type: CoupleEventType;
  title: string;
  detail: string;
  amount: number;
  itemName: string;
  isFavoriteMatch: boolean;
  status: 'pending' | 'accepted' | 'declined' | 'driver_sent' | 'completed';
  createdAtMs: number;
}

export interface DrivingSession {
  active: boolean;
  purpose: 'antar' | 'jemput' | 'anter_barang' | 'ngedate' | 'pulang';
  origin: SceneLocationId;
  destination: SceneLocationId;
  destinationLabel: string;
  progress: number; // 0 to 100
  speed: number; // km/h
  fuel: number; // 0 to 100
  laneOffset: number; // -1 to 1
  pitStopTriggered: 'none' | 'warung' | 'spbu';
  pitStopResolved: boolean;
  together: boolean;
  dialogueIndex: number;
}

export interface ThoughtBubble {
  id: string;
  speaker: 'player' | 'partner';
  name: string;
  text: string;
  tone: 'normal' | 'love' | 'ngambek' | 'alert';
}

export interface PersonalityMeta {
  id: PersonalityType;
  label: string;
  shortDesc: string;
  outfitColor: string;
  helmetColor: string;
  accentHex: number;
  helmetHex: number;
}

export const PERSONALITY_LIST: PersonalityMeta[] = [
  {
    id: 'ambis',
    label: 'Si Ambis',
    shortDesc: 'Fokus target, gercep, tapi tetap sayang.',
    outfitColor: '#3B6E8C',
    helmetColor: '#22475E',
    accentHex: 0x3b6e8c,
    helmetHex: 0x22475e,
  },
  {
    id: 'bucin',
    label: 'Si Bucin Romantis',
    shortDesc: 'Manja, sering kangen, dan suka kasih kejutan.',
    outfitColor: '#E85D75',
    helmetColor: '#F4A2B2',
    accentHex: 0xe85d75,
    helmetHex: 0xf4a2b2,
  },
  {
    id: 'kalem',
    label: 'Si Kalem Anak Rumahan',
    shortDesc: 'Tenang, penyabar, dan betah ngobrol berdua.',
    outfitColor: '#5B8C6E',
    helmetColor: '#8FB99E',
    accentHex: 0x5b8c6e,
    helmetHex: 0x8fb99e,
  },
  {
    id: 'ceria',
    label: 'Si Ceria Humoris',
    shortDesc: 'Selalu rame, suka bercanda, bikin suasana cair.',
    outfitColor: '#E59F24',
    helmetColor: '#F6C667',
    accentHex: 0xe59f24,
    helmetHex: 0xf6c667,
  },
  {
    id: 'pelupa',
    label: 'Si Pelupa',
    shortDesc: 'Gemesin tapi sering ketinggalan barang pas keluar.',
    outfitColor: '#8B6BB1',
    helmetColor: '#BDA4DA',
    accentHex: 0x8b6bb1,
    helmetHex: 0xbda4da,
  },
];

export const FAVORITE_FOOD_PRESETS = [
  'Nasi Goreng Spesial',
  'Seblak Ceker',
  'Ayam Geprek Sambal Matah',
  'Mie Ayam Bakso',
  'Sate Taichan',
  'Dimsum Mentai',
];

export const FAVORITE_DRINK_PRESETS = [
  'Es Kopi Susu Gula Aren',
  'Boba Brown Sugar',
  'Matcha Latte Dingin',
  'Es Teh Manis Jumbo',
  'Jus Alpukat Cokelat',
  'Thai Tea',
];

export const GENERAL_GOFOOD_ITEMS = [
  { name: 'Martabak Manis Keju Cokelat', price: 45000, kind: 'makanan' as const },
  { name: 'Nasi Padang Rendang', price: 38000, kind: 'makanan' as const },
  { name: 'Bakso Urat Komplit', price: 30000, kind: 'makanan' as const },
  { name: 'Pisang Nugget Cokelat', price: 25000, kind: 'makanan' as const },
  { name: 'Es Kopi Susu Gula Aren', price: 24000, kind: 'minuman' as const },
  { name: 'Boba Brown Sugar', price: 28000, kind: 'minuman' as const },
  { name: 'Air Mineral & Jus Buah', price: 18000, kind: 'minuman' as const },
];

export const HOUSING_CATALOG: Record<
  HousingTier,
  { label: string; cost: number; desc: string }
> = {
  kost: {
    label: 'Kamar Kost Nyaman',
    cost: 0,
    desc: 'Kamar hangat sederhana untuk memulai cerita berdua.',
  },
  kontrakan: {
    label: 'Rumah Kontrakan Asri',
    cost: 400000,
    desc: 'Punya ruang tamu santai, sofa empuk, dan teras depan.',
  },
  apartemen: {
    label: 'Apartemen Modern',
    cost: 1200000,
    desc: 'Hunian luas dengan jendela kota dan dapur estetik.',
  },
};

export const VEHICLE_CATALOG: Record<
  VehicleTier,
  { label: string; unlockEarned: number; price: number; maxSpeed: number }
> = {
  ojek: {
    label: 'Jalan Kaki / Ojek Online',
    unlockEarned: 0,
    price: 0,
    maxSpeed: 55,
  },
  motor: {
    label: 'Motor Matic / Sport',
    unlockEarned: 250000,
    price: 180000,
    maxSpeed: 85,
  },
  mobil: {
    label: 'Mobil Pribadi',
    unlockEarned: 800000,
    price: 600000,
    maxSpeed: 120,
  },
};

export const LOCATION_LABELS: Record<SceneLocationId, string> = {
  rumah: 'Rumahku',
  rumah_pasangan: 'Rumah Pasangan',
  kantor: 'Kantor',
  pilates: 'Studio Pilates & Yoga',
  kafe: 'Kafe / Tempat Nge-date',
  taman: 'Taman Kota & Lari Pagi',
  warung: 'Warung Jajanan Pinggir Jalan',
  spbu: 'SPBU Isi Bensin',
  jalan: 'Jalan Raya Kota',
};

export interface NearbyInteractable {
  id:
    | 'kasur'
    | 'pintu'
    | 'sofa'
    | 'meja'
    | 'pasangan'
    | 'kafe_bar'
    | 'pilates_mat'
    | 'jogging'
    | 'warung_jajan'
    | 'spbu_pompa';
  label: string;
  actionText: string;
}

export interface CityMapLocation {
  id: Exclude<SceneLocationId, 'jalan' | 'warung'>;
  label: string;
  desc: string;
  x: number;
  y: number;
  color: string;
}

export const CITY_MAP_LOCATIONS: CityMapLocation[] = [
  {
    id: 'rumah',
    label: 'Rumahku',
    desc: 'Kamar & hunian pribadimu.',
    x: 18,
    y: 72,
    color: '#E85D4A',
  },
  {
    id: 'rumah_pasangan',
    label: 'Rumah Pasangan',
    desc: 'Hunian tempat pasanganmu tinggal sekarang.',
    x: 34,
    y: 76,
    color: '#F47C72',
  },
  {
    id: 'kantor',
    label: 'Kantor',
    desc: 'Tempat kerja untuk mengumpulkan uang & tabungan.',
    x: 78,
    y: 24,
    color: '#3B6E8C',
  },
  {
    id: 'pilates',
    label: 'Studio Pilates / Yoga',
    desc: 'Olahraga santai meningkatkan mood & kebugaran.',
    x: 50,
    y: 22,
    color: '#8B6BB1',
  },
  {
    id: 'kafe',
    label: 'Kafe / Tempat Nge-date',
    desc: 'Ngopi, nongkrong, atau nge-date romantis.',
    x: 76,
    y: 66,
    color: '#E59F24',
  },
  {
    id: 'taman',
    label: 'Taman Kota',
    desc: 'Lari pagi & jalan santai di udara segar.',
    x: 24,
    y: 28,
    color: '#3D9970',
  },
  {
    id: 'spbu',
    label: 'SPBU',
    desc: 'Isi bensin penuh sebelum perjalanan jauh.',
    x: 54,
    y: 50,
    color: '#D64541',
  },
];

export const GRAPHICS_LABELS: Record<GraphicsQuality, { title: string; desc: string }> = {
  rendah: {
    title: 'Rendah (Ringan)',
    desc: 'Tanpa bayangan & kabut, hemat baterai untuk semua HP.',
  },
  sedang: {
    title: 'Sedang (Seimbang)',
    desc: 'Pencahayaan lembut & lalu lintas kota normal.',
  },
  tinggi: {
    title: 'Tinggi',
    desc: 'Bayangan lembut aktif, cahaya dinamis, detail lingkungan penuh.',
  },
  tertinggi: {
    title: 'Tertinggi (Maksimal)',
    desc: 'Resolusi tajam maksimal, anti-aliasing, lampu & partikel penuh.',
  },
};

export function formatRupiah(amount: number): string {
  return 'Rp ' + Math.max(0, Math.round(amount)).toLocaleString('id-ID');
}

export function formatGameClock(hourFloat: number): string {
  const clamped = ((hourFloat % 24) + 24) % 24;
  const h = Math.floor(clamped);
  const m = Math.floor((clamped - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
