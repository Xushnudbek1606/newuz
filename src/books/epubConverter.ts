import JSZip from 'jszip';
import { convertText, type ConversionOptions } from '../engine/converter';
import { buildOutputFileName, computeBookStats, yieldToMain } from './encoding';
import type { BookChapter, ConvertedBookResult, ProgressCallback } from './types';

const SKIP_XHTML_TAGS = new Set(['SCRIPT', 'STYLE', 'CODE', 'PRE', 'SVG', 'MATH']);

function resolveRelativeZipPath(baseFilePath: string, href: string): string {
  const cleanHref = href.split('#')[0].split('?')[0];
  const baseParts = baseFilePath.split('/');
  baseParts.pop(); // remove filename
  for (const seg of cleanHref.split('/')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') baseParts.pop();
    else baseParts.push(seg);
  }
  return baseParts.join('/');
}

function convertDomTextNodes(root: Node, options: ConversionOptions): void {
  const doc = root.nodeType === Node.DOCUMENT_NODE ? (root as Document) : root.ownerDocument;
  const walker = doc?.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  if (!walker) return;

  const textNodes: Text[] = [];
  let current = walker.nextNode();
  while (current) {
    const parentEl = current.parentElement;
    const tag = parentEl?.tagName?.toUpperCase() ?? '';
    if (!SKIP_XHTML_TAGS.has(tag) && current.nodeValue && current.nodeValue.trim().length > 0) {
      textNodes.push(current as Text);
    }
    current = walker.nextNode();
  }

  for (const tNode of textNodes) {
    if (tNode.nodeValue) {
      tNode.nodeValue = convertText(tNode.nodeValue, options).output;
    }
  }
}

