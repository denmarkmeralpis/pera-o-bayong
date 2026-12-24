import type {
  FullRevealStage,
  Prize,
  PrizeCategory,
  QuickRevealStage,
  Settings,
  SoundKey,
} from './types';

export const GAME_TITLE = 'PERA O BAYONG?';
export const MIN_BAYONGS = 3;
export const MAX_BAYONGS = 10;
export const MAX_OFFER = 10_000_000;
export const DEFAULT_PIN = '1225';

/** Letters and digits used in game codes (no 0/O or 1/I/L, which look alike on a TV). */
export const GAME_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const GAME_CODE_LENGTH = 4;
const GAME_CODE_PATTERN = new RegExp(`^[${GAME_CODE_ALPHABET}]{${GAME_CODE_LENGTH}}$`);

/** Upper-cases and validates a game code. Returns null when it can't be one. */
export function parseGameCode(value: unknown): string | null {
  const code = typeof value === 'string' ? value.trim().toUpperCase() : '';
  return GAME_CODE_PATTERN.test(code) ? code : null;
}

export const CATEGORY_META: Record<
  PrizeCategory,
  { label: string; tagalog: string; color: string; text: string }
> = {
  jackpot: { label: 'Jackpot', tagalog: 'Jackpot', color: '#f5c542', text: '#3b2300' },
  cash: { label: 'Cash', tagalog: 'Pera', color: '#22a06b', text: '#ffffff' },
  regular: { label: 'Regular Prize', tagalog: 'Premyo', color: '#3b82f6', text: '#ffffff' },
  funny: { label: 'Funny Prize', tagalog: 'Katatawanan', color: '#e879f9', text: '#2b0030' },
  consolation: { label: 'Consolation Prize', tagalog: 'Pampalubag-loob', color: '#94a3b8', text: '#0f172a' },
};

export const CATEGORIES: PrizeCategory[] = ['jackpot', 'cash', 'regular', 'funny', 'consolation'];

export const SAMPLE_PRIZES: Omit<Prize, 'id'>[] = [
  {
    name: 'Cash Jackpot',
    value: 2000,
    category: 'jackpot',
    image: '/prizes/jackpot.svg',
    message: 'Ang pinakamalaking premyo ngayong Pasko!',
    active: true,
  },
  {
    name: 'Cash Prize',
    value: 1000,
    category: 'cash',
    image: '/prizes/cash-1000.svg',
    message: 'Isang libong piso, pang-regalo na!',
    active: true,
  },
  {
    name: 'Cash Prize',
    value: 500,
    category: 'cash',
    image: '/prizes/cash-500.svg',
    message: 'Limandaang piso para sa Noche Buena!',
    active: true,
  },
  {
    name: 'Grocery Package',
    value: 300,
    category: 'regular',
    image: '/prizes/grocery.svg',
    message: 'Punong-puno ng pang-handa!',
    active: true,
  },
  {
    name: 'Isang Kilong Bigas',
    value: 60,
    category: 'regular',
    image: '/prizes/bigas.svg',
    message: 'Walang Pasko kung walang kanin!',
    active: true,
  },
  {
    name: 'Isang Sardinas',
    value: 25,
    category: 'funny',
    image: '/prizes/sardinas.svg',
    message: 'Ulam na, pang-almusal pa!',
    active: true,
  },
  {
    name: 'Isang Itlog',
    value: 10,
    category: 'funny',
    image: '/prizes/itlog.svg',
    message: 'Sunny side up ang swerte mo!',
    active: true,
  },
  {
    name: 'Shampoo Sachet',
    value: 8,
    category: 'funny',
    image: '/prizes/shampoo.svg',
    message: 'Para fresh sa Bagong Taon!',
    active: true,
  },
  {
    name: 'Isang Candy',
    value: 1,
    category: 'funny',
    image: '/prizes/candy.svg',
    message: 'Matamis pa rin ang Pasko!',
    active: true,
  },
  {
    name: 'Yakap ni Lola',
    value: 0,
    category: 'consolation',
    image: '/prizes/yakap.svg',
    message: 'Walang katumbas na halaga ang pagmamahal!',
    active: true,
  },
  {
    name: 'Merry Christmas Lang',
    value: 0,
    category: 'consolation',
    image: '/prizes/merry-christmas.svg',
    message: 'Maligayang Pasko sa iyo at sa buong pamilya!',
    active: true,
  },
];

