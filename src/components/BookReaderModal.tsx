import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Columns2,
  Download,
  Eye,
  List,
  Minus,
  Plus,
  X,
} from 'lucide-react';
import { localizeUiText, type UiScriptMode } from '../engine/converter';
import { exportConvertedBookAs } from '../books';
import type { ConvertedBookResult } from '../books/types';

interface BookReaderModalProps {
  book: ConvertedBookResult | null;
  uiScript: UiScriptMode;
  onClose: () => void;
}

type ReaderTheme = 'light' | 'sepia' | 'dark';

const REFORMED_SET = new Set(['Ö', 'ö', 'Ğ', 'ğ', 'Ş', 'ş', 'Ç', 'ç']);

function highlightReformedChars(text: string): React.ReactNode {
  const parts: React.ReactNode[] = [];
  let buf = '';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (REFORMED_SET.has(c)) {
      if (buf) {
        parts.push(buf);
        buf = '';
      }
      parts.push(
        <span
          key={i}
          className="rounded-xs bg-teal-500/20 px-0.5 font-semibold text-teal-800 dark:bg-teal-400/25 dark:text-teal-200"
        >
          {c}
        </span>
      );
    } else {
      buf += c;
    }
  }
  if (buf) parts.push(buf);
  return parts;
}

export function BookReaderModal({ book, uiScript, onClose }: BookReaderModalProps) {
  const t = (s: string) => localizeUiText(s, uiScript);

  const [chapterIdx, setChapterIdx] = useState(0);
  const [showToc, setShowToc] = useState(false);
  const [splitCompare, setSplitCompare] = useState(false);
  const [highlightNew, setHighlightNew] = useState(false);
  const [readerTheme, setReaderTheme] = useState<ReaderTheme>('sepia');
  const [useSerif, setUseSerif] = useState(true);
  const [fontSize, setFontSize] = useState(19);

  useEffect(() => {
    setChapterIdx(0);
  }, [book?.id]);

  useEffect(() => {
    if (!book) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && chapterIdx < book.chapters.length - 1) {
        setChapterIdx((c) => c + 1);
      }
      if (e.key === 'ArrowLeft' && chapterIdx > 0) {
        setChapterIdx((c) => c - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [book, chapterIdx, onClose]);

  if (!book) return null;

  const currentChapter = book.chapters[chapterIdx] ?? book.chapters[0];

  const themeClasses: Record<ReaderTheme, string> = {
    light: 'bg-white text-slate-900',
    sepia: 'bg-[#fbf6ec] text-[#2c2219]',
    dark: 'bg-slate-950 text-slate-100',
  };

  const barClasses: Record<ReaderTheme, string> = {
    light: 'border-slate-200 bg-slate-50/95 text-slate-800',
    sepia: 'border-[#e7dcc6] bg-[#f4ebd9]/95 text-[#3a2d21]',
    dark: 'border-slate-800 bg-slate-900/95 text-slate-200',
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-black/60 backdrop-blur-xs">
      <div className={`flex h-full w-full flex-col ${themeClasses[readerTheme]}`}>
        {/* Top Reader Toolbar */}
        <div className={`flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5 ${barClasses[readerTheme]}`}>
          <div className="flex items-center gap-2.5">
            {book.chapters.length > 1 && (
              <button
                type="button"
                onClick={() => setShowToc((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-current/15 px-2.5 py-1.5 text-xs font-semibold transition hover:bg-black/5 dark:hover:bg-white/5"
              >
                <List className="h-4 w-4" />
                <span>{t('Mundarija')} ({book.chapters.length})</span>
              </button>
            )}
            <div className="max-w-xs truncate sm:max-w-md">
              <h3 className="truncate text-sm font-bold">{book.title}</h3>
              <p className="truncate text-[11px] opacity-75">
                {currentChapter?.title} · {chapterIdx + 1}/{book.chapters.length}
              </p>
            </div>
          </div>

          {/* Typography & Comparison Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Split Compare Toggle */}
            <button
              type="button"
              onClick={() => setSplitCompare((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                splitCompare
                  ? 'bg-teal-600 text-white'
                  : 'border border-current/15 hover:bg-black/5 dark:hover:bg-white/5'
              }`}
            >
              <Columns2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t('Asli bilan soliştiş')}</span>
            </button>

            <button
              type="button"
              onClick={() => setHighlightNew((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                highlightNew
                  ? 'bg-teal-600 text-white'
                  : 'border border-current/15 hover:bg-black/5 dark:hover:bg-white/5'
              }`}
              title={t('Ö, Ğ, Ş, Ç harflarini ajratib körsatiş')}
            >
              <Eye className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Ö·Ğ·Ş·Ç</span>
            </button>

            {/* Font Family */}
            <div className="hidden items-center rounded-lg border border-current/15 p-0.5 text-xs sm:flex">
              <button
                type="button"
                onClick={() => setUseSerif(true)}
                className={`rounded-md px-2 py-1 font-book-serif font-semibold ${
                  useSerif ? 'bg-teal-600 text-white' : ''
                }`}
              >
                Serif
              </button>
              <button
                type="button"
                onClick={() => setUseSerif(false)}
                className={`rounded-md px-2 py-1 font-book-sans font-semibold ${
                  !useSerif ? 'bg-teal-600 text-white' : ''
                }`}
              >
                Sans
              </button>
            </div>

            {/* Font Size */}
            <div className="flex items-center rounded-lg border border-current/15">
              <button
                type="button"
                onClick={() => setFontSize((s) => Math.max(14, s - 2))}
                className="p-1.5 hover:bg-black/5 dark:hover:bg-white/5"
                aria-label="Shriftni kichraytirish"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="px-1.5 text-xs font-semibold">{fontSize}</span>
              <button
                type="button"
                onClick={() => setFontSize((s) => Math.min(28, s + 2))}
                className="p-1.5 hover:bg-black/5 dark:hover:bg-white/5"
                aria-label="Shriftni kattalashtirish"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Theme Pills */}
            <div className="flex items-center gap-1 rounded-lg border border-current/15 p-1">
              <button
                type="button"
                onClick={() => setReaderTheme('light')}
                title={t('Oq fon')}
                className={`h-5 w-5 rounded-full border border-slate-300 bg-white ${
                  readerTheme === 'light' ? 'ring-2 ring-teal-500' : ''
                }`}
              />
              <button
                type="button"
                onClick={() => setReaderTheme('sepia')}
                title={t('Kitobiy Sepia fon')}
                className={`h-5 w-5 rounded-full border border-amber-300 bg-[#f4ebd9] ${
                  readerTheme === 'sepia' ? 'ring-2 ring-teal-600' : ''
                }`}
              />
              <button
                type="button"
                onClick={() => setReaderTheme('dark')}
                title={t('Tungi fon')}
                className={`h-5 w-5 rounded-full border border-slate-600 bg-slate-900 ${
                  readerTheme === 'dark' ? 'ring-2 ring-teal-400' : ''
                }`}
              />
            </div>

            <button
              type="button"
              onClick={() => exportConvertedBookAs(book, 'native')}
              className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t('Yuklab oliş')}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label={t('Yopiş')}
              className="rounded-lg border border-current/15 p-1.5 hover:bg-rose-500/15 hover:text-rose-500"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Reader Body with Optional TOC Drawer */}
        <div className="relative flex flex-1 overflow-hidden">
          {showToc && (
            <aside
              className={`w-72 shrink-0 overflow-y-auto border-r p-4 ${barClasses[readerTheme]}`}
            >
              <h4 className="mb-3 text-xs font-bold uppercase tracking-wider opacity-70">
                {t('Kitob boblari')}
              </h4>
              <ul className="space-y-1">
                {book.chapters.map((ch, idx) => (
                  <li key={ch.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setChapterIdx(idx);
                        setShowToc(false);
                      }}
                      className={`w-full rounded-lg px-3 py-2 text-left text-sm transition ${
                        idx === chapterIdx
                          ? 'bg-teal-600 font-semibold text-white'
                          : 'hover:bg-black/5 dark:hover:bg-white/5'
                      }`}
                    >
                      <span className="mr-2 text-xs opacity-70">{idx + 1}.</span>
                      {ch.title}
                    </button>
                  </li>
                ))}
              </ul>
            </aside>
          )}

          {/* Main Reading Scroll Container */}
          <main className="flex-1 overflow-y-auto px-4 py-8 sm:px-10">
            <article
              className={`mx-auto ${
                splitCompare ? 'max-w-6xl' : 'max-w-3xl'
              } ${useSerif ? 'font-book-serif' : 'font-book-sans'}`}
              style={{ fontSize: `${fontSize}px`, lineHeight: 1.72 }}
            >
              {splitCompare ? (
                <div>
                  <div className="mb-6 grid grid-cols-2 gap-6 border-b border-current/15 pb-4">
                    <div>
                      <span className="text-xs font-sans font-bold uppercase tracking-wider opacity-60">
                        {t('Asl matn')}
                      </span>
                      <h2 className="mt-1 text-xl font-bold">{currentChapter?.originalTitle}</h2>
                    </div>
                    <div>
                      <span className="text-xs font-sans font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                        {t('Yangi Alifbo (2026)')}
                      </span>
                      <h2 className="mt-1 text-xl font-bold text-teal-700 dark:text-teal-300">
                        {currentChapter?.title}
                      </h2>
                    </div>
                  </div>

                  <div className="space-y-5">
                    {currentChapter?.paragraphs.map((convPara, pIdx) => (
                      <div
                        key={pIdx}
                        className="grid gap-6 rounded-xl border border-current/10 p-4 md:grid-cols-2"
                      >
                        <p className="whitespace-pre-wrap opacity-80">
                          {currentChapter.originalParagraphs[pIdx] ?? ''}
                        </p>
                        <p className="whitespace-pre-wrap">
                          {highlightNew ? highlightReformedChars(convPara) : convPara}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div>
                  <h2 className="mb-6 border-b border-current/15 pb-3 text-2xl font-bold text-teal-700 dark:text-teal-400">
                    {currentChapter?.title}
                  </h2>
                  <div className="space-y-4">
                    {currentChapter?.paragraphs.map((para, pIdx) => (
                      <p key={pIdx} className="whitespace-pre-wrap">
                        {highlightNew ? highlightReformedChars(para) : para}
                      </p>
                    ))}
                  </div>
                </div>
              )}

              {/* Bottom Chapter Navigation */}
              {book.chapters.length > 1 && (
                <div className="mt-12 flex items-center justify-between border-t border-current/15 pt-6 font-sans text-sm">
                  <button
                    type="button"
                    disabled={chapterIdx === 0}
                    onClick={() => setChapterIdx((c) => Math.max(0, c - 1))}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-current/20 px-4 py-2 font-semibold transition hover:bg-black/5 disabled:opacity-35 dark:hover:bg-white/5"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    {t('Oldingi bob')}
                  </button>
                  <span className="text-xs opacity-70">
                    {chapterIdx + 1} / {book.chapters.length}
                  </span>
                  <button
                    type="button"
                    disabled={chapterIdx >= book.chapters.length - 1}
                    onClick={() => setChapterIdx((c) => Math.min(book.chapters.length - 1, c + 1))}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-current/20 px-4 py-2 font-semibold transition hover:bg-black/5 disabled:opacity-35 dark:hover:bg-white/5"
                  >
                    {t('Keyingi bob')}
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </article>
          </main>
        </div>
      </div>
    </div>
  );
}
