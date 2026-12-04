import { MemberState, PersonalityType } from '../types/game';

const BAD_WORDS = [
  'anjing',
  'anjir',
  'babi',
  'bangsat',
  'bajingan',
  'kampret',
  'tolol',
  'goblok',
  'bodoh',
  'tai',
  'setan',
  'brengsek',
  'asu',
  'kontol',
  'memek',
  'ngentot',
  'bitch',
  'fuck',
  'shit',
];

export function filterProfanity(input: string): string {
  let clean = input;
  BAD_WORDS.forEach((word) => {
    const regex = new RegExp(`\\b${word}\\b`, 'gi');
    clean = clean.replace(regex, (m) => '*'.repeat(m.length));
  });
  return clean;
}

export const FORGOTTEN_ITEMS = [
  'Dompet',
  'Charger HP',
  'Pouch Makeup',
  'Kunci Motor',
  'Kartu Akses / E-Money',
];

export function createAiPartnerProfile(player: MemberState): MemberState {
  const partnerRole = player.role === 'cowok' ? 'cewek' : 'cowok';
  const partnerPersonality: PersonalityType =
    player.personality === 'pelupa' ? 'bucin' : 'ceria';

  return {
    uid: 'ai_partner',
    nickname: partnerRole === 'cewek' ? 'Nadia' : 'Raka',
    role: partnerRole,
    activityPath: player.activityPath === 'kerja' ? 'santai' : 'kerja',
    favoriteFood: partnerRole === 'cewek' ? 'Seblak Ceker' : 'Nasi Goreng Spesial',
    favoriteDrink: partnerRole === 'cewek' ? 'Boba Brown Sugar' : 'Es Kopi Susu Gula Aren',
    personality: partnerPersonality,
    jealousyLevel: 55,
    possessiveLevel: 45,
    noOppositeSexFriends: false,
    protectiveLevel: partnerRole === 'cowok' ? 80 : 50,
    vehicleTier: partnerRole === 'cowok' ? 'motor' : 'ojek',
    personalMoney: 220000,
    totalEarned: 220000,
    energy: 90,
    mood: 85,
    location: 'rumah_pasangan',
    activityLabel: 'Lagi santai di rumahnya sendiri',
    isNgambek: false,
    ngambekReason: '',
    forgotItem: '',
    companionType: 'none',
  };
}

function personalityPrefix(p: PersonalityType): string[] {
  switch (p) {
    case 'ambis':
      return [
        'Aku lagi ngebut beresin kerjaan nih, tapi sempetin bales kamu kok.',
        'Target hari ini harus kelar biar tabungan kita makin tebel!',
      ];
    case 'bucin':
      return [
        'Ayanggg aku kangen banget tau nggak sih 🥺',
        'Baru sebentar nggak chat rasanya udah kangen aja sama kamu.',
      ];
    case 'kalem':
      return [
        'Iya sayang, aku lagi santai kok. Kamu jangan capek-capek ya.',
        'Pelan-pelan aja, aku selalu ada buat dengerin kamu.',
      ];
    case 'ceria':
      return [
        'Wkwk ayang lucu banget sih hari ini!',
        'Gas terus pokoknya! Nanti malam kita jajan enak ya.',
      ];
    case 'pelupa':
      return [
        'Eh bentar ayang, tadi aku taruh barang di mana ya... eh iya halo!',
        'Haha maaf ya aku agak linglung, untung ada kamu yang ngingetin.',
      ];
  }
}

export function generateAiPartnerReply(
  playerMessage: string,
  partner: MemberState,
  player: MemberState,
  gameHour: number,
): string {
  const text = playerMessage.toLowerCase();

  if (partner.isNgambek) {
    if (
      text.includes('maaf') ||
      text.includes('sayang') ||
      text.includes('ayang') ||
      text.includes('bujuk') ||
      text.includes('peluk')
    ) {
      return `Hmm... yaudah deh, aku masih agak kesel dikit tapi makasih udah mau bujuk aku.`;
    }
    return `Aku masih agak ngambek ya (${partner.ngambekReason || 'kamu bikin kesel'}). Coba bujuk aku beneran dong.`;
  }

  if (text.includes('makan') || text.includes('lapar') || text.includes('laper')) {
    return `Aku lagi pengen banget ${partner.favoriteFood} sama ${partner.favoriteDrink} nih ayang~`;
  }
  if (text.includes('jemput') || text.includes('pulang')) {
    return gameHour >= 16
      ? `Siap! Sebentar lagi jam pulang kan, kabarin aja lokasinya ya.`
      : `Oke ayang, nanti kalau udah waktunya pulang langsung pencet minta jemput aja.`;
  }
  if (text.includes('kangen') || text.includes('sayang') || text.includes('cinta')) {
    return `Aku juga sayang banget sama kamu, ayang! Nanti ketemuan ya 💕`;
  }
  if (text.includes('transfer') || text.includes('uang') || text.includes('duit')) {
    return `Hehe siap, dicek dulu saldo dompetnya ya! Kalau cukup langsung aku kirim.`;
  }
  if (text.includes('lagi apa') || text.includes('ngapain') || text.includes('dimana')) {
    return `Aku lagi ${partner.activityLabel.toLowerCase()}. Kamu lagi di ${player.location === 'rumah' ? 'rumah' : player.activityLabel.toLowerCase()} ya?`;
  }

  const lines = personalityPrefix(partner.personality);
  return lines[Math.floor(Math.random() * lines.length)];
}

export function generateDrivingBanter(
  player: MemberState,
  partner: MemberState | null,
  step: number,
): { speaker: 'player' | 'partner'; text: string } {
  const partnerName = partner?.nickname || 'Ayang';
  const lines: { speaker: 'player' | 'partner'; text: string }[] = [
    {
      speaker: 'player',
      text:
        player.vehicleTier === 'mobil'
          ? `AC mobilnya udah pas belum, ${partnerName}?`
          : `Pegangan yang erat ya ${partnerName}, jalanan agak rame nih!`,
    },
    {
      speaker: 'partner',
      text: `Udah nyaman kok ayang! Enak banget jalan berdua gini.`,
    },
    {
      speaker: 'player',
      text: `Nanti kalau lihat warung jajanan pinggir jalan, kita mampir bentar yuk?`,
    },
    {
      speaker: 'partner',
      text: `Boleh banget! Aku inget banget jajanan favoritmu, atau sekalian beli ${partner?.favoriteDrink || 'es kopi'}.`,
    },
  ];
  return lines[step % lines.length];
}
