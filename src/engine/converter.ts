import {
  APOS_REGEX_CLASS,
  SEPARATE_S_H_STEMS,
  TURNED_COMMA,
  TUTUQ_SIGN,
} from './alphabetRules';
import { protectSpecialTokens } from './protector';

export type ConversionDirection =
  | 'auto-to-new2026'
  | 'old-to-new2026'
  | 'cyr-to-new2026'
  | 'new2026-to-old'
  | 'new2026-to-cyr';

export type DetectedScript = 'cyrillic' | 'old-latin' | 'new-latin' | 'mixed' | 'neutral';

export interface ConversionOptions {
  direction: ConversionDirection;
  protectUrlsAndEmails?: boolean;
  protectCodeBlocks?: boolean;
  protectTechBrands?: boolean;
  normalizeApostrophes?: boolean;
  customIgnoreWords?: string[];
}

export interface ConversionStats {
  totalWords: number;
  totalChars: number;
  detectedScript: DetectedScript;
  changedCounts: {
    oUmlaut: number; // Ö / ö
    gBreve: number;  // Ğ / ğ
    sCedilla: number; // Ş / ş
    cCedilla: number; // Ç / ç
    totalChangedLetters: number;
  };
}

export interface ConversionResult {
  output: string;
  stats: ConversionStats;
}

const DEFAULT_OPTIONS: Required<ConversionOptions> = {
  direction: 'auto-to-new2026',
  protectUrlsAndEmails: true,
  protectCodeBlocks: true,
  protectTechBrands: true,
  normalizeApostrophes: true,
  customIgnoreWords: [],
};

const CYRILLIC_VOWELS = new Set([
  'А', 'а', 'О', 'о', 'У', 'у', 'И', 'и', 'Э', 'э',
  'Е', 'е', 'Ё', 'ё', 'Ю', 'ю', 'Я', 'я', 'Ў', 'ў', 'Ы', 'ы',
]);

const CYRILLIC_LETTER_RE = /[\u0400-\u04FF]/;
const CYRILLIC_UPPER_RE = /[А-ЯЁЎҚҒҲІ]/;
const CYRILLIC_LOWER_RE = /[а-яёўқғҳі]/;

const LATIN_UPPER_RE = /[A-ZÖĞŞÇÕ]/;
const LATIN_LOWER_RE = /[a-zöğşçõ]/;

/**
 * Matnning asosiy yozuv turini aniqlaydi
 */
export function detectScript(text: string): DetectedScript {
  if (!text.trim()) return 'neutral';

  let cyrCount = 0;
  let latCount = 0;
  let new2026Markers = 0;
  let old1995Markers = 0;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch >= '\u0400' && ch <= '\u04FF') {
      cyrCount++;
    } else if (
      (ch >= 'A' && ch <= 'Z') ||
      (ch >= 'a' && ch <= 'z') ||
      'ÖöĞğŞşÇçÕõ'.includes(ch)
    ) {
      latCount++;
      if ('ÖöĞğŞşÇç'.includes(ch)) {
        new2026Markers++;
      }
    }
  }

  const oldMarkerMatches = text.match(
    new RegExp(`(?:[OoGg]${APOS_REGEX_CLASS}|[Ss][Hh]|[Cc][Hh])`, 'g')
  );
  if (oldMarkerMatches) {
    old1995Markers = oldMarkerMatches.length;
  }

  if (cyrCount === 0 && latCount === 0) return 'neutral';
  if (cyrCount > 0 && latCount > 0) {
    const ratio = Math.min(cyrCount, latCount) / (cyrCount + latCount);
    if (ratio > 0.12) return 'mixed';
  }

  if (cyrCount > latCount) return 'cyrillic';
  if (new2026Markers > 0 && old1995Markers === 0) return 'new-latin';
  return 'old-latin';
}

/**
 * Kirill harfi CAPS so'z ichida turganini tekshiradi (ЁШЛАР -> YOŞLAR, Ёшлар -> Yoşlar)
 */
