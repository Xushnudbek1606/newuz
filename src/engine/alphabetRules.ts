export interface AlphabetLetterInfo {
  order: number;
  upper: string;
  lower: string;
  oldLatin: string;
  cyrillic: string;
  ipa: string;
  exampleOld: string;
  exampleNew: string;
  exampleCyr: string;
  isChanged: boolean;
  note?: string;
}

/**
 * Oʻzbekiston Respublikasining 2026-yil 21-oktabrdagi OʻRQ-1184-sonli Qonuni
 * asosida tasdiqlangan 28 ta harf va 1 ta tutuq belgisi (ʼ).
 */
export const OFFICIAL_ALPHABET_2026: AlphabetLetterInfo[] = [
  { order: 1, upper: 'A', lower: 'a', oldLatin: 'A a', cyrillic: 'А а', ipa: '[a], [æ]', exampleOld: 'alifbo', exampleNew: 'alifbo', exampleCyr: 'алифбо', isChanged: false },
  { order: 2, upper: 'B', lower: 'b', oldLatin: 'B b', cyrillic: 'Б б', ipa: '[b]', exampleOld: 'bahor', exampleNew: 'bahor', exampleCyr: 'баҳор', isChanged: false },
  { order: 3, upper: 'D', lower: 'd', oldLatin: 'D d', cyrillic: 'Д д', ipa: '[d]', exampleOld: 'dengiz', exampleNew: 'dengiz', exampleCyr: 'денгиз', isChanged: false },
  { order: 4, upper: 'E', lower: 'e', oldLatin: 'E e', cyrillic: 'Э э / Е е', ipa: '[e]', exampleOld: 'ertak', exampleNew: 'ertak', exampleCyr: 'эртак', isChanged: false },
  { order: 5, upper: 'F', lower: 'f', oldLatin: 'F f', cyrillic: 'Ф ф', ipa: '[f]', exampleOld: 'fan', exampleNew: 'fan', exampleCyr: 'фан', isChanged: false },
  { order: 6, upper: 'G', lower: 'g', oldLatin: 'G g', cyrillic: 'Г г', ipa: '[g]', exampleOld: 'gulzor', exampleNew: 'gulzor', exampleCyr: 'гулзор', isChanged: false },
  {
    order: 7,
    upper: 'Ğ',
    lower: 'ğ',
    oldLatin: 'Gʻ gʻ',
    cyrillic: 'Ғ ғ',
    ipa: '[ʁ]',
    exampleOld: 'gʻalaba, togʻ',
    exampleNew: 'ğalaba, toğ',
    exampleCyr: 'ғалаба, тоғ',
    isChanged: true,
    note: 'Avvalgi Gʻ (apostrofli birikma) örniga yagona diakritik harf',
  },
  { order: 8, upper: 'H', lower: 'h', oldLatin: 'H h', cyrillic: 'Ҳ ҳ', ipa: '[h]', exampleOld: 'hikmat', exampleNew: 'hikmat', exampleCyr: 'ҳикмат', isChanged: false },
  { order: 9, upper: 'I', lower: 'i', oldLatin: 'I i', cyrillic: 'И и', ipa: '[i], [ɨ]', exampleOld: 'ilm', exampleNew: 'ilm', exampleCyr: 'илм', isChanged: false, note: 'Katta harfi doim nuqtasiz I (turkcha İ emas)' },
  { order: 10, upper: 'J', lower: 'j', oldLatin: 'J j', cyrillic: 'Ж ж', ipa: '[dʒ], [ʒ]', exampleOld: 'jahon', exampleNew: 'jahon', exampleCyr: 'жаҳон', isChanged: false },
  { order: 11, upper: 'K', lower: 'k', oldLatin: 'K k', cyrillic: 'К к', ipa: '[k]', exampleOld: 'kitob', exampleNew: 'kitob', exampleCyr: 'китоб', isChanged: false },
  { order: 12, upper: 'L', lower: 'l', oldLatin: 'L l', cyrillic: 'Л л', ipa: '[l]', exampleOld: 'lola', exampleNew: 'lola', exampleCyr: 'лола', isChanged: false },
  { order: 13, upper: 'M', lower: 'm', oldLatin: 'M m', cyrillic: 'М м', ipa: '[m]', exampleOld: 'maktab', exampleNew: 'maktab', exampleCyr: 'мактаб', isChanged: false },
  { order: 14, upper: 'N', lower: 'n', oldLatin: 'N n', cyrillic: 'Н н', ipa: '[n]', exampleOld: 'nur', exampleNew: 'nur', exampleCyr: 'нур', isChanged: false },
  { order: 15, upper: 'O', lower: 'o', oldLatin: 'O o', cyrillic: 'О о', ipa: '[ɒ]', exampleOld: 'olam', exampleNew: 'olam', exampleCyr: 'олам', isChanged: false },
  {
    order: 16,
    upper: 'Ö',
    lower: 'ö',
    oldLatin: 'Oʻ oʻ',
    cyrillic: 'Ў ў',
    ipa: '[o], [ɵ]',
    exampleOld: 'oʻzbek, koʻngil',
    exampleNew: 'özbek, köngil',
    exampleCyr: 'ўзбек, кўнгил',
    isChanged: true,
    note: 'Avvalgi Oʻ (apostrofli birikma) örniga yagona Ö harfi',
  },
  { order: 17, upper: 'P', lower: 'p', oldLatin: 'P p', cyrillic: 'П п', ipa: '[p]', exampleOld: 'parvoz', exampleNew: 'parvoz', exampleCyr: 'парвоз', isChanged: false },
  { order: 18, upper: 'Q', lower: 'q', oldLatin: 'Q q', cyrillic: 'Қ қ', ipa: '[q]', exampleOld: 'quyosh', exampleNew: 'quyoş', exampleCyr: 'қуёш', isChanged: false },
  { order: 19, upper: 'R', lower: 'r', oldLatin: 'R r', cyrillic: 'Р р', ipa: '[r]', exampleOld: 'raqam', exampleNew: 'raqam', exampleCyr: 'рақам', isChanged: false },
  { order: 20, upper: 'S', lower: 's', oldLatin: 'S s', cyrillic: 'С с / Ц ц', ipa: '[s]', exampleOld: 'saboq', exampleNew: 'saboq', exampleCyr: 'сабоқ', isChanged: false },
  {
    order: 21,
    upper: 'Ş',
    lower: 'ş',
    oldLatin: 'Sh sh',
    cyrillic: 'Ш ш',
    ipa: '[ʃ]',
    exampleOld: 'shahar, ishlash',
    exampleNew: 'şahar, işlaş',
    exampleCyr: 'шаҳар, ишлаш',
    isChanged: true,
    note: 'Avvalgi Sh qöş harfi örniga yagona Ş (s-sedilya) harfi',
  },
  {
    order: 22,
    upper: 'Ç',
    lower: 'ç',
    oldLatin: 'Ch ch',
    cyrillic: 'Ч ч',
    ipa: '[tʃ]',
    exampleOld: 'chiroyli, kecha',
    exampleNew: 'çiroyli, keça',
    exampleCyr: 'чиройли, кеча',
    isChanged: true,
    note: 'Avvalgi Ch qöş harfi örniga yagona Ç (c-sedilya) harfi',
  },
  { order: 23, upper: 'T', lower: 't', oldLatin: 'T t', cyrillic: 'Т т', ipa: '[t]', exampleOld: 'tarix', exampleNew: 'tarix', exampleCyr: 'тарих', isChanged: false },
  { order: 24, upper: 'U', lower: 'u', oldLatin: 'U u', cyrillic: 'У у', ipa: '[u]', exampleOld: 'umid', exampleNew: 'umid', exampleCyr: 'умид', isChanged: false },
  { order: 25, upper: 'V', lower: 'v', oldLatin: 'V v', cyrillic: 'В в', ipa: '[v], [w]', exampleOld: 'vatan', exampleNew: 'vatan', exampleCyr: 'ватан', isChanged: false },
  { order: 26, upper: 'X', lower: 'x', oldLatin: 'X x', cyrillic: 'Х х', ipa: '[χ]', exampleOld: 'xalq', exampleNew: 'xalq', exampleCyr: 'халқ', isChanged: false },
  { order: 27, upper: 'Y', lower: 'y', oldLatin: 'Y y', cyrillic: 'Й й', ipa: '[j]', exampleOld: 'yulduz', exampleNew: 'yulduz', exampleCyr: 'юлдуз', isChanged: false },
  { order: 28, upper: 'Z', lower: 'z', oldLatin: 'Z z', cyrillic: 'З з', ipa: '[z]', exampleOld: 'ziyo', exampleNew: 'ziyo', exampleCyr: 'зиё', isChanged: false },
];

