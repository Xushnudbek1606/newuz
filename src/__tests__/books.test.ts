import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { convertBookBuffer } from '../books';
import {
  generateEpubFromChapters,
  generatePdfFromChapters,
} from '../books/exportGenerators';

describe('Kitob Formatlari Konvertori (DOCX, EPUB, FB2, TXT, PDF)', () => {
  it('DOCX ichida XML run-splitting bölgan sözlarni bold formatni saqlab ögiradi', async () => {
    const inZip = new JSZip();
    inZip.file(
      'word/document.xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p>
      <w:r><w:rPr><w:b/></w:rPr><w:t>O</w:t></w:r>
      <w:r><w:rPr><w:b/></w:rPr><w:t>‘zbekiston </w:t></w:r>
      <w:r><w:t>s</w:t></w:r>
      <w:r><w:t>hahar va chiroyli bog'</w:t></w:r>
    </w:p>
  </w:body>
</w:document>`
    );

    const rawDocx = await inZip.generateAsync({ type: 'uint8array' });
    const converted = await convertBookBuffer('namuna.docx', rawDocx, {
      direction: 'auto-to-new2026',
    });

    expect(converted.chapters[0].paragraphs[0]).toBe(
      'Özbekiston şahar va çiroyli boğ'
    );

    // Verify output DOCX still has <w:b/> bold tag and converted runs across split tags
    const outZip = await JSZip.loadAsync(converted.outputBytes);
    const outDocXml = await outZip.file('word/document.xml')!.async('string');
    expect(outDocXml).toContain('<w:b');
    expect(outDocXml).toContain('<w:t>Ö</w:t>');
    expect(outDocXml).toContain('zbekiston ');
    expect(outDocXml).toContain('<w:t>ş</w:t>');
    expect(outDocXml).toContain('ahar va çiroyli boğ');
  });

  it('EPUB kitobni muqova/boblar va STORE mimetype standarti bilan ögiradi', async () => {
    const sampleEpub = await generateEpubFromChapters(
      "O'tkan kunlar",
      'Abdulla Qodiriy',
      [
        {
          id: 'c1',
          title: "1-bob. Marg'ilon oqshomi",
          originalTitle: "1-bob. Marg'ilon oqshomi",
          paragraphs: [
            "Otabek ko'nglida shirin o'ylar bilan bog' tomon yo'l oldi.",
            'Чўлпон ўзининг «Кеча ва кундуз» романида халқ ҳаётини тасвирлаган.',
          ],
          originalParagraphs: [],
        },
      ]
    );

    const result = await convertBookBuffer('otkan_kunlar.epub', sampleEpub, {
      direction: 'auto-to-new2026',
    });

    expect(result.title).toBe('Ötkan kunlar');
    expect(result.chapters[0].title).toBe('1-bob. Marğilon oqşomi');
    expect(result.chapters[0].paragraphs[0]).toBe(
      'Otabek könglida şirin öylar bilan boğ tomon yöl oldi.'
    );
    expect(result.chapters[0].paragraphs[1]).toBe(
      'Çölpon özining «Keça va kunduz» romanida xalq hayotini tasvirlagan.'
    );

    // Check valid EPUB mimetype entry
    const verifyZip = await JSZip.loadAsync(result.outputBytes);
    const mimeStr = await verifyZip.file('mimetype')!.async('string');
    expect(mimeStr).toBe('application/epub+zip');
  });

  it('FB2 kitobda <binary> rasmni buzmasdan boblarni ögiradi', async () => {
    const fb2Sample = `<?xml version="1.0" encoding="UTF-8"?>
<FictionBook xmlns="http://www.gribuser.ru/xml/fictionbook/2.0">
  <description>
    <title-info>
      <book-title>G'alaba shukuhi</book-title>
      <author><first-name>Shukur</first-name><last-name>Xolmirzayev</last-name></author>
    </title-info>
  </description>
  <body>
    <section>
      <title><p>Birinchi qism</p></title>
      <p>Tog' cho'qqisida quyosh charaqlab chiqdi.</p>
    </section>
  </body>
  <binary id="cover.jpg" content-type="image/jpeg">shaharChoyBase64Unchanged==</binary>
</FictionBook>`;

    const result = await convertBookBuffer(
      'kitob.fb2',
      new TextEncoder().encode(fb2Sample),
      { direction: 'auto-to-new2026' }
    );

    expect(result.title).toBe('Ğalaba şukuhi');
    expect(result.author).toBe('Şukur Xolmirzayev');
    expect(result.chapters[0].paragraphs[0]).toBe(
      'Toğ çöqqisida quyoş çaraqlab çiqdi.'
    );

    const outXml = new TextDecoder().decode(result.outputBytes);
    // Binary base64 image MUST remain completely untouched!
    expect(outXml).toContain('shaharChoyBase64Unchanged==');
  });

  it('Yangi alifbodagi Ö, Ğ, Ş, Ç harflari bilan haqiqiy PDF fayl yaratadi', async () => {
    const pdfBytes = await generatePdfFromChapters('Özbekiston Kitobi', 'Çölpon', [
      {
        id: 'p1',
        title: '1-bob. Şahar va boğlar',
        originalTitle: '1-bob',
        paragraphs: ['Özbek tilining yangi alifbosi: Ö ö, Ğ ğ, Ş ş, Ç ç.'],
        originalParagraphs: [],
      },
    ]);

    expect(pdfBytes.byteLength).toBeGreaterThan(500);
    const header = new TextDecoder('ascii').decode(pdfBytes.subarray(0, 5));
    expect(header).toBe('%PDF-');
  });
});
