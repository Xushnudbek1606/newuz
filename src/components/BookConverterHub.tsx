import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Download,
  FileArchive,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Loader2,
  Sparkles,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { localizeUiText, type ConversionOptions, type UiScriptMode } from '../engine/converter';
import {
  convertBookBuffer,
  downloadAllBooksAsZip,
  exportConvertedBookAs,
} from '../books';
import {
  generateDocxFromChapters,
  generateEpubFromChapters,
} from '../books/exportGenerators';
import type { BookChapter, ConvertedBookResult } from '../books/types';

interface BookConverterHubProps {
  uiScript: UiScriptMode;
  options: Required<ConversionOptions>;
  books: ConvertedBookResult[];
  onAddConvertedBook: (book: ConvertedBookResult) => void;
  onDeleteBook: (id: string) => void;
  onClearAllBooks: () => void;
  onOpenInReader: (book: ConvertedBookResult) => void;
}

interface ActiveJob {
  id: string;
  fileName: string;
  percent: number;
  stage: string;
}

const DEMO_ANTHOLOGY_CHAPTERS: BookChapter[] = [
  {
    id: 'demo-1',
    title: "1-bob. Abdulla Qodiriy — O'tkan kunlar",
    originalTitle: "1-bob. Abdulla Qodiriy — O'tkan kunlar",
    paragraphs: [
      "1264-inchi hijriy, dalv oyining o‘n yettinchi kuni, qishki kunlarning biri, quyosh botqan, tevarakdan shom azoni eshitiladir.",
      "Otabek Marg‘ilon shahrining go‘zal bog‘larida sayr qilar ekan, ko‘nglida chuqur o‘ylar va shirin orzular uyg‘ondi. Ma'rifat ahlining so‘zlari unga kuch bag‘ishlar edi.",
    ],
    originalParagraphs: [],
  },
  {
    id: 'demo-2',
    title: '2-боб. Чўлпон — Кеча ва кундуз (Кирилл)',
    originalTitle: '2-боб. Чўлпон — Кеча ва кундуз (Кирилл)',
    paragraphs: [
      'Баҳор келиши билан бутун ўлка яшил либосга бурканди. Қушларнинг шодон сайраши тоғ ва боғларга ўзгача шукуҳ бағишлади.',
      'Зеби ўз дугоналари билан чашма бўйида суҳбатлашар, уларнинг шўх кулгиси бутун қишлоқ узра таралар эди. 2026 йил 21 октябрь куни ўзбек ёзуви тарихида янги саҳифа очилди.',
    ],
    originalParagraphs: [],
  },
  {
    id: 'demo-3',
    title: '3-bob. Yangi alifbo va raqamli davr',
    originalTitle: '3-bob. Yangi alifbo va raqamli davr',
    paragraphs: [
      "O‘zbekiston Respublikasining O‘RQ-1184-sonli Qonuniga ko‘ra o‘zbek, g‘alaba, shahar va chiroyli so‘zlari xalqaro standartlarga mos ravishda yagona harflar bilan ifodalanadi.",
      "Kitobxonlik madaniyatini rivojlantirish uchun https://kitob.uz va info@nashriyot.uz kabi manbalardagi elektron asarlar formatini yo‘qotmasdan o‘girilishi katta qulaylik yaratadi.",
    ],
    originalParagraphs: [],
  },
];

function formatBytesSize(len: number): string {
  if (len < 1024) return `${len} B`;
  if (len < 1024 * 1024) return `${(len / 1024).toFixed(1)} KB`;
  return `${(len / (1024 * 1024)).toFixed(2)} MB`;
}

