import * as wink from "wink-lemmatizer";
import { prisma } from "@/lib/prisma";
import type { TextToken, WordStatus } from "@/lib/types";

interface CachedWordRef {
  id: number;
  lemma: string;
  status: WordStatus;
}

export function resolveLemmaCandidates(rawWord: string): string[] {
  const lower = rawWord.toLowerCase().replace(/[^a-z]/g, "");
  if (!lower) return [];

  const candidates = new Set<string>([lower]);

  try {
    candidates.add(wink.verb(lower));
    candidates.add(wink.noun(lower));
    candidates.add(wink.adjective(lower));
  } catch {
    // Ignore edge-case errors in lemmatizer
  }

  // Helpful English inflection fallbacks for Kaoyan academic words
  if (lower.endsWith("ies") && lower.length > 4) {
    candidates.add(lower.slice(0, -3) + "y");
  }
  if (lower.endsWith("ied") && lower.length > 4) {
    candidates.add(lower.slice(0, -3) + "y");
  }
  if (lower.endsWith("es") && lower.length > 3) {
    candidates.add(lower.slice(0, -2));
    candidates.add(lower.slice(0, -1));
  }
  if (lower.endsWith("s") && lower.length > 3) {
    candidates.add(lower.slice(0, -1));
  }
  if (lower.endsWith("ing") && lower.length > 5) {
    const stem = lower.slice(0, -3);
    candidates.add(stem);
    candidates.add(stem + "e");
    if (stem.length >= 2 && stem[stem.length - 1] === stem[stem.length - 2]) {
      candidates.add(stem.slice(0, -1));
    }
  }
  if (lower.endsWith("ed") && lower.length > 4) {
    const stem = lower.slice(0, -2);
    candidates.add(stem);
    candidates.add(stem + "e");
    if (stem.length >= 2 && stem[stem.length - 1] === stem[stem.length - 2]) {
      candidates.add(stem.slice(0, -1));
    }
  }
  if (lower.endsWith("ly") && lower.length > 4) {
    candidates.add(lower.slice(0, -2));
  }

  return Array.from(candidates).filter((c) => c.length >= 2);
}

export function matchLemmaInMap(
  rawWord: string,
  wordMap: Map<string, CachedWordRef>
): { lemma: string; ref: CachedWordRef | null } {
  const candidates = resolveLemmaCandidates(rawWord);
  for (const c of candidates) {
    const found = wordMap.get(c);
    if (found) {
      return { lemma: found.lemma, ref: found };
    }
  }
  const lower = rawWord.toLowerCase();
  const fallback = candidates[1] ?? lower;
  return { lemma: fallback, ref: null };
}

export function extractSentenceAtOffset(text: string, offset: number): string {
  if (!text) return "";
  let start = 0;
  for (let i = offset - 1; i >= 0; i--) {
    const ch = text[i];
    if (ch === "." || ch === "!" || ch === "?" || ch === "\n") {
      start = i + 1;
      break;
    }
  }
  let end = text.length;
  for (let i = offset; i < text.length; i++) {
    const ch = text[i];
    if (ch === "." || ch === "!" || ch === "?" || ch === "\n") {
      end = i + 1;
      break;
    }
  }
  return text.slice(start, end).trim();
}

export async function loadSyllabusLookupMap(): Promise<Map<string, CachedWordRef>> {
  const rows = await prisma.word.findMany({
    select: {
      id: true,
      lemma: true,
      state: { select: { status: true } },
    },
  });

  const map = new Map<string, CachedWordRef>();
  for (const row of rows) {
    map.set(row.lemma.toLowerCase(), {
      id: row.id,
      lemma: row.lemma,
      status: (row.state?.status as WordStatus) ?? "UNSEEN",
    });
  }
  return map;
}

export async function tokenizePassageWithSyllabus(
  content: string
): Promise<TextToken[]> {
  const wordMap = await loadSyllabusLookupMap();
  return tokenizeWithMap(content, wordMap);
}

export function tokenizeWithMap(
  content: string,
  wordMap: Map<string, CachedWordRef>
): TextToken[] {
  const parts = content.match(/[A-Za-z]+(?:'[A-Za-z]+)?|[^A-Za-z]+/g) ?? [];
  const tokens: TextToken[] = [];
  let offset = 0;

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    const isWord = /^[A-Za-z]+(?:'[A-Za-z]+)?$/.test(part);
    if (!isWord) {
      tokens.push({
        index: i,
        text: part,
        isWord: false,
        lemma: "",
        isSyllabus: false,
        wordId: null,
        status: null,
        sentence: "",
      });
    } else {
      const cleanBase = part.split("'")[0];
      const { lemma, ref } = matchLemmaInMap(cleanBase, wordMap);
      tokens.push({
        index: i,
        text: part,
        isWord: true,
        lemma,
        isSyllabus: Boolean(ref),
        wordId: ref?.id ?? null,
        status: ref?.status ?? null,
        sentence: extractSentenceAtOffset(content, offset),
      });
    }
    offset += part.length;
  }

  return tokens;
}
