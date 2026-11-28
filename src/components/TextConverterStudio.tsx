import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  Check,
  ClipboardPaste,
  Copy,
  Download,
  Eye,
  FileText,
  Plus,
  Settings2,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { SAMPLE_TEXTS } from '../engine/alphabetRules';
import {
  convertText,
  localizeUiText,
  type ConversionDirection,
  type ConversionOptions,
  type DetectedScript,
  type UiScriptMode,
} from '../engine/converter';
import { generateDocxFromChapters } from '../books/exportGenerators';
import { decodeBookBytes } from '../books/encoding';
import { triggerBrowserDownload } from '../books';
import type { ConvertedBookResult } from '../books/types';

interface TextConverterStudioProps {
  uiScript: UiScriptMode;
  options: Required<ConversionOptions>;
  onUpdateOptions: (patch: Partial<ConversionOptions>) => void;
  onOpenInReader: (virtualBook: ConvertedBookResult) => void;
}

const DIRECTION_ITEMS: Array<{ value: ConversionDirection; label: string }> = [
  { value: 'auto-to-new2026', label: 'Avto → Yangi 2026 (Ö, Ğ, Ş, Ç)' },
  { value: 'old-to-new2026', label: 'Eski lotin (1995) → Yangi 2026' },
  { value: 'cyr-to-new2026', label: 'Kirill (Ўзбек) → Yangi 2026' },
  { value: 'new2026-to-old', label: 'Yangi 2026 → Eski lotin (1995)' },
  { value: 'new2026-to-cyr', label: 'Yangi 2026 → Kirill' },
];

const REFORMED_CHARS = new Set(['Ö', 'ö', 'Ğ', 'ğ', 'Ş', 'ş', 'Ç', 'ç']);

function renderHighlightedOutput(text: string): React.ReactNode {
  if (!text) return null;
  const segments: React.ReactNode[] = [];
  let normalBuf = '';

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (REFORMED_CHARS.has(ch)) {
      if (normalBuf) {
        segments.push(normalBuf);
        normalBuf = '';
      }
      segments.push(
        <mark
          key={i}
          className="rounded-xs bg-teal-500/20 px-0.5 font-semibold text-teal-900 dark:bg-teal-400/25 dark:text-teal-200"
        >
          {ch}
        </mark>
      );
    } else {
      normalBuf += ch;
    }
  }
  if (normalBuf) segments.push(normalBuf);
  return segments;
}

function getDetectedBadgeLabel(script: DetectedScript): string {
  switch (script) {
    case 'cyrillic':
      return 'Kirill yozuvi aniqlandi';
    case 'old-latin':
      return 'Eski lotin (1995) aniqlandi';
    case 'new-latin':
      return 'Yangi 2026 alifbo aniqlandi';
    case 'mixed':
      return 'Aralaş (Kirill + Lotin) matn';
    default:
      return 'Matn kutilmoqda';
  }
}

