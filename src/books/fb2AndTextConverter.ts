import JSZip from 'jszip';
import { convertText, type ConversionOptions } from '../engine/converter';
import { buildOutputFileName, computeBookStats, decodeBookBytes, yieldToMain } from './encoding';
import type { BookChapter, ConvertedBookResult, ProgressCallback } from './types';

const SKIP_FB2_TAGS = new Set([
  'BINARY',
  'ID',
  'VERSION',
  'PROGRAM-USED',
  'SRC-URL',
  'EMAIL',
  'DATE',
  'CODE',
]);

function walkAndConvertXmlText(root: Node, options: ConversionOptions): void {
  const doc = root.ownerDocument;
  if (!doc) return;
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  let cur = walker.nextNode();
  while (cur) {
    const parentTag = cur.parentElement?.tagName?.toUpperCase() ?? '';
    if (!SKIP_FB2_TAGS.has(parentTag) && cur.nodeValue && cur.nodeValue.trim().length > 0) {
      nodes.push(cur as Text);
    }
    cur = walker.nextNode();
  }
  for (const n of nodes) {
    if (n.nodeValue) {
      n.nodeValue = convertText(n.nodeValue, options).output;
    }
  }
}

export async function convertFb2Book(
  fileName: string,
  rawBytes: Uint8Array,
  options: ConversionOptions,
  onProgress?: ProgressCallback
): Promise<ConvertedBookResult> {
  onProgress?.(10, 'FB2 kitob oçilmoqda...');

  let fb2Bytes = rawBytes;
  if (/\.zip$/i.test(fileName) || (rawBytes[0] === 0x50 && rawBytes[1] === 0x4b)) {
    const zip = await JSZip.loadAsync(rawBytes);
    const fb2EntryName = Object.keys(zip.files).find((n) => /\.fb2$/i.test(n));
    if (!fb2EntryName) {
      throw new Error('ZIP arxiv ichidan .fb2 kitob fayli topilmadi.');
    }
    fb2Bytes = await zip.file(fb2EntryName)!.async('uint8array');
  }

  const xmlText = decodeBookBytes(fb2Bytes);
  onProgress?.(25, 'FB2 boblar tahlil qilinmoqda...');

  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(xmlText, 'application/xml');

  if (xmlDoc.querySelector('parsererror')) {
    // Fallback if slightly malformed FB2 XML: convert plain text tags safely
    const convertedRaw = xmlText
      .replace(/^<\?xml[^>]*\?>/i, '<?xml version="1.0" encoding="UTF-8"?>')
      .replace(/>([^<]+)</g, (_m, inner: string) => `>${convertText(inner, options).output}<`);
    const outBytes = new TextEncoder().encode(convertedRaw);
    const fallbackTitle = convertText(fileName.replace(/\.fb2(?:\.zip)?$/i, ''), options).output;
    const chapters: BookChapter[] = [
      {
        id: 'fb2-ch-1',
        title: fallbackTitle,
        originalTitle: fileName,
        paragraphs: [convertText(xmlText.replace(/<[^>]+>/g, ' '), options).output.slice(0, 5000)],
        originalParagraphs: [xmlText.replace(/<[^>]+>/g, ' ').slice(0, 5000)],
      },
    ];
    return {
      id: crypto.randomUUID(),
      fileName,
      outputFileName: buildOutputFileName(fileName, 'fb2'),
      format: 'fb2',
      outputMimeType: 'application/x-fictionbook+xml',
      outputBytes: outBytes,
      title: fallbackTitle,
      chapters,
      stats: computeBookStats(chapters),
      direction: options.direction,
      createdAt: Date.now(),
    };
  }

  const bookTitleEl = xmlDoc.getElementsByTagName('book-title')[0];
  const origBookTitle = bookTitleEl?.textContent?.trim() || fileName.replace(/\.fb2(?:\.zip)?$/i, '');

  const firstName = xmlDoc.getElementsByTagName('first-name')[0]?.textContent?.trim() ?? '';
  const lastName = xmlDoc.getElementsByTagName('last-name')[0]?.textContent?.trim() ?? '';
  const rawAuthor = `${firstName} ${lastName}`.trim();

  // Extract original sections before mutating XML
  const bodyEl = xmlDoc.getElementsByTagName('body')[0];
  const sectionEls = bodyEl
    ? Array.from(bodyEl.children).filter((el) => el.tagName.toLowerCase().endsWith('section'))
    : [];

  const origSectionsData = (sectionEls.length > 0 ? sectionEls : bodyEl ? [bodyEl] : []).map(
    (sec, idx) => {
      const titleEl = Array.from(sec.children).find((c) => c.tagName.toLowerCase().endsWith('title'));
      const oTitle = titleEl?.textContent?.replace(/\s+/g, ' ').trim() || `${idx + 1}-bob`;
      const pEls = Array.from(sec.querySelectorAll('p, v, subtitle'));
      const oParas = pEls
        .filter((p) => !titleEl || !titleEl.contains(p))
        .map((p) => (p.textContent ?? '').replace(/\s+/g, ' ').trim())
        .filter(Boolean);
      return { sec, titleEl, oTitle, pEls, oParas };
    }
  );

  onProgress?.(55, 'FB2 matni yangi alifboga ögirilmoqda...');
  await yieldToMain();

  // Convert description & body in-place (skipping <binary> base64 images!)
  const descEl = xmlDoc.getElementsByTagName('description')[0];
  if (descEl) walkAndConvertXmlText(descEl, options);
  const bodies = Array.from(xmlDoc.getElementsByTagName('body'));
  for (const b of bodies) {
    walkAndConvertXmlText(b, options);
  }

  const convertedTitle = bookTitleEl?.textContent?.trim() || convertText(origBookTitle, options).output;
  const convertedAuthor = rawAuthor ? convertText(rawAuthor, options).output : undefined;

  const chapters: BookChapter[] = [];
  for (let i = 0; i < origSectionsData.length; i++) {
    const item = origSectionsData[i];
    const cTitle =
      item.titleEl?.textContent?.replace(/\s+/g, ' ').trim() ||
      convertText(item.oTitle, options).output;
    const cParas = item.pEls
      .filter((p) => !item.titleEl || !item.titleEl.contains(p))
      .map((p) => (p.textContent ?? '').replace(/\s+/g, ' ').trim())
      .filter(Boolean);

    if (cParas.length > 0) {
      chapters.push({
        id: `fb2-ch-${i + 1}`,
        title: cTitle,
        originalTitle: item.oTitle,
        paragraphs: cParas,
        originalParagraphs: item.oParas,
      });
    }
  }

  if (chapters.length === 0) {
    chapters.push({
      id: 'fb2-ch-1',
      title: convertedTitle,
      originalTitle: origBookTitle,
      paragraphs: [],
      originalParagraphs: [],
    });
  }

  onProgress?.(90, 'UTF-8 FB2 fayli tayyorlanmoqda...');
  const serializer = new XMLSerializer();
  let serialized = serializer.serializeToString(xmlDoc);
  if (/^<\?xml/i.test(serialized)) {
    serialized = serialized.replace(/^<\?xml[^>]*\?>/i, '<?xml version="1.0" encoding="UTF-8"?>');
  } else {
    serialized = `<?xml version="1.0" encoding="UTF-8"?>\n${serialized}`;
  }

  const outputBytes = new TextEncoder().encode(serialized);
  onProgress?.(100, 'Tayyor!');

  return {
    id: crypto.randomUUID(),
    fileName,
    outputFileName: buildOutputFileName(fileName, 'fb2'),
    format: 'fb2',
    outputMimeType: 'application/x-fictionbook+xml',
    outputBytes,
    title: convertedTitle,
    author: convertedAuthor,
    chapters,
    stats: computeBookStats(chapters),
    direction: options.direction,
    createdAt: Date.now(),
  };
}