function isCyrillicCapsContext(str: string, index: number): boolean {
  // Check next Cyrillic letter in same word
  for (let i = index + 1; i < str.length; i++) {
    const ch = str[i];
    if (ch === 'ъ' || ch === 'Ъ' || ch === 'ь' || ch === 'Ь') continue;
    if (!CYRILLIC_LETTER_RE.test(ch)) break;
    return CYRILLIC_UPPER_RE.test(ch);
  }
  // No next letter in word -> check previous Cyrillic letter in word
  for (let i = index - 1; i >= 0; i--) {
    const ch = str[i];
    if (ch === 'ъ' || ch === 'Ъ' || ch === 'ь' || ch === 'Ь') continue;
    if (!CYRILLIC_LETTER_RE.test(ch)) break;
    if (CYRILLIC_LOWER_RE.test(ch)) return false;
    if (CYRILLIC_UPPER_RE.test(ch)) return true;
  }
  return false;
}

/**
 * Lotin harfi CAPS so'z ichida turganini tekshiradi (ŞAHAR -> SHAHAR, Şahar -> Shahar)
 */
function isLatinCapsContext(str: string, index: number): boolean {
  for (let i = index + 1; i < str.length; i++) {
    const ch = str[i];
    if (ch === TUTUQ_SIGN || ch === TURNED_COMMA || ch === "'") continue;
    if (!LATIN_UPPER_RE.test(ch) && !LATIN_LOWER_RE.test(ch)) break;
    return LATIN_UPPER_RE.test(ch);
  }
  for (let i = index - 1; i >= 0; i--) {
    const ch = str[i];
    if (ch === TUTUQ_SIGN || ch === TURNED_COMMA || ch === "'") continue;
    if (!LATIN_UPPER_RE.test(ch) && !LATIN_LOWER_RE.test(ch)) break;
    if (LATIN_LOWER_RE.test(ch)) return false;
    if (LATIN_UPPER_RE.test(ch)) return true;
  }
  return false;
}

const CYRILLIC_WORD_EXCEPTIONS: Array<[RegExp, (match: string) => string]> = [
  // O'zbek lotin imlosida yumshatish va y tushib qoladigan o'zlashma so'zlar
  [/сентябр(ь)?/gi, (m) => applyWordCase(m, 'sentabr')],
  [/октябр(ь)?/gi, (m) => applyWordCase(m, 'oktabr')],
  [/бюджет/gi, (m) => applyWordCase(m, 'budjet')],
  [/сюжет/gi, (m) => applyWordCase(m, 'sujet')],
  [/жюри/gi, (m) => applyWordCase(m, 'juri')],
  [/парашют/gi, (m) => applyWordCase(m, 'paraşut')],
  [/брошюра/gi, (m) => applyWordCase(m, 'broşura')],
  [/мўъжиза/gi, (m) => applyWordCase(m, 'möjiza')],
  [/мўътабар/gi, (m) => applyWordCase(m, 'mötabar')],
  [/мўътадил/gi, (m) => applyWordCase(m, 'mötadil')],
  [/шўъба/gi, (m) => applyWordCase(m, 'şöba')],
  [/(?<![а-яёўқғҳ])цирк/gi, (m) => applyWordCase(m, 'sirk')],
];

function applyWordCase(source: string, targetLower: string): string {
  const lettersOnly = Array.from(source).filter((c) => CYRILLIC_LETTER_RE.test(c) || LATIN_UPPER_RE.test(c) || LATIN_LOWER_RE.test(c));
  if (lettersOnly.length === 0) return targetLower;
  const allUpper = lettersOnly.length > 1 && lettersOnly.every((c) => c === c.toUpperCase() && c !== c.toLowerCase());
  if (allUpper) {
    // Standard ASCII/Unicode upper without Turkish dotted-I!
    return targetLower.toUpperCase();
  }
  const first = lettersOnly[0];
  if (first === first.toUpperCase() && first !== first.toLowerCase()) {
    return targetLower[0].toUpperCase() + targetLower.slice(1);
  }
  return targetLower;
}