export interface SampleTextItem {
  id: string;
  title: string;
  badge: string;
  content: string;
}

export const SAMPLE_TEXTS: SampleTextItem[] = [
  {
    id: 'qodiriy',
    title: 'Abdulla Qodiriy — Ötkan kunlar (Eski lotin)',
    badge: 'Eski lotin → 2026',
    content: `Oʻtkan kunlar — oʻzbek adabiyotining eng goʻzal durdonasi. Dalada koʻklam chogʻi, bogʻlarda qushlarning shodon sayrashi eshitiladi. Otabek Toshkentdan Margʻilonga yoʻl olganida koʻnglida ajoyib oʻylar kechar edi. Maʼrifat va sanʼat ahlining oʻlmas asari bugun ham oʻz qadrini yoʻqotmagan.`,
  },
  {
    id: 'cholpon',
    title: 'Çölpon — Keça va kunduz (Kirill)',
    badge: 'Kirill → 2026',
    content: `Баҳор келиши билан бутун ўлка яшил либосга бурканди. Чўлпон ўзининг «Кеча ва кундуз» романида халқнинг кўнглидаги энг нозик туйғуларни, эрк ва маърифатга бўлган кучли иштиёқни маҳорат билан тасвирлаган. 2026 йил 21 октябрь куни қабул қилинган қонун ўзбек ёзувида янги даврни бошлаб берди.`,
  },
  {
    id: 'law1184',
    title: 'OʻRQ-1184 Qonuni va texnik matn (Aralaş)',
    badge: 'Aralaş + URL himoyasi',
    content: `2026-yil 21-oktabr kuni O‘zbekiston Respublikasining O‘RQ-1184-sonli Qonuni imzolandi. Unga ko'ra o'zbek, g'alaba, shahar, chiroq kabi so‘zlar endilikda bir tovush — bir harf tamoyili asosida yoziladi. Rasmiy ma'lumotlar https://shahar.uz/choy-madaniyati saytida va info@gulshan.uz manzilida joylashtirilgan. Shuningdek, Is'hoq va as'hob kabi so‘zlarda hamda мўъжиза, объект, конституция, лицей атамаларида имло меъёрлари тўлиқ сақланади.`,
  },
];