export function TextConverterStudio({
  uiScript,
  options,
  onUpdateOptions,
  onOpenInReader,
}: TextConverterStudioProps) {
  const t = (s: string) => localizeUiText(s, uiScript);

  const [inputText, setInputText] = useState<string>(SAMPLE_TEXTS[0].content);
  const [highlightChanges, setHighlightChanges] = useState<boolean>(true);
  const [copied, setCopied] = useState<boolean>(false);
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [newIgnoreWord, setNewIgnoreWord] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const conversion = useMemo(() => convertText(inputText, options), [inputText, options]);

  const handleCopy = async () => {
    if (!conversion.output) return;
    await navigator.clipboard.writeText(conversion.output);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePaste = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) setInputText(clip);
    } catch {
      // Clipboard permission denied — user can Ctrl+V directly
    }
  };

  const handleSwapDirection = () => {
    const cur = options.direction;
    let nextDir: ConversionDirection = 'auto-to-new2026';
    if (cur === 'auto-to-new2026' || cur === 'old-to-new2026') {
      nextDir = 'new2026-to-old';
    } else if (cur === 'cyr-to-new2026') {
      nextDir = 'new2026-to-cyr';
    } else if (cur === 'new2026-to-old') {
      nextDir = 'old-to-new2026';
    } else if (cur === 'new2026-to-cyr') {
      nextDir = 'cyr-to-new2026';
    }
    setInputText(conversion.output);
    onUpdateOptions({ direction: nextDir });
  };

  const handleDownloadTxt = () => {
    if (!conversion.output) return;
    const bytes = new TextEncoder().encode(conversion.output);
    triggerBrowserDownload(bytes, 'matn_alifbo2026.txt', 'text/plain;charset=utf-8');
  };

  const handleDownloadDocx = async () => {
    if (!conversion.output) return;
    const paras = conversion.output
      .split(/\n+/)
      .map((p) => p.trim())
      .filter(Boolean);
    const firstLine = paras[0]?.slice(0, 60) || 'Özbek Alifbosi 2026 Matni';
    const docxBytes = await generateDocxFromChapters(firstLine, undefined, [
      {
        id: 'doc-1',
        title: firstLine,
        originalTitle: firstLine,
        paragraphs: paras,
        originalParagraphs: inputText.split(/\n+/).map((p) => p.trim()).filter(Boolean),
      },
    ]);
    triggerBrowserDownload(
      docxBytes,
      'matn_alifbo2026.docx',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    );
  };

  const handleOpenTextInReader = () => {
    if (!conversion.output.trim()) return;
    const convParas = conversion.output.split(/\n+/).map((p) => p.trim()).filter(Boolean);
    const origParas = inputText.split(/\n+/).map((p) => p.trim()).filter(Boolean);
    const title = convParas[0]?.slice(0, 55) || t('Matn mutolaasi');

    onOpenInReader({
      id: 'live-text-preview',
      fileName: 'matn.txt',
      outputFileName: 'matn_alifbo2026.txt',
      format: 'txt',
      outputMimeType: 'text/plain;charset=utf-8',
      outputBytes: new TextEncoder().encode(conversion.output),
      title,
      chapters: [
        {
          id: 'live-ch-1',
          title,
          originalTitle: origParas[0]?.slice(0, 55) || title,
          paragraphs: convParas,
          originalParagraphs: origParas,
        },
      ],
      stats: {
        totalWords: conversion.stats.totalWords,
        totalChars: conversion.stats.totalChars,
        chaptersCount: 1,
        ...conversion.stats.changedCounts,
      },
      direction: options.direction,
      createdAt: Date.now(),
    });
  };

  const handleQuickTextFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const buf = new Uint8Array(await file.arrayBuffer());
    setInputText(decodeBookBytes(buf));
    e.target.value = '';
  };

  const handleAddIgnoreWord = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newIgnoreWord.trim();
    if (!trimmed) return;
    if (!options.customIgnoreWords.includes(trimmed)) {
      onUpdateOptions({
        customIgnoreWords: [...options.customIgnoreWords, trimmed],
      });
    }
    setNewIgnoreWord('');
  };

  const handleRemoveIgnoreWord = (word: string) => {
    onUpdateOptions({
      customIgnoreWords: options.customIgnoreWords.filter((w) => w !== word),
    });
  };

  const { changedCounts } = conversion.stats;

  return (
    <section className="space-y-5">
      {/* Top Control & Sample Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Direction Selector */}
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="direction-select" className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {t('Yönaliş:')}
            </label>
            <select
              id="direction-select"
              value={options.direction}
              onChange={(e) => onUpdateOptions({ direction: e.target.value as ConversionDirection })}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-semibold text-slate-800 focus:border-teal-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {DIRECTION_ITEMS.map((item) => (
                <option key={item.value} value={item.value}>
                  {t(item.label)}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleSwapDirection}
              title={t('Yönalişni teskari aylantiriş')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-teal-500 hover:text-teal-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-teal-400"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span>{t('Almaştiriş')}</span>
            </button>
          </div>

          {/* Right Quick Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.md,.markdown"
              onChange={handleQuickTextFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-750"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{t('.txt / .md yuklaş')}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSettings((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                showSettings
                  ? 'border-teal-500 bg-teal-50 text-teal-700 dark:border-teal-500/60 dark:bg-teal-950/50 dark:text-teal-300'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <Settings2 className="h-3.5 w-3.5" />
              <span>{t('Qoidalar va Istisnolar')}</span>
              {options.customIgnoreWords.length > 0 && (
                <span className="rounded-full bg-teal-600 px-1.5 text-[10px] text-white">
                  {options.customIgnoreWords.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Sample Texts Strip */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5 dark:border-slate-800/80">
          <span className="mr-1 inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Sparkles className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
            {t('Namunalar:')}
          </span>
          {SAMPLE_TEXTS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => {
                setInputText(sample.content);
                if (
                  options.direction === 'new2026-to-old' ||
                  options.direction === 'new2026-to-cyr'
                ) {
                  onUpdateOptions({ direction: 'auto-to-new2026' });
                }
              }}
              className="rounded-lg border border-slate-200/80 bg-slate-50/80 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:border-teal-400 hover:bg-teal-50/60 hover:text-teal-800 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:border-teal-600 dark:hover:text-teal-200"
            >
              {t(sample.title)}
            </button>
          ))}
        </div>

        {/* Expandable Settings & Custom Ignore Dictionary */}
        {showSettings && (
          <div className="mt-1 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {t('Intellektual himoya qatlami')}
                </h4>
                <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={options.protectUrlsAndEmails}
                    onChange={(e) => onUpdateOptions({ protectUrlsAndEmails: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                  <span>{t('URL havolalar va email manzillarni özgartirmaslik (https://shahar.uz)')}</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={options.protectTechBrands}
                    onChange={(e) => onUpdateOptions({ protectTechBrands: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                  <span>{t("Xalqaro IT brendlar va inglizcha sözlarni saqlaş (GitHub, PowerShell, o'clock)")}</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={options.normalizeApostrophes}
                    onChange={(e) => onUpdateOptions({ normalizeApostrophes: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                  <span>{t('Tutuq belgisini yagona standartga keltiriş (maʼno, sanʼat)')}</span>
                </label>
              </div>

              <div className="space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {t('Istisnolar luğati (matn va kitoblarda özgarmaydigan sözlar)')}
                </h4>
                <form onSubmit={handleAddIgnoreWord} className="flex gap-2">
                  <input
                    type="text"
                    value={newIgnoreWord}
                    onChange={(e) => setNewIgnoreWord(e.target.value)}
                    placeholder={t('Masalan: Shosh, Chorsu, School...')}
                    className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-800 focus:border-teal-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-700"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {t('Qöşiş')}
                  </button>
                </form>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {options.customIgnoreWords.length === 0 ? (
                    <span className="text-xs text-slate-400">
                      {t('Standart istisnolar faol: Isʼhoq, asʼhob, musʼhaf')}
                    </span>
                  ) : (
                    options.customIgnoreWords.map((word) => (
                      <span
                        key={word}
                        className="inline-flex items-center gap-1 rounded-full bg-teal-100 px-2.5 py-0.5 text-xs font-medium text-teal-800 dark:bg-teal-900/60 dark:text-teal-200"
                      >
                        {word}
                        <button
                          type="button"
                          onClick={() => handleRemoveIgnoreWord(word)}
                          className="rounded-full p-0.5 hover:bg-teal-200 dark:hover:bg-teal-800"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Dual-Pane Editor */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Input Card */}
        <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/60 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900/80">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                {t('Asl matn')}
              </span>
              <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {t(getDetectedBadgeLabel(conversion.stats.detectedScript))}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handlePaste}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <ClipboardPaste className="h-3.5 w-3.5" />
                <span>{t('Joylaş')}</span>
              </button>
              {inputText && (
                <button
                  type="button"
                  onClick={() => setInputText('')}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{t('Tozalaş')}</span>
                </button>
              )}
            </div>
          </div>

          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={t(
              'Söz, maqola yoki kitob parçasini şu yerga yozing yoki nusxalab ташланг (Eski lotin, Kirill yoki aralaş)...'
            )}
            className="min-h-[280px] w-full flex-1 resize-y bg-transparent p-4 text-base leading-relaxed text-slate-800 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500 sm:min-h-[340px]"
          />

          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <span>
              {inputText.trim() ? inputText.trim().split(/\s+/).length : 0} {t('ta söz')} ·{' '}
              {inputText.length} {t('ta belgi')}
            </span>
            <span>{t('100% brauzerda xavfsiz işlaydi')}</span>
          </div>
        </div>

        {/* Output Card */}
        <div className="flex flex-col overflow-hidden rounded-2xl border border-teal-500/30 bg-white shadow-xs ring-1 ring-teal-500/10 dark:border-teal-500/25 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-teal-50/40 px-4 py-2.5 dark:border-slate-800 dark:bg-teal-950/25">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-teal-800 dark:text-teal-300">
                {options.direction.endsWith('new2026')
                  ? t('Yangi Özbek Alifbosi (2026)')
                  : t('Ögirilgan natija')}
              </span>
              {options.direction.endsWith('new2026') && (
                <button
                  type="button"
                  onClick={() => setHighlightChanges((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${
                    highlightChanges
                      ? 'bg-teal-600 text-white'
                      : 'bg-slate-200/80 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  <Eye className="h-3 w-3" />
                  <span>{t('Özgarishlarni yoritiş')}</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleOpenTextInReader}
                disabled={!conversion.output.trim()}
                title={t('Mutolaa rejimida katta ekranda öqiş')}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:border-teal-500 hover:text-teal-700 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t('Mutolaa')}</span>
              </button>

              <button
                type="button"
                onClick={handleCopy}
                disabled={!conversion.output}
                className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-1 text-xs font-semibold text-white shadow-xs transition hover:bg-teal-700 disabled:opacity-40"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? t('Nusxalandi!') : t('Nusxalaş')}</span>
              </button>
            </div>
          </div>

          {highlightChanges && options.direction.endsWith('new2026') ? (
            <div className="min-h-[280px] flex-1 overflow-y-auto whitespace-pre-wrap break-words p-4 text-base leading-relaxed text-slate-900 dark:text-slate-100 sm:min-h-[340px]">
              {conversion.output ? (
                renderHighlightedOutput(conversion.output)
              ) : (
                <span className="text-slate-400 dark:text-slate-500">
                  {t('Natija şu yerda jonli körinadi...')}
                </span>
              )}
            </div>
          ) : (
            <textarea
              readOnly
              value={conversion.output}
              placeholder={t('Natija şu yerda jonli körinadi...')}
              className="min-h-[280px] w-full flex-1 resize-y bg-transparent p-4 text-base leading-relaxed text-slate-900 focus:outline-none dark:text-slate-100 sm:min-h-[340px]"
            />
          )}

          {/* Output Footer: Letter Stats & Export Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/50 px-4 py-2 dark:border-slate-800 dark:bg-slate-900/60">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="rounded-md bg-teal-50 px-2 py-0.5 font-semibold text-teal-800 dark:bg-teal-950/70 dark:text-teal-300">
                Ö: {changedCounts.oUmlaut}
              </span>
              <span className="rounded-md bg-teal-50 px-2 py-0.5 font-semibold text-teal-800 dark:bg-teal-950/70 dark:text-teal-300">
                Ğ: {changedCounts.gBreve}
              </span>
              <span className="rounded-md bg-teal-50 px-2 py-0.5 font-semibold text-teal-800 dark:bg-teal-950/70 dark:text-teal-300">
                Ş: {changedCounts.sCedilla}
              </span>
              <span className="rounded-md bg-teal-50 px-2 py-0.5 font-semibold text-teal-800 dark:bg-teal-950/70 dark:text-teal-300">
                Ç: {changedCounts.cCedilla}
              </span>
              <span className="ml-1 text-slate-500 dark:text-slate-400">
                ({t('Jami:')} {changedCounts.totalChangedLetters})
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleDownloadTxt}
                disabled={!conversion.output}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                <Download className="h-3 w-3" />
                <span>.TXT</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadDocx}
                disabled={!conversion.output}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                <FileText className="h-3 w-3" />
                <span>.DOCX</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
