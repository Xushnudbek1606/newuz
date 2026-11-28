import JSZip from 'jszip';
import pdfMake from 'pdfmake/build/pdfmake';
import * as pdfFontsModule from 'pdfmake/build/vfs_fonts';
import type { BookChapter } from './types';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function ensurePdfMakeFonts(): void {
  const mod = pdfFontsModule as Record<string, unknown>;
  const def = mod.default as Record<string, unknown> | undefined;
  const pdfMakeSub = (mod.pdfMake ?? def?.pdfMake) as Record<string, unknown> | undefined;
  const vfs = pdfMakeSub?.vfs ?? def?.vfs ?? mod.vfs ?? def;
  if (vfs && typeof vfs === 'object') {
    (pdfMake as unknown as { vfs: unknown }).vfs = vfs;
  }
}

function base64ToUint8Array(b64: string): Uint8Array {
  const binStr = atob(b64);
  const out = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    out[i] = binStr.charCodeAt(i);
  }
  return out;
}

/**
 * Boblardan to'liq Ö, Ğ, Ş, Ç, ʼ harflarini qo'llab-quvvatlovchi toza PDF kitob yaratadi
 */
export async function generatePdfFromChapters(
  bookTitle: string,
  author: string | undefined,
  chapters: BookChapter[]
): Promise<Uint8Array> {
  ensurePdfMakeFonts();

  const content: Array<Record<string, unknown>> = [
    {
      text: bookTitle || 'Özbek Alifbosi 2026 — Kitob',
      style: 'bookTitle',
      margin: [0, 0, 0, author ? 4 : 18],
    },
  ];

  if (author) {
    content.push({
      text: author,
      style: 'bookAuthor',
      margin: [0, 0, 0, 20],
    });
  }

  chapters.forEach((ch, idx) => {
    if (ch.title && (chapters.length > 1 || ch.title !== bookTitle)) {
      content.push({
        text: ch.title,
        style: 'chapterHeading',
        pageBreak: idx > 0 ? 'before' : undefined,
        margin: [0, idx === 0 ? 8 : 0, 0, 12],
      });
    }
    for (const para of ch.paragraphs) {
      content.push({
        text: para,
        style: 'paragraph',
        margin: [0, 0, 0, 8],
      });
    }
  });

  const docDefinition: Record<string, unknown> = {
    info: {
      title: bookTitle,
      author: author ?? 'Özbek Alifbosi 2026 Konvertori',
      creator: 'Özbek Alifbosi 2026 (OʻRQ-1184)',
    },
    pageSize: 'A4',
    pageMargins: [50, 56, 50, 56],
    footer: (currentPage: number, pageCount: number) => ({
      text: `${currentPage} / ${pageCount}`,
      alignment: 'center',
      fontSize: 9,
      color: '#64748b',
      margin: [0, 16, 0, 0],
    }),
    content,
    styles: {
      bookTitle: {
        fontSize: 20,
        bold: true,
        color: '#0f172a',
      },
      bookAuthor: {
        fontSize: 12,
        italics: true,
        color: '#475569',
      },
      chapterHeading: {
        fontSize: 15,
        bold: true,
        color: '#0f766e',
      },
      paragraph: {
        fontSize: 11.5,
        lineHeight: 1.42,
        color: '#1e293b',
      },
    },
    defaultStyle: {
      font: 'Roboto',
    },
  };

  const pdfGenerator = pdfMake.createPdf(docDefinition as never);
  return new Promise<Uint8Array>((resolve, reject) => {
    try {
      pdfGenerator.getBase64((b64: string) => {
        resolve(base64ToUint8Array(b64));
      });
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * Boblar yoki matndan toza OpenXML (.docx) fayl yaratadi
 */
export async function generateDocxFromChapters(
  bookTitle: string,
  author: string | undefined,
  chapters: BookChapter[]
): Promise<Uint8Array> {
  const zip = new JSZip();

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
</Types>`
  );

  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
</Relationships>`
  );

  zip.file(
    'word/_rels/document.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`
  );

  zip.file(
    'docProps/core.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <dc:title>${escapeXml(bookTitle)}</dc:title>
  <dc:creator>${escapeXml(author ?? 'Özbek Alifbosi 2026')}</dc:creator>
</cp:coreProperties>`
  );

  zip.file(
    'word/styles.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/>
    <w:pPr><w:spacing w:after="160" w:line="320" w:lineRule="auto"/></w:pPr>
    <w:rPr><w:rFonts w:ascii="Georgia" w:hAnsi="Georgia" w:cs="Georgia"/><w:sz w:val="23"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Title">
    <w:name w:val="Title"/>
    <w:pPr><w:spacing w:before="120" w:after="240"/></w:pPr>
    <w:rPr><w:b/><w:sz w:val="40"/><w:color w:val="0F172A"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading1">
    <w:name w:val="heading 1"/>
    <w:pPr><w:spacing w:before="280" w:after="140"/></w:pPr>
    <w:rPr><w:b/><w:sz w:val="30"/><w:color w:val="0F766E"/></w:rPr>
  </w:style>
</w:styles>`
  );

  const bodyParts: string[] = [];
  bodyParts.push(
    `<w:p><w:pPr><w:pStyle w:val="Title"/></w:pPr><w:r><w:t xml:space="preserve">${escapeXml(bookTitle)}</w:t></w:r></w:p>`
  );
  if (author) {
    bodyParts.push(
      `<w:p><w:r><w:rPr><w:i/><w:color w:val="475569"/></w:rPr><w:t xml:space="preserve">${escapeXml(author)}</w:t></w:r></w:p>`
    );
  }

  for (const ch of chapters) {
    if (ch.title && (chapters.length > 1 || ch.title !== bookTitle)) {
      bodyParts.push(
        `<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t xml:space="preserve">${escapeXml(ch.title)}</w:t></w:r></w:p>`
      );
    }
    for (const p of ch.paragraphs) {
      const lines = p.split('\n');
      const runContent = lines
        .map((line, idx) => `${idx > 0 ? '<w:br/>' : ''}<w:t xml:space="preserve">${escapeXml(line)}</w:t>`)
        .join('');
      bodyParts.push(`<w:p><w:r>${runContent}</w:r></w:p>`);
    }
  }

  zip.file(
    'word/document.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${bodyParts.join('\n    ')}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/>
    </w:sectPr>
  </w:body>
</w:document>`
  );

  return zip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}

/**
 * Boblardan EPUB 3.0 elektron kitob yaratadi
 */
export async function generateEpubFromChapters(
  bookTitle: string,
  author: string | undefined,
  chapters: BookChapter[]
): Promise<Uint8Array> {
  const zip = new JSZip();
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });

  zip.file(
    'META-INF/container.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`
  );

  zip.file(
    'OEBPS/style.css',
    `body { font-family: Georgia, serif; line-height: 1.65; color: #1e293b; margin: 1.2em; }
h1 { color: #0f766e; font-size: 1.45em; margin-bottom: 0.8em; }
p { margin: 0 0 0.85em 0; text-align: justify; }`
  );

  const manifestItems: string[] = [
    `<item id="css" href="style.css" media-type="text/css"/>`,
    `<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>`,
  ];
  const spineRefs: string[] = [];
  const navLinks: string[] = [];

  chapters.forEach((ch, i) => {
    const fileId = `ch${i + 1}`;
    const href = `chapter-${i + 1}.xhtml`;
    manifestItems.push(`<item id="${fileId}" href="${href}" media-type="application/xhtml+xml"/>`);
    spineRefs.push(`<itemref idref="${fileId}"/>`);
    navLinks.push(`<li><a href="${href}">${escapeXml(ch.title || `${i + 1}-bob`)}</a></li>`);

    const parasHtml = ch.paragraphs
      .map((p) => `<p>${escapeXml(p).replace(/\n/g, '<br/>')}</p>`)
      .join('\n    ');

    zip.file(
      `OEBPS/${href}`,
      `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="uz">
<head>
  <meta charset="UTF-8"/>
  <title>${escapeXml(ch.title || bookTitle)}</title>
  <link rel="stylesheet" type="text/css" href="style.css"/>
</head>
<body>
  <h1>${escapeXml(ch.title || bookTitle)}</h1>
  ${parasHtml}
</body>
</html>`
    );
  });

  zip.file(
    'OEBPS/nav.xhtml',
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="uz">
<head><meta charset="UTF-8"/><title>${escapeXml(bookTitle)}</title></head>
<body>
  <nav epub:type="toc" id="toc">
    <h1>Mundarija</h1>
    <ol>${navLinks.join('')}</ol>
  </nav>
</body>
</html>`
  );

  const bookUuid = crypto.randomUUID();
  zip.file(
    'OEBPS/content.opf',
    `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="uid">urn:uuid:${bookUuid}</dc:identifier>
    <dc:title>${escapeXml(bookTitle)}</dc:title>
    <dc:language>uz</dc:language>
    <dc:creator>${escapeXml(author ?? 'Özbek Alifbosi 2026')}</dc:creator>
    <meta property="dcterms:modified">${new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')}</meta>
  </metadata>
  <manifest>
    ${manifestItems.join('\n    ')}
  </manifest>
  <spine>
    ${spineRefs.join('\n    ')}
  </spine>
</package>`
  );

  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

/**
 * Boblardan toza UTF-8 TXT fayl yaratadi
 */
export function generateTxtFromChapters(
  bookTitle: string,
  author: string | undefined,
  chapters: BookChapter[]
): Uint8Array {
  const parts: string[] = [bookTitle];
  if (author) parts.push(author);
  parts.push('='.repeat(Math.min(60, Math.max(16, bookTitle.length))), '');

  for (const ch of chapters) {
    if (ch.title && (chapters.length > 1 || ch.title !== bookTitle)) {
      parts.push(ch.title, '-'.repeat(Math.min(40, ch.title.length)), '');
    }
    for (const p of ch.paragraphs) {
      parts.push(p, '');
    }
  }
  return new TextEncoder().encode(parts.join('\n'));
}
