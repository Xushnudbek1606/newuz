import { BookOpen, FileText, GraduationCap, Moon, Sparkles, Sun } from 'lucide-react';
import { localizeUiText, type UiScriptMode } from '../engine/converter';

export type ActiveTab = 'text' | 'books' | 'guide';

interface HeaderProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  uiScript: UiScriptMode;
  onUiScriptChange: (mode: UiScriptMode) => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  booksCount: number;
}

export function Header({
  activeTab,
  onTabChange,
  uiScript,
  onUiScriptChange,
  darkMode,
  onToggleDarkMode,
  booksCount,
}: HeaderProps) {
  const t = (text: string) => localizeUiText(text, uiScript);

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/85">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Brand Logo */}
        <button
          type="button"
          onClick={() => onTabChange('text')}
          className="group flex items-center gap-3 text-left focus:outline-none"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-emerald-700 text-white shadow-md shadow-teal-600/20 transition-transform group-hover:scale-105">
            <span className="font-book-serif text-base font-bold tracking-tight">ÖĞ</span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white sm:text-lg">
                {t('Özbek Alifbosi')} <span className="text-teal-600 dark:text-teal-400">2026</span>
              </span>
              <span className="hidden items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-700 ring-1 ring-teal-600/20 dark:bg-teal-950/70 dark:text-teal-300 dark:ring-teal-400/25 sm:inline-flex">
                <Sparkles className="h-3 w-3" />
                OʻRQ-1184 · 2026.10.21
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t('Sözlar, matnlar va kitoblarni yangi alifboga ögiruvçi platforma')}
            </p>
          </div>
        </button>

        {/* Center Navigation Pills */}
        <nav className="order-3 flex w-full items-center justify-center gap-1 rounded-xl bg-slate-100/90 p-1 dark:bg-slate-900 md:order-2 md:w-auto">
          <button
            type="button"
            onClick={() => onTabChange('text')}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all sm:text-sm md:flex-initial ${
              activeTab === 'text'
                ? 'bg-white text-teal-700 shadow-xs dark:bg-slate-800 dark:text-teal-300'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <FileText className="h-4 w-4" />
            <span>{t('Matn va Sözlar')}</span>
          </button>

          <button
            type="button"
            onClick={() => onTabChange('books')}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all sm:text-sm md:flex-initial ${
              activeTab === 'books'
                ? 'bg-white text-teal-700 shadow-xs dark:bg-slate-800 dark:text-teal-300'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <BookOpen className="h-4 w-4" />
            <span>{t('Kitob Ögiruvçi')}</span>
            {booksCount > 0 && (
              <span className="rounded-full bg-teal-600 px-1.5 py-0.2 text-[10px] font-bold text-white">
                {booksCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onTabChange('guide')}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all sm:text-sm md:flex-initial ${
              activeTab === 'guide'
                ? 'bg-white text-teal-700 shadow-xs dark:bg-slate-800 dark:text-teal-300'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <GraduationCap className="h-4 w-4" />
            <span>{t('2026 Alifbo Jadvali')}</span>
          </button>
        </nav>

        {/* Right Controls: Script Switcher & Theme */}
        <div className="order-2 flex items-center gap-2 md:order-3">
          <div
            className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs dark:border-slate-800 dark:bg-slate-900"
            title={t('Sayt interfeys yozuvi')}
          >
            <button
              type="button"
              onClick={() => onUiScriptChange('new2026')}
              className={`rounded-md px-2 py-1 font-medium transition ${
                uiScript === 'new2026'
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              Özbekça
            </button>
            <button
              type="button"
              onClick={() => onUiScriptChange('old1995')}
              className={`rounded-md px-2 py-1 font-medium transition ${
                uiScript === 'old1995'
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              Oʻzbekcha
            </button>
            <button
              type="button"
              onClick={() => onUiScriptChange('cyrillic')}
              className={`rounded-md px-2 py-1 font-medium transition ${
                uiScript === 'cyrillic'
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              Ўзбекча
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={t('Mavzuni almaştiriş')}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </header>
  );
}
