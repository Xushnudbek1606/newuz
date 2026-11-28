import JSZip from 'jszip';
import type { ConversionOptions } from '../engine/converter';
import { convertDocxBook } from './docxConverter';
import { buildOutputFileName } from './encoding';
import { convertEpubBook } from './epubConverter';
import {
  generateDocxFromChapters,
  generateEpubFromChapters,
  generatePdfFromChapters,
  generateTxtFromChapters,
} from './exportGenerators';
import { convertFb2Book, convertPlainTextOrMarkdownBook } from './fb2AndTextConverter';
import { convertPdfBook } from './pdfProcessor';
import type { ConvertedBookResult, ProgressCallback, SupportedBookFormat } from './types';

export function detectBookFormat(fileName: string): SupportedBookFormat | null {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.docx')) return 'docx';
  if (lower.endsWith('.epub')) return 'epub';
  if (lower.endsWith('.fb2') || lower.endsWith('.fb2.zip')) return 'fb2';
  if (lower.endsWith('.pdf')) return 'pdf';
  if (lower.endsWith('.md') || lower.endsWith('.markdown')) return 'md';
  if (lower.endsWith('.txt')) return 'txt';
  return null;
}

export async function convertBookBuffer(
  fileName: string,
  bytes: Uint8Array,
  options: ConversionOptions,
  onProgress?: ProgressCallback
): Promise<ConvertedBookResult> {
  const format = detectBookFormat(fileName);
  if (!format) {
    throw new Error(
      `Qöllab-quvvatlanmaydigan format: "${fileName}". Iltimos DOCX, EPUB, FB2, PDF, TXT yoki MD fayl yuklang.`
    );
  }

  switch (format) {
    case 'docx':
      return convertDocxBook(fileName, bytes, options, onProgress);
    case 'epub':
      return convertEpubBook(fileName, bytes, options, onProgress);
    case 'fb2':
      return convertFb2Book(fileName, bytes, options, onProgress);
    case 'pdf':
      return convertPdfBook(fileName, bytes, options, onProgress);
    case 'txt':
    case 'md':
      return convertPlainTextOrMarkdownBook(fileName, bytes, format, options, onProgress);
  }
}

export function triggerBrowserDownload(
  bytes: Uint8Array,
  fileName: string,
  mimeType = 'application/octet-stream'
): void {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/**
 * Istalgan o'girilgan kitobni tanlangan muqobil formatda (DOCX, EPUB, PDF, TXT) eksport qiladi
 */
export async function exportConvertedBookAs(
  book: ConvertedBookResult,
  targetFormat: 'native' | 'docx' | 'epub' | 'pdf' | 'txt'
): Promise<void> {
  if (targetFormat === 'native' || targetFormat === book.format) {
    triggerBrowserDownload(book.outputBytes, book.outputFileName, book.outputMimeType);
    return;
  }

  const fileName = buildOutputFileName(book.fileName, targetFormat);

  if (targetFormat === 'docx') {
    const bytes = await generateDocxFromChapters(book.title, book.author, book.chapters);
    triggerBrowserDownload(
      bytes,
      fileName,
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    );
  } else if (targetFormat === 'epub') {
    const bytes = await generateEpubFromChapters(book.title, book.author, book.chapters);
    triggerBrowserDownload(bytes, fileName, 'application/epub+zip');
  } else if (targetFormat === 'pdf') {
    const bytes = await generatePdfFromChapters(book.title, book.author, book.chapters);
    triggerBrowserDownload(bytes, fileName, 'application/pdf');
  } else if (targetFormat === 'txt') {
    const bytes = generateTxtFromChapters(book.title, book.author, book.chapters);
    triggerBrowserDownload(bytes, fileName, 'text/plain;charset=utf-8');
  }
}

/**
 * Bir nechta o'girilgan kitobni yagona ZIP arxivga joylab yuklab oladi
 */
export async function downloadAllBooksAsZip(books: ConvertedBookResult[]): Promise<void> {
  const zip = new JSZip();
  const usedNames = new Set<string>();

  for (const b of books) {
    let name = b.outputFileName;
    let counter = 2;
    while (usedNames.has(name)) {
      const dot = b.outputFileName.lastIndexOf('.');
      name =
        dot > 0
          ? `${b.outputFileName.slice(0, dot)}_${counter}${b.outputFileName.slice(dot)}`
          : `${b.outputFileName}_${counter}`;
      counter++;
    }
    usedNames.add(name);
    zip.file(name, b.outputBytes);
  }

  const zipBytes = await zip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  triggerBrowserDownload(zipBytes, 'ozbek_alifbo_2026_kitoblar.zip', 'application/zip');
}