export const DEFAULT_SETTINGS: Settings = {
  eventTitle: 'Family Christmas Edition',
  familyName: 'Pamilya Santos',
  pin: DEFAULT_PIN,
  bayongCount: 3,
  assignmentMode: 'random',
  guaranteeBigPrize: true,
  manualAssignment: [],
  countdownSeconds: 15,
  budget: 10000,
  sound: { enabled: true, volume: 0.8, custom: {} },
};

// ---------- Reveal choreography (milliseconds per stage) ----------

export const FULL_REVEAL_STAGES: [FullRevealStage, number][] = [
  ['darken', 1100],
  ['spotlight', 1400],
  ['shake', 2400],
  ['glow', 1700],
  ['count3', 1000],
  ['count2', 1000],
  ['count1', 1000],
  ['open', 0],
];

export const QUICK_REVEAL_STAGES: [QuickRevealStage, number][] = [
  ['focus', 800],
  ['shake', 1800],
  ['open', 0],
];

/** Quick reveals (unselected bayongs) close themselves after this long. */
export const QUICK_REVEAL_HOLD_MS = 6500;

// ---------- Funny Filipino reactions ----------

export const REACTIONS = {
  jackpot: ['SANA ALL!', 'MAY PANG-MEDIA NOCHE NA!', 'IKAW NA ANG PABORITO NI LORD!'],
  funny: ['AT LEAST MAY MAIU-UWI!', 'BAWI NA LANG NEXT CHRISTMAS!', 'ANG MAHALAGA, MASAYA TAYO!'],
  regret: ['SAYANG NAMAN!', 'KUNG NAGHINTAY KA LANG SANA!', 'ANG LAPIT NA!'],
  relief: ['BUTI NA LANG!', 'TAMANG DESISYON!', 'GALING MO DYAN!'],
  bayongWin: ['TAMA ANG KUTOB MO!', 'SULIT ANG TIWALA SA BAYONG!', 'PANALO KA!'],
  bayongLoss: ['SANA KINUHA MO NA LANG ANG PERA!', 'BAWI NA LANG NEXT CHRISTMAS!', 'AY, SAYANG ANG ALOK!'],
  even: ['PAREHAS LANG! SWAK NA SWAK!', 'WALANG LUGI!'],
  quickBig: ['NAKU PO!', 'AY! NANDITO PALA!', 'HALA KA!'],
  quickSmall: ['HAY, SALAMAT!', 'WHEW! LIGTAS!', 'BUTI NA LANG!'],
  quickMid: ['OKAY LANG!', 'PWEDE NA!', 'ABANGAN!'],
} as const;

export const SOUND_LABELS: Record<SoundKey, string> = {
  jingle: 'Title jingle',
  whoosh: 'Transition whoosh',
  intro: 'Contestant entrance',
  point: 'Bayong pointed',
  select: 'Bayong locked / decision',
  offer: 'New offer (up)',
  offerDown: 'Offer decreased',
  final: 'Final offer',
  heartbeat: '“Sigurado ka na ba?”',
  tick: 'Countdown tick',
  buzzer: 'Time’s up buzzer',
  drumroll: 'Drumroll (reveal)',
  count: '3-2-1 count',
  reveal: 'Bayong opens',
  jackpot: 'Jackpot fanfare',
  celebrate: 'Celebration',
  funny: 'Funny / sad trombone',
  regret: 'Sayang! (regret)',
  applause: 'Applause',
  horn: 'Party horn',
};

export function peso(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '₱—';
  return '₱' + Math.round(value).toLocaleString('en-US');
}

export function clampBayongCount(n: number): number {
  if (!Number.isFinite(n)) return MIN_BAYONGS;
  return Math.min(MAX_BAYONGS, Math.max(MIN_BAYONGS, Math.round(n)));
}
