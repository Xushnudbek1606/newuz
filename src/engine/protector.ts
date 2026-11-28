import { DEFAULT_TECH_EXACT_WORDS } from './alphabetRules';

export interface ProtectedTextResult {
  maskedText: string;
  restore: (convertedText: string) => string;
}

export interface ProtectorConfig {
  protectUrlsAndEmails: boolean;
  protectCodeBlocks: boolean;
  protectTechBrands: boolean;
  customIgnoreWords: string[];
}

/**
 * Matn ichidagi URL, email, Markdown kod bloklari va foydalanuvchi kiritgan
 * istisno so'zlarni konvertatsiya davomida buzilmasligi uchun PUA (Private Use Area)
 * markerlari bilan vaqtinchalik himoyalaydi.
 *
 * PUA belgilari (\uE000..\uF8FF) hech qaysi lotin/kirill harf qoidasiga ta'sir qilmaydi!
 */
export function protectSpecialTokens(
  input: string,
  config: ProtectorConfig
): ProtectedTextResult {
  if (!input) {
    return { maskedText: '', restore: (s) => s };
  }

  const vault: string[] = [];
  const stash = (match: string): string => {
    const idx = vault.length;
    vault.push(match);
    // Use Private Use Area delimiters + digits only (never touched by alphabet rules)
    return `\uE000${idx}\uE001`;
  };

  let text = input;

  // 1. Markdown fenced code blocks (```...```) and inline code (`...`) when enabled
  if (config.protectCodeBlocks) {
    text = text.replace(/```[\s\S]*?```/g, stash);
    // Only protect inline `code` if there are at least 2 backticks and not `o\`zbek`!
    // Notice in Uzbek, `o\`` or `g\`` has a single backtick between letters; inline code starts after whitespace/punctuation
    text = text.replace(/(^|[\s([{"«„])(`[^`\n]{1,120}`)(?=[\s)\]}"»“.,!?;:-]|$)/gm, (_m, pre: string, code: string) => {
      return `${pre}${stash(code)}`;
    });
  }

  // 2. URLs, www domains, and Email addresses
  if (config.protectUrlsAndEmails) {
    // Full URLs (http://, https://, ftp://, tg://)
    text = text.replace(/\b(?:https?|ftp|tg):\/\/[^\s<>)"'»”]+/gi, (match) => {
      // Trim trailing punctuation like '.', ',', ';', ':' that belongs to sentence
      const trailingMatch = match.match(/[.,;:!?]+$/);
      if (trailingMatch) {
        const cleanUrl = match.slice(0, -trailingMatch[0].length);
        return stash(cleanUrl) + trailingMatch[0];
      }
      return stash(match);
    });

    // www. domains and t.me/... links
    text = text.replace(/\b(?:www\.[a-z0-9-]+(?:\.[a-z0-9-]+)+|t\.me\/[a-z0-9_]+)(?:\/[^\s<>)"'»”]*)?/gi, (match) => {
      const trailingMatch = match.match(/[.,;:!?]+$/);
      if (trailingMatch) {
        const cleanUrl = match.slice(0, -trailingMatch[0].length);
        return stash(cleanUrl) + trailingMatch[0];
      }
      return stash(match);
    });

    // Email addresses
    text = text.replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, stash);
  }

  // 3. User custom ignore words (exact case-insensitive match on word boundaries)
  const validCustomWords = config.customIgnoreWords
    .map((w) => w.trim())
    .filter((w) => w.length > 0);

  if (validCustomWords.length > 0) {
    const escaped = validCustomWords
      .sort((a, b) => b.length - a.length)
      .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const customRegex = new RegExp(
      `(?<![\\p{L}\\p{N}])(?:${escaped.join('|')})(?![\\p{L}\\p{N}])`,
      'giu'
    );
    text = text.replace(customRegex, stash);
  }

  // 4. Built-in English contractions & unmistakable tech brands (e.g. o'clock, don't, GitHub, PowerShell)
  if (config.protectTechBrands) {
    text = text.replace(
      /\b[A-Za-z]+(?:['’][A-Za-z]+)?\b/g,
      (word) => {
        const lower = word.toLowerCase().replace(/’/g, "'");
        if (DEFAULT_TECH_EXACT_WORDS.has(lower)) {
          return stash(word);
        }
        return word;
      }
    );
  }

  const restore = (convertedText: string): string => {
    if (vault.length === 0) return convertedText;
    return convertedText.replace(/\uE000(\d+)\uE001/g, (_m, idxStr: string) => {
      const idx = Number(idxStr);
      return vault[idx] ?? '';
    });
  };

  return { maskedText: text, restore };
}