export async function convertPlainTextOrMarkdownBook(
  fileName: string,
  rawBytes: Uint8Array,
  format: 'txt' | 'md',
  options: ConversionOptions,
  onProgress?: ProgressCallback
): Promise<ConvertedBookResult> {
  onProgress?.(15, 'Matn kodirovkasi aniqlanmoqda...');
  const rawText = decodeBookBytes(rawBytes).replace(/\r\n/g, '\n');

  // Split into chunks to keep UI responsive on huge multi-MB books
  const lines = rawText.split('\n');
  const CHUNK_LINES = 800;
  const convertedLines: string[] = [];

  for (let i = 0; i < lines.length; i += CHUNK_LINES) {
    const slice = lines.slice(i, i + CHUNK_LINES).join('\n');
    const convSlice = convertText(slice, options).output;
    convertedLines.push(convSlice);
    const pct = 20 + Math.round(((i + CHUNK_LINES) / Math.max(1, lines.length)) * 65);
    onProgress?.(Math.min(85, pct), 'Matn satrlari ögirilmoqda...');
    if (i > 0) await yieldToMain();
  }

  const fullConverted = convertedLines.join('\n');

  // Build chapters for the Built-in Book Reader
  const origBlocks = rawText.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  const convBlocks = fullConverted.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);

  const headingPattern = /^(?:#{1,3}\s+.+|(?:[IVXLCDM]+|\d+)[-\s.]*(?:BOB|QISM|FASL|ГЛАВА|ЧАСТЬ)\b.*)/i;

  const chapters: BookChapter[] = [];
  const baseTitle = fileName.replace(/\.(?:txt|md)$/i, '');
  const convBookTitle = convertText(baseTitle, options).output;

  let curChapter: BookChapter = {
    id: 'txt-ch-1',
    title: convBookTitle,
    originalTitle: baseTitle,
    paragraphs: [],
    originalParagraphs: [],
  };

  for (let i = 0; i < convBlocks.length; i++) {
    const cBlock = convBlocks[i];
    const oBlock = origBlocks[i] ?? '';
    const isHead = cBlock.length < 120 && headingPattern.test(oBlock);

    if (isHead && (curChapter.paragraphs.length > 0 || chapters.length > 0)) {
      if (curChapter.paragraphs.length > 0) chapters.push(curChapter);
      curChapter = {
        id: `txt-ch-${chapters.length + 1}`,
        title: cBlock.replace(/^#{1,3}\s+/, ''),
        originalTitle: oBlock.replace(/^#{1,3}\s+/, ''),
        paragraphs: [],
        originalParagraphs: [],
      };
    } else {
      curChapter.paragraphs.push(cBlock);
      curChapter.originalParagraphs.push(oBlock);
      if (curChapter.paragraphs.length >= 70) {
        chapters.push(curChapter);
        const nextIdx = chapters.length + 1;
        curChapter = {
          id: `txt-ch-${nextIdx}`,
          title: `${nextIdx}-qism`,
          originalTitle: `${nextIdx}-qism`,
          paragraphs: [],
          originalParagraphs: [],
        };
      }
    }
  }
  if (curChapter.paragraphs.length > 0 || chapters.length === 0) {
    chapters.push(curChapter);
  }

  const outputBytes = new TextEncoder().encode(fullConverted);
  onProgress?.(100, 'Tayyor!');

  return {
    id: crypto.randomUUID(),
    fileName,
    outputFileName: buildOutputFileName(fileName, format),
    format,
    outputMimeType: format === 'md' ? 'text/markdown;charset=utf-8' : 'text/plain;charset=utf-8',
    outputBytes,
    title: convBookTitle,
    chapters,
    stats: computeBookStats(chapters),
    direction: options.direction,
    createdAt: Date.now(),
  };
}
