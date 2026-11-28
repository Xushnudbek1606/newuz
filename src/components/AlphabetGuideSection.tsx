import { useState } from 'react';
import { Calendar, CheckCircle2, Info, Scale } from 'lucide-react';
import { OFFICIAL_ALPHABET_2026 } from '../engine/alphabetRules';
import { localizeUiText, type UiScriptMode } from '../engine/converter';

interface AlphabetGuideSectionProps {
  uiScript: UiScriptMode;
}

export function AlphabetGuideSection({ uiScript }: AlphabetGuideSectionProps) {
  const t = (s: string) => localizeUiText(s, uiScript);
  const [onlyChanged, setOnlyChanged] = useState(false);

  const changedLetters = OFFICIAL_ALPHABET_2026.filter((l) => l.isChanged);
  const displayedLetters = onlyChanged ? changedLetters : OFFICIAL_ALPHABET_2026;

  return (
    <section className="space-y-6">
      {/* Law Summary Banner */}
      <div className="rounded-2xl border border-teal-500/30 bg-gradient-to-br from-teal-50/90 via-white to-emerald-50/70 p-6 shadow-xs dark:border-teal-500/20 dark:from-teal-950/40 dark:via-slate-900 dark:to-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-teal-600/10 px-3 py-1 text-xs font-bold text-teal-800 dark:bg-teal-400/15 dark:text-teal-300">
              <Scale className="h-3.5 w-3.5" />
              <span>{t('Oʻzbekiston Respublikasining OʻRQ-1184-sonli Qonuni · 2026-yil 21-oktabr')}</span>
            </div>
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {t('Takomillaştirilgan Özbek Lotin Alifbosi: 28 ta harf va 1 ta tutuq belgisi')}
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {t(
                '2026-yil 21-oktabr — Özbek tili bayrami kunida imzolangan qonunga muvofiq, raqamli texnologiyalar va xalqaro Unicode standartlariga töliq moslaştiriş maqsadida 4 ta harf «bir tovuş — bir harf» tamoyili asosida yangilandi.'
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-teal-200 bg-white/90 px-4 py-3 text-xs dark:border-slate-700 dark:bg-slate-800/90">
            <Calendar className="h-5 w-5 text-teal-600 dark:text-teal-400" />
            <div>
              <div className="font-bold text-slate-900 dark:text-white">
                {t('Rasmiy kuçga kiriş sanasi')}
              </div>
              <div className="text-slate-500 dark:text-slate-400">2027-yil 22-aprel</div>
            </div>
          </div>
        </div>

        {/* 4 Reformed Letters Spotlight Cards */}
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {changedLetters.map((item) => (
            <div
              key={item.order}
              className="rounded-xl border border-teal-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-teal-800/50 dark:bg-slate-900"
            >
              <div className="flex items-baseline justify-between">
                <span className="font-book-serif text-3xl font-bold text-teal-700 dark:text-teal-300">
                  {item.upper} {item.lower}
                </span>
                <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {item.ipa}
                </span>
              </div>
              <div className="mt-2 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="line-through decoration-rose-400/80">{item.oldLatin}</span>
                <span>→</span>
                <span className="font-bold text-teal-700 dark:text-teal-300">
                  {item.upper} {item.lower}
                </span>
                <span className="ml-auto text-slate-400">({item.cyrillic})</span>
              </div>
              <div className="mt-3 rounded-lg bg-teal-50/70 px-3 py-2 text-xs dark:bg-teal-950/40">
                <span className="text-slate-500 dark:text-slate-400">{item.exampleOld} → </span>
                <span className="font-semibold text-teal-900 dark:text-teal-200">
                  {item.exampleNew}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Important Orthographic Notes */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-1.5 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <CheckCircle2 className="h-4 w-4 text-teal-600" />
            {t('Tutuq belgisi (ʼ) saqlanadi')}
          </div>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {t(
              'Tutuq belgisi alifbodagi harflar qatoridan taşqari mustaqil imlo belgisi sifatida öz kuçida qoldi: maʼno, sanʼat, taʼlim, şeʼr.'
            )}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-1.5 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <CheckCircle2 className="h-4 w-4 text-teal-600" />
            {t('«Ng» birikmasi imlosi')}
          </div>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {t(
              '«Ng» alifbo jadvalidan mustaqil harf sifatida çiqarildi, biroq sözlar tarkibida avvalgidek n va g harflari orqali yozilaveradi: yangi, dengiz, köngil, ming.'
            )}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-1.5 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Info className="h-4 w-4 text-amber-500" />
            {t('Isʼhoq, asʼhob va I harfi')}
          </div>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {t(
              'Arabça özlashmalarda s va h tovuşlari alohida öqilgani sababli ş harfiga aylanmaydi (Isʼhoq, asʼhob). Şuningdek, kichik «i» harfining bosh shakli doim nuqtasiz «I» yoziladi (Işlaş).'
            )}
          </p>
        </div>
      </div>

      {/* Full 28-Letter Interactive Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {t('Rasmiy alifbo tartibi (1–28)')}
          </h3>
          <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setOnlyChanged(false)}
              className={`rounded-md px-3 py-1 font-semibold transition ${
                !onlyChanged
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t('Barça 28 harf')}
            </button>
            <button
              type="button"
              onClick={() => setOnlyChanged(true)}
              className={`rounded-md px-3 py-1 font-semibold transition ${
                onlyChanged
                  ? 'bg-white text-teal-700 shadow-xs dark:bg-slate-700 dark:text-teal-300'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t('Faqat özgarganlar (4)')}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50/80 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">#</th>
                <th className="px-4 py-3">{t('Yangi 2026')}</th>
                <th className="px-4 py-3">{t('Eski lotin (1995)')}</th>
                <th className="px-4 py-3">{t('Kirill')}</th>
                <th className="px-4 py-3">IPA</th>
                <th className="px-4 py-3">{t('Misol (Yangi imloda)')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {displayedLetters.map((item) => (
                <tr
                  key={item.order}
                  className={
                    item.isChanged
                      ? 'bg-teal-50/50 dark:bg-teal-950/25'
                      : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/40'
                  }
                >
                  <td className="px-4 py-2.5 font-mono text-xs text-slate-400">{item.order}</td>
                  <td className="px-4 py-2.5 font-book-serif text-base font-bold text-slate-900 dark:text-white">
                    {item.upper} {item.lower}
                    {item.isChanged && (
                      <span className="ml-2 rounded-full bg-teal-600 px-2 py-0.5 font-sans text-[10px] font-bold text-white">
                        {t('Yangi')}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">
                    {item.oldLatin}
                  </td>
                  <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">
                    {item.cyrillic}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-xs text-slate-500">{item.ipa}</td>
                  <td className="px-4 py-2.5 font-medium text-slate-800 dark:text-slate-200">
                    {item.exampleNew}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
