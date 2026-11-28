import JSZip from 'jszip';
import { APOS_REGEX_CLASS } from '../engine/alphabetRules';
import { convertText, type ConversionOptions } from '../engine/converter';
import { buildOutputFileName, computeBookStats, yieldToMain } from './encoding';
import type { BookChapter, ConvertedBookResult, ProgressCallback } from './types';

const APOS_START_RE = new RegExp(`^${APOS_REGEX_CLASS}`);

/**
 * Word (<w:p>) abzasidagi ketma-ket <w:t> tugunlarida bo'linib qolgan qo'sh harflarni
 * (masalan <w:t>O</w:t><w:t>‘zbek</w:t> yoki <w:t>s</w:t><w:t>hahar</w:t>)
 * formatlashni (bold, italic, rang, shrift) 100% saqlagan holda birlashtirib o'giradi.
 */
function convertWordParagraphXml(
  pNode: Element,
  options: ConversionOptions
): { originalText: string; convertedText: string; isHeading: boolean } {
  // Check if paragraph has Heading style
  let isHeading = false;
  const pStyles = pNode.getElementsByTagName('w:pStyle');
  if (pStyles.length > 0) {
    const val = pStyles[0].getAttribute('w:val') ?? '';
    if (/^(?:Heading\d+|Title|Subtitle|Заголовок\s*\d*|Sarlavha)/i.test(val)) {
      isHeading = true;
    }
  }

  // Collect all <w:t> elements inside <w:p> (excluding nested field codes)
  const tNodes = Array.from(pNode.getElementsByTagName('w:t'));
  if (tNodes.length === 0) {
    return { originalText: '', convertedText: '', isHeading };
  }

  const originalParts = tNodes.map((n) => n.textContent ?? '');
  const originalText = originalParts.join('');
  if (!originalText.trim()) {
    return { originalText, convertedText: originalText, isHeading };
  }

  // Stitch split digraphs across adjacent <w:t> boundaries BEFORE per-node conversion
  const working = [...originalParts];
  for (let i = 0; i < working.length - 1; i++) {
    const cur = working[i];
    const nxt = working[i + 1];
    if (!cur || !nxt) continue;

    const lastChar = cur[cur.length - 1];
    const firstNext = nxt[0];

    // Case 1: O/o/G/g at end of run i + apostrophe at start of run i+1 -> move apostrophe into run i
    if ('OoGg'.includes(lastChar) && APOS_START_RE.test(nxt)) {
      working[i] = cur + firstNext;
      working[i + 1] = nxt.slice(1);
      continue;
    }

    // Case 2: S/s + apostrophe + H/h split across runs (e.g. Is' + hoq or I + s'hoq)
    if ('Ss'.includes(lastChar) && APOS_START_RE.test(nxt) && nxt.length >= 2 && 'Hh'.includes(nxt[1])) {
      working[i] = cur + nxt.slice(0, 2);
      working[i + 1] = nxt.slice(2);
      continue;
    }

    // Case 3: S/s/C/c at end of run i + H/h at start of run i+1 (Sh / Ch split across formatting boundary)
    if (('SsCc'.includes(lastChar)) && ('Hh'.includes(firstNext))) {
      // Check combined local word isn't ishoq/ashob/mushaf
      const combinedTail = cur.slice(-4) + nxt.slice(0, 5);
      if (!/(?:ishoq|ashob|mushaf)/i.test(combinedTail)) {
        working[i] = cur + firstNext;
        working[i + 1] = nxt.slice(1);
        continue;
      }
    }

    // Case 4: Cyrillic Ь/ь + О/о split across runs (баталь + он)
    if ((lastChar === 'ь' || lastChar === 'Ь') && (firstNext === 'о' || firstNext === 'О')) {
      working[i] = cur + firstNext;
      working[i + 1] = nxt.slice(1);
    }
  }

  // Now convert each run while respecting Cyrillic vowel/consonant context from previous run!
  const convertedParts: string[] = [];
  for (let i = 0; i < working.length; i++) {
    const segment = working[i];
    if (!segment) {
      convertedParts.push('');
      continue;
    }

    // If Cyrillic contextual 'Е/е' or 'Ц/ц' starts this run right after a Cyrillic consonant in previous run:
    const prevRun = i > 0 ? working[i - 1] : '';
    const prevChar = prevRun ? prevRun[prevRun.length - 1] : '';
    const firstChar = segment[0];

    if (
      prevChar &&
      /[\u0400-\u04FF]/.test(prevChar) &&
      (firstChar === 'Е' || firstChar === 'е' || firstChar === 'Ц' || firstChar === 'ц')
    ) {
      // Prefix with prevChar, convert, then strip converted prevChar prefix
      const convertedPrevOnly = convertText(prevChar, options).output;
      const convertedWithPrev = convertText(prevChar + segment, options).output;
      if (convertedWithPrev.startsWith(convertedPrevOnly)) {
        convertedParts.push(convertedWithPrev.slice(convertedPrevOnly.length));
        continue;
      }
    }

    convertedParts.push(convertText(segment, options).output);
  }

  // Write converted runs back into <w:t> XML nodes, preserving leading/trailing spaces
  for (let i = 0; i < tNodes.length; i++) {
    const val = convertedParts[i];
    tNodes[i].textContent = val;
    if (val.startsWith(' ') || val.endsWith(' ')) {
      tNodes[i].setAttribute('xml:space', 'preserve');
    }
  }

  return {
    originalText,
    convertedText: convertedParts.join(''),
    isHeading,
  };
}

