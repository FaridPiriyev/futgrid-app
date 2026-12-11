import type { ImageSourcePropType } from "react-native";

/**
 * The 15 games, copied from the site (futgrid_app/src/lib/games/catalog.js) with the same
 * titles, texts and cover images. PLAY_ROUTES lists the ones that already run in the app.
 */
export type GameMode = "solo" | "duo";

export type Game = {
  key: string;
  title: string;
  genre: string;
  description: string;
  image: ImageSourcePropType;
  /** Path on futgrid.az */
  href: string;
  tags: string[];
  modes: GameMode[];
};

export const SITE_URL = "https://futgrid.az";

export const GAMES: Game[] = [
  {
    key: "x0x",
    title: "Futbol X0X",
    genre: "Bilik · Strategiya",
    description: "Sətir və sütundakı klub, ölkə, məşqçi və kubokların kəsişməsində oynamış futbolçunu tap. Üç xananı bir xətdə tutan qalib olur.",
    image: require("../assets/images/game1.webp"),
    href: "/oyunlar/futbol-x0x",
    tags: ["2 oyunçu", "Tək oyunçu", "3 səviyyə"],
    modes: ["solo", "duo"],
  },
  {
    key: "ortaq",
    title: "Ortaq Oyunçu",
    genre: "Kart dueli",
    description: "Kartları gizli seç, açılanda ortaq futbolçunu birinci tap.",
    image: require("../assets/images/game2.webp"),
    href: "/oyunlar/ortaq-oyuncu",
    tags: ["Kart dueli", "2 oyunçu", "Tək oyunçu"],
    modes: ["solo", "duo"],
  },
  {
    key: "auksion",
    title: "Açıq Artırma",
    genre: "Hərrac · Komanda qur",
    description: "20 ₼ büdcə ilə hərraca gir, 5 oyunçuluq komanda yığ. Ən güclü heyəti quran qalib olur.",
    image: require("../assets/images/game3.webp"),
    href: "/oyunlar/auksion",
    tags: ["Bota qarşı", "2 oyunçu", "20 ₼ büdcə"],
    modes: ["solo", "duo"],
  },
  {
    key: "yuksek",
    title: "Yüksək yoxsa Aşağı?",
    genre: "Seriya",
    description: "İki futbolçudan hansının bazar dəyəri daha yüksəkdir? Düzgün tap, seriyanı uzat.",
    image: require("../assets/images/game4.webp"),
    href: "/oyunlar/yuksek-asagi",
    tags: ["2 oyunçu", "Tək oyunçu", "Bazar dəyəri"],
    modes: ["solo", "duo"],
  },
  {
    key: "wordle",
    title: "Futbol Wordle",
    genre: "Söz oyunu",
    description: "Futbolçunun soyadını 6 cəhddə tap. Hərflər yaşıl, sarı və ya boz yanır. Günün sözünü hamı birlikdə axtarır, reytinqli rejimdə isə sözləri ardıcıl tapıb reytinq qazanırsan.",
    image: require("../assets/images/game5.webp"),
    href: "/oyunlar/futbol-wordle",
    tags: ["Tək oyunçu", "Günün oyunçusu", "Reytinqli"],
    modes: ["solo"],
  },
  {
    key: "karyera",
    title: "Karyera yolu",
    genre: "Bilik oyunu",
    description: "Klubların ardıcıllığına bax, məsələn Barcelona → PSG → Inter Miami, və bu yolu keçən futbolçunu tap.",
    image: require("../assets/images/game6.webp"),
    href: "/oyunlar/karyera-yolu",
    tags: ["Tək oyunçu", "10 raund", "İpuçları"],
    modes: ["solo"],
  },
  {
    key: "heyet",
    title: "Heyəti xatırla",
    genre: "Yaddaş oyunu",
    description: "Təsadüfi məşhur oyun və komanda gəlir. Başlanğıc heyəti xatırla, boş yerləri adlarla doldur.",
    image: require("../assets/images/game7.webp"),
    href: "/oyunlar/heyeti-xatirla",
    tags: ["Tək oyunçu", "Məşhur oyunlar"],
    modes: ["solo"],
  },
  {
    key: "besklub",
    title: "5 klub",
    genre: "Sürət oyunu",
    description: "5 klub gəlir. Ortaq klubları seç və onların hamısında oynamış futbolçunu yaz: 2 klub 2 xal, 3 klub 3 xal.",
    image: require("../assets/images/game8.webp"),
    href: "/oyunlar/5-klub",
    tags: ["Tək oyunçu", "Vaxta qarşı"],
    modes: ["solo"],
  },
  {
    key: "sirala",
    title: "Klubları sırala",
    genre: "Bilik oyunu",
    description: "Futbolçu gəlir, qutular onun klublarının sayı qədərdir. Qutuya toxun və klubları karyera sırası ilə düz.",
    image: require("../assets/images/game9.webp"),
    href: "/oyunlar/klublari-sirala",
    tags: ["Tək oyunçu", "10 raund"],
    modes: ["solo"],
  },
  {
    key: "piramida",
    title: "Piramida",
    genre: "Sürət oyunu",
    description: "5-4-3-2-1: hər səviyyədə iki şərtə uyğun futbolçuları vaxt bitməmiş yaz və zirvəyə qalx.",
    image: require("../assets/images/game10.webp"),
    href: "/oyunlar/piramida",
    tags: ["Tək oyunçu", "Vaxta qarşı", "5 səviyyə"],
    modes: ["solo"],
  },
  {
    key: "goat",
    title: "Tarixin ən yaxşısı",
    genre: "Səsvermə oyunu",
    description: "128 ikonik futbolçu, hər turda ikisindən biri. 64, 32, 16… sonda tək bir əfsanə qalır.",
    image: require("../assets/images/game11.webp"),
    href: "/oyunlar/tarixin-en-yaxsisi",
    tags: ["Tək oyunçu", "128 əfsanə", "Turnir"],
    modes: ["solo"],
  },
  {
    key: "ikiherf",
    title: "İki hərf",
    genre: "Duel oyunu",
    description: "İki oyunçu, iki hərf. Adında hər iki hərf olan futbolçunu növbə ilə tap, vaxtı bitən uduzur.",
    image: require("../assets/images/game12.webp"),
    href: "/oyunlar/iki-herf",
    tags: ["2 oyunçu", "Botla", "Vaxta qarşı"],
    modes: ["solo", "duo"],
  },
  {
    key: "sual",
    title: "20 sual",
    genre: "Sual-cavab",
    description: "Gizli futbolçunu bəli/xeyr sualları ilə tap: aktivdir? hücumçudur? Premyer Liqada oynayıb? Ən az sualla tapan qalib olur.",
    image: require("../assets/images/game13.webp"),
    href: "/oyunlar/20-sual",
    tags: ["Tək oyunçu", "2 oyunçu", "Bəli / Xeyr"],
    modes: ["solo", "duo"],
  },
  {
    key: "sekil",
    title: "Kimdir bu?",
    genre: "Şəkil oyunu",
    description: "Futbolçunun şəkli 16 və ya 24 xanaya bölünüb, hər dəfə bir xana açılır. Şəkildəki futbolçunu ilk tanıyan qalib olur.",
    image: require("../assets/images/game14.webp"),
    href: "/oyunlar/kimdir-bu",
    tags: ["Tək oyunçu", "2 oyunçu", "16 / 24 xana"],
    modes: ["solo", "duo"],
  },
  {
    key: "ultimate",
    title: "Ultimate 11",
    genre: "Komanda qur · Baraban",
    description: "Klub və dövr barabanlarını fırlat, hər raundda o illərin futbolçusundan birini seç və 11 raundda ən güclü heyəti qur.",
    image: require("../assets/images/game15.webp"),
    href: "/oyunlar/ultimate-11",
    tags: ["Tək oyunçu", "Gündəlik", "11 raund"],
    modes: ["solo"],
  },
];