const CYR_SINGLE_MAP: Record<string, string> = {
  А: 'A', а: 'a',
  Б: 'B', б: 'b',
  В: 'V', в: 'v',
  Г: 'G', г: 'g',
  Д: 'D', д: 'd',
  Ж: 'J', ж: 'j',
  З: 'Z', з: 'z',
  И: 'I', и: 'i',
  Й: 'Y', й: 'y',
  К: 'K', к: 'k',
  Л: 'L', л: 'l',
  М: 'M', м: 'm',
  Н: 'N', н: 'n',
  О: 'O', о: 'o',
  П: 'P', п: 'p',
  Р: 'R', р: 'r',
  С: 'S', с: 's',
  Т: 'T', т: 't',
  У: 'U', у: 'u',
  Ф: 'F', ф: 'f',
  Х: 'X', х: 'x',
  Қ: 'Q', қ: 'q',
  Ҳ: 'H', ҳ: 'h',
  Э: 'E', э: 'e',
  Ы: 'I', ы: 'i',
  І: 'I', і: 'i',
  // OʻRQ-1184 (2026.10.21) 4 yangi harf:
  Ў: 'Ö', ў: 'ö',
  Ғ: 'Ğ', ғ: 'ğ',
  Ш: 'Ş', ш: 'ş',
  Щ: 'Ş', щ: 'ş',
  Ч: 'Ç', ч: 'ç',
};

/**
 * O'zbek kirill matnini to'g'ridan-to'g'ri 2026-yilgi Yangi Lotin alifbosiga (OʻRQ-1184) o'giradi
 */
export function convertCyrillicToNew2026(input: string): string {
  if (!input) return '';

  let text = input;

  // 1. Sanalar chiziqchasi: "2026 йил" -> "2026-йил", "21 октябрь" -> "21-октябрь"
  text = text.replace(
    /\b((?:1[0-9]{3}|20[0-9]{2}))\s+(йил(?:и|да|дан|га|ги|нинг|лар|ларда)?)(?![а-яёўқғҳ])/gi,
    '$1-$2'
  );
  text = text.replace(
    /\b([1-9]|[12][0-9]|3[01])\s+(январ(?:ь)?|феврал(?:ь)?|март|апрел(?:ь)?|май|июн(?:ь)?|июл(?:ь)?|август|сентябр(?:ь)?|октябр(?:ь)?|ноябр(?:ь)?|декабр(?:ь)?)(?![а-яёўқғҳ])/gi,
    '$1-$2'
  );

  // 2. Maxsus lug'aviy istisnolar (октябрь -> oktabr, мўъжиза -> möjiza va h.k.)
  for (const [regex, replacer] of CYRILLIC_WORD_EXCEPTIONS) {
    text = text.replace(regex, replacer);
  }

  // 3. Harfma-harf kontekstual tahlil
  let out = '';
  const len = text.length;

  for (let i = 0; i < len; i++) {
    const ch = text[i];
    const prev = i > 0 ? text[i - 1] : '';
    const next = i + 1 < len ? text[i + 1] : '';

    // Ь + О -> yo (батальон -> batalyon, медальон -> medalyon)
    if ((ch === 'ь' || ch === 'Ь') && (next === 'о' || next === 'О')) {
      const caps = next === 'О' || isCyrillicCapsContext(text, i);
      out += caps ? 'YO' : 'yo';
      i++; // skip 'о'
      continue;
    }

    // Ь yumshatish belgisi boshqa o'rinlarda tushib qoladi (keyingi е -> ye bo'lishiga prev orqali xizmat qiladi)
    if (ch === 'ь' || ch === 'Ь') {
      continue;
    }

    // Ъ tutuq belgisi
    if (ch === 'ъ' || ch === 'Ъ') {
      // ў dan keyin (мўъжиза) yoki е, ё, ю, я dan oldin (объект, съезд) tushib qoladi
      if (
        prev === 'ў' || prev === 'Ў' ||
        'ЕеЁёЮюЯя'.includes(next)
      ) {
        continue;
      }
      out += TUTUQ_SIGN;
      continue;
    }

    // Е / е kontekstual qoidasi
    if (ch === 'Е' || ch === 'е') {
      const isYePosition =
        !prev ||
        !CYRILLIC_LETTER_RE.test(prev) ||
        CYRILLIC_VOWELS.has(prev) ||
        prev === 'ъ' || prev === 'Ъ' ||
        prev === 'ь' || prev === 'Ь';

      if (isYePosition) {
        if (ch === 'е') {
          out += 'ye';
        } else {
          out += isCyrillicCapsContext(text, i) ? 'YE' : 'Ye';
        }
      } else {
        out += ch === 'Е' ? 'E' : 'e';
      }
      continue;
    }

    // Ё / ё -> Yo / YO / yo
    if (ch === 'Ё' || ch === 'ё') {
      if (ch === 'ё') out += 'yo';
      else out += isCyrillicCapsContext(text, i) ? 'YO' : 'Yo';
      continue;
    }

    // Ю / ю -> Yu / YU / yu
    if (ch === 'Ю' || ch === 'ю') {
      if (ch === 'ю') out += 'yu';
      else out += isCyrillicCapsContext(text, i) ? 'YU' : 'Yu';
      continue;
    }

    // Я / я -> Ya / YA / ya
    if (ch === 'Я' || ch === 'я') {
      if (ch === 'я') out += 'ya';
      else out += isCyrillicCapsContext(text, i) ? 'YA' : 'Ya';
      continue;
    }

    // Ц / ц kontekstual qoidasi: unlidan keyin ts, so'z boshi va undoshdan keyin s
    if (ch === 'Ц' || ch === 'ц') {
      const afterVowel = Boolean(prev && CYRILLIC_VOWELS.has(prev));
      if (afterVowel) {
        if (ch === 'ц') out += 'ts';
        else out += isCyrillicCapsContext(text, i) ? 'TS' : 'Ts';
      } else {
        out += ch === 'Ц' ? 'S' : 's';
      }
      continue;
    }

    const mapped = CYR_SINGLE_MAP[ch];
    out += mapped !== undefined ? mapped : ch;
  }

  return out;
}