export async function convertDocxBook(
  fileName: string,
  bytes: Uint8Array,
  options: ConversionOptions,
  onProgress?: ProgressCallback
): Promise<ConvertedBookResult> {
  onProgress?.(5, 'DOCX arxivi oçilmoqda...');
  const zip = await JSZip.loadAsync(bytes);

  const parser = new DOMParser();
  const serializer = new XMLSerializer();

  // Extract metadata if present
  let docTitle = fileName.replace(/\.docx$/i, '');
  let docAuthor: string | undefined;

  const coreXmlFile = zip.file('docProps/core.xml');
  if (coreXmlFile) {
    const coreXmlStr = await coreXmlFile.async('string');
    const coreDoc = parser.parseFromString(coreXmlStr, 'application/xml');
    const titleEl = coreDoc.getElementsByTagName('dc:title')[0];
    const creatorEl = coreDoc.getElementsByTagName('dc:creator')[0];
    if (titleEl?.textContent?.trim()) {
      const convertedTitle = convertText(titleEl.textContent.trim(), options).output;
      titleEl.textContent = convertedTitle;
      docTitle = convertedTitle;
    } else {
      docTitle = convertText(docTitle, options).output;
    }
    if (creatorEl?.textContent?.trim()) {
      const convertedAuthor = convertText(creatorEl.textContent.trim(), options).output;
      creatorEl.textContent = convertedAuthor;
      docAuthor = convertedAuthor;
    }
    zip.file('docProps/core.xml', serializer.serializeToString(coreDoc));
  } else {
    docTitle = convertText(docTitle, options).output;
  }

  // Find all Word XML content parts (document, headers, footers, footnotes, endnotes)
  const wordXmlPaths = Object.keys(zip.files).filter((p) =>
    /^word\/(?:document|header\d*|footer\d*|footnotes|endnotes)\.xml$/i.test(p)
  );

  const chapters: BookChapter[] = [];
  let currentChapter: BookChapter = {
    id: 'ch-1',
    title: docTitle || '1-qism',
    originalTitle: fileName.replace(/\.docx$/i, ''),
    paragraphs: [],
    originalParagraphs: [],
  };

  for (let fIdx = 0; fIdx < wordXmlPaths.length; fIdx++) {
    const xmlPath = wordXmlPaths[fIdx];
    const fileEntry = zip.file(xmlPath);
    if (!fileEntry) continue;

    const xmlContent = await fileEntry.async('string');
    const xmlDoc = parser.parseFromString(xmlContent, 'application/xml');
    const paragraphs = Array.from(xmlDoc.getElementsByTagName('w:p'));
    const isMainDoc = xmlPath.toLowerCase() === 'word/document.xml';

    for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
      const { originalText, convertedText, isHeading } = convertWordParagraphXml(
        paragraphs[pIdx],
        options
      );

      if (isMainDoc && convertedText.trim()) {
        if (isHeading && (currentChapter.paragraphs.length > 0 || chapters.length > 0)) {
          if (currentChapter.paragraphs.length > 0) {
            chapters.push(currentChapter);
          }
          currentChapter = {
            id: `ch-${chapters.length + 1}`,
            title: convertedText.trim(),
            originalTitle: originalText.trim(),
            paragraphs: [],
            originalParagraphs: [],
          };
        } else if (isHeading && currentChapter.paragraphs.length === 0 && chapters.length === 0) {
          currentChapter.title = convertedText.trim();
          currentChapter.originalTitle = originalText.trim();
        } else {
          currentChapter.paragraphs.push(convertedText.trim());
          currentChapter.originalParagraphs.push(originalText.trim());

          // Agar kitobda Heading stillari ishlatilmagan bo'lsa, har 80 abzasda qulay mutolaa bo'limiga ajratamiz
          if (currentChapter.paragraphs.length >= 80) {
            chapters.push(currentChapter);
            const nextNum = chapters.length + 1;
            currentChapter = {
              id: `ch-${nextNum}`,
              title: `${nextNum}-bölim`,
              originalTitle: `${nextNum}-boʻlim`,
              paragraphs: [],
              originalParagraphs: [],
            };
          }
        }
      }

      if (pIdx > 0 && pIdx % 250 === 0) {
        const pct = 15 + Math.round(((pIdx / paragraphs.length) * 65) / wordXmlPaths.length);
        onProgress?.(Math.min(85, pct), `Abzaslar ögirilmoqda (${pIdx}/${paragraphs.length})...`);
        await yieldToMain();
      }
    }

    zip.file(xmlPath, serializer.serializeToString(xmlDoc));
  }

  if (currentChapter.paragraphs.length > 0 || chapters.length === 0) {
    chapters.push(currentChapter);
  }

  onProgress?.(90, 'Yangi DOCX kitob yiğilmoqda...');
  const outputBytes = await zip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  onProgress?.(100, 'Tayyor!');

  return {
    id: crypto.randomUUID(),
    fileName,
    outputFileName: buildOutputFileName(fileName, 'docx'),
    format: 'docx',
    outputMimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    outputBytes,
    title: docTitle,
    author: docAuthor,
    chapters,
    stats: computeBookStats(chapters),
    direction: options.direction,
    createdAt: Date.now(),
  };
}