export async function convertEpubBook(
  fileName: string,
  bytes: Uint8Array,
  options: ConversionOptions,
  onProgress?: ProgressCallback
): Promise<ConvertedBookResult> {
  onProgress?.(5, 'EPUB kitob tuzilmasi öqilmoqda...');
  const inZip = await JSZip.loadAsync(bytes);
  const parser = new DOMParser();
  const serializer = new XMLSerializer();

  // Locate OPF package document via META-INF/container.xml
  let opfPath = '';
  const containerFile = inZip.file('META-INF/container.xml');
  if (containerFile) {
    const containerXml = await containerFile.async('string');
    const containerDoc = parser.parseFromString(containerXml, 'application/xml');
    const rootFileEl = containerDoc.getElementsByTagName('rootfile')[0];
    opfPath = rootFileEl?.getAttribute('full-path') ?? '';
  }
  if (!opfPath) {
    opfPath = Object.keys(inZip.files).find((f) => /\.opf$/i.test(f)) ?? '';
  }

  let bookTitle = convertText(fileName.replace(/\.epub$/i, ''), options).output;
  let bookAuthor: string | undefined;
  const spineFiles: string[] = [];
  const extraTocFiles: string[] = [];

  if (opfPath && inZip.file(opfPath)) {
    const opfStr = await inZip.file(opfPath)!.async('string');
    const opfDoc = parser.parseFromString(opfStr, 'application/xml');

    // Convert OPF metadata (dc:title, dc:creator, dc:description)
    const titleEls = Array.from(opfDoc.getElementsByTagName('dc:title'));
    if (titleEls.length > 0 && titleEls[0].textContent?.trim()) {
      bookTitle = convertText(titleEls[0].textContent.trim(), options).output;
      titleEls.forEach((el) => {
        if (el.textContent) el.textContent = convertText(el.textContent, options).output;
      });
    }

    const creatorEls = Array.from(opfDoc.getElementsByTagName('dc:creator'));
    if (creatorEls.length > 0 && creatorEls[0].textContent?.trim()) {
      bookAuthor = convertText(creatorEls[0].textContent.trim(), options).output;
      creatorEls.forEach((el) => {
        if (el.textContent) el.textContent = convertText(el.textContent, options).output;
      });
    }

    const descEls = Array.from(opfDoc.getElementsByTagName('dc:description'));
    descEls.forEach((el) => {
      if (el.textContent) el.textContent = convertText(el.textContent, options).output;
    });

    // Map manifest items by id
    const manifestMap = new Map<string, { href: string; mediaType: string }>();
    const items = Array.from(opfDoc.getElementsByTagName('item'));
    for (const item of items) {
      const id = item.getAttribute('id') ?? '';
      const href = item.getAttribute('href') ?? '';
      const mediaType = item.getAttribute('media-type') ?? '';
      if (!href) continue;
      const resolved = resolveRelativeZipPath(opfPath, href);
      manifestMap.set(id, { href: resolved, mediaType });
      if (mediaType === 'application/x-dtbncx+xml' || /\.ncx$/i.test(href)) {
        extraTocFiles.push(resolved);
      } else if (
        (mediaType.includes('xhtml') || mediaType.includes('html')) &&
        (item.getAttribute('properties') ?? '').includes('nav')
      ) {
        extraTocFiles.push(resolved);
      }
    }

    // Read spine reading order
    const itemRefs = Array.from(opfDoc.getElementsByTagName('itemref'));
    for (const ref of itemRefs) {
      const idref = ref.getAttribute('idref') ?? '';
      const target = manifestMap.get(idref);
      if (target && (target.mediaType.includes('html') || /\.(?:x?html|htm)$/i.test(target.href))) {
        if (!spineFiles.includes(target.href)) {
          spineFiles.push(target.href);
        }
      }
    }

    inZip.file(opfPath, serializer.serializeToString(opfDoc));
  }

  // Fallback if OPF had no spine
  if (spineFiles.length === 0) {
    for (const path of Object.keys(inZip.files)) {
      if (/\.(?:xhtml|html|htm)$/i.test(path) && !inZip.files[path].dir) {
        spineFiles.push(path);
      }
    }
  }

  // Convert NCX / Nav TOC files
  for (const tocPath of extraTocFiles) {
    const tocEntry = inZip.file(tocPath);
    if (!tocEntry) continue;
    const tocStr = await tocEntry.async('string');
    const isNcx = /\.ncx$/i.test(tocPath);
    const tocDoc = parser.parseFromString(tocStr, isNcx ? 'application/xml' : 'application/xhtml+xml');
    if (!tocDoc.querySelector('parsererror')) {
      if (isNcx) {
        const textEls = Array.from(tocDoc.getElementsByTagName('text'));
        for (const tEl of textEls) {
          if (tEl.textContent) {
            tEl.textContent = convertText(tEl.textContent, options).output;
          }
        }
      } else {
        convertDomTextNodes(tocDoc, options);
      }
      inZip.file(tocPath, serializer.serializeToString(tocDoc));
    }
  }

  // Convert each chapter in spine order and build Reader chapters
  const chapters: BookChapter[] = [];
  for (let idx = 0; idx < spineFiles.length; idx++) {
    const chPath = spineFiles[idx];
    const entry = inZip.file(chPath);
    if (!entry) continue;

    const rawXhtml = await entry.async('string');
    let doc = parser.parseFromString(rawXhtml, 'application/xhtml+xml');
    let usedHtmlFallback = false;
    if (doc.querySelector('parsererror')) {
      doc = parser.parseFromString(rawXhtml, 'text/html');
      usedHtmlFallback = true;
    }

    // Extract original chapter heading & paragraphs before converting DOM
    const headingEl = doc.querySelector('h1, h2, h3, title');
    const origHeading = headingEl?.textContent?.trim() || `${idx + 1}-bob`;
    const blockEls = Array.from(doc.querySelectorAll('p, blockquote, li'));
    const origParas = blockEls
      .map((el) => (el.textContent ?? '').replace(/\s+/g, ' ').trim())
      .filter((t) => t.length > 0);

    // Convert all text nodes in place (preserving tags, classes, images, CSS!)
    convertDomTextNodes(doc, options);

    const convHeading = headingEl?.textContent?.trim() || convertText(origHeading, options).output;
    const convParas = blockEls
      .map((el) => (el.textContent ?? '').replace(/\s+/g, ' ').trim())
      .filter((t) => t.length > 0);

    if (convParas.length > 0) {
      chapters.push({
        id: `epub-ch-${idx + 1}`,
        title: convHeading,
        originalTitle: origHeading,
        paragraphs: convParas,
        originalParagraphs: origParas,
      });
    }

    const serialized = usedHtmlFallback
      ? doc.documentElement.outerHTML
      : serializer.serializeToString(doc);
    inZip.file(chPath, serialized);

    const pct = 15 + Math.round(((idx + 1) / spineFiles.length) * 70);
    onProgress?.(pct, `Boblar ögirilmoqda (${idx + 1}/${spineFiles.length})...`);
    if (idx % 5 === 0) await yieldToMain();
  }

  if (chapters.length === 0) {
    chapters.push({
      id: 'epub-ch-1',
      title: bookTitle,
      originalTitle: bookTitle,
      paragraphs: [],
      originalParagraphs: [],
    });
  }

  // Repack EPUB strictly following OCF specification (uncompressed 'mimetype' first!)
  onProgress?.(90, 'Yangi EPUB kitob yiğilmoqda...');
  const outZip = new JSZip();
  outZip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });

  for (const [path, zipObj] of Object.entries(inZip.files)) {
    if (path === 'mimetype' || zipObj.dir) continue;
    const content = await zipObj.async('uint8array');
    outZip.file(path, content, {
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    });
  }

  const outputBytes = await outZip.generateAsync({ type: 'uint8array' });
  onProgress?.(100, 'Tayyor!');

  return {
    id: crypto.randomUUID(),
    fileName,
    outputFileName: buildOutputFileName(fileName, 'epub'),
    format: 'epub',
    outputMimeType: 'application/epub+zip',
    outputBytes,
    title: bookTitle,
    author: bookAuthor,
    chapters,
    stats: computeBookStats(chapters),
    direction: options.direction,
    createdAt: Date.now(),
  };
}
