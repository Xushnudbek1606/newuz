import { useEffect, useState } from 'react';
import { BookOpen, ShieldCheck, Sparkles, Zap } from 'lucide-react';
import {
  localizeUiText,
  type ConversionOptions,
  type UiScriptMode,
} from './engine/converter';
import {
  clearBooksHistory,
  deleteBookFromHistory,
  loadBooksHistory,
  saveBookToHistory,
} from './books/bookStorage';
import type { ConvertedBookResult } from './books/types';
import { Header, type ActiveTab } from './components/Header';
import { TextConverterStudio } from './components/TextConverterStudio';
import { BookConverterHub } from './components/BookConverterHub';
import { AlphabetGuideSection } from './components/AlphabetGuideSection';
import { BookReaderModal } from './components/BookReaderModal';

const STORAGE_SETTINGS_KEY = 'ozbek_alifbo_2026_prefs_v1';

const INITIAL_OPTIONS: Required<ConversionOptions> = {
  direction: 'auto-to-new2026',
  protectUrlsAndEmails: true,
  protectCodeBlocks: true,
  protectTechBrands: true,
  normalizeApostrophes: true,
  customIgnoreWords: [],
};

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('text');
  const [uiScript, setUiScript] = useState<UiScriptMode>('new2026');
  const [darkMode, setDarkMode] = useState<boolean>(false);
  const [options, setOptions] = useState<Required<ConversionOptions>>(INITIAL_OPTIONS);
  const [books, setBooks] = useState<ConvertedBookResult[]>([]);
  const [readerBook, setReaderBook] = useState<ConvertedBookResult | null>(null);

  // Load preferences & IndexedDB book history
  useEffect(() => {
    try {
      const savedRaw = localStorage.getItem(STORAGE_SETTINGS_KEY);
      if (savedRaw) {
        const parsed = JSON.parse(savedRaw) as {
          uiScript?: UiScriptMode;
          darkMode?: boolean;
          customIgnoreWords?: string[];
        };
        if (parsed.uiScript) setUiScript(parsed.uiScript);
        if (typeof parsed.darkMode === 'boolean') setDarkMode(parsed.darkMode);
        if (Array.isArray(parsed.customIgnoreWords)) {
          setOptions((prev) => ({ ...prev, customIgnoreWords: parsed.customIgnoreWords! }));
        }
      }
    } catch {
      // ignore
    }

    loadBooksHistory().then((stored) => {
      if (stored.length > 0) setBooks(stored);
    });
  }, []);

  // Sync dark mode class & save prefs
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem(
        STORAGE_SETTINGS_KEY,
        JSON.stringify({
          uiScript,
          darkMode,
          customIgnoreWords: options.customIgnoreWords,
        })
      );
    } catch {
      // ignore
    }
  }, [darkMode, uiScript, options.customIgnoreWords]);

  const t = (s: string) => localizeUiText(s, uiScript);

  const handleUpdateOptions = (patch: Partial<ConversionOptions>) => {
    setOptions((prev) => ({ ...prev, ...patch }));
  };

  const handleAddConvertedBook = (book: ConvertedBookResult) => {
    setBooks((prev) => [book, ...prev]);
    saveBookToHistory(book);
  };

  const handleDeleteBook = (id: string) => {
    setBooks((prev) => prev.filter((b) => b.id !== id));
    deleteBookFromHistory(id);
  };

  const handleClearBooks = () => {
    setBooks([]);
    clearBooksHistory();
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      <Header
        activeTab={activeTab}
        onTabChange={setActiveTab}
        uiScript={uiScript}
        onUiScriptChange={setUiScript}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        booksCount={books.length}
      />

      {/* Compact Contextual Banner */}
      <div className="border-b border-slate-200/70 bg-gradient-to-r from-teal-600/5 via-emerald-500/5 to-sky-500/5 dark:border-slate-800/70">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5 font-semibold text-teal-800 dark:text-teal-300">
              <Sparkles className="h-3.5 w-3.5" />
              Oʻ→<strong>Ö</strong> · Gʻ→<strong>Ğ</strong> · Sh→<strong>Ş</strong> · Ch→<strong>Ç</strong>
            </span>
            <span className="hidden items-center gap-1 sm:inline-flex">
              <Zap className="h-3.5 w-3.5 text-amber-500" />
              {t('Eski lotin va Kirilldan avto-ögiriş')}
            </span>
            <span className="hidden items-center gap-1 lg:inline-flex">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              {t('Maxfiy: fayllar serverga yuborilmaydi')}
            </span>
          </div>

          {activeTab === 'text' && (
            <button
              type="button"
              onClick={() => setActiveTab('books')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600/10 px-3 py-1 text-xs font-bold text-teal-800 transition hover:bg-teal-600/20 dark:bg-teal-400/15 dark:text-teal-200"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>{t('Butun kitobni ögiriş (DOCX, EPUB, FB2, PDF) →')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Content Workspace */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {activeTab === 'text' && (
          <TextConverterStudio
            uiScript={uiScript}
            options={options}
            onUpdateOptions={handleUpdateOptions}
            onOpenInReader={setReaderBook}
          />
        )}

        {activeTab === 'books' && (
          <BookConverterHub
            uiScript={uiScript}
            options={options}
            books={books}
            onAddConvertedBook={handleAddConvertedBook}
            onDeleteBook={handleDeleteBook}
            onClearAllBooks={handleClearBooks}
            onOpenInReader={setReaderBook}
          />
        )}

        {activeTab === 'guide' && <AlphabetGuideSection uiScript={uiScript} />}
      </main>

      {/* Footer */}
      <footer className="mt-12 border-t border-slate-200/80 bg-white/70 py-6 text-xs text-slate-500 dark:border-slate-800/80 dark:bg-slate-900/60 dark:text-slate-400">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6">
          <p>
            <strong>{t('Özbek Alifbosi 2026')}</strong> —{' '}
            {t('2026-yil 21-oktabrdagi OʻRQ-1184-sonli Qonun meʼyorlari asosida işlab çiqilgan.')}
          </p>
          <p>{t('Qoʻllab-quvvatlanadigan formatlar: DOCX · EPUB · FB2 · PDF · TXT · MD')}</p>
        </div>
      </footer>

      {/* Built-in E-Book Reader Modal */}
      <BookReaderModal
        book={readerBook}
        uiScript={uiScript}
        onClose={() => setReaderBook(null)}
      />
    </div>
  );
}

export default App;
