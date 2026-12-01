import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAppSettings } from "@/lib/settings";

export async function GET() {
  const now = new Date();
  const [grouped, batches, dueReviewCount, activeReview, leeches, settings] =
    await Promise.all([
      prisma.userWordState.groupBy({
        by: ["status"],
        _count: { _all: true },
      }),
      prisma.dailyBatch.findMany({
        orderBy: { createdAt: "desc" },
        take: 10,
        include: {
          _count: { select: { words: true, passages: true } },
          words: { select: { memorized: true } },
        },
      }),
      prisma.userWordState.count({
        where: {
          status: "REVIEWING",
          OR: [{ dueAt: { lte: now } }, { dueAt: null }],
        },
      }),
      prisma.reviewSession.findFirst({
        where: { status: "IN_PROGRESS" },
        orderBy: { createdAt: "desc" },
        include: {
          passage: { select: { title: true } },
          _count: { select: { items: true } },
        },
      }),
      prisma.userWordState.findMany({
        where: { lapses: { gte: 1 } },
        orderBy: [{ lapses: "desc" }, { updatedAt: "desc" }],
        take: 8,
        include: {
          word: { select: { id: true, lemma: true, phonetic: true, meaningsJson: true } },
        },
      }),
      getAppSettings(),
    ]);

  const counts: Record<string, number> = {
    UNSEEN: 0,
    QUEUED: 0,
    LEARNING: 0,
    VERIFYING: 0,
    REVIEWING: 0,
    MASTERED: 0,
    SKIPPED: 0,
  };
  let totalWords = 0;
  for (const row of grouped) {
    counts[row.status] = row._count._all;
    totalWords += row._count._all;
  }

  const harvestingBatch = batches.find((b) => b.status === "HARVESTING") ?? null;
  const memorizingBatch = batches.find((b) => b.status === "MEMORIZING") ?? null;
  const verifyingBatch = batches.find((b) => b.status === "VERIFYING") ?? null;

  return NextResponse.json({
    totalWords,
    counts,
    dueReviewCount,
    hasApiKey: Boolean(settings.deepseek_api_key),
    dailyTargetCount: settings.daily_target_count,
    activeReview: activeReview
      ? {
          id: activeReview.id,
          title: activeReview.passage.title,
          itemCount: activeReview._count.items,
        }
      : null,
    harvestingBatch: harvestingBatch
      ? {
          id: harvestingBatch.id,
          title: harvestingBatch.title,
          wordCount: harvestingBatch._count.words,
          targetCount: harvestingBatch.targetCount,
          passageCount: harvestingBatch._count.passages,
        }
      : null,
    memorizingBatch: memorizingBatch
      ? {
          id: memorizingBatch.id,
          title: memorizingBatch.title,
          wordCount: memorizingBatch._count.words,
          memorizedCount: memorizingBatch.words.filter((w) => w.memorized).length,
        }
      : null,
    verifyingBatch: verifyingBatch
      ? {
          id: verifyingBatch.id,
          title: verifyingBatch.title,
          wordCount: verifyingBatch._count.words,
          passageCount: verifyingBatch._count.passages,
        }
      : null,
    recentCompletedCount: batches.filter((b) => b.status === "COMPLETED").length,
    leeches: leeches.map((l) => ({
      wordId: l.word.id,
      lemma: l.word.lemma,
      phonetic: l.word.phonetic,
      lapses: l.lapses,
      meanings: JSON.parse(l.word.meaningsJson),
    })),
  });
}