export function BookConverterHub({
  uiScript,
  options,
  books,
  onAddConvertedBook,
  onDeleteBook,
  onClearAllBooks,
  onOpenInReader,
}: BookConverterHubProps) {
  const t = (s: string) => localizeUiText(s, uiScript);

  const [isDragging, setIsDragging] = useState(false);
  const [activeJobs, setActiveJobs] = useState<ActiveJob[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [exportingKey, setExportingKey] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const processFiles = async (fileList: Array<{ name: string; bytes: Uint8Array }>) => {
    setErrorMsg(null);

    for (const item of fileList) {
      const jobId = crypto.randomUUID();
      setActiveJobs((prev) => [
        ...prev,
        { id: jobId, fileName: item.name, percent: 2, stage: t('Boshlanmoqda...') },
      ]);

      try {
        const result = await convertBookBuffer(
          item.name,
          item.bytes,
          options,
          (percent, stage) => {
            setActiveJobs((prev) =>
              prev.map((j) => (j.id === jobId ? { ...j, percent, stage: t(stage) } : j))
            );
          }
        );
        onAddConvertedBook(result);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setErrorMsg(`${item.name}: ${msg}`);
      } finally {
        setActiveJobs((prev) => prev.filter((j) => j.id !== jobId));
      }
    }
  };

  const handleFileInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    if (selected.length === 0) return;
    const payloads: Array<{ name: string; bytes: Uint8Array }> = [];
    for (const f of selected) {
      payloads.push({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) });
    }
    e.target.value = '';
    await processFiles(payloads);
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = Array.from(e.dataTransfer.files ?? []);
    if (dropped.length === 0) return;
    const payloads: Array<{ name: string; bytes: Uint8Array }> = [];
    for (const f of dropped) {
      payloads.push({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) });
    }
    await processFiles(payloads);
  };

  const handleRunDemoBook = async (demoFormat: 'epub' | 'docx') => {
    setErrorMsg(null);
    const demoTitle = "O'zbek Adabiyoti Durdonalari (Namuna)";
    const demoAuthor = "Qodiriy va Cho'lpon";
    const bytes =
      demoFormat === 'epub'
        ? await generateEpubFromChapters(demoTitle, demoAuthor, DEMO_ANTHOLOGY_CHAPTERS)
        : await generateDocxFromChapters(demoTitle, demoAuthor, DEMO_ANTHOLOGY_CHAPTERS);

    await processFiles([
      {
        name: `Ozbek_Adabiyoti_Namuna.${demoFormat}`,
        bytes,
      },
    ]);
  };

  const handleAltExport = async (
    book: ConvertedBookResult,
    target: 'native' | 'docx' | 'epub' | 'pdf' | 'txt'
  ) => {
    const key = `${book.id}-${target}`;
    setExportingKey(key);
    try {
      await exportConvertedBookAs(book, target);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setExportingKey(null);
    }
  };

  return (
    <section className="space-y-6">
      {/* Book Upload Hero Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`relative overflow-hidden rounded-2xl border-2 border-dashed p-8 text-center transition-all sm:p-10 ${
          isDragging
            ? 'border-teal-500 bg-teal-50/70 dark:border-teal-400 dark:bg-teal-950/40'
            : 'border-slate-300 bg-white hover:border-teal-400 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-teal-600'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".docx,.epub,.fb2,.zip,.pdf,.txt,.md,.markdown"
          onChange={handleFileInput}
          className="hidden"
        />

        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-teal-600/10 text-teal-600 dark:bg-teal-400/15 dark:text-teal-300">
          <UploadCloud className="h-8 w-8" />
        </div>

        <h2 className="mt-4 text-xl font-extrabold text-slate-900 dark:text-white sm:text-2xl">
          {t('Kitoblarni yangi özbek alifbosiga (2026.10.21) ögiring')}
        </h2>
        <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
          {t(
            'Kitob fayllarini şu yerga taşlang yoki kompyuter/telefondan tanlang. Eski lotin (1995) va Kirill yozuvidagi kitoblar formatini, boblari va muqovasini saqlagan holda yangi alifboga ögiriladi.'
          )}
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-6 py-3 text-sm font-bold text-white shadow-md shadow-teal-600/20 transition hover:bg-teal-700"
          >
            <UploadCloud className="h-4 w-4" />
            <span>{t('Kitob fayllarini tanlaş')}</span>
          </button>

          <button
            type="button"
            onClick={() => handleRunDemoBook('epub')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-700 transition hover:border-teal-500 hover:text-teal-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Sparkles className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
            <span>{t('Namunaviy EPUB kitobda sinaş')}</span>
          </button>

          <button
            type="button"
            onClick={() => handleRunDemoBook('docx')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-700 transition hover:border-teal-500 hover:text-teal-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <FileText className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
            <span>{t('Namunaviy DOCX kitobda sinaş')}</span>
          </button>
        </div>

        {/* Supported Formats Badges */}
        <div className="mt-7 grid gap-2.5 text-left sm:grid-cols-2 lg:grid-cols-5">
          {[
            { ext: 'DOCX', desc: '100% dizayn, şrift, jadval va rasmlar saqlanadi' },
            { ext: 'EPUB', desc: 'Muqova, boblar va mundarija töliq saqlanadi' },
            { ext: 'FB2 / ZIP', desc: 'UTF-8 / Win-1251 avto-kodirovka va muqova' },
            { ext: 'PDF', desc: 'Sahifalar öqilib yangi PDF / EPUB / DOCX beriladi' },
            { ext: 'TXT / MD', desc: 'Katta matnli kitoblar va Markdown hujjatlar' },
          ].map((f) => (
            <div
              key={f.ext}
              className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50"
            >
              <div className="text-xs font-extrabold text-teal-700 dark:text-teal-300">.{f.ext}</div>
              <div className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                {t(f.desc)}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Error Alert */}
      {errorMsg && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-xs font-semibold underline"
          >
            {t('Yopiş')}
          </button>
        </div>
      )}

      {/* Active Progress Jobs */}
      {activeJobs.length > 0 && (
        <div className="space-y-3">
          {activeJobs.map((job) => (
            <div
              key={job.id}
              className="rounded-2xl border border-teal-500/30 bg-white p-4 shadow-xs dark:bg-slate-900"
            >
              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
                  <Loader2 className="h-4 w-4 animate-spin text-teal-600" />
                  <span>{job.fileName}</span>
                </div>
                <span className="font-mono text-xs font-bold text-teal-600 dark:text-teal-400">
                  {job.percent}%
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-teal-500 to-emerald-500 transition-all duration-200"
                  style={{ width: `${job.percent}%` }}
                />
              </div>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">{job.stage}</p>
            </div>
          ))}
        </div>
      )}

      {/* Converted Books Library Shelf */}
      {books.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileCheck2 className="h-5 w-5 text-teal-600 dark:text-teal-400" />
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {t('Ögirilgan kitoblar javoni')} ({books.length})
              </h3>
            </div>

            <div className="flex items-center gap-2">
              {books.length >= 2 && (
                <button
                  type="button"
                  onClick={() => downloadAllBooksAsZip(books)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
                >
                  <FileArchive className="h-3.5 w-3.5" />
                  <span>{t('Barçasini ZIP qilib oliş')}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClearAllBooks}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-rose-600 transition hover:bg-rose-50 dark:border-slate-800 dark:text-rose-400 dark:hover:bg-rose-950/30"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{t('Javonni tozalaş')}</span>
              </button>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {books.map((book) => (
              <div
                key={book.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition hover:border-teal-500/40 dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="rounded-lg bg-teal-600/10 px-2.5 py-1 text-xs font-extrabold uppercase text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
                        .{book.format}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {formatBytesSize(book.outputBytes.byteLength)}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onDeleteBook(book.id)}
                      title={t('Öçiriş')}
                      className="rounded-lg p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <h4 className="mt-3 font-book-serif text-lg font-bold text-slate-900 dark:text-white">
                    {book.title}
                  </h4>
                  {book.author && (
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {book.author}
                    </p>
                  )}

                  {/* Book Statistics */}
                  <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                    <span>
                      <strong>{book.stats.chaptersCount}</strong> {t('ta bob')}
                    </span>
                    <span>·</span>
                    <span>
                      <strong>{book.stats.totalWords.toLocaleString()}</strong> {t('ta söz')}
                    </span>
                    <span>·</span>
                    <span className="text-teal-700 dark:text-teal-300">
                      Ö:{book.stats.oUmlaut} · Ğ:{book.stats.gBreve} · Ş:{book.stats.sCedilla} · Ç:
                      {book.stats.cCedilla}
                    </span>
                  </div>
                </div>

                {/* Primary & Cross-Format Actions */}
                <div className="mt-5 space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenInReader(book)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
                    >
                      <BookOpen className="h-4 w-4" />
                      <span>{t('Saytda öqiş (Mutolaa)')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleAltExport(book, 'native')}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-teal-700"
                    >
                      <Download className="h-4 w-4" />
                      <span>
                        {t('Yuklab oliş')} (.{book.format.toUpperCase()})
                      </span>
                    </button>
                  </div>

                  {/* Alternative Format Exports */}
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="mr-1 inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                      <FileSpreadsheet className="h-3 w-3" />
                      {t('Boşqa formatda oliş:')}
                    </span>
                    {(['docx', 'epub', 'pdf', 'txt'] as const)
                      .filter((fmt) => fmt !== book.format)
                      .map((fmt) => {
                        const isBusy = exportingKey === `${book.id}-${fmt}`;
                        return (
                          <button
                            key={fmt}
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleAltExport(book, fmt)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold uppercase text-slate-700 transition hover:border-teal-500 hover:text-teal-700 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                          >
                            {isBusy && <Loader2 className="h-3 w-3 animate-spin" />}
                            .{fmt}
                          </button>
                        );
                      })}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
