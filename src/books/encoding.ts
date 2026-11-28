import type { BookChapter, BookConversionStats } from './types';

/**
 * Fayl baytlaridan kodirovkani (UTF-8, UTF-16 yoki eski kirill kitoblaridagi Windows-1251)
 * avtomatik aniqlab, toza string qaytaradi.
 */
export function decodeBookBytes(bytes: Uint8Array): string {
  if (bytes.length === 0) return '';

  // UTF-8 BOM
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return new TextDecoder('utf-8').decode(bytes.subarray(3));
  }

  // UTF-16 LE BOM
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder('utf-16le').decode(bytes.subarray(2));
  }

  // UTF-16 BE BOM
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder('utf-16be').decode(bytes.subarray(2));
  }

  // Check XML encoding attribute in first 250 ASCII bytes (common in .fb2)
  const headAscii = new TextDecoder('latin1').decode(bytes.subarray(0, Math.min(250, bytes.length)));
  if (/encoding=["'](?:windows-1251|cp1251)["']/i.test(headAscii)) {
    return new TextDecoder('windows-1251').decode(bytes);
  }

  // Strict UTF-8 try -> fallback to windows-1251 for Cyrillic TXT/FB2 books
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1251').decode(bytes);
  }
}

/**
 * O'girilgan boblardan yagona umumiy kitob statistikasini hisoblaydi
 */
export function computeBookStats(chapters: BookChapter[]): BookConversionStats {
  let totalWords = 0;
  let totalChars = 0;
  let oUmlaut = 0;
  let gBreve = 0;
  let sCedilla = 0;
  let cCedilla = 0;

  for (const ch of chapters) {
    const texts = [ch.title, ...ch.paragraphs];
    for (const t of texts) {
      if (!t) continue;
      totalChars += t.length;
      const trimmed = t.trim();
      if (trimmed) {
        totalWords += trimmed.split(/\s+/).length;
      }
      for (let i = 0; i < t.length; i++) {
        const c = t[i];
        if (c === 'Ö' || c === 'ö') oUmlaut++;
        else if (c === 'Ğ' || c === 'ğ') gBreve++;
        else if (c === 'Ş' || c === 'ş') sCedilla++;
        else if (c === 'Ç' || c === 'ç') cCedilla++;
      }
    }
  }

  return {
    totalWords,
    totalChars,
    chaptersCount: chapters.length,
    oUmlaut,
    gBreve,
    sCedilla,
    cCedilla,
    totalChangedLetters: oUmlaut + gBreve + sCedilla + cCedilla,
  };
}

/**
 * UI qotib qolmasligi uchun uzun sikllarda brauzer render oqimiga navbat beradi
 */
export function yieldToMain(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export function buildOutputFileName(originalName: string, newExtension?: string): string {
  const cleanName = originalName.replace(/\.fb2\.zip$/i, '.fb2');
  const dotIdx = cleanName.lastIndexOf('.');
  const base = dotIdx > 0 ? cleanName.slice(0, dotIdx) : cleanName;
  const ext = newExtension ?? (dotIdx > 0 ? cleanName.slice(dotIdx + 1) : 'txt');
  return `${base}_alifbo2026.${ext}`;
}
