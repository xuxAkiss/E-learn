import {
  FSRS,
  Rating,
  createEmptyCard,
  type Card,
  type Grade,
} from "ts-fsrs";
import type { WordStatus } from "@/lib/types";

const fsrsEngine = new FSRS({
  enable_short_term: false,
  request_retention: 0.9,
  maximum_interval: 180,
});

export type ReviewGradeName = "AGAIN" | "HARD" | "GOOD" | "EASY";

const GRADE_MAP: Record<ReviewGradeName, Grade> = {
  AGAIN: Rating.Again,
  HARD: Rating.Hard,
  GOOD: Rating.Good,
  EASY: Rating.Easy,
};

export function deserializeCard(cardJson: string | null | undefined, now = new Date()): Card {
  if (!cardJson) {
    return createEmptyCard(now);
  }
  try {
    const parsed = JSON.parse(cardJson);
    return {
      ...parsed,
      due: parsed.due ? new Date(parsed.due) : now,
      last_review: parsed.last_review ? new Date(parsed.last_review) : undefined,
    } as Card;
  } catch {
    return createEmptyCard(now);
  }
}

export function scheduleWordUpdate(
  currentCardJson: string | null | undefined,
  gradeName: ReviewGradeName,
  now = new Date()
): {
  nextCard: Card;
  nextCardJson: string;
  nextStatus: WordStatus;
  dueAt: Date;
  stability: number;
  difficulty: number;
  reps: number;
  lapses: number;
  scheduledDays: number;
} {
  const card = deserializeCard(currentCardJson, now);
  const grade = GRADE_MAP[gradeName];
  const record = fsrsEngine.repeat(card, now);
  const nextCard = record[grade].card;

  let nextStatus: WordStatus = "REVIEWING";
  if (gradeName === "AGAIN") {
    nextStatus = "REVIEWING";
  } else if (nextCard.stability >= 21 && nextCard.reps >= 3) {
    nextStatus = "MASTERED";
  }

  return {
    nextCard,
    nextCardJson: JSON.stringify(nextCard),
    nextStatus,
    dueAt: new Date(nextCard.due),
    stability: Number(nextCard.stability.toFixed(4)),
    difficulty: Number(nextCard.difficulty.toFixed(4)),
    reps: nextCard.reps,
    lapses: nextCard.lapses,
    scheduledDays: nextCard.scheduled_days,
  };
}
