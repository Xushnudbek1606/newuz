import type { ConversionOptions } from '../engine/converter';

export type SupportedBookFormat = 'docx' | 'epub' | 'fb2' | 'pdf' | 'txt' | 'md';

export interface BookChapter {
  id: string;
  title: string;
  originalTitle: string;
  paragraphs: string[];
  originalParagraphs: string[];
}

export interface BookConversionStats {
  totalWords: number;
  totalChars: number;
  chaptersCount: number;
  oUmlaut: number;
  gBreve: number;
  sCedilla: number;
  cCedilla: number;
  totalChangedLetters: number;
}

export interface ConvertedBookResult {
  id: string;
  fileName: string;
  outputFileName: string;
  format: SupportedBookFormat;
  outputMimeType: string;
  outputBytes: Uint8Array;
  title: string;
  author?: string;
  chapters: BookChapter[];
  stats: BookConversionStats;
  direction: ConversionOptions['direction'];
  createdAt: number;
}

export type ProgressCallback = (percent: number, stage: string) => void;