/** Order of the "Populyar oyunlar" row on the home screen. */
/** Games that already run inside the app, and the screen that plays them. */
export type PlayRoute =
  | "/play/wordle"
  | "/play/yuksek"
  | "/play/karyera"
  | "/play/sirala"
  | "/play/besklub"
  | "/play/x0x"
  | "/play/piramida"
  | "/play/ikiherf"
  | "/play/sekil"
  | "/play/sual"
  | "/play/heyet"
  | "/play/ortaq"
  | "/play/auksion"
  | "/play/goat"
  | "/play/ultimate";

export const PLAY_ROUTES: Partial<Record<string, PlayRoute>> = {
  wordle: "/play/wordle",
  yuksek: "/play/yuksek",
  karyera: "/play/karyera",
  sirala: "/play/sirala",
  besklub: "/play/besklub",
  x0x: "/play/x0x",
  piramida: "/play/piramida",
  ikiherf: "/play/ikiherf",
  sekil: "/play/sekil",
  sual: "/play/sual",
  heyet: "/play/heyet",
  ortaq: "/play/ortaq",
  auksion: "/play/auksion",
  goat: "/play/goat",
  ultimate: "/play/ultimate",
};

/** One line under a playable game on the Oyunlar screen. */
export const PLAY_NOTES: Partial<Record<string, string>> = {
  wordle: "Günün sözü və reytinqli rejim",
  yuksek: "Reytinqli seriya və rəqəmlə rejimi",
  karyera: "Klub yolundan futbolçunu tap · 10 raund",
  sirala: "Karyeranı sırası ilə qur · 10 futbolçu",
  besklub: "Ortaq klubları seç, vaxta qarşı yaz",
  x0x: "Günün cədvəli və dostla eyni ekranda",
  piramida: "5 səviyyə, hər birində iki şərt",
  ikiherf: "Botla və ya dostla, vaxta qarşı",
  sekil: "Şəkil xana-xana açılır, tez tanı",
  sual: "Gizli futbolçunu suallarla tap",
  heyet: "Məşhur oyunların 11-i",
  ortaq: "Tək və ya dostla, kartlar gizli",
  auksion: "Bota qarşı və ya dostla hərrac",
  goat: "128 əfsanə, hər turda biri",
  ultimate: "Baraban fırlat, 11-i qur",
};

export const POPULAR = ["x0x", "wordle", "karyera", "yuksek", "ortaq", "auksion", "sekil", "ikiherf"];

export function findGame(key: string | undefined): Game | undefined {
  return GAMES.find((g) => g.key === key);
}

export function popularGames(): Game[] {
  return POPULAR.map((key) => findGame(key)).filter((g): g is Game => Boolean(g));
}