/**
 * Barcha turdagi apostrof va tutuq belgilari sinfi
 */
export const APOS_CHARS = `\u02BB\u02BC'\\u2018\\u2019\`\\u00B4\\u2032\\u02BF\\u02BE`;
export const APOS_REGEX_CLASS = `[\\u02BB\\u02BC'\\u2018\\u2019\`\\u00B4\\u2032\\u02BF\\u02BE]`;

/**
 * Standart tutuq belgisi (U+02BC — MODIFIER LETTER APOSTROPHE)
 */
export const TUTUQ_SIGN = 'ʼ';
export const TURNED_COMMA = 'ʻ';

/**
 * Arabcha o'zlashmalar: bunda s + h ikki mustaqil tovush (ş emas!)
 * Agar eski lotinda tushirib qoldirilgan bo'lsa ham xato ş bo'lib ketmaydi.
 */
export const SEPARATE_S_H_STEMS = [
  'ishoq',
  'ashob',
  'mushaf',
] as const;

/**
 * Inglizcha qisqartmalar va xalqaro IT brendlar (lotin matn ichida buzilmasligi uchun)
 */
export const DEFAULT_TECH_EXACT_WORDS = new Set([
  "o'clock",
  "don't",
  "can't",
  "won't",
  "isn't",
  "aren't",
  "doesn't",
  "didn't",
  "couldn't",
  "shouldn't",
  "wouldn't",
  "wasn't",
  "weren't",
  "haven't",
  "hasn't",
  "hadn't",
  'github',
  'gitlab',
  'chrome',
  'chromebook',
  'powershell',
  'javascript',
  'typescript',
  'photoshop',
  'microsoft',
  'blockchain',
  'whatsapp',
  'snapchat',
  'wechat',
  'macbook',
  'youtube',
  'twitch',
  'apache',
  'pycharm',
  'webstorm',
  'chatgpt',
]);
