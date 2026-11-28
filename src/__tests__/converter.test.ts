import { describe, expect, it } from 'vitest';
import { OFFICIAL_ALPHABET_2026 } from '../engine/alphabetRules';
import { convertText } from '../engine/converter';

describe('OʻRQ-1184 (2026.10.21) Yangi Özbek Alifbosi Konvertori', () => {
  it('rasmiy alifbo 28 ta harfdan iborat va Ö, Ğ, Ş, Ç ni öz içiga oladi', () => {
    expect(OFFICIAL_ALPHABET_2026).toHaveLength(28);
    const uppers = OFFICIAL_ALPHABET_2026.map((l) => l.upper);
    expect(uppers).toContain('Ö');
    expect(uppers).toContain('Ğ');
    expect(uppers).toContain('Ş');
    expect(uppers).toContain('Ç');
    expect(uppers).not.toContain('Ng');
  });

  it('barcha turdagi apostrof variantlari bilan Oʻ va Gʻ ni Ö va Ğ ga ögiradi', () => {
    const variants = [
      "O'zbekiston va g'alaba",
      'O‘zbekiston va g‘alaba',
      'O’zbekiston va g’alaba',
      'Oʻzbekiston va gʻalaba',
      'Oʼzbekiston va gʼalaba',
      'O`zbekiston va g`alaba',
      'O´zbekiston va g´alaba',
      'Õzbekiston va gʻalaba', // 2023 draft compatibility
    ];

    for (const sample of variants) {
      expect(convertText(sample).output).toBe('Özbekiston va ğalaba');
    }
  });

  it('Sh -> Ş va Ch -> Ç ni katta-kiçik harf va CAPS rejimida töğri ögiradi, I harfini nuqtali İ qilmaydi', () => {
    expect(convertText('Shahar va chiroyli choyxona').output).toBe(
      'Şahar va çiroyli çoyxona'
    );
    expect(convertText('SHAHAR VA CHOYXONA').output).toBe('ŞAHAR VA ÇOYXONA');
    expect(convertText('Ishlash va Ilm').output).toBe('Işlaş va Ilm');
    expect(convertText('ISHLASH').output).toBe('IŞLAŞ');
  });

  it('tutuq belgisini (ʼ) saqlaydi hamda Isʼhoq, ashob, mushaf istisnolarini ş qilib yubormaydi', () => {
    expect(convertText("ma'no, san'at, ta'lim, she'r").output).toBe(
      'maʼno, sanʼat, taʼlim, şeʼr'
    );
    expect(convertText("Is'hoq va as'hob hamda mus'haf").output).toBe(
      'Isʼhoq va asʼhob hamda musʼhaf'
    );
    expect(convertText('Ishoq va ashoblar').output).toBe('Ishoq va ashoblar');
  });

  it('bir tirnoq içidagi oddiy sözlarda oxirgi tirnoqni ö yoki ğ ga aylantirib yubormaydi', () => {
    expect(convertText("U 'bobo' dedi va 'o'zbek' deb yozdi.").output).toBe(
      "U 'bobo' dedi va 'özbek' deb yozdi."
    );
  });

  it('Kirill matnini murakkab kontekstual qoidalar bilan 2026 yangi alifboga ögiradi', () => {
    expect(
      convertText('Ўзбекистон, ғалаба, шаҳар, Чўлпон, кўнгил').output
    ).toBe('Özbekiston, ğalaba, şahar, Çölpon, köngil');

    // Е, Ъ, Ь, Ц va maxsus istisnolar
    expect(
      convertText('мўъжиза, объект, субъект, батальон, альбом').output
    ).toBe('möjiza, obyekt, subyekt, batalyon, albom');

    expect(
      convertText('лицей, конституция, концерт, цех, цирк').output
    ).toBe('litsey, konstitutsiya, konsert, sex, sirk');

    // CAPS va sanalar
    expect(convertText('ЁШЛАР ВА ЮЛДУЗЛАР').output).toBe('YOŞLAR VA YULDUZLAR');
    expect(convertText('2026 йил 21 октябрь').output).toBe('2026-yil 21-oktabr');
  });

  it('URL, email, IT brendlar va maxsus istisno sözlarni buzmaydi', () => {
    const input =
      "Batafsil https://shahar.uz/choy-xona saytida, shavkat@chorsu.uz pochtasida va GitHub hamda PowerShell dasturlarida soat 5 o'clock da.";
    const res = convertText(input, {
      customIgnoreWords: ['Chorsu'],
    });
    expect(res.output).toContain('https://shahar.uz/choy-xona');
    expect(res.output).toContain('shavkat@chorsu.uz');
    expect(res.output).toContain('GitHub');
    expect(res.output).toContain('PowerShell');
    expect(res.output).toContain("o'clock");
    expect(res.output).toContain('poçtasida');
  });

  it('teskari konvertatsiyani (Yangi 2026 -> Eski lotin va Kirill) töğri bajaradi', () => {
    expect(
      convertText('Özbekiston ŞAHAR çiroyli boğ', { direction: 'new2026-to-old' }).output
    ).toBe('Oʻzbekiston SHAHAR chiroyli bogʻ');

    expect(
      convertText('Özbekiston yöl va yoş möjiza', { direction: 'new2026-to-cyr' }).output
    ).toBe('Ўзбекистон йўл ва ёш мўъжиза');
  });
});
