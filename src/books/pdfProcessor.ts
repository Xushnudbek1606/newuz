import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { convertText, type ConversionOptions } from '../engine/converter';
import { buildOutputFileName, computeBookStats, yieldToMain } from './encoding';
import { generatePdfFromChapters } from './exportGenerators';
import type { BookChapter, ConvertedBookResult, ProgressCallback } from './types';

let workerConfigured = false;
function ensurePdfWorker(): void {
  if (!workerConfigured && typeof window !== 'undefined') {
    pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
    workerConfigured = true;
  }
}

interface TextItemLike {
  str: string;
  transform?: number[];
  hasEOL?: boolean;
}

/**
 * PDF sahifasidagi fragmentlarni Y koordinatasi va satr uzilishlariga qarab
 * tabiiy abzaslarga birlashtiradi.
 */
function reconstructPageParagraphs(items: TextItemLike[]): string[] {
  const lines: string[] = [];
  let currentLine = '';
  let lastY: number | null = null;

  for (const item of items) {
    if (typeof item.str !== 'string') continue;
    const y = Array.isArray(item.transform) ? item.transform[5] : null;

    if (lastY !== null && y !== null && Math.abs(y - lastY) > 3.5) {
      if (currentLine.trim()) lines.push(currentLine.trim());
      currentLine = item.str;
    } else {
      if (currentLine && !currentLine.endsWith(' ') && item.str && !item.str.startsWith(' ')) {
        currentLine += ' ' + item.str;
      } else {
        currentLine += item.str;
      }
    }

    if (item.hasEOL) {
      if (currentLine.trim()) lines.push(currentLine.trim());
      currentLine = '';
      lastY = null;
    } else if (y !== null) {
      lastY = y;
    }
  }
  if (currentLine.trim()) lines.push(currentLine.trim());

  // Join wrapped lines into paragraphs
  const paragraphs: string[] = [];
  let buf = '';

  for (const line of lines) {
    // Skip standalone page numbers
    if (/^\d{1,4}$/.test(line)) continue;

    if (!buf) {
      buf = line;
      continue;
    }

    // Hyphenated word wrap at end of line
    if (/[a-zöğıüşçа-яёўқғҳ]-$/i.test(buf)) {
      buf = buf.slice(0, -1) + line;
      continue;
    }

    // If previous line ended with terminal punctuation or looks like a short heading, start new paragraph
    const prevEndsSentence = /[.!?…:;»”"]$/.test(buf);
    const looksLikeHeading = buf.length < 70 && buf === buf.toUpperCase();

    if (prevEndsSentence || looksLikeHeading) {
      paragraphs.push(buf);
      buf = line;
    } else {
      buf += ' ' + line;
    }
  }
  if (buf.trim()) paragraphs.push(buf.trim());

  return paragraphs;
}

export async function convertPdfBook(
  fileName: string,
  bytes: Uint8Array,
  options: ConversionOptions,
  onProgress?: ProgressCallback
): Promise<ConvertedBookResult> {
  ensurePdfWorker();
  onProgress?.(5, 'PDF kitob oçilmoqda...');

  // Pass a slice copy so pdf.js worker transfer doesn't detach caller's buffer
  const loadingTask = pdfjsLib.getDocument({ data: bytes.slice() });
  const pdfDoc = await loadingTask.promise;
  const numPages = pdfDoc.numPages;

  let docTitle = convertText(fileName.replace(/\.pdf$/i, ''), options).output;
  let docAuthor: string | undefined;

  try {
    const meta = await pdfDoc.getMetadata();
    const info = meta?.info as Record<string, unknown> | undefined;
    if (info?.Title && typeof info.Title === 'string' && info.Title.trim()) {
      docTitle = convertText(info.Title.trim(), options).output;
    }
    if (info?.Author && typeof info.Author === 'string' && info.Author.trim()) {
      docAuthor = convertText(info.Author.trim(), options).output;
    }
  } catch {
    // Ignore metadata errors on non-standard PDFs
  }

  const PAGES_PER_CHAPTER = 12;
  const chapters: BookChapter[] = [];
  let curOriginalParas: string[] = [];
  let curConvertedParas: string[] = [];
  let chapterStartPage = 1;

  for (let p = 1; p <= numPages; p++) {
    const page = await pdfDoc.getPage(p);
    const textContent = await page.getTextContent();
    const pageParas = reconstructPageParagraphs(textContent.items as TextItemLike[]);

    for (const origPara of pageParas) {
      const convPara = convertText(origPara, options).output;
      curOriginalParas.push(origPara);
      curConvertedParas.push(convPara);
    }

    if (p % PAGES_PER_CHAPTER === 0 || p === numPages) {
      if (curConvertedParas.length > 0) {
        const rangeLabel =
          chapterStartPage === p ? `${p}-sahifa` : `${chapterStartPage}–${p}-sahifalar`;
        chapters.push({
          id: `pdf-ch-${chapters.length + 1}`,
          title: rangeLabel,
          originalTitle: rangeLabel,
          paragraphs: curConvertedParas,
          originalParagraphs: curOriginalParas,
        });
      }
      curOriginalParas = [];
      curConvertedParas = [];
      chapterStartPage = p + 1;
    }

    const pct = 10 + Math.round((p / Math.max(1, numPages)) * 72);
    onProgress?.(pct, `PDF sahifalar öqilmoqda (${p}/${numPages})...`);
    if (p % 4 === 0) await yieldToMain();
  }

  if (chapters.length === 0) {
    throw new Error(
      'Uşbu PDF fayldan matn topilmadi (fayl skanerlangan rasm körinişida bölişi mumkin).'
    );
  }

  onProgress?.(88, 'Yangi alifbodagi PDF kitob yaratilmoqda...');
  const outputBytes = await generatePdfFromChapters(docTitle, docAuthor, chapters);
  onProgress?.(100, 'Tayyor!');

  return {
    id: crypto.randomUUID(),
    fileName,
    outputFileName: buildOutputFileName(fileName, 'pdf'),
    format: 'pdf',
    outputMimeType: 'application/pdf',
    outputBytes,
    title: docTitle,
    author: docAuthor,
    chapters,
    stats: computeBookStats(chapters),
    direction: options.direction,
    createdAt: Date.now(),
  };
}
