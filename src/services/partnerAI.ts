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
  'Kartu Flazz / E-Money',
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
    favoriteFood: partnerRole === 'cewek' ? 'Seblak Ceker' : 'Nasi Goreng Gila',
    favoriteDrink: partnerRole === 'cewek' ? 'Matcha Latte' : 'Es Kopi Susu Gula Aren',
    personality: partnerPersonality,
    hairColor: partnerRole === 'cewek' ? '#5C3A2B' : '#2D201B',
    accessory: partnerRole === 'cewek' ? 'pita' : 'none',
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
    activityLabel: 'Lagi santai di rumahnya',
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
        'Lagi ngebut kerjaan dikit nihh, tapi buat kamu selalu sempet dong ❤️',
        'Gas beresin target hari ini biar abis itu bisa quality time berdua!',
      ];
    case 'bucin':
      return [
        'Ayanggg kangen banget tau nggak sih 🥺💕',
        'Baru bentar nggak chat rasanya udah kangen poll sama kamu~',
      ];
    case 'kalem':
      return [
        'Santai aja ayang, aku di sini kok. Jangan capek-capek ya~',
        'Iyaa sayangg, kabarin terus aja kalo ada apa-apa.',
      ];
    case 'ceria':
      return [
        'Wkwk gemes banget sih ayang hari ini 😆',
        'Gas lah! Nanti sore jajan enak yuk, aku lagi pengen ngemil nih~',
      ];
    case 'pelupa':
      return [
        'Eh bentar ayang, tadi aku naruh hp dimana ya... eh ini udah ketemu wkwk!',
        'Haha untung ada kamu yang ingetin terus, makasih ayangg 💕',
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
      return `Hmm... yaudah deh, masih agak bete dikit tapi makasih udah bujukin 🥺`;
    }
    return `Aku masih agak bete ya (${partner.ngambekReason || 'kamu nyebelin'}). Bujuk aku yang bener donggg.`;
  }

  if (
    text.includes('nabrak') ||
    text.includes('kepentok') ||
    text.includes('kejedot') ||
    text.includes('sakit')
  ) {
    return `Aduhh ayangg kok bisa nabrak sih 😭 sini aku tiupin, lain kali jalannya ati-ati dong sayang 💕`;
  }
  if (text.includes('dimana') || text.includes('lagi apa') || text.includes('ngapain')) {
    const spots = [
      'Aku lagi di mall nihh~ bentar lagi mau balik',
      `Lagi ${partner.activityLabel.toLowerCase()} nihh~ kamu dimana?`,
      `Aku lagi santai aja nih di ${player.location === 'rumah' ? 'rumahku' : 'luar'}, mau ketemuan nggak?`,
    ];
    return spots[Math.floor(Math.random() * spots.length)];
  }
  if (text.includes('boleh') || text.includes('gas') || text.includes('hayu')) {
    return `Okeee, aku otw! Tungguin ya ayangg 🥰`;
  }
  if (text.includes('otw') || text.includes('kesana') || text.includes('ketemu')) {
    return `Okeee, aku tunggu ya! Ati-ati di jalan ayangg 💕`;
  }
  if (text.includes('makan') || text.includes('lapar') || text.includes('laper')) {
    return `Boleh, dimana? Aku lagi ngidam ${partner.favoriteFood} sama ${partner.favoriteDrink} nihhh~ 🥺`;
  }
  if (text.includes('kopi') || text.includes('boba') || text.includes('matcha')) {
    return `Boleh banget! Gas lah cari yang seger-seger ☕✨`;
  }
  if (text.includes('jemput') || text.includes('pulang')) {
    return gameHour >= 16
      ? `Siappp! Bentar ya ayang aku langsung siap-siap otw jemput kamu!`
      : `Okeee ayang, nanti kalo udah beres langsung chat aja ya biar aku jemput.`;
  }
  if (text.includes('kangen') || text.includes('sayang') || text.includes('cinta')) {
    return `Aku juga kangen bangettt ayanggg 🥺 nanti jalan yuk!`;
  }
  if (text.includes('transfer') || text.includes('bukti') || text.includes('uang')) {
    return `Wihhh makasih banyak ayang!! Sayang banget sama kamu 😭💕`;
  }
  if (text.includes('hits') || text.includes('viral') || text.includes('ajak')) {
    return `Gasss lah!! Aku juga liat itu lagi rame banget di fyp, yuk kita kesana! ✨`;
  }

  const lines = personalityPrefix(partner.personality);
  return lines[Math.floor(Math.random() * lines.length)];
}

export function generateCallReplyText(
  chosenOption: string,
  partner: MemberState | null,
): string {
  const name = partner?.nickname || 'Ayang';
  const low = chosenOption.toLowerCase();
  if (low.includes('iya')) {
    return `Hehe makasih sayangg ❤️ ${name} seneng banget denger suara kamu nihh~`;
  }
  if (low.includes('nanti dulu')) {
    return `Okeee deh, bentar ya ayang aku tunggu kabarnya nanti!`;
  }
  if (low.includes('sibuk')) {
    return `Oh lagi sibuk ya? Yaudah semangat ya kerjanya, jangan lupa makan ayang!`;
  }
  return `Yaudah lain kali kita ngobrol lamaan ya sayangg, love u 💕`;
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
          ? `AC-nya udah pas belum, ${partnerName}?`
          : `Pegangan yang erat ya ${partnerName}, jalanan lumayan rame nih!`,
    },
    {
      speaker: 'partner',
      text: `Udah nyaman banget kok ayang! Seru ya motoran berdua sore gini~`,
    },
    {
      speaker: 'player',
      text: `Nanti kalo ada jajanan enak di pinggir jalan, mampir bentar yuk?`,
    },
    {
      speaker: 'partner',
      text: `Gas lah! Sekalian beli ${partner?.favoriteDrink || 'matcha latte'} biar makin seger.`,
    },
  ];
  return lines[step % lines.length];
}