/**
 * Eski Lotin (1995) matnini 2026-yilgi Yangi Lotin alifbosiga (OʻRQ-1184) o'giradi
 */
export function convertOldLatinToNew2026(
  input: string,
  normalizeApostrophes = true
): string {
  if (!input) return '';

  const shGuard: string[] = [];
  const guardToken = (val: string): string => {
    const idx = shGuard.length;
    shGuard.push(val);
    return `\uE100${idx}\uE101`;
  };

  let text = input;

  // 1. Yagona tirnoq ichiga olingan so'zlarni ajratish: masalan 'bobo' da oxirgi ' o' harfiga aylanib ketmasligi uchun!
  // Lekin 'o'zbek' yoki 'tog'' ichidagi harflar to'g'ri o'giriladi!
  text = text.replace(
    /(^|[\s([{"«„])(['‘])([^\s'‘’][^'‘’\n]{0,80}?)(['’])(?=[\s)\]}"»“.,!?;:-]|$)/gm,
    (fullMatch, pre: string, openQ: string, inner: string, closeQ: string) => {
      // Agar inner oxiri g bilan tugasa va keyin YANA bitta apostrof bo'lmasa:
      // Masalan: 'tog'' da regex greedy emas, shuning uchun inner="tog", closeQ="'" va undan keyin "'" bo'lsa bu regexga tushmaydi (lookahead saqlaydi).
      // 'bobo' da inner="bobo" -> oxirgi 'o' + closeQ="'" xato 'ö' bo'lib ketmasligi uchun inner alohida o'giriladi!
      if (/[OoGg]$/.test(inner)) {
        const convertedInner = convertOldLatinCore(inner, normalizeApostrophes, guardToken);
        return `${pre}${guardToken(`${openQ}${convertedInner}${closeQ}`)}`;
      }
      return fullMatch;
    }
  );

  text = convertOldLatinCore(text, normalizeApostrophes, guardToken);

  if (shGuard.length > 0) {
    text = text.replace(/\uE100(\d+)\uE101/g, (_m, idxStr: string) => {
      return shGuard[Number(idxStr)] ?? '';
    });
  }

  return text;
}

function convertOldLatinCore(
  input: string,
  normalizeApostrophes: boolean,
  guardToken: (val: string) => string
): string {
  let text = input;

  // 1. s + tutuq + h (Is'hoq, as'hob, mus'haf, mas'h) -> sʼh (ş bo'lib ketmasin!)
  text = text.replace(
    new RegExp(`([Ss])${APOS_REGEX_CLASS}([Hh])`, 'g'),
    (_m, s: string, h: string) => guardToken(`${s}${TUTUQ_SIGN}${h}`)
  );

  // 2. Tutuq tushirib yozilgan ishoq, ashob, mushaf o'zaklari (qo'shimchalari bilan: Ishoqov, ashoblari)
  const stemsPattern = SEPARATE_S_H_STEMS.join('|');
  text = text.replace(
    new RegExp(`\\b(${stemsPattern})([a-zA-Z]{0,10})\\b`, 'gi'),
    (_m, stem: string, suffix: string) => {
      // Insert s + h safely without turning into ş; convert suffix normally!
      const convertedSuffix = convertOldLatinCore(suffix, normalizeApostrophes, guardToken);
      return guardToken(stem) + convertedSuffix;
    }
  );

  // 3. Oʻ / oʻ -> Ö / ö va Gʻ / gʻ -> Ğ / ğ (barcha apostrof turlari bilan)
  text = text.replace(new RegExp(`O${APOS_REGEX_CLASS}`, 'g'), 'Ö');
  text = text.replace(new RegExp(`o${APOS_REGEX_CLASS}`, 'g'), 'ö');
  text = text.replace(new RegExp(`G${APOS_REGEX_CLASS}`, 'g'), 'Ğ');
  text = text.replace(new RegExp(`g${APOS_REGEX_CLASS}`, 'g'), 'ğ');

  // 4. 2023-yilgi loyihadagi Õ / õ belgilarini ham rasmiy Ö / ö ga keltirish
  text = text.replace(/Õ/g, 'Ö').replace(/õ/g, 'ö');

  // 5. Sh / SH / sh -> Ş / ş va Ch / CH / ch -> Ç / ç
  text = text.replace(/S[Hh]/g, 'Ş').replace(/s[Hh]/g, 'ş');
  text = text.replace(/C[Hh]/g, 'Ç').replace(/c[Hh]/g, 'ç');

  // 6. So'z ichidagi tutuq belgilarini (ma'no, san'at, ta'lim, şe'r) yagona U+02BC (ʼ) ga keltirish
  if (normalizeApostrophes) {
    text = text.replace(
      new RegExp(`([A-Za-zÖöĞğŞşÇç])${APOS_REGEX_CLASS}([A-Za-zÖöĞğŞşÇç])`, 'g'),
      `$1${TUTUQ_SIGN}$2`
    );
  }

  return text;
}

/**
 * Yangi Lotin (2026) matnini Eski Lotin (1995) yozuviga teskari o'giradi
 */
export function convertNew2026ToOldLatin(input: string): string {
  if (!input) return '';

  let out = '';
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === 'Ö' || ch === 'Õ') {
      out += `O${TURNED_COMMA}`;
    } else if (ch === 'ö' || ch === 'õ') {
      out += `o${TURNED_COMMA}`;
    } else if (ch === 'Ğ') {
      out += `G${TURNED_COMMA}`;
    } else if (ch === 'ğ') {
      out += `g${TURNED_COMMA}`;
    } else if (ch === 'Ş') {
      out += isLatinCapsContext(input, i) ? 'SH' : 'Sh';
    } else if (ch === 'ş') {
      out += 'sh';
    } else if (ch === 'Ç') {
      out += isLatinCapsContext(input, i) ? 'CH' : 'Ch';
    } else if (ch === 'ç') {
      out += 'ch';
    } else {
      out += ch;
    }
  }
  return out;
}

const LATIN_VOWELS = new Set(['A', 'a', 'E', 'e', 'I', 'i', 'O', 'o', 'Ö', 'ö', 'U', 'u']);

const NEW2026_TO_CYR_EXCEPTIONS: Array<[RegExp, (m: string) => string]> = [
  [/\bmöjiza/gi, (m) => applyLatinToCyrCase(m, 'мўъжиза')],
  [/\bmötabar/gi, (m) => applyLatinToCyrCase(m, 'мўътабар')],
  [/\bmötadil/gi, (m) => applyLatinToCyrCase(m, 'мўътадил')],
  [/\bsentabr/gi, (m) => applyLatinToCyrCase(m, 'сентябрь')],
  [/\boktabr/gi, (m) => applyLatinToCyrCase(m, 'октябрь')],
];

function applyLatinToCyrCase(source: string, targetLowerCyr: string): string {
  const letters = Array.from(source).filter((c) => LATIN_UPPER_RE.test(c) || LATIN_LOWER_RE.test(c));
  if (letters.length === 0) return targetLowerCyr;
  const allUpper = letters.length > 1 && letters.every((c) => LATIN_UPPER_RE.test(c));
  if (allUpper) return targetLowerCyr.toUpperCase();
  if (LATIN_UPPER_RE.test(letters[0])) {
    return targetLowerCyr[0].toUpperCase() + targetLowerCyr.slice(1);
  }
  return targetLowerCyr;
}

const LAT_SINGLE_TO_CYR: Record<string, string> = {
  A: 'А', a: 'а',
  B: 'Б', b: 'б',
  D: 'Д', d: 'д',
  F: 'Ф', f: 'ф',
  G: 'Г', g: 'г',
  Ğ: 'Ғ', ğ: 'ғ',
  H: 'Ҳ', h: 'ҳ',
  I: 'И', i: 'и',
  J: 'Ж', j: 'ж',
  K: 'К', k: 'к',
  L: 'Л', l: 'л',
  M: 'М', m: 'м',
  N: 'Н', n: 'н',
  O: 'О', o: 'о',
  Ö: 'Ў', ö: 'ў',
  P: 'П', p: 'п',
  Q: 'Қ', q: 'қ',
  R: 'Р', r: 'р',
  S: 'С', s: 'с',
  Ş: 'Ш', ş: 'ш',
  Ç: 'Ч', ç: 'ч',
  T: 'Т', t: 'т',
  U: 'У', u: 'у',
  V: 'В', v: 'в',
  X: 'Х', x: 'х',
  Y: 'Й', y: 'й',
  Z: 'З', z: 'з',
};

/**
 * Yangi Lotin (2026) matnini O'zbek Kirill alifbosiga o'giradi
 */
export function convertNew2026ToCyrillic(input: string): string {
  if (!input) return '';

  // Avval aralash eski lotin elementlari bo'lsa 2026 ga keltirib olamiz
  let text = convertOldLatinToNew2026(input, true);

  for (const [re, fn] of NEW2026_TO_CYR_EXCEPTIONS) {
    text = text.replace(re, fn);
  }

  // sʼh -> сҳ (Isʼhoq -> Исҳоқ)
  text = text.replace(/([Ss])ʼ([Hh])/g, (_m, s: string, h: string) => {
    return (s === 'S' ? 'С' : 'с') + (h === 'H' ? 'Ҳ' : 'ҳ');
  });

  let out = '';
  const len = text.length;

  for (let i = 0; i < len; i++) {
    const ch = text[i];
    const prev = i > 0 ? text[i - 1] : '';
    const next = i + 1 < len ? text[i + 1] : '';

    // Yo, Yu, Ya, Ye birikmalari
    if (ch === 'Y' || ch === 'y') {
      if (next === 'o' || next === 'O') {
        out += ch === 'Y' ? 'Ё' : 'ё';
        i++;
        continue;
      }
      if (next === 'u' || next === 'U') {
        out += ch === 'Y' ? 'Ю' : 'ю';
        i++;
        continue;
      }
      if (next === 'a' || next === 'A') {
        out += ch === 'Y' ? 'Я' : 'я';
        i++;
        continue;
      }
      if (next === 'e' || next === 'E') {
        out += ch === 'Y' ? 'Е' : 'е';
        i++;
        continue;
      }
    }

    // Ts -> Ц
    if ((ch === 'T' || ch === 't') && (next === 's' || next === 'S')) {
      out += ch === 'T' ? 'Ц' : 'ц';
      i++;
      continue;
    }

    // E / e: so'z boshida va unlidan keyin Э / э, undoshdan keyin Е / е
    if (ch === 'E' || ch === 'e') {
      const isWordStartOrAfterVowel =
        !prev ||
        (!LATIN_UPPER_RE.test(prev) && !LATIN_LOWER_RE.test(prev) && prev !== TUTUQ_SIGN) ||
        LATIN_VOWELS.has(prev);
      if (isWordStartOrAfterVowel) {
        out += ch === 'E' ? 'Э' : 'э';
      } else {
        out += ch === 'E' ? 'Е' : 'е';
      }
      continue;
    }

    // Tutuq belgisi -> ъ (bosh harfli so'z ichida Ъ, aks holda ъ)
    if (ch === TUTUQ_SIGN) {
      out += isLatinCapsContext(text, i) ? 'Ъ' : 'ъ';
      continue;
    }

    const mapped = LAT_SINGLE_TO_CYR[ch];
    out += mapped !== undefined ? mapped : ch;
  }

  return out;
}

/**
 * Yagona kirish nuqtasi: istalgan matnni himoya qatlami va statistika bilan o'giradi
 */
export function convertText(
  input: string,
  userOptions?: Partial<ConversionOptions>
): ConversionResult {
  const opts: Required<ConversionOptions> = {
    ...DEFAULT_OPTIONS,
    ...userOptions,
  };

  const detectedScript = detectScript(input);

  const { maskedText, restore } = protectSpecialTokens(input, {
    protectUrlsAndEmails: opts.protectUrlsAndEmails,
    protectCodeBlocks: opts.protectCodeBlocks,
    protectTechBrands: opts.protectTechBrands,
    customIgnoreWords: opts.customIgnoreWords,
  });

  let convertedMasked = maskedText;

  switch (opts.direction) {
    case 'auto-to-new2026': {
      // Aralash matnlarda ham kirill, ham eski lotin qismlarini ketma-ket toza o'giradi
      const afterCyr = convertCyrillicToNew2026(maskedText);
      convertedMasked = convertOldLatinToNew2026(afterCyr, opts.normalizeApostrophes);
      break;
    }
    case 'old-to-new2026':
      convertedMasked = convertOldLatinToNew2026(maskedText, opts.normalizeApostrophes);
      break;
    case 'cyr-to-new2026':
      convertedMasked = convertCyrillicToNew2026(maskedText);
      break;
    case 'new2026-to-old':
      convertedMasked = convertNew2026ToOldLatin(maskedText);
      break;
    case 'new2026-to-cyr':
      convertedMasked = convertNew2026ToCyrillic(maskedText);
      break;
  }

  const output = restore(convertedMasked);

  // Statistika hisoblash (faqat himoyalangan URL/kodlardan tashqari o'girilgan qismda)
  let oUmlaut = 0;
  let gBreve = 0;
  let sCedilla = 0;
  let cCedilla = 0;

  for (let i = 0; i < convertedMasked.length; i++) {
    const c = convertedMasked[i];
    if (c === 'Ö' || c === 'ö') oUmlaut++;
    else if (c === 'Ğ' || c === 'ğ') gBreve++;
    else if (c === 'Ş' || c === 'ş') sCedilla++;
    else if (c === 'Ç' || c === 'ç') cCedilla++;
  }

  const trimmed = output.trim();
  const totalWords = trimmed ? trimmed.split(/\s+/).length : 0;

  return {
    output,
    stats: {
      totalWords,
      totalChars: output.length,
      detectedScript,
      changedCounts: {
        oUmlaut,
        gBreve,
        sCedilla,
        cCedilla,
        totalChangedLetters: oUmlaut + gBreve + sCedilla + cCedilla,
      },
    },
  };
}

/**
 * Sayt interfeys matnlarini (standart 2026 yangi alifboda yozilgan)
 * bir zumda Eski lotin (1995) yoki Kirillga moslab beruvchi yordamchi
 */
export type UiScriptMode = 'new2026' | 'old1995' | 'cyrillic';

export function localizeUiText(textIn2026: string, mode: UiScriptMode): string {
  if (mode === 'new2026') return textIn2026;
  if (mode === 'old1995') return convertNew2026ToOldLatin(textIn2026);
  return convertNew2026ToCyrillic(textIn2026);
}
