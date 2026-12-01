export interface MeaningItem {
  pos: string;
  cn: string;
  isRare?: boolean;
}

export interface PhraseItem {
  en: string;
  cn: string;
}

export interface SentenceItem {
  en: string;
  cn: string;
}

export type WordStatus =
  | "UNSEEN"
  | "QUEUED"
  | "LEARNING"
  | "VERIFYING"
  | "REVIEWING"
  | "MASTERED"
  | "SKIPPED";

export interface WordDetail {
  id: number;
  lemma: string;
  phonetic: string;
  meanings: MeaningItem[];
  phrases: PhraseItem[];
  sentences: SentenceItem[];
  frequencyLevel: number;
  isSyllabus: boolean;
  status: WordStatus;
  lapses: number;
  reps: number;
  dueAt: string | null;
}

export interface TextToken {
  index: number;
  text: string;
  isWord: boolean;
  lemma: string;
  isSyllabus: boolean;
  wordId: number | null;
  status: WordStatus | null;
  sentence: string;
}

export interface SentenceBreakdown {
  en: string;
  userSegment: string;
  refCn: string;
  grammarNote: string;
  comment: string;
}

export interface TranslationGradeResult {
  score: number;
  maxScore: number;
  overallComment: string;
  sentenceBreakdown: SentenceBreakdown[];
  mistakenTargetWords: Array<{
    lemma: string;
    reason: string;
  }>;
}
